// =====================================================================
// Verificação de privacidade do repositório (checklist do MODELO.md, parte automática).
//
//   node testes/privacidade/verificar-privacidade.js [--termos=nome1,nome2] [--historico]
//
// Termos a procurar (nomes da pessoa, da cidade, do órgão...) NÃO ficam neste arquivo: vêm de --termos,
// da variável TERMOS_PROIBIDOS (separados por vírgula) ou do arquivo privacidade.local.txt (um por linha, fora do git).
// Sem termos, valem só as regras genéricas: imagens, backups, PDFs, e-mails, telefones, CPF, preços, URLs soltas e chaves de armazenamento.
// --historico: procura os mesmos termos e arquivos de imagem em todo o histórico do git.
// =====================================================================
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ_PADRAO = path.resolve(__dirname, '../..');
const IMAGENS = /\.(png|jpe?g|gif|webp|heic|heif|bmp|tiff?|avif|ico)$/i;
const BINARIOS_PROIBIDOS = /(^|\/)(backup[^/]*\.json|[^/]*\.pdf|[^/]*\.(zip|docx?|xlsx?))$/i;
const HOSTS_PERMITIDOS = /^(cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com|www\.w3\.org|127\.0\.0\.1|localhost|fonts\.googleapis\.com|fonts\.gstatic\.com|[a-z0-9.-]+\.invalid|exemplo\.com\.br|example\.com)$/i;
const sem = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function listarArquivos(raiz) {
  try {
    const l = execFileSync('git', ['-C', raiz, 'ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
    return l.filter(f => fs.existsSync(path.join(raiz, f)));
  } catch (e) {
    const out = [], anda = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { if (e.name === 'node_modules' || e.name === '.git') return; const c = path.join(d, e.name); e.isDirectory() ? anda(c) : out.push(path.relative(raiz, c)); });
    anda(raiz); return out;
  }
}

function lerTermos(raiz, arg) {
  const v = [];
  if (arg) v.push(...String(arg).split(','));
  if (process.env.TERMOS_PROIBIDOS) v.push(...process.env.TERMOS_PROIBIDOS.split(','));
  const f = path.join(raiz, 'privacidade.local.txt');
  if (fs.existsSync(f)) v.push(...fs.readFileSync(f, 'utf8').split('\n'));
  return [...new Set(v.map(x => x.trim()).filter(x => x.length >= 3))];
}

// Imagens permitidas: só as que o edital ATIVO referencia em "imagens" (repositório de cliente). No modelo não há nenhuma.
function imagensDoEditalAtivo(raiz) {
  try {
    const id = /EDITAL_ATIVO\s*=\s*['"]([a-z0-9_-]+)['"]/.exec(fs.readFileSync(path.join(raiz, 'editais/ativo.js'), 'utf8'))[1];
    const cfg = fs.readFileSync(path.join(raiz, 'editais', id + '.js'), 'utf8'), bloco = /imagens\s*:\s*\{[^}]*\}/.exec(cfg);
    return new Set(bloco ? (bloco[0].match(/['"](?!data:)([\w./-]+\.(?:png|jpe?g|webp|gif|avif))['"]/gi) || []).map(x => x.slice(1, -1)) : []);
  } catch (e) { return new Set(); }
}

function verificar({ raiz = RAIZ_PADRAO, termos = [], historico = false } = {}) {
  const problemas = [], norm = termos.map(sem), permitidas = imagensDoEditalAtivo(raiz);
  const arquivos = listarArquivos(raiz);
  for (const rel of arquivos) {
    const abs = path.join(raiz, rel);
    if (IMAGENS.test(rel) && permitidas.has(rel.replace(/\\/g, '/'))) continue;   // imagem do cliente citada pelo edital ativo
    if (IMAGENS.test(rel)) { problemas.push(`${rel}: arquivo de imagem. Imagem só é aceita se o edital ativo a citar em "imagens" (repositório de cliente); o modelo não leva imagens.`); continue; }
    if (BINARIOS_PROIBIDOS.test(rel) && !/^demo\/saida\//.test(rel)) { problemas.push(`${rel}: backup, PDF ou documento no repositório.`); continue; }
    const nome = sem(rel);
    norm.forEach((t, i) => { if (nome.includes(t)) problemas.push(`${rel}: o nome do arquivo contém o termo proibido "${termos[i]}".`); });
    let buf; try { buf = fs.readFileSync(abs); } catch (e) { continue; }
    if (buf.includes(0)) { problemas.push(`${rel}: arquivo binário não identificado.`); continue; }
    const texto = buf.toString('utf8'), baixo = sem(texto);
    norm.forEach((t, i) => { if (baixo.includes(t)) problemas.push(`${rel}: contém o termo proibido "${termos[i]}".`); });
    if (/node_modules|package-lock\.json$/.test(rel)) continue;
    (texto.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).filter(e => !/\.invalid$|@example\.(com|org)$/i.test(e) && !/^[\w.-]+@\d/.test(e) && !/@[\d.]+$/.test(e)).forEach(e => problemas.push(`${rel}: e-mail "${e}".`));
    if (/(?<![\d.,])(?:\(?[1-9]\d\)?[\s.-]?)9?\d{4}[\s.-]\d{4}(?!\d)/.test(texto.replace(/\d{4}-\d{2}-\d{2}/g, ''))) problemas.push(`${rel}: parece conter telefone.`);
    if (/(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/.test(texto)) problemas.push(`${rel}: parece conter CPF.`);
    if (/R\$\s?\d/.test(texto) && !/^testes\//.test(rel)) problemas.push(`${rel}: valor em reais (preço não pode aparecer no material de apresentação).`);
    if (/data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]{3000,}/.test(texto)) problemas.push(`${rel}: imagem embutida (data URI grande).`);
    (texto.match(/https?:\/\/[^\s"'`)<>\\]+/g) || []).forEach(u => { let h = ''; try { h = new URL(u).hostname; } catch (e) { return; } if (h && !HOSTS_PERMITIDOS.test(h)) problemas.push(`${rel}: endereço externo "${u}".`); });
    if (rel === 'index.html') {
      // toda chave do navegador precisa carregar o id do edital (nunca o nome de uma pessoa)
      for (const m of texto.matchAll(/(['"`])(central_[a-z_0-9]*)\1(\s*\+\s*(SUFIXO_CHAVE|EDITAL\.id))?/g)) if (!m[3]) problemas.push(`index.html: chave "${m[2]}" sem o id do edital (use + SUFIXO_CHAVE).`);
    }
  }
  if (historico) {
    const git = (...a) => { try { return execFileSync('git', ['-C', raiz, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return e.stdout || ''; } };
    git('log', '--all', '--diff-filter=A', '--name-only', '--format=').split('\n').filter(f => IMAGENS.test(f) || BINARIOS_PROIBIDOS.test(f)).forEach(f => problemas.push(`histórico: "${f}" já foi adicionado em algum commit.`));
    const msgs = sem(git('log', '--all', '--format=%an %ae %cn %ce %B'));
    norm.forEach((t, i) => { if (msgs.includes(t)) problemas.push(`histórico: o termo "${termos[i]}" aparece em autor, e-mail ou mensagem de commit.`); });
    norm.forEach((t, i) => { const r = git('grep', '-I', '-i', '-l', '-e', termos[i], ...git('rev-list', '--all').split('\n').filter(Boolean).slice(0, 200)); if (r.trim()) problemas.push(`histórico: o termo "${termos[i]}" existe em revisões antigas (${r.trim().split('\n').slice(0, 2).join(', ')}...). Entregue o repositório do cliente sem histórico.`); });
  }
  return { arquivos: arquivos.length, problemas };
}

module.exports = { verificar, lerTermos };

if (require.main === module) {
  const a = Object.fromEntries(process.argv.slice(2).map(x => { const m = /^--([^=]+)(?:=(.*))?$/.exec(x); return m ? [m[1], m[2] === undefined ? true : m[2]] : []; }).filter(x => x.length));
  const termos = lerTermos(RAIZ_PADRAO, a.termos), r = verificar({ termos, historico: !!a.historico });
  console.log(`Privacidade: ${r.arquivos} arquivos verificados${termos.length ? ` com ${termos.length} termo(s) proibido(s)` : ' (sem termos proibidos: só regras genéricas)'}${a.historico ? ' e todo o histórico do git' : ''}.`);
  if (r.problemas.length) { console.log(`\n${r.problemas.length} PROBLEMA(S):`); r.problemas.forEach(p => console.log(' ✗ ' + p)); process.exit(1); }
  console.log('OK: nenhum dado pessoal encontrado.');
}
