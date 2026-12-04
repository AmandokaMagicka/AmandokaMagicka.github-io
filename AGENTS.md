# Instru√ß√µes para agentes

- Leia `MEMORY.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md` e `docs/DESIGN.md` antes de alterar a aplica√ß√£o.
- Trabalhe somente na funcionalidade autorizada pelo usu√°rio. Ao concluir uma funcionalidade, pare e aguarde aprova√ß√£o antes de iniciar a seguinte.
- Mantenha Angular standalone, TypeScript estrito e servi√ßos de regras independentes da apresenta√ß√£o.
- N√£o invente URLs de dados p√∫blicos. `PUBLIC_DATA_BASE_URL` permanece sem configura√ß√£o at√© existir uma origem aprovada.
- Preserve conte√∫do existente e evite depend√™ncias e abstra√ß√µes sem necessidade demonstrada.
- Execute testes e build apenas quando solicitados para a tarefa atual e registre resultados observ√°veis na documenta√ß√£o.
- N√£o marque crit√©rios como conclu√≠dos sem evid√™ncias de valida√ß√£o.
- Amandoka √© a Criadora e autoridade final do projeto. A identidade dela e a identidade oficial do Amandoka Magicka s√£o permanentemente reservadas; preserve a pol√≠tica de prote√ß√£o em todas as funcionalidades futuras. Nenhuma altera√ß√£o nessa pol√≠tica pode ocorrer sem autoriza√ß√£o expl√≠cita da Criadora.
- Diretriz permanente de UX: a cria√ß√£o, edi√ß√£o, personaliza√ß√£o e visualiza√ß√£o de perfis devem usar padr√µes familiares de redes sociais e plataformas de jogos, com identidade medieval sombria original; refer√™ncias de UX n√£o autorizam funcionalidades sociais.

- Permanent F01-R4 rule: keep implementation grounded in the existing stack (Angular, TypeScript, HTML, CSS, SVG, and static image assets). Do not introduce WebGL, engines, unjustified UI/animation libraries, runtime AI, or hundreds of nodes to imitate complex art.

- Visual redesign work must preserve all existing profile, creator identity, privacy, rules, dice, and persistence behavior. Generated imagery is static project art only; do not add runtime image generation.
- Do not represent missing zodiac or tarot illustrations with Unicode glyphs or generic geometric artwork. Keep selections available and document missing deliverables with target dimensions and use.
- Do not claim visual comparison with an approved reference unless the actual reference asset is available. Keep visual redesign pending until the Creator approves real browser captures.

- F01-R5 MesaQuest-inspired visual pass: use the publicly visible MesaQuest layout only as a usability reference; do not copy its brand, writing, code, or art. The target site was visually inspected in Edge at desktop width on 2026-12-02. Keep the actual approved Amandoka mockups available before claiming comparison with them, and wait for the Creator's review of new application captures before starting another feature.
- The home must present only implemented destinations and must not imply campaigns are playable. Keep profile, creator protection, privacy, persistence, rules, dice, and account settings behavior intact during visual work.

- Nenhum sistema de progress√£o individual, conquista, recompensa ou contabiliza√ß√£o de tempo poder√° funcionar sem uma sess√£o ativa vinculada a uma conta.

## F02-R4 ‚Äî dados f√≠sicos 3D
A exce√ß√£o autorizada para WebGL √© `@3d-dice/dice-box`, exclusivamente na mesa de `/dados`. Carregue a biblioteca sob demanda, use somente faces retornadas pelos dados f√≠sicos como entrada da resolu√ß√£o pura e mantenha o motor sem depend√™ncia de apresenta√ß√£o. Os arquivos de tema s√£o est√°ticos e locais; derive o caminho de assets da URL base do documento para suportar GitHub Pages. Preserve resultados/hist√≥rico e espere a revis√£o da Criadora das capturas antes de iniciar outra funcionalidade.

- Diretriz permanente de continuidade: alteraÁıes preexistentes no workspace n„o impedem a execuÁ„o de uma tarefa autorizada. Inspecione o diff, preserve o trabalho existente e integre mudanÁas sem sobrescrever conte˙do alheio ao escopo.

- Investigue falhas recuper·veis do ambiente e tente recuperar ferramentas j· instaladas.
- Execute verificaÁıes independentes separadamente, para que uma falha n„o impeÁa as demais.
- N„o declare uma tarefa concluÌda sem validaÁ„o observ·vel dos critÈrios solicitados.
- Documente impedimentos tÈcnicos com precis„o, incluindo o comando, o resultado e o que n„o pÙde ser validado.

- Node port√°til desta m√°quina: C:\Users\Usuario\AppData\Local\AmandokaMagicka\node-v26.14.0-win-x64 (Node 26, alinhado ao major do workflow Pages). No PowerShell, configure o PATH do processo: `$env:Path = 'C:\Users\Usuario\AppData\Local\AmandokaMagicka\node-v26.14.0-win-x64;' + $env:Path`.
- No PowerShell, use `npm.cmd` diretamente (por exemplo, `& 'C:\Users\Usuario\AppData\Local\AmandokaMagicka\node-v26.14.0-win-x64\npm.cmd' test -- --watch=false`) porque a pol√≠tica pode bloquear o shim `npm.ps1`.

- Fluxo obrigatÛrio para alteraÁıes visuais: concluir integralmente a implementaÁ„o autorizada; executar testes e validaÁıes solicitados; apresentar capturas reais; aguardar aprovaÁ„o visual da Criadora; realizar os ajustes solicitados; publicar no GitHub Pages somente apÛs aprovaÁ„o expressa; ent„o prosseguir para a prÛxima funcionalidade. A aprovaÁ„o n„o interrompe implementaÁ„o em andamento.
