# Instruções para agentes

- Leia `MEMORY.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md` e `docs/DESIGN.md` antes de alterar a aplicação.
- Trabalhe somente na funcionalidade autorizada pelo usuário. Ao concluir uma funcionalidade, pare e aguarde aprovação antes de iniciar a seguinte.
- Mantenha Angular standalone, TypeScript estrito e serviços de regras independentes da apresentação.
- Não invente URLs de dados públicos. `PUBLIC_DATA_BASE_URL` permanece sem configuração até existir uma origem aprovada.
- Preserve conteúdo existente e evite dependências e abstrações sem necessidade demonstrada.
- Execute testes e build apenas quando solicitados para a tarefa atual e registre resultados observáveis na documentação.
- Não marque critérios como concluídos sem evidências de validação.
- Amandoka é a Criadora e autoridade final do projeto. A identidade dela e a identidade oficial do Amandoka Magicka são permanentemente reservadas; preserve a política de proteção em todas as funcionalidades futuras. Nenhuma alteração nessa política pode ocorrer sem autorização explícita da Criadora.
- Diretriz permanente de UX: a criação, edição, personalização e visualização de perfis devem usar padrões familiares de redes sociais e plataformas de jogos, com identidade medieval sombria original; referências de UX não autorizam funcionalidades sociais.

- Permanent F01-R4 rule: keep implementation grounded in the existing stack (Angular, TypeScript, HTML, CSS, SVG, and static image assets). Do not introduce WebGL, engines, unjustified UI/animation libraries, runtime AI, or hundreds of nodes to imitate complex art.

- Visual redesign work must preserve all existing profile, creator identity, privacy, rules, dice, and persistence behavior. Generated imagery is static project art only; do not add runtime image generation.
- Do not represent missing zodiac or tarot illustrations with Unicode glyphs or generic geometric artwork. Keep selections available and document missing deliverables with target dimensions and use.
- Do not claim visual comparison with an approved reference unless the actual reference asset is available. Keep visual redesign pending until the Creator approves real browser captures.

- F01-R5 MesaQuest-inspired visual pass: use the publicly visible MesaQuest layout only as a usability reference; do not copy its brand, writing, code, or art. The target site was visually inspected in Edge at desktop width on 2026-12-02. Keep the actual approved Amandoka mockups available before claiming comparison with them, and wait for the Creator's review of new application captures before starting another feature.
- The home must present only implemented destinations and must not imply campaigns are playable. Keep profile, creator protection, privacy, persistence, rules, dice, and account settings behavior intact during visual work.

- Nenhum sistema de progressão individual, conquista, recompensa ou contabilização de tempo poderá funcionar sem uma sessão ativa vinculada a uma conta.

## F02-R4 — dados físicos 3D
A exceção autorizada para WebGL é `@3d-dice/dice-box`, exclusivamente na mesa de `/dados`. Carregue a biblioteca sob demanda, use somente faces retornadas pelos dados físicos como entrada da resolução pura e mantenha o motor sem dependência de apresentação. Os arquivos de tema são estáticos e locais; derive o caminho de assets da URL base do documento para suportar GitHub Pages. Preserve resultados/histórico e espere a revisão da Criadora das capturas antes de iniciar outra funcionalidade.

- Diretriz permanente de continuidade: altera��es preexistentes no workspace n�o impedem a execu��o de uma tarefa autorizada. Inspecione o diff, preserve o trabalho existente e integre mudan�as sem sobrescrever conte�do alheio ao escopo.

- Investigue falhas recuper�veis do ambiente e tente recuperar ferramentas j� instaladas.
- Execute verifica��es independentes separadamente, para que uma falha n�o impe�a as demais.
- N�o declare uma tarefa conclu�da sem valida��o observ�vel dos crit�rios solicitados.
- Documente impedimentos t�cnicos com precis�o, incluindo o comando, o resultado e o que n�o p�de ser validado.

- Node portátil desta máquina: C:\Users\Usuario\AppData\Local\AmandokaMagicka\node-v26.14.0-win-x64 (Node 26, alinhado ao major do workflow Pages). No PowerShell, configure o PATH do processo: `$env:Path = 'C:\Users\Usuario\AppData\Local\AmandokaMagicka\node-v26.14.0-win-x64;' + $env:Path`.
- No PowerShell, use `npm.cmd` diretamente (por exemplo, `& 'C:\Users\Usuario\AppData\Local\AmandokaMagicka\node-v26.14.0-win-x64\npm.cmd' test -- --watch=false`) porque a política pode bloquear o shim `npm.ps1`.
