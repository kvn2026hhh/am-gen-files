const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

const POT_DIR = 'C:\\tools\\bgutil-pot';
const SERVER_DIR = path.join(POT_DIR, 'server');
const BUILD_ENTRY = path.join(SERVER_DIR, 'build', 'main.js');
const POT_PORT = 4416;

const PLUGIN_DEST = path.join(
  process.env.APPDATA || '',
  'yt-dlp',
  'plugins',
  'bgutil-ytdlp-pot-provider'
);

const REPO_URL = ['https://github.com', 'Brainicism', 'bgutil-ytdlp-pot-provider.git'].join('/');
const BRANCH = '1.2.2';
const forzar = process.argv.includes('--force');

/**
 * Verifica si el puerto 4416 está activo y pertenece a bgutil-pot
 */
function verificarEstadoPuerto(puerto) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${puerto}/ping`, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        // bgutil devuelve JSON con version/server_uptime en /ping o 404 Cannot GET /
        const esBgutil =
          body.includes('server_uptime') ||
          body.includes('version') ||
          res.statusCode === 200 ||
          res.statusCode === 404;
        resolve({ activo: true, esBgutil });
      });
    });

    req.on('error', () => resolve({ activo: false, esBgutil: false }));
    req.setTimeout(600, () => {
      req.destroy();
      resolve({ activo: false, esBgutil: false });
    });
  });
}

async function mainSetup() {
  console.log('⚙️ Configurando entorno de descargas YouTube...\n');

  // 0. Validar estado del puerto 4416
  const estadoPuerto = await verificarEstadoPuerto(POT_PORT);
  if (estadoPuerto.activo && estadoPuerto.esBgutil) {
    console.log(`🟢 Servidor PO Token ya está corriendo en http://127.0.0.1:${POT_PORT}`);
  } else if (estadoPuerto.activo) {
    console.log(`⚠️ El puerto ${POT_PORT} está en uso por otro proceso distinto a bgutil-pot.`);
  } else {
    console.log(`⚪ Puerto ${POT_PORT} libre (se encenderá automáticamente al usar npm run yt si POT_TOKEN_YT_SERVER=ON)`);
  }

  // 1. Clonar proveedor de PO Token solo si no existe
  if (!fs.existsSync(SERVER_DIR)) {
    console.log(`📥 Descargando generador de PO Tokens (${REPO_URL})...`);
    execSync(
      `git -c http.sslVerify=false clone --single-branch --branch ${BRANCH} "${REPO_URL}" "${POT_DIR}"`,
      { stdio: 'inherit' }
    );
  } else {
    console.log(`✅ Repositorio ya existe en ${POT_DIR}`);
  }

  // 2. Instalar y compilar solo si falta node_modules o build/main.js (o si pasan --force)
  const faltaCompilar = !fs.existsSync(path.join(SERVER_DIR, 'node_modules')) || !fs.existsSync(BUILD_ENTRY);
  if (faltaCompilar || forzar) {
    console.log('📦 Instalando dependencias y compilando servidor PO Token...');
    execSync('npm install && npx tsc', {
      cwd: SERVER_DIR,
      stdio: 'inherit',
    });
  } else {
    console.log('✅ Dependencias y compilación ya listas (build/main.js existente)');
  }

  // 3. Copiar plugin a AppData de yt-dlp solo si no está registrado (o si pasan --force)
  if (!fs.existsSync(PLUGIN_DEST) || forzar) {
    console.log('🔌 Instalando plugin en AppData de yt-dlp...');
    fs.mkdirSync(PLUGIN_DEST, { recursive: true });
    fs.cpSync(path.join(POT_DIR, 'plugin'), PLUGIN_DEST, { recursive: true });
  } else {
    console.log('✅ Plugin ya registrado en AppData de yt-dlp');
  }

  console.log('\n🚀 ¡Entorno de YouTube listo para usar!');
}

mainSetup();