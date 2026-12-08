function obtenerValorFlag(args, prefijo) {
  const idx = args.indexOf(prefijo);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) {
    return Number(args[idx + 1]);
  }
  return null;
}

function obtenerArgumentos() {
  const args = process.argv.slice(2);

  // Detectar tipo de archivo: 'pdf' | 'zip' | 'xlsx' (por defecto)
  let tipoArchivo = 'xlsx';
  if (args.includes('--pdf')) tipoArchivo = 'pdf';
  if (args.includes('--zip')) tipoArchivo = 'zip';

  const esModoFilas = args.includes('--filas');
  const forzarOffline = args.includes('--offline');
  const dividirTotal = args.includes('--dividir');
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
    cantidadObjetivo,
    esModoFilas,
    forzarOffline,
    totalFilas,
    rutaArchivo,
    cantidadArchivos,
    dividirTotal,
  };
}

module.exports = { obtenerArgumentos };