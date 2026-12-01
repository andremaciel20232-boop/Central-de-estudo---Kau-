#!/usr/bin/env node
// =====================================================================
// Converte o texto do conteúdo programático de um edital num esqueleto de configuração (editais/<id>.js).
//
//   node ferramentas/converter-edital.js <conteudo.txt> --id=<id-do-edital> [--saida=editais/<id>.js]
//
// Formato do texto de entrada (o que se copia do PDF do edital):
//   LÍNGUA PORTUGUESA            <- título da disciplina: linha toda em MAIÚSCULAS
//   1 Compreensão de textos.     <- item: número, espaço, texto
//   4.1 Generalidades.           <- subitem: a quantidade de números dá o nível
//   continuação do texto...      <- linha sem número continua o item anterior
//
// O arquivo gerado é um ESQUELETO: questões, blocos e metas ficam em branco de propósito.
// A central não abre enquanto faltar preencher (a tela de erro diz o quê). Revise os tópicos antes de usar.
// =====================================================================
'use strict';
const fs = require('fs');
const path = require('path');

const semAcento = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = t => semAcento(t).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'd$1').slice(0, 30) || 'disciplina';
const ehTitulo = l => { const t = l.trim(); return t.length >= 3 && !/^\d/.test(t) && /\p{L}/u.test(t) && t === t.toLocaleUpperCase('pt-BR') && !/[a-zà-ÿ]/.test(t.replace(/\b(E|DE|DA|DO)\b/g, '')); };
const ITEM = /^\s*(\d+(?:\.\d+)*)(?:\s*[.)-]\s*|\s+)(\S.*)$/;
const ITEM_COLADO = /^\s*(\d+(?:\.\d+)+)(?=\p{L})(.*)$/u;   // "3.1Conceituação": PDFs às vezes perdem o espaço

// Retorna { disciplinas: [{ id, nome, linhas }], avisos: [] }
function converter(texto) {
  const discs = [], avisos = [], usados = new Set();
  let atual = null, ultimo = null, nivelAnterior = 0;
  texto.replace(/^﻿/, '').split(/\r?\n/).forEach((bruta, i) => {
    const l = bruta.replace(/\s+$/, '');
    if (!l.trim()) return;
    const m = ITEM_COLADO.exec(l) || ITEM.exec(l);
    if (!m && ehTitulo(l)) {
      let id = slug(l), n = 2; while (usados.has(id)) id = slug(l) + '_' + n++;
      usados.add(id); atual = { id, nome: l.trim().toLocaleLowerCase('pt-BR').replace(/(^|\s)(\p{L})/gu, (x, a, b) => a + b.toLocaleUpperCase('pt-BR')).replace(/\b(E|De|Da|Do|Das|Dos)\b/g, w => w.toLowerCase()), linhas: [] };
      discs.push(atual); ultimo = null; nivelAnterior = 0; return;
    }
    if (!atual) { avisos.push(`linha ${i + 1} ignorada (antes de qualquer disciplina): ${l.trim().slice(0, 60)}`); return; }
    if (m) {
      let nivel = m[1].split('.').length;
      if (nivel > nivelAnterior + 1) { avisos.push(`${atual.nome}: item ${m[1]} pulou de nível; ajustado para ${nivelAnterior + 1}.`); nivel = nivelAnterior + 1; }
      ultimo = { nivel, numero: m[1], texto: m[2].trim() }; atual.linhas.push(ultimo); nivelAnterior = nivel;
    } else if (ultimo) ultimo.texto += ' ' + l.trim();
    else avisos.push(`linha ${i + 1} ignorada: ${l.trim().slice(0, 60)}`);
  });
  discs.forEach(d => { d.linhas = d.linhas.map(x => `${x.nivel} ${x.numero}. ${x.texto.replace(/\s+/g, ' ').trim()}`); });
  return { disciplinas: discs, avisos };
}

function gerarArquivo(id, disciplinas) {
  const q = s => JSON.stringify(s);
  const discs = disciplinas.map(d => `    {
      id: ${q(d.id)}, nome: ${q(d.nome)}, curto: ${q(d.nome.length > 24 ? d.nome.slice(0, 23) + '…' : d.nome)},
      questoes: 0,            // TODO: quantidade de questões da prova objetiva
      pontosPorQuestao: 1,    // TODO: pontos de cada questão (ou o peso, se o edital pontuar por peso)
      // meta: 0,             // TODO (opcional): acertos esperados num simulado completo
      linhas: [
${d.linhas.map(l => '        ' + q(l)).join(',\n')}
      ]
    }`).join(',\n');
  return `// Edital ${id}: GERADO por ferramentas/converter-edital.js. Complete os itens marcados com TODO. Guia: MODELO.md
(window.EDITAIS = window.EDITAIS || {})[${q(id)}] = {
  esquema: 1,
  id: ${q(id)},
  titulo: 'Central de Estudos',
  subtitulo: '',                  // TODO: cargo · órgão (banca)
  rotuloProva: '',                // TODO: texto ao lado da data da prova
  banca: '',                      // TODO
  dataProvaPadrao: '',            // TODO: 'aaaa-mm-dd'

  disciplinas: [
${discs}
  ],

  blocos: [
    // TODO: { id: 'b1', nome: 'Bloco I', discs: [${disciplinas.slice(0, 2).map(d => q(d.id)).join(', ')}] },   (cada disciplina em exatamente um bloco)
  ],

  eliminacao: { minimo: 0.30, zerarElimina: true },   // TODO: conferir as regras de eliminação do edital

  plano: { versao: 1, horasSemana: [0, 2, 2, 2, 2, 2, 2], itens: {} },   // itens: preencher depois da análise de incidência da banca

  depoisSimulado: { regras: [] },
  frases: [],
  imagens: { perfil: null, banner: null, fundoCabecalho: null, mural: [] }
};
`;
}

module.exports = { converter, gerarArquivo, slug };

if (require.main === module) {
  const args = process.argv.slice(2), arq = args.find(a => !a.startsWith('--'));
  const op = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const m = /^--([^=]+)=(.*)$/.exec(a); return m ? [m[1], m[2]] : []; }).filter(x => x.length));
  if (!arq || !op.id || !/^[a-z0-9_-]+$/.test(op.id)) { console.error('Uso: node ferramentas/converter-edital.js <conteudo.txt> --id=<id-em-minusculas> [--saida=editais/<id>.js]'); process.exit(2); }
  const r = converter(fs.readFileSync(arq, 'utf8'));
  if (!r.disciplinas.length) { console.error('Nenhuma disciplina encontrada: o título de cada disciplina precisa estar em MAIÚSCULAS, numa linha só.'); process.exit(1); }
  const saida = op.saida || path.join('editais', op.id + '.js');
  if (fs.existsSync(saida)) { console.error(`${saida} já existe; nada foi sobrescrito. Escolha outro --saida.`); process.exit(1); }
  fs.writeFileSync(saida, gerarArquivo(op.id, r.disciplinas));
  console.log(`${saida}: ${r.disciplinas.length} disciplinas, ${r.disciplinas.reduce((a, d) => a + d.linhas.length, 0)} tópicos.`);
  r.avisos.forEach(a => console.log('  aviso: ' + a));
  console.log('Falta preencher os TODO (questões, blocos, banca, data) e apontar editais/ativo.js para o novo id.');
}
