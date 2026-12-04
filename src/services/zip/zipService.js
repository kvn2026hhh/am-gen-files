const fs = require('fs');
const crypto = require('crypto');

// Tabla CRC32 estándar para archivos ZIP válidos
const TABLA_CRC32 = (() => {
  const tabla = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tabla[i] = c;
  }
  return tabla;
})();

function actualizarCrc32(crc, buffer) {
  let c = crc ^ 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    c = TABLA_CRC32[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

async function generarZipExacto(rutaArchivo, pesoMB) {
  const bytesObjetivo = Math.round(pesoMB * 1024 * 1024);
  const nombreInterno = Buffer.from('data_test.bin', 'ascii'); // 13 bytes

  // Overhead exacto del formato ZIP STORE para 1 archivo:
  // Local File Header (30 + 13) + Central Directory Header (46 + 13) + EOCD (22) = 124 bytes
  const OVERHEAD_ZIP = 30 + nombreInterno.length + 46 + nombreInterno.length + 22;

  if (bytesObjetivo <= OVERHEAD_ZIP) {
    throw new Error(`El peso mínimo para un ZIP válido es ${OVERHEAD_ZIP + 1} bytes.`);
  }

  const tamanoDatos = bytesObjetivo - OVERHEAD_ZIP;

  // Nota: El formato ZIP estándar (32-bit) soporta hasta 4 GB (4,294,967,295 bytes)
  if (tamanoDatos > 0xffffffff) {
    throw new Error('Para archivos ZIP mayores a 4 GB se requiere ZIP64.');
  }

  return new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(rutaArchivo);
    stream.on('error', reject);

    // 1. Local File Header (30 bytes + nombre)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Firma Local File Header
    localHeader.writeUInt16LE(20, 4);         // Versión requerida (2.0)
    localHeader.writeUInt16LE(0x0008, 6);     // Bit 3: CRC32 y tamaños van en Data Descriptor? No, los actualizaremos o usaremos bit 3
    // Mejor aún: usamos Bit 3 (Data Descriptor de 16 bytes) para escribir el CRC32 al final en streaming
    const OVERHEAD_CON_DD = OVERHEAD_ZIP + 16;
    const tamanoDatosReal = bytesObjetivo - OVERHEAD_CON_DD;

    localHeader.writeUInt16LE(0x0008, 6);     // Flag Bit 3 activado (Data Descriptor)
    localHeader.writeUInt16LE(0, 8);          // Método 0: STORE (sin compresión)
    localHeader.writeUInt16LE(0, 10);         // Hora DOS
    localHeader.writeUInt16LE(0x0021, 12);    // Fecha DOS (1980-01-01)
    localHeader.writeUInt32LE(0, 14);         // CRC32 (va en Data Descriptor)
    localHeader.writeUInt32LE(0, 18);         // Tamaño comprimido (va en Data Descriptor)
    localHeader.writeUInt32LE(0, 22);         // Tamaño descomprimido (va en Data Descriptor)
    localHeader.writeUInt16LE(nombreInterno.length, 26);
    localHeader.writeUInt16LE(0, 28);         // Extra field length

    stream.write(localHeader);
    stream.write(nombreInterno);

    // 2. Escribir datos aleatorios en chunks de 4 MB calculando CRC32 al vuelo
    const CHUNK_SIZE = 4 * 1024 * 1024;
    const chunkRandom = crypto.randomBytes(CHUNK_SIZE);
    let bytesDatosEscritos = 0;
    let crc32 = 0;

    function escribirSiguiente() {
      let puedeSeguir = true;

      while (bytesDatosEscritos < tamanoDatosReal && puedeSeguir) {
        const restantes = tamanoDatosReal - bytesDatosEscritos;
        const bloque = restantes >= CHUNK_SIZE ? chunkRandom : chunkRandom.subarray(0, restantes);

        crc32 = actualizarCrc32(crc32, bloque);
        bytesDatosEscritos += bloque.length;

        const porcentaje = Math.round((bytesDatosEscritos / tamanoDatosReal) * 100);
        process.stdout.write(`\rProgreso (${rutaArchivo}): ${porcentaje}%`);

        puedeSeguir = stream.write(bloque);
      }

      if (bytesDatosEscritos >= tamanoDatosReal) {
        // 3. Data Descriptor (16 bytes)
        const dataDescriptor = Buffer.alloc(16);
        dataDescriptor.writeUInt32LE(0x08074b50, 0);
        dataDescriptor.writeUInt32LE(crc32, 4);
        dataDescriptor.writeUInt32LE(tamanoDatosReal, 8);
        dataDescriptor.writeUInt32LE(tamanoDatosReal, 12);
        stream.write(dataDescriptor);

        const offsetCentralDir = 30 + nombreInterno.length + tamanoDatosReal + 16;

        // 4. Central Directory Header (46 bytes + nombre)
        const centralHeader = Buffer.alloc(46);
        centralHeader.writeUInt32LE(0x02014b50, 0);
        centralHeader.writeUInt16LE(20, 4);
        centralHeader.writeUInt16LE(20, 6);
        centralHeader.writeUInt16LE(0x0008, 8);
        centralHeader.writeUInt16LE(0, 10);
        centralHeader.writeUInt16LE(0, 12);
        centralHeader.writeUInt16LE(0x0021, 14);
        centralHeader.writeUInt32LE(crc32, 16);
        centralHeader.writeUInt32LE(tamanoDatosReal, 20);
        centralHeader.writeUInt32LE(tamanoDatosReal, 24);
        centralHeader.writeUInt16LE(nombreInterno.length, 28);
        centralHeader.writeUInt16LE(0, 30);
        centralHeader.writeUInt16LE(0, 32);
        centralHeader.writeUInt16LE(0, 34);
        centralHeader.writeUInt16LE(0, 36);
        centralHeader.writeUInt32LE(0x20, 38);
        centralHeader.writeUInt32LE(0, 42);
        stream.write(centralHeader);
        stream.write(nombreInterno);

        // 5. End of Central Directory Record (22 bytes)
        const eocd = Buffer.alloc(22);
        eocd.writeUInt32LE(0x06054b50, 0);
        eocd.writeUInt16LE(0, 4);
        eocd.writeUInt16LE(0, 6);
        eocd.writeUInt16LE(1, 8);
        eocd.writeUInt16LE(1, 10);
        eocd.writeUInt32LE(46 + nombreInterno.length, 12);
        eocd.writeUInt32LE(offsetCentralDir, 16);
        eocd.writeUInt16LE(0, 20);

        stream.end(eocd, () => {
          process.stdout.write('\n');
          resolve(bytesObjetivo);
        });
      } else {
        stream.once('drain', escribirSiguiente);
      }
    }

    escribirSiguiente();
  });
}

module.exports = { generarZipExacto };