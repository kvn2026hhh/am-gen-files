const { Client } = require('pg');
const {
  sqlSiniestrosReembolso,
  sqlSiniestrosCredito,
  sqlTiposAtencion,
  sqlIpress,
} = require('./query.js');
const { DB_CONFIG } = require('../config/env.js');

async function obtenerDatosPostgres(limite) {
  const client = new Client(DB_CONFIG);

  try {
    console.log('Conectando a PostgreSQL...');
    await client.connect();

    const resReembolso = await client.query(sqlSiniestrosReembolso(limite));
    const resCredito = await client.query(sqlSiniestrosCredito(limite));
    const resIpress = await client.query(sqlIpress());
    const resAtencion = await client.query(sqlTiposAtencion());

    console.log(
      `BD OK: ${resCredito.rows.length} créditos, ${resReembolso.rows.length} reembolsos, ${resIpress.rows.length} IPRESS, ${resAtencion.rows.length} tipos atención.`
    );

    return {
      creditos: resCredito.rows,
      reembolsos: resReembolso.rows,
      ipress: resIpress.rows,
      tiposAtencion: resAtencion.rows.map((r) => r.tipo_atencion),
    };
  } finally {
    try {
      await client.end();
    } catch (_) {}
  }
}

module.exports = { obtenerDatosPostgres };