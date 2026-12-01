// =====================================================================
// Dados FICTÍCIOS para demonstração, testes de layout e capturas de tela.
// Lê as disciplinas e os tópicos da configuração do edital carregada na página (não há nome de edital aqui),
// gera estudo, simulados, erros e favoritos com um gerador pseudoaleatório de semente fixa e grava no navegador.
// Não usa imagens, nomes de pessoas nem dados reais.
// =====================================================================
'use strict';

// Roda DENTRO da página. Devolve um resumo do que foi criado.
async function semearNaPagina(opcoes) {
  const { semente = 7, diasDeHistorico = 21, aplicarPlanoEstrategico = true, montarCiclo = true } = opcoes || {};
  let s = semente >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const entre = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const escolhe = l => l[Math.floor(rnd() * l.length)];
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoje = new Date(hojeISO() + 'T12:00:00');
  const dia = n => { const d = new Date(hoje); d.setDate(d.getDate() - n); return iso(d); };
  const folhasDe = d => { const l = []; percorrerNos(d.topicos, n => { if (!(n.children && n.children.length)) l.push(n); }); return l; };

  // 1. níveis (um por disciplina, alternando para mostrar os três pesos) e plano estratégico
  const niveis = {}; meusDados.forEach((d, i) => { niveis[d.id] = [1, 3, 0, 2, 4][i % 5]; });
  preferencias.niveis = niveis;
  if (aplicarPlanoEstrategico && !planoAplicado) await aplicarPlano();

  // 2. estudo dos últimos dias: tempo, tópicos concluídos, acertos
  registrosEstudo = []; historicoDiario = {};
  for (let i = diasDeHistorico; i >= 0; i--) {
    if (i > 0 && rnd() < 0.18) continue;   // alguns dias sem estudo
    const sessoes = entre(1, 3);
    for (let k = 0; k < sessoes; k++) {
      const d = escolhe(meusDados), f = folhasDe(d), n = escolhe(f), min = escolhe([25, 30, 45, 50, 60, 75]);
      registrarEstudo({ id: novoId() + k, data: dia(i), discId: d.id, topicoId: n.id, minutos: min, segundos: min * 60, tipo: escolhe(['Teoria', 'Questões', 'Revisão']), origem: 'manual' });
      n.ultimaData = dia(i);
      const tot = entre(5, 15); n.totais = (n.totais || 0) + tot; n.acertos = (n.acertos || 0) + Math.min(tot, Math.round(tot * (0.35 + rnd() * 0.5)));
      if (rnd() < 0.3 && !n.concluido) { n.concluido = true; n.dataConclusao = dia(i); n.diagnostico = n.diagnostico || escolhe(['dominio', 'revisar']); }
    }
  }
  recalcularTemposDosRegistros();

  // 3. simulados: três, melhorando aos poucos (fração das questões de cada disciplina)
  simulados = [];
  [[28, 0.38], [14, 0.5], [3, 0.58]].forEach(([atras, base], i) => {
    const acertos = {};
    meusDados.forEach(d => { const q = questoesDaProva(d.id); acertos[d.id] = Math.max(0, Math.min(q, Math.round(q * (base + (rnd() - 0.5) * 0.25)))); });
    simulados.push({ id: 'demo-sim-' + (i + 1), rotulo: 'Simulado ' + (i + 1), data: dia(atras), acertos });
  });
  preferencias.alertaEliminacao = true;

  // 4. ciclo de estudo no Cronograma
  if (montarCiclo) { try { mcAplicar(mcCalcular()); } catch (e) { /* sem data de prova: segue sem ciclo */ } }

  // 5. revisões, lembretes, erros e favoritos (texto genérico)
  minhasRevisoes = [];
  [0, 0, 1, 3, 5, -2].forEach((delta, i) => {
    const d = meusDados[i % meusDados.length], n = escolhe(folhasDe(d)), dt = new Date(hoje); dt.setDate(dt.getDate() + delta);
    minhasRevisoes.push(normalizarRevisao({ discId: d.id, nodeId: n.id, dataAgendada: iso(dt), tipo: 'Revisão' }));
  });
  lembretes = [{ id: novoId(), texto: 'Refazer o simulado com tempo cronometrado', data: iso(new Date(hoje.getTime() + 2 * 864e5)), status: 'pendente', adiadoEm: null },
               { id: novoId(), texto: 'Organizar o material da semana', data: iso(new Date(hoje.getTime() + 6 * 864e5)), status: 'pendente', adiadoEm: null }];
  cadernoErros = [];
  const motivos = ['Não sabia o conceito', 'Interpretação', 'Distração', 'Pegadinha da banca', 'Cálculo / conta', 'Memória (esqueci)'];
  for (let i = 0; i < 4; i++) {
    const d = meusDados[i % meusDados.length], n = escolhe(folhasDe(d));
    cadernoErros.push({ id: novoId() + i, ordem: Date.now() + i, expandido: false, imgIds: [], criadoEm: dia(i + 1), discId: d.id, topicoId: n.id,
      enunciado: `Questão fictícia ${i + 1} sobre ${nomeSemNumero(n.nome).slice(0, 60)}`, minha: 'Alternativa C', correta: 'Alternativa B', motivo: motivos[i % motivos.length],
      anotacao: 'Anotação de exemplo: reler a regra e refazer duas questões parecidas.', prioridade: i === 0 });
  }
  favoritos = [];
  for (let i = 0; i < 3; i++) { const d = meusDados[i % meusDados.length], n = escolhe(folhasDe(d)); favoritos.push({ id: novoId() + i, discId: d.id, nodeId: n.id, obs: i === 0 ? 'Cai muito. Revisar toda semana.' : '', criadoEm: new Date().toISOString() }); }

  salvarTudo();
  return { disciplinas: meusDados.length, registros: registrosEstudo.length, simulados: simulados.length, erros: cadernoErros.length, revisoes: minhasRevisoes.length, favoritos: favoritos.length };
}

// Serializa a função para rodar na página: pagina.evaluate(semear.codigo, opcoes)
module.exports = { semearNaPagina, codigo: `(${semearNaPagina.toString()})` };
