# Memória de desenvolvimento

## Contexto

Amandoka Magicka é um RPG narrativo e tático single-player de fantasia sombria, planejado com Angular, TypeScript estrito, componentes standalone e sem backend inicial.

## Decisões

- Amandoka é a Criadora e autoridade final do projeto. Sua identidade e a identidade oficial do Amandoka Magicka são permanentemente reservadas. Toda funcionalidade futura deve preservar essa política; mudanças exigem autorização explícita da Criadora.

- Framework criado com Angular e CLI 22.3.0; TypeScript 6.0.3; testes com Vitest 5.1.2.
- Aplicação exclusivamente cliente, com rotas `/`, `/sobre`, `/perfil` e `/dados`.
- Tema global baseado em carvão, pedra, marfim, bronze e carmesim; títulos serifados.
- `LocalStorageService` usa envelope `schemaVersion: 1`, retorna `null` e remove conteúdo malformado ou incompatível.
- F02 usa `src/engine/dice` para regras puras de dados sem dependência de Angular; a aleatoriedade aceita fonte substituível e o histórico local fica limitado a 100 entradas.
- A regra consultada para vantagem/desvantagem é a do SRD 5.2.1: dois d20 e escolha do maior/menor. O motor identifica faces naturais selecionadas 1/20 sem atribuir consequências.
- F03-A mantém regras de atributos em `src/engine/rules/abilities.ts`, independente do Angular, e reutiliza o motor F02 para geração aleatória.
- `PublicDataService` usa `PUBLIC_DATA_BASE_URL`; o valor inicial é `null`, pois ainda não existe repositório de dados aprovado.
- Repositório Git tem remoto `origin` no GitHub; pushes em `main` publicam via GitHub Pages.

## Estado atual

- F01-R3 — em andamento: identidade simbólica, capa IndexedDB, abas, catálogo inicial e temporal de conquistas, tracker de tempo visível com persistência/lease entre abas, estatísticas de perfil, fila de notificações e áudio. Campanha/personagem e progresso narrativo continuam futuros; recorte fino, edição categorizada, guardas de saída e skeletons ainda faltam no escopo original. Validação: 255 testes em 21 arquivos aprovados; build de produção aprovado com avisos CSS no perfil (7,72 kB), shell (4,37 kB) e tela de dados (5,53 kB); `git diff --check` aprovado.

- F01 — Perfil local: concluída; criação, edição e exclusão confirmada; nome e avatar validados; data de criação preservada; dados restaurados pelo LocalStorageService. 5 arquivos de teste, 13 testes aprovados; build de produção sem erros.
- F01-R1 — Expansão do perfil: concluída nesta autorização. Migra o registro legado sem perder nickname/avatar/data; somente o registro legado com `Amandoka` exato recebe `creatorIdentity`; perfil suporta avatar predefinido ou referência de imagem no LocalStorage com bytes em IndexedDB. Inclui 34 avatares novos (12 signos e 22 arcanos), política local de nicknames reservados e mensagens variáveis.
- F01-R2 — Política definitiva de nicknames reservados: normalização Unicode NFKD, remoção de diacríticos/separadores/caracteres invisíveis, mapeamento de homoglifos latinos comuns, substituições leetspeak e comparação de janelas por Damerau–Levenshtein. Os nomes `Amandoka`, `Amandoka Magicka` e `Amandoka Mágicka` e variações próximas permanecem reservados. O perfil legado canônico continua sendo o único caminho de migração que atribui `creatorIdentity`; persistência local não autentica identidade e segurança global requer backend. Validação: `npm.cmd test -- --watch=false` — 15 arquivos e 190 testes aprovados; `npm.cmd run build` — build de produção aprovado.
- Validação F01-R1: `npm.cmd test -- --watch=false` — 15 arquivos e 186 testes aprovados; `npm.cmd run build` — build de produção sem avisos; `git diff --check` — aprovado. Exclusividade global e identidade efetiva aguardam autenticação/validação remota futura.
- F02 — Motor de dados e rolagens: concluída; d4 a d100, expressões com modificador, vantagem/desvantagem de d20, faces/totais, histórico persistente e página `/dados`. 8 arquivos de teste, 41 testes aprovados; build de produção sem erros nem avisos.
- F02-R1 — Reformulação da interface de rolagem: implementação em andamento nesta entrega. A página `/dados` reúne seleção de dado, quantidade, modificador, modalidade contextual, expressão sincronizada, uma ação de rolagem, cálculo detalhado e histórico. Suíte completa e build tentados, ambos bloqueados na compilação Angular por TS2531/TS2304 em `src/app/features/profile/profile-page.ts` (arquivo já alterado fora deste escopo); os testes da página de dados não chegaram a executar. `git diff --check` passou; ver `docs/DICE_ENGINE.md`.
- F03 — Motor de regras D&D 2024: em andamento, dividido nas subetapas F03-A a F03-H conforme aprovação do usuário.
- F03-A — Atributos e modificadores: concluída; domínio geral de score 1–30, cálculo `floor((score - 10) / 2)`, limites específicos por contexto de geração, aumentos de antecedente e progressão, modificações separadas do valor base. Regressões cobertas pela suíte atual.
- F03-B — Perícias, proficiência e especialização: concluída nesta autorização; motor TypeScript puro em `src/engine/rules/proficiencies.ts`, com perícias oficiais, PB de personagens/monstros, concessões rastreadas por fonte, ferramenta/perícia, treinamento de armadura e Percepção passiva.
- Retomada F03-B: F01-R1 já estava em commit separado (`dc25ce6`) e sincronizada com `origin/main`. Auditoria confirmou as quatro correções F03-A solicitadas. F03-B recebeu validação defensiva para rejeitar Expertise sem proficiência, Expertise duplicada em dados externos e atributo alternativo inválido; regressões adicionadas sem tocar perfil ou F03-C. Suíte completa: 186 testes em 15 arquivos; build de produção sem avisos; `git diff --check` aprovado.
- F03-C — Testes de atributo e salvaguardas: concluída nesta autorização; `src/engine/rules/checks.ts` compõe F02/F03-A/F03-B para testes de atributo, perícia, ferramenta e salvaguardas, CD categórica/customizada, circunstâncias, vantagem/desvantagem e rerrolagem de Inspiração Heroica.
- Retomada F03-C: código existente foi auditado e mantido; validação agora rejeita coleções malformadas e índice de rerrolagem indisponível antes de consumir aleatoriedade. Testes completos: 187 aprovados em 15 arquivos; build de produção sem avisos; `git diff --check` aprovado. Regras mantêm motores F02/F03-A/F03-B desacoplados de Angular.
- F03-D — Pontos de vida e classe de armadura: implementada em `src/engine/rules/hit-points-armor.ts`, TypeScript puro. Registra progressão de PV por nível/classe, Constituição, PV temporários, dano/cura, dano massivo, dados de vida multiclasses e cálculo rastreável de CA com armaduras genéricas, escudo treinado, fórmula alternativa e modificadores de efeitos.
- Validação F03-D: suíte completa — 206 testes aprovados em 16 arquivos; build de produção sem avisos; `git diff --check` aprovado. Consumo e recuperação de dados de vida implementados na F03-F. Próxima subetapa: F03-G, aguardar aprovação explícita.
- Validação histórica da F03-C na implementação original: 11 arquivos e 150 testes; revalidação posterior registrada acima: 187 testes em 15 arquivos.

- F00 — Fundação: concluída. 3 arquivos de teste, 8 testes aprovados; build de produção sem erros; servidor local respondeu HTTP 200 em `/` e `/sobre`.

## Ambiente de desenvolvimento nesta máquina

Node.js não estava disponível no PATH. Para validar a F00, foi baixada a distribuição portátil Node.js 26.14.0 em `%LOCALAPPDATA%\AmandokaMagicka\node-v26.14.0-win-x64`; esse caminho é local à máquina e não é requisito do repositório.

## Publicação

- GitHub Pages: https://amandokamartins.github.io/amandoka-magicka/ (público; fonte em `main`).
- Workflow `.github/workflows/pages.yml`; primeiro deploy confirmado com sucesso na execução 46751214670. Cada push em `main` publica a versão compilada.

## Correção de UX — navegação do perfil mobile (2026-12-02)

- As abas do perfil passaram a exibir as cinco opções (Visão geral, Conquistas, Coleção, Histórico de aventuras e Configurações), cada uma com ícone e texto. Em larguras até 680px usam grade de duas colunas, alvos de pelo menos 56px e estado ativo com contraste bronze/amethyst; até 340px usam uma coluna. Desktop preserva a navegação horizontal.
- A navegação principal do shell agora permite quebra de linha em telas estreitas, evitando que os links do topo móvel fiquem fora da área visível. Auditoria adicional encontrou grids de conteúdo já adaptáveis e painel de usuário com largura fixa reposicionado à direita. Testes executados: 160 aprovados, 4 falhas de assertions e 7 suítes impedidas por `URL is not a constructor`; as falhas incluem diferenças de catálogo/texto e imagem na implementação de perfil já alterada antes desta tarefa. `npm run build` falhou porque o CSS atual do perfil soma 10,92 kB e excede o limite de erro de 8 kB; os componentes Dados (5,53 kB) e shell (5,88 kB) também excedem seus avisos de 4 kB. Não havia navegador/Playwright instalado para validação renderizada das larguras; breakpoints foram inspecionados no CSS.

- F03-E — Condições e estados: implementado em `src/engine/rules/conditions.ts`, com 15 identificadores estáveis, localização isolada, fontes/durações/imunidades, condições derivadas, Exhaustion até nível 6, contratos rastreáveis e integração unidirecional com testes d20. Limites de execução e referências detalhados em `docs/CONDITIONS.md`.
- Validação F03-E: suíte completa — 246 testes em 19 arquivos aprovados; build de produção aprovado. Build ainda reporta avisos de orçamento CSS em Perfil (7,37 kB/4 kB) e Dados (5,53 kB/4 kB), de alterações compartilhadas preexistentes; `git diff --check` aprovado (avisos de conversão LF/CRLF apenas).


- F03-F — Descansos e recuperação: motor TypeScript puro em `src/engine/rules/rests.ts`; compõe F02, F03-A, F03-D e F03-E para descanso curto/longo, dados de vida multiclasse, Exaustão, recursos genéricos e eventos de interrupção. Tempo de jogo explícito e prevenção por ID de descanso.
- Validação F03-F: 267 testes em 22 arquivos e build de produção aprovados em worktree temporário limpo baseado em `2c3aeb2`, com somente os arquivos de regras da F03-F portados. Build avisou sobre CSS de Perfil (7,72 kB), shell (4,37 kB) e Dados (5,53 kB). No working tree compartilhado, os comandos Angular estão bloqueados por chave `requireZodiac` duplicada em `local-profile.service.ts`; alterações do perfil foram preservadas. 190 testes de motores e verificação TypeScript estrita dos arquivos F03-F também passaram. `git diff --check` sem erros.

- F01-R4 sample stage: mystical palette and four-step profile flow; photo separated from Mystical Identity; profile persistence requires one valid zodiac sign and preserves old profiles without a sign as incomplete. Four original zodiac samples (Aries, Libra, Scorpio, Pisces) are in public/assets/mystic. Tarot illustrations remain pending; keep all cards selectable and do not expand the art catalog before the Creator approves samples. Validation: `npm.cmd test -- --watch=false` passed 271 tests in 22 files on 2026-12-02. Production build was not requested and was not run.
- F01-R4 access-flow correction (2026-12-02): guest header actions open explicit login/create modes; active profile menu supports profile, edit, achievements, settings and logout. Local resume has no credentials; logout preserves all stored data. The new profile wizard enforces a zodiac sign, activates the profile and returns to its page. `npm.cmd test -- --watch=false`: 271 tests in 22 files passed.
- F01-R4 header/session correction (2026-12-02): `LocalProfileService` persists the active-session flag under a separate versioned LocalStorage key. Reload restores an active session only when that flag and a valid saved profile both exist; logout removes only the session flag, preserving profile data. The shared responsive header therefore switches between guest actions and active-profile controls in desktop and mobile layouts. Validation: `npm.cmd test -- --watch=false` passed 273 tests in 22 files; `npm.cmd run build` passed with existing CSS budget warnings for Dice (5.53 kB) and shell (5.98 kB).

## F03-G - SRD catalogs (2026-12-02)

- Preliminary fixes were committed and pushed separately as `421fb53`: the duplicate `requireZodiac` key was already absent, sign selection remains mandatory, and shell/dice styles were consolidated to remove both CSS budget warnings. The preflight passed 273 tests and a clean production build.
- Added versioned static SRD data catalogs for 15 categories, the manifest, Portuguese UI labels/skill translations, CC BY 4.0 attribution, runtime validation, local loading through PublicDataService, and adapters for existing skill and Hit Die identifiers.
- Catalog snapshot counts: 9 species, 12 classes, 12 subclasses, 4 backgrounds, 17 feats, 18 skills, 19 languages, 38 weapons, 12 armor records, 1 shield, 39 tools, 99 equipment records, 339 spells, 235 monster records, and 13 damage types.
- Validation: 283 tests in 25 files, production build without CSS budget warnings, and `git diff --check` passed. Open5e document metadata identifies the structured source as SRD 5.2; catalog counts/categories were checked against the official 5.2.1 PDF, but all mechanical fields have not had a line-by-line audit.
