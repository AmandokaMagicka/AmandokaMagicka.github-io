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

- Diretriz permanente de UX F01-R3: "A criação, edição, personalização e visualização de perfis do Amandoka Magicka devem utilizar padrões de interação familiares das redes sociais e plataformas de jogos, preservando uma identidade visual medieval sombria e original." A página de perfil inclui navegação por abas, capa temática enviável e modal simbólico; recorte fino e skeletons seguem pendentes.

- F01-R4: sem perfil ativo, **Entrar** e **Criar perfil** ficam à direita do cabeçalho; criação não aparece na navegação nem inicia automaticamente. Com perfil ativo, o cabeçalho mostra foto/avatar, nickname, notificações e menu suspenso. O editor preserva as etapas existentes, exige o signo do zodíaco e permite cancelar/retornar. A sessão ativa usa controles locais, sem credenciais ou aparência de autenticação remota.

- Navegação do perfil em telas de até 800px usa grade de duas colunas com ícone, rótulo textual e alvo mínimo de 56px; em larguras até 340px passa a uma coluna. Todas as cinco seções, incluindo Configurações, ficam visíveis e a ativa usa contorno bronze, fundo místico e marca inferior. No desktop as abas mantêm o fluxo horizontal convencional. A navegação principal do shell permite quebra de linha em mobile para que seus links não sejam cortados. Na correção de 2026-12-02, não foi possível completar a validação por navegador: não há navegador ou Playwright instalado no ambiente; a estrutura e os breakpoints foram inspecionados no código para as larguras de 320, 360, 390, 430, 768 e desktop.

- O painel de estatísticas mostra apenas tempo visível desde a instalação do monitor e dados recebidos por eventos; barras de progresso de campanha aguardam marcos narrativos confiáveis. A notificação global respeita movimento reduzido.


## F01-R4 ? mystical identity and sample art

The palette is centralized in CSS Custom Properties: obsidian #121116, night stone #1C1B23, astral blue #1E2A44, arcane wine #5A2233, hidden green #29443A, aged gold #B08D57, old ivory #DDD3BE, lunar silver #9FA8BA, and ritual amethyst #6E4A8E. Portraits use a neutral image or a user-uploaded file; zodiac and tarot remain separate identity symbols.

The first zodiac sample uses original PNG engravings for Aries, Libra, Scorpio, and Pisces. The other eight zodiac signs remain selectable and await art approval. The Fool, High Priestess, Death, and Sun remain selectable, but their illustrated samples are explicitly pending; no glyph is presented as finished art. The tarot reference tradition is Rider?Waite?Smith, initially published in 1909; see the [Victoria and Albert Museum history](https://www.vam.ac.uk/articles/tarot-cards).
