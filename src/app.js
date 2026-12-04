const { obtenerArgumentos } = require('./utils/argsParser');
const { obtenerDatosMaestros } = require('./db/conect');
const { GeneradorFilas } = require('./services/filasGenerator');
const { exportarExcel } = require('./services/excelService');

async function main() {
  const { cantidadObjetivo, esModoFilas, forzarOffline, totalFilas, rutaArchivo } =
    obtenerArgumentos();

  if (esModoFilas) {
    console.log(`Modo FILAS | Generando archivo con ${totalFilas.toLocaleString('es-PE')} filas...`);
  } else {
    console.log(
      `Modo PESO | Objetivo: ${cantidadObjetivo} MB (~${totalFilas.toLocaleString('es-PE')} filas)...`
    );
  }

  const datosMaestros = await obtenerDatosMaestros(totalFilas, forzarOffline);

  if (!datosMaestros.reembolsos.length || !datosMaestros.ipress.length) {
    throw new Error('Faltan datos válidos de reembolsos o IPRESS.');
  }

  const generador = new GeneradorFilas(datosMaestros);
  const pesoFinalMB = await exportarExcel(rutaArchivo, totalFilas, generador);

  console.log('¡Completado!');
  console.log(`Archivo: ${rutaArchivo}`);
  console.log(`Filas generadas: ${totalFilas.toLocaleString('es-PE')}`);
  console.log(`Peso real en Windows: ${pesoFinalMB} MB`);
}

module.exports = { main };