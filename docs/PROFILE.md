# Perfil local e expansão F01-R1 / F01-R2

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
