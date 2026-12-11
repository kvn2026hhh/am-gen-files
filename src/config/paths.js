const fs = require('fs');
const path = require('path');
const { VIDEO_CONFIG, YT_CONFIG } = require('./env');

// Raíz del proyecto (donde está package.json y .env)
const ROOT_DIR = process.cwd();

/**
 * Valida que las llaves obligatorias existan en el .env
 */
const validateVideoEnv = () => {
  const missingKeys = [];

  if (!VIDEO_CONFIG.inputDir) missingKeys.push('VIDEO_CONVERT_INPUT_DIR');
  if (!VIDEO_CONFIG.outputDir) missingKeys.push('VIDEO_CONVERT_OUTPUT_DIR');

  if (missingKeys.length > 0) {
    throw new Error(
      `❌ Faltan llaves obligatorias en el archivo .env: ${missingKeys.join(', ')}`
    );
  }
};

/**
 * Resuelve rutas desde la raíz del proyecto y crea las carpetas si no existen
 */
const initVideoDirectories = () => {
  validateVideoEnv();

  const resolvedInput = path.resolve(ROOT_DIR, VIDEO_CONFIG.inputDir);
  const resolvedOutput = path.resolve(ROOT_DIR, VIDEO_CONFIG.outputDir);

  if (!fs.existsSync(resolvedInput)) {
    fs.mkdirSync(resolvedInput, { recursive: true });
    console.log(`📁 Carpeta de entrada creada: ${resolvedInput}`);
  }

  if (!fs.existsSync(resolvedOutput)) {
    fs.mkdirSync(resolvedOutput, { recursive: true });
    console.log(`📁 Carpeta de salida creada: ${resolvedOutput}`);
  }

  return {
    inputDir: resolvedInput,
    outputDir: resolvedOutput,
    allowedExtensions: VIDEO_CONFIG.allowedFormats
  };
};

const initYoutubeDirectories = () => {
  const resolvedOutput = path.resolve(ROOT_DIR, YT_CONFIG.outputDir);

  if (!fs.existsSync(resolvedOutput)) {
    fs.mkdirSync(resolvedOutput, { recursive: true });
    console.log(`📁 Carpeta de descargas YT creada: ${resolvedOutput}`);
  }

  return {
    outputDir: resolvedOutput,
    cookiesBrowser: YT_CONFIG.cookiesBrowser,
    proxy: YT_CONFIG.proxy,
    potTokenServerEnabled: YT_CONFIG.potTokenServerEnabled,
  };
};

// Ejecutamos la resolución/creación al cargar paths y exportamos la configuración lista
const videoPaths = initVideoDirectories();
const youtubePaths = initYoutubeDirectories();

module.exports = {
  video: videoPaths,
  youtube: youtubePaths,
  initVideoDirectories,
  initYoutubeDirectories
};