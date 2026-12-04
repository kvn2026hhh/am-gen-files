const fs = require('fs');
const path = require('path');

// ================= CONFIGURACIÓN =================
const ARCHIVO_SALIDA = 'arbol.txt';

// Agrega o quita aquí las carpetas o archivos que NO quieres ver:
const IGNORAR = [
  'node_modules',
  'generados',
  '.git',
  'dist',
  '.next',
//   '.env',
  'arbol.js',
  ARCHIVO_SALIDA
];
// =================================================

let resultado = `${path.basename(process.cwd())}/\n`;

function generarArbol(dir, prefijo = '') {
  const elementos = fs.readdirSync(dir, { withFileTypes: true })
    .filter(item => !IGNORAR.includes(item.name))
    // Ordena: primero carpetas, luego archivos (ambos alfabéticamente)
    .sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));

  elementos.forEach((item, index) => {
    const esUltimo = index === elementos.length - 1;
    const conector = esUltimo ? '└── ' : '├── ';
    const icono = item.isDirectory() ? '📁 ' : '📄 ';

    resultado += `${prefijo}${conector}${icono}${item.name}\n`;

    if (item.isDirectory()) {
      const nuevoPrefijo = prefijo + (esUltimo ? '    ' : '│   ');
      generarArbol(path.join(dir, item.name), nuevoPrefijo);
    }
  });
}

generarArbol('.');
fs.writeFileSync(ARCHIVO_SALIDA, resultado, 'utf8');
console.log(`✅ Árbol generado correctamente en "${ARCHIVO_SALIDA}"`);