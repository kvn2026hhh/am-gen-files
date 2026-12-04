const fs = require('fs');

function leerJson(ruta) {
  if (!fs.existsSync(ruta)) {
    throw new Error(`No se encontró el archivo: ${ruta}`);
  }
  return JSON.parse(fs.readFileSync(ruta, 'utf-8'));
}

function mezclarArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

module.exports = { leerJson, mezclarArray };