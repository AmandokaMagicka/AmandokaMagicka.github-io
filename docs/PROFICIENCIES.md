# Perícias e proficiências (F03-B)

## Motor independente

`src/engine/rules/proficiencies.ts` não importa Angular. Ele consulta o domínio, valor efetivo e modificador de atributo de F03-A, sem replicar o cálculo de atributos.

As 18 perícias e associações padrão seguem o SRD: Acrobacia (Destreza), Adestrar Animais (Sabedoria), Arcanismo (Inteligência), Atletismo (Força), Enganação (Carisma), História (Inteligência), Intuição (Sabedoria), Intimidação (Carisma), Investigação (Inteligência), Medicina (Sabedoria), Natureza (Inteligência), Percepção (Sabedoria), Atuação (Carisma), Persuasão (Carisma), Religião (Inteligência), Prestidigitação (Destreza), Furtividade (Destreza) e Sobrevivência (Sabedoria). Uma chamada de cálculo pode fornecer outro atributo quando a regra do teste assim permitir; esta etapa não cria testes completos.

## Bônus de proficiência

- Personagens: níveis 1–4 +2, 5–8 +3, 9–12 +4, 13–16 +5 e 17–20 +6.
- Monstros: CR 0–4 +2; 5–8 +3; 9–12 +4; 13–16 +5; 17–20 +6; 21–24 +7; 25–28 +8; 29–30 +9. CR fracionário aceito: 1/8, 1/4 e 1/2.
- Proficiência em perícia, salvaguarda, arma ou ferramenta é representada por concessão com fonte identificável. Fontes diferentes são preservadas; proficiência idêntica não multiplica o bônus.
- Expertise requer proficiência na perícia e aplica duas vezes o bônus, no máximo uma vez. Uma concessão de meia proficiência aplica metade arredondada para baixo quando não há proficiência completa aplicável.
- O estado externo também é validado: Expertise sem proficiência, Expertise duplicada ou atributo alternativo desconhecido é rejeitado antes do cálculo.
- Proficiência em ferramenta adiciona o bônus a um teste que use aquela ferramenta. Se também houver proficiência na perícia usada no mesmo teste, o resultado registra vantagem; o bônus de proficiência permanece aplicado uma vez (ou duas vezes por Expertise na perícia).
- Treinamento com armadura é modelado separadamente de proficiência e não entra no cálculo genérico de bônus.
- Percepção passiva é `10 + modificador total de Sabedoria (Percepção)`, com +5 se houver vantagem ou −5 se houver desvantagem nos testes correspondentes. A função recebe esse modo explicitamente; não infere circunstâncias.

## Referências normativas

Fonte: [SRD 5.2.1 oficial (PDF)](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), páginas 8–9 (Proficiency, Proficiency Bonus, Skills, Equipment Proficiencies) e 186 (Passive Perception, incluindo ajustes de ±5 por vantagem/desvantagem). A separação terminológica de treinamento com armadura pode ser conferida também nas regras atuais de [Equipment do D&D Beyond](https://www.dndbeyond.com/sources/dnd/br-2024/equipment).

Meia proficiência é representada como concessão genérica de característica: metade arredondada para baixo, sem incluir concessões ou cálculos específicos de classes. Não foram acrescentados bônus não descritos pelo SRD. Catálogos de armas, ferramentas e armaduras, interpretação de nomes e resolução de testes ficam fora do escopo; alvos de arma/ferramenta são identificadores textuais fornecidos pelo chamador.

## Evidência de validação

Na retomada da F03-B, testes de regressão cobrem Expertise órfã/duplicada em dados externos e atributo alternativo inválido. A suíte completa aprovou 186 testes em 15 arquivos; o build de produção terminou sem avisos e `git diff --check` não encontrou erros.
