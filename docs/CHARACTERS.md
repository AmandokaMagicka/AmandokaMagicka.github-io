# Personagens — F04-A

## Modelo

`src/engine/characters/character.ts` define `CharacterRecord`, um agregado puro em TypeScript. Ele compõe `AbilityScoreSet`, `ProficiencyGrant`, `HitPointTrack`, `ConditionState` e `RecoverableResource` dos motores existentes. Nível total é derivado da soma da progressão por classe; o primeiro item da progressão identifica a classe inicial. Bônus de proficiência, Dados de Vida agrupados, especializações (Expertise) e CA são derivados pelos motores F03. Nenhum desses resultados derivados é armazenado em duplicidade.

Espécie, classe, subclasse, antecedente, talentos, idiomas, itens, equipamentos e magias são referências por ID/categoria aos catálogos F03-G. O registro guarda `catalogSnapshot` com versão do formato e versão da origem SRD. `isCatalogCompatible` permite detectar incompatibilidade; cada leitura também verifica que as referências ainda existem. Uma versão de catálogo diferente não apaga nem reescreve o snapshot do personagem. Referências removidas invalidam a leitura e preservam o payload original para recuperação.

O registro contempla XP, escolhas de perícia, concessões explícitas, inventário/equipamentos, movimento, condições, recursos recuperáveis, narrativa, referência opcional de aparência e datas ISO de criação/atualização. Expertise é derivada de concessões `rank: expertise`. Aparência aceita somente uma referência (por exemplo, uma chave ou caminho), nunca bytes ou URL `data:image`.

## Estados e conclusão

- `draft`: estado inicial; escolhas incompletas são permitidas e não é jogável.
- `complete`: só pode ser alcançado por `CharacterService.complete`, após validação de referências, origem, classe e progressão, atributos, proficiências, talento, idiomas, equipamento, PV, CA e deslocamento.
- `in-adventure`: o modelo aceita o estado com `campaignId`, mas F04-A não oferece vínculo/desvínculo de campanha. Esse fluxo pertence a uma etapa futura.

`isCharacterPlayable` retorna falso para rascunhos e valida novamente qualquer estado jogável. A validação de conclusão confere as duas salvaguardas da classe inicial usando os dados SRD do catálogo, duas perícias proficientes, um talento de origem, Comum e dois idiomas adicionais, além de equipamento inicial. Ela não concede capacidades. A escolha de classe/espécie usa F04-B; antecedentes, talentos e idiomas usam F04-C. Benefícios de espécie/classe e efeitos de talentos não são aplicados automaticamente.

## Persistência e migração

`CharacterService` exige sessão ativa em `LocalAccountService` para todas as operações. Cada conta guarda vários personagens em chave própria de `LocalStorageService`, isolada pelo nickname normalizado e pela data de criação imutável da conta. A data impede que uma nova conta que reutilize o mesmo nickname recupere dados da conta apagada. O payload usa o envelope versionado existente, mais `formatVersion` próprio do conjunto. O formato v1 conserva IDs já utilizados em `reservedIds`, inclusive após exclusão, para não os reutilizar. Criar, salvar, obter por ID, listar, atualizar, concluir e excluir são operações explícitas. `id` e `createdAt` não são editáveis; transições de estado têm guardas próprias.

O migrador aceita o formato legado v0 e a coleção não versionada `records`. Ele acrescenta os campos ausentes como valores vazios de rascunho e preserva propriedades antigas desconhecidas. O novo payload só substitui o anterior depois que migração e validação terminam. Versões futuras desconhecidas e registros malformados geram erro sem sobrescrever o conteúdo salvo. Dados sem snapshot são marcados `legacy-unknown` e aparecem incompatíveis até revisão. Excluir uma conta ainda não limpa seus registros de personagem órfãos; eles continuam inacessíveis sob a chave que inclui a data de criação da conta.

## SRD e limites desta etapa

A forma cobre origem, classe, XP/nível, seis atributos, proficiências, PV, Dados de Vida, CA, movimento, idiomas, talento e equipamento descritos em Character Creation, Level Advancement, Ability Scores, Proficiency, Armor Class e Equipment do [SRD 5.2.1 oficial](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf). F04-A não implementa escolhas automáticas nem executa características, magias ou efeitos de itens. A progressão de XP/nível continua manual: o motor existente não contém uma política de progressão de personagem completa.

F04-A não cria interface, galeria, miniaturas ou integração com perfil/campanha. Não altera imagens nem persiste conteúdo visual binário.

## F04-B — escolha de classe e espécie

O módulo puro `src/engine/characters/class-species.ts` fornece opções diretamente do índice dos catálogos F03-G. Só oferece classes reconhecidas pelo adaptador de classe/dados de vida F03-D; espécie e subclasse permanecem IDs do catálogo, sem cópia de dados nem aplicação automática de características. A subclasse é filtrada pelo vínculo estável `subclass_of.key` e exigida a partir do 3º nível. O total de níveis não pode exceder 20.

A validação de multiclasse usa os pré-requisitos do SRD 5.2.1, p. 25: valor 13 nos atributos exigidos por cada classe, incluindo a alternativa do Guerreiro e os pares de Monge, Paladino e Patrulheiro. Consulta o valor efetivo pelo motor F03-A. Como depende de atributos distribuídos, a elegibilidade de multiclasse só fica validável quando F04-D fornecer esses valores. Rascunhos podem manter escolhas incompletas.

Esta etapa limita-se a modelos, opções e validação: não inclui interface, concessões automáticas ou progressão de características.

## F04-C — antecedentes, talentos e idiomas

`src/engine/characters/origins.ts` projeta benefícios dos catálogos F03-G em contratos puros. Antecedentes usam metadados `mechanics.creation` no próprio JSON: os quatro fundos SRD têm atributos elegíveis, perícias F03-B, referência do talento de origem, ferramenta(s) disponíveis e pacotes A/B com quantidades, ouro e IDs de equipamento. A seleção de antecedente substitui somente concessões com fonte `background:<id>`; conserva fontes de classe/espécie e remove a fonte antiga do talento. O Soldier oferece quatro Gaming Sets pelo ID de ferramenta.

Os aumentos possíveis reutilizam `BackgroundAbilityIncrease` do F03-A e são enumerados (seis distribuições + uma opção de +1/+1/+1). Quando scores já existem, `getLegalBackgroundAbilityIncreaseOptions` verifica o limite efetivo de 20; não aplica os aumentos. F04-D continua responsável pela distribuição final.

Talentos são carregados e categorizados como Origin, General, Fighting Style ou Epic Boon. Pré-requisitos de nível, Strength/Dexterity e features de Fighting Style/Spellcasting são verificados com estado explícito, derivando features existentes do catálogo de classes quando integrados ao personagem. Repetibilidade é lida do texto-fonte do talento; Magic Initiate exige uma lista distinta em cada seleção. Benefícios sem motor consumidor são retornados como descrições estruturadas `pending`; em particular, atributos, escolhas de proficiência e magias não são aplicados automaticamente. A validação falha de forma fechada se surgir um pré-requisito de formato ainda desconhecido.

Os 19 idiomas têm metadado `languageCategory` (10 Standard, 9 Rare). Idiomas iniciais são Comum e dois idiomas Standard distintos; idiomas concedidos por qualquer fonte podem ser unidos pela referência estável, preservando todas as fontes sem duplicar o idioma. O campo `sources` em referências existentes de talento/idioma acrescenta proveniência sem copiar registros de catálogo. Campos são opcionais para leituras legadas; a versão do snapshot do personagem continua sendo a referência de compatibilidade do conjunto de catálogos.

Auditoria normativa: SRD 5.2.1, Character Backgrounds p. 83 e Character Creation pp. 19–20; Feats pp. 87–88. As descrições dos quatro antecedentes, perícias, ferramentas, talentos, atributos e equipamentos foram conferidas com o texto oficial. Os efeitos de talentos e concessões por espécie/classe continuam fora do motor; F04-C não introduz tela nem inicia F04-D/E/F/G.

## F04-D — distribuição de atributos

`src/engine/characters/ability-distribution.ts` registra no agregado `CharacterRecord` o método `standard-array`, `point-buy` ou `random-generation`. A seleção é permitida apenas em rascunhos; a troca de método invalida os valores, aumentos de antecedente e PV dependentes. Array padrão, compra por pontos, rolagens 4d6 descartando o menor e aumentos usam F03-A/F02; métodos não repetem tabelas nem fórmulas. O custo de point-buy e saldo são derivados dos custos F03-A. Uma nova rolagem aleatória exige uma operação explícita e bloqueia uma segunda rolagem do mesmo pool; os seis totais ficam persistidos em `abilityDistribution.generatedScores` e são validados sem consumir aleatoriedade na recuperação.

Os scores base e modificações com fonte ficam em `AbilityScoreSet`; o score efetivo é calculado pelo F03-A e não é duplicado no registro. `backgroundAbilityIncrease` guarda a escolha da F04-C; modificações são aplicadas por `applyBackgroundAbilityIncreases`, respeitam os três atributos do antecedente, ficam sob o limite 20 e são substituídas sem resíduos ao trocar de antecedente ou método. O formato de armazenamento v1 recebe propriedades opcionais aditivas, sem regravar registros antigos; novos personagens concluídos precisam de distribuição válida e dos aumentos quando o registro F03-G oferece os metadados de criação.

`deriveCharacterAbilityValues` projeta modificadores, 18 perícias, salvaguardas, bônus de proficiência, Percepção passiva, PV de nível 1 e CA desarmada pela composição dos motores F03-A/B/D. O salvamento/revalidação do agregado aciona as validações existentes de multiclasse (F04-B) e pré-requisitos de talentos (F04-C). Nenhum valor efetivo é mantido como segunda fonte de verdade.

Auditoria normativa: [SRD 5.2.1, Generate Your Scores e Adjust Ability Scores, p. 20 (PDF p. 21)](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf#page=21): array 15/14/13/12/10/8; point-buy de 27 pontos, scores 8–15 e custos da tabela; seis conjuntos de 4d6 mantendo os três maiores; aumentos de antecedente +2/+1 ou +1 em três atributos distintos, sem elevar score acima de 20.

Validação parcial nesta worktree: 106 testes de motores F02/F03/F04-A/B/C/D em cinco arquivos aprovados. Suíte Angular completa, TypeScript da aplicação/testes e build Pages não compilam na base `d9189b7`, por erros fora desta etapa: import `normalizeNickname` ausente em `local-profile.service.ts` e argumentos `allowReservedCreator`/`allowReservedNickname` incompatíveis em `profile-page.ts`. Nenhum arquivo de perfil/Home foi alterado pela F04-D; `git diff --check` e deploy ainda dependem de validação final.
Atualizacao da validacao: vitest run --globals src/engine aprovou 241 testes em 14 arquivos.

### Atualização da integração e validação (2026-12-04)

A branch também integrou `a1776d6` de `main`, que restaurou a compilação dos arquivos de perfil. Na versão integrada, TypeScript da aplicação e dos testes passou; `npm test -- --watch=false` executou 365 testes, com 360 aprovados e 5 falhas nos testes preexistentes de perfil/Home (F01), fora da F04-D. `npm run build:pages` passou, com avisos do bundle inicial (562,03 kB / 500 kB), CSS Home (7,83 kB / 4 kB) e Legado (7,87 kB / 4 kB). A comparação executada em 2026-12-04 confirmou as mesmas cinco falhas em `main` e `feature/f04-d`: duas em `local-profile.service.spec.ts`, uma em `local-account.service.spec.ts`, uma em `profile-page.spec.ts` e uma em `app.spec.ts`. São pendências independentes de Perfil/Home e não regressões da F04-D. F04-D validada: 241 testes de motores em 14 arquivos; TypeScript app/spec; build Pages; `git diff --check`. Build emite avisos conhecidos: bundle inicial 562,03 kB/500 kB, CSS Home 7,83 kB/4 kB, CSS Legado 7,87 kB/4 kB.
## F04-E — perícias e proficiências (2026-12-04)

`src/engine/characters/proficiencies.ts` deriva escolhas e concessões rastreadas por origem no agregado. `reconcileCharacterProficiencies` recompõe concessões de classe, espécie, antecedente, talento e subclasse no save/update/complete; remove fontes antigas, preserva origens independentes e mantém o F03-B como autoridade para bônus sem empilhamento. Inclui listas/contagens de perícias, salvaguardas iniciais, armas e treinamento de armaduras, concessões restritas de multiclasse, Human Skillful, Skilled, Expertise de Bard/Rogue/Ranger, Primal Knowledge de Barbarian, salvaguardas do Monk no nível 14 e Bonus Proficiencies do College of Lore. A escolha de ferramenta do antecedente Soldier fica vinculada aos IDs do catálogo. Escolhas obrigatórias são exigidas ao concluir personagens novos; registros anteriores sem `proficiencyChoices` mantêm as concessões F03-B já persistidas.

Auditoria: registros e regras comparados ao [SRD 5.2.1 oficial](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), Character Creation pp. 19–25, classes pp. 27–78, proficiências p. 9 e treinamento de armaduras p. 97. Os catálogos contêm descrições, mas não metadados estruturados completos de perícias de classe; a matriz mecânica validada fica no motor TypeScript e usa referências de catálogo para itens nomeados. Benefícios não modelados ficam explicitamente fora do cálculo, sem inferência textual em runtime.
Integração e publicação F04-E (2026-12-04): 369/369 testes da suíte, 245 testes de motores, TypeScript app/spec, build Pages e git diff --check aprovados. Commit integrado em main: e78aff8. GitHub Actions Pages run 47350162759 concluiu SUCCESS; site publicado respondeu HTTP 200 e Last-Modified 2026-12-04 14:05:49 UTC. Avisos de orçamento existentes: bundle inicial 576,44 kB/500 kB, CSS Home 7,83 kB/4 kB e CSS Legado 7,73 kB/4 kB. F04-F não iniciada.

## F04-F — equipamentos iniciais

O motor `starting-equipment.ts` lê os pacotes de classe estruturados nos catálogos e os pacotes de antecedente de F04-C. Registra as referências, quantidades, moedas, origem dos grants e escolhas obrigatórias; resolve escolhas com os catálogos SRD já existentes. Apenas a classe inicial concede pacote. Trocar classe/antecedente durante o rascunho remove os grants obsoletos e preserva inventário independente; concluir impede novo recebimento. O modelo permite inventário não equipado e equipado, peso/carga e derivados de armadura, escudo, arma e ferramenta; não inclui interface, combate, ataques, compras ou inventário completo. Regras, tabelas auditadas, fórmulas e fontes estão em [EQUIPMENT.md](EQUIPMENT.md).

Compatibilidade: personagem salvo antes de F04-F sem `startingEquipment` continua legível como registro legado. Personagens novos carregam marcador explícito; não podem ser concluídos sem pacotes e escolhas obrigatórias. F04-F não altera Perfil, Home ou Mesa Arcana.

Validação integrada em `main` (2026-12-04): 258 testes de motores F02–F04 em 17 arquivos; suíte completa 382/382 em 36 arquivos; TypeScript app/spec, `npm run build:pages` e `git diff --check` aprovados. Build Pages: bundle inicial 579,09 kB/500 kB, CSS Home 7,81 kB/4 kB e Legado 7,91 kB/4 kB (avisos; todos abaixo do teto hard de 8 kB). A primeira tentativa na base `c85176e` mostrou Home CSS 8,66 kB e falhou; a main atualizou depois para `f048af6`, que corrigiu o limite sem alterações F04-F. Commit de implementação `f436c5a`; merge `ae0073f`; documentação de integração `34f9c20`; documentação de publicação `5561263`. Push de `main` concluído. GitHub Pages run [47359182118](https://github.com/AmandokaMagicka/AmandokaMagicka.github.io/actions/runs/47359182118) concluiu SUCCESS para `34f9c20`, e a atualização documental também foi publicada com SUCCESS no run [47359503521](https://github.com/AmandokaMagicka/AmandokaMagicka.github.io/actions/runs/47359503521). O site respondeu HTTP 200 em 2026-12-04 14:58:37 UTC; os bundles JS `main-AMLY4QIQ.js` e CSS `styles-V4G54RMI.css` responderam HTTP 200.

## F04-G — magias iniciais

O agregado persiste truques, magias preparadas, grimório e características por referências aos catálogos, com fonte e atributo de conjuração. `spell-selection.ts` valida listas, círculo aprendido por classe, limites e escolhas especiais. `spell-slots.ts` calcula espaços convencionais e de Magia de Pacto separadamente, inclusive multiclasse; `special-spells.ts` deriva concessões de classe/característica, subclasse, espécie e talento; `spell-reconciliation.ts` integra os motores ao `CharacterService`. Usos gratuitos usam `RecoverableResource` do F03-F; Wild Companion compartilha o recurso de Wild Shape. Salvamentos preservam gastos e removem concessões/escolhas que perderam sua origem ou requisitos, sem quebrar personagens antigos ou não conjuradores.

Estão cobertos Wizard Spell Mastery/Signature Spells, Warlock Mystic Arcanum e Contact Patron, Bard Magical Secrets/Words of Creation e Magical Discoveries do College of Lore, concessões Druid/Cleric/Paladin/Ranger, além de subclasses, espécies e talentos já suportados pelo motor. A auditoria normativa usa o [SRD 5.2.1 oficial](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf); motores, fronteiras e limites estão em [Conjuração e magias do personagem](SPELLCASTING.md).

A F04-G não inclui interface de seleção, execução de magias durante campanhas, combate mágico, efeitos, concentração ou animações. Validação desta entrega: 432 testes em 40 arquivos, TypeScript da aplicação e testes, build Pages e `git diff --check` aprovados.

## F04-H — nome, identidade e história do personagem

`CharacterRecord.name` é o nome obrigatório do personagem e permanece separado do nickname/identidade da conta. O bloco opcional `identity` guarda apelido, idade, gênero, altura em centímetros, peso em quilogramas, descrição da aparência e alinhamento (`lawful-good` a `chaotic-evil`, além de `unaligned`). Apelido e gênero são opcionais. `appearanceRef` continua sendo somente uma referência visual existente; não contém imagem nem substitui a descrição textual.

`narrative` guarda história pessoal, personalidade, ideais, vínculos, defeitos, objetivos e motivações; `notes` continua disponível para observações. Esses campos são dados narrativos e não produzem efeitos mecânicos. Durante o rascunho podem ser editados pelo `CharacterService.update`. Os valores fornecidos são validados: idade inteira de 1 a 1000; altura e peso positivos até 1000 nas unidades indicadas; texto do apelido/gênero limitado a 100 caracteres e aparência a 5000; alinhamento restrito aos valores do modelo. Para concluir um personagem novo, idade, altura, peso, aparência e alinhamento, além de história, personalidade, ideais, vínculos, defeitos, objetivos e motivações, devem estar preenchidos. A remoção do bloco de identidade de um rascunho novo é recusada pelo serviço.

Compatibilidade: `identity` e os novos campos narrativos são aditivos. Registros anteriores sem `identity` continuam válidos, inclusive quando já concluídos; `objectives` e `motivations` ausentes em narrativas antigas não invalidam a leitura. Personagens novos recebem `identity: {}` e precisam preencher os requisitos antes da conclusão. Nomes reservados para a conta da Criadora não são tratados como nickname de conta quando usados como nome/apelido de personagem. A persistência continua protegida pela sessão e pela chave isolada de cada conta.

Validação da F04-H: 434 testes em 40 arquivos, TypeScript da aplicação e testes, build Pages e `git diff --check` aprovados. Não há interface, miniaturas, geração automática de história ou alteração do perfil da conta.
