const { obtenerDatosPostgres } = require('./pgRepository');
const { obtenerDatosJson } = require('./jsonRepository');

async function obtenerDatosMaestros(limite = 40000, forzarOffline = false) {
  if (forzarOffline) {
    return obtenerDatosJson(limite);
  }

  try {
    return await obtenerDatosPostgres(limite);
  } catch (error) {
    console.warn(`Sin conexión a PostgreSQL (${error.message}). Usando archivos JSON de src/data...`);
    return obtenerDatosJson(limite);
  }
}

module.exports = { obtenerDatosMaestros };