# Conjuração e magias do personagem — F04-G

## Fronteiras dos motores

As regras de magia do personagem ficam em TypeScript puro sob `src/engine/characters`; não dependem do Angular nem executam efeitos de campanha.

- `character.ts` persiste cada escolha como referência ao catálogo, tipo, fonte, lista e atributo de conjuração. Registros sem `spellSelections` continuam válidos para compatibilidade com personagens antigos e não conjuradores.
- `spell-selection.ts` valida referências, listas de classe, círculos aprendidos, quantidade de truques/preparadas, grimório e requisitos das características. O nível de magia aprendido por uma classe permanece distinto dos espaços compartilhados por multiclasse.
- `spell-slots.ts` calcula espaços convencionais e de Magia de Pacto; aplica a progressão multiclasse e o arredondamento SRD de meio conjuradores para cima e conjuradores de um terço para baixo. Espaços de Pacto permanecem separados.
- `special-spells.ts` deriva concessões fixas e escolhas especiais de classe, subclasse, espécie e talento; também traduz usos gratuitos em `RecoverableResource` ou os vincula a um recurso compartilhado.
- `spell-reconciliation.ts` é chamado pelo `CharacterService` antes de salvar, atualizar ou concluir. Recalcula concessões e espaços, remove escolhas sem fonte/requisito válido e conserva gastos anteriores ao recalcular máximos.
- O motor F03-F de descansos recupera os recursos mágicos pela regra declarada. Wild Companion aponta para o mesmo recurso de Wild Shape, evitando um contador independente.

## Regras cobertas

As seleções mantêm a proveniência e o atributo de conjuração. A validação distingue truques, magias preparadas, grimório e características; exige referências existentes e confere os metadados de lista/círculo do catálogo. A conclusão exige escolhas obrigatórias aplicáveis, inclusive Wizard Spell Mastery/Signature Spells, Mystic Arcanum e Magical Discoveries; personagens sem escolhas de conjuração permanecem elegíveis.

As regras especiais incluem Spell Mastery no Wizard 18 (magias de 1º e 2º círculos, no grimório e com tempo de uma ação, sempre preparadas e conjuradas no menor círculo sem espaço), Signature Spells no Wizard 20 (duas magias de 3º círculo do grimório, sempre preparadas e uma conjuração gratuita de cada por descanso curto ou longo), e Mystic Arcanum do Warlock nos níveis 11/13/15/17 para círculos 6/7/8/9.

Também são representados Magical Secrets do Bard, Magical Discoveries do College of Lore, Words of Creation, Druidic e Wild Companion, as escolhas de cantrip de Divine Order/Primal Order, Blessed Warrior/Druidic Warrior, Paladin’s Smite, Faithful Steed, Favored Enemy e Contact Patron. Magias sempre preparadas por subclasses e concessões de espécies/talentos usam fonte própria para que uma concessão removida não apague benefícios independentes.

Magias gratuitas mantêm máximo, usos atuais, recuperação e compatibilidade com espaços quando aplicável. Pact Magic e espaços convencionais têm recursos separados. A reconciliação preserva recursos gastos ao mudar nível ou fontes e ajusta os limites novos sem restaurar usos já consumidos.

## Limites de escopo

Não há interface de seleção, execução/conjuração de magias durante campanhas, resolução de salvaguardas/ataques mágicos em combate, efeitos, concentração, duração ou animações. A documentação dos recursos descreve disponibilidade e limites; não afirma que esses efeitos de campanha estejam executáveis.

## Referências

Regras conferidas no [SRD oficial 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf): [multiclasse e espaços](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=25), [Bard](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=33), [Druid](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=42), [Paladin](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=54), [Ranger](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=59), [Warlock](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=71) e [Wizard](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=79).

Validação da entrega: 432 testes em 40 arquivos, TypeScript app/spec, build Pages e `git diff --check` aprovados.
