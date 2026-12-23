function obtenerValorFlag(args, prefijo) {
  const idx = args.indexOf(prefijo);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) {
    return Number(args[idx + 1]);
  }
  return null;
}

const getVideoTargetFormat = (args) => {
  const supportedTargets = ['mp4', 'webm', 'mov', 'mkv'];
  const cliTarget = args.find((arg) =>
    supportedTargets.includes(arg.replace('--', '').toLowerCase())
  );
  if (cliTarget) {
    return cliTarget.replace('--', '').toLowerCase();
  }

  for (const fmt of supportedTargets) {
    if (process.env[`npm_config_${fmt}`]) {
      return fmt;
    }
  }

  return 'mp4'; // Por defecto
};



function obtenerArgumentos() {
  const args = process.argv.slice(2);

  // Validar flags desconocidos
  const FLAGS_VALIDOS = [
    '--xlsx',
    '--pdf',
    '--zip',
    '--video-init',
    '--video',
    '--filas',
    '--offline',
    '--dividir',
    '--force',
    '--cantidad',
    '--mp4',
    '--webm',
    '--mov',
    '--mkv',
  ];

  const flagInvalido = args.find(
    (arg) => arg.startsWith('--') && !FLAGS_VALIDOS.includes(arg.toLowerCase())
  );

  if (flagInvalido) {
    throw new Error(`El comando o parámetro "${flagInvalido}" no existe.`);
  }

  // Detectar flags mal escritos que npm intercepta
  const NPM_CONFIG_PERMITIDAS = [
    'npm_config_force',
    'npm_config_mp4',
    'npm_config_webm',
    'npm_config_mov',
    'npm_config_mkv',
  ];

  // Si npm interceptó un --numero o --flagCustom, suele aparecer en npm_config_* como 'true' o número
  const envFlagMalEscrito = Object.keys(process.env).find((key) => {
    if (!key.startsWith('npm_config_')) return false;
    if (NPM_CONFIG_PERMITIDAS.includes(key.toLowerCase())) return false;
    
    const nombreFlag = key.replace('npm_config_', '');
    // Detecta si escribieron comando erroneos o flags con valor 'true' pasados por CLI
    return /^\d+$/.test(nombreFlag);
  });

  if (envFlagMalEscrito) {
    const valorMalEscrito = envFlagMalEscrito.replace('npm_config_', '');
    const scriptActual = process.env.npm_lifecycle_event || 'xlsx:mb';
    throw new Error(
      `Formato inválido: "--${valorMalEscrito}". No uses guiones en el número (usa: npm run ${scriptActual} ${valorMalEscrito}).`
    );
  }

  // Detectar tipo de archivo: 'pdf' | 'zip' | 'xlsx' (por defecto)
  let tipoArchivo = '';
  if (args.includes('--xlsx')) tipoArchivo = 'xlsx';
  if (args.includes('--pdf')) tipoArchivo = 'pdf';
  if (args.includes('--zip')) tipoArchivo = 'zip';
  if (args.includes('--video-init')) tipoArchivo = 'video-init';
  if (args.includes('--video')) tipoArchivo = 'video';

  if (!tipoArchivo) {
    throw new Error(
      'No se especificó un comando válido. Usa: --xlsx, --pdf, --zip, --video-init o --video.'
    );
  }

  const formatoVideo = tipoArchivo === 'video' ? getVideoTargetFormat(args) : null;

  const esModoFilas = args.includes('--filas');
  const forzarOffline = args.includes('--offline');
  const dividirTotal = args.includes('--dividir');
  const forzarSobrescritura = args.includes('--force') || Boolean(process.env.npm_config_force);
  const cantidadArchivos = obtenerValorFlag(args, '--cantidad') || 1;

  // Buscar el primer número suelto (que no sea el valor de --cantidad)
  const idxCantidad = args.indexOf('--cantidad');
  const valorParametro = args.find((arg, idx) => {
    if (arg.startsWith('--')) return false;
    if (/^https?:\/\//i.test(arg)) return false; // Ignorar URLs de YouTube
    if (idxCantidad !== -1 && idx === idxCantidad + 1) return false;
    return true;
  });

  // Si el usuario escribió texto suelto que no es un número ni URL (ej: "npm run xlsx:mb hola")
  if (valorParametro !== undefined && Number.isNaN(Number(valorParametro))) {
    throw new Error(`El parámetro "${valorParametro}" no es un comando ni un valor numérico válido.`);
  }

  const parsed = valorParametro !== undefined ? Number(valorParametro) : NaN;
  const cantidadObjetivo = Number.isNaN(parsed) ? (esModoFilas ? 100 : 4.1) : parsed;

  let totalFilas = 0;
  let rutaArchivo = '';

  if (tipoArchivo === 'xlsx') {
    if (esModoFilas) {
      totalFilas = Math.floor(cantidadObjetivo);
      rutaArchivo = `./generados/excel_${totalFilas}_filas.xlsx`;
    } else {
      const pesoObjetivoBytes = cantidadObjetivo * 1024 * 1024;
      const bytesPorFilaEstimado = 200;
      totalFilas = Math.max(1, Math.floor(pesoObjetivoBytes / bytesPorFilaEstimado));
      rutaArchivo = `./generados/excel_${cantidadObjetivo}MB.xlsx`;
    }
  }

  return {
    tipoArchivo,
    formatoVideo,
    cantidadObjetivo,
    esModoFilas,
    forzarOffline,
    totalFilas,
    rutaArchivo,
    cantidadArchivos,
    dividirTotal,
    forzarSobrescritura
  };
}

module.exports = { obtenerArgumentos };