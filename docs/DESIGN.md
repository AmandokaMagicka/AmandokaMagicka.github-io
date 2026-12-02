# Identidade visual

- Direção: fantasia medieval sombria com atmosfera cinematográfica de RPG de mesa, sem reproduzir elementos proprietários de outras obras.
- Paleta: carvão `#151515`, pedra `#292724`, marfim `#D8CEB7`, bronze `#B49A60`, carmesim `#823D42`.
- Títulos usam uma pilha serifada; textos usam uma pilha sem serifa legível.
- A interface usa superfícies escuras, linhas discretas, detalhes em bronze e foco visível para teclado.
- A fundação já inclui shell responsivo, navegação lateral em desktop e navegação compacta em telas estreitas.
- Elementos e ornamentos são feitos em HTML/CSS. Nenhuma ação depende de texto embutido em imagem.
- As fontes atuais podem carregar do Google Fonts; há fontes locais de fallback.

- A página de perfil usa as superfícies, tipografia e acentos da paleta existente; os 39 avatares predefinidos são glifos com molduras ornamentais por categoria. Fotos personalizadas têm pré-visualização circular e ficam no IndexedDB.
- O selo exclusivo Criadora usa contorno dourado, brilho discreto e símbolo de coroa, próximo ao nickname. Tentativas de nickname reservado mostram uma explicação objetiva junto a uma mensagem sarcástica variável, mantendo o estilo de fantasia sombria.
- A página de dados mantém a paleta escura, superfícies de pedra e destaques em bronze; as faces animam com CSS e respeitam a preferência de movimento reduzido.
- F02-R2 mantém as sete opções de dado e destaca seleção com ametista e ouro envelhecido. Normal, Vantagem e Desvantagem ficam visíveis para qualquer dado. Quantidade e modificador usam steppers horizontais simétricos [−] [valor] [+], com edição direta, alvos de 48px e sem setas nativas redundantes; em mobile os dados refluem para quatro colunas e os controles ocupam a largura disponível.

- Diretriz permanente de UX F01-R3: "A criação, edição, personalização e visualização de perfis do Amandoka Magicka devem utilizar padrões de interação familiares das redes sociais e plataformas de jogos, preservando uma identidade visual medieval sombria e original." A página de perfil inclui navegação por abas, capa temática enviável e modal simbólico; recorte fino e skeletons seguem pendentes.

- F01-R4: sem perfil ativo, **Entrar** e **Criar perfil** ficam à direita do cabeçalho; criação não aparece na navegação nem inicia automaticamente. Com perfil ativo, o cabeçalho mostra foto/avatar, nickname, notificações e menu suspenso. O editor preserva as etapas existentes, exige o signo do zodíaco e permite cancelar/retornar. A sessão ativa usa controles locais, sem credenciais ou aparência de autenticação remota.

- Navegação do perfil em telas de até 800px usa grade de duas colunas com ícone, rótulo textual e alvo mínimo de 56px; em larguras até 340px passa a uma coluna. Todas as cinco seções, incluindo Configurações, ficam visíveis e a ativa usa contorno bronze, fundo místico e marca inferior. No desktop as abas mantêm o fluxo horizontal convencional. A navegação principal do shell permite quebra de linha em mobile para que seus links não sejam cortados. Na correção de 2026-12-02, não foi possível completar a validação por navegador: não há navegador ou Playwright instalado no ambiente; a estrutura e os breakpoints foram inspecionados no código para as larguras de 320, 360, 390, 430, 768 e desktop.

- O painel de estatísticas mostra apenas tempo visível desde a instalação do monitor e dados recebidos por eventos; barras de progresso de campanha aguardam marcos narrativos confiáveis. A notificação global respeita movimento reduzido.


## F01-R4 ? mystical identity and sample art

The palette is centralized in CSS Custom Properties: obsidian #121116, night stone #1C1B23, astral blue #1E2A44, arcane wine #5A2233, hidden green #29443A, aged gold #B08D57, old ivory #DDD3BE, lunar silver #9FA8BA, and ritual amethyst #6E4A8E. Portraits use a neutral image or a user-uploaded file; zodiac and tarot remain separate identity symbols.

Original static PNG engravings illustrate Aries, Libra, Scorpio, and Pisces; the other eight zodiac signs remain selectable and await art approval. All 22 Major Arcana now have original static sample illustrations in the selector, with names and Rider–Waite–Smith numerals kept in interface text rather than embedded in the images. The tarot reference tradition was initially published in 1909; see the [Victoria and Albert Museum history](https://www.vam.ac.uk/articles/tarot-cards).

## F01-R5 visual direction and asset inventory (2026-12-02)

The application now uses the requested obsidian, astral-black, night-stone, deep-amethyst, aged-gold, luminous-gold, old-ivory, and lunar-silver palette. The shell uses an original crescent/constellation SVG mark. The home hero uses a static, original generated landscape with HTML text and actions layered above it. The existing profile and dice views receive the shared color and surface treatment. Layouts retain keyboard focus, reduced-motion behavior, and responsive navigation. Do not add art or motion using WebGL, engines, runtime AI, or large DOM constructions.

Asset provenance: `public/assets/brand/moon-sigil.svg` was authored as original project SVG. `public/assets/scenes/astral-citadel-hero.png` was generated specifically for this project on 2026-12-02 using the built-in image generator; no external reference artwork was supplied or used. Both are static assets. The written redesign brief was supplied, but the approved visual mockup itself was not attached, so no pixel-level comparison is claimed.

Pending art deliverables (all original, with individual scenes and a consistent visual system):

- Zodiac medallions: Taurus, Gemini, Cancer, Leo, Virgo, Sagittarius, Capricorn, and Aquarius. Each 1024×1024 square asset, with a recognizable traditional sign subject, correct astrological symbol, ornate circular frame, celestial background, and restrained gold details. Four existing samples (Aries, Libra, Scorpio, Pisces) remain.
- Major Arcana: all 22 cards are now illustrated by approved original static portrait PNGs in `public/assets/mystic/arcana-*-sample.png`; their individual dimensions vary around a 5:7 portrait ratio. The Fool (0), Magician (I), High Priestess (II), Empress (III), Emperor (IV), Hierophant (V), Lovers (VI), Chariot (VII), Strength (VIII), Hermit (IX), Wheel of Fortune (X), Justice (XI), Hanged Man (XII), Death (XIII), Temperance (XIV), Devil (XV), Tower (XVI), Star (XVII), Moon (XVIII), Sun (XIX), Judgement (XX), World (XXI). Render numbering and titles as HTML for clarity and accessibility.
- Approved mockup: attach the actual image for visual comparison before making claims about fidelity.

The current profile exposes all symbol choices and identifies pending zodiac art as pending. No generic CSS geometry is claimed as finished zodiac art. Tarot art approval and implementation are complete for this catalog stage. Browser captures are in `artifacts/`; visual comparison against the unattached mockup remains outstanding.

## MesaQuest visual reference pass (2026-12-02)

The public MesaQuest Projects page and its public How It Works, Tables, Systems, and Learn pages were inspected. A real Edge desktop capture of `/projetos` is in `artifacts/mesaquest-projetos-reference.png`. The reference contributes a compact horizontal header, clear page introduction, image-led catalog cards with supporting details, and responsive content organization. The Amandoka adaptation uses its own moon-sigil, obsidian/amethyst/gold palette, original static citadel and mystic art, and only routes that currently exist.

The Amandoka shell now uses a horizontal, responsive header; account actions remain contextual. The home is player-facing and presents the local profile, the existing dice tool, and profile achievements. The footnote explicitly keeps unavailable campaigns out of the playable catalog. Edge application captures: `artifacts/visual-home-desktop-mesaquest.png` and `artifacts/visual-home-mobile-mesaquest.png`.

The written prompt refers to previously approved mockups, but no mockup image was present in the workspace or supplied conversation attachments. No visual comparison against those mockups is claimed. The desktop capture was reviewed at 1440px. A narrow Edge capture was also reviewed at an approximately 390 CSS-pixel layout width (500px window at 1.28 device scale factor): `artifacts/visual-home-mobile-mesaquest-390css.png`. The earlier 390px raster capture clips because Edge's headless window uses a wider layout viewport; it is not used for review. Creator approval of the available captures is still pending.

Account-flow limitation observed during code review: the current `/perfil?mode=create` route shows the existing multi-step profile creation flow in-page, and the login route shows the local resume flow. It is not the requested simple signup modal, and it is local profile reactivation rather than credential-based login. This visual pass retained those existing behaviors and does not represent remote authentication. Resolve that account-flow requirement only in an explicitly scoped account-flow stage.

The production build after the responsive CSS refinement completed successfully. Angular reports a home component stylesheet budget warning at the 8.00 kB error threshold (8.00 kB total against the 4.00 kB warning budget). `git diff --check` passed with line-ending notices. No tests were run for this visual task.

## F02-R3 arcane dice table (2026-12-02)

The dice view now pairs a compact configuration panel with an amethyst-black virtual table. Subtle CSS astrological rings and original inline SVG silhouettes distinguish d4, d6, d8, d10, d12, d20, and d100 with gold edges and violet fills. Result cards sit inside the table composition and show selected/discarded sets, modifier, and final total. Contextual outcome states include text labels and restrained emerald, crimson, or gold treatment. Animation is CSS-only and respects reduced motion; sound is an opt-in synthesized Web Audio cue. Instant roll, volume, and fullscreen controls are available. The result is produced by the existing pure engine before animation.

Context controls offer free roll, ability check, saving throw, and attack. Rule contexts force a normal d20 and require an explicit DC/AC. The free roller preserves the house option of comparing full sets for advantage/disadvantage. History entries can be selected to review prior results. UX reference inspected: https://clubmartech.com.br/ferramenta/jogar-dados-online/ . The adaptation uses proximity of controls/results/history and prior-roll review; no external brand, copy, code, or artwork was reused. Actual Edge captures of the initial table state are saved as `artifacts/dice-table-desktop.png` and `artifacts/dice-table-mobile-390css.png`; both were reviewed. Full interaction-level visual review and Creator approval remain pending.

## F01-R6 — separação entre conta e perfil (2026-12-02)

O shell apresenta Entrar e Criar conta para visitantes. Cada ação abre um modal compacto sobre a página, com abas de acesso, nickname e campos de senha; os campos incluem mostrar senha, confirmação no cadastro, foco acessível, Escape, retorno de foco e navegação por teclado. A paleta de obsidiana, ametista e ouro envelhecido, bordas finas e ornamentação discreta preservam a identidade da aplicação. Em telas estreitas o modal ocupa a largura disponível e continua centralizado.

Depois do cadastro, a personalização mostra foto/capa opcionais, signo obrigatório, arcano opcional e prévia. Não repete credenciais nem inclui áudio. Configurações reúnem áudio, teste, volume, redução de animações, alteração de senha e exclusão. As imagens continuam no IndexedDB; o rascunho local é retomável. A conta finalizada não volta ao wizard ao entrar novamente.

Capturas reais de Edge estão em artifacts/account-register.png, account-login.png, account-personalization-photo.png, account-personalization-zodiac.png, account-profile-preview.png, account-profile-final.png e account-register-mobile.png. O anexo desta etapa continha o pedido escrito, mas não a imagem aprovada do pop-up MesaQuest. As capturas não são comparação com esse mockup; a aprovação visual permanece com a Criadora.

## F01-R7 — apresentação Seu Legado (2026-12-02)

A rota pública `/legado` apresenta a proposta em seções ilustradas, com o banner estático existente da cidadela, amostras zodiacais/tarô e arte conceitual existente. A página diferencia recursos disponíveis, recursos em desenvolvimento e exemplos demonstrativos; não inventa estatísticas e declara que tempo/conquistas exigem sessão ativa. O CTA final mostra “Começar minha jornada” e abre o modal de cadastro para visitantes; contas conectadas recebem “Meu legado”, que leva ao perfil. A navegação Seu Legado e o cartão da home apontam para a apresentação.

Capturas reais Edge da apresentação em estado visitante: `artifacts/legado-guest-desktop.png` e `artifacts/legado-guest-mobile.png` (janela 500px com escala 1,28 no Edge headless para a composição estreita usada neste ambiente). O estado conectado foi inspecionado no template/serviço, mas não foi capturado: o ambiente bloqueou o lançamento do Edge com depuração remota. A captura desktop foi revisada e levou a um ajuste no tamanho do título; a captura mobile foi revisada. O mockup aprovado da Criadora não está disponível, então não há comparação visual alegada. A aprovação visual da Criadora permanece pendente.

Validação da etapa: suíte Angular compilou e executou 331 testes — 330 aprovados e uma falha fora desta funcionalidade em `character.service.spec.ts` (F04-A, atualização de personagem completo aceita `abilities: undefined`). O build Angular produziu os bundles com avisos do orçamento inicial, da home e da nova folha de estilos de Legado, além d A saída de `npm` reportou erro de pós-processamento `chmod` em asset do diretório `dist`, embora o build Angular tenha informado geração concluída. Verificação visual de desktop e mobile feita por capturas Edge; estado conectado não capturado. Aprovação visual pendente.

## F02-R4 — tema 3D Ametista Arcana (2026-12-02)
A mesa `/dados` substitui as ilustrações dos resultados por dados físicos Dice Box. O tema local usa malhas do pacote MIT `@3d-dice/theme-gemstone`, com texturas estáticas recoloridas em ametista e ouro envelhecido; suporta d4, d6, d8, d10, d12, d20 e d100. As capturas desta implementação ficam em `artifacts/f02-r4-d20-desktop.png`, `artifacts/f02-r4-advantage-desktop.png` e `artifacts/f02-r4-d20-mobile.png`. Elas documentam a implementação, sem alegar comparação com mockups aprovados. Captura crítica natural 20/1 não foi obtida; a Criadora ainda precisa revisar as capturas reais antes de aprovar a etapa.
