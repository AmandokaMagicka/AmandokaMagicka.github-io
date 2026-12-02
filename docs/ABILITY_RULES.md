# Atributos e modificadores (F03-A)

## Modelo e domínio

`src/engine/rules/abilities.ts` é TypeScript puro, sem dependência de Angular. Cada atributo (Força, Destreza, Constituição, Inteligência, Sabedoria e Carisma) guarda um score `base` e modificações identificadas por fonte, valor, categoria e duração. `effectiveAbilityScore` agrega o estado; `calculateAbilityModifier` calcula a partir do valor efetivo.

O domínio geral do motor é inteiro de **1 a 30**, intervalo da tabela oficial de modificadores. Os limites dependem da operação:

- array padrão: exatamente `15, 14, 13, 12, 10, 8`;
- compra por pontos de criação: 8–15, custo total máximo 27;
- geração aleatória: seis resultados 4d6 descartando o menor, cada total entre 3–18;
- aumento de antecedente na criação: somente os três atributos associados ao antecedente; +2/+1 em dois distintos ou +1 nos três, resultado máximo 20;
- melhoria geral de atributo de progressão: +2 em um atributo ou +1 em dois distintos, máximo 20;
- melhoria de Dádiva Épica: +1 em um atributo, máximo 30.

Os limites de uma modalidade de geração não restringem valores que já existam ou venham de outra regra. As operações de aumento preservam o valor base e registram a alteração como modificação permanente. O modelo deixa regras de interação entre efeitos não especificadas para uma etapa posterior.

## Modificadores

Após validar score inteiro entre 1 e 30, `calculateAbilityModifier` aplica `Math.floor((score - 10) / 2)`. Logo, 1 resulta em −5 e 30 em +10.

## Referências normativas

Regras consultadas no [SRD 5.2.1 oficial](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf):

- **Ability Scores and Modifiers**, p. 6: tabela 1–30 e fórmula equivalente;
- **Character Creation — Step 3: Ability Scores**, p. 21: array, compra por pontos e geração 4d6;
- **Adjust Ability Scores**, p. 22: três opções de atributo do antecedente, distribuições +2/+1 ou +1/+1/+1 e teto 20;
- **Ability Score Improvement**, p. 87: aumento de progressão e teto 20;
- **Epic Boon Feats**, p. 88: aumento que pode elevar score até 30.

Não foram incorporadas regras de SRD 5.1/2014. Opções de atributos de antecedentes seguem limitadas ao conteúdo descrito pelo SRD consultado; não há catálogo de antecedentes nesta etapa.
