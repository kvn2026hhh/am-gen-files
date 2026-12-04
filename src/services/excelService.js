const ExcelJS = require('exceljs');
const fs = require('fs');

const COLUMNAS_FACTURAS = [
  { header: 'RUC_EMISOR', key: 'RUC_EMISOR', width: 15 },
  { header: 'RAZON_SOCIAL', key: 'RAZON_SOCIAL', width: 30 },
  { header: 'TIPO_COMPROBANTE', key: 'TIPO_COMPROBANTE', width: 18 },
  { header: 'SERIE', key: 'SERIE', width: 10 },
  { header: 'NUMERO', key: 'NUMERO', width: 12 },
  { header: 'FECHA_EMISION', key: 'FECHA_EMISION', width: 15 },
  { header: 'FECHA_RECEPCION', key: 'FECHA_RECEPCION', width: 15 },
  { header: 'SUBSINIESTRO', key: 'SUBSINIESTRO', width: 15 },
  { header: 'NUMERO_SINIESTRO', key: 'NUMERO_SINIESTRO', width: 18 },
  { header: 'TIPO_DOCUMENTO_LESIONADO', key: 'TIPO_DOCUMENTO_LESIONADO', width: 25 },
  { header: 'DOCUMENTO_LESIONADO', key: 'DOCUMENTO_LESIONADO', width: 20 },
  { header: 'NOMBRE_APELLIDO_LESIONADO', key: 'NOMBRE_APELLIDO_LESIONADO', width: 30 },
  { header: 'TIPO_PAGO', key: 'TIPO_PAGO', width: 15 },
  { header: 'TIPO_ATENCION', key: 'TIPO_ATENCION', width: 18 },
  { header: 'CARTA_GARANTIA', key: 'CARTA_GARANTIA', width: 18 },
  { header: 'MONTO_INICIAL', key: 'MONTO_INICIAL', width: 15 },
  { header: 'SERIE_FINAL', key: 'SERIE_FINAL', width: 12 },
  { header: 'NUMERO_FINAL', key: 'NUMERO_FINAL', width: 15 },
  { header: 'MONTO_FINAL', key: 'MONTO_FINAL', width: 15 },
  { header: 'MONTO_OBSERVADO', key: 'MONTO_OBSERVADO', width: 16 },
  { header: 'COD_OBSERVACION', key: 'COD_OBSERVACION', width: 16 },
  { header: 'DESC_OBSERVACION', key: 'DESC_OBSERVACION', width: 35 },
  { header: 'SERIE_NC', key: 'SERIE_NC', width: 10 },
  { header: 'NUMERO_NC', key: 'NUMERO_NC', width: 12 },
  { header: 'MONTO_NC', key: 'MONTO_NC', width: 15 },
  { header: 'CIE10', key: 'CIE10', width: 10 },
];

async function exportarExcel(rutaArchivo, totalFilas, generador) {
  if (!fs.existsSync('./generados')) {
    fs.mkdirSync('./generados');
  }

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    filename: rutaArchivo,
  });

  const worksheet = workbook.addWorksheet('FACTURAS');
  worksheet.columns = COLUMNAS_FACTURAS;

  for (let i = 1; i <= totalFilas; i++) {
    const fila = generador.construirFila(i);
    worksheet.addRow(fila).commit();

    if (i % 10000 === 0 || i === totalFilas) {
      const porcentaje = Math.round((i / totalFilas) * 100);
      process.stdout.write(`\rProgreso: ${porcentaje}%`);
    }
  }

  console.log('\nGuardando y comprimiendo archivo en disco...');
  worksheet.commit();
  await workbook.commit();

  const pesoFinalBytes = fs.statSync(rutaArchivo).size;
  const pesoFinalMB = (pesoFinalBytes / (1024 * 1024)).toFixed(2);

  return pesoFinalMB;
}

module.exports = { exportarExcel };