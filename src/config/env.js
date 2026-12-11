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

const rawFormats = process.env.VIDEO_ALLOWED_FORMATS || 'webm,mkv,mov,avi,flv,wmv,mp4';

const VIDEO_CONFIG = {
    inputDir: process.env.VIDEO_CONVERT_INPUT_DIR,
    outputDir: process.env.VIDEO_CONVERT_OUTPUT_DIR,
    allowedFormats: rawFormats
        .split(',')
        .map(ext => ext.trim().toLowerCase())
        .filter(Boolean)
        .map(ext => (ext.startsWith('.') ? ext : `.${ext}`))
};


module.exports = { DB_CONFIG, VIDEO_CONFIG }
