# Amandoka Magicka

Aplicação web de RPG narrativo e tático para um jogador. Esta etapa entrega a fundação técnica e a apresentação inicial do projeto; não contém sistemas de jogo.

## Requisitos

- Node.js compatível com a versão do Angular definida em [Version compatibility](https://angular.dev/reference/versions).
- npm incluído na distribuição do Node.js.

O projeto foi criado com Angular 22.3.0. Consulte a tabela oficial de compatibilidade antes de escolher uma versão do Node.js.

## Desenvolvimento local

```powershell
npm install
npm start
```

Abra o endereço informado pelo Angular CLI (normalmente `http://localhost:4200`). A aplicação não precisa de Angular CLI global.

Nesta máquina, Node.js 26.14.0 foi disponibilizado como distribuição portátil em `%LOCALAPPDATA%\AmandokaMagicka\node-v26.14.0-win-x64`. Para usar esse runtime em uma sessão PowerShell sem alterar o PATH permanente:

```powershell
$nodeRoot = "$env:LOCALAPPDATA\AmandokaMagicka\node-v26.14.0-win-x64"
$env:PATH = "$nodeRoot;$nodeRoot\node_modules\npm\bin;$env:PATH"
```

## Validação

```powershell
npm test -- --no-watch
npm run build
```

## Publicação no GitHub Pages

O workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) compila e publica o site a cada push em `main`; também pode ser iniciado manualmente pela aba **Actions**. Como o repositório é o domínio raiz `AmandokaMagicka.github.io`, o build usa `/` como base e gera `404.html` para manter as rotas Angular funcionando ao recarregar a página.

Endereço do site: <https://amandokamagicka.github.io/>.

## Dados públicos

O serviço `PublicDataService` só faz requisições quando `PUBLIC_DATA_BASE_URL` recebe uma URL explícita. O valor padrão é `null`; nenhum repositório público foi definido ainda. Os testes usam respostas JSON locais simuladas pelo cliente HTTP de teste.

Dados individuais são serializados no LocalStorage como envelopes versionados. Imagens não devem ser incluídas nos dados persistidos.

## Documentação do projeto

- [Arquitetura](docs/ARCHITECTURE.md)
- [Identidade visual](docs/DESIGN.md)
- [Roadmap](docs/ROADMAP.md)
- [Memória de desenvolvimento](MEMORY.md)
- [Perfil local](docs/PROFILE.md)
- [Legado e conquistas](docs/ACHIEVEMENTS.md)
- [Instruções para agentes](AGENTS.md)
