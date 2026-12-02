# Testes de atributo e salvaguardas (F03-C)

## API e composição

`src/engine/rules/checks.ts` resolve testes em TypeScript puro. A função `resolveD20Test` recebe um tipo (`ability`, `skill`, `tool` ou `saving-throw`), os atributos e proficiências existentes, CD, modificadores circunstanciais e fontes de vantagem/desvantagem. Uma fonte aleatória substituível permite resultados reproduzíveis.

- Testes de atributo usam o modificador efetivo de F03-A.
- Testes de perícia delegam para F03-B, que define perícias, atributo padrão/alternativo, proficiência e Expertise.
- Testes de ferramenta delegam para F03-B quando há perícia relacionada; caso contrário, usam sua proficiência de ferramenta. A combinação de proficiência em perícia e ferramenta gera uma fonte de vantagem e não soma o bônus duas vezes.
- Salvaguardas usam o atributo escolhido e somam o bônus de proficiência quando houver concessão correspondente em F03-B.
- Todos os tipos aceitam modificadores circunstanciais com fonte, positivos ou negativos.

## CD e resolução

As categorias típicas do SRD são: muito fácil 5, fácil 10, média 15, difícil 20, muito difícil 25 e quase impossível 30. A API também aceita CD customizada positiva, inteira e até 1.000.000. O total igual ou superior à CD é sucesso. A margem é `total - CD`: positiva ou zero indica sucesso; negativa indica falha.

O resultado registra modalidade e atributo, perícia/ferramenta quando usadas, faces iniciais e rerroladas, face selecionada, modificadores e fontes, CD, total, sucesso/falha, margem e fontes de vantagem/desvantagem. Face natural 1 ou 20 é registrada sem criar falha ou sucesso automático.

As listas de fontes e modificadores circunstanciais são validadas como listas tipadas, com entradas e identificadores válidos. A escolha do dado para Inspiração Heroica é verificada depois de resolver o modo efetivo (inclusive cancelamento) e antes de chamar a fonte aleatória, evitando consumo de aleatoriedade em uma requisição inválida.

## Vantagem, desvantagem e Inspiração Heroica

As listas de fontes preservam as circunstâncias. Uma ou mais fontes de vantagem levam a dois d20 e ao maior resultado; uma ou mais fontes de desvantagem levam a dois d20 e ao menor. Se houver ao menos uma de cada, cancelam-se e só um d20 é rolado.

Quando o chamador fornece `heroicInspiration.dieIndex`, a API representa o gasto de Inspiração Heroica e rerrola imediatamente exatamente um d20 inicial. Em rolagem com vantagem ou desvantagem, o chamador escolhe um dos dois dados; o novo valor substitui o anterior e então a seleção maior/menor é recalculada. A resolução aceita uma única rerrolagem por chamada.

## Referências normativas

Regras conferidas no [SRD 5.2.1 oficial](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf):

- **D20 Tests**, p. 6: d20, modificador de atributo, proficiência relevante, modificadores circunstanciais, sucesso ao igualar/superar o alvo e CDs típicas;
- **Saving Throws**, p. 7: salvaguardas usam atributo e podem receber proficiência;
- **Advantage/Disadvantage**, p. 7: escolha do maior/menor, não acúmulo, cancelamento e rerrolagem de apenas um dos dados;
- **Heroic Inspiration**, p. 7: rerrolar qualquer dado imediatamente após rolar e usar obrigatoriamente o novo resultado;
- **Proficiency**, p. 8–9: aplicação de proficiência relevante a perícias, salvaguardas e ferramentas, complementada pela documentação F03-B.

## Limitações

O motor não consome nem persiste o recurso Heroic Inspiration; a chamada expressa que ele está disponível e foi gasto. Não representa classes, efeitos que concedem vantagem/desvantagem automaticamente, testes contra morte, ataques ou consequências de regras sobre outras áreas. Nomes/validade semântica das circunstâncias e CDs customizadas são responsabilidade do chamador. As categorias representam os níveis típicos gerais; regras específicas podem definir outras CDs.

## Evidência de validação

Suíte completa: 187 testes aprovados em 15 arquivos. Build de produção aprovado sem avisos. `git diff --check` aprovado. A regressão desta retomada confirma que uma escolha inválida de rerrolagem e listas malformadas falham antes de alterar a fonte determinística.
