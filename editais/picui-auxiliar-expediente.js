// =====================================================================
// Concurso Público da Câmara Municipal de Picuí/PB (CPCon/UEPB)
// Cargo 04: Auxiliar de expediente (Nível Médio completo). Edital consolidado após Ato Autônomo de Retificação nº 001/2026.
// Prova escrita objetiva em 14/02/2027. Fonte: edital, itens 7.1 a 7.25 e Anexo II.
// Guia de uso: MODELO.md
// =====================================================================
(window.EDITAIS = window.EDITAIS || {})['picui-auxiliar-expediente'] = {
  esquema: 1,
  id: 'picui-auxiliar-expediente',

  titulo: 'Central de Estudos',
  subtitulo: 'Auxiliar de Expediente · Câmara de Picuí/PB',
  rotuloProva: 'Auxiliar de Expediente',
  banca: 'CPCon/UEPB',
  saudacao: 'Kauã Valentim',          // dado do cliente: só neste arquivo, nunca no modelo
  dataProvaPadrao: '2027-02-14',

  // Prova de 40 questões, 5 alternativas. Nota máxima 1.020 pontos.
  // Nota da disciplina = 1020 / questões x acertos x peso / 10  ->  pontos por questão = 102 x peso / questões:
  //   Língua Portuguesa: 15 questões, peso 3,5 -> 23,8 pontos por questão
  //   Informática:       10 questões, peso 2,0 -> 20,4 pontos por questão
  //   Conhecimentos Específicos: 15 questões, peso 4,5 -> 30,6 pontos por questão
  disciplinas: [
    {
      id: 'portugues', nome: 'Língua Portuguesa', curto: 'Português', cor: '#7c3aed',
      capa: { grad: ['#7c3aed', '#db2777'], icone: 'fa-feather-pointed' },
      questoes: 15, pontosPorQuestao: 23.8,
      linhas: [
        '1 1. Leitura e compreensão de textos verbais e não-verbais.',
        '1 2. Domínio de elementos da situação sociocomunicativa.',
        '1 3. Adequação da linguagem às diversas situações sociocomunicativas: registro formal e informal.',
        '1 4. Apreensão da significação das palavras no contexto de uso e relações de sinonímia, antonímia, homonímia, paronímia, heteronímia, polissemia, ambiguidade; conotação e denotação.',
        '1 5. Domínio de mecanismos de coesão e coerência textual.',
        '1 6. Emprego das classes de palavras: artigo, substantivo, adjetivo, pronome, conjunção, preposição, interjeição, numeral, advérbio e verbo.',
        '1 7. Domínio dos processos de coordenação e de subordinação e da estrutura morfossintática da oração e do período.',
        '1 8. Domínio dos processos sintáticos de concordância, regência e colocação pronominal.',
        '1 9. Emprego do sinal indicativo de crase.',
        '1 10. Acentuação gráfica.',
        '1 11. Ortografia oficial vigente.',
        '1 12. Emprego dos sinais de pontuação.',
        '1 13. Figuras de linguagem e vícios de linguagem.'
      ]
    },
    {
      id: 'informatica', nome: 'Informática', curto: 'Informática', cor: '#0f766e',
      capa: { grad: ['#10b981', '#0d9488'], icone: 'fa-laptop-code' },
      questoes: 10, pontosPorQuestao: 20.4,
      linhas: [
        '1 1. Hardware, software e sistemas operacionais:',
        '2 1.1. Componentes básicos do computador, periféricos, dispositivos de entrada, saída e armazenamento e tipos de memória.',
        '2 1.2. Conceitos e características de hardware e software.',
        '2 1.3. Sistemas operacionais Windows 10/11 e Linux: funcionalidades básicas, arquivos, extensões, pastas, atalhos, área de transferência, gerenciamento e compactação de arquivos.',
        '1 2. Editores de textos, planilhas e apresentações:',
        '2 2.1. Microsoft Office, LibreOffice e Google Workspace: conceitos e funcionalidades básicas.',
        '2 2.2. Editores de textos: edição, formatação, organização, impressão e formatos de documentos.',
        '2 2.3. Planilhas eletrônicas e apresentações: fórmulas, funções, gráficos, formatação, criação e apresentação de slides.',
        '1 3. Internet, navegadores e redes:',
        '2 3.1. Conceitos básicos de Internet, Intranet e redes de computadores.',
        '2 3.2. Navegadores, URLs, hiperlinks, mecanismos de busca, favoritos, histórico, downloads e extensões.',
        '2 3.3. Wi-Fi, roteadores, endereço IP, DNS, DHCP, HTTP e HTTPS.',
        '1 4. Correio eletrônico, comunicação e computação em nuvem:',
        '2 4.1. Correio eletrônico e webmail: envio, recebimento, organização de mensagens e utilização de anexos.',
        '2 4.2. Comunicação e colaboração on-line: chat, videoconferência, compartilhamento de tela e arquivos.',
        '2 4.3. Computação em nuvem: armazenamento, sincronização, compartilhamento e colaboração.',
        '1 5. Segurança da informação e tecnologias digitais:',
        '2 5.1. Princípios básicos de segurança da informação, senhas, autenticação multifator, criptografia e proteção de dados.',
        '2 5.2. Vírus, malware, phishing, ransomware, golpes digitais, antivírus, firewall, VPN e navegação segura.',
        '2 5.3. Backup, recuperação de dados e conceitos básicos de Inteligência Artificial, incluindo aplicações, limitações e uso responsável.'
      ]
    },
    {
      id: 'especificos', nome: 'Conhecimentos Específicos (Auxiliar de expediente)', curto: 'Específicos', cor: '#b45309',
      capa: { grad: ['#d97706', '#78350f'], icone: 'fa-file-signature' },
      questoes: 15, pontosPorQuestao: 30.6,
      linhas: [
        '1 1. Redação Oficial e Documentos Legislativos',
        '2 1.1. Manual de Redação da Presidência da República (3ª edição, 2018).',
        '2 1.2. Princípios da redação oficial: clareza, precisão, objetividade, concisão, coesão, coerência, impessoalidade, formalidade, padronização e uso da norma-padrão.',
        '2 1.3. Pronomes de tratamento: emprego, concordância e fechos.',
        '2 1.4. O padrão ofício: estrutura, partes do documento e diagramação.',
        '2 1.5. Correio eletrônico como comunicação oficial.',
        '2 1.6. Características, estrutura e finalidade dos documentos oficiais: ofício, ata, parecer, despacho, relatório, requerimento, certidão, atestado, declaração, portaria, circular e ordem de serviço.',
        '2 1.7. Documentos do processo legislativo municipal: projeto de lei, projeto de resolução, projeto de decreto legislativo, indicação, requerimento, moção e emenda.',
        '2 1.8. Atas das sessões da Câmara: elaboração, leitura, aprovação e retificação.',
        '1 2. Arquivologia e Gestão de Documentos',
        '2 2.1. Conceitos fundamentais: arquivo, documento, fundo, acervo e suporte.',
        '2 2.2. Classificação dos documentos quanto ao gênero, à natureza do assunto (ostensivos e sigilosos) e à espécie.',
        '2 2.3. Ciclo vital dos documentos e teoria das três idades (corrente, intermediária e permanente).',
        '2 2.4. Gestão de documentos: produção, tramitação, uso, avaliação e destinação.',
        '2 2.5. Plano de classificação e tabela de temporalidade.',
        '2 2.6. Métodos de arquivamento: alfabético, numérico, cronológico, geográfico, ideográfico (por assunto) e Variadex.',
        '2 2.7. Protocolo: recebimento, registro, autuação, classificação, distribuição, tramitação e expedição.',
        '2 2.8. Formação, juntada, apensação, desapensação e desentranhamento de processos.',
        '2 2.9. Conservação e preservação de documentos: fatores de deterioração, acondicionamento e armazenamento.',
        '2 2.10. Documentos digitais e digitalização.',
        '2 2.11. Lei nº 8.159/1991 (Política Nacional de Arquivos Públicos e Privados).',
        '1 3. Licitações, Contratos e Compras Públicas',
        '2 3.1. Lei nº 14.133/2021 (Nova Lei de Licitações e Contratos Administrativos): princípios, agentes públicos (agente de contratação, pregoeiro e comissão de contratação), modalidades (pregão, concorrência, concurso, leilão e diálogo competitivo) e critérios de julgamento.',
        '2 3.2. Fases do processo licitatório, com destaque para a fase preparatória.',
        '2 3.3. Pesquisa de preços e estimativa do valor da contratação (art. 23).',
        '2 3.4. Contratação direta: dispensa e inexigibilidade de licitação.',
        '2 3.5. Sistema de Registro de Preços.',
        '2 3.6. Portal Nacional de Contratações Públicas (PNCP).',
        '2 3.7. Noções sobre contratos administrativos: formalização, vigência, alteração e fiscalização.',
        '2 3.8. Noções de almoxarifado: recebimento, conferência e controle de materiais.',
        '1 4. Noções de Administração Pública',
        '2 4.1. Princípios da Administração Pública (art. 37 da Constituição Federal).',
        '2 4.2. Organização administrativa: Administração direta e indireta, órgãos públicos, centralização, descentralização e desconcentração.',
        '2 4.3. Atos administrativos: conceito, requisitos, atributos, espécies, anulação e revogação.',
        '2 4.4. Poderes administrativos.',
        '2 4.5. Averbação, registro e conferência de documentos.',
        '2 4.6. Lei nº 13.726/2018 (racionalização de atos e procedimentos administrativos).',
        '2 4.7. Lei nº 12.527/2011 (Lei de Acesso à Informação): transparência ativa e passiva, pedidos de acesso e prazos.',
        '2 4.8. Lei nº 13.709/2018 (LGPD): conceitos e princípios do tratamento de dados pessoais pelo Poder Público.',
        '1 5. Legislação Municipal e Poder Legislativo',
        '2 5.1. Lei Orgânica do Município de Picuí.',
        '2 5.2. Regimento Interno da Câmara Municipal de Picuí: Mesa Diretora, comissões, sessões, proposições, votações e funcionamento da Secretaria.',
        '2 5.3. Estatuto dos Servidores Públicos do Município de Picuí.',
        '2 5.4. Ética e atendimento ao público no serviço público.'
      ]
    }
  ],

  // O edital não divide a prova em blocos: um bloco único com as 3 áreas temáticas.
  blocos: [
    { id: 'prova', nome: 'Prova objetiva', discs: ['portugues', 'informatica', 'especificos'] }
  ],

  // Item 7.25: eliminado quem obtiver menos de 600 pontos (de 1.020) ou nota zero em qualquer área temática.
  // 600 / 1020 = 0,5882. Como o bloco é único, o mínimo do bloco e o do total são o mesmo número.
  eliminacao: {
    minimo: 600 / 1020,
    zerarElimina: true,
    textoZerar: 'Edital, item 7.25: é eliminado quem tiver nota inferior a 600 pontos (de 1.020) ou nota zero em qualquer área temática.'
  },

  // Banca nova, sem histórico de incidência: não há classificação P/A/N nem metas por disciplina.
  // O peso das disciplinas vem do nível informado (0 a 4) e dos pontos de cada área.
  // Metas: sem meta fixa por disciplina, vale a meta semanal = média das 3 últimas semanas de simulados
  // + ganho de 5% das questões da disciplina (Português 0,75, Informática 0,5, Específicos 0,75 acertos).
  plano: {
    versao: 1,
    horasSemana: [0, 2, 2, 2, 2, 2, 2],
    itens: {}
  },
  metaSemanal: { semanas: 3, ganho: 0.05 },
  depoisSimulado: { regras: [] },

  imagens: { perfil: 'img/logo-prefeitura.webp', perfilTipo: 'logo', banner: 'img/banner-lateral.jpg', veuBanner: 0.12, fundoCabecalho: 'img/fundo-cabecalho.jpg', veuCabecalho: 0.72, mural: [] }   // foto do herói (Painel), enviada pelo cliente; véu 0,72 = foto visível com texto legível (testado)
};
