require('dotenv').config();

const DB_CONFIG = {
    host: process.env.HOST,
    port: Number(process.env.PORT),
    user: process.env.USER,
    password: process.env.PASSWORD,
    database: process.env.DATABASE,
    connectionTimeoutMillis: Number(process.env.TIMEOUT) || 5000,  // En remoto
    ssl: {
        rejectUnauthorized: false // requerido si postgress exige SSL
    }
};


module.exports = { DB_CONFIG }
