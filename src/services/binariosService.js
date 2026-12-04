const fs = require('fs');
const { generarPdfExacto } = require('./pdf/pdfService.js');
const { generarZipExacto } = require('./zip/zipService.js');

function validarPrecondicionesBinario(pesoTotalMB, cantidadArchivos, dividirTotal) {
  if (!Number.isFinite(pesoTotalMB) || pesoTotalMB <= 0) {
    throw new Error('El peso objetivo en MB debe ser mayor a 0.');
  }

  if (!Number.isInteger(cantidadArchivos) || cantidadArchivos <= 0) {
    throw new Error('La cantidad de archivos (--cantidad) debe ser un entero mayor a 0.');
  }

  const pesoPorArchivoMB = dividirTotal ? pesoTotalMB / cantidadArchivos : pesoTotalMB;
  if (pesoPorArchivoMB <= 0) {
    throw new Error('El peso resultante por archivo debe ser mayor a 0 MB.');
  }
}

async function exportarBinarios({ tipoArchivo, pesoTotalMB, cantidadArchivos, dividirTotal }) {
  validarPrecondicionesBinario(pesoTotalMB, cantidadArchivos, dividirTotal);

  if (!fs.existsSync('./generados')) {
    fs.mkdirSync('./generados');
  }

  const pesoPorArchivoMB = dividirTotal ? pesoTotalMB / cantidadArchivos : pesoTotalMB;

  console.log(
    `Generando ${cantidadArchivos} archivo(s) ${tipoArchivo.toUpperCase()} de ${pesoPorArchivoMB} MB exactos cada uno...`
  );

  for (let i = 1; i <= cantidadArchivos; i++) {
    const sufijo = cantidadArchivos > 1 ? `-test-${i}` : '-test';
    const ruta = `./generados/${tipoArchivo}-${pesoPorArchivoMB}MB${sufijo}.${tipoArchivo}`;

    if (tipoArchivo === 'pdf') {
      await generarPdfExacto(ruta, pesoPorArchivoMB);
    } else {
      await generarZipExacto(ruta, pesoPorArchivoMB);
    }

    const bytesReales = fs.statSync(ruta).size;
    console.log(`✅ Generado: ${ruta} (${bytesReales.toLocaleString('es-PE')} bytes exactos)`);
  }
}

module.exports = { exportarBinarios, validarPrecondicionesBinario };