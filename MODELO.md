# Modelo da Central de Estudos

Este repositório é um **modelo reutilizável**: um motor (a plataforma) e um arquivo de configuração por edital. Para fazer a central de um concurso novo, você não mexe no motor: cria um arquivo em `editais/`.

Vem com um **edital de exemplo fictício** (3 disciplinas, 2 blocos), que abre sem erros e serve de molde.

## 1. O que é motor, o que é edital, o que é pessoal

| | O que é | Onde fica | Vai para o cliente? |
|---|---|---|---|
| **Motor** | Tela, cronograma, Montar ciclo, cronômetro, revisões, caderno de erros, favoritos, simulados, alerta de eliminação, "Depois do simulado", backup, temas claro e escuro, testes | `index.html`, `motor/`, `testes/`, `demo/`, `ferramentas/` | Sim, igual para todos |
| **Conteúdo de edital** | Árvore de tópicos numerada, disciplinas, questões e pontos, blocos de prova, mínimo de eliminação, data da prova, metas, classificação do plano (P/A/N), histórico de incidência da banca, frases | `editais/<id>.js` (um por edital) | Só o do próprio edital |
| **Dados pessoais e de uso** | Nome, fotos, simulados, registros de estudo, favoritos, erros, cronograma salvo, backups | Só no navegador da pessoa (localStorage e IndexedDB). **Nunca no repositório.** | Não |

Regra de ouro: **o motor não tem dado de edital e o repositório não tem dado de pessoa.** O motor lê tudo de `editais/<id>.js`; os dados da pessoa ficam no navegador dela.

## 2. Mapa de arquivos

```
index.html                    motor (uma página só, sem build)
motor/validar-edital.js       valida editais/<id>.js; se houver erro, a central mostra a lista do que corrigir
editais/ativo.js              diz qual edital esta central usa (uma linha)
editais/padroes.js            padrões do modelo: mapeamento dos níveis 0 a 4 (único lugar)
editais/exemplo.js            edital de exemplo fictício: copie para começar
editais/<id>.js               o seu edital
img/LEIA-ME.txt               imagens do cliente (opcionais) entram só no repositório dele
ferramentas/converter-edital.js   texto do conteúdo programático -> esqueleto de editais/<id>.js
demo/gerar-demo.js            capturas de tela e PDF de apresentação (dados fictícios)
demo/semear.js                gerador de dados fictícios (usado pelo demo e pelo teste de layout)
demo/demo.config.exemplo.json modelo do arquivo de contato do PDF
testes/                       testes, verificação de layout/contraste e de privacidade
```

## 3. Criar um edital novo a partir do modelo

1. **Comece por um repositório novo** (copie o modelo sem o histórico do git: `git clone` e depois apague `.git`, ou use "Use this template"). Um repositório por cliente.
2. **Converta o conteúdo programático.** Copie o texto do edital (a parte do conteúdo programático) para um `.txt`: título de cada disciplina em MAIÚSCULAS, um item por linha (`1 Texto`, `4.1 Texto`). Depois:
   ```
   node ferramentas/converter-edital.js conteudo.txt --id=meu-edital
   ```
   Isso cria `editais/meu-edital.js` com os tópicos já no formato certo. Confira o resultado contra o PDF: títulos quebrados e numeração perdida são os problemas mais comuns.
   *(Se preferir, copie `editais/exemplo.js` para `editais/meu-edital.js`, troque o `id` e escreva as disciplinas à mão.)*
3. **Complete o arquivo** (o conversor deixa `TODO` onde falta informação): por disciplina, `questoes`, `pontosPorQuestao` e, se tiver, `meta`; `blocos`; `eliminacao`; `dataProvaPadrao`; `subtitulo`, `rotuloProva`, `banca`. A central **não abre** enquanto algo obrigatório faltar: a própria tela diz o quê.
4. **Aponte a central para o novo edital:** em `editais/ativo.js`, troque `'exemplo'` pelo `id` do seu arquivo. Para ver um edital sem mudar nada, abra `index.html?edital=<id>`.
5. **Plano estratégico (opcional, mas é o diferencial):** preencha `plano.itens` e, se quiser, `depoisSimulado.regras` e `incidencia`, a partir da análise da banca (seção 5).
6. **Apague o que é do exemplo:** remova `editais/exemplo.js` do repositório do cliente (ou deixe só para consulta), e a linha `exemplo: true` do seu edital (ela mostra a faixa "Edital de exemplo").
7. **Rode os testes** (seção 7; eles sempre usam o `exemplo`, então trocar o `ativo.js` não os afeta; confira o seu edital com `npm run test:layout -- --edital=<id>`) e o **checklist de privacidade** (seção 9).
8. **Publique** como site estático (GitHub Pages ou qualquer hospedagem de arquivos). Não há build.

Arquivos que você edita num edital novo: `editais/<id>.js` e `editais/ativo.js`. Nada mais.

## 4. O que cada arquivo de configuração contém

### `editais/<id>.js`

Define `window.EDITAIS['<id>']`. O `id` precisa ser igual ao nome do arquivo (minúsculas, números, `_`, `-`).

| Campo | Para que serve |
|---|---|
| `esquema` | Versão do formato (hoje `1`). Não mude. |
| `id` | Identificador do edital. Também entra no nome das chaves do navegador e dos backups. |
| `exemplo` | `true` mostra a faixa "Edital de exemplo". Remova num edital real. |
| `titulo`, `subtitulo`, `rotuloProva`, `banca` | Textos de identificação (barra lateral, aba, cabeçalho do Painel, PDF do demo). |
| `saudacao` | Opcional. Nome para o "Olá, <nome>." do Painel. Sem ele, a saudação é só "Olá.". É dado do cliente: nunca no modelo, só no `editais/<id>.js` do repositório dele. O demo ignora. |
| `dataProvaPadrao` | Data inicial da prova (`aaaa-mm-dd`). A pessoa pode mudar no Painel. Vazio = "data a definir". |
| `disciplinas[]` | Uma por disciplina: `id`, `nome`, `curto`, `cor`, `capa` (`grad` com 2 cores e `icone` do FontAwesome), **`questoes`**, **`pontosPorQuestao`**, **`meta`**, **`linhas`**. |
| `disciplinas[].linhas` | Árvore de tópicos, um texto por linha: `"<nível> <número>. <texto>"`. O nível é a profundidade (`4.1` = nível 2). O primeiro é nível 1 e o nível nunca pula. A numeração é a do edital: é por ela que o plano e a incidência apontam os tópicos. |
| `disciplinas[].questoes` e `pontosPorQuestao` | Questões da prova objetiva e pontos de cada uma. Pontos da disciplina = questões × pontos por questão. Se o edital pontua por peso, use o valor de cada questão. |
| `disciplinas[].meta` | Acertos esperados numa prova completa (alimenta o "Depois do simulado"). Vem da análise da banca; sem ela vale 70% das questões. |
| `blocos[]` | `id`, `nome`, `discs[]`. Cada disciplina em **exatamente um** bloco. Se o edital não divide em blocos, use um bloco só. `minimoPontos` (opcional): nota mínima do bloco em **pontos** (ex.: Cebraspe, 10 de 50 pts). Quando existe, vale no lugar da fração de `eliminacao.minimo`. |
| `eliminacao` | `minimo` (fração: `0.30` = 30%) aplicado a cada bloco e ao total, quando o bloco não tem `minimoPontos`; `minimoTotalPontos` (opcional): nota mínima do total em pontos; `zerarElimina` (zerar uma disciplina elimina?) e `textoZerar` (texto mostrado). |
| `plano` | `versao`, `horasSemana` (domingo a sábado) e `itens`: por disciplina, os tópicos finais do edital classificados em **P** (piso, o que mais cai: estrela + peso alto), **A** (ataque imediato: estrela + peso médio) ou **N** (novidade do edital: estrela + peso médio). |
| `metaSemanal` | Opcional: `{ semanas, ganho }`. Para as disciplinas **sem** `meta` fixa, a meta da semana é a média semanal dos acertos (ou da nota líquida) nas últimas `semanas` semanas anteriores (padrão 3) + `ganho` (fração das questões da disciplina; padrão 0,05 = 5%; use `0` para a média pura), limitada ao total de questões. A semana vai de segunda a domingo, pela data do simulado. Na primeira semana com simulados ainda não há meta (o painel mostra "Sem meta ainda" e a meta da próxima semana). Útil para banca nova, sem histórico. |
| `pontuacao` | Opcional: `{ erroDesconta: true }` liga a **pontuação líquida** (Cebraspe: certo +1, errado −1, em branco 0). O simulado passa a registrar **certos e errados** por disciplina (certos + errados no máximo o total de itens) e a nota é certos − errados em tudo: alerta de eliminação, gráfico, meta semanal e "Depois do simulado". O registro por tópico (Registrar Estudo) conta o que não foi certo como errado. Sem a opção, o motor segue por acertos. |
| `planoTatico` | Opcional: cartão **Plano tático** no Painel. `fases[]` (`nome`, `deDiasAntes`, `ateDiasAntes`, `foco`, `tarefas[]`): a fase atual é a que contém os dias que faltam para a prova; as datas de cada fase se recalculam sozinhas quando a data da prova muda. `regras[]` (regras de prova) e `rotinaSemanal[]` (`dia`, `foco`) aparecem recolhidas. Sem a opção, o cartão fica escondido. |
| `depoisSimulado.regras[]` | Ajustes de horas depois de um simulado. Tipos: `bloco_baixo_transfere`, `bloco_baixo_dia_extra`, `tudo_na_meta_transfere` (exemplos em `editais/exemplo.js`). Pode ser `[]`. |
| `incidencia` | Histórico de cobrança da banca (referência): `banca`, `fonte`, `atualizadoEm` e `unidades[]` (`disc`, `unidade`, `itens`, `questoes`, `faixa`). Hoje é documentação da análise que gera `plano.itens`; o motor não lê. |
| `frases[]` | Frases do dia (`texto`, `ref` opcional), exibidas no card Minha Força & Inspiração. São escolha do cliente: troque. |
| `fraseHeroi` | Opcional: texto fixo da linha do herói do Painel. Sem ele, vale a frase padrão. |
| `dataProvisoria` | Opcional: `true` mostra o selo "provisória" ao lado da data da prova e a dica de atualização. Some quando a pessoa salva a data (é a confirmação com o edital publicado). |
| `imagens` | `perfil`, `banner`, `fundoCabecalho`, `mural[]`: caminhos opcionais. `null` = sem imagem. `perfilTipo` (`avatar` = foto redonda, padrão; `logo` = logotipo quadrado inteiro em fundo branco, para órgãos). `veuBanner` (0,05 a 0,9, padrão 0,79): véu escuro sobre o `banner` da barra lateral. `veuCabecalho` (0,4 a 0,95, padrão 0,9): força do véu escuro sobre a foto do cabeçalho; menor = foto mais visível. Ao mudar, rode `npm run test:layout -- --edital=<id>`: ele confere o contraste do texto sobre a foto real. |
| `niveis` | **Opcional.** Só se o edital precisar de outro mapeamento de níveis (seção 6). |

### `editais/ativo.js`
Uma linha: `window.EDITAL_ATIVO = '<id>';`

### `editais/padroes.js`
Padrões do modelo para todos os editais. Hoje, só o mapeamento dos níveis 0 a 4 (seção 6).

### `motor/validar-edital.js`
Não se edita por edital. Valida o arquivo ao abrir a central e nos testes (`MODELO_validarEdital` devolve erros; `MODELO_avisosEdital` devolve avisos, como "o plano cita um tópico que não existe").

## 5. O que refazer para outra banca

O **histórico de incidência é específico da banca**: ele diz o que *aquela* banca costuma cobrar e não serve para outro edital, mesmo do mesmo cargo. Ao trocar de banca, refaça:

- **`incidencia`:** levante provas anteriores da banca nova, agrupe as questões por unidade de cobrança e conte quantas caíram em cada tópico.
- **`plano.itens`:** a classificação P/A/N sai da incidência. Não copie a do edital anterior.
- **`disciplinas[].meta`:** recalcule com a banca nova (dificuldade e número de questões mudam).
- **`depoisSimulado.regras`:** as referências por bloco (ex.: "bloco abaixo de X acertos") dependem da prova; revise ou deixe `[]`.
- **`eliminacao`:** confira no edital se o mínimo é por bloco, no total ou em pontos, e se zerar uma disciplina elimina. O motor aplica o mesmo `minimo` (fração) a cada bloco e ao total. Se o edital só exige uma nota mínima no total, use um bloco único com todas as disciplinas e `minimo` = nota mínima ÷ nota máxima.
- **`disciplinas[].questoes` e `pontosPorQuestao`:** mudam de edital para edital (e, no mesmo edital, de cargo para cargo).
- **`frases` e `imagens`:** são do cliente.

Sem histórico da banca, o modelo funciona: deixe `plano.itens: {}`, `incidencia` de fora e `meta` em branco. O Plano estratégico ainda aplica os níveis e as horas; só não marca tópicos.

## 6. Níveis 0 a 4 e o peso das disciplinas

Antes de ativar o plano, a pessoa informa o nível em cada disciplina:

| Nível | Significado | Peso padrão |
|---|---|---|
| 0 | Nunca estudou | alto |
| 1 | Viu, mas esqueceu | alto |
| 2 | Razoável | médio |
| 3 | Bom | baixo |
| 4 | Domina | baixo |

Cada botão mostra o número e o rótulo, e o peso resultante aparece ao lado do nome da disciplina. O peso define quantas horas a disciplina recebe no Montar ciclo. A tela fica em **Painel → Configuração inicial** (também em **Cronograma → Plano estratégico**) e o plano só ativa com os níveis de todas as disciplinas informados.

**O mapeamento está escrito num único lugar: `editais/padroes.js`** (`niveis.pesoPorNivel`). O motor só lê. Há um teste que falha se o padrão for alterado ou copiado para outro arquivo. **Não altere o padrão sem decisão de quem mantém o modelo.** Para um edital usar outro mapeamento, declare `niveis` no `editais/<id>.js` (mesmo formato de `padroes.js`).

O mesmo bloco define o diagnóstico inicial dos tópicos marcados pelo plano (`diagnosticoPorNivel`): nível 0 = "Não estudado"; níveis 1 a 4 = "Revisar mais".

## 7. Testes e verificações

Instalação (só para testar; a central em si não precisa de nada):
```
npm install
```

| Comando | O que faz |
|---|---|
| `npm test` | Validador, mapeamento de níveis, motor num Chromium real (carga sem erros, plano e níveis, eliminação, simulados, "Depois do simulado", Montar ciclo, cronômetro, revisões, erros, favoritos, backup), conversor, privacidade, demo |
| `npm run test:layout` | (no exemplo; num cliente: `-- --edital=<id>`) Todas as telas e janelas em **390 px e 1280 px**, **tema claro e escuro**, com e sem dados: sem erro de JavaScript, sem rolagem lateral, contraste de texto (axe-core) e contraste sobre foto totalmente branca |
| `npm run privacidade` | Verificação automática do checklist (seção 9) |
| `npm run demo` | Capturas e PDF de apresentação (seção 8) |

O sandbox ou o CI pode não alcançar as CDNs (Tailwind e FontAwesome). Os testes servem as duas localmente (Tailwind gerado a partir do `index.html`, FontAwesome do pacote npm). A central em produção continua usando as CDNs.

## 8. Demonstração (capturas e PDF)

```
node demo/gerar-demo.js --edital=<id> --contato=demo/demo.config.json
```
- Lê a configuração do edital; os dados são **fictícios** (`demo/semear.js`) e a central abre em `?demo=1`, que ignora fotos e frases do edital.
- **O PDF não mostra preço.** Se o arquivo de contato mencionar preço, o script recusa; depois de gerar, confere o texto do PDF.
- **O contato vem de `demo/demo.config.json`** (fora do git; modelo em `demo/demo.config.exemplo.json`). Sem o arquivo, o PDF sai sem página de contato.
- Saída em `demo/saida/<id>/` (fora do git): `apresentacao.pdf` e `capturas/*.png`.

## 9. Checklist de privacidade antes de entregar a um cliente

Automático (rode e leia o resultado): crie `privacidade.local.txt` (fora do git; um termo por linha: nome do cliente e de outras pessoas, cidade, órgão se for o caso) e rode
```
npm run privacidade
npm run privacidade -- --historico
```
Manual:

- [ ] **Nenhuma imagem no repositório do modelo.** Fotos do cliente entram só no repositório dele, em `img/`, citadas em `imagens` do edital ativo (o verificador só aceita imagem citada ali), sem EXIF/GPS (otimizadas e sem metadados).
- [ ] **Nenhum backup** (`backup_*.json`), PDF ou planilha de uso no repositório.
- [ ] **Nenhum nome de pessoa** em `editais/`, `demo/`, `testes/`, textos da tela, comentários, nomes de arquivo, mensagens de commit.
- [ ] **Saudação e frases:** o motor diz só "Olá." sem `saudacao`; o nome só entra no `editais/<id>.js` do repositório do cliente. `frases` foram escolhidas ou aprovadas pelo cliente.
- [ ] **Chaves do navegador** levam o id do edital (`central_..._<id>_v1`), nunca o nome da pessoa (o teste confere).
- [ ] **Sem dados de uso:** simulados, registros de estudo, favoritos, erros e cronograma nunca vão para o repositório. Eles ficam no navegador da pessoa e saem só pelo botão Backup, na mão dela.
- [ ] **Histórico do git limpo:** entregue um repositório **sem o histórico** do modelo (ou confirme com `--historico`). Autor e e-mail dos commits aparecem no histórico.
- [ ] **PDF da demonstração:** sem preço, contato vindo da configuração, capturas só com dados fictícios, sem foto.
- [ ] **Contato do PDF** trocado: o `exemplo.invalid` do modelo não pode ir para o cliente.
- [ ] **`exemplo: true` removido** do edital do cliente, e `editais/exemplo.js` fora do repositório dele (se não quiser deixar de referência).
- [ ] **URLs externas:** só as CDNs da página (o verificador lista qualquer outra).
- [ ] **Termos de uso/LGPD:** se o cliente guardar dados sensíveis em backups, avise que o arquivo de backup é dele e não deve ir para repositório, e-mail aberto ou nuvem pública.

## 10. Limites conhecidos

- Os dados da pessoa ficam no navegador: trocar de aparelho ou limpar o navegador exige o backup manual.
- `incidencia` é referência: o motor lê `plano.itens`, não a incidência.
- A regra de eliminação é única (`minimo` por bloco e no total, e `zerarElimina`). Editais com regras mais complexas pedem ajuste no motor.
- O Tailwind vem da CDN "play"; para uso offline, gere o CSS e troque o `<script>` no `index.html`.
