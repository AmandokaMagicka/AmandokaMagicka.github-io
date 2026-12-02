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
