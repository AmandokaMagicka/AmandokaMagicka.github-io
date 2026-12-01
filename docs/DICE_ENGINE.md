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

A página standalone `/dados` permite escolher dado, quantidade, modificador e modo, além de aceitar uma expressão. Ela mostra cada face, total, modificador e rolagens descartadas por vantagem/desvantagem. Resultados são guardados por `DiceHistoryService` através do `LocalStorageService`; o histórico conserva no máximo 100 entradas e pode ser limpo pela interface.

## Referência de regras e escopo

A rolagem de dois d20 e a escolha do maior com vantagem ou do menor com desvantagem seguem o SRD 5.2.1, seção “Playing the Game — D20 Tests”. O SRD também estabelece que vantagem e desvantagem no mesmo teste se cancelam. A interface oferece um modo por vez, então não representa condições simultâneas nem calcula testes compostos de regras. As faces naturais são apenas identificadas; consequências pertencem a funcionalidades de regras futuras.

Fontes oficiais consultadas:

- [SRD 5.2.1 (PDF), D&D Beyond/Wizards of the Coast](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf)
- [Hub do System Reference Document, D&D Beyond](https://www.dndbeyond.com/srd)
