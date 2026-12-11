const fs = require('fs');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const { video: videoPaths } = require('../../config/paths');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

function timemarkToSeconds(timemark) {
  if (!timemark) return 0;
  const parts = timemark.split(':');
  if (parts.length !== 3) return 0;
  return (parseFloat(parts[0]) || 0) * 3600 +
         (parseFloat(parts[1]) || 0) * 60 +
         (parseFloat(parts[2]) || 0);
}

/**
 * Obtiene duración y códecs actuales del archivo
 */
function analizarVideo(filePath) {
  return new Promise((resolve) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err || !metadata) {
        return resolve({ duration: 0, videoCodec: '', audioCodec: '' });
      }
      const duration = Number(metadata.format?.duration) || 0;
      const videoStream = metadata.streams?.find((s) => s.codec_type === 'video');
      const audioStream = metadata.streams?.find((s) => s.codec_type === 'audio');

      resolve({
        duration: Number.isFinite(duration) ? duration : 0,
        videoCodec: videoStream?.codec_name || '',
        audioCodec: audioStream?.codec_name || ''
      });
    });
  });
}

function renderBarraProgreso(porcentaje, timemark = '', modo = '') {
  const anchoBarra = 26;
  const pctSeguro = Math.min(100, Math.max(0, porcentaje));
  const completado = Math.round((anchoBarra * pctSeguro) / 100);
  const barra = '█'.repeat(completado) + '░'.repeat(anchoBarra - completado);
  const textoTiempo = timemark ? ` | ⏱️ ${timemark.split('.')[0]}` : '';
  const etiquetaModo = modo ? ` [${modo}]` : '';

  process.stdout.write(`\r   [${barra}] ${pctSeguro.toFixed(1)}%${textoTiempo}${etiquetaModo}`);
}

function ejecutarFfmpeg(inputPath, outputPath, options, duracionTotal, etiquetaModo) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .outputOptions(options)
      .on('start', () => {
        if (duracionTotal > 0) renderBarraProgreso(0, '00:00:00', etiquetaModo);
      })
      .on('progress', (progress) => {
        if (duracionTotal > 0 && progress.timemark) {
          const pct = (timemarkToSeconds(progress.timemark) / duracionTotal) * 100;
          renderBarraProgreso(pct, progress.timemark, etiquetaModo);
        } else if (progress.timemark) {
          process.stdout.write(`\r   ⏳ ${progress.timemark.split('.')[0]} [${etiquetaModo}]`);
        }
      })
      .on('end', () => {
        if (duracionTotal > 0) renderBarraProgreso(100, '', etiquetaModo);
        process.stdout.write('\n');
        resolve(outputPath);
      })
      .on('error', (err) => {
        reject(err);
      })
      .save(outputPath);
  });
}

async function convertirArchivo(inputPath, outputPath, formatoDestino) {
  const { duration, videoCodec, audioCodec } = await analizarVideo(inputPath);

  // ESTRATEGIA 1: Remuxing instantáneo (~1 segundo) si los códecs ya son compatibles con MP4/MOV
  const esContenedorMp4 = ['mp4', 'mov'].includes(formatoDestino);
  const videoCompatibleMp4 = ['h264', 'hevc', 'av1'].includes(videoCodec);
  const audioCompatibleMp4 = ['aac', 'mp3', 'opus', ''].includes(audioCodec);

  if (esContenedorMp4 && videoCompatibleMp4) {
    const opcionesCopy = audioCompatibleMp4
      ? ['-c:v copy', '-c:a copy', '-movflags +faststart']
      : ['-c:v copy', '-c:a aac', '-b:a 192k', '-movflags +faststart'];

    try {
      return await ejecutarFfmpeg(inputPath, outputPath, opcionesCopy, duration, 'TURBO COPY');
    } catch {
      process.stdout.write('\r   ⚠️ Copia directa no soportada, pasando a GPU/CPU...\n');
    }
  }

  // ESTRATEGIA 2: Aceleración por GPU (NVIDIA -> Intel QSV -> AMD -> Mac)
  if (esContenedorMp4) {
    const encodersGpu = [
      { nombre: 'GPU NVIDIA', opts: ['-c:v h264_nvenc', '-preset p4', '-cq 23', '-c:a aac'] },
      { nombre: 'GPU INTEL', opts: ['-c:v h264_qsv', '-global_quality 23', '-c:a aac'] },
      { nombre: 'GPU AMD', opts: ['-c:v h264_amf', '-quality speed', '-c:a aac'] },
      { nombre: 'GPU MAC', opts: ['-c:v h264_videotoolbox', '-q:v 65', '-c:a aac'] }
    ];

    for (const gpu of encodersGpu) {
      try {
        return await ejecutarFfmpeg(inputPath, outputPath, gpu.opts, duration, gpu.nombre);
      } catch {
        // Si no tiene esta GPU, prueba la siguiente silenciosamente
      }
    }
  }

  // ESTRATEGIA 3: CPU a máxima velocidad (todos los núcleos + ultrafast)
  const opcionesCpu = formatoDestino === 'webm'
    ? ['-c:v libvpx-vp9', '-crf 32', '-b:v 0', '-deadline realtime', '-cpu-used 5', '-threads 0', '-c:a libopus']
    : ['-c:v libx264', '-preset ultrafast', '-crf 23', '-threads 0', '-c:a aac', '-movflags +faststart'];

  return await ejecutarFfmpeg(inputPath, outputPath, opcionesCpu, duration, 'CPU ULTRAFAST');
}

async function convertirVideos(formatoDestino = 'mp4', forzarSobrescritura = false) {
  const formatoLimpio = formatoDestino.replace('.', '').toLowerCase();
  const entradas = fs.readdirSync(videoPaths.inputDir, { withFileTypes: true });

  const archivosValidos = entradas
    .filter((item) => item.isFile())
    .map((item) => item.name)
    .filter((nombre) => videoPaths.allowedExtensions.includes(path.extname(nombre).toLowerCase()));

  if (archivosValidos.length === 0) {
    console.log(`⚠️ No hay videos compatibles en: ${videoPaths.inputDir}`);
    return [];
  }

  const generados = [];
  const total = archivosValidos.length;

  for (let i = 0; i < total; i++) {
    const archivo = archivosValidos[i];
    const extActual = path.extname(archivo).toLowerCase();
    const indiceTexto = `[${i + 1}/${total}]`;

    if (extActual === `.${formatoLimpio}`) {
      console.log(`⏭️ ${indiceTexto} Omitiendo "${archivo}" (ya está en .${formatoLimpio})`);
      continue;
    }

    const nombreBase = path.parse(archivo).name;
    const rutaOrigen = path.join(videoPaths.inputDir, archivo);
    const rutaDestino = path.join(videoPaths.outputDir, `${nombreBase}.${formatoLimpio}`);

    // Evita reprocesar si ya existe en salida y no se envió --force
    if (fs.existsSync(rutaDestino) && !forzarSobrescritura) {
      console.log(`⏭️ ${indiceTexto} Ya existe "${nombreBase}.${formatoLimpio}", omitiendo (usa --force para sobrescribir)`);
      continue;
    }

    console.log(`🎬 ${indiceTexto} Convirtiendo: ${archivo} -> ${nombreBase}.${formatoLimpio}`);
    const inicio = Date.now();
    await convertirArchivo(rutaOrigen, rutaDestino, formatoLimpio);
    const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
    console.log(`   ⚡ Listo en ${segundos}s`);

    generados.push(rutaDestino);
  }

  console.log(`\n✅ Conversión finalizada. Videos generados: ${generados.length}`);
  return generados;
}

module.exports = { convertirVideos };