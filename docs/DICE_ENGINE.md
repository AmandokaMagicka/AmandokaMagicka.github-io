# Motor de dados e rolagens (F02)

## API independente

O módulo `src/engine/dice/dice-engine.ts` não depende de Angular nem de componentes. A API pública oferece `parseDiceExpression` e `rollDiceExpression`; `RandomSource` aceita uma função substituível para rolagens determinísticas em testes.

Dados aceitos: d4, d6, d8, d10, d12, d20 e d100. O formato aceita uma expressão por vez, por exemplo `2d6+3`, `1d20-2` ou `4d8`. A quantidade pode ser omitida (`d6`). Espaços e maiúsculas são normalizados.

- Limite de 100 dados por rolagem.
- Modificador inteiro entre -1.000.000 e +1.000.000.
- A fonte aleatória deve retornar um número finito no intervalo `[0, 1)`; cada face é calculada com `floor(amostra × lados) + 1`.
- A expressão suporta um grupo de dados e um modificador inteiro; não aceita múltiplos grupos ou operações encadeadas.

O resultado inclui todas as faces lançadas, as faces usadas no total, o modificador, o modo e o total. Para vantagem ou desvantagem, só é permitida uma rolagem de 1d20: são geradas duas faces, e apenas a maior ou a menor, respectivamente, é usada.

`naturalResult` informa 1 ou 20 quando essa é a face selecionada de um teste com um único d20. É um dado informativo; o motor não converte a face ou o total em sucesso, falha, acerto crítico ou outra consequência.

## Interface e histórico

A página standalone `/dados` usa uma única expressão sincronizada com os controles visuais de dado, quantidade, modificador e modalidade. A edição de uma expressão incompleta preserva o texto e bloqueia a rolagem; expressões válidas atualizam os controles. Há uma única ação principal de rolagem. Vantagem/desvantagem aparece somente para uma expressão válida de um D20, e a modalidade volta a Normal ao sair desse contexto. O resultado apresenta as faces, a soma ou face escolhida, o modificador e o total. Resultados são guardados por `DiceHistoryService` através do `LocalStorageService`; o histórico conserva no máximo 100 entradas e pode ser limpo pela interface.

## F02-R1 — Reformulação da interface

Os controles mantêm uma configuração efetiva única: dado, quantidade e modificador geram a expressão; uma expressão válida atualiza esses mesmos valores. Alterações no modificador recalculam o único modificador da expressão, sem somá-lo novamente durante a execução. O limite visual de quantidade e modificador vem das constantes do motor (`MAX_DICE_PER_ROLL` e `MAX_MODIFIER_ABSOLUTE_VALUE`). O campo começa com `1d20`, e ao apagá-lo mostra o placeholder nativo `ex: 2d6+3`.

A validação de uma expressão inválida não grava histórico. Expressões incompletas ficam sem mensagens de erro intrusivas enquanto são digitadas. A rolagem é bloqueada enquanto o feedback de animação impede uma segunda execução acidental.

Validação desta entrega: suíte completa e build de produção tentados em 2026-12-01, mas ambos foram interrompidos na compilação Angular por erros preexistentes no arquivo alterado fora do escopo `src/app/features/profile/profile-page.ts` (TS2531 na linha 288 e TS2304 nas linhas 300). Assim, os testes F02-R1 ainda não chegaram a executar e a funcionalidade permanece em andamento. `git diff --check` passou sem erros; Git mostrou apenas avisos de conversão LF/CRLF.

## Referência de regras e escopo

A rolagem de dois d20 e a escolha do maior com vantagem ou do menor com desvantagem seguem o SRD 5.2.1, seção “Playing the Game — D20 Tests”. O SRD também estabelece que vantagem e desvantagem no mesmo teste se cancelam. A interface oferece um modo por vez, então não representa condições simultâneas nem calcula testes compostos de regras. As faces naturais são apenas identificadas; consequências pertencem a funcionalidades de regras futuras.

Fontes oficiais consultadas:

- [SRD 5.2.1 (PDF), D&D Beyond/Wizards of the Coast](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf)
- [Hub do System Reference Document, D&D Beyond](https://www.dndbeyond.com/srd)
