# Perfil local e expansão F01-R1 / F01-R2

## F01-R4 — acesso, retomada e criação guiada

Sem sessão ativa, o cabeçalho oferece **Entrar** e **Criar perfil**; a navegação principal não abre o editor. A rota do perfil mostra somente o conteúdo de uma sessão ativa. Criação e acesso são modos explícitos da rota, podem ser cancelados com retorno à página anterior e mantêm as etapas guiadas existentes. A criação exige um signo do zodíaco antes de concluir; arcano maior permanece opcional. Após salvar, a sessão é ativada e a aplicação abre o perfil.

O botão **Entrar** retoma o único perfil existente neste navegador, sem senha ou alegação de autenticação. O estado ativo existe apenas em memória; após recarregar, o perfil local pode ser retomado pelo botão. **Sair do perfil** só encerra esse estado e mantém perfil, imagens, conquistas, preferências e demais dados. A criação não substitui dados existentes: se já houver perfil salvo, a interface orienta a retomada.

Com sessão ativa, o cabeçalho mostra a foto/avatar, nickname, atalho de notificações e menu de usuário com perfil, edição, conquistas, configurações e saída. O título exclusivo **Criadora** continua associado somente ao registro legado canônico. Não há backend, credenciais ou autenticação real neste fluxo.

O editor mantém quatro etapas: identidade, foto, símbolos e conclusão. O signo é obrigatório na etapa de símbolos; arcano é opcional. O catálogo tem retrato neutro, os cinco avatares clássicos anteriores, 12 signos e 22 arcanos.

Validação F01-R4: `npm.cmd test -- --watch=false` — 271 testes em 22 arquivos aprovados. Build não executado nesta tarefa.

## F01-R3 — estado parcial desta entrega

O modelo aceita campos opcionais `zodiacId`, `arcanaId` e `coverImageRef` sem descartar dados legados. Avatares que correspondem inequivocamente a signo/arcano migram para o campo simbólico correspondente, mantendo o avatar anterior. A identidade simbólica fica separada dos campos existentes; seleção no modal pode ser cancelada e só é persistida ao salvar o formulário. A seleção é estética, sem efeito mecânico. A navegação do perfil tem Visão geral, Conquistas, Coleção e Histórico de aventuras, com estados vazios sem conteúdo inventado. O modal oferece os catálogos de 12 signos e 22 arcanos e apresenta o texto como interpretação cultural, não científica. A capa tem padrão temático e pode ser enviada, pré-visualizada, substituída ou removida; bytes são guardados no IndexedDB e a referência no perfil local.

O monitor de utilização acumula tempo somente enquanto a aplicação está visível, persiste checkpoints locais, coordena uma aba contadora por lease e atualiza estatísticas. Mostra tempo da plataforma, sessão visível, último acesso e estatísticas de campanha/personagem provenientes de eventos integrados. Os contadores de campanha continuam zero até a integração futura; nenhuma atividade anterior ao início do monitor é inventada. Conquistas de tempo são avaliadas no catálogo e notificadas com fila/toast global e áudio sintetizado.

Ainda não implementados do escopo original: recorte com zoom/posicionamento e otimização de foto/capa, edição organizada em categorias, proteção contra saída com alterações não salvas, skeletons, notificações de miniatura e integrações reais de jogo. Monitoramento por campanha/personagem, cartões, progresso narrativo e histórico de sessões permanecem futuros. Consulte [ACHIEVEMENTS.md](ACHIEVEMENTS.md) para o estado do legado.

Quando cartões de campanha forem integrados, o percentual será derivado apenas de marcos narrativos definidos pelo criador. Sem marcos suficientes, a interface mostrará capítulo/objetivo atual. Concluir uma campanha não significa desbloquear todos os finais possíveis.

Amandoka é a Criadora e autoridade final do projeto. Sua identidade e a identidade oficial do Amandoka Magicka são permanentemente reservadas. A política abaixo deve permanecer em todas as funcionalidades futuras e não pode ser alterada sem autorização explícita da Criadora.

## Personalização

O editor oferece avatares predefinidos e foto personalizada. O catálogo preserva os cinco avatares anteriores e acrescenta 12 signos do zodíaco e 22 arcanos maiores (39 opções no total), organizados em grupos e identificados por nome. Os emblemas usam glifos e ornamentos vetoriais/CSS próprios, sem carregar ilustrações de terceiros.

Fotos aceitas: PNG, JPEG e WebP, até 5 MB. O serviço verifica MIME, assinatura do arquivo e tamanho. Os bytes ficam no IndexedDB `amandoka-magicka-profile-images`; a entrada de perfil no LocalStorage mantém somente o identificador `customImageRef` e o modo escolhido. Pré-visualizações usam URLs `blob:` temporárias, revogadas quando substituídas ou quando a página é destruída. Upload, substituição e remoção não requerem backend.

## Migração e identidade da Criadora

O perfil legado preserva nickname, avatar e `createdAt`, sendo migrado para a versão 2 do payload. Somente o registro legado existente cujo nickname é exatamente `Amandoka` recebe `creatorIdentity: "creator"`. O fluxo normal não recebe esse campo, não apresenta um controle de título e bloqueia o nickname reservado. Edições do registro migrado preservam a identificação e a data de criação.

O selo **Criadora** usa moldura dourada e símbolo próprio próximo ao nickname. Como a aplicação é local, a marcação e a chave do navegador podem ser adulteradas pelo próprio usuário; ela não prova identidade fora deste dispositivo. Exclusividade global, identidade autenticada e confiança efetiva exigirão autenticação e validação remota futuras.

## Nicknames

`src/app/core/profile/reserved-nickname.ts` é independente da interface e protege dinamicamente `Amandoka`, `Amandoka Magicka` e `Amandoka Mágicka`. A normalização aplica NFKD, remove diacríticos, separadores e caracteres invisíveis, mapeia homoglifos latinos comuns e substituições leetspeak e reduz letras duplicadas. A comparação verifica janelas do texto normalizado com distância Damerau–Levenshtein: limite de uma edição para `amandoka` e duas para os nomes compostos. Isso detecta prefixos, sufixos, sobrenomes, omissões, adições e transposições próximos sem bloquear os exemplos comuns `Amanda`, `AmandaSilva`, `MagickaWizard`, `DarkMage`, `Arcana` e `LadyAmanda`. Como limiar heurístico, pode haver falsos positivos e negativos; não cobre todo sistema de escrita. `validateNickname` aceita nomes conhecidos para futura disponibilidade, mas nenhum dado global está disponível ou é alegado como verificado hoje.

Tentativas reservadas exibem uma explicação objetiva e uma das 20 mensagens fornecidas, selecionada aleatoriamente sem repetir a mensagem da tentativa inválida imediatamente anterior.
Validação F01-R2: 15 arquivos de teste e 190 testes aprovados; build de produção aprovado. O humor é somente texto de interface e não altera regras nem recursos do jogo.

Somente o perfil legado preexistente com nickname exato `Amandoka` recebe `creatorIdentity` durante migração. Edições desse perfil preservam sua identidade local, foto, avatar e configurações; nickname reservado não concede privilégios por si só. Excluir ou renomear o perfil não libera os nomes para novos perfis. O marcador em armazenamento local pode ser adulterado e não comprova identidade; validação remota será necessária para exclusividade global e proteção efetiva do título.

## Limitações

- LocalStorage e IndexedDB são armazenamento local do navegador, não fronteiras de segurança. Limpar dados do site pode apagar o perfil/foto; manipulação manual pode forjar o selo local.
- Sem backend/autenticação, a aplicação não pode verificar unicidade global de nickname nem impedir a reivindicação do título em outro navegador.
- A lista de homoglifos cobre confusáveis comuns, não todo sistema de escrita existente; o bloqueio de similaridade também é uma política local, não uma identidade criptográfica.
- A validação de arquivo usa tipo, tamanho e assinatura inicial; não faz inspeção antimalware de conteúdo. IndexedDB indisponível ou bloqueado impede guardar fotos personalizadas, mas mantém o modo de avatar predefinido disponível.
- Os emblemas do catálogo são glifos tratados visualmente com CSS, não retratos pintados em bitmap.


## F01-R4 ? flow and art status

The editor presents Identity, Photo, Symbols, and Completion in four steps and preserves state when navigating back. The persistence service requires exactly one of the 12 zodiac signs when saving; the Major Arcana is optional and may be added, replaced, or removed. Migration does not invent a sign: an old profile without one remains readable, is marked incomplete, and requires an explicit choice before it can be saved. New profile portraits use a neutral default or uploaded photo, never zodiac or tarot art.

Four zodiac sample images and original static illustrations for all 22 Major Arcana cards are in public/assets/mystic and appear in the selector. Tarot illustrations contain no embedded labels; card names and Rider–Waite–Smith Roman numerals are rendered accessibly by the interface. Tarot art was approved by the Creator for this stage. Images are decorative identity symbols and never replace the player's portrait.

Validation F01-R4 sample stage (2026-12-02): 271 tests in 22 files passed; production build passed with existing shell and dice component CSS budget warnings (5.98 kB and 5.53 kB against 4 kB warning budgets); `git diff --check` passed. Tarot illustration integration and validation are recorded in the subsequent F01-R4 art entry. Browser-rendered desktop/mobile review remains unverified.

F01-R4 tarot art integration (2026-12-02): the selector and profile identity badges now resolve all 22 Arcana illustrations, show card numbers as interface text, and provide thumbnails in the selector. `npm.cmd test -- --watch=false`: 300 tests in 25 files passed. `npm.cmd run build`: passed; existing home-page CSS exceeded its 4 kB warning budget by 1.67 kB (total 5.67 kB). `git diff --check` passed. The 22 static PNGs total about 22 MB; this client-only catalog downloads images as the selector requests them and is not optimized for slow connections. Browser-rendered review remains unverified.

## Ajuste de apresenta��o do perfil (2026-12-04)

A vis�o geral posiciona nickname e retrato sob a capa, destaca seis estat�sticas no cabe�alho e apresenta identidade zodiacal e arcano com suas imagens e interpreta��es simb�licas. Arcano n�o escolhido tem indica��o textual; signo obrigat�rio e arcano opcional permanecem inalterados. Os controles de edi��o dos s�mbolos aparecem no perfil e levam aos seletores existentes. Nenhum campo ou regra de persist�ncia foi alterado.

Capturas: `artifacts/validation-published-profile.png` � a refer�ncia real anterior em desktop; `artifacts/profile-layout-desktop.png` e `artifacts/profile-layout-mobile.png` registram o resultado em desktop e 390px. Captura anterior mobile n�o dispon�vel. Aprova��o visual da Criadora pendente.

## P01 — Cabeçalho do perfil (2026-12-04)

RF-01 verificado em Edge local com conta e perfil fictícios criados pelo fluxo de personalização inicial, em perfil isolado. A visão geral mantém título antes do nickname, descrição, ação com lápis SVG e data; retrato neutro circular com moldura; o layout desktop posiciona os dados à direita e o mobile os empilha sem rolagem horizontal. O nickname fictício de 24 caracteres foi conferido nos dois viewports. A descrição foi corrigida para UTF-8; a capa com imagem usa enquadramento `object-fit: cover` e máscara em degradê inferior; a capa padrão permanece sem arte substituta.

Capturas Edge: `artifacts/p01-header-desktop.png` (1440×1000) e `artifacts/p01-header-mobile.png` (390×844). Testes após os ajustes iniciais: 382/382 em 36 arquivos. Build de produção: compilação aprovada; o bundle inicial mediu 593,72 kB. O aviso do orçamento inicial foi elevado de 500 kB para 650 kB; o erro permanece em 1 MB. Os orçamentos de estilo de componente existentes são 20 kB de aviso e 30 kB de erro. `git diff --check` sem erros, apenas avisos de normalização LF/CRLF.

Aprovação visual da Criadora pendente. P02 não iniciada e publicação não realizada.

## P01 — composição clássica do cabeçalho (2026-12-04)

Após a nova referência aprovada como objetivo, a capa e as informações foram separadas em regiões distintas. O retrato ocupa a área inferior e se sobrepõe aproximadamente 20% à capa. Título, nickname, descrição e data ficam alinhados à esquerda e centrados verticalmente em relação ao retrato; Editar perfil fica no canto inferior direito. A composição se empilha no mobile, preserva nicknames longos e mantém o retrato neutro/foto personalizada e o fluxo de edição existentes. O rótulo de estatística foi corrigido para “Concluídas”.

Capturas Edge local com perfil fictício concluído via formulário: `artifacts/p01-layout-desktop.png` (1440×1000) e `artifacts/p01-layout-mobile.png` (390×844). O nickname de 24 caracteres foi usado na conferência. Testes: 382/382 em 36 arquivos. Build de produção: aprovado; bundle inicial 597,46 kB, abaixo do aviso de 650 kB e do erro de 1 MB. `git diff --check`: sem erros (avisos apenas de normalização LF/CRLF). Aprovação da Criadora da nova composição pendente.
