const { main } = require('./src/app.js');

main().catch((err) => {
  console.error('❌ Error fatal:', err.message);
  process.exit(1);
});

const ExcelJS = require('exceljs');
const fs = require('fs');
const { obtenerDatosMaestros } = require('./src/db/conect.js');


// GENERAR CODIGO DE BOLETA RANDOM
const codigosGenerados = new Set();
function generarCodigoUnico() {
  const prefijos = ['D0', 'S0', 'F0', 'B0'];
  let codigo;
  let intentos = 0;

  do {
    const letra = prefijos[Math.floor(Math.random() * prefijos.length)];
    const numero = String(Math.floor(Math.random() * 10000)).padStart(3, '0');
    codigo = letra + numero;
    intentos++;
    if (intentos > 40000) {
      codigosGenerados.clear(); // Reinicia el historial
    }
  } while (codigosGenerados.has(codigo)); // Si ya existe, vuelve a generar otro

  codigosGenerados.add(codigo); // Lo guarda en el historial para no repetirlo
  return codigo;
}

// LEER ARGUMENTOS DE LA TERMINAL
const args = process.argv.slice(2);
const esModoFilas = args.includes('--filas');
const forzarOffline = args.includes('--offline');

const valorParametro = args.find(arg => !arg.startsWith('--'));
const parsed = Number(valorParametro);
const cantidadObjetivo = Number.isNaN(parsed) ? (esModoFilas ? 100 : 4.1) : parsed;


async function crearExcelParametrizable(valor, porFilas, offline) {
  if (!fs.existsSync('./generados')) {
    fs.mkdirSync('./generados');
  }

  let totalFilas;
  let rutaArchivo;

  if (porFilas) {
    totalFilas = Math.floor(valor);
    rutaArchivo = `./generados/excel_${totalFilas}_filas.xlsx`;
    console.log(`Modo FILAS | Generando archivo con ${totalFilas.toLocaleString('es-PE')} filas...`);
  } else {
    const pesoObjetivoBytes = valor * 1024 * 1024;
    const bytesPorFilaEstimado = 175;
    totalFilas = Math.ceil(pesoObjetivoBytes / bytesPorFilaEstimado);
    rutaArchivo = `./generados/excel_${valor}MB.xlsx`;
    console.log(`Modo PESO | Objetivo: ${valor} MB (~${totalFilas.toLocaleString('es-PE')} filas)...`);
  }

  // Obtener siniestros, lesionados e IPRESS reales (desde PostgreSQL o /data/*.json)
  const { creditos, reembolsos, ipress, tiposAtencion } = await obtenerDatosMaestros(totalFilas, offline);

  if (!reembolsos.length || !ipress.length) {
    throw new Error('Faltan datos válidos de reembolsos o IPRESS.');
  }

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    filename: rutaArchivo
  });

  const worksheet = workbook.addWorksheet('FACTURAS');

  // CABECERAS ORIGINALES
  worksheet.columns = [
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
    { header: 'CIE10', key: 'CIE10', width: 10 }
  ];

  let idxCredito = 0;
  let idxReembolso = 0;

  // COMENTAR LAS FILAS EN BASE A PRUEBAS
  for (let i = 1; i <= totalFilas; i++) {

    // Alterna entre CREDITO y REEMBOLSO (si existen créditos válidos)
    const esCredito = creditos.length > 0 && Math.random() < 0.5;
    const tipoAtencionAleatoria = tiposAtencion[Math.floor(Math.random() * tiposAtencion.length)];
    const MONTO_INICIAL = Number((Math.random() * 1500 + 50).toFixed(2));

    let filaDatos;

    if (esCredito) {
      const cred = creditos.at(idxCredito % creditos.length);
      idxCredito++;

      filaDatos = {
        RUC_EMISOR: cred.ruc_emisor,
        RAZON_SOCIAL: cred.razon_social,
        TIPO_COMPROBANTE: 'FACTURA',
        SUBSINIESTRO: cred.subsiniestro,
        NUMERO_SINIESTRO: cred.numero_siniestro,
        TIPO_DOCUMENTO_LESIONADO: cred.tipo_documento_lesionado,
        DOCUMENTO_LESIONADO: cred.documento_lesionado,
        NOMBRE_APELLIDO_LESIONADO: cred.nombre_apellido_lesionado,
        TIPO_PAGO: 'CREDITO',
        CARTA_GARANTIA: cred.carta_garantia
      };
    }
    else {
      const reemb = reembolsos.at(idxReembolso % reembolsos.length);
      idxReembolso++;
      const ipressAleatoria = ipress[Math.floor(Math.random() * ipress.length)];

      filaDatos = {
        RUC_EMISOR: ipressAleatoria.ruc_emisor,
        RAZON_SOCIAL: ipressAleatoria.razon_social,
        TIPO_COMPROBANTE: Math.random() < 0.5 ? 'FACTURA' : 'BOLETA',
        SUBSINIESTRO: reemb.subsiniestro,
        NUMERO_SINIESTRO: reemb.numero_siniestro,
        TIPO_DOCUMENTO_LESIONADO: reemb.tipo_documento_lesionado,
        DOCUMENTO_LESIONADO: reemb.documento_lesionado,
        NOMBRE_APELLIDO_LESIONADO: reemb.nombre_apellido_lesionado,
        TIPO_PAGO: 'REEMBOLSO',
        CARTA_GARANTIA: ''
      };
    }

    worksheet.addRow({
      ...filaDatos,

      SERIE: generarCodigoUnico(),
      NUMERO: String(i).padStart(5, '0'),
      FECHA_EMISION: '2025-05-10',
      FECHA_RECEPCION: '2025-05-10',
      // ✅ 
      
      TIPO_ATENCION: tipoAtencionAleatoria,
      MONTO_INICIAL: MONTO_INICIAL,
      // ♻️GRUPO - SI TIENE VALOR ALGUNO, LOS DEMAS TAMBIEN
      SERIE_FINAL: '',
      NUMERO_FINAL: '',
      MONTO_FINAL: '',
      // ♻️----------------

      // ♻️GRUPO OBSERVACION - DETALLE
      MONTO_OBSERVADO: '',
      COD_OBSERVACION: '',
      DESC_OBSERVACION: '',
      // ♻️----------------------
      SERIE_NC: '',
      NUMERO_NC: '',
      MONTO_NC: '',
      CIE10: ''
    }).commit();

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

  console.log(`¡Completado!`);
  console.log(`Archivo: ${rutaArchivo}`);
  console.log(`Filas generadas: ${totalFilas.toLocaleString('es-PE')}`);
  console.log(`Peso real en Windows: ${pesoFinalMB} MB`);
}

crearExcelParametrizable(cantidadObjetivo, esModoFilas, forzarOffline).catch(console.error);