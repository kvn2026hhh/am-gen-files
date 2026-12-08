const { obtenerArgumentos } = require('./utils/argsParser');
const { obtenerDatosMaestros } = require('./db/conect');
const { GeneradorFilas } = require('./services/excel/filasGenerator');
const { exportarExcel, validarPrecondicionesExcel } = require('./services/excel/excelService');
const { exportarBinarios } = require('./services/binariosService.js');

async function main() {
  const {
    tipoArchivo,
    cantidadObjetivo,
    esModoFilas,
    forzarOffline,
    totalFilas,
    rutaArchivo,
    cantidadArchivos,
    dividirTotal,
  } = obtenerArgumentos();

  // Caso 1: Archivos binarios por peso exacto (PDF / ZIP)
  if (tipoArchivo === 'pdf' || tipoArchivo === 'zip') {
    await exportarBinarios({
      tipoArchivo,
      pesoTotalMB: cantidadObjetivo,
      cantidadArchivos,
      dividirTotal,
    });
    return;
  }

  // Caso 2: Archivo Excel (.xlsx) con datos de BD / JSON
  if (esModoFilas) {
    console.log(`Modo FILAS | Generando archivo con ${totalFilas.toLocaleString('es-PE')} filas...`);
  } else {
    console.log(
      `Modo PESO | Objetivo: ${cantidadObjetivo} MB (~${totalFilas.toLocaleString('es-PE')} filas)...`
    );
  }

  validarPrecondicionesExcel(rutaArchivo, totalFilas);

  const datosMaestros = await obtenerDatosMaestros(totalFilas, forzarOffline);

  if (!datosMaestros.reembolsos.length || !datosMaestros.ipress.length) {
    throw new Error('Faltan datos válidos de reembolsos o IPRESS.');
  }

  const generador = new GeneradorFilas(datosMaestros);
  const pesoFinalMB = await exportarExcel(rutaArchivo, totalFilas, generador, {
    pesoObjetivoMB: esModoFilas ? null : cantidadObjetivo,
  });

  console.log('¡Completado!');
  console.log(`Archivo: ${rutaArchivo}`);
  console.log(`Filas generadas: ${totalFilas.toLocaleString('es-PE')}`);
  console.log(`Peso real en Windows: ${pesoFinalMB} MB`);
}

module.exports = { main };