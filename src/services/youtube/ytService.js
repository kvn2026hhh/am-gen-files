const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync, spawn } = require('child_process');
const youtubedlDefault = require('yt-dlp-exec');
const ffmpegPath = require('ffmpeg-static');
const { youtube: youtubePaths, video: videoPaths } = require('../../config/paths');

const POT_SERVER_ENTRY = 'C:\\tools\\bgutil-pot\\server\\build\\main.js';
const POT_PORT = 4416;

function resolverClienteYtDlp() {
  const localBin = path.resolve(process.cwd(), 'yt-dlp.exe');
  if (fs.existsSync(localBin)) {
    return youtubedlDefault.create(localBin);
  }
  try {
    execSync('yt-dlp --version', { stdio: 'ignore' });
    return youtubedlDefault.create('yt-dlp');
  } catch {
    return youtubedlDefault;
  }
}

const youtubedl = resolverClienteYtDlp();

const FORMATOS_AUDIO = ['mp3', 'm4a', 'wav', 'flac', 'opus'];
const FORMATOS_VIDEO = ['mp4', 'webm', 'mkv'];

function verificarServidorPot() {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${POT_PORT}/`, () => resolve(true));
    req.on('error', () => resolve(false));
    req.setTimeout(500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function gestionarServidorPot() {
  if (!youtubePaths.potTokenServerEnabled) {
    console.log('ℹ️ Servidor PO Token desactivado (POT_TOKEN_YT_SERVER=OFF)');
    return null;
  }

  if (await verificarServidorPot()) {
    console.log(`🔑 Servidor PO Token ya activo en puerto ${POT_PORT}`);
    return null;
  }

  if (!fs.existsSync(POT_SERVER_ENTRY)) {
    console.log('⚠️ POT_TOKEN_YT_SERVER=ON pero no se encontró bgutil-pot. Ejecuta: npm run yt:setup');
    return null;
  }

  console.log(`🔑 Iniciando servidor PO Token en puerto ${POT_PORT}...`);
  const servidor = spawn(process.execPath, [POT_SERVER_ENTRY], {
    stdio: 'ignore',
    windowsHide: true,
  });

  for (let i = 0; i < 16; i++) {
    await new Promise((r) => setTimeout(r, 250));
    if (await verificarServidorPot()) return servidor;
  }

  return servidor;
}

function esValorValido(val) {
  if (!val) return false;
  const limpio = String(val).trim().toLowerCase();
  return limpio !== '' && limpio !== 'none' && limpio !== 'null' && limpio !== 'false';
}

function prepararUrl(rawUrl, permitirPlaylist = false) {
  try {
    const parsed = new URL(rawUrl.trim());
    if (!permitirPlaylist) {
      parsed.searchParams.delete('list');
      parsed.searchParams.delete('index');
      parsed.searchParams.delete('start_radio');
    }
    return parsed.toString();
  } catch {
    return rawUrl.trim();
  }
}

function renderBarraDescarga(porcentaje, velocidad = '', eta = '', etiqueta = '') {
  const anchoBarra = 26;
  const pctSeguro = Math.min(100, Math.max(0, porcentaje));
  const completado = Math.round((anchoBarra * pctSeguro) / 100);
  const barra = '█'.repeat(completado) + '░'.repeat(anchoBarra - completado);
  const infoVel = velocidad ? ` | 🚀 ${velocidad}` : '';
  const infoEta = eta ? ` | ⏱️ ETA ${eta}` : '';
  const tag = etiqueta ? ` [${etiqueta}]` : '';

  process.stdout.write(`\r   [${barra}] ${pctSeguro.toFixed(1)}%${infoVel}${infoEta}${tag}   `);
}

function aplicarAutenticacion(flags) {
  const cookiesFile = process.env.YT_COOKIES_FILE;
  if (esValorValido(cookiesFile) && fs.existsSync(path.resolve(process.cwd(), cookiesFile.trim()))) {
    flags.cookies = path.resolve(process.cwd(), cookiesFile.trim());
    return;
  }
  if (esValorValido(youtubePaths.cookiesBrowser)) {
    flags.cookiesFromBrowser = youtubePaths.cookiesBrowser.trim();
  }
}

async function obtenerTitulo(urlLimpia, permitirPlaylist) {
  const flags = {
    skipDownload: true,
    print: 'title',
    noCheckCertificates: true,
    noWarnings: true,
    extractorArgs: 'youtube:player_client=mweb',
    ...(permitirPlaylist ? { yesPlaylist: true } : { noPlaylist: true }),
  };

  if (esValorValido(youtubePaths.proxy)) {
    flags.proxy = youtubePaths.proxy.trim();
  }

  try {
    const salida = await youtubedl(urlLimpia, flags);
    const lineas = String(salida).trim().split('\n').filter(Boolean);
    if (lineas.length > 1) {
      return `${lineas[0]} (+${lineas.length - 1} en playlist)`;
    }
    return lineas[0] || 'Canción de YouTube';
  } catch {
    return 'Canción de YouTube';
  }
}

function construirOpciones({ formato = 'mp3', permitirPlaylist = false, estrategia = 'mweb-pot' }) {
  const fmt = formato.replace('.', '').toLowerCase();
  const esAudio = FORMATOS_AUDIO.includes(fmt);
  const esVideo = FORMATOS_VIDEO.includes(fmt);

  if (!esAudio && !esVideo) {
    throw new Error(`❌ Formato no soportado: "${fmt}". Usa: ${[...FORMATOS_AUDIO, ...FORMATOS_VIDEO].join(', ')}`);
  }

  const carpetaSalida = esAudio ? youtubePaths.outputDir : videoPaths.inputDir;
  if (!fs.existsSync(carpetaSalida)) {
    fs.mkdirSync(carpetaSalida, { recursive: true });
  }

  const flags = {
    ffmpegLocation: ffmpegPath,
    noCheckCertificates: true,
    newline: true,
    noWarnings: true,
    paths: carpetaSalida,
    output: '%(title)s.%(ext)s',
    ...(permitirPlaylist ? { yesPlaylist: true } : { noPlaylist: true }),
  };

  if (esValorValido(youtubePaths.proxy)) {
    flags.proxy = youtubePaths.proxy.trim();
  }

  if (estrategia === 'mweb-pot') {
    flags.extractorArgs = 'youtube:player_client=mweb';
  } else if (estrategia === 'mweb-cookies') {
    aplicarAutenticacion(flags);
    flags.extractorArgs = 'youtube:player_client=mweb';
  } else if (estrategia === 'android-vr') {
    flags.extractorArgs = 'youtube:player_client=android_vr';
  }

  if (esAudio) {
    flags.extractAudio = true;
    flags.audioFormat = fmt;
    flags.audioQuality = 0;
  } else {
    flags.format = 'bv*+ba/b';
    flags.mergeOutputFormat = fmt;
  }

  return { flags, fmt, esAudio, carpetaSalida };
}

function ejecutarDescarga(urlLimpia, flags, etiqueta) {
  return new Promise((resolve, reject) => {
    const proceso = youtubedl.exec(urlLimpia, flags);
    let archivoFinal = '';
    let tituloDetectado = '';
    let errorBuffer = '';

    proceso.stdout.on('data', (chunk) => {
      const lineas = chunk.toString().split(/[\r\n]+/);
      for (const linea of lineas) {
        const matchProgreso = linea.match(/\[download\]\s+(\d+(?:\.\d+)?)%.*?at\s+([^\s]+).*?ETA\s+([^\s]+)/);
        if (matchProgreso) {
          renderBarraDescarga(parseFloat(matchProgreso[1]), matchProgreso[2], matchProgreso[3], etiqueta);
        }

        const matchDestino =
          linea.match(/\[ExtractAudio\] Destination:\s+(.+)/) ||
          linea.match(/\[Merger\] Merging formats into "(.+)"/) ||
          linea.match(/\[download\] Destination:\s+(.+)/);

        if (matchDestino) {
          archivoFinal = matchDestino[1].trim();
          tituloDetectado = path.parse(archivoFinal).name;
        }
      }
    });

    proceso.stderr.on('data', (chunk) => {
      errorBuffer += chunk.toString();
    });

    proceso.on('close', (code) => {
      if (code === 0) {
        resolve({ archivoFinal, tituloDetectado });
      } else {
        reject(new Error(errorBuffer.trim() || `yt-dlp salió con código ${code}`));
      }
    });
  });
}

async function descargarYoutube({ url, formato = 'mp3', permitirPlaylist = false }) {
  if (!url) {
    throw new Error('❌ Debes proporcionar una URL válida de YouTube. Ej: npm run yt -- "https://..."');
  }

  const servidorPot = await gestionarServidorPot();

  try {
    const urlLimpia = prepararUrl(url, permitirPlaylist);
    console.log(`🔍 Consultando información del enlace...`);
    const titulo = await obtenerTitulo(urlLimpia, permitirPlaylist);

    const estrategias = ['mweb-pot', 'mweb-cookies', 'android-vr'];
    const inicio = Date.now();

    for (let i = 0; i < estrategias.length; i++) {
      const estrategia = estrategias[i];
      const { flags, fmt, esAudio, carpetaSalida } = construirOpciones({
        formato,
        permitirPlaylist,
        estrategia,
      });

      const etiqueta = `${esAudio ? 'AUDIO' : 'VIDEO'} ${fmt.toUpperCase()}`;

      if (i === 0) {
        console.log(`🎶 Canción: ${titulo}`);
        console.log(`📂 Destino: ${carpetaSalida}`);
        if (!permitirPlaylist) console.log(`🔒 Modo pista única activo (ignora playlists)`);
      } else {
        console.log(`\n🔄 Reintentando con estrategia [${estrategia}]...`);
      }

      try {
        const { archivoFinal, tituloDetectado } = await ejecutarDescarga(urlLimpia, flags, etiqueta);
        renderBarraDescarga(100, '', '00:00', etiqueta);
        const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
        const nombreMostrar = tituloDetectado || titulo;
        console.log(`\n✅ Descarga completada en ${segundos}s`);
        console.log(`🎵 Tema: ${nombreMostrar}`);
        console.log(`📄 Archivo: ${archivoFinal ? path.basename(archivoFinal) : `${nombreMostrar}.${fmt}`}`);
        return { titulo: nombreMostrar, archivo: archivoFinal, carpeta: carpetaSalida, formato: fmt };
      } catch (err) {
        const motivoCorto = err.message.split('\n').find((l) => l.includes('ERROR:')) || err.message.slice(0, 120);
        if (i < estrategias.length - 1) {
          console.log(`\n⚠️ Falló [${estrategia}]: ${motivoCorto}`);
          continue;
        }
        console.log('\n');
        if (err.message.includes('403') || err.message.includes('Forbidden')) {
          throw new Error(
            `Bloqueo de red (403 Forbidden) en googlevideo.com.\n` +
            `💡 Tu red corporativa bloquea el streaming de audio. Configura YT_PROXY en tu .env o conéctate por datos móviles/VPN.`
          );
        }
        throw new Error(`yt-dlp falló:\n${err.message}`);
      }
    }
  } finally {
    if (servidorPot && !servidorPot.killed) {
      servidorPot.kill();
    }
  }
}

module.exports = { descargarYoutube };