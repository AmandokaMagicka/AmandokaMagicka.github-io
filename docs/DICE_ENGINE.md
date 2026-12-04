# Motor de dados e rolagens (F02)

## API independente

O módulo `src/engine/dice/dice-engine.ts` não depende de Angular nem de componentes. A API pública oferece `parseDiceExpression` e `rollDiceExpression`; `RandomSource` aceita uma função substituível para rolagens determinísticas em testes.

Dados aceitos: d4, d6, d8, d10, d12, d20 e d100. O formato aceita uma expressão por vez, por exemplo `2d6+3`, `1d20-2` ou `4d8`. A quantidade pode ser omitida (`d6`). Espaços e maiúsculas são normalizados.

- Limite de 100 dados por rolagem.
- Modificador inteiro entre -1.000.000 e +1.000.000.
- A fonte aleatória deve retornar um número finito no intervalo `[0, 1)`; cada face é calculada com `floor(amostra × lados) + 1`.
- A expressão suporta um grupo de dados e um modificador inteiro; não aceita múltiplos grupos ou operações encadeadas.

O resultado inclui todas as faces lançadas, as faces usadas no total, o modificador, o modo e o total. Em Normal, são rolados `count` dados. Em Vantagem ou Desvantagem do rolador livre, são rolados dois conjuntos consecutivos, cada um com `count` dados; compara-se a soma de cada conjunto e usa-se a maior ou a menor soma, respectivamente. Empates preservam o primeiro conjunto. O modificador é somado uma única vez depois da escolha.

`naturalResult` informa 1 ou 20 quando essa é a face selecionada de um teste com um único d20. É um dado informativo; o motor não converte a face ou o total em sucesso, falha, acerto crítico ou outra consequência.

## Interface e histórico

A página standalone `/dados` usa uma única expressão sincronizada com os controles visuais de dado, quantidade, modificador e modalidade. A edição de uma expressão incompleta preserva o texto e bloqueia a rolagem; expressões válidas atualizam os controles. Há uma única ação principal de rolagem. Normal, Vantagem e Desvantagem ficam disponíveis para todos os dados e quantidades do rolador livre; trocar tipo/quantidade não altera a modalidade. Os steppers horizontais permitem edição direta e têm botões simétricos. O resultado apresenta as faces de ambos os conjuntos, identifica o conjunto escolhido, o modificador e o total. Resultados são guardados por `DiceHistoryService` através do `LocalStorageService`; o histórico conserva no máximo 100 entradas e pode ser limpo pela interface.

## F02-R1 — Reformulação da interface

Os controles mantêm uma configuração efetiva única: dado, quantidade e modificador geram a expressão; uma expressão válida atualiza esses mesmos valores. Alterações no modificador recalculam o único modificador da expressão, sem somá-lo novamente durante a execução. O limite visual de quantidade e modificador vem das constantes do motor (`MAX_DICE_PER_ROLL` e `MAX_MODIFIER_ABSOLUTE_VALUE`). O campo começa com `1d20`, e ao apagá-lo mostra o placeholder nativo `ex: 2d6+3`.

A validação de uma expressão inválida não grava histórico. Expressões incompletas ficam sem mensagens de erro intrusivas enquanto são digitadas. A rolagem é bloqueada enquanto o feedback de animação impede uma segunda execução acidental.

F02-R2 estende Vantagem/Desvantagem a qualquer dado e quantidade exclusivamente como opção do rolador livre. Essa escolha é uma regra da casa autorizada pela Criadora; não representa D&D 2024 nem altera o comportamento de testes d20 usados pelas campanhas.

Validação F02-R2 (2026-12-02): suíte completa — 299 testes em 25 arquivos aprovados (`npm.cmd test -- --watch=false --isolate=false`); build de produção aprovado (`npm.cmd run build`); `git diff --check` aprovado. Os testes exercitam todos os sete dados em Normal, Vantagem e Desvantagem, múltiplos dados, modificadores positivos/negativos, soma escolhida, sincronização dos controles, persistência e histórico. O Edge está instalado, mas a execução headless não produziu capturas; não foi possível concluir inspeção visual por screenshot. Breakpoints e estilos foram inspecionados estruturalmente no CSS para desktop e mobile.

## Referência de regras e escopo

A rolagem de dois d20 e a escolha do maior com vantagem ou do menor com desvantagem seguem o SRD 5.2.1, seção “Playing the Game — D20 Tests”. O SRD também estabelece que vantagem e desvantagem no mesmo teste se cancelam. A interface oferece um modo por vez, então não representa condições simultâneas nem calcula testes compostos de regras. As faces naturais são apenas identificadas; consequências pertencem a funcionalidades de regras futuras.

Fontes oficiais consultadas:

- [SRD 5.2.1 (PDF), D&D Beyond/Wizards of the Coast](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf)
- [Hub do System Reference Document, D&D Beyond](https://www.dndbeyond.com/srd)

## F02-R3 — Mesa arcana e classificação contextual (2026-12-02)

A página `/dados` apresenta configuração e mesa em painéis compactos, com círculo arcano em CSS e silhuetas SVG originais para d4, d6, d8, d10, d12, d20 e d100. As faces exibidas são os resultados já produzidos pelo motor; a animação CSS não participa do sorteio. A mesa oferece animação, som sintetizado pela Web Audio API, volume, ação instantânea e tela cheia. Movimento reduzido desativa o giro animado.

O seletor distingue rolagem livre, teste de atributo, teste de resistência e ataque. Contextos de regra usam d20 normal e exigem CD/CA informada pela pessoa usuária; natural 20/1 só define crítico/erro automático em ataque. Testes comuns comparam o total com CD sem exceções automáticas por face. A rolagem livre preserva os sete dados, três modalidades e a extensão manual de conjuntos completos já autorizada em F02-R2. Seu histórico continua local e clicável para rever faces e totais sem rolar novamente.

Referência de experiência consultada em 2026-12-02: [Rolagem de Dados para RPG, Club Martech](https://clubmartech.com.br/ferramenta/jogar-dados-online/). Foram adaptadas a proximidade entre configuração, ação, resultado e histórico e a consulta de rolagens anteriores; identidade, arte, textos e regras são próprios do Amandoka Magicka.

Validação F02-R3 (2026-12-02): 12 testes focados em `/dados` passaram. A suíte completa executou 312 testes: 310 passaram e 2 falharam nos testes preexistentes de `local-account.service.spec.ts` (arquivos locais não rastreados e fora desta funcionalidade). Build de produção aprovado; permanece o aviso CSS preexistente da home (7,97 kB para orçamento recomendado de 4 kB). `git diff --check` aprovado com avisos de conversão LF/CRLF. Capturas reais Edge de estado inicial: `artifacts/dice-table-desktop.png` e `artifacts/dice-table-mobile-390css.png`; a mesa foi inspecionada nas duas larguras. Testes de áudio/tela cheia em navegador não foram automatizados. Aprovação visual final continua dependendo da Criadora.
Validação complementar em 2026-12-02: a suíte combinada mais recente executou 317 testes em 28 arquivos e todos passaram, incluindo os testes locais de conta mencionados na execução inicial. Build de produção e git diff --check também passaram; o aviso CSS da home permanece.

## F02-R4 — integração de faces 3D (2026-12-02)
`resolveDiceRollFromFaces(expression, mode, rolls)` valida quantidade, modalidade, faixa de faces e calcula conjuntos usados/descartados, face natural de d20 e modificador uma única vez. `rollDiceExpression` continua puro: gera suas amostras e delega ao mesmo resolvedor, sem segundo sorteio. A mesa solicita a Dice Box todos os dados dos conjuntos e usa os valores de `onDieComplete`, ordenados pelo identificador de rolagem. A API Dice Box não oferece resultado forçado; a rolagem instantânea, movimento reduzido, WebGL indisponível e falhas usam o motor existente.

A física é limitada a 12 dados em telas estreitas e 24 em desktop; expressões maiores ainda são resolvidas integralmente pelo motor e têm faces textuais completas. Biblioteca e tema são carregados como código/assets locais; `assetPath` deriva de `document.baseURI`. A limpeza usa `clear`, `hide` e remoção do canvas. Dice Box 1.1.4 não expõe método público de destruição do renderer/listeners, uma limitação do ciclo de vida da dependência.


## F02-R5 — geometria e escala da mesa 3D (2026-12-02)

Antes das alteracoes, foi executada no Edge uma reproducao minima de @3d-dice/dice-box com os modelos e tema default originais, fora dos estilos do Amandoka Magicka. A geometria padrao apareceu corretamente. A comparacao encontrou duas causas: o tema local usava malhas gemstone com proporcoes diferentes das malhas originais (por exemplo, d20 com profundidade maior que a malha default), e a altura do painel mudava quando o prompt era substituido pelo resultado. A biblioteca dimensiona o renderer a partir do contêiner durante a inicializacao/redimensionamento de janela, e a mudanca interna do grid nao acionava esse redimensionamento, deixando dimensoes CSS e buffer WebGL divergentes. Nao foi identificada necessidade de alterar camera ou criar modelos.

A mesa agora usa as malhas e o mapa normal oficiais do tema default, mantendo texturas locais recoloridas em violeta e dourado. O fator uniforme da Dice Box foi elevado para 9 (o padrao e 5); as forcas e amortecimento originais da aplicacao foram preservados. O host do canvas preenche a area disponivel sem transformacao CSS; as linhas do grid reservam altura estavel para a mesa e o resultado, inclusive em breakpoints estreitos. A inicializacao continua sob demanda no componente Angular, e onDieComplete segue como unica origem das faces entregues ao resolvedor puro e gravadas no historico.

Validacao visual em Edge 158, usando WebGL SwiftShader: apos cada rolagem fisica concluir, foram capturadas e inspecionadas as sete imagens abaixo. O canvas e o buffer mediram 714x460 CSS/px internos na mesa desktop; os numeros visiveis correspondem aos resultados mostrados. D100 e representado pela combinacao fisica de dezenas e unidades.

| Dado | Resultado | Captura |
|---|---:|---|
| D4 | 3 | artifacts/dice-3d-d4.png |
| D6 | 2 | artifacts/dice-3d-d6.png |
| D8 | 8 | artifacts/dice-3d-d8.png |
| D10 | 3 | artifacts/dice-3d-d10.png |
| D12 | 4 | artifacts/dice-3d-d12.png |
| D20 | 2 | artifacts/dice-3d-d20.png |
| D100 | 61 | artifacts/dice-3d-d100.png |

Build de producao aprovada. Permanecem os avisos de orcamento CSS/JavaScript relatados pela CLI; nenhuma suite automatizada foi executada nesta tarefa. A inspecao visual foi feita em navegador real, nao por Playwright. A correcao visual aguarda a revisao das capturas pela Criadora.
