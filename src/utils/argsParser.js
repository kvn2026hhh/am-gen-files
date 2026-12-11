function obtenerValorFlag(args, prefijo) {
  const idx = args.indexOf(prefijo);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) {
    return Number(args[idx + 1]);
  }
  return null;
}

const getVideoTargetFormat = (args) => {
  const supportedTargets = ['mp4', 'webm', 'mov', 'mkv'];
  // 1. Si lo pasan por CLI: npm run video:convert -- --mp4
  const cliTarget = args.find((arg) =>
    supportedTargets.includes(arg.replace('--', '').toLowerCase())
  );
  if (cliTarget) {
    return cliTarget.replace('--', '').toLowerCase();
  }

  // 2. Truco npm: npm run video:convert --mp4 (npm lo guarda como npm_config_mp4)
  for (const fmt of supportedTargets) {
    if (process.env[`npm_config_${fmt}`]) {
      return fmt;
    }
  }

  return 'mp4'; // Por defecto
};

function obtenerArgumentos() {
  const args = process.argv.slice(2);

  // Detectar tipo de archivo: 'pdf' | 'zip' | 'xlsx' (por defecto)
  let tipoArchivo = 'xlsx';
  if (args.includes('--pdf')) tipoArchivo = 'pdf';
  if (args.includes('--zip')) tipoArchivo = 'zip';
  if (args.includes('--video')) tipoArchivo = 'video';
  if (args.includes('--video-init')) tipoArchivo = 'video-init';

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
    if (idxCantidad !== -1 && idx === idxCantidad + 1) return false;
    return true;
  });

  const parsed = Number(valorParametro);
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