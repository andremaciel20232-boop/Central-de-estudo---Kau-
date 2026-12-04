// =====================================================================
// Validador da configuração de edital (editais/<id>.js)
// Roda no navegador (index.html) e no Node (testes e scripts), sem dependências.
//
//   MODELO_validarEdital(cfg, idDoArquivo)  -> lista de ERROS (a central não abre se houver algum)
//   MODELO_avisosEdital(cfg)                -> lista de AVISOS (a central abre; vale corrigir)
// =====================================================================
(function (raiz) {
  'use strict';

  var ID_EDITAL = /^[a-z0-9_-]+$/;
  var ID_DISC = /^[a-z][a-z0-9_]*$/;
  var COR = /^#[0-9a-fA-F]{6}$/;
  var DATA = /^\d{4}-\d{2}-\d{2}$/;
  var LINHA = /^(\d) (\d+(?:\.\d+)*)\. (\S.*)$/;
  var CAMINHO = /^(?:data:image\/[a-z+.-]+;base64,[A-Za-z0-9+\/=]+|(?!.*\.\.)[A-Za-z0-9_.\/-]+)$/;
  var PESOS = ['alto', 'medio', 'baixo'];
  var DIAGNOSTICOS = ['nao_estudado', 'revisar', 'dominio', 'menor'];
  var CAMADAS = ['P', 'A', 'N'];
  var TIPOS_REGRA = ['bloco_baixo_transfere', 'bloco_baixo_dia_extra', 'tudo_na_meta_transfere'];

  var ehTexto = function (v) { return typeof v === 'string' && v.trim().length > 0; };
  var ehNumero = function (v) { return typeof v === 'number' && isFinite(v); };
  var ehObj = function (v) { return v && typeof v === 'object' && !Array.isArray(v); };

  // Lê "<nível> <número>. <texto>" e devolve [{ nivel, numero, texto, folha }]
  function lerLinhas(linhas) {
    var itens = [];
    (linhas || []).forEach(function (l) {
      var m = typeof l === 'string' ? LINHA.exec(l) : null;
      itens.push(m ? { nivel: Number(m[1]), numero: m[2], texto: m[3], folha: true } : null);
    });
    itens.forEach(function (it, i) { if (it && itens[i + 1] && itens[i + 1].nivel > it.nivel) it.folha = false; });
    return itens;
  }

  function validarEdital(cfg, idDoArquivo) {
    var e = [];
    if (!ehObj(cfg)) { return ['Não existe a configuração do edital "' + (idDoArquivo || '?') + '". Confira editais/ativo.js e se editais/' + (idDoArquivo || '<id>') + '.js carrega window.EDITAIS["' + (idDoArquivo || '<id>') + '"].']; }
    if (!ID_EDITAL.test(String(cfg.id || ''))) e.push('id: use só letras minúsculas, números, "_" e "-".');
    else if (idDoArquivo && cfg.id !== idDoArquivo) e.push('id "' + cfg.id + '" difere do nome do arquivo "' + idDoArquivo + '".');
    if (cfg.esquema !== 1) e.push('esquema: precisa ser 1 (versão do formato desta configuração).');
    ['titulo', 'subtitulo', 'rotuloProva', 'banca', 'saudacao'].forEach(function (k) { if (cfg[k] !== undefined && typeof cfg[k] !== 'string') e.push(k + ': precisa ser texto.'); });
    if (cfg.fraseHeroi !== undefined && typeof cfg.fraseHeroi !== 'string') e.push('fraseHeroi: texto.');
    if (cfg.dataProvisoria !== undefined && typeof cfg.dataProvisoria !== 'boolean') e.push('dataProvisoria: true ou false.');
    if (typeof cfg.saudacao === 'string' && cfg.saudacao.length > 60) e.push('saudacao: até 60 letras.');
    if (cfg.exemplo !== undefined && typeof cfg.exemplo !== 'boolean') e.push('exemplo: precisa ser true ou false.');
    var dp = cfg.dataProvaPadrao;
    if (dp !== undefined && dp !== null && dp !== '') {
      if (!DATA.test(dp) || isNaN(Date.parse(dp + 'T00:00:00'))) e.push('dataProvaPadrao: use "aaaa-mm-dd" (ou deixe vazio para "data a definir").');
    }

    // ---- disciplinas
    var discs = Array.isArray(cfg.disciplinas) ? cfg.disciplinas : null;
    var porId = {};
    if (!discs || !discs.length) e.push('disciplinas: informe ao menos uma disciplina.');
    else discs.forEach(function (d, i) {
      var r = 'disciplinas[' + i + ']';
      if (!ehObj(d)) { e.push(r + ': precisa ser um objeto.'); return; }
      if (!ID_DISC.test(String(d.id || ''))) e.push(r + '.id: use letras minúsculas, números e "_", começando por letra.');
      else if (porId[d.id]) e.push(r + '.id "' + d.id + '" repetido.'); else porId[d.id] = d;
      r = 'disciplina "' + (d.id || i) + '"';
      if (!ehTexto(d.nome)) e.push(r + ': falta o nome.');
      if (!Number.isInteger(d.questoes) || d.questoes < 1) e.push(r + '.questoes: número inteiro de 1 em diante.');
      if (d.pontosPorQuestao !== undefined && !(ehNumero(d.pontosPorQuestao) && d.pontosPorQuestao > 0)) e.push(r + '.pontosPorQuestao: número maior que 0.');
      if (d.meta !== undefined && !(ehNumero(d.meta) && d.meta >= 0 && d.meta <= (d.questoes || 0))) e.push(r + '.meta: número entre 0 e a quantidade de questões (acertos esperados num simulado completo).');
      if (d.curto !== undefined && !(ehTexto(d.curto) && d.curto.length <= 24)) e.push(r + '.curto: texto de até 24 letras.');
      if (d.cor !== undefined && !COR.test(d.cor)) e.push(r + '.cor: use #rrggbb.');
      if (d.capa !== undefined) {
        if (!ehObj(d.capa) || !Array.isArray(d.capa.grad) || d.capa.grad.length !== 2 || !d.capa.grad.every(function (c) { return COR.test(c); }) || !/^fa-[a-z0-9-]+$/.test(String(d.capa.icone || ''))) e.push(r + '.capa: { grad: ["#rrggbb", "#rrggbb"], icone: "fa-..." }.');
      }
      if (!Array.isArray(d.linhas) || !d.linhas.length) { e.push(r + '.linhas: informe os tópicos do edital.'); return; }
      var itens = lerLinhas(d.linhas), anterior = 0, numeros = {};
      itens.forEach(function (it, k) {
        var rot = r + '.linhas[' + k + ']';
        if (!it) { e.push(rot + ': formato esperado "<nível> <número>. <texto>", ex.: "2 4.1. Generalidades." (recebido: ' + JSON.stringify(d.linhas[k]) + ').'); return; }
        if (it.nivel > anterior + 1) e.push(rot + ': o nível pulou de ' + anterior + ' para ' + it.nivel + '.');
        if (k === 0 && it.nivel !== 1) e.push(rot + ': o primeiro tópico precisa ser de nível 1.');
        if (numeros[it.numero]) e.push(rot + ': numeração "' + it.numero + '" repetida na disciplina.'); numeros[it.numero] = true;
        anterior = it.nivel;
      });
    });

    // ---- blocos
    var blocos = Array.isArray(cfg.blocos) ? cfg.blocos : null, ids = {}, uso = {};
    if (!blocos || !blocos.length) e.push('blocos: informe ao menos um bloco de prova.');
    else blocos.forEach(function (b, i) {
      var r = 'blocos[' + i + ']';
      if (!ehObj(b)) { e.push(r + ': precisa ser um objeto.'); return; }
      if (!/^[a-z0-9_]+$/.test(String(b.id || ''))) e.push(r + '.id: letras minúsculas, números e "_".'); else if (ids[b.id]) e.push(r + '.id "' + b.id + '" repetido.'); else ids[b.id] = b;
      if (!ehTexto(b.nome)) e.push(r + ': falta o nome.');
      if (!Array.isArray(b.discs) || !b.discs.length) { e.push(r + '.discs: liste as disciplinas do bloco.'); return; }
      if (b.minimoPontos !== undefined && !(ehNumero(b.minimoPontos) && b.minimoPontos >= 0)) e.push(r + '.minimoPontos: número (pontos mínimos do bloco).');
      b.discs.forEach(function (id) { if (!porId[id]) e.push(r + ': a disciplina "' + id + '" não existe em disciplinas.'); uso[id] = (uso[id] || 0) + 1; });
    });
    Object.keys(porId).forEach(function (id) {
      if (blocos && !uso[id]) e.push('disciplina "' + id + '" não está em nenhum bloco.');
      if (uso[id] > 1) e.push('disciplina "' + id + '" está em mais de um bloco.');
    });

    // ---- eliminação
    if (cfg.eliminacao !== undefined) {
      var el = cfg.eliminacao;
      if (!ehObj(el)) e.push('eliminacao: precisa ser um objeto.');
      else {
        if (el.minimoTotalPontos !== undefined && !(ehNumero(el.minimoTotalPontos) && el.minimoTotalPontos >= 0)) e.push('eliminacao.minimoTotalPontos: número (pontos mínimos no total).');
        if (el.minimo !== undefined && !(ehNumero(el.minimo) && el.minimo > 0 && el.minimo < 1)) e.push('eliminacao.minimo: fração entre 0 e 1 (ex.: 0.30 = 30%).');
        if (el.zerarElimina !== undefined && typeof el.zerarElimina !== 'boolean') e.push('eliminacao.zerarElimina: true ou false.');
        if (el.textoZerar !== undefined && typeof el.textoZerar !== 'string') e.push('eliminacao.textoZerar: texto.');
      }
    }

    // ---- plano tático (fases por dias antes da prova)
    if (cfg.planoTatico !== undefined) {
      var pt = cfg.planoTatico;
      if (!ehObj(pt) || !Array.isArray(pt.fases) || !pt.fases.length) e.push('planoTatico: { fases: [ { nome, deDiasAntes, ateDiasAntes, foco, tarefas } ], regras?, rotinaSemanal? }.');
      else {
        var fim = Infinity;
        pt.fases.forEach(function (f, i) {
          var r = 'planoTatico.fases[' + i + ']';
          if (!ehObj(f) || !ehTexto(f.nome) || !ehTexto(f.foco)) { e.push(r + ': precisa de nome e foco (texto).'); return; }
          if (!Number.isInteger(f.deDiasAntes) || !Number.isInteger(f.ateDiasAntes) || f.ateDiasAntes < 0 || f.deDiasAntes < f.ateDiasAntes) e.push(r + ': deDiasAntes e ateDiasAntes são inteiros, com deDiasAntes >= ateDiasAntes >= 0.');
          else if (f.deDiasAntes >= fim) e.push(r + ': as fases precisam ser em ordem e sem sobreposição (cada uma termina antes de a anterior terminar).');
          else fim = f.ateDiasAntes;
          if (!Array.isArray(f.tarefas) || !f.tarefas.every(ehTexto)) e.push(r + '.tarefas: lista de textos.');
        });
        if (pt.regras !== undefined && !(Array.isArray(pt.regras) && pt.regras.every(ehTexto))) e.push('planoTatico.regras: lista de textos.');
        if (pt.rotinaSemanal !== undefined && !(Array.isArray(pt.rotinaSemanal) && pt.rotinaSemanal.every(function (x) { return ehObj(x) && ehTexto(x.dia) && ehTexto(x.foco); }))) e.push('planoTatico.rotinaSemanal: lista de { dia, foco }.');
      }
    }

    // ---- pontuação
    if (cfg.pontuacao !== undefined && (!ehObj(cfg.pontuacao) || (cfg.pontuacao.erroDesconta !== undefined && typeof cfg.pontuacao.erroDesconta !== 'boolean'))) e.push('pontuacao: { erroDesconta: true | false }.');

    // ---- meta semanal
    if (cfg.metaSemanal !== undefined) {
      var ms = cfg.metaSemanal;
      if (!ehObj(ms)) e.push('metaSemanal: { semanas, ganho }.');
      else {
        if (ms.semanas !== undefined && !(Number.isInteger(ms.semanas) && ms.semanas >= 1 && ms.semanas <= 12)) e.push('metaSemanal.semanas: inteiro de 1 a 12 (quantas semanas anteriores entram na média).');
        if (ms.ganho !== undefined && !(ehNumero(ms.ganho) && ms.ganho >= 0 && ms.ganho <= 0.5)) e.push('metaSemanal.ganho: fração das questões da disciplina, de 0 a 0,5 (0,05 = 5%).');
      }
    }

    // ---- plano
    if (cfg.plano !== undefined) {
      var pl = cfg.plano;
      if (!ehObj(pl)) e.push('plano: precisa ser um objeto.');
      else {
        if (!Number.isInteger(pl.versao) || pl.versao < 1) e.push('plano.versao: inteiro de 1 em diante.');
        if (!Array.isArray(pl.horasSemana) || pl.horasSemana.length !== 7 || !pl.horasSemana.every(function (h) { return ehNumero(h) && h >= 0 && h <= 24; })) e.push('plano.horasSemana: 7 números (domingo a sábado), de 0 a 24.');
        if (!ehObj(pl.itens)) e.push('plano.itens: objeto { idDaDisciplina: { "numeroDoTópico": "P"|"A"|"N" } }.');
        else Object.keys(pl.itens).forEach(function (id) {
          if (!porId[id]) { e.push('plano.itens: a disciplina "' + id + '" não existe.'); return; }
          if (!ehObj(pl.itens[id])) { e.push('plano.itens.' + id + ': precisa ser um objeto.'); return; }
          Object.keys(pl.itens[id]).forEach(function (n) { if (CAMADAS.indexOf(pl.itens[id][n]) < 0) e.push('plano.itens.' + id + '["' + n + '"]: use "P", "A" ou "N".'); });
        });
      }
    }

    // ---- depois do simulado
    if (cfg.depoisSimulado !== undefined) {
      var ds = cfg.depoisSimulado;
      if (!ehObj(ds) || !Array.isArray(ds.regras)) e.push('depoisSimulado: { regras: [ ... ] }.');
      else ds.regras.forEach(function (r, i) {
        var rot = 'depoisSimulado.regras[' + i + ']', lista = function (v) { return Array.isArray(v) ? v : [v]; };
        if (!ehObj(r) || TIPOS_REGRA.indexOf(r.tipo) < 0) { e.push(rot + '.tipo: use ' + TIPOS_REGRA.join(', ') + '.'); return; }
        if (r.pct !== undefined && !(ehNumero(r.pct) && r.pct > 0 && r.pct < 1)) e.push(rot + '.pct: fração entre 0 e 1.');
        var discsRegra = r.tipo === 'bloco_baixo_transfere' ? lista(r.de).concat(lista(r.para)) : r.tipo === 'bloco_baixo_dia_extra' ? lista(r.disc) : lista(r.de).concat(lista(r.para));
        discsRegra.forEach(function (id) { if (!porId[id]) e.push(rot + ': a disciplina "' + id + '" não existe.'); });
        if (r.tipo !== 'tudo_na_meta_transfere') {
          if (!ids[r.bloco]) e.push(rot + '.bloco: o bloco "' + r.bloco + '" não existe.');
          if (!ehNumero(r.referencia) || r.referencia < 0) e.push(rot + '.referencia: soma mínima de acertos do bloco (número).');
        }
      });
    }

    // ---- frases e imagens
    if (cfg.frases !== undefined) {
      if (!Array.isArray(cfg.frases) || !cfg.frases.every(function (f) { return ehObj(f) && ehTexto(f.texto) && (f.ref === undefined || typeof f.ref === 'string'); })) e.push('frases: lista de { texto, ref? }.');
    }
    if (cfg.imagens !== undefined) {
      var im = cfg.imagens;
      if (!ehObj(im)) e.push('imagens: precisa ser um objeto.');
      else {
        ['perfil', 'banner', 'fundoCabecalho'].forEach(function (k) { if (im[k] !== undefined && im[k] !== null && !(typeof im[k] === 'string' && CAMINHO.test(im[k]))) e.push('imagens.' + k + ': caminho relativo simples (ex.: "img/perfil.png") ou null.'); });
        if (im.perfilTipo !== undefined && im.perfilTipo !== 'avatar' && im.perfilTipo !== 'logo') e.push('imagens.perfilTipo: "avatar" (foto redonda, padrão) ou "logo" (logotipo inteiro em fundo branco).');
        if (im.veuBanner !== undefined && !(ehNumero(im.veuBanner) && im.veuBanner >= 0.05 && im.veuBanner <= 0.9)) e.push('imagens.veuBanner: número de 0,05 a 0,9 (véu escuro sobre o banner da barra lateral; menor = banner mais visível).');
        if (im.veuCabecalho !== undefined && !(ehNumero(im.veuCabecalho) && im.veuCabecalho >= 0.4 && im.veuCabecalho <= 0.95)) e.push('imagens.veuCabecalho: número de 0,4 a 0,95 (quanto menor, mais a foto aparece; confira o contraste com npm run test:layout).');
        if (im.mural !== undefined && !(Array.isArray(im.mural) && im.mural.length <= 4 && im.mural.every(function (c) { return typeof c === 'string' && CAMINHO.test(c); }))) e.push('imagens.mural: até 4 caminhos relativos simples.');
      }
    }

    // ---- níveis (substituição do mapeamento padrão)
    var padroes = (raiz.MODELO_PADROES || {}).niveis || {};
    var n = Object.assign({}, padroes, cfg.niveis || {});
    if (!Array.isArray(n.pesoPorNivel) || n.pesoPorNivel.length < 2) e.push('niveis.pesoPorNivel: lista com um peso por nível (ver editais/padroes.js).');
    else {
      if (!n.pesoPorNivel.every(function (p) { return PESOS.indexOf(p) >= 0; })) e.push('niveis.pesoPorNivel: use "alto", "medio" ou "baixo".');
      if (!Array.isArray(n.diagnosticoPorNivel) || n.diagnosticoPorNivel.length !== n.pesoPorNivel.length || !n.diagnosticoPorNivel.every(function (d) { return DIAGNOSTICOS.indexOf(d) >= 0; })) e.push('niveis.diagnosticoPorNivel: um diagnóstico por nível (' + DIAGNOSTICOS.join(', ') + ').');
      if (!Array.isArray(n.rotulos) || n.rotulos.length !== n.pesoPorNivel.length || !n.rotulos.every(ehTexto)) e.push('niveis.rotulos: um texto por nível.');
    }

    // ---- incidência histórica (referência; específica da banca)
    if (cfg.incidencia !== undefined) {
      var inc = cfg.incidencia;
      if (!ehObj(inc) || !ehTexto(inc.banca) || !Array.isArray(inc.unidades)) e.push('incidencia: { banca, fonte, atualizadoEm, unidades: [ { disc, unidade, itens, questoes, faixa } ] }.');
      else inc.unidades.forEach(function (u, i) {
        var rot = 'incidencia.unidades[' + i + ']';
        if (!ehObj(u) || !porId[u.disc]) e.push(rot + '.disc: disciplina inexistente.');
        if (!ehObj(u) || !ehTexto(u.unidade)) e.push(rot + '.unidade: falta o nome da unidade de cobrança.');
        if (!ehObj(u) || !Array.isArray(u.itens)) e.push(rot + '.itens: lista de números de tópicos do edital.');
        if (!ehObj(u) || !Number.isInteger(u.questoes) || u.questoes < 0) e.push(rot + '.questoes: inteiro (questões históricas).');
        if (!ehObj(u) || CAMADAS.indexOf(u.faixa) < 0) e.push(rot + '.faixa: "P", "A" ou "N".');
      });
    }
    return e;
  }

  // Avisos: a central abre, mas algo provavelmente está esquecido.
  function avisosEdital(cfg) {
    var a = [];
    if (!ehObj(cfg) || !Array.isArray(cfg.disciplinas)) return a;
    var numeros = {};
    cfg.disciplinas.forEach(function (d) {
      var folhas = {};
      lerLinhas(d.linhas).forEach(function (it) { if (it && it.folha) folhas[it.numero] = true; });
      numeros[d.id] = folhas;
      lerLinhas(d.linhas).forEach(function (it) {
        if (it && it.nivel !== it.numero.split('.').length) a.push('disciplina "' + d.id + '": o tópico "' + it.numero + '" está no nível ' + it.nivel + ' mas a numeração tem ' + it.numero.split('.').length + ' parte(s). Vale se o edital estrutura assim; senão, corrija.');
      });
      if (d.meta === undefined && !cfg.metaSemanal) a.push('disciplina "' + d.id + '": sem "meta" (o Depois do simulado usa 70% das questões).');
      if (d.cor === undefined) a.push('disciplina "' + d.id + '": sem "cor" (o Montar ciclo usa uma cor da paleta).');
    });
    if (cfg.plano && ehObj(cfg.plano.itens)) Object.keys(cfg.plano.itens).forEach(function (id) {
      Object.keys(cfg.plano.itens[id] || {}).forEach(function (n) { if (numeros[id] && !numeros[id][n]) a.push('plano.itens.' + id + ': o tópico "' + n + '" não existe como tópico final (sem subitens) no edital.'); });
    });
    if (cfg.incidencia && Array.isArray(cfg.incidencia.unidades)) cfg.incidencia.unidades.forEach(function (u) {
      (u.itens || []).forEach(function (n) { if (numeros[u.disc] && !numeros[u.disc][String(n)]) a.push('incidencia: "' + u.unidade + '" cita o tópico "' + n + '", que não existe como tópico final em "' + u.disc + '".'); });
    });
    if (!cfg.plano) a.push('plano: sem classificação de tópicos; o "Plano estratégico" não vai marcar nenhum tópico.');
    if (!cfg.frases || !cfg.frases.length) a.push('frases: sem frases do dia; vale a frase padrão do modelo.');
    return a;
  }

  raiz.MODELO_validarEdital = validarEdital;
  raiz.MODELO_avisosEdital = avisosEdital;
  raiz.MODELO_lerLinhas = lerLinhas;
  if (typeof module !== 'undefined' && module.exports) module.exports = { validarEdital: validarEdital, avisosEdital: avisosEdital, lerLinhas: lerLinhas };
})(typeof window !== 'undefined' ? window : globalThis);
