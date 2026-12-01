// Usado só pelos testes: gera o CSS do Tailwind localmente (o sandbox/CI pode não alcançar a CDN).
const path = require('path');
module.exports = { content: [path.join(__dirname, '../index.html')], theme: { extend: {} }, plugins: [] };
