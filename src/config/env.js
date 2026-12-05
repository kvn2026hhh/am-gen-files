require('dotenv').config();

const DB_CONFIG = {
    host: process.env.PG_HOST,
    port: Number(process.env.PG_PORT),
    user: process.env.PG_USERNAME,
    password: process.env.PG_PASSWORD,
    database: process.env.PG_DATABASE,
    connectionTimeoutMillis: Number(process.env.PG_TIMEOUT) || 5000,  // En remoto
    ssl: {
        rejectUnauthorized: false // requerido si postgress exige SSL
    }
};


module.exports = { DB_CONFIG }
