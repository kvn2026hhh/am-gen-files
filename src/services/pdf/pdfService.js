const fs = require('fs');

const CABECERA_PDF = Buffer.from(
  '%PDF-1.4\n' +
  '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj ' +
  '2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj ' +
  '3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj\n' +
  'xref\n0 4\n' +
  '0000000000 65535 f \n' +
  '0000000009 00000 n \n' +
  '0000000052 00000 n \n' +
  '0000000101 00000 n \n' +
  'trailer<</Size 4/Root 1 0 R>>\nstartxref\n168\n%%EOF\n%',
  'ascii'
);

async function generarPdfExacto(rutaArchivo, pesoMB) {
  const bytesObjetivo = Math.round(pesoMB * 1024 * 1024);

  if (bytesObjetivo < CABECERA_PDF.length) {
    throw new Error(`El tamaño mínimo para un PDF válido es ${CABECERA_PDF.length} bytes.`);
  }

  return new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(rutaArchivo);
    stream.on('error', reject);

    // 1. Escribir la cabecera válida PDF
    stream.write(CABECERA_PDF);
    let bytesEscritos = CABECERA_PDF.length;

    // 2. Rellenar en chunks de 4 MB para no consumir RAM
    const CHUNK_SIZE = 4 * 1024 * 1024;
    const chunkVacio = Buffer.alloc(CHUNK_SIZE, 0x20); // Espacios ASCII válidos tras %%EOF

    function escribirSiguiente() {
      let puedeSeguir = true;

      while (bytesEscritos < bytesObjetivo && puedeSeguir) {
        const restantes = bytesObjetivo - bytesEscritos;
        const bloque = restantes >= CHUNK_SIZE ? chunkVacio : chunkVacio.subarray(0, restantes);

        bytesEscritos += bloque.length;
        const porcentaje = Math.round((bytesEscritos / bytesObjetivo) * 100);
        process.stdout.write(`\rProgreso (${rutaArchivo}): ${porcentaje}%`);

        puedeSeguir = stream.write(bloque);
      }

      if (bytesEscritos >= bytesObjetivo) {
        stream.end(() => {
          process.stdout.write('\n');
          resolve(bytesEscritos);
        });
      } else {
        stream.once('drain', escribirSiguiente);
      }
    }

    escribirSiguiente();
  });
}

module.exports = { generarPdfExacto };