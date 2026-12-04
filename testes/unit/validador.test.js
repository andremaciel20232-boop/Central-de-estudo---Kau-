'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '../..');
// carrega padroes.js e editais/exemplo.js como o navegador faria
function carregar(arquivo) {
  const janela = {}; janela.window = janela; janela.globalThis = janela;
  vm.createContext(janela);
  for (const f of ['editais/padroes.js', 'motor/validar-edital.js', arquivo]) vm.runInContext(fs.readFileSync(path.join(RAIZ, f), 'utf8'), janela, { filename: f });
  return janela;
}
const J = carregar('editais/exemplo.js');
const exemplo = () => JSON.parse(JSON.stringify(J.EDITAIS.exemplo));
const erros = cfg => Array.from(J.MODELO_validarEdital(cfg, cfg && cfg.id));
const avisos = cfg => Array.from(J.MODELO_avisosEdital(cfg));

test('o exemplo é válido, sem erros e sem avisos', () => {
  assert.deepEqual(erros(J.EDITAIS.exemplo), []);
  assert.deepEqual(avisos(J.EDITAIS.exemplo), []);
});

test('o exemplo é genérico: 3 disciplinas, 2 blocos, marcado como exemplo', () => {
  const c = J.EDITAIS.exemplo;
  assert.equal(c.exemplo, true);
  assert.equal(c.disciplinas.length, 3);
  assert.equal(c.blocos.length, 2);
});

test('configuração ausente ou de outro id gera erro legível', () => {
  assert.match(erros(undefined)[0], /Não existe a configuração/);
  const c = exemplo(); c.id = 'outro';
  assert.match(J.MODELO_validarEdital(c, 'exemplo').join(' '), /difere do nome do arquivo/);
});

test('rejeita disciplina fora de bloco, repetida em dois blocos e bloco com disciplina inexistente', () => {
  let c = exemplo(); c.blocos[1].discs = [];
  assert.match(erros(c).join(' '), /discs: liste/);
  c = exemplo(); c.blocos[0].discs.push('legislacao');
  assert.match(erros(c).join(' '), /mais de um bloco/);
  c = exemplo(); c.blocos[0].discs.push('naoexiste');
  assert.match(erros(c).join(' '), /não existe em disciplinas/);
  c = exemplo(); c.blocos[1].discs = ['legislacao']; c.blocos.pop();
  assert.match(erros(c).join(' '), /não está em nenhum bloco|nenhum bloco/);
});

test('rejeita linhas fora do formato, nível que pula e numeração repetida', () => {
  let c = exemplo(); c.disciplinas[0].linhas[1] = 'texto solto';
  assert.match(erros(c).join(' '), /formato esperado/);
  c = exemplo(); c.disciplinas[0].linhas[1] = '3 2. Pulou nível.';
  assert.match(erros(c).join(' '), /pulou/);
  c = exemplo(); c.disciplinas[0].linhas[1] = '1 1. Repetido.';
  assert.match(erros(c).join(' '), /repetida/);
  c = exemplo(); c.disciplinas[0].linhas[0] = '2 1.1. Começa no nível 2.';
  assert.match(erros(c).join(' '), /primeiro tópico/);
});

test('nível diferente da quantidade de partes da numeração é só aviso (editais reais fazem isso)', () => {
  const c = exemplo(); c.disciplinas[0].linhas.push('1 8.1. Sub-item no nível 1.');
  assert.deepEqual(erros(c), []);
  assert.match(avisos(c).join(' '), /nível 1 mas a numeração tem 2/);
});

test('valida questões, pontos, meta, cor e capa', () => {
  const c = exemplo();
  c.disciplinas[0].questoes = 0; c.disciplinas[1].pontosPorQuestao = -1; c.disciplinas[2].meta = 99; c.disciplinas[0].cor = 'roxo'; c.disciplinas[1].capa = { grad: ['#fff'], icone: 'x' };
  const e = erros(c).join('\n');
  assert.match(e, /questoes/); assert.match(e, /pontosPorQuestao/); assert.match(e, /meta/); assert.match(e, /cor/); assert.match(e, /capa/);
});

test('valida eliminação, plano, regras do Depois do simulado e incidência', () => {
  const c = exemplo();
  c.eliminacao.minimo = 1.5;
  c.plano.horasSemana = [1, 2, 3];
  c.plano.itens.portugues['1'] = 'Z'; c.plano.itens.fantasma = { '1': 'P' };
  c.depoisSimulado.regras.push({ tipo: 'inventada' }, { tipo: 'bloco_baixo_dia_extra', bloco: 'zz', referencia: 'x', disc: 'nada' });
  c.incidencia.unidades[0].faixa = 'Q';
  const e = erros(c).join('\n');
  assert.match(e, /eliminacao\.minimo/); assert.match(e, /horasSemana/); assert.match(e, /use "P", "A" ou "N"/); assert.match(e, /fantasma/);
  assert.match(e, /regras\[3\]\.tipo|regras\[3\]/); assert.match(e, /bloco "zz"/); assert.match(e, /faixa/);
});

test('avisa quando o plano ou a incidência citam tópico que não existe', () => {
  const c = exemplo(); c.plano.itens.portugues['99'] = 'P'; c.incidencia.unidades[0].itens = ['98'];
  const a = avisos(c).join('\n');
  assert.match(a, /"99" não existe/); assert.match(a, /"98"/);
});

test('imagens: aceita caminho relativo simples e data URI; rejeita caminho com ".." ou URL externa', () => {
  let c = exemplo(); c.imagens = { perfil: 'img/perfil.png', banner: null, fundoCabecalho: 'data:image/png;base64,iVBORw0KGgo=', mural: ['img/a.jpg'] };
  assert.deepEqual(erros(c), []);
  c = exemplo(); c.imagens.perfil = '../fora.png'; assert.match(erros(c).join(' '), /imagens\.perfil/);
  c = exemplo(); c.imagens.banner = 'https://exemplo.invalid/x.png'; assert.match(erros(c).join(' '), /imagens\.banner/);
  c = exemplo(); c.imagens.mural = ['a', 'b', 'c', 'd', 'e']; assert.match(erros(c).join(' '), /imagens\.mural/);
});

test('níveis: um edital pode substituir o mapeamento, desde que seja coerente', () => {
  const c = exemplo(); c.niveis = { pesoPorNivel: ['alto', 'medio', 'baixo'], diagnosticoPorNivel: ['nao_estudado', 'revisar', 'dominio'], rotulos: ['Zero', 'Meio', 'Alto'] };
  assert.deepEqual(erros(c), []);
  c.niveis.pesoPorNivel = ['alto', 'enorme', 'baixo'];
  assert.match(erros(c).join(' '), /pesoPorNivel/);
  c.niveis = { pesoPorNivel: ['alto', 'baixo'] }; // faltam diagnóstico e rótulos do mesmo tamanho
  assert.match(erros(c).join(' '), /diagnosticoPorNivel|rotulos/);
});

test('metaSemanal: valida semanas e ganho; com ela não avisa falta de meta', () => {
  const c = exemplo(); c.metaSemanal = { semanas: 3, ganho: 0.05 };
  assert.deepEqual(erros(c), []);
  c.disciplinas.forEach(d => { delete d.meta; });
  assert.doesNotMatch(avisos(c).join(' '), /sem "meta"/);
  c.metaSemanal = { semanas: 0, ganho: 0.9 };
  const e = erros(c).join(' '); assert.match(e, /metaSemanal\.semanas/); assert.match(e, /metaSemanal\.ganho/);
  delete c.metaSemanal; assert.match(avisos(c).join(' '), /sem "meta"/);
});

test('imagens.veuCabecalho: número de 0,4 a 0,95', () => {
  const c = exemplo(); c.imagens.veuCabecalho = 0.7; assert.deepEqual(erros(c), []);
  c.imagens.veuCabecalho = 0.2; assert.match(erros(c).join(' '), /veuCabecalho/);
  c.imagens.veuCabecalho = 'escuro'; assert.match(erros(c).join(' '), /veuCabecalho/);
});

test('imagens.perfilTipo: avatar ou logo', () => {
  const c = exemplo(); c.imagens.perfilTipo = 'logo'; assert.deepEqual(erros(c), []);
  c.imagens.perfilTipo = 'quadrado'; assert.match(erros(c).join(' '), /perfilTipo/);
});

test('imagens.veuBanner: de 0,05 a 0,9', () => {
  const c = exemplo(); c.imagens.veuBanner = 0.2; assert.deepEqual(erros(c), []);
  c.imagens.veuBanner = 0.95; assert.match(erros(c).join(' '), /veuBanner/);
});

test('pontuacao.erroDesconta: booleano', () => {
  const c = exemplo(); c.pontuacao = { erroDesconta: true }; assert.deepEqual(erros(c), []);
  c.pontuacao = { erroDesconta: 'sim' }; assert.match(erros(c).join(' '), /pontuacao/);
});

test('planoTatico: fases em ordem, sem sobreposição, com tarefas em texto', () => {
  const ok = { fases: [{ nome: 'A', deDiasAntes: 100, ateDiasAntes: 51, foco: 'x', tarefas: ['t'] }, { nome: 'B', deDiasAntes: 50, ateDiasAntes: 0, foco: 'y', tarefas: [] }], regras: ['r'], rotinaSemanal: [{ dia: 'Seg', foco: 'f' }] };
  const c = exemplo(); c.planoTatico = JSON.parse(JSON.stringify(ok)); assert.deepEqual(erros(c), []);
  c.planoTatico.fases[1].deDiasAntes = 60; assert.match(erros(c).join(' '), /sobreposição/);
  c.planoTatico = JSON.parse(JSON.stringify(ok)); c.planoTatico.fases[0].tarefas = [1]; assert.match(erros(c).join(' '), /tarefas/);
  c.planoTatico = { fases: [] }; assert.match(erros(c).join(' '), /planoTatico/);
});
