'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const { converter, gerarArquivo, slug } = require('../../ferramentas/converter-edital.js');
const RAIZ = path.resolve(__dirname, '../..');

const TEXTO = `
LÍNGUA PORTUGUESA
1 Compreensão de textos.
2 Ortografia
 oficial e acentuação.
3 Sintaxe:
 3.1 Termos da oração.
 3.2Período composto.

MATEMÁTICA E LÓGICA
1 Conjuntos.
1.1 Operações.
1.1.1 União e interseção.
2 Porcentagem.
`;

test('converte títulos, itens, subitens, linhas coladas e continuação de texto', () => {
  const r = converter(TEXTO);
  assert.equal(r.disciplinas.length, 2);
  assert.deepEqual(r.disciplinas.map(d => d.id), ['lingua_portuguesa', 'matematica_e_logica']);
  assert.equal(r.disciplinas[0].nome, 'Língua Portuguesa');
  assert.equal(r.disciplinas[1].nome, 'Matemática e Lógica');
  assert.deepEqual(r.disciplinas[0].linhas, ['1 1. Compreensão de textos.', '1 2. Ortografia oficial e acentuação.', '1 3. Sintaxe:', '2 3.1. Termos da oração.', '2 3.2. Período composto.']);
  assert.deepEqual(r.disciplinas[1].linhas, ['1 1. Conjuntos.', '2 1.1. Operações.', '3 1.1.1. União e interseção.', '1 2. Porcentagem.']);
});

test('nível que pula é ajustado com aviso', () => {
  const r = converter('DISCIPLINA A\n1 Primeiro.\n1.1.1 Pulou.\n');
  assert.equal(r.disciplinas[0].linhas[1], '2 1.1.1. Pulou.');
  assert.match(r.avisos[0], /pulou de nível/);
});

test('slug tira acentos e símbolos', () => { assert.equal(slug('Legislação Militar – PE'), 'legislacao_militar_pe'); assert.equal(slug('1ª fase'), 'd1_fase'); });

function carregar(codigo) {
  const j = {}; j.window = j; j.globalThis = j; vm.createContext(j);
  for (const f of ['editais/padroes.js', 'motor/validar-edital.js']) vm.runInContext(fs.readFileSync(path.join(RAIZ, f), 'utf8'), j);
  vm.runInContext(codigo, j); return j;
}

test('o esqueleto gerado NÃO abre enquanto faltar preencher; completo, passa no validador', () => {
  const r = converter(TEXTO), j = carregar(gerarArquivo('teste', r.disciplinas));
  const erros = Array.from(j.MODELO_validarEdital(j.EDITAIS.teste, 'teste')).join('\n');
  assert.match(erros, /questoes/); assert.match(erros, /blocos: informe/);
  const c = JSON.parse(JSON.stringify(j.EDITAIS.teste));
  c.disciplinas.forEach(d => { d.questoes = 10; });
  c.blocos = [{ id: 'b1', nome: 'Bloco I', discs: c.disciplinas.map(d => d.id) }];
  assert.deepEqual(Array.from(j.MODELO_validarEdital(c, 'teste')), []);
});
