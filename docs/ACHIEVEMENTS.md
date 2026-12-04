# Legado do Aventureiro e conquistas — F01-R3

## Estado desta entrega

Implementado nesta etapa: catálogo inicial estático, contratos tipados de eventos de campanha e armazenamento local versionado de eventos processados/desbloqueios. Repetir um evento já processado não cria novo desbloqueio; cada definição universal também só pode ser desbloqueada uma vez. O perfil apresenta estados vazios para conquistas, coleção e histórico.

Integração futura: campanhas, personagens, eventos reais, conquistas exclusivas por campanha, recompensas, notificações em fila, configurações de áudio, apresentação detalhada e miniaturas. Nenhum sistema de jogo emite eventos hoje. O catálogo não é exibido como progresso ou itens conquistados.

## Catálogo universal inicial

IDs estáveis: `first-chapter`, `blood-on-blade`, `destiny-smiled`, `destiny-spat`, `by-a-thread`, `beyond-the-grave`, `silver-tongue`, `living-legend`, `until-the-end` e `against-fate`. Os nomes e condições correspondem ao catálogo inicial aprovado no pedido F01-R3. São condições futuras; não são verificadas nesta entrega.

Também estão no catálogo nove conquistas por utilização visível da plataforma: `platform-newcomer` (10 min), `platform-apprentice` (1 h), `platform-tavern-regular` (5 h), `platform-time-traveler` (10 h), `platform-grimoire-devotee` (25 h), `platform-chronicle-keeper` (50 h), `platform-immortal-adventurer` (100 h), `platform-eternity` (500 h) e `platform-usucapiao` (1.000 h). O serviço cruza os limiares em milissegundos acumulados e cada ID é persistido uma única vez. Eventos/tempo de campanha não são usados nesses critérios.

Raridades: comum `#93999E`, incomum `#57966D`, rara `#578FC8`, épica `#A477CE`, lendária `#C6A052`, mítica `#B84C58`. Raridade é cosmética e não concede mecânicas. Ainda falta identidade visual detalhada por raridade.

## Persistência e integração

`AchievementService` guarda envelope `LocalStorageService` sob `amandoka-magicka.legacy`, com versão interna 1, IDs de eventos vistos e registros de desbloqueio. `processEvent` aceita `GameIntegrationEvent` com ID, tipo, campanha e horário ISO; tipos reconhecidos estão mapeados no serviço. IDs recentes são limitados a 2.000. Não chamar por rolagens fora de campanha. Integrações devem emitir eventos apenas após ações legítimas e usar IDs estáveis/idempotentes.

`TimeTrackingService` persiste `platformMs` e `lastAccessAt` sob `amandoka-magicka.time-tracking`, em envelope versionado. Checkpoints ocorrem a cada segundo enquanto visível. Page Visibility suspende a contagem ao ocultar a aba. Um lease local de 2,6 s e ID aleatório elege uma aba; abas concorrentes sincronizam o total persistido. Intervalos de timer atrasados são limitados a 1,5 s. O relógio injetável e `VisibleTimeAccumulator` permitem testes determinísticos. A plataforma segue contando quando visível sem interação; eventos de ponteiro, teclado, rolagem e toque marcam inatividade após cinco minutos para a futura contagem de campanha. Duração da sessão é apenas tempo visível desde o carregamento atual.

`FutureCampaignTimeContract` define os dados mínimos de campanha/personagem, sem iniciar um motor de aventuras.

O LocalStorage pode ser alterado pelo usuário e não prova integridade, identidade ou progresso. Não usar em ambiente competitivo. Não existe sincronização ou recuperação entre dispositivos.

## Recompensas, notificações e áudio

Não há recompensas desbloqueáveis implementadas. Miniaturas, molduras, títulos, cartas, aparências de dados, fundos, brasões e emblemas são apenas possibilidades futuras; o título **Criadora** permanece fora do catálogo e reservado.

Implementados: configuração local de som ligado/volume, som breve sintetizado pela Web Audio API, demonstração visual temporária de cinco segundos e toast global para desbloqueios de tempo com fila, pausa em foco/hover e encerramento. A demonstração manual não escreve progresso nem concede recompensas. Pendente: notificações de miniatura e integração dos desbloqueios de campanha. Áudio indisponível falha sem interromper a aplicação.

## Limitações

Sem campanha/personagem, não há eventos legítimos para desbloqueio, coleção, histórico ou tempo jogado. Nenhum progresso retroativo é criado; a contagem começa ao instalar o monitor. Limpar os dados locais apaga o total. Relógio do sistema alterado pode afetar a duração; falha de LocalStorage impede sincronizar abas e persistir, mas não interrompe o app. Lease abandonado pode causar subcontagem de até seu prazo mais um checkpoint. Conquistas de campanha exigem catálogo futuro e namespace da campanha.


F01-R4 changes presentation only. Platform-time achievement thresholds, rarity, local persistence, notification queue, and audio behavior remain unchanged; statistics and rewards do not affect D&D rules.

## Correção de sessão e isolamento (2026-12-02)

A causa do progresso de visitantes era a inicialização incondicional de `TimeTrackingService`, que carregava/gravava uma chave global e chamava `processPlatformTime` sem autenticação; `AchievementService` também permitia `processEvent` sem validar sessão e usava um único registro global. Os dois métodos de domínio agora exigem sessão ativa, e tempo/conquistas são persistidos sob chaves da conta identificada pelo nickname normalizado. O tempo é restaurado após login, sem contabilizar o período anterior ao login. Logout salva o checkpoint, libera o lease, limpa fila/toast, interrompe áudio e cancela o timer; a aba sincroniza mudanças da sessão por evento `storage`.

As antigas chaves compartilhadas de tempo e conquistas permanecem intactas e não são importadas, apagadas ou atribuídas a contas: não existe vínculo seguro para distinguir dados legítimos de possíveis registros indevidos. Não foi possível inspecionar o LocalStorage de uma sessão real do navegador nesta execução; portanto, não há evidência para afirmar se conquistas indevidas foram persistidas historicamente. Não há sistema de recompensas implementado; raridade continua cosmética.

Validação em 2026-12-02: testes focados nos serviços de conta, tempo e conquistas passaram (14/14 em dois arquivos). A suíte completa não iniciou porque a compilação de testes acusa erros em arquivos fora desta correção: `legacy-page.html` referencia `LocalAccountService.activeAccount`, inexistente, e `src/engine/characters/character.ts` referencia `getHitDicePool` não declarado. O build de produção também parou no erro de `activeAccount` no template não rastreado `legacy-page.html` (uma tentativa anterior relatou CSS ausente para `legacy-page.css`, que apareceu no workspace depois). `git diff --check` passou; Git apenas reporta conversão LF/CRLF. O workspace já contém alterações não relacionadas em andamento; elas foram preservadas.

## Redesign visual de medalhões (2026-12-04)

O componente standalone AchievementMedallionComponent centraliza arte, moldura por raridade e estado bloqueado. Ele é usado em Seu Legado, no catálogo do perfil, na coleção do perfil e nas notificações globais e de prévia. A coleção reapresenta o catálogo atual de 19 conquistas; as bloqueadas usam a arte em escala de cinza. Nenhum requisito ou regra de desbloqueio em achievement.service.ts foi alterado.

A escala visual usa bronze, prata, azul arcano, ametista, ouro e ouro com energia violeta para Comum, Incomum, Rara, Épica, Lendária e Mítica. Seis assets WebP transparentes, locais e originais, padronizados em 512 × 512 px, somam cerca de 706 KiB: hourglass.webp, compass.webp, swords-shield.webp, arcane-book.webp, raven-skull.webp e mythic-crown.webp, em public/assets/achievements/. A associação por ID está no componente compartilhado; as imagens declaram largura e altura para evitar deslocamento de layout.

Capturas reais Edge de 2026-12-04: artifacts/achievement-legacy-desktop.png, achievement-legacy-mobile.png, achievement-profile-desktop.png, achievement-profile-mobile.png, achievement-collection-desktop.png, achievement-collection-mobile.png e achievement-notification-desktop.png. As capturas do perfil usam uma conta temporária de validação com uma conquista desbloqueada e as demais bloqueadas.

Validação: npm.cmd test -- --watch=false aprovou 382 testes em 36 arquivos; npm.cmd run build concluiu, com avisos de orçamento no bundle inicial (586,53 kB / 500 kB), home-page.css (7,81 kB / 4 kB) e legacy-page.css (7,91 kB / 4 kB), abaixo do limite rígido de 8 kB; git diff --check passou com avisos LF/CRLF. Edge/Playwright confirmou 19 medalhões no perfil, 18 bloqueados e 1 desbloqueado, imagens carregadas, notificação e coleção renderizadas, sem erros de aplicação, HTTP ou overflow horizontal a 390 px. A Criadora aprovou as capturas e autorizou a publicação. Commit c5ccd72 foi enviado a main; workflow [47364953903](https://github.com/AmandokaMagicka/AmandokaMagicka.github.io/actions/runs/47364953903) concluiu com sucesso. A página publicada e os seis assets WebP responderam HTTP 200; os assets retornaram MIME image/webp.
