# Perfil local e expansão F01-R1

## Personalização

O editor oferece avatares predefinidos e foto personalizada. O catálogo preserva os cinco avatares anteriores e acrescenta 12 signos do zodíaco e 22 arcanos maiores (39 opções no total), organizados em grupos e identificados por nome. Os emblemas usam glifos e ornamentos vetoriais/CSS próprios, sem carregar ilustrações de terceiros.

Fotos aceitas: PNG, JPEG e WebP, até 5 MB. O serviço verifica MIME, assinatura do arquivo e tamanho. Os bytes ficam no IndexedDB `amandoka-magicka-profile-images`; a entrada de perfil no LocalStorage mantém somente o identificador `customImageRef` e o modo escolhido. Pré-visualizações usam URLs `blob:` temporárias, revogadas quando substituídas ou quando a página é destruída. Upload, substituição e remoção não requerem backend.

## Migração e identidade da Criadora

O perfil legado preserva nickname, avatar e `createdAt`, sendo migrado para a versão 2 do payload. Somente o registro legado existente cujo nickname é exatamente `Amandoka` recebe `creatorIdentity: "creator"`. O fluxo normal não recebe esse campo, não apresenta um controle de título e bloqueia o nickname reservado. Edições do registro migrado preservam a identificação e a data de criação.

O selo **Criadora** usa moldura dourada e símbolo próprio próximo ao nickname. Como a aplicação é local, a marcação e a chave do navegador podem ser adulteradas pelo próprio usuário; ela não prova identidade fora deste dispositivo. Exclusividade global, identidade autenticada e confiança efetiva exigirão autenticação e validação remota futuras.

## Nicknames

`src/app/core/profile/reserved-nickname.ts` é independente da interface. A normalização aplica NFKD, remove acentos e separadores, trata substituições comuns de números, alguns homoglifos Unicode e letras repetidas. A política bloqueia o núcleo reservado, prefixos/sufixos e grafias próximas por distância Damerau–Levenshtein. O nome comum `Amanda` é permitido. `validateNickname` aceita uma lista de nomes conhecidos, preparando consultas futuras de disponibilidade; nenhum dado global está disponível ou é alegado como verificado hoje.

Tentativas reservadas exibem uma explicação objetiva e uma das 20 mensagens fornecidas, selecionada aleatoriamente sem repetir a mensagem da tentativa inválida imediatamente anterior.

## Limitações

- LocalStorage e IndexedDB são armazenamento local do navegador, não fronteiras de segurança. Limpar dados do site pode apagar o perfil/foto; manipulação manual pode forjar o selo local.
- Sem backend/autenticação, a aplicação não pode verificar unicidade global de nickname nem impedir a reivindicação do título em outro navegador.
- A lista de homoglifos cobre confusáveis comuns, não todo sistema de escrita existente; o bloqueio de similaridade também é uma política local, não uma identidade criptográfica.
- A validação de arquivo usa tipo, tamanho e assinatura inicial; não faz inspeção antimalware de conteúdo. IndexedDB indisponível ou bloqueado impede guardar fotos personalizadas, mas mantém o modo de avatar predefinido disponível.
- Os emblemas do catálogo são glifos tratados visualmente com CSS, não retratos pintados em bitmap.
