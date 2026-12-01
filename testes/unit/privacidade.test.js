'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { verificar } = require('../privacidade/verificar-privacidade.js');

test('o repositório do modelo passa nas regras genéricas de privacidade', () => {
  const r = verificar({});
  assert.deepEqual(r.problemas, []);
  assert.ok(r.arquivos > 10);
});

test('só há imagens que o edital ativo cita em "imagens" (no modelo: nenhuma)', () => {
  const raiz = path.resolve(__dirname, '../..');
  const ativo = /EDITAL_ATIVO\s*=\s*'([^']+)'/.exec(fs.readFileSync(path.join(raiz, 'editais/ativo.js'), 'utf8'))[1];
  const cfg = fs.readFileSync(path.join(raiz, 'editais', ativo + '.js'), 'utf8');
  const citadas = (/imagens\s*:\s*\{[^}]*\}/.exec(cfg) || [''])[0];
  const sobra = fs.existsSync(path.join(raiz, 'img')) ? fs.readdirSync(path.join(raiz, 'img')).filter(f => f !== 'LEIA-ME.txt' && !citadas.includes('img/' + f)) : [];
  assert.deepEqual(sobra, [], 'imagem em img/ que o edital ativo não cita');
});

test('imagem citada pelo edital ativo passa; imagem solta continua reprovada', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'priv-')); fs.mkdirSync(path.join(d, 'img')); fs.mkdirSync(path.join(d, 'editais'));
  fs.writeFileSync(path.join(d, 'editais/ativo.js'), "window.EDITAL_ATIVO = 'x';");
  fs.writeFileSync(path.join(d, 'editais/x.js'), "imagens: { perfil: null, banner: null, fundoCabecalho: 'img/topo.webp', mural: [] }");
  fs.writeFileSync(path.join(d, 'img/topo.webp'), 'x'); fs.writeFileSync(path.join(d, 'img/solta.jpg'), 'x');
  const p = verificar({ raiz: d }).problemas.join('\n');
  assert.doesNotMatch(p, /topo\.webp/); assert.match(p, /solta\.jpg: arquivo de imagem/);
  fs.rmSync(d, { recursive: true });
});

test('o verificador reprova imagem, e-mail, telefone, CPF, preço, URL solta, termo proibido e chave sem id', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'priv-'));
  fs.mkdirSync(path.join(d, 'img'));
  fs.writeFileSync(path.join(d, 'img/foto.jpg'), 'x');
  fs.writeFileSync(path.join(d, 'backup_2026-01-01.json'), '{}');
  // os dados falsos são montados em pedaços para este arquivo de teste não conter dado pessoal literal
  const PII = ['Fale com fulano', '@empresa.com.br ou (81) 98888', '-7777. CPF 123.456.789', '-09. Preço R', '$ 99. Veja https:', '//sitequalquer.com/x. Candidata Maria Souza.'].join('');
  fs.writeFileSync(path.join(d, 'nota.md'), PII);
  fs.writeFileSync(path.join(d, 'index.html'), "<script>localStorage.setItem('central_estudos_v1', 1); localStorage.getItem('central_ok' + SUFIXO_CHAVE)</script>");
  const p = verificar({ raiz: d, termos: ['maria souza'] }).problemas.join('\n');
  for (const esperado of [/arquivo de imagem/, /backup, PDF/, /e-mail "fulano@/, /telefone/, /CPF/, /valor em reais/, /endereço externo/, /termo proibido "maria souza"/, /chave "central_estudos_v1" sem o id/]) assert.match(p, esperado);
  assert.doesNotMatch(p, /central_ok/);
  fs.rmSync(d, { recursive: true });
});

test('termo proibido também vale para acento e maiúsculas', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'priv-'));
  fs.writeFileSync(path.join(d, 'a.txt'), 'Olá, ZÉQUINHA.');
  assert.match(verificar({ raiz: d, termos: ['zequinha'] }).problemas.join(), /termo proibido "zequinha"/);
  fs.rmSync(d, { recursive: true });
});
