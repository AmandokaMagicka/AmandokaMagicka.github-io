# F03-F — Descansos e recuperação

O módulo `src/engine/rules/rests.ts` implementa os descansos com tempo de jogo explícito em minutos. Não lê relógio do dispositivo, não depende do Angular e recebe fonte aleatória substituível. `RestResult` guarda snapshots anterior/posterior, dados de vida gastos, rolagens, recursos recuperados, interrupções e fontes. Cada `restId` é registrado, inclusive tentativas interrompidas, e não pode aplicar benefícios novamente.

## Descanso curto

- Um descanso concluído dura ao menos 60 minutos. Para iniciá-lo, o personagem precisa ter pelo menos 1 PV.
- As atividades aceitas são leitura, conversa, alimentação e vigília. A lista vazia representa repouso sem atividade extenuante.
- Iniciativa, magia que não seja truque ou qualquer dano interrompem o descanso. Uma tentativa interrompida concede zero benefícios; dano informado é aplicado pelo F03-D e a tentativa fica registrada.
- O jogador escolhe, em ordem, os dados de vida por classe. Para cada dado, o motor usa o tamanho oficial da classe, rola via F02 e soma o modificador de Constituição calculado por F03-A. A recuperação mínima por dado é 1 PV, limitada ao máximo efetivo. O retorno registra face, modificador, PV recuperados e desperdiçados, classe, fonte e consumo atualizado no pool F03-D.
- Recursos genéricos podem recuperar uma quantidade definida por descanso curto. Não são implementados recursos concretos de classes ou magia.

## Descanso longo

- Para concluir, exige ao menos 8 horas transcorridas, 6 horas de sono, no máximo 2 horas de atividade leve, e pelo menos 1 PV no início. Cada interrupção requer uma hora adicional ao tempo mínimo.
- Depois de concluir um descanso longo, é necessário esperar 16 horas antes de iniciar outro. Horários são números inteiros de minutos da linha temporal fornecida pelo chamador.
- Iniciativa, magia que não seja truque, dano e uma hora de caminhada/esforço físico interrompem o descanso. Se o intervalo desde o início ou a interrupção anterior foi de ao menos uma hora, o resultado concede os benefícios de descanso curto naquele ponto: escolha de dados de vida e recuperação parcial de recursos compatíveis.
- Se dano reduzir PV a zero, o descanso não pode continuar nem concluir; o resultado registra a interrupção/dano e deixa o identificador consumido, sem benefícios de descanso longo.
- Ao concluir, recupera todos os PV e dados de vida, expira PV temporários, reduz um nível de Exaustão, remove reduções explicitamente registradas de atributos e de PV máximos e recupera recursos configurados para descanso longo. Reduções de atributo precisam apontar para uma modificação negativa existente no motor F03-A.
- A restauração de uma redução de Constituição recalcula o modificador e o PV máximo por nível via F03-D antes da recuperação integral de PV.

## Recursos recuperáveis e rastreabilidade

`RecoverableResource` define quantidade atual/máxima e recuperação separada para descanso curto e longo. Cada regra pode conceder uma quantidade fixa (recuperação parcial) ou `'all'` (até o máximo). O registro inclui a fonte da regra e identifica o recurso recuperado. Assim, a F03-G ou futuros motores de classe/magia podem declarar recursos sem acoplar o descanso a características específicas.

O estado de descanso reúne F03-D (`HitPointTrack`), F03-A (`AbilityScoreSet`) e F03-E (`ConditionState`). Os auxiliares `spendHitDie` e `restoreAllHitDice` centralizam o consumo/restauração por alocação de classe, inclusive multiclasse. A redução de Exaustão usa `reduceExhaustionLevels`, preservando as fontes restantes.

## Referências SRD 5.2.1 (regras 2024)

- **Rules Glossary — Short Rest**, p. 187: duração/atividades, requisito de PV, gasto opcional de dados de vida, modificador de Constituição, mínimo de 1 PV por dado e as três interrupções que anulam os benefícios.
- **Rules Glossary — Long Rest**, p. 185: duração, sono e atividade leve, condição durante o sono, intervalo de 16 horas, recuperação de PV e dados de vida, PV máximos e atributos reduzidos, Exaustão, interrupções, benefícios de descanso curto após ao menos uma hora e acréscimo de uma hora por interrupção.
- **Rules Glossary — Temporary Hit Points**, p. 18: PV temporários duram até serem gastos ou o término de um descanso longo.
- **Playing the Game — Hit Points and Hit Dice / Character Creation — Classes**, pp. 21–25: dados de vida associados às classes, pools por classe e multiclasse. O mapeamento de dados é reutilizado do F03-D.

Fontes oficiais: [SRD 5.2.1 da Wizards of the Coast](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), [D&D Beyond Basic Rules 2024 — glossário](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary) e [hub do SRD](https://www.dndbeyond.com/srd). Não são usadas regras de descanso de 2014.

## Limitações

- Interrupções são eventos fornecidos pelo chamador. A aplicação de dano por F03-D é executada quando a interrupção inclui quantidade de dano; iniciativa e magia são registradas sem simular combate ou conjuração.
- O módulo modela sono como tempo, sem aplicar/remover Incapacitado/Unconscious temporariamente durante o descanso.
- Reduções de PV máximos são contratos separados, pois `HitPointTrack` do F03-D ainda calcula seu máximo base sem modificadores redutores; o estado de descanso restringe curas de dados de vida ao máximo efetivo e remove o registro no descanso longo.
- Reduções de atributo só são restauradas quando fornecidas explicitamente em `abilityReductions`; não se presume que toda penalidade temporária expire após um descanso.
- `RecoverableResource` é genérico e não define quais recursos de classes ou magias recuperam em cada tipo de descanso.
- Alterações de horário, exposição, alimentação, falta de sono e efeitos narrativos não são inferidos; devem ser entregues como requisitos/eventos explícitos quando regras futuras os modelarem.

## Validação

Worktree temporário limpo em `2c3aeb2`, com somente os arquivos de regras F03-F portados: suíte completa — 267 testes em 22 arquivos aprovados; build de produção aprovado. Foram observados avisos CSS em Perfil (7,72 kB), shell (4,37 kB) e Dados (5,53 kB). Nos motores isolados, 190 testes em 7 arquivos e verificação TypeScript estrita passaram. No working tree compartilhado, suíte e build param antes dos testes por erro TypeScript TS1117: chave `requireZodiac` duplicada em `src/app/core/profile/local-profile.service.ts`; este arquivo é alteração compartilhada fora do escopo e foi preservado. `git diff --check` não reportou erros (apenas avisos de conversão LF/CRLF do Git no Windows).
