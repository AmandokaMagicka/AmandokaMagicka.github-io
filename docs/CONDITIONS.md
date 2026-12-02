# F03-E — Condições e estados

Motor de regras puro em `src/engine/rules/conditions.ts`. Os identificadores estáveis em inglês pertencem ao domínio; os rótulos pt-BR ficam em `condition-labels.pt.ts`, sem dependência do motor.

## Dados e gerenciamento

- `ConditionState` mantém instâncias por identificador, fonte, responsável e duração. Instâncias da mesma condição mantêm seus próprios prazos; os efeitos ordinários não se acumulam. Exaustão é aditiva e chega ao limite fatal de 6 níveis.
- Durações aceitam fim por turno, instante numérico ou evento nomeado. `expireConditions` recebe o evento explicitamente para manter a execução determinística.
- `removeConditionSource` remove uma única aplicação. Imunidades também são rastreadas por fonte; Petrificado concede imunidade derivada a Envenenado e esta impede nova aplicação.
- Paralisado, Petrificado e Atordoado implicam Incapacitado; Inconsciente implica Incapacitado e Caído. Ao terminar Inconsciente, Caído permanece até o evento `stand-up`.

## Regras por condição e implementação

As descrições abaixo resumem o SRD 5.2.1 (glossário, pp. 179–190). Contratos individuais estão em `CONDITION_EFFECT_CONTRACTS`; `execution: implemented` indica apenas aquele domínio, não todos os efeitos da condição.

| Identificador | Regra representada no catálogo | Efeitos executados nesta etapa |
|---|---|---|
| `blinded` | Não vê; falha em testes que exigem visão; seus ataques têm desvantagem e ataques contra ela vantagem. | Falha automática em teste de habilidade marcado como dependente de visão; ataque pendente. |
| `charmed` | Não ataca nem escolhe o encantador como alvo de efeitos danosos; encantador tem vantagem em testes sociais. | Vantagem em teste de habilidade social indicado e vinculado ao responsável; restrição de alvo pendente. |
| `deafened` | Não ouve; falha em testes que exigem audição. | Falha automática em teste de habilidade marcado como dependente de audição. |
| `exhaustion` | Cada nível reduz testes d20 em 2 e deslocamento em 5 pés; nível 6 causa morte. | Penalidade d20, sinal de resultado fatal e contrato de redução de deslocamento. Remoção em descanso fica para F03-F. |
| `frightened` | Desvantagem em testes e ataques enquanto vê a origem; não se aproxima voluntariamente dela. | Desvantagem de teste quando a origem é informada visível; movimento/ataques pendentes. |
| `grappled` | Deslocamento 0; desvantagem em ataques exceto contra quem a agarrou; arraste tem custo de deslocamento. | Contrato de deslocamento; ataques/arraste pendentes. |
| `incapacitated` | Não realiza ações, ações bônus ou reações; concentração termina; não fala. | Implicação por outras condições; ações, concentração e fala aguardam seus motores. |
| `invisible` | Efeitos que exigem alvo visível não a afetam se a origem não puder vê-la; equipamento fica oculto. | Contratos de alvo/visibilidade; resolução de alvo pendente. |
| `paralyzed` | Incapacitado, deslocamento 0, falha em salvaguardas Força/Destreza, ataques contra têm vantagem e acertos próximos são críticos. | Implicação Incapacitado e falha automática nessas salvaguardas; ataque/crit pendentes. |
| `petrified` | Inanimado, peso x10, sem envelhecimento; Incapacitado, deslocamento 0, falha Força/Destreza, resistência a todo dano e imunidade a veneno/Envenenado. | Incapacitado, salvaguardas, imunidade a Envenenado; contratos de movimento/dano. |
| `poisoned` | Desvantagem em ataques e testes de habilidade. | Desvantagem em testes; ataque pendente. |
| `prone` | Rasteja ou gasta metade do deslocamento para se levantar; alcance afeta vantagens; seus ataques têm desvantagem. | Contrato de movimento; ataques pendentes. |
| `restrained` | Deslocamento 0; ataques contra têm vantagem, próprios têm desvantagem; desvantagem em salvaguardas Destreza. | Desvantagem em salvaguardas Destreza; movimento/ataques pendentes. |
| `stunned` | Incapacitado; falha em salvaguardas Força/Destreza; ataques contra têm vantagem. | Implicação Incapacitado e falha automática nas salvaguardas; ataques pendentes. |
| `unconscious` | Incapacitado e Caído; solta itens, deslocamento 0, falha Força/Destreza, ataques próximos críticos; ao terminar, continua Caído. | Condições derivadas, salvaguardas e persistência de Caído; itens/ataques pendentes. |

## Integração e limites

`checks.ts` consome os modificadores, vantagem/desvantagem e falhas automáticas com proveniência. O cancelamento continua no resolvedor d20 existente; fontes se mantêm para explicação. Faces naturais não recebem resultado automático.

`deriveConditionMovementEffects` e `deriveConditionDamageEffects` fornecem contratos estruturados, mas não executam deslocamento, ataques, dano, resistência ou imunidade a tipo de dano. O motor F03-D atual recebe quantidade de dano sem tipo, por isso não pode aplicar resistência ainda. A condição Inconsciente pode expirar por evento, mas transição de PV e recuperação depende de integração futura. Não foram implementados iniciativa, ações, concentração, fala, visão, ataques, tabuleiro ou descansos.

## Referências oficiais

- Wizards of the Coast, [System Reference Document 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), Rules Glossary: condição/empilhamento (p. 179), efeitos de Blinded e primeiras entradas (p. 180), regras de duração/condições e entradas intermediárias (pp. 180–182), Exhaustion e condições restantes até Unconscious (pp. 181–190). O PDF associa o texto de abertura do glossário a p. 179; as páginas indicadas são as páginas impressas do SRD.
- [D&D Beyond Basic Rules 2024 — Rules Glossary](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary), usado para conferência da terminologia vigente.

## Validação observada

Suíte completa: 246 testes em 19 arquivos aprovados. Build de produção aprovado; persistem avisos de orçamento CSS nos componentes de perfil e dados preexistentes. `git diff --check` aprovado, com avisos de conversão LF/CRLF do Git no ambiente Windows.

F03-F reutiliza `reduceExhaustionLevels` para reduzir um nível sem apagar níveis/fontes restantes; a aplicação reduzida segue a ordem determinística das fontes armazenadas.
