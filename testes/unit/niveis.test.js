'use strict';
// Guarda do mapeamento de níveis (0 a 4) -> peso. O padrão NÃO pode mudar sem decisão do responsável pelo modelo.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const RAIZ = path.resolve(__dirname, '../..');

const J = {}; J.window = J; vm.createContext(J);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'editais/padroes.js'), 'utf8'), J);

test('mapeamento padrão: 0 e 1 = alto, 2 = médio, 3 e 4 = baixo', () => {
  assert.deepEqual(Array.from(J.MODELO_PADROES.niveis.pesoPorNivel), ['alto', 'alto', 'medio', 'baixo', 'baixo']);
});

test('há 5 níveis (0 a 4) com rótulo e diagnóstico', () => {
  const n = J.MODELO_PADROES.niveis;
  assert.equal(n.rotulos.length, 5); assert.equal(n.diagnosticoPorNivel.length, 5);
  assert.equal(n.rotulos[0], 'Nunca estudei'); assert.equal(n.rotulos[4], 'Domino');
});

test('o mapeamento está escrito em um único lugar: só editais/padroes.js declara pesoPorNivel', () => {
  const alvos = ['index.html', 'motor/validar-edital.js', 'editais/exemplo.js', 'demo/gerar-demo.js'];
  for (const a of alvos) {
    const f = path.join(RAIZ, a); if (!fs.existsSync(f)) continue;
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(!/pesoPorNivel\s*:\s*\[/.test(t), a + ' não deve declarar o mapeamento (use editais/padroes.js)');
    assert.ok(!/['"]alto['"]\s*,\s*['"]alto['"]\s*,\s*['"]medio['"]/.test(t), a + ' repete o mapeamento padrão');
  }
});
