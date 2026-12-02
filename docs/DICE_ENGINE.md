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
