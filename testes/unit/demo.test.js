'use strict';
// Script de demonstração: lê a configuração do edital, usa dados fictícios, não mostra preço e pega o contato de um arquivo.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const RAIZ = path.resolve(__dirname, '../..');
const GERAR = path.join(RAIZ, 'demo/gerar-demo.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'demo-'));
const rodar = (...a) => spawnSync(process.execPath, [GERAR, ...a], { encoding: 'utf8', cwd: RAIZ, timeout: 240000 });
const texto = pdf => execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' });

test('o script de demonstração não contém nome de pessoa, edital real, e-mail, telefone nem preço fixos', () => {
  for (const f of ['demo/gerar-demo.js', 'demo/semear.js', 'demo/demo.config.exemplo.json']) {
    const t = fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/^.*PRECO = .*$/m, '');
    assert.doesNotMatch(t, /[\w.-]+@(?!exemplo\.invalid)[\w-]+\.[a-z]{2,}/i, f + ': e-mail fixo');
    assert.doesNotMatch(t, /\(\d{2}\)\s?\d{4,5}-\d{4}/, f + ': telefone fixo');
    assert.doesNotMatch(t, /R\$\s?\d/, f + ': preço fixo');
  }
});

test('recusa contato que fale em preço, antes de gerar qualquer coisa', () => {
  const d = tmp(), c = path.join(d, 'c.json');
  fs.writeFileSync(c, JSON.stringify({ contato: { nome: 'Contato Teste', mensagem: 'Plano por R' + '$ 49 por mês' } }));
  const r = rodar('--contato=' + c, '--saida=' + path.join(d, 'out'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /não pode mostrar preço/);
  assert.equal(fs.existsSync(path.join(d, 'out/apresentacao.pdf')), false);
  fs.rmSync(d, { recursive: true });
});

test('gera capturas e PDF do edital de exemplo, com o contato vindo do arquivo e sem preço', { timeout: 300000 }, () => {
  const d = tmp(), c = path.join(d, 'c.json'), out = path.join(d, 'out');
  fs.writeFileSync(c, JSON.stringify({ contato: { nome: 'Contato de Teste', email: 'teste@exemplo.invalid', telefone: '', site: '', mensagem: 'Mensagem de teste do contato.' } }));
  const r = rodar('--edital=exemplo', '--contato=' + c, '--saida=' + out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const caps = fs.readdirSync(path.join(out, 'capturas')).filter(f => f.endsWith('.png'));
  assert.ok(caps.length >= 9, 'capturas: ' + caps.length);
  const pdf = path.join(out, 'apresentacao.pdf'), t = texto(pdf);
  assert.match(t, /Central de Estudos/); assert.match(t, /Edital de exemplo/);
  assert.match(t, /Contato de Teste/); assert.match(t, /teste@exemplo\.invalid/); assert.match(t, /Mensagem de teste do contato/);
  assert.match(t, /Língua Portuguesa \(exemplo\)/);   // vem da configuração do edital
  assert.doesNotMatch(t, /R\$|\bpre[çc]o\b|\bvalor\b|\binvestimento\b|\bmensalidade\b|\bpix\b/i);
  assert.match(execFileSync('pdfinfo', [pdf], { encoding: 'utf8' }), /Pages:\s+12/);
  fs.rmSync(d, { recursive: true });
});

test('sem arquivo de contato o PDF sai sem página de contato', { timeout: 300000 }, () => {
  const d = tmp(), out = path.join(d, 'out');
  const r = rodar('--edital=exemplo', '--contato=' + path.join(d, 'nao-existe.json'), '--saida=' + out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /sem página de contato/);
  assert.doesNotMatch(texto(path.join(out, 'apresentacao.pdf')), /Vamos montar a sua/);
  fs.rmSync(d, { recursive: true });
});

test('--saida não pode apagar o projeto', () => {
  const r = rodar('--saida=' + RAIZ);
  assert.equal(r.status, 1); assert.match(r.stderr, /escolha uma pasta própria/);
  assert.ok(fs.existsSync(path.join(RAIZ, 'index.html')));
});
