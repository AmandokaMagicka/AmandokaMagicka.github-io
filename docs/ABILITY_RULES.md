# Atributos e modificadores (F03-A)

## Escopo

As regras ficam em `src/engine/rules/abilities.ts`, sem imports Angular. A API modela Força (`strength`), Destreza (`dexterity`), Constituição (`constitution`), Inteligência (`intelligence`), Sabedoria (`wisdom`) e Carisma (`charisma`). Cada atributo guarda um `base` e uma lista de `modifications`; `effectiveAbilityScore` calcula o valor resultante sem substituir o valor base.

As modificações carregam identificador, fonte, valor inteiro com sinal, categoria (`bonus`, `penalty` ou `effect`) e duração (`permanent` ou `temporary`). A agregação atual soma os valores. Regras específicas de acúmulo, substituição ou interação de efeitos permanecem para subetapas futuras e não são presumidas aqui.

## Geração e validação

- **Array padrão:** `15, 14, 13, 12, 10, 8`; `assignGeneratedAbilityScores` confirma que a distribuição atribuída usa exatamente esse conjunto.
- **Compra por pontos:** seis valores de 8 a 15, usando a tabela 8→0, 9→1, 10→2, 11→3, 12→4, 13→5, 14→7 e 15→9; o total não pode ultrapassar 27 pontos.
- **Geração aleatória:** seis rolagens de 4d6 via motor F02; o menor dado de cada grupo é descartado e os três maiores são somados. A fonte aleatória pode ser injetada para resultados determinísticos. O conjunto gerado fica entre 3 e 18 por atributo.
- A representação de score base usada na atribuição cobre 3 a 20, que inclui os métodos de geração e os aumentos de background definidos na criação de personagens.
- Os aumentos do background aceitam +2 em um atributo e +1 em outro, ou +1 em três atributos distintos entre os três oferecidos. A operação verifica que nenhum score resultante ultrapasse 20.

## Modificadores

`calculateAbilityModifier` implementa a tabela de modificadores do SRD 5.2.1 para scores de 3 a 20, equivalente a `floor((score - 10) / 2)` nesse intervalo. Valores fora do intervalo e não inteiros são rejeitados.

O SRD 5.2.1 inclui certas melhorias de score que podem chegar a 30, mas sua tabela de modificadores publicada na criação de personagens termina em 20. Por isso esta subetapa armazena modificações aditivas e calcula o valor efetivo, mas ainda rejeita calcular modificadores fora da tabela documentada. Uma regra licenciada que estabeleça o cálculo aplicável será necessária antes de ampliar esse intervalo.

## Referência normativa

Regras consultadas no [SRD 5.2.1 oficial (D&D Beyond/Wizards of the Coast)](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf):

- **Character Creation — Step 3: Ability Scores:** seis atributos, array padrão, geração aleatória 4d6 descartando o menor, compra por pontos e tabela de custo.
- **Adjust Ability Scores:** background oferece três atributos; aplicar +2/+1 em dois diferentes ou +1 em todos os três, sem ultrapassar 20.
- **Ability Scores and Modifiers:** valores e modificadores publicados para 3–20.
- **Epic Boon Feats:** alguns aumentos permitem score máximo 30; esta subetapa não extrapola a tabela de modificadores além de 20.

Não foram importados limites ou fórmulas de SRD 5.1/2014.
