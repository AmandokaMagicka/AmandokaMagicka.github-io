# Personagens — F04-A

## Modelo

`src/engine/characters/character.ts` define `CharacterRecord`, um agregado puro em TypeScript. Ele compõe `AbilityScoreSet`, `ProficiencyGrant`, `HitPointTrack`, `ConditionState` e `RecoverableResource` dos motores existentes. Nível total é derivado da soma da progressão por classe; o primeiro item da progressão identifica a classe inicial. Bônus de proficiência, Dados de Vida agrupados, especializações (Expertise) e CA são derivados pelos motores F03. Nenhum desses resultados derivados é armazenado em duplicidade.

Espécie, classe, subclasse, antecedente, talentos, idiomas, itens, equipamentos e magias são referências por ID/categoria aos catálogos F03-G. O registro guarda `catalogSnapshot` com versão do formato e versão da origem SRD. `isCatalogCompatible` permite detectar incompatibilidade; cada leitura também verifica que as referências ainda existem. Uma versão de catálogo diferente não apaga nem reescreve o snapshot do personagem. Referências removidas invalidam a leitura e preservam o payload original para recuperação.

O registro contempla XP, escolhas de perícia, concessões explícitas, inventário/equipamentos, movimento, condições, recursos recuperáveis, narrativa, referência opcional de aparência e datas ISO de criação/atualização. Expertise é derivada de concessões `rank: expertise`. Aparência aceita somente uma referência (por exemplo, uma chave ou caminho), nunca bytes ou URL `data:image`.

## Estados e conclusão

- `draft`: estado inicial; escolhas incompletas são permitidas e não é jogável.
- `complete`: só pode ser alcançado por `CharacterService.complete`, após validação de referências, origem, classe e progressão, atributos, proficiências, talento, idiomas, equipamento, PV, CA e deslocamento.
- `in-adventure`: o modelo aceita o estado com `campaignId`, mas F04-A não oferece vínculo/desvínculo de campanha. Esse fluxo pertence a uma etapa futura.

`isCharacterPlayable` retorna falso para rascunhos e valida novamente qualquer estado jogável. A validação de conclusão confere as duas salvaguardas da classe inicial usando os dados SRD do catálogo, duas perícias proficientes, um talento de origem, Comum e dois idiomas adicionais, além de equipamento inicial. Ela não concede capacidades. Regras de seleção detalhadas de classe/antecedente/talentos continuam pendentes para F04-B; o validador só pode verificar escolhas cujo esquema já está estruturado.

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
