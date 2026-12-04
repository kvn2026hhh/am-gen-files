function obtenerArgumentos() {
  const args = process.argv.slice(2);
  const esModoFilas = args.includes('--filas');
  const forzarOffline = args.includes('--offline');

  const valorParametro = args.find((arg) => !arg.startsWith('--'));
  const parsed = Number(valorParametro);
  const cantidadObjetivo = Number.isNaN(parsed) ? (esModoFilas ? 100 : 4.1) : parsed;

  let totalFilas;
  let rutaArchivo;

  if (esModoFilas) {
    totalFilas = Math.floor(cantidadObjetivo);
    rutaArchivo = `./generados/excel_${totalFilas}_filas.xlsx`;
  } else {
    const pesoObjetivoBytes = cantidadObjetivo * 1024 * 1024;
    const bytesPorFilaEstimado = 175;
    totalFilas = Math.ceil(pesoObjetivoBytes / bytesPorFilaEstimado);
    rutaArchivo = `./generados/excel_${cantidadObjetivo}MB.xlsx`;
  }

  return {
    cantidadObjetivo,
    esModoFilas,
    forzarOffline,
    totalFilas,
    rutaArchivo,
  };
}

module.exports = { obtenerArgumentos };