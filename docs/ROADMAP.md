# Roadmap

Estados possíveis: **planejada**, **em andamento**, **concluída**. Só marque uma etapa como concluída após validar sua evidência.

| ID | Funcionalidade | Estado |
|---|---|---|
| F00 | Fundação do projeto | Concluída — 8 testes aprovados, build de produção e smoke test HTTP local aprovados |
| F01 | Perfil local | Concluída — 13 testes aprovados; build de produção aprovado |
| F01-R1 | Expansão do perfil | Concluída — 186 testes aprovados; build de produção e `git diff --check` aprovados; migração, 39 avatares, fotos IndexedDB, identidade local da Criadora e política de nicknames |
| F01-R2 | Política definitiva de nicknames reservados | Concluída — 190 testes em 15 arquivos e build de produção aprovados; algoritmo dinâmico, proteção local da identidade e título documentados |
| F02 | Motor de dados e rolagens | Concluída — 41 testes aprovados; build de produção sem avisos |
| F03 | Motor de regras D&D 2024 | Em andamento — dividida nas subetapas F03-A a F03-H |
| F04 | Criação de personagens | Planejada |
| F05 | Personalização visual de miniaturas | Planejada |
| F06 | Ficha de personagem | Planejada |
| F07 | Inventário e equipamentos | Planejada |
| F08 | Tabuleiro 2D | Planejada |
| F09 | Movimentação e colisões | Planejada |
| F10 | Interação com objetos | Planejada |
| F11 | Sistema de combate | Planejada |
| F12 | Magias e habilidades | Planejada |
| F13 | Comportamento dos inimigos | Planejada |
| F14 | Diálogos ramificados | Planejada |
| F15 | Eventos e condições | Planejada |
| F16 | Missões e recompensas | Planejada |
| F17 | Progressão de personagens | Planejada |
| F18 | Salvamento de campanhas | Planejada |
| F19 | Editor de mapas | Planejada |
| F20 | Editor de campanhas | Planejada |
| F21 | Importação e exportação | Planejada |
| F22 | Comunidade online e publicação | Planejada |

F00 limita-se ao shell, navegação, tema, serviços de infraestrutura, testes e documentação. Nenhuma mecânica de jogo foi implementada.

| Subetapa | Escopo | Estado |
|---|---|---|
| F03-A | Atributos e modificadores | Concluída — correções do domínio 1–30 e limites contextuais validadas por testes de regressão |
| F03-B | Perícias, proficiência e especialização | Concluída — revalidada; 186 testes, build de produção e `git diff --check` aprovados |
| F03-C | Testes de atributo e salvaguardas | Concluída — revalidada; 187 testes, build de produção sem avisos e `git diff --check` aprovados |
| F03-D | Pontos de vida e classe de armadura | Concluída — 206 testes em 16 arquivos, build de produção sem avisos e `git diff --check` aprovados |
| F03-E | Condições e estados | Concluída — 246 testes em 19 arquivos; build de produção e `git diff --check` aprovados |
| F03-F | Descansos e recuperação | Planejada |
| F03-G | Catálogos e modelos de dados do SRD | Planejada |
| F03-H | Validação integrada | Planejada |
