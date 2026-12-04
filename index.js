const { main } = require('./src/app.js');

main().catch((err) => {
  console.error('❌ Error fatal:', err.message);
  process.exit(1);
});
