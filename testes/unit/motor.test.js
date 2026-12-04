'use strict';
// Testes do motor (index.html) com o edital de exemplo, num Chromium real.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const A = require('../apoio.js');

let T;
before(async () => { T = await A.iniciarTeste(); });
after(async () => { await T.fim(); });

async function com(opcoes, fn) {
  const r = await A.abrir(T.browser, T.base, opcoes);
  try { return await fn(r.pagina, r); } finally { await r.fechar(); }
}
const semErros = r => assert.deepEqual(r.erros, [], 'erros JS/console: ' + r.erros.join(' | '));

test('carrega o exemplo sem erros, sem pedidos que falham e sem imagens pessoais', () => com({}, async (p, r) => {
  assert.equal(await p.title(), 'Central de Estudos');
  assert.equal(await p.locator('#lat-subtitulo').textContent(), 'Edital de exemplo · Cargo Exemplo');
  assert.equal(await p.locator('#faixa-exemplo').isVisible(), true);
  assert.match(await p.locator('#hr-topicos').textContent(), /0 de 28 tópicos/);
  assert.match(await p.locator('#hr-prova-txt').textContent(), /Cargo Exemplo · 31\/10\/2027/);
  assert.equal(await p.locator('.hr-ola').textContent(), 'Olá.');
  assert.deepEqual(r.falhas, [], 'o motor pediu arquivo inexistente: ' + r.falhas);
  assert.deepEqual(r.externos, [], 'pedido externo inesperado: ' + r.externos);
  semErros(r);
}));

test('3 disciplinas, 2 blocos, questões e pontos vindos da configuração', () => com({}, async (p, r) => {
  const d = await p.evaluate(() => ({
    discs: meusDados.map(x => x.id), blocos: BLOCOS_PROVA.map(b => [b.nome, b.discs.length]),
    q: meusDados.map(x => questoesDaProva(x.id)), pts: meusDados.map(x => pontosDaDisciplina(x.id)), total: TOTAL_QUESTOES, meta: SIM_META
  }));
  assert.deepEqual(d.discs, ['portugues', 'matematica', 'legislacao']);
  assert.deepEqual(d.blocos, [['Bloco I', 2], ['Bloco II', 1]]);
  assert.deepEqual(d.q, [10, 10, 5]); assert.deepEqual(d.pts, [10, 10, 10]); assert.equal(d.total, 25);
  assert.deepEqual(d.meta, { portugues: 7, matematica: 6, legislacao: 3.5 });
  semErros(r);
}));

test('edital inexistente mostra mensagem clara em vez de tela em branco', async () => {
  const r = await A.abrir(T.browser, T.base, { edital: 'nao-existe' });
  try {
    const txt = await r.pagina.locator('body').innerText();
    assert.match(txt, /Configuração do edital inválida/); assert.match(txt, /Não existe a configuração/);
    assert.ok(r.erros.some(e => /Edital inválido/.test(e)));
  } finally { await r.fechar(); }
});

test('config com erro (disciplina fora de bloco) é recusada com a mensagem do validador', async () => {
  const r = await A.abrir(T.browser, T.base, { config: t => t.replace("discs: ['legislacao']", "discs: []") });
  try { assert.match(await r.pagina.locator('body').innerText(), /discs: liste as disciplinas do bloco/); } finally { await r.fechar(); }
});

test('chaves do navegador levam o id do edital e nenhuma identifica pessoa', () => com({}, async (p, r) => {
  await p.evaluate(() => { salvarTudo(); toggleTheme(); salvarPrefsUI({ x: 1 }); });
  const chaves = await p.evaluate(() => Object.keys(localStorage));
  assert.ok(chaves.length >= 3);
  for (const c of chaves) assert.match(c, /^central_[a-z_]+_exemplo_v1$/, 'chave fora do padrão: ' + c);
  const bancos = await p.evaluate(async () => (await indexedDB.databases()).map(d => d.name));
  assert.ok(bancos.every(n => n === 'central_estudos_exemplo_imgs'), bancos.join());
  semErros(r);
}));

test('tema claro e escuro alternam e ficam guardados por edital', () => com({}, async (p, r) => {
  assert.equal(await p.evaluate(() => document.body.classList.contains('light-mode')), false);
  await p.evaluate(() => toggleTheme());
  assert.equal(await p.evaluate(() => localStorage.getItem('central_tema_exemplo_v1')), 'light');
  await p.reload();
  assert.equal(await p.evaluate(() => document.body.classList.contains('light-mode')), true);
  semErros(r);
}));

test('saudação: "Olá." por padrão; com saudacao na configuração vira "Olá, <nome>."; o demo ignora', async () => {
  const cfg = t => t.replace("banca: 'Banca Exemplo',", "banca: 'Banca Exemplo', saudacao: 'Fulano de Teste',");
  await com({}, async p => assert.equal(await p.locator('#hr-ola').textContent(), 'Olá.'));
  await com({ config: cfg }, async (p, r) => { assert.equal(await p.locator('#hr-ola').textContent(), 'Olá, Fulano de Teste.'); semErros(r); });
  await com({ config: cfg, consulta: 'demo=1' }, async p => assert.equal(await p.locator('#hr-ola').textContent(), 'Olá.'));
});

test('níveis: cada botão mostra número e rótulo e o peso aparece ao lado do nome da disciplina', () => com({}, async p => {
  await p.locator('#ci-abrir').click();
  assert.deepEqual(await p.locator('#plano-modal-corpo fieldset').first().locator('label').allInnerTexts().then(l => l.map(x => x.replace(/\s+/g, ' ').trim())), ['0 Nunca estudou', '1 Viu, mas esqueceu', '2 Razoável', '3 Bom', '4 Domina']);
  assert.match(await p.locator('#plano-modal-corpo').innerText(), /0 e 1 = alto; 2 = médio; 3 e 4 = baixo/);
  await p.locator('input[name="nv-portugues"][value="3"]').check({ force: true });
  assert.match(await p.locator('#plano-modal-corpo fieldset legend').first().innerText(), /Língua Portuguesa \(exemplo\) · peso baixo/);
}));

test('meta semanal: média das últimas semanas + ganho, só nas disciplinas sem meta fixa', () => com({ config: t => t.replace("banca: 'Banca Exemplo',", "banca: 'Banca Exemplo', metaSemanal: { semanas: 3, ganho: 0.1 },").replace("questoes: 10, pontosPorQuestao: 1, meta: 7,", "questoes: 10, pontosPorQuestao: 1,").replace("questoes: 5, pontosPorQuestao: 2, meta: 3.5,", "questoes: 5, pontosPorQuestao: 2,") }, async (p, r) => {
  await p.evaluate(() => { planoAtual(); salvarPlano(); });
  const sims = [
    { id: 'a', rotulo: 'S1', data: '2026-11-03', acertos: { portugues: 4, matematica: 5 } },   // semana de 02/11 (legislação só entra na última)
    { id: 'b', rotulo: 'S2', data: '2026-11-10', acertos: { portugues: 5, matematica: 5 } },   // semana de 09/11
    { id: 'c', rotulo: 'S3', data: '2026-11-12', acertos: { portugues: 6, matematica: 6 } },   // mesma semana de 09/11
    { id: 'd', rotulo: 'S4', data: '2026-11-17', acertos: { portugues: 6, matematica: 7, legislacao: 3 } }    // semana de 16/11 (a última)
  ];
  const P = await p.evaluate(s => { simulados = s; const x = simPainel(), por = id => x.linhas.find(l => l.id === id); return { ok: x.ok, semanal: x.linhas.map(l => [l.id, l.semanal]), pt: por('portugues'), mat: por('matematica'), leg: por('legislacao') }; }, sims);
  assert.equal(P.ok, true);
  assert.deepEqual(P.semanal, [['portugues', true], ['matematica', false], ['legislacao', true]]);
  // português (10 questões, ganho 10% = 1): semanas anteriores 4 e 5,5 -> média 4,75 + 1 = 5,75; última semana 6; próxima: (4 + 5,5 + 6) / 3 + 1
  assert.equal(P.pt.media, 6); assert.ok(Math.abs(P.pt.metaAgora - 5.75) < 1e-9); assert.ok(Math.abs(P.pt.meta - (15.5 / 3 + 1)) < 1e-9);
  assert.ok(P.pt.gap < 0 && P.pt.semMeta === false);
  assert.match(P.pt.motivos.join(), /acima da meta da semana/);
  // matemática segue com a meta fixa do edital (6)
  assert.equal(P.mat.semanal, false); assert.equal(P.mat.meta, 6);
  // legislação (5 questões, ganho 0,5): só há uma semana com dados -> sem meta nesta semana; próxima = média + 0,5
  assert.equal(P.leg.semMeta, true); assert.equal(P.leg.metaAgora, null); assert.ok(Math.abs(P.leg.meta - (3 + 0.5)) < 1e-9);
  assert.equal(P.leg.gap, 0);
  await p.evaluate(() => renderizarDepoisSimulado());
  const txt = await p.locator('#ds-corpo').innerText();
  assert.match(txt, /média da semana/); assert.match(txt, /meta da semana 5,8/); assert.match(txt, /sem meta nesta semana \(primeira com simulados\)/); assert.match(txt, /meta da próxima semana/); assert.match(txt, /Sem meta ainda/);
  semErros(r);
}));

test('meta semanal: nunca passa do total de questões; "tudo na meta" só dispara com meta da semana existente', async () => {
  const cfg = t => t.replace("banca: 'Banca Exemplo',", "banca: 'Banca Exemplo', metaSemanal: { ganho: 0.5 },").replace(/, meta: [\d.]+,/g, ',');
  const rodar = sims => com({ config: cfg }, async (p, r) => {
    await p.evaluate(() => planoAtual());
    const P = await p.evaluate(s => { simulados = s; const x = simPainel(); return { meta: x.linhas.map(l => [l.q, l.metaAgora, l.meta]), regras: x.regras }; }, sims);
    P.meta.forEach(([q, agora, prox]) => { assert.ok((agora === null || agora <= q) && prox <= q); });
    semErros(r); return P;
  });
  const perfeito = { portugues: 10, matematica: 10, legislacao: 5 };
  const duas = await rodar([{ id: 'a', rotulo: 'S1', data: '2026-11-03', acertos: perfeito }, { id: 'b', rotulo: 'S2', data: '2026-11-10', acertos: perfeito }]);
  assert.equal(duas.regras.some(t => /Todas as disciplinas na meta/.test(t)), true);    // meta limitada a q e a nota máxima a alcança
  const uma = await rodar([{ id: 'a', rotulo: 'S1', data: '2026-11-03', acertos: perfeito }]);
  assert.equal(uma.regras.some(t => /Todas as disciplinas na meta/.test(t)), false);    // primeira semana: ainda não há meta
});

test('prova já passada: contador mostra "A prova chegou!" e nada quebra', () => com({ agora: '2028-03-01T12:00:00Z' }, async (p, r) => {
  assert.equal(await p.locator('#hr-dias-txt').textContent(), 'A prova chegou!');
  semErros(r);
}));

test('níveis 0 a 4: mapeamento padrão vem de editais/padroes.js', () => com({}, async p => {
  const pesos = await p.evaluate(() => [0, 1, 2, 3, 4].map(pesoDoNivel));
  assert.deepEqual(pesos, ['alto', 'alto', 'medio', 'baixo', 'baixo']);
  assert.equal(await p.evaluate(() => pesoDoNivel(5) + '|' + pesoDoNivel(-1) + '|' + pesoDoNivel(null)), '||');
}));

test('configuração inicial: plano só ativa com o nível de todas as disciplinas; níveis definem o peso', () => com({}, async (p, r) => {
  p.on('dialog', d => d.accept());
  assert.equal(await p.locator('#ci').isVisible(), true);
  await p.locator('#ci-abrir').click();
  assert.equal(await p.locator('#plano-aplicar').isDisabled(), true);
  assert.match(await p.locator('#pl-niv-falta').textContent(), /Falta informar o nível de 3 disciplinas/);
  const escolher = (disc, n) => p.locator(`input[name="nv-${disc}"][value="${n}"]`).check({ force: true });
  await escolher('portugues', 0); await escolher('matematica', 2);
  assert.equal(await p.locator('#plano-aplicar').isDisabled(), true);
  assert.match(await p.locator('#pl-niv-falta').textContent(), /Falta informar o nível de 1 disciplina:/);
  await escolher('legislacao', 4);
  assert.equal(await p.locator('#plano-aplicar').isDisabled(), false);
  assert.match(await p.locator('#nv-peso-portugues').textContent(), /peso alto/);
  assert.match(await p.locator('#nv-peso-matematica').textContent(), /peso médio/);
  assert.match(await p.locator('#nv-peso-legislacao').textContent(), /peso baixo/);

  await Promise.all([p.waitForEvent('download'), p.locator('#plano-aplicar').click()]);
  await p.waitForFunction(() => planoAplicado);
  const r1 = await p.evaluate(() => {
    const marcas = {}; let est = 0;
    meusDados.forEach(d => percorrerNos(d.topicos, n => { if (n.estrela) { est++; (marcas[d.id] = marcas[d.id] || []).push([numeroEdital(n.nome), n.peso, n.diagnostico]); } }));
    const pd = Object.fromEntries(Object.entries(cronograma.plano.questoes).map(([k, v]) => [k, v.pd]));
    return { est, marcas, pd, niveis: planoAplicado.niveis, horas: cronograma.plano.horasSemana, ciOculto: document.getElementById('ci').hidden };
  });
  assert.deepEqual(r1.pd, { portugues: 'alto', matematica: 'medio', legislacao: 'baixo' });
  assert.deepEqual(r1.niveis, { portugues: 0, matematica: 2, legislacao: 4 });
  assert.equal(r1.est, 11);   // 4 + 4 + 3 itens do plano do exemplo
  assert.deepEqual(r1.marcas.portugues.find(m => m[0] === '1'), ['1', 'alto', 'nao_estudado']);   // P, nível 0
  assert.deepEqual(r1.marcas.portugues.find(m => m[0] === '5.1'), ['5.1', 'medio', 'nao_estudado']);   // A
  assert.deepEqual(r1.marcas.matematica.find(m => m[0] === '1.2'), ['1.2', 'alto', 'revisar']);   // nível 2 -> revisar
  assert.equal(r1.ciOculto, true);
  assert.deepEqual(r1.horas, [0, 2, 2, 2, 2, 2, 2]);

  // os níveis e o plano sobrevivem a recarregar a página
  await p.reload();
  assert.equal(await p.evaluate(() => !!planoAplicado && planoAplicado.niveis.legislacao), 4);

  // desfazer devolve tudo ao que era
  await p.locator('#cron-btn-plano, button[onclick="abrirModalPlano()"]').first().evaluate(b => b.click());
  await p.locator('text=Desfazer o plano').click();
  const r2 = await p.evaluate(() => { let est = 0, pesos = 0; meusDados.forEach(d => percorrerNos(d.topicos, n => { if (n.estrela) est++; if (n.peso) pesos++; })); return { est, pesos, pd: Object.values(cronograma.plano.questoes).map(q => q.pd).filter(Boolean), aplicado: planoAplicado }; });
  assert.deepEqual(r2, { est: 0, pesos: 0, pd: [], aplicado: null });
  semErros(r);
}));

test('Registrar Estudo grava tempo e questões e atualiza o Painel', () => com({}, async (p, r) => {
  await p.evaluate(() => openModalEstudo());
  // os <select> originais ficam escondidos atrás do seletor em duas etapas: define o valor direto
  await p.evaluate(() => { const s = document.getElementById('modal-disc'); s.value = 'matematica'; s.dispatchEvent(new Event('change', { bubbles: true })); const t = document.getElementById('modal-topico'); t.value = t.options[1].value; });
  await p.fill('#modal-tempo', '45'); await p.fill('#modal-acertos', '4'); await p.fill('#modal-totais', '5');
  await p.evaluate(() => salvarModal());
  assert.equal(await p.evaluate(() => registrosEstudo.length), 1);
  assert.equal(await p.locator('#hr-tempo').textContent(), '0h 45m');
  const e = await p.evaluate(() => calcularEliminacao().disciplinas.find(d => d.nome.startsWith('Matem')));
  assert.equal(e.ac, 4); assert.equal(e.tot, 5);
  semErros(r);
}));

test('alerta de eliminação: blocos, total e disciplinas vêm da configuração', () => com({}, async (p, r) => {
  await p.locator('#el-chave').click();
  assert.equal(await p.locator('#el-corpo .el-lin').count(), 3);   // Bloco I, Bloco II, Total
  const nomes = await p.locator('#el-corpo .el-lin .el-nome').allTextContents();
  assert.deepEqual(nomes, ['Bloco I', 'Bloco II', 'Total da objetiva']);
  assert.equal(await p.locator('#el-dis .el-ld').count(), 3);
  assert.match(await p.locator('#el-sub').textContent(), /abaixo de 30%/);
  // 1 simulado: legislação zerada, português e matemática abaixo de 30% do bloco
  await p.evaluate(() => { simulados.push({ id: 'a', rotulo: 'S1', data: '2026-11-30', acertos: { portugues: 2, matematica: 3, legislacao: 0 } }); salvarTudo(); });
  const R = await p.evaluate(() => calcularEliminacao());
  assert.equal(R.blocos[0].status, 'abaixo'); assert.equal(R.blocos[0].minimo, 6);   // 30% de 20 pontos
  assert.equal(R.blocos[1].minimo, 3);   // legislação: 5 questões x 2 pontos = 10 pontos; 30% = 3
  assert.equal(R.disciplinas.find(d => d.nome.startsWith('Legis')).status, 'zero');
  assert.equal(R.total.pontos, 30);
  assert.match(await p.locator('#el-aviso-disc').textContent(), /Nenhuma disciplina pode zerar/);
  assert.match(await p.locator('#el-dis p.el-det').first().textContent(), /No edital de exemplo, zerar/);
  semErros(r);
}));

test('eliminação: zerarElimina=false e mínimo de 50% vindos da configuração', () => com({ config: t => t.replace('minimo: 0.30', 'minimo: 0.50').replace('zerarElimina: true', 'zerarElimina: false') }, async (p, r) => {
  await p.locator('#el-chave').click();
  assert.equal(await p.locator('#el-dis').count(), 0);
  assert.match(await p.locator('#el-sub').textContent(), /abaixo de 50%/);
  assert.doesNotMatch(await p.locator('#el-sub').textContent(), /zerada/);
  await p.evaluate(() => { simulados.push({ id: 'a', rotulo: 'S1', data: '2026-11-30', acertos: { portugues: 2, matematica: 3, legislacao: 0 } }); salvarTudo(); });
  const R = await p.evaluate(() => calcularEliminacao());
  assert.equal(R.blocos[0].minimo, 10); assert.equal(R.chanceAlguma, null);
  assert.equal(await p.locator('#el-aviso-disc').count(), 0);
  semErros(r);
}));

test('simulados: formulário, lista e gráfico com 2 blocos', () => com({}, async (p, r) => {
  await p.locator('#sm-novo').click();
  assert.equal(await p.locator('#sm-form fieldset').count(), 2);
  await p.fill('[data-sm="portugues"]', '7'); await p.fill('[data-sm="matematica"]', '6'); await p.fill('[data-sm="legislacao"]', '9');
  await p.locator('#sm-form button[type=submit]').click();
  assert.match(await p.locator('#sm-erro').textContent(), /Legislação.*0 a 5/);   // 9 > 5 questões
  await p.fill('[data-sm="legislacao"]', '4');
  await p.locator('#sm-form button[type=submit]').click();
  assert.equal(await p.evaluate(() => simulados.length), 1);
  assert.equal(await p.locator('#sm-corpo .sm-it').count(), 1);
  const leg = await p.locator('#sm-corpo .sm-leg').innerText();
  assert.match(leg, /Bloco I/); assert.match(leg, /Bloco II/); assert.doesNotMatch(leg, /Bloco III/); assert.match(leg, /mínimo 30%/);
  assert.match(await p.locator('#sm-sub').textContent(), /1 simulado registrado/);
  semErros(r);
}));

test('Depois do simulado: as 3 regras da configuração disparam e as horas continuam somando o total', () => com({}, async (p, r) => {
  await p.evaluate(() => { planoAtual(); salvarPlano(); });
  const rodar = acertos => p.evaluate(a => { simulados = [{ id: 'x', rotulo: 'S', data: '2026-11-30', acertos: a }]; const P = simPainel(); return { ok: P.ok, regras: P.regras, soma: P.linhas.reduce((s, l) => s + l.sug, 0), H: P.H, linhas: P.linhas.map(l => [l.id, l.hoje, l.sug]) }; }, acertos);
  const baixo = await rodar({ portugues: 3, matematica: 3, legislacao: 1 });
  assert.equal(baixo.ok, true);
  assert.equal(baixo.regras.length, 2);
  assert.match(baixo.regras[0], /^Bloco I em 6 de 20 \(referência: 11\): 10% das horas de Português passam para Matemática\.$/);
  assert.match(baixo.regras[1], /^Bloco II em 1 de 5 \(referência: 3\): mais um dia de Legislação/);
  assert.ok(Math.abs(baixo.soma - baixo.H) < 0.51, `soma ${baixo.soma} vs ${baixo.H}`);
  const naMeta = await rodar({ portugues: 8, matematica: 7, legislacao: 5 });
  assert.equal(naMeta.regras.length, 1);
  assert.match(naMeta.regras[0], /^Todas as disciplinas na meta: 10% das horas de Legislação passam para Matemática\.$/);
  const meio = await rodar({ portugues: 6, matematica: 5, legislacao: 4 });
  assert.equal(meio.regras.length, 0);   // bloco I em 11 (não abaixo), bloco II em 4, nem todas na meta
  await p.evaluate(() => renderizarDepoisSimulado());
  assert.match(await p.locator('#ds-sub').textContent(), /de 25\./);
  semErros(r);
}));

test('Depois do simulado sem regras na configuração: só meta e risco de zerar', () => com({ config: t => t.replace(/depoisSimulado: \{[\s\S]*?\n  \},\n/, 'depoisSimulado: { regras: [] },\n') }, async (p, r) => {
  await p.evaluate(() => { planoAtual(); simulados = [{ id: 'x', rotulo: 'S', data: '2026-11-30', acertos: { portugues: 3, matematica: 3, legislacao: 1 } }]; });
  const P = await p.evaluate(() => { const x = simPainel(); return { regras: x.regras, ok: x.ok }; });
  assert.equal(P.ok, true); assert.deepEqual(P.regras, []);
  semErros(r);
}));

test('Montar ciclo calcula e aplica o ciclo no Cronograma', () => com({}, async (p, r) => {
  await p.evaluate(() => { navigate('cronograma'); abrirMontarCiclo(); });
  const R = await p.evaluate(() => { const x = mcCalcular(); return { n: x.discs.length, H: x.H, dias: x.dias.length, cabe: x.cabe }; });
  assert.equal(R.n, 3); assert.ok(R.H > 0 && R.dias > 0);
  const aplicou = await p.evaluate(() => mcAplicar(mcCalcular()));
  assert.equal(aplicou, true);
  const c = await p.evaluate(() => ({ modo: cronograma.modo, dias: cronograma.dias.length, discs: [...new Set(cronograma.dias.flatMap(d => d.sessoes.map(s => s.disc)))].sort() }));
  assert.equal(c.modo, 'ciclo'); assert.ok(c.dias >= 3); assert.deepEqual(c.discs, ['legislacao', 'matematica', 'portugues']);
  await p.evaluate(() => { fecharMontarCiclo(); renderizarCronograma(); });
  semErros(r);
}));

test('cronômetro inicia, pausa e para sem erro', () => com({}, async (p, r) => {
  await p.evaluate(() => iniciarCronometro());
  assert.equal(await p.evaluate(() => sessaoTimerEmCurso()), true);
  await p.evaluate(() => pausarCronometro());
  await p.evaluate(() => { timerInterval = null; });
  semErros(r);
}));

test('revisões: agendar e concluir; contador do menu acompanha', () => com({}, async (p, r) => {
  await p.evaluate(() => {
    const d = meusDados[0], n = d.topicos[0];
    minhasRevisoes.push(normalizarRevisao({ discId: d.id, nodeId: n.id, dataAgendada: hojeISO(), tipo: 'Revisão' }));
    salvarTudo(); navigate('revisoes');
  });
  assert.equal(await p.locator('#lat-cont-revisoes').textContent(), '1');
  const id = await p.evaluate(() => minhasRevisoes[0].id);
  await p.evaluate(i => concluirRev(i, 7), id);
  assert.equal(await p.evaluate(() => minhasRevisoes.some(x => x.status === 'concluida' || x.concluidaEm)), true);
  semErros(r);
}));

test('caderno de erros e favoritos renderizam e alternam', () => com({}, async (p, r) => {
  await p.evaluate(() => {
    const d = meusDados[1], n = d.topicos[0];
    cadernoErros.push({ id: novoId(), discId: d.id, topicoId: n.id, nodeId: n.id, enunciado: 'Questão fictícia de exemplo', motivo: 'Distração', imgIds: [], criadoEm: new Date().toISOString() });
    alternarFavorito(d.id, n.id);
    navigate('erros'); renderizarVitrineErros(); navigate('favoritos');
  });
  assert.equal(await p.evaluate(() => favoritos.length), 1);
  await p.evaluate(() => { const f = favoritos[0]; alternarFavorito(f.discId, f.nodeId); });
  assert.equal(await p.evaluate(() => favoritos.length), 0);
  semErros(r);
}));

test('backup: exporta e restaura; o arquivo leva o id do edital e nenhum dado pessoal', () => com({}, async (p, r) => {
  p.on('dialog', d => d.accept());
  await p.evaluate(() => { simulados.push({ id: 's', rotulo: 'S1', data: '2026-11-30', acertos: { portugues: 5, matematica: 5, legislacao: 2 } }); registrarEstudo({ id: novoId(), data: hojeISO(), discId: 'portugues', topicoId: meusDados[0].topicos[0].id, minutos: 30, segundos: 1800, tipo: 'Teoria', origem: 'manual' }); salvarTudo(); });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => exportarBackup())]);
  const arq = await dl.path();
  const txt = fs.readFileSync(arq, 'utf8'), j = JSON.parse(txt);
  assert.equal(j.app, 'Central_Estudos_exemplo'); assert.equal(j.edital, 'exemplo');
  assert.match(dl.suggestedFilename(), /^backup_central_estudos_exemplo_\d{4}-\d{2}-\d{2}\.json$/);
  assert.equal(j.simulados.length, 1);
  // o backup só leva o estado da central: nenhum campo de identificação da pessoa
  const permitidas = ['app', 'edital', 'dataExportacao', 'dados', 'revisoes', 'registrosEstudo', 'historicoDiario', 'lembretes', 'planoDia', 'cadernoErros', 'cronograma', 'preferencias', 'versaoDados', 'migracaoEtapa3', 'simulados', 'planoAplicado', 'favoritos', 'imagens'];
  assert.deepEqual(Object.keys(j).filter(k => !permitidas.includes(k)), []);
  for (const t of (process.env.TERMOS_PROIBIDOS || '').split(',').filter(x => x.trim().length >= 3)) assert.ok(!txt.toLowerCase().includes(t.trim().toLowerCase()), 'termo proibido no backup: ' + t);
  // restaura em outra sessão
  const r2 = await A.abrir(T.browser, T.base, {});
  try {
    r2.pagina.on('dialog', d => d.accept());
    await r2.pagina.setInputFiles('input[onchange="importarBackup(event)"]', arq);
    await r2.pagina.waitForFunction(() => simulados.length === 1);
    assert.equal(await r2.pagina.evaluate(() => registrosEstudo.length), 1);
    assert.equal(await r2.pagina.locator('#hr-tempo').textContent(), '0h 30m');
    semErros(r2);
  } finally { await r2.fechar(); }
  semErros(r);
}));

test('backup de outro edital pede confirmação antes de restaurar', () => com({}, async (p, r) => {
  let msg = '';
  p.on('dialog', d => { msg = msg || d.message(); d.dismiss(); });
  const f = require('path').join(require('os').tmpdir(), 'outro-edital-' + process.pid + '.json');
  fs.writeFileSync(f, JSON.stringify({ app: 'Central_Estudos_outro', edital: 'outro', dados: [] }));
  await p.setInputFiles('input[onchange="importarBackup(event)"]', f);
  await p.waitForTimeout(200);
  assert.match(msg, /backup é do edital "outro"/);
  fs.unlinkSync(f);
}));

test('imagens opcionais: com caminho configurado a central usa; sem caminho não pede arquivo algum', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  const r = await A.abrir(T.browser, T.base, { config: t => t.replace('imagens: { perfil: null, banner: null, fundoCabecalho: null, mural: [] }', `imagens: { perfil: '${png}', banner: '${png}', fundoCabecalho: '${png}', mural: ['${png}'] }`) });
  try {
    const d = await r.pagina.evaluate(() => ({ av: document.getElementById('lat-perfil').src.slice(0, 19), ban: document.documentElement.style.getPropertyValue('--lat-banner').slice(0, 14), hr: document.getElementById('hr').style.getPropertyValue('--hr-img').slice(0, 14), fotos: document.querySelectorAll('#fi-faixa .fi-item:not(.sem-foto)').length, vazias: document.querySelectorAll('#fi-faixa .fi-item.sem-foto').length }));
    assert.equal(d.av, 'data:image/png;base'); assert.match(d.ban, /^url\("data:ima/); assert.match(d.hr, /^url\("data:ima/);
    assert.equal(d.fotos, 1); assert.equal(d.vazias, 3);
    semErros(r);
  } finally { await r.fechar(); }
  await com({}, async (p, r2) => {
    assert.equal(await p.locator('#fi-faixa .fi-item.sem-foto').count(), 4);
    assert.deepEqual(r2.falhas, []);
  });
});

test('véu da foto do cabeçalho: padrão 0,9; o edital pode mudar em imagens.veuCabecalho', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';
  const cfg = v => t => t.replace('imagens: { perfil: null, banner: null, fundoCabecalho: null, mural: [] }', `imagens: { perfil: null, banner: null, fundoCabecalho: '${png}', ${v ? `veuCabecalho: ${v}, ` : ''}mural: [] }`);
  await com({ config: cfg(0) }, async p => assert.equal(await p.evaluate(() => document.getElementById('hr').style.getPropertyValue('--hr-veu')), ''));
  await com({ config: cfg(0.7) }, async (p, r) => { assert.equal(await p.evaluate(() => document.getElementById('hr').style.getPropertyValue('--hr-veu')), '0.7'); semErros(r); });
});

test('logotipo no painel lateral: perfilTipo "logo" mostra inteiro, quadrado e em fundo branco', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';
  const cfg = tipo => t => t.replace('imagens: { perfil: null,', `imagens: { perfil: '${png}', ${tipo ? `perfilTipo: '${tipo}', ` : ''}`);
  await com({ config: cfg('logo') }, async (p, r) => {
    const d = await p.evaluate(() => { const a = document.querySelector('.lat-avatar'), cs = getComputedStyle(a), i = a.querySelector('img'); return { logo: a.classList.contains('lat-avatar--logo'), w: a.getBoundingClientRect().width, h: a.getBoundingClientRect().height, bg: cs.backgroundColor, fit: getComputedStyle(i).objectFit, alt: i.alt }; });
    assert.deepEqual(d, { logo: true, w: 132, h: 132, bg: 'rgb(255, 255, 255)', fit: 'contain', alt: 'Logotipo' }); semErros(r);
  });
  await com({ config: cfg('') }, async p => assert.equal(await p.evaluate(() => document.querySelector('.lat-avatar').classList.contains('lat-avatar--logo')), false));
});

test('banner da barra lateral: véu padrão e imagens.veuBanner', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';
  const cfg = v => t => t.replace('banner: null,', `banner: '${png}', ${v ? `veuBanner: ${v}, ` : ''}`);
  await com({ config: cfg(0) }, async p => assert.equal(await p.evaluate(() => document.documentElement.style.getPropertyValue('--lat-veu')), ''));
  await com({ config: cfg(0.25) }, async (p, r) => { assert.equal(await p.evaluate(() => document.documentElement.style.getPropertyValue('--lat-veu')), '0.25'); semErros(r); });
});

test('configuração com 3 blocos de 1 disciplina: gráfico e legenda acompanham os blocos', async () => {
  // reorganiza o exemplo em 3 blocos de 1 disciplina cada
  const r = await A.abrir(T.browser, T.base, { config: t => t.replace(/blocos: \[[\s\S]*?\n  \],/, "blocos: [ { id: 'b1', nome: 'Bloco I', discs: ['portugues'] }, { id: 'b2', nome: 'Bloco II', discs: ['matematica'] }, { id: 'b3', nome: 'Bloco III', discs: ['legislacao'] } ],").replace(/depoisSimulado: \{[\s\S]*?\n  \},\n/, 'depoisSimulado: { regras: [] },\n') });
  try {
    await r.pagina.evaluate(() => { simulados.push({ id: 'a', rotulo: 'A', data: '2026-11-01', acertos: { portugues: 5, matematica: 5, legislacao: 3 } }, { id: 'b', rotulo: 'B', data: '2026-11-15', acertos: { portugues: 6, matematica: 6, legislacao: 4 } }); salvarTudo(); });
    assert.equal(await r.pagina.locator('#sm-corpo .sm-leg > span').count(), 5);   // 3 blocos + mínimo + eixo
    semErros(r);
  } finally { await r.fechar(); }
});

test('mínimo por bloco em pontos (Cebraspe): bloco com mínimo de 12 pts e total com 15 pts', () => com({ config: t => t.replace("{ id: 'b1', nome: 'Bloco I', discs: ['portugues', 'matematica'] },", "{ id: 'b1', nome: 'Bloco I', discs: ['portugues', 'matematica'], minimoPontos: 12 },").replace("minimo: 0.30,", "minimo: 0.30, minimoTotalPontos: 15,") }, async (p, r) => {
  // Português 10 q = 10 pts; Matemática 10 q = 10 pts (bloco I = 20 pts, mínimo 12 = 60%). Legislação 5 q x 2 pts = 10 pts. Total = 30 pts, mínimo 15 = 50%.
  await p.evaluate(() => { simulados = [{ id: 'a', rotulo: 'S1', data: '2026-11-30', acertos: { portugues: 7, matematica: 4, legislacao: 3 } }]; });
  const R = await p.evaluate(() => { const x = calcularEliminacao(); return { b1: [x.blocos[0].pontos, x.blocos[0].frac, x.blocos[0].minimo, x.blocos[0].pct, x.blocos[0].status], total: [x.total.pontos, x.total.frac, x.total.minimo, x.total.pct, x.total.status] }; });
  assert.equal(R.b1[0], 20); assert.ok(Math.abs(R.b1[1] - 0.6) < 1e-9); assert.equal(R.b1[2], 12);
  assert.ok(Math.abs(R.b1[3] - 0.55) < 1e-9); assert.equal(R.b1[4], 'abaixo');   // 11 de 20 pts: abaixo do mínimo de 12
  assert.equal(R.total[0], 30); assert.ok(Math.abs(R.total[1] - 0.5) < 1e-9); assert.equal(R.total[2], 15);
  assert.ok(Math.abs(R.total[3] - 17 / 30) < 1e-9); assert.equal(R.total[4], 'ok');   // 17 de 30 pts: acima de 15
  semErros(r);
}));

const LIQ = t => t.replace("banca: 'Banca Exemplo',", "banca: 'Banca Exemplo', pontuacao: { erroDesconta: true },");

test('pontuação líquida: o formulário pede certos e errados e a nota é certos − errados', () => com({ config: LIQ }, async (p, r) => {
  await p.locator('#sm-novo').click();
  assert.equal(await p.locator('#sm-form [data-sme]').count(), 3);
  await p.fill('[data-sm="portugues"]', '8'); await p.fill('[data-sme="portugues"]', '2');
  await p.fill('[data-sm="matematica"]', '6'); await p.fill('[data-sme="matematica"]', '4');
  await p.fill('[data-sm="legislacao"]', '3'); await p.fill('[data-sme="legislacao"]', '3');   // 3 + 3 > 5 itens
  await p.locator('#sm-form button[type=submit]').click();
  assert.match(await p.locator('#sm-erro').textContent(), /Legislação.*certos \+ errados no máximo 5/);
  await p.fill('[data-sme="legislacao"]', '2');
  await p.locator('#sm-form button[type=submit]').click();
  const s = await p.evaluate(() => ({ s: simulados[0], notas: ['portugues', 'matematica', 'legislacao'].map(i => notaSimulado(simulados[0], i)), r: resumoSimulado(simulados[0]) }));
  assert.deepEqual(s.s.acertos, { portugues: 8, matematica: 6, legislacao: 3 }); assert.deepEqual(s.s.erros, { portugues: 2, matematica: 4, legislacao: 2 });
  assert.deepEqual(s.notas, [6, 2, 1]);
  assert.equal(s.r.total, 9); assert.equal(s.r.blocos[0].ac, 8);   // bloco I: 6 + 2
  assert.match(await p.locator('#sm-corpo .sm-it').first().innerText(), /9 de 25 pts líquidos/);
  assert.match(await p.locator('#sm-sub').textContent(), /1 simulado registrado/);
  semErros(r);
}));

test('pontuação líquida: o alerta de eliminação usa a nota líquida (erros derrubam o bloco)', () => com({ config: LIQ }, async (p, r) => {
  await p.evaluate(() => { simulados = [{ id: 'a', rotulo: 'S', data: '2026-11-30', acertos: { portugues: 8, matematica: 8, legislacao: 4 }, erros: { portugues: 0, matematica: 0, legislacao: 0 } }]; });
  const bom = await p.evaluate(() => { const x = calcularEliminacao(); return [x.blocos[0].pct, x.blocos[0].status]; });
  await p.evaluate(() => { simulados[0].erros = { portugues: 2, matematica: 8, legislacao: 1 }; });
  const ruim = await p.evaluate(() => { const x = calcularEliminacao(); return [x.blocos[0].pct, x.blocos[0].status, x.blocos[0].pontos]; });
  assert.ok(Math.abs(bom[0] - 0.8) < 1e-9); assert.equal(bom[1], 'ok');
  // português 8-2 = 6; matemática 8-8 = 0; bloco I = 6 de 20 pontos = 30%: no limite do mínimo de 30%
  assert.ok(Math.abs(ruim[0] - 0.3) < 1e-9); assert.equal(ruim[2], 20);
  await p.evaluate(() => { simulados[0].erros = { portugues: 2, matematica: 10, legislacao: 0 }; });   // 6 + (-2) = 4 de 20 = 20%
  const abaixo = await p.evaluate(() => { const x = calcularEliminacao(); return [x.blocos[0].pct, x.blocos[0].status]; });
  assert.ok(Math.abs(abaixo[0] - 0.2) < 1e-9); assert.equal(abaixo[1], 'abaixo');
  semErros(r);
}));

test('pontuação líquida: meta semanal e "Depois do simulado" usam a nota líquida; sem ela, nada muda', () => com({ config: t => LIQ(t).replace("banca: 'Banca Exemplo',", "banca: 'Banca Exemplo', metaSemanal: { semanas: 3, ganho: 0 },").replace("questoes: 10, pontosPorQuestao: 1, meta: 7,", "questoes: 10, pontosPorQuestao: 1,") }, async (p, r) => {
  await p.evaluate(() => planoAtual());
  const P = await p.evaluate(() => {
    simulados = [
      { id: 'a', rotulo: 'S1', data: '2026-11-03', acertos: { portugues: 8, matematica: 6, legislacao: 3 }, erros: { portugues: 4, matematica: 0, legislacao: 0 } },   // português líquido 4
      { id: 'b', rotulo: 'S2', data: '2026-11-10', acertos: { portugues: 8, matematica: 6, legislacao: 3 }, erros: { portugues: 0, matematica: 0, legislacao: 0 } },   // 8
      { id: 'c', rotulo: 'S3', data: '2026-11-17', acertos: { portugues: 9, matematica: 6, legislacao: 3 }, erros: { portugues: 1, matematica: 0, legislacao: 0 } }    // 8
    ];
    const x = simPainel(), l = x.linhas.find(y => y.id === 'portugues');
    return { media: l.media, atual: l.metaAgora, proxima: l.meta, ultimo: l.ultimo };
  });
  // meta da última semana = média das semanas anteriores (4 e 8) sem ganho = 6; média da semana = 8; próxima = média de 4, 8, 8
  assert.equal(P.media, 8); assert.equal(P.atual, 6); assert.ok(Math.abs(P.proxima - 20 / 3) < 1e-9); assert.equal(P.ultimo, 8);
  await p.evaluate(() => renderizarDepoisSimulado());
  assert.match(await p.locator('#ds-corpo').innerText(), /pts líquidos/);
  semErros(r);
}));

test('sem erroDesconta o formulário e as contas seguem por acertos (como antes)', () => com({}, async (p, r) => {
  await p.locator('#sm-novo').click();
  assert.equal(await p.locator('#sm-form [data-sme]').count(), 0);
  const n = await p.evaluate(() => notaSimulado({ acertos: { portugues: 7 }, erros: { portugues: 5 } }, 'portugues'));
  assert.equal(n, 7);
  semErros(r);
}));

test('plano tático: sem configuração o cartão fica escondido; com ela mostra a fase do dia, as datas e a próxima fase', async () => {
  const PT = "planoTatico: { titulo: 'Plano tático de teste', fases: [ { nome: 'Fase um', deDiasAntes: 400, ateDiasAntes: 301, foco: 'Foco um', tarefas: ['Tarefa 1a', 'Tarefa 1b'] }, { nome: 'Fase dois', deDiasAntes: 300, ateDiasAntes: 100, foco: 'Foco dois', tarefas: ['Tarefa 2a'] }, { nome: 'Fase três', deDiasAntes: 99, ateDiasAntes: 0, foco: 'Foco três', tarefas: [] } ], regras: ['Regra A'], rotinaSemanal: [{ dia: 'Seg', foco: 'Estudar' }] },";
  const cfg = t => t.replace("banca: 'Banca Exemplo',", "banca: 'Banca Exemplo', " + PT);
  await com({}, async p => assert.equal(await p.locator('#pt').isVisible(), false));
  // exemplo: prova em 31/10/2027; relógio fixo em 01/12/2026 = 334 dias antes -> fase um (400 a 301 dias antes = 26/09/2026 a 03/01/2027)
  await com({ config: cfg }, async (p, r) => {
    assert.equal(await p.locator('#pt').isVisible(), true);
    assert.equal(await p.locator('#pt-tit').textContent(), 'Plano tático de teste');
    assert.equal(await p.locator('#pt-sub').textContent(), 'Fase 1 de 3 · 334 dias para a prova');
    const txt = await p.locator('#pt-corpo').innerText();
    assert.match(txt, /Fase um/); assert.match(txt, /26\/09 a 03\/01 · dia 67 de 100/); assert.match(txt, /Foco um/);
    assert.match(txt, /Tarefa 1a/); assert.match(txt, /Tarefa 1b/);
    assert.match(txt, /Próxima fase: Fase dois em 34 dias \(04\/01\)/);
    assert.equal(await p.locator('#pt-corpo details').count(), 2);   // regras e rotina
    assert.doesNotMatch(txt, /provisória/);
    semErros(r);
  });
  // data da prova mais longe: antes da primeira fase
  await com({ config: cfg }, async (p, r) => {
    await p.evaluate(() => { definirDataProva('2028-04-30'); });
    assert.match(await p.locator('#pt-sub').textContent(), /A primeira fase começa em \d+ dias\./);
    assert.match(await p.locator('#pt-corpo').innerText(), /Próxima: Fase um/);
    await p.evaluate(() => { definirDataProva('2026-12-01'); });   // dia da prova: última fase
    assert.match(await p.locator('#pt-corpo').innerText(), /Fase três[\s\S]*Esta é a última fase/);
    await p.evaluate(() => { definirDataProva('2026-11-01'); });   // já passou
    assert.equal(await p.locator('#pt-sub').textContent(), 'A prova já passou.');
    await p.evaluate(() => { definirDataProva(''); });
    assert.match(await p.locator('#pt-sub').textContent(), /Defina a data da prova/);
    semErros(r);
  });
  // data provisória: aviso até confirmar
  await com({ config: t => cfg(t).replace("banca: 'Banca Exemplo',", "banca: 'Banca Exemplo', dataProvisoria: true,") }, async (p, r) => {
    assert.match(await p.locator('#pt-corpo').innerText(), /A data da prova é provisória/);
    await p.evaluate(() => { document.getElementById('hr-prova-in').value = '2027-10-31'; salvarDataProva({ preventDefault() {} }); });
    assert.doesNotMatch(await p.locator('#pt-corpo').innerText(), /A data da prova é provisória/);
    semErros(r);
  });
});
