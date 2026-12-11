const ExcelJS = require('exceljs');
const fs = require('fs');

const MAX_FILAS_EXCEL = 1048575; // LIMITE REAL DE EXCEL EN FILAS

// Tabla CRC32 estándar requerida por el formato ZIP (.xlsx)
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c;
}

function calcularCrc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function rellenarXlsxAlByte(rutaArchivo, bytesObjetivo) {
  const actual = fs.readFileSync(rutaArchivo);
  if (actual.length >= bytesObjetivo) return actual.length;

  // Buscar la firma End of Central Directory (EOCD: 0x06054b50) desde el final
  let eocdOffset = -1;
  for (let i = actual.length - 22; i >= Math.max(0, actual.length - 65557); i--) {
    if (actual.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return actual.length;

  const totalEntries = actual.readUInt16LE(eocdOffset + 10);
  const cdSize = actual.readUInt32LE(eocdOffset + 12);
  const cdOffset = actual.readUInt32LE(eocdOffset + 16);
  const commentLen = actual.readUInt16LE(eocdOffset + 20);

  // Overhead exacto de agregar 1 archivo ZIP llamado "pad" (3 bytes):
  // Local File Header (30 + 3) + Central Directory Header (46 + 3) = 82 bytes
  const nombreArchivo = Buffer.from('pad', 'ascii');
  const overhead = 30 + nombreArchivo.length + 46 + nombreArchivo.length;
  const bytesFaltantes = bytesObjetivo - actual.length;

  if (bytesFaltantes <= overhead) {
    // Si faltan muy pocos bytes (<= 82), se amplía el comentario del EOCD
    const nuevoEocd = Buffer.alloc(22 + commentLen + bytesFaltantes);
    actual.copy(nuevoEocd, 0, eocdOffset, eocdOffset + 22 + commentLen);
    nuevoEocd.writeUInt16LE(commentLen + bytesFaltantes, 20);
    const resultado = Buffer.concat([actual.subarray(0, eocdOffset), nuevoEocd]);
    fs.writeFileSync(rutaArchivo, resultado);
    return resultado.length;
  }

  const payloadSize = bytesFaltantes - overhead;
  const payload = Buffer.alloc(payloadSize, 0x20); // Espacios en blanco
  const crc = calcularCrc32(payload);

  // 1. Local File Header para "pad" (método 0 = STORE sin compresión)
  const localHeader = Buffer.alloc(30 + nombreArchivo.length);
  localHeader.writeUInt32LE(0x04034b50, 0);
  localHeader.writeUInt16LE(20, 4);
  localHeader.writeUInt16LE(0, 6);
  localHeader.writeUInt16LE(0, 8); // STORE
  localHeader.writeUInt32LE(crc, 14);
  localHeader.writeUInt32LE(payloadSize, 18);
  localHeader.writeUInt32LE(payloadSize, 22);
  localHeader.writeUInt16LE(nombreArchivo.length, 26);
  nombreArchivo.copy(localHeader, 30);

  // 2. Central Directory Header para "pad"
  const cdHeader = Buffer.alloc(46 + nombreArchivo.length);
  cdHeader.writeUInt32LE(0x02014b50, 0);
  cdHeader.writeUInt16LE(20, 4);
  cdHeader.writeUInt16LE(20, 6);
  cdHeader.writeUInt16LE(0, 8);
  cdHeader.writeUInt16LE(0, 10); // STORE
  cdHeader.writeUInt32LE(crc, 16);
  cdHeader.writeUInt32LE(payloadSize, 20);
  cdHeader.writeUInt32LE(payloadSize, 24);
  cdHeader.writeUInt16LE(nombreArchivo.length, 28);
  cdHeader.writeUInt32LE(cdOffset, 42); // Offset donde empieza el Local Header de "pad"
  nombreArchivo.copy(cdHeader, 46);

  // 3. Actualizar EOCD con +1 entrada y nuevo offset/tamaño del Central Directory
  const nuevoCdOffset = cdOffset + localHeader.length + payload.length;
  const nuevoCdSize = cdSize + cdHeader.length;
  const eocdActualizado = Buffer.from(actual.subarray(eocdOffset));
  eocdActualizado.writeUInt16LE(totalEntries + 1, 8);
  eocdActualizado.writeUInt16LE(totalEntries + 1, 10);
  eocdActualizado.writeUInt32LE(nuevoCdSize, 12);
  eocdActualizado.writeUInt32LE(nuevoCdOffset, 16);

  const archivoFinal = Buffer.concat([
    actual.subarray(0, cdOffset),       // Entradas originales de ExcelJS
    localHeader,                        // Cabecera de relleno
    payload,                            // Bytes exactos de relleno
    actual.subarray(cdOffset, eocdOffset), // Central Directory original
    cdHeader,                           // Entrada CD de relleno
    eocdActualizado,                    // EOCD actualizado
  ]);

  fs.writeFileSync(rutaArchivo, archivoFinal);
  return archivoFinal.length;
}

const COLUMNAS_FACTURAS = [
  { header: 'RUC_EMISOR', key: 'RUC_EMISOR', width: 15 },
  { header: 'RAZON_SOCIAL', key: 'RAZON_SOCIAL', width: 30 },
  { header: 'TIPO_COMPROBANTE', key: 'TIPO_COMPROBANTE', width: 18 },
  { header: 'SERIE', key: 'SERIE', width: 10 },
  { header: 'NUMERO', key: 'NUMERO', width: 12 },
  { header: 'FECHA_EMISION', key: 'FECHA_EMISION', width: 15 },
  { header: 'FECHA_RECEPCION', key: 'FECHA_RECEPCION', width: 15 },
  { header: 'SUBSINIESTRO', key: 'SUBSINIESTRO', width: 15 },
  { header: 'NUMERO_SINIESTRO', key: 'NUMERO_SINIESTRO', width: 18 },
  { header: 'TIPO_DOCUMENTO_LESIONADO', key: 'TIPO_DOCUMENTO_LESIONADO', width: 25 },
  { header: 'DOCUMENTO_LESIONADO', key: 'DOCUMENTO_LESIONADO', width: 20 },
  { header: 'NOMBRE_APELLIDO_LESIONADO', key: 'NOMBRE_APELLIDO_LESIONADO', width: 30 },
  { header: 'TIPO_PAGO', key: 'TIPO_PAGO', width: 15 },
  { header: 'TIPO_ATENCION', key: 'TIPO_ATENCION', width: 18 },
  { header: 'CARTA_GARANTIA', key: 'CARTA_GARANTIA', width: 18 },
  { header: 'MONTO_INICIAL', key: 'MONTO_INICIAL', width: 15 },
  { header: 'SERIE_FINAL', key: 'SERIE_FINAL', width: 12 },
  { header: 'NUMERO_FINAL', key: 'NUMERO_FINAL', width: 15 },
  { header: 'MONTO_FINAL', key: 'MONTO_FINAL', width: 15 },
  { header: 'MONTO_OBSERVADO', key: 'MONTO_OBSERVADO', width: 16 },
  { header: 'COD_OBSERVACION', key: 'COD_OBSERVACION', width: 16 },
  { header: 'DESC_OBSERVACION', key: 'DESC_OBSERVACION', width: 35 },
  { header: 'SERIE_NC', key: 'SERIE_NC', width: 10 },
  { header: 'NUMERO_NC', key: 'NUMERO_NC', width: 12 },
  { header: 'MONTO_NC', key: 'MONTO_NC', width: 15 },
  { header: 'CIE10', key: 'CIE10', width: 10 },
];

function validarPrecondicionesExcel(rutaArchivo, totalFilas) {
  if (!Number.isFinite(totalFilas) || totalFilas <= 0) {
    throw new Error('La cantidad de filas o el peso objetivo debe ser mayor a 0.');
  }

  if (totalFilas > MAX_FILAS_EXCEL) {
    throw new Error(
      `Límite de Excel excedido: solicitaste ${totalFilas.toLocaleString('es-PE')} filas, ` +
      `pero la hoja "FACTURAS" soporta máximo ${MAX_FILAS_EXCEL.toLocaleString('es-PE')} registros (~175 MB). ` +
      `Reduce el peso objetivo (máximo 175 MB) o la cantidad de filas.`
    );
  }

  if (fs.existsSync(rutaArchivo)) {
    try {
      const fd = fs.openSync(rutaArchivo, 'r+');
      fs.closeSync(fd);
    } catch (err) {
      if (err.code === 'EBUSY') {
        throw new Error(
          `El archivo "${rutaArchivo}" está abierto en Excel. Ciérralo antes de ejecutar el script.`
        );
      }
      throw err;
    }
  }
}

async function exportarExcel(rutaArchivo, totalFilas, generador, opciones = {}) {
  validarPrecondicionesExcel(rutaArchivo, totalFilas);

  if (!fs.existsSync('./generados')) {
    fs.mkdirSync('./generados');
  }

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    filename: rutaArchivo,
  });

  const worksheet = workbook.addWorksheet('FACTURAS');
  worksheet.columns = COLUMNAS_FACTURAS;

  for (let i = 1; i <= totalFilas; i++) {
    const fila = generador.construirFila(i);
    worksheet.addRow(fila).commit();

    if (i % 10000 === 0 || i === totalFilas) {
      const porcentaje = Math.round((i / totalFilas) * 100);
      process.stdout.write(`\rProgreso: ${porcentaje}%`);
    }
  }

  console.log('\nGuardando y comprimiendo archivo en disco...');
  worksheet.commit();
  await workbook.commit();

  let pesoFinalBytes = fs.statSync(rutaArchivo).size;

  if (opciones.pesoObjetivoMB) {
    const bytesObjetivo = Math.round(opciones.pesoObjetivoMB * 1024 * 1024);
    pesoFinalBytes = rellenarXlsxAlByte(rutaArchivo, bytesObjetivo);
  }

  return (pesoFinalBytes / (1024 * 1024)).toFixed(2);
}

module.exports = { exportarExcel, validarPrecondicionesExcel, MAX_FILAS_EXCEL };