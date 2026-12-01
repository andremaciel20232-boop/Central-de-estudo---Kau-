// =====================================================================
// EDITAL DE EXEMPLO (fictício). Serve de molde: copie este arquivo para editais/<id-do-seu-edital>.js
// e troque tudo o que estiver marcado. Nada aqui é de um concurso real.
// Guia completo: MODELO.md
// =====================================================================
(window.EDITAIS = window.EDITAIS || {})['exemplo'] = {
  esquema: 1,                         // versão do formato desta configuração (não mude)
  id: 'exemplo',                      // igual ao nome do arquivo (editais/exemplo.js)
  exemplo: true,                      // true = mostra o aviso "Edital de exemplo". Apague esta linha num edital de verdade.

  // ---- identificação (aparece na barra lateral, na aba do navegador e no cabeçalho do Painel)
  titulo: 'Central de Estudos',
  subtitulo: 'Edital de exemplo · Cargo Exemplo',
  rotuloProva: 'Cargo Exemplo',      // texto ao lado da data da prova
  banca: 'Banca Exemplo',
  dataProvaPadrao: '2027-10-31',      // valor inicial; a pessoa pode alterar no Painel. '' = "data a definir"

  // ---- disciplinas: questões, pontos, meta, aparência e tópicos do edital
  //  questoes         quantidade de questões da prova objetiva
  //  pontosPorQuestao pontos de cada questão (padrão 1). Pontos da disciplina = questoes x pontosPorQuestao
  //  meta             acertos que se espera num simulado completo (usada em "Depois do simulado")
  //  linhas           "<nível> <número>. <texto>": nível = quantos números tem a numeração (4.1 = nível 2)
  disciplinas: [
    {
      id: 'portugues', nome: 'Língua Portuguesa (exemplo)', curto: 'Português', cor: '#7c3aed',
      capa: { grad: ['#7c3aed', '#db2777'], icone: 'fa-feather-pointed' },
      questoes: 10, pontosPorQuestao: 1, meta: 7,
      linhas: [
        '1 1. Compreensão e interpretação de textos.',
        '1 2. Tipologias e gêneros textuais.',
        '1 3. Ortografia e acentuação.',
        '1 4. Classes de palavras.',
        '1 5. Sintaxe.',
        '2 5.1. Termos da oração.',
        '2 5.2. Período composto.',
        '1 6. Concordância e regência.',
        '1 7. Pontuação.'
      ]
    },
    {
      id: 'matematica', nome: 'Matemática (exemplo)', curto: 'Matemática', cor: '#2563eb',
      capa: { grad: ['#2563eb', '#1e3a8a'], icone: 'fa-square-root-variable' },
      questoes: 10, pontosPorQuestao: 1, meta: 6,
      linhas: [
        '1 1. Conjuntos numéricos.',
        '2 1.1. Números naturais e inteiros.',
        '2 1.2. Números racionais.',
        '1 2. Razão e proporção.',
        '1 3. Porcentagem.',
        '1 4. Equações e sistemas.',
        '2 4.1. Equações do 1º grau.',
        '2 4.2. Equações do 2º grau.',
        '1 5. Geometria básica.',
        '2 5.1. Áreas e perímetros.',
        '3 5.1.1. Figuras planas.'
      ]
    },
    {
      id: 'legislacao', nome: 'Legislação (exemplo)', curto: 'Legislação', cor: '#b45309',
      capa: { grad: ['#d97706', '#78350f'], icone: 'fa-scale-balanced' },
      questoes: 5, pontosPorQuestao: 2, meta: 3.5,
      linhas: [
        '1 1. Lei de exemplo nº 1.',
        '2 1.1. Disposições gerais.',
        '2 1.2. Direitos e deveres.',
        '2 1.3. Regime disciplinar.',
        '1 2. Lei de exemplo nº 2.',
        '2 2.1. Organização básica.',
        '2 2.2. Quadro de pessoal.',
        '1 3. Decreto de exemplo.'
      ]
    }
  ],

  // ---- blocos da prova (cada disciplina fica em exatamente um bloco)
  blocos: [
    { id: 'b1', nome: 'Bloco I', discs: ['portugues', 'matematica'] },
    { id: 'b2', nome: 'Bloco II', discs: ['legislacao'] }
  ],

  // ---- eliminação
  //  minimo        fração mínima de acertos por bloco e no total (0.30 = 30%)
  //  zerarElimina  true = quem zera uma disciplina é eliminado (liga os avisos de "zerada" e "risco de zerar")
  eliminacao: {
    minimo: 0.30,
    zerarElimina: true,
    textoZerar: 'No edital de exemplo, zerar uma área de conhecimento elimina. Cada disciplina é tratada como uma área, a leitura mais exigente.'
  },

  // ---- plano estratégico: classificação dos tópicos finais (sem subitens) pelo número do edital
  //  P = piso (o que mais cai: estrela + peso alto) · A = ataque imediato (estrela + peso médio) · N = novidade (estrela + peso médio)
  //  O peso de cada DISCIPLINA não fica aqui: vem do nível 0 a 4 que a pessoa informa (editais/padroes.js).
  plano: {
    versao: 1,
    horasSemana: [0, 2, 2, 2, 2, 2, 2],   // domingo a sábado
    itens: {
      portugues: { '1': 'P', '4': 'P', '5.1': 'A', '7': 'N' },
      matematica: { '1.2': 'P', '3': 'P', '4.2': 'A', '5.1.1': 'N' },
      legislacao: { '1.3': 'P', '2.1': 'A', '3': 'N' }
    }
  },

  // ---- "Depois do simulado": regras que ajustam as horas sugeridas. Pode ficar vazio ([]).
  //  bloco_baixo_transfere   se a soma de acertos do bloco ficar abaixo da referência, tira pct das horas de "de" e dá a "para"
  //  bloco_baixo_dia_extra   se o bloco ficar abaixo da referência, a disciplina "disc" ganha mais um dia de estudo
  //  tudo_na_meta_transfere  se todas as disciplinas estiverem na meta, tira pct das horas de "de" e dá a "para"
  depoisSimulado: {
    regras: [
      { tipo: 'bloco_baixo_transfere', bloco: 'b1', referencia: 11, de: ['portugues'], para: ['matematica'], pct: 0.10 },
      { tipo: 'bloco_baixo_dia_extra', bloco: 'b2', referencia: 3, disc: 'legislacao' },
      { tipo: 'tudo_na_meta_transfere', de: ['legislacao'], para: 'matematica', pct: 0.10 }
    ]
  },

  // ---- histórico de incidência da banca (referência). ESPECÍFICO DA BANCA: não reaproveite em outro edital.
  //  Cada unidade de cobrança diz em que faixa (P/A/N) ela caiu historicamente e quais tópicos do edital ela reúne.
  incidencia: {
    banca: 'Banca Exemplo',
    fonte: 'Dados fictícios, apenas para mostrar o formato',
    atualizadoEm: '2026-01-01',
    unidades: [
      { disc: 'portugues', unidade: 'Interpretação de textos', itens: ['1'], questoes: 12, faixa: 'P' },
      { disc: 'portugues', unidade: 'Classes de palavras', itens: ['4'], questoes: 8, faixa: 'P' },
      { disc: 'matematica', unidade: 'Porcentagem', itens: ['3'], questoes: 9, faixa: 'P' },
      { disc: 'legislacao', unidade: 'Regime disciplinar', itens: ['1.3'], questoes: 7, faixa: 'P' }
    ]
  },

  // ---- frases do dia (texto próprio, sem autor; troque pelas do cliente)
  frases: [
    { texto: '"Constância vence a pressa: um passo por dia até a prova."', ref: '' },
    { texto: '"Quem revisa hoje lembra amanhã."', ref: '' },
    { texto: '"Errar no simulado custa pouco; aprender com o erro vale muito."', ref: '' },
    { texto: '"Descanso também faz parte do plano."', ref: '' }
  ],

  // ---- imagens opcionais (caminhos relativos ao index.html). null = sem imagem, o layout não quebra.
  //  Imagens do cliente NUNCA entram no modelo: veja o checklist de privacidade no MODELO.md.
  imagens: { perfil: null, banner: null, fundoCabecalho: null, mural: [] }
};
