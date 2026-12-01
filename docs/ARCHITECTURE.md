# Arquitetura

## Estrutura

```text
src/app/
├── core/
│   ├── services/   # integrações de infraestrutura
│   └── storage/    # persistência local versionada
├── features/home/  # páginas da fundação
├── features/profile/ # perfil local
├── core/profile/   # modelo e regras do perfil
├── shared/components/
└── app.config.ts   # provedores globais
```

## Limites

- Componentes standalone cuidam de apresentação e navegação.
- Serviços em `core` não dependem de componentes.
- `LocalStorageService` oferece `get`, `set` e `remove` com envelope de versão 1. Valores inválidos ou de outra versão são removidos e lidos como ausentes.
- LocalProfileService mantém o perfil local no LocalStorage, preserva createdAt ao editar e valida nome/avatar fora da apresentação. Os avatares são opções pré-definidas, sem imagens persistidas.
- `PublicDataService` lê JSON tipado via `HttpClient`. Requer URL base explícita e aceita somente caminhos relativos terminados em `.json`.
- A URL pública fica sem configuração até os repositórios existirem; sem backend, autenticação ou credenciais no frontend.
- Não grave imagens em LocalStorage. Referencie arquivos por caminhos/URLs em dados estruturados.
- Rotas atuais: `/`, `/sobre` e `/perfil`; caminhos desconhecidos redirecionam para `/`.
- O workflow `.github/workflows/pages.yml` publica o build estático no GitHub Pages a cada push em `main`; o build de Pages usa `/amandoka-magicka/` como base e duplica o shell em `404.html` para fallback de rotas.

O motor de regras futuro deve permanecer independente do Angular e será definido quando sua funcionalidade for autorizada.
