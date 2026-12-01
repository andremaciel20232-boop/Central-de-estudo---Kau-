#!/usr/bin/env node
// =====================================================================
// Demonstração reutilizável: capturas de tela e PDF de apresentação da Central de Estudos de um edital.
//
//   node demo/gerar-demo.js [--edital=<id>] [--contato=<arquivo.json>] [--saida=<pasta>]
//
// - Lê a configuração do edital (editais/<id>.js) na própria central. Nada de edital ou de pessoa está neste script.
// - Os dados são FICTÍCIOS (demo/semear.js) e a central abre em ?demo=1: fotos e frases pessoais da configuração são ignoradas.
// - O PDF NÃO mostra preço. O contato vem de um arquivo de configuração (padrão: demo/demo.config.json, fora do git;
//   modelo em demo/demo.config.exemplo.json). Sem o arquivo, o PDF sai sem página de contato.
// - Saída: <saida>/capturas/*.png e <saida>/apresentacao.pdf (padrão: demo/saida/<id>/).
// =====================================================================
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const A = require('../testes/apoio.js');
const { semearNaPagina } = require('./semear.js');

const RAIZ = path.resolve(__dirname, '..');
const PRECO = /R\$|\breais?\b|\bpre[çc]os?\b|\bvalor(es)?\b|\binvestimento\b|\bmensalidade\b|\bparcel|\bpix\b|\bdesconto\b|\bpromo[çc][ãa]o\b|\bor[çc]amento\b|\bcobran[çc]a\b|\bpagamento\b/i;

const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] === undefined ? true : m[2]] : []; }).filter(x => x.length));
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function idAtivo() {
  if (args.edital) return String(args.edital);
  const m = /EDITAL_ATIVO\s*=\s*['"]([a-z0-9_-]+)['"]/.exec(fs.readFileSync(path.join(RAIZ, 'editais/ativo.js'), 'utf8'));
  if (!m) throw new Error('Não achei o edital ativo em editais/ativo.js. Use --edital=<id>.');
  return m[1];
}

// Contato: vem de arquivo; nada é fixo no código. Recusa qualquer menção a preço.
function lerContato() {
  const arq = args.contato ? path.resolve(String(args.contato)) : path.join(__dirname, 'demo.config.json');
  if (!fs.existsSync(arq)) { console.log(`Aviso: ${path.relative(RAIZ, arq)} não existe; o PDF sai sem página de contato (modelo: demo/demo.config.exemplo.json).`); return null; }
  const cfg = JSON.parse(fs.readFileSync(arq, 'utf8')), c = cfg.contato || {};
  for (const [k, v] of Object.entries(c)) if (typeof v === 'string' && PRECO.test(v)) throw new Error(`contato.${k} fala em preço ("${v}"). O PDF de apresentação não pode mostrar preço.`);
  if (/@exemplo\.invalid$/.test(c.email || '')) console.log('Aviso: o contato ainda é o do modelo (exemplo.invalid). Troque antes de enviar ao cliente.');
  const itens = ['nome', 'email', 'telefone', 'site'].filter(k => c[k]);
  return itens.length || c.mensagem ? c : null;
}

const CENAS = [
  { arq: '01-painel-computador', titulo: 'Painel Geral', texto: 'Contagem regressiva para a prova, sequência de estudo, progresso no edital e a missão do dia, tudo numa tela.', viewport: 'pc', antes: () => navigate('dashboard') },
  { arq: '02-painel-celular', titulo: 'No celular', texto: 'A mesma central no bolso: menu inferior, cronômetro sempre à mão e leitura confortável em tela pequena.', viewport: 'cel', antes: () => navigate('dashboard') },
  // a tela de níveis só existe antes de aplicar o plano: desfaz o plano da semeadura e abre a janela com os níveis escolhidos
  { arq: '03-configuracao-inicial', titulo: 'Configuração inicial: seu nível em cada disciplina', texto: 'Antes de ativar o plano, a pessoa informa o nível de 0 (nunca estudei) a 4 (domino). Quem sabe menos recebe mais horas.', viewport: 'pc', antes: () => { navigate('cronograma'); if (planoAplicado) desfazerPlano(); abrirModalPlano(); document.getElementById('plano-modal-corpo').scrollTop = 0; } },
  { arq: '04-edital', titulo: 'Edital verticalizado', texto: 'Todos os tópicos do edital, com marcação de concluído, estrela, peso e diagnóstico. A ordem de estudo nasce daqui.', viewport: 'pc', antes: () => { navigate('edital'); } },
  { arq: '05-montar-ciclo', titulo: 'Montar ciclo', texto: 'O ciclo de estudo é calculado pelo peso de cada disciplina, pelas lacunas e pelos dias até a prova.', viewport: 'pc', antes: () => { navigate('cronograma'); abrirMontarCiclo(); } },
  { arq: '06-simulados', titulo: 'Simulados e alerta de eliminação', texto: 'Registro de acertos por disciplina, evolução por bloco e aviso quando alguma nota estiver perto da eliminação.', viewport: 'pc', antes: () => { navigate('dashboard'); if (!preferencias.alertaEliminacao) alternarAlertaEliminacao(); }, seletor: '#el' , seletor2: '#sm' },
  { arq: '07-depois-do-simulado', titulo: 'Depois do simulado', texto: 'Compara o resultado com a meta de cada disciplina e sugere as horas da próxima rodada. Nada muda sem a confirmação da pessoa.', viewport: 'pc', antes: () => { navigate('dashboard'); }, seletor: '#ds' },
  { arq: '08-caderno-de-erros', titulo: 'Caderno de erros', texto: 'Cada erro vira um cartão com motivo, resposta correta e anotação. Revisar o que errou é o que mais rende.', viewport: 'pc', antes: () => { navigate('erros'); } },
  { arq: '09-revisoes', titulo: 'Pendências e revisões', texto: 'Revisões agendadas, atrasadas e do dia, com o intervalo sugerido pelo diagnóstico do tópico.', viewport: 'pc', antes: () => { navigate('revisoes'); } }
];

(async () => {
  const id = idAtivo();
  const saida = path.resolve(args.saida ? String(args.saida) : path.join(__dirname, 'saida', id)), pastaCap = path.join(saida, 'capturas');
  if (saida === RAIZ || RAIZ.startsWith(saida + path.sep) || saida === path.parse(saida).root) throw new Error('--saida aponta para o projeto ou para uma pasta que o contém; escolha uma pasta própria.');
  fs.rmSync(saida, { recursive: true, force: true }); fs.mkdirSync(pastaCap, { recursive: true });
  const contato = lerContato();
  const srv = await A.servir(), browser = await chromium.launch(), caps = [];
  let meta = null;
  try {
    for (const vp of [{ nome: 'pc', largura: 1280, altura: 800 }, { nome: 'cel', largura: 390, altura: 844 }]) {
      const r = await A.abrir(browser, srv.url, { edital: id, consulta: 'demo=1', largura: vp.largura, altura: vp.altura, tema: 'claro', escala: 2 });
      try {
        r.pagina.on('dialog', d => d.accept());
        await r.pagina.evaluate(semearNaPagina, { semente: 11 });
        await r.pagina.reload({ waitUntil: 'load' }); await A.definirTema(r.pagina, 'claro');
        if (!meta) meta = await r.pagina.evaluate(() => ({ titulo: EDITAL.titulo || 'Central de Estudos', subtitulo: EDITAL.subtitulo || '', banca: EDITAL.banca || '', rotuloProva: EDITAL.rotuloProva || '', exemplo: !!EDITAL.exemplo, disciplinas: EDITAL.disciplinas.map(d => d.nome), blocos: EDITAL.blocos.length, topicos: meusDados.reduce((a, d) => { let n = 0; percorrerNos(d.topicos, () => n++); return a + n; }, 0), dataProva: dataProvaAtual() }));
        for (const c of CENAS.filter(x => x.viewport === vp.nome)) {
          await r.pagina.evaluate(() => { closeModalEstudo(); fecharModalPlano(); fecharModalBackup(); fecharMontarCiclo && fecharMontarCiclo(); });   // começa cada cena sem janela aberta
          await r.pagina.evaluate(c.antes); await r.pagina.waitForTimeout(250);
          const alvo = c.seletor ? r.pagina.locator(c.seletor).first() : null;
          const arq = path.join(pastaCap, c.arq + '.png');
          if (alvo) { await alvo.scrollIntoViewIfNeeded(); await alvo.screenshot({ path: arq }); } else await r.pagina.screenshot({ path: arq });
          caps.push({ ...c, arquivo: arq });
          if (c.seletor2) { const arq2 = path.join(pastaCap, c.arq + '-b.png'); const al2 = r.pagina.locator(c.seletor2).first(); await al2.scrollIntoViewIfNeeded(); await al2.screenshot({ path: arq2 }); caps[caps.length - 1].arquivo2 = arq2; }
        }
        if (r.erros.length) throw new Error('erros JS durante a demonstração: ' + r.erros.join(' | '));
      } finally { await r.fechar(); }
    }
    // ---- PDF
    const img = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
    const paginas = [`<section class="pag capa"><div class="faixa"></div><p class="sup">Apresentação</p><h1>${esc(meta.titulo)}</h1>${meta.subtitulo ? `<p class="sub">${esc(meta.subtitulo)}</p>` : ''}
        <ul class="fatos"><li><b>${meta.disciplinas.length}</b> disciplinas</li><li><b>${meta.blocos}</b> ${meta.blocos === 1 ? 'bloco' : 'blocos'} de prova</li><li><b>${meta.topicos}</b> tópicos do edital</li></ul>
        ${meta.banca ? `<p class="peq">Banca: ${esc(meta.banca)}</p>` : ''}${meta.exemplo ? '<p class="peq">Edital de exemplo: conteúdo fictício.</p>' : ''}</section>`,
      `<section class="pag"><h2>O que é a Central de Estudos</h2><p class="lead">Uma plataforma de estudo montada sobre o edital do seu concurso. Ela organiza o que estudar, por quanto tempo e em que ordem, e acompanha seu desempenho até a prova.</p>
        <div class="grade"><div><h3>Plano sob medida</h3><p>O ciclo de estudo considera o seu nível em cada disciplina, o peso de cada uma na prova e o tempo que falta.</p></div><div><h3>Tudo no edital</h3><p>Cada tópico do edital vira uma tarefa: estudar, revisar, marcar o que já domina.</p></div><div><h3>Constância</h3><p>Cronômetro, sequência de dias, metas diárias e revisões agendadas.</p></div><div><h3>Desempenho</h3><p>Simulados, caderno de erros e alerta de eliminação mostram onde agir primeiro.</p></div></div>
        <p class="peq">Disciplinas: ${meta.disciplinas.map(esc).join(' · ')}</p></section>`,
      ...CENAS.map(c => caps.find(x => x.arq === c.arq)).filter(Boolean).map(c => `<section class="pag tela"><h2>${esc(c.titulo)}</h2><p class="lead">${esc(c.texto)}</p><div class="fotos ${c.viewport}${c.arquivo2 ? ' duas' : ''}"><img src="${img(c.arquivo)}" alt="${esc(c.titulo)}">${c.arquivo2 ? `<img src="${img(c.arquivo2)}" alt="">` : ''}</div><p class="rod">Capturas com dados fictícios.</p></section>`),
      contato ? `<section class="pag fim"><h2>Vamos montar a sua?</h2>${c2(contato)}</section>` : ''].filter(Boolean).join('\n');
    function c2(c) { return `${c.mensagem ? `<p class="lead">${esc(c.mensagem)}</p>` : ''}<ul class="contato">${['nome', 'email', 'telefone', 'site'].filter(k => c[k]).map(k => `<li><span>${{ nome: 'Contato', email: 'E-mail', telefone: 'Telefone', site: 'Site' }[k]}</span><b>${esc(c[k])}</b></li>`).join('')}</ul>`; }
    const css = `@page { size: 297mm 210mm; margin: 0 } *{box-sizing:border-box} body{margin:0;font-family:'Inter','Segoe UI',system-ui,sans-serif;color:#0f172a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .pag{width:297mm;height:210mm;padding:16mm 18mm;page-break-after:always;position:relative;overflow:hidden;background:#fff;display:flex;flex-direction:column;gap:6mm}
      h1{font-size:44pt;margin:0;line-height:1.05;letter-spacing:-.02em} h2{font-size:26pt;margin:0;letter-spacing:-.01em} h3{font-size:13pt;margin:0 0 2mm} p{margin:0}
      .lead{font-size:14pt;line-height:1.45;color:#334155;max-width:230mm} .peq{font-size:10.5pt;color:#475569} .sup{font-size:12pt;letter-spacing:.18em;text-transform:uppercase;color:#047857;font-weight:700}
      .sub{font-size:18pt;color:#334155} .capa{justify-content:center;gap:8mm} .faixa{position:absolute;left:0;top:0;bottom:0;width:10mm;background:#059669}
      .fatos{list-style:none;display:flex;gap:10mm;padding:0;margin:4mm 0;font-size:15pt;color:#334155} .fatos b{font-size:30pt;color:#047857;display:block}
      .grade{display:grid;grid-template-columns:1fr 1fr;gap:6mm} .grade>div{border:1px solid #cbd5e1;border-radius:4mm;padding:6mm;background:#f8fafc} .grade p{font-size:12pt;color:#334155;line-height:1.4}
      .tela{gap:4mm} .fotos{flex:1;min-height:0;display:flex;gap:6mm;align-items:flex-start;justify-content:center} .fotos img{max-height:100%;max-width:100%;object-fit:contain;border:1px solid #cbd5e1;border-radius:3mm;box-shadow:0 2mm 6mm rgba(15,23,42,.15)}
      .fotos.cel img{max-height:118mm;width:auto} .fotos.duas img{max-width:49%} .rod{font-size:9pt;color:#64748b;position:absolute;left:18mm;bottom:8mm}
      .fim{justify-content:center} .contato{list-style:none;padding:0;margin:6mm 0;display:grid;gap:4mm;font-size:16pt} .contato li span{display:block;font-size:10pt;letter-spacing:.12em;text-transform:uppercase;color:#64748b} .contato b{font-weight:700}`;
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(meta.titulo)}: apresentação</title><style>${css}</style></head><body>${paginas}</body></html>`;
    const htmlArq = path.join(saida, 'apresentacao.html'); fs.writeFileSync(htmlArq, html);
    const ctx = await browser.newContext(), pg = await ctx.newPage();
    await pg.setContent(html, { waitUntil: 'load' });
    const pdfArq = path.join(saida, 'apresentacao.pdf');
    await pg.pdf({ path: pdfArq, width: '297mm', height: '210mm', printBackground: true, preferCSSPageSize: true });
    await ctx.close(); fs.unlinkSync(htmlArq);

    // ---- conferência do PDF: sem preço e sem sobras de dados pessoais
    const texto = execFileSync('pdftotext', ['-layout', pdfArq, '-'], { encoding: 'utf8' });
    if (PRECO.test(texto)) { fs.unlinkSync(pdfArq); throw new Error('o PDF mencionou preço (' + (PRECO.exec(texto) || [])[0] + '); arquivo apagado.'); }
    console.log(`Demonstração do edital "${id}" pronta:\n  PDF: ${path.relative(process.cwd(), pdfArq)} (${caps.length + 2 + (contato ? 1 : 0)} páginas)\n  capturas: ${path.relative(process.cwd(), pastaCap)}/ (${fs.readdirSync(pastaCap).length} imagens)`);
  } finally { await browser.close(); await srv.fechar(); }
})().catch(e => { console.error('Falhou: ' + e.message); process.exit(1); });
