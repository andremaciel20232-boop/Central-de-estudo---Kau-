// =====================================================================
// Verificação de layout e contraste: 390 px (celular) e 1280 px (computador), temas claro e escuro.
// Para cada combinação, abre cada tela e cada janela (modal) e confere:
//   1. nenhum erro de JavaScript nem console.error;
//   2. nada vaza para os lados (rolagem horizontal da página ou elemento visível fora da tela);
//   3. contraste de texto (regra color-contrast do axe-core: 4,5:1 para texto normal, 3:1 para texto grande);
//   4. com foto totalmente branca no cabeçalho e na barra lateral, o texto continua legível.
// Uso: node testes/layout/verificar-layout.js [--edital=<id>] [--sem-dados]
// Saída: resumo no terminal, testes/.cache/layout/relatorio.json e capturas em testes/.cache/layout/. Sai com código 1 se algo falhar.
// =====================================================================
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const A = require('../apoio.js');
const { semearNaPagina } = require('../../demo/semear.js');

const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] === undefined ? true : m[2]] : []; }).filter(x => x.length));
const EDITAL = args.edital || 'exemplo';   // o verificador do modelo roda no exemplo; num repositório de cliente use --edital=<id>
const VIEWPORTS = [{ nome: '390', largura: 390, altura: 844 }, { nome: '1280', largura: 1280, altura: 800 }];
const TEMAS = ['claro', 'escuro'];
const SAIDA = path.join(__dirname, '..', '.cache', 'layout');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BRANCA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';   // PNG 1x1 totalmente branco

// telas e janelas a visitar: [rótulo, função executada na página]
const CENAS = [
  ['painel', () => navigate('dashboard')],
  ['painel-alerta', () => { navigate('dashboard'); if (!preferencias.alertaEliminacao) alternarAlertaEliminacao(); document.getElementById('el-dis') && (document.getElementById('el-dis').open = true); }],
  ['painel-simulado-form', () => { navigate('dashboard'); abrirFormSimulado(); }],
  ['edital', () => navigate('edital')],
  ['cronograma', () => navigate('cronograma')],
  ['montar-ciclo', () => { navigate('cronograma'); abrirMontarCiclo(); }],
  ['plano-niveis', () => { fecharMontarCiclo && fecharMontarCiclo(); navigate('cronograma'); abrirModalPlano(); }],
  ['revisoes', () => { fecharModalPlano(); navigate('revisoes'); }],
  ['erros', () => navigate('erros')],
  ['favoritos', () => navigate('favoritos')],
  ['historico', () => navigate('historico')],
  ['registrar-estudo', () => { navigate('dashboard'); openModalEstudo(); }],
  ['backup', () => { closeModalEstudo(); abrirModalBackup(); }]
];

// elementos visíveis que passam da largura da janela sem estarem dentro de uma área com rolagem/corte próprio
function vazamentos() {
  const vw = document.documentElement.clientWidth, achados = [];
  const corta = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(o.overflowX)) return true; } return false; };
  document.querySelectorAll('body *').forEach(el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed' && r.right <= vw + 1) return;
    if (el.closest('svg') && el.tagName !== 'svg') return;
    if (r.right > vw + 1 && !corta(el)) achados.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} (direita ${Math.round(r.right)} > ${vw})`);
  });
  // texto que passa da própria caixa (sobreposição com o vizinho): células, botões, rótulos e títulos sem corte nem rolagem
  const transborda = [];
  document.querySelectorAll('th, td, button, label, h1, h2, h3, h4, p, b, legend').forEach(el => {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || cs.display === 'none' || cs.visibility === 'hidden' || cs.display === 'inline' || parseFloat(cs.opacity) < 0.05 || /(auto|scroll|hidden|clip)/.test(cs.overflowX) || cs.textOverflow === 'ellipsis') return;   // opacidade 0: botões "fantasma" que só aparecem ao passar o mouse
    const comCaixa = ['Top', 'Right', 'Bottom', 'Left'].some(l => parseFloat(cs['border' + l + 'Width']) > 0) || !/rgba?\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)|transparent/.test(cs.backgroundColor);
    const folga = comCaixa ? 1 : 8;   // sem borda nem fundo não há "caixa" para o texto vazar; 8 px de tolerância (ex.: rótulos em maiúsculas)
    // células de tabela não informam transbordo em scrollWidth: mede a caixa do próprio texto
    const rg = document.createRange(); rg.selectNodeContents(el); const t = rg.getBoundingClientRect(), pr = parseFloat(cs.paddingRight) || 0, pl = parseFloat(cs.paddingLeft) || 0;
    const vazaTexto = t.width > 0 && (t.right > r.right - pr + folga || t.left < r.left + pl - folga) && el.children.length === 0;
    if ((vazaTexto || el.scrollWidth > el.clientWidth + folga) && el.clientWidth > 0 && (el.textContent || '').trim()) transborda.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} "${(el.textContent || '').trim().slice(0, 24)}" (${Math.round(Math.max(el.scrollWidth, rg.getBoundingClientRect().width))} > ${el.clientWidth})`);
  });
  achados.push(...transborda.slice(0, 6).map(t => 'texto passa da caixa: ' + t));
  return { rolagemHorizontal: document.documentElement.scrollWidth > vw + 1, principal: (document.getElementById('main-content') || {}).scrollWidth > (document.getElementById('main-content') || {}).clientWidth + 1, itens: achados.slice(0, 8) };
}

// Contraste sobre imagem (o axe não calcula): esconde o texto, fotografa o fundo e usa o PIOR pixel de cada caixa de texto
// (o mais claro para texto claro, o mais escuro para texto escuro). Mínimo de 4,5:1 (3:1 para texto grande).
async function contrasteSobreImagem(pagina, rolagem = 0) {
  await pagina.evaluate(y => { const m = document.getElementById('main-content'); if (m) m.scrollTop = y; window.scrollTo(0, 0); }, rolagem);
  await pagina.waitForTimeout(100);
  const itens = await pagina.evaluate(() => {
    const out = [];
    document.querySelectorAll('.lat-foto *, #hr *').forEach(el => {
      if (el.children.length || !(el.textContent || '').trim()) return;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none' || r.bottom > innerHeight || r.top < 0 || r.right < 0 || r.left > innerWidth) return;
      const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);   // coberto por barra inferior, cronômetro flutuante etc.? então não conta
      if (!topo || !(el === topo || el.contains(topo) || topo.contains(el)) || topo.closest('#barra-inferior, #timer-flutuante, [id*="timer"]')) return;
      out.push({ alvo: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : ''), x: Math.max(0, Math.floor(r.left)), y: Math.max(0, Math.floor(r.top)), w: Math.min(innerWidth, Math.ceil(r.right)) - Math.max(0, Math.floor(r.left)), h: Math.min(innerHeight, Math.ceil(r.bottom)) - Math.max(0, Math.floor(r.top)), cor: cs.color, grande: parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700) });
    });
    window.__itens = out;
    const st = document.createElement('style'); st.id = '__sem-texto'; st.textContent = '.lat-foto *, #hr * { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; } .lat-foto svg *, #hr svg * { opacity: 0 !important; }';
    document.head.appendChild(st);
    return out;
  });
  const pngSem = (await pagina.screenshot()).toString('base64');   // fundo, sem texto
  await pagina.evaluate(() => document.getElementById('__sem-texto').remove());
  const pngCom = (await pagina.screenshot()).toString('base64');   // com texto
  return pagina.evaluate(async ({ pngSem, pngCom, itens }) => {
    const carrega = async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0); return cx; };
    const g = await carrega(pngSem), gTexto = await carrega(pngCom);
    const lum = ([r, gg, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
    const ruins = []; let medidos = 0;
    for (const it of itens) {
      if (it.w < 1 || it.h < 1) continue;
      const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(it.cor); if (!m) continue;
      const fg = [+m[1], +m[2], +m[3]], a = m[4] === undefined ? 1 : +m[4], dBg = g.getImageData(it.x, it.y, it.w, it.h).data, dTx = gTexto.getImageData(it.x, it.y, it.w, it.h).data, d = [];
      // só os pixels que o texto de fato cobre (diferença forte entre com e sem texto): é o fundo sob a letra que importa
      for (let i = 0; i < dBg.length; i += 4) if (Math.abs(dBg[i] - dTx[i]) + Math.abs(dBg[i + 1] - dTx[i + 1]) + Math.abs(dBg[i + 2] - dTx[i + 2]) > 150) d.push(dBg[i], dBg[i + 1], dBg[i + 2], 255);
      if (d.length < 8) continue;   // sem pixel de letra nítido (texto muito pequeno ou translúcido demais): fica a cargo do axe
      // pior fundo = percentil 97 (texto claro) ou 3 (texto escuro) das luminâncias da caixa: ignora o fio de uma borda fina vizinha
      const ls = []; for (let i = 0; i < d.length; i += 4) ls.push(lum([d[i], d[i + 1], d[i + 2]])); ls.sort((a, b) => a - b);
      const claro = lum(fg) > 0.4, pior = claro ? ls[Math.min(ls.length - 1, Math.floor(ls.length * 0.97))] : ls[Math.floor(ls.length * 0.03)];
      // mistura do texto translúcido com o pior fundo
      let ratio;
      if (a >= 0.999) { const l1 = lum(fg); ratio = (Math.max(l1, pior) + 0.05) / (Math.min(l1, pior) + 0.05); }
      else { // aproxima o pior fundo como cinza com a luminância encontrada
        const v = Math.round(255 * Math.pow(pior, 1 / 2.2)), mix = fg.map(ch => ch * a + v * (1 - a)), l1 = lum(mix); ratio = (Math.max(l1, pior) + 0.05) / (Math.min(l1, pior) + 0.05); }
      medidos++;
      const minimo = it.grande ? 3 : 4.5;
      if (ratio < minimo) ruins.push(`${it.alvo} ${ratio.toFixed(2)}:1 (mínimo ${minimo}:1)`);
    }
    return { verificados: itens.length, medidos, ruins };
  }, { pngSem, pngCom, itens });
}

async function verificarCena(pagina, rotulo, funcao) {
  await pagina.evaluate(funcao).catch(e => { throw new Error(`cena "${rotulo}": ${e.message}`); });
  await pagina.waitForTimeout(150);
  const layout = await pagina.evaluate(vazamentos);
  await pagina.evaluate(AXE);
  const axe = await pagina.evaluate(async () => { const r = await axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] }, resultTypes: ['violations', 'incomplete'] }); const f = x => x.nodes.slice(0, 6).map(n => ({ alvo: n.target.join(' '), resumo: (n.any[0] || {}).message || '' })); return { violacoes: r.violations.flatMap(f), duvidas: r.incomplete.reduce((a, x) => a + x.nodes.length, 0) }; });
  return { rotulo, layout, contraste: axe };
}

(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  const srv = await A.servir(), browser = await chromium.launch();
  const relatorio = [], falhas = [], relatorioFotos = [];
  const variantes = [
    { nome: 'sem-dados', semear: false, config: null },
    ...(args['sem-dados'] ? [] : [{ nome: 'com-dados', semear: true, config: null }]),
    { nome: 'foto-do-edital', semear: false, config: null, so: ['painel'], soComFoto: true },
    { nome: 'foto-branca', semear: false, config: t => t.replace(/imagens: \{[^}]*\}/, `imagens: { perfil: null, banner: '${BRANCA}', fundoCabecalho: '${BRANCA}', mural: [] }`), so: ['painel'] }
  ];
  for (const v of variantes) for (const vp of VIEWPORTS) for (const tema of TEMAS) {
    const r = await A.abrir(browser, srv.url, { edital: EDITAL, largura: vp.largura, altura: vp.altura, tema, config: v.config });
    try {
      if (v.soComFoto && !(await r.pagina.evaluate(() => !!(IMAGENS.fundoCabecalho || IMAGENS.banner)))) continue;   // edital sem foto: nada a conferir (o finally fecha)
      r.pagina.on('dialog', d => d.accept());
      // autoteste do verificador: CONTROLE_NEGATIVO=1 tira o véu escuro da foto e a checagem DEVE reprovar
      if (process.env.CONTROLE_NEGATIVO && v.nome === 'foto-branca') await r.pagina.addStyleTag({ content: '#hr::before, .lat-foto::before { display: none !important; } .hr-vidro, .hr-painel { background: transparent !important; }' });
      if (v.semear) { await r.pagina.evaluate(semearNaPagina, { semente: 7 }); await r.pagina.reload(); await A.definirTema(r.pagina, tema); await r.pagina.waitForTimeout(200); }
      for (const [rotulo, fn] of CENAS) {
        if (v.so && !v.so.includes(rotulo)) continue;
        const cena = await verificarCena(r.pagina, rotulo, fn);
        const id = `${v.nome}/${vp.nome}/${tema}/${rotulo}`;
        const problemas = [];
        if (cena.layout.rolagemHorizontal) problemas.push('rolagem horizontal da página');
        if (cena.layout.principal) problemas.push('rolagem horizontal da área principal');
        if (cena.layout.itens.length) problemas.push('fora da tela: ' + cena.layout.itens.join('; '));
        cena.contraste.violacoes.forEach(x => problemas.push(`contraste: ${x.alvo} → ${x.resumo}`));
        if ((v.nome === 'foto-branca' || v.nome === 'foto-do-edital') && rotulo === 'painel') {
          let verificados = 0;
          for (const rol of [0, 350]) {
            const px = await contrasteSobreImagem(r.pagina, rol);
            verificados += px.medidos;
            px.ruins.forEach(x => problemas.push(`contraste sobre ${v.nome === 'foto-branca' ? 'foto branca' : 'a foto do edital'} (rolagem ${rol}): ${x}`));
          }
          if (verificados < 10) problemas.push('contraste sobre foto: poucos textos verificados (' + verificados + ')');
          relatorioFotos.push({ id, verificados });
        }
        relatorio.push({ id, duvidasDeContraste: cena.contraste.duvidas, problemas });
        if (problemas.length) falhas.push({ id, problemas });
        if (['painel', 'plano-niveis', 'montar-ciclo'].includes(rotulo)) await r.pagina.screenshot({ path: path.join(SAIDA, `${id.replace(/\//g, '_')}.png`) });
      }
      if (r.erros.length) falhas.push({ id: `${v.nome}/${vp.nome}/${tema}/erros-js`, problemas: r.erros });
      if (r.falhas.length) falhas.push({ id: `${v.nome}/${vp.nome}/${tema}/arquivos`, problemas: ['arquivo local não encontrado: ' + r.falhas.join(', ')] });
    } finally { await r.fechar(); }
  }
  await browser.close(); await srv.fechar();
  fs.writeFileSync(path.join(SAIDA, 'relatorio.json'), JSON.stringify({ geradoEm: new Date().toISOString(), combinacoes: relatorio.length, falhas, relatorio }, null, 1));
  const duv = relatorio.reduce((a, x) => a + x.duvidasDeContraste, 0);
  console.log(`Layout e contraste: ${relatorio.length} verificações (telas/janelas × 390 e 1280 px × claro e escuro × ${variantes.length} situações).`);
  console.log(`Contraste sobre foto branca (pior pixel): ${relatorioFotos.map(x => x.verificados).join('+')} textos verificados em ${relatorioFotos.length} combinações.`);
  console.log(`Contraste em dúvida (o axe não consegue calcular, ex.: sobre imagem): ${duv} elemento(s); veja o relatório.`);
  if (falhas.length) {
    console.log(`\n${falhas.length} FALHA(S):`);
    falhas.forEach(f => { console.log(' ✗ ' + f.id); f.problemas.slice(0, 6).forEach(p => console.log('     - ' + p)); });
    process.exit(1);
  }
  console.log('OK: sem erros JS, sem vazamento lateral e sem falha de contraste.');
})().catch(e => { console.error(e); process.exit(2); });
