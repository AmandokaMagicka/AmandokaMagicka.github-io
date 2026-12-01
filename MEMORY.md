# Memória de desenvolvimento

## Contexto

Amandoka Magicka é um RPG narrativo e tático single-player de fantasia sombria, planejado com Angular, TypeScript estrito, componentes standalone e sem backend inicial.

## Decisões

- Framework criado com Angular e CLI 22.3.0; TypeScript 6.0.3; testes com Vitest 5.1.2.
- Aplicação exclusivamente cliente, com rotas `/` e `/sobre`.
- Tema global baseado em carvão, pedra, marfim, bronze e carmesim; títulos serifados.
- `LocalStorageService` usa envelope `schemaVersion: 1`, retorna `null` e remove conteúdo malformado ou incompatível.
- `PublicDataService` usa `PUBLIC_DATA_BASE_URL`; o valor inicial é `null`, pois ainda não existe repositório de dados aprovado.
- Repositório Git local inicializado nesta etapa, sem remoto.

## Estado atual

- F01 — Perfil local: concluída; criação, edição e exclusão confirmada; nome e avatar validados; data de criação preservada; dados restaurados pelo LocalStorageService. 5 arquivos de teste, 13 testes aprovados; build de produção sem erros.
- Próxima etapa: F02 não iniciada. Aguardar aprovação explícita.

- F00 — Fundação: concluída. 3 arquivos de teste, 8 testes aprovados; build de produção sem erros; servidor local respondeu HTTP 200 em `/` e `/sobre`.

## Ambiente de desenvolvimento nesta máquina

Node.js não estava disponível no PATH. Para validar a F00, foi baixada a distribuição portátil Node.js 26.14.0 em `%LOCALAPPDATA%\AmandokaMagicka\node-v26.14.0-win-x64`; esse caminho é local à máquina e não é requisito do repositório.

## Publicação

- GitHub Pages: https://amandokamartins.github.io/amandoka-magicka/ (público; fonte em `main`).
- Workflow `.github/workflows/pages.yml`; primeiro deploy confirmado com sucesso na execução 46751214670. Cada push em `main` publica a versão compilada.
