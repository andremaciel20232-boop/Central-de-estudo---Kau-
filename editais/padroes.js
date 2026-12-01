// =====================================================================
// PADRÕES DO MODELO (valem para todo edital que não os sobrescreve)
// =====================================================================
// Mapeamento do nível que a pessoa informa em cada disciplina (0 a 4) para o que o plano faz.
// ESTE É O ÚNICO LUGAR onde o mapeamento padrão está escrito. O motor (index.html) só lê.
// Para um edital usar outro mapeamento, declare "niveis" na configuração dele (editais/<id>.js);
// não edite este arquivo para um edital só.
//
//   nível 0 = nunca estudou      -> peso alto  (mais horas)
//   nível 1 = viu, mas esqueceu  -> peso alto
//   nível 2 = razoável           -> peso médio
//   nível 3 = bom                -> peso baixo (menos horas)
//   nível 4 = domina             -> peso baixo
//
// pesoPorNivel:        'alto' | 'medio' | 'baixo', na ordem dos níveis (posição = nível)
// diagnosticoPorNivel: diagnóstico inicial dos tópicos marcados pelo plano: 'nao_estudado' | 'revisar' | 'dominio' | 'menor'
// rotulos:             texto mostrado na tela de configuração inicial, na ordem dos níveis
window.MODELO_PADROES = {
  niveis: {
    rotulos: ['Nunca estudou', 'Viu, mas esqueceu', 'Razoável', 'Bom', 'Domina'],
    pesoPorNivel: ['alto', 'alto', 'medio', 'baixo', 'baixo'],
    diagnosticoPorNivel: ['nao_estudado', 'revisar', 'revisar', 'revisar', 'revisar']
  }
};
