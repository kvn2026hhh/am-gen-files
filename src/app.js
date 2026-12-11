const { obtenerArgumentos } = require('./utils/argsParser');
const { obtenerDatosMaestros } = require('./db/conect');
const { GeneradorFilas } = require('./services/excel/filasGenerator');
const { exportarExcel, validarPrecondicionesExcel } = require('./services/excel/excelService');
const { exportarBinarios } = require('./services/binariosService.js');
const { initVideoDirectories } = require('./config/paths.js');
const { convertirVideos } = require('./services/video/videoService.js');
const { descargarYoutube } = require('./services/youtube/ytService.js');

async function main() {
  const {
    tipoArchivo,
    formatoVideo,
    ytOptions,
    cantidadObjetivo,
    esModoFilas,
    forzarOffline,
    totalFilas,
    rutaArchivo,
    cantidadArchivos,
    dividirTotal,
    forzarSobrescritura
  } = obtenerArgumentos();

  // Caso 0A: Inicializar y validar carpetas de video (.env)
  if (tipoArchivo === 'video-init') {
    const rutas = initVideoDirectories();
    console.log('✅ Configuración de video verificada correctamente:');
    console.log(`   📥 Entrada: ${rutas.inputDir}`);
    console.log(`   📤 Salida:  ${rutas.outputDir}`);
    console.log(`   🎞️ Formatos permitidos: ${rutas.allowedExtensions.join(', ')}`);
    return;
  }

  // Caso 0B: Conversión de videos bajo demanda
  if (tipoArchivo === 'video') {
    await convertirVideos(formatoVideo, forzarSobrescritura);
    return;
  }

  // Caso 0C: Descarga de audio/video desde YouTube
  if (tipoArchivo === 'yt') {
    await descargarYoutube(ytOptions);
    return;
  }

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