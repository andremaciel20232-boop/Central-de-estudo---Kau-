// Apoio dos testes: servidor estático, navegador sem depender de CDN e utilitários.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..');
const CACHE = path.join(__dirname, '.cache');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

// Serve a raiz do projeto. Retorna { url, fechar }.
function servir(raiz = RAIZ) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const arq = path.resolve(raiz, rel);
      if (!arq.startsWith(raiz) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); res.end('não encontrado'); return; }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
      fs.createReadStream(arq).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ url: 'http://127.0.0.1:' + srv.address().port, fechar: () => new Promise(r => srv.close(r)) }));
  });
}

// CSS do Tailwind gerado a partir do index.html (a página usa a CDN "play", que aqui não é alcançável)
function cssTailwind() {
  const saida = path.join(CACHE, 'tailwind.css'), entrada = path.join(CACHE, 'entrada.css'), html = path.join(RAIZ, 'index.html');
  fs.mkdirSync(CACHE, { recursive: true });
  if (!fs.existsSync(entrada)) fs.writeFileSync(entrada, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
  if (!fs.existsSync(saida) || fs.statSync(saida).mtimeMs < fs.statSync(html).mtimeMs) {
    execFileSync(process.execPath, [path.join(RAIZ, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(__dirname, 'tailwind.config.js'), '-i', entrada, '-o', saida], { stdio: 'pipe' });
  }
  return fs.readFileSync(saida, 'utf8');
}

// Intercepta as CDNs: Tailwind (CSS gerado localmente) e FontAwesome (pacote npm). Qualquer outro pedido externo é bloqueado e registrado.
async function semCDN(context, externos = []) {
  const css = cssTailwind(), fa = path.join(RAIZ, 'node_modules/@fortawesome/fontawesome-free');
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, async route => {
    const u = route.request().url();
    if (/cdn\.tailwindcss\.com/.test(u)) {
      return route.fulfill({ contentType: 'text/javascript', body: `document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.textContent=${JSON.stringify(css)};document.head.appendChild(s);});` });
    }
    const m = /font-awesome\/[\d.]+\/(css\/all\.min\.css|webfonts\/[\w.-]+)/.exec(u);
    if (m) {
      const arq = path.join(fa, m[1].replace(/^css\/all\.min\.css$/, 'css/all.min.css'));
      if (fs.existsSync(arq)) return route.fulfill({ path: arq, contentType: /\.css$/.test(arq) ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' } });
    }
    externos.push(u);
    return route.abort();
  });
}

// Abre a central: { pagina, erros, fechar }. erros reúne exceções da página e mensagens console.error (fora recursos 404 esperados).
async function abrir(browser, base, { edital = 'exemplo', largura = 1280, altura = 800, tema = 'escuro', init = null, estado = null, ignorarConsole = [], config = null, agora = '2026-12-01T15:00:00Z', consulta = '', escala = 1 } = {}) {
  const context = await browser.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: escala, locale: 'pt-BR', timezoneId: 'America/Recife' });
  const externos = [];
  await semCDN(context, externos);
  // config: função (textoDoArquivo) => novoTexto, para testar variações do edital sem criar arquivos
  if (config) await context.route('**/editais/*.js', async route => { const r = await route.fetch(); const t = await r.text(); await route.fulfill({ response: r, body: /padroes|ativo/.test(route.request().url()) ? t : config(t) }); });
  const pagina = await context.newPage();
  const erros = [], falhas = [];
  if (agora) await pagina.clock.setFixedTime(new Date(agora));
  pagina.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) falhas.push(r.status() + ' ' + r.url()); });
  pagina.on('pageerror', e => erros.push('pageerror: ' + e.message));
  pagina.on('console', m => { if (m.type() === 'error' && !ignorarConsole.some(r => r.test(m.text()))) erros.push('console.error: ' + m.text()); });
  await pagina.addInitScript(t => { try { if (!sessionStorage.getItem('__ini')) { sessionStorage.setItem('__ini', '1'); if (t === 'claro') { /* tema aplicado após carregar */ } } } catch (e) {} }, tema);
  if (init) await pagina.addInitScript(init);
  const qs = [edital && 'edital=' + edital, consulta].filter(Boolean).join('&');
  await pagina.goto(base + '/index.html' + (qs ? '?' + qs : ''), { waitUntil: 'load' });
  if (estado) {
    await pagina.evaluate(e => { localStorage.setItem(STORAGE_KEY, JSON.stringify(e)); }, estado);
    await pagina.reload({ waitUntil: 'load' });
  }
  await definirTema(pagina, tema);
  return { pagina, erros, externos, falhas, context, fechar: () => context.close() };
}

async function definirTema(pagina, tema) {
  await pagina.evaluate(t => {
    const claro = t === 'claro', atual = document.body.classList.contains('light-mode');
    if (claro !== atual) toggleTheme();
  }, tema);
}

module.exports = { RAIZ, servir, semCDN, abrir, definirTema, cssTailwind };

// Navegador compartilhado pelos testes de um arquivo
async function iniciarTeste() {
  const { chromium } = require('playwright');
  const srv = await servir();
  const browser = await chromium.launch();
  return { srv, browser, base: srv.url, fim: async () => { await browser.close(); await srv.fechar(); } };
}
module.exports.iniciarTeste = iniciarTeste;
