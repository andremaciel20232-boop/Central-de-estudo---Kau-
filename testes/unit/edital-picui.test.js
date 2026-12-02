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
  assert.equal(cfg.imagens.fundoCabecalho, 'img/fundo-cabecalho.jpg');
  assert.equal(cfg.imagens.banner, 'img/banner-lateral.jpg'); assert.ok(cfg.imagens.veuBanner < 0.5, 'véu leve: o banner verde aparece');
  assert.equal(cfg.imagens.perfil, 'img/logo-prefeitura.webp'); assert.equal(cfg.imagens.perfilTipo, 'logo');
  assert.ok(fs.statSync(path.join(RAIZ, cfg.imagens.perfil)).size > 1000);
  assert.ok(fs.statSync(path.join(RAIZ, cfg.imagens.fundoCabecalho)).size > 1000);
  assert.ok(cfg.imagens.veuCabecalho >= 0.4 && cfg.imagens.veuCabecalho < 0.9, 'véu mais leve que o padrão, para a foto aparecer');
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
    assert.match(await r.pagina.evaluate(() => document.getElementById('hr').style.getPropertyValue('--hr-img')), /fundo-cabecalho\.jpg/);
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

test('aba Edital Verticalizado: árvore e tela têm exatamente os tópicos e subtópicos da configuração (77)', async () => {
  const r = await A.abrir(T.browser, T.base, { edital: ID, altura: 900 });
  try {
    await r.pagina.evaluate(() => { navigate('edital'); expandirTodosEdital(); });
    const e = await r.pagina.evaluate(() => {
      const arvore = {}; meusDados.forEach(d => { const l = []; (function ir(ns) { ns.forEach(n => { l.push(`${n.level} ${n.nome}`); ir(n.children || []); }); })(d.topicos); arvore[d.id] = l; });
      const porDisc = [...document.querySelectorAll('#view-edital .edt-linha')].length;
      const nomes = [...document.querySelectorAll('#view-edital .edt-linha')].map(l => l.innerText.replace(/\s+/g, ' ').trim());
      return { arvore, porDisc, nomes, resumo: document.getElementById('hr-topicos').textContent };
    });
    for (const d of cfg.disciplinas) assert.deepEqual(e.arvore[d.id], Array.from(d.linhas).map(l => l.replace(/^(\d) /, '$1 ')), d.id);
    assert.equal(e.porDisc, 77);
    assert.equal(e.nomes.length, 77);
    // o primeiro e o último tópico de cada disciplina aparecem na tela, na ordem do edital
    assert.match(e.nomes[0], /^1\. Leitura e compreensão de textos verbais e não-verbais\./);
    assert.match(e.nomes[12], /^13\. Figuras de linguagem e vícios de linguagem\./);
    assert.match(e.nomes[13], /^1\. Hardware, software e sistemas operacionais/);
    assert.match(e.nomes[76], /^5\.4\. Ética e atendimento ao público no serviço público\./);
    assert.deepEqual(r.erros, []);
  } finally { await r.fechar(); }
});

test('conteúdo do arquivo confere com o texto do Anexo II do edital (itens e subitens, na ordem)', () => {
  // Contagem por disciplina e por grupo, conforme o Anexo II: Português 13; Informática 5 grupos x 3 subitens; Específicos 5 grupos (8, 11, 8, 8 e 4 subitens)
  const por = id => cfg.disciplinas.find(x => x.id === id).linhas;
  assert.equal(por('portugues').length, 13);
  const conta = (id, prefixo) => por(id).filter(l => new RegExp('^2 ' + prefixo + '\\.\\d+\\.').test(l)).length;
  assert.deepEqual([1, 2, 3, 4, 5].map(g => conta('informatica', g)), [3, 3, 3, 3, 3]);
  assert.deepEqual([1, 2, 3, 4, 5].map(g => conta('especificos', g)), [8, 11, 8, 8, 4]);
  assert.equal(por('informatica').length + por('especificos').length, 20 + 44);
});
