'use strict';
// Confere o edital deste repositório (Câmara Municipal de Picuí, Auxiliar de expediente) contra as regras do próprio edital.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const A = require('../apoio.js');
const RAIZ = path.resolve(__dirname, '../..');
const ID = 'picui-auxiliar-expediente';

const J = {}; J.window = J; J.globalThis = J; vm.createContext(J);
for (const f of ['editais/padroes.js', 'motor/validar-edital.js', `editais/${ID}.js`]) vm.runInContext(fs.readFileSync(path.join(RAIZ, f), 'utf8'), J);
const cfg = J.EDITAIS[ID];

test('a configuração é válida', () => {
  assert.deepEqual(Array.from(J.MODELO_validarEdital(cfg, ID)), []);
});

test('meta semanal ligada e foto do herói configurada e presente', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(cfg.metaSemanal)), { semanas: 3, ganho: 0.05 });
  assert.equal(cfg.imagens.fundoCabecalho, 'img/fundo-cabecalho.webp');
  assert.ok(fs.statSync(path.join(RAIZ, cfg.imagens.fundoCabecalho)).size > 1000);
  assert.ok(cfg.disciplinas.every(d => d.meta === undefined));
});

test('o edital ativo é este', () => assert.match(fs.readFileSync(path.join(RAIZ, 'editais/ativo.js'), 'utf8'), /EDITAL_ATIVO = 'picui-auxiliar-expediente'/));

test('pontuação do edital (item 7): 40 questões, 1.020 pontos, 600 para não ser eliminado', () => {
  const q = cfg.disciplinas.reduce((a, d) => a + d.questoes, 0), pts = cfg.disciplinas.reduce((a, d) => a + d.questoes * d.pontosPorQuestao, 0);
  assert.equal(q, 40);
  assert.ok(Math.abs(pts - 1020) < 1e-9, 'pontos totais ' + pts);
  assert.ok(Math.abs(cfg.eliminacao.minimo * 1020 - 600) < 1e-9);
  assert.equal(cfg.eliminacao.zerarElimina, true);
  // exemplo do edital: 10 acertos em Português, 3 em Informática e 12 nos Específicos = 666,4
  const d = Object.fromEntries(cfg.disciplinas.map(x => [x.id, x])), nota = (id, ac) => ac * d[id].pontosPorQuestao;
  assert.ok(Math.abs(nota('portugues', 10) + nota('informatica', 3) + nota('especificos', 12) - 666.4) < 1e-9);
});

test('conteúdo programático: 13 itens de Português, 5 de Informática e 5 de Específicos', () => {
  const topo = id => cfg.disciplinas.find(x => x.id === id).linhas.filter(l => l.startsWith('1 ')).length;
  assert.equal(topo('portugues'), 13); assert.equal(topo('informatica'), 5); assert.equal(topo('especificos'), 5);
});

let T;
before(async () => { T = await A.iniciarTeste(); });
after(async () => { await T.fim(); });

test('a central abre com este edital, saudação do cliente e sem erros', async () => {
  const r = await A.abrir(T.browser, T.base, { edital: ID });
  try {
    assert.equal(await r.pagina.locator('#hr-ola').textContent(), 'Olá, Kauã Valentim.');
    assert.equal(await r.pagina.locator('#lat-subtitulo').textContent(), 'Auxiliar de Expediente · Câmara de Picuí/PB');
    assert.equal(await r.pagina.locator('#faixa-exemplo').isVisible(), false);
    assert.match(await r.pagina.locator('#hr-prova-txt').textContent(), /14\/02\/2027/);
    assert.match(await r.pagina.locator('#hr-dias-txt').textContent(), /dias? para a prova/);
    assert.deepEqual(r.erros, []); assert.deepEqual(r.falhas, []);   // inclui: a foto do herói carrega (sem 404)
    assert.match(await r.pagina.evaluate(() => document.getElementById('hr').style.getPropertyValue('--hr-img')), /fundo-cabecalho\.webp/);
    const e = await r.pagina.evaluate(() => ({ pts: meusDados.map(d => pontosDaDisciplina(d.id)), min: calcularEliminacao().total.minimo, tot: calcularEliminacao().total.pontos }));
    assert.deepEqual(e.pts.map(x => Math.round(x * 10) / 10), [357, 204, 459]);
    assert.ok(Math.abs(e.tot - 1020) < 1e-9 && Math.abs(e.min - 600) < 1e-6);
  } finally { await r.fechar(); }
});

test('níveis 0 a 4 definem o peso e o plano ativa sem classificação de tópicos', async () => {
  const r = await A.abrir(T.browser, T.base, { edital: ID });
  try {
    r.pagina.on('dialog', d => d.accept());
    await r.pagina.locator('#ci-abrir').click();
    for (const [d, n] of [['portugues', 1], ['informatica', 0], ['especificos', 3]]) await r.pagina.locator(`input[name="nv-${d}"][value="${n}"]`).check({ force: true });
    await Promise.all([r.pagina.waitForEvent('download'), r.pagina.locator('#plano-aplicar').click()]);
    await r.pagina.waitForFunction(() => planoAplicado);
    const pd = await r.pagina.evaluate(() => Object.fromEntries(Object.entries(cronograma.plano.questoes).map(([k, v]) => [k, v.pd])));
    assert.deepEqual(pd, { portugues: 'alto', informatica: 'alto', especificos: 'baixo' });
    assert.deepEqual(r.erros, []);
  } finally { await r.fechar(); }
});
