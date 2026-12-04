# PLAN — Redesign de Perfil e Seletores Místicos

## 1. Identificação

| Campo | Valor |
|---|---|
| Projeto | Amandoka Magicka |
| Documento de origem | SPEC — Redesign de Perfil e Seletores Místicos, v1.0 |
| Status | Planejado — execução não iniciada |
| Tipo | UI/UX, perfil e personalização |
| Feature / branch | Definir conforme o Roadmap e o estado real do repositório |

## 2. Objetivo e limites

Implementar a SPEC em entregas incrementais, mantendo a identidade visual aprovada pela Criadora, os dados persistidos, as regras de negócio e a arquitetura existente.

**Stack obrigatória:** Angular, TypeScript, HTML, CSS puro, SVG, LocalStorage e IndexedDB, conforme o uso já estabelecido no projeto. Nenhuma nova dependência.

**Fora do escopo:** estatísticas, conquistas, símbolos da jornada, regras de RPG, redesign das cartas completas, substituição de artes aprovadas e alterações em funcionalidades não relacionadas.

A SPEC é a fonte de requisitos; este plano define a sequência de execução. Em caso de divergência, prevalece a SPEC e a referência visual aprovada. Não assumir que uma funcionalidade está ausente sem inspecionar a implementação atual.

## 3. Estratégia de execução

- [ ] Consultar Roadmap, Memory Bank, instruções do repositório e estado do Git antes de modificar arquivos.
- [ ] Definir identificador e branch sem conflitar com features em andamento; utilizar worktree isolado caso seja o fluxo adotado pelo projeto.
- [ ] Registrar a baseline dos testes, TypeScript, build de produção e orçamentos configurados.
- [ ] Implementar uma etapa por vez, reutilizando componentes, serviços e modelos existentes.
- [ ] Executar testes relevantes e revisar o diff ao término de cada etapa.
- [ ] Manter commits pequenos e rastreáveis; não misturar correções alheias à SPEC.
- [ ] Não promover alterações para a branch principal ou publicar fora do fluxo autorizado do projeto.

## 4. Etapas de implementação

### P00 — Diagnóstico e preparação

**Dependências:** nenhuma. **Entrega:** mapa técnico e baseline.

- [ ] Localizar o cabeçalho, a página de perfil, o formulário de quatro etapas, os seletores e os componentes de prévia.
- [ ] Identificar como o projeto determina a propriedade do perfil, valida nickname, marca a personalização como concluída e persiste cada campo.
- [ ] Mapear armazenamento das fotos, enquadramento, retrato neutro, carregamento e descarte de imagens.
- [ ] Inventariar os 22 arcanos e 12 signos, seus IDs, metadados, ícones, ilustrações e caminhos de assets.
- [ ] Identificar quais ilustrações zodiacais estão ausentes e quais já foram aprovadas.
- [ ] Localizar a referência visual aprovada do cabeçalho e o medalhão de Escorpião.
- [ ] Diagnosticar a causa do hover obsoleto: temporizadores, eventos, carregamentos assíncronos ou estado compartilhado.
- [ ] Verificar os limites de bundle e CSS vigentes, sem assumir valores históricos.
- [ ] Executar a validação de baseline e registrar falhas preexistentes separadamente.

**Saída obrigatória:** mapa dos arquivos/componentes afetados, lacunas de assets, pontos de persistência, testes existentes e resultados da baseline. Se uma referência aprovada estiver indisponível, registrar a lacuna sem inventar aprovação.

### P01 — Redesign do cabeçalho

**Requisito:** RF-01. **Dependência:** P00.

- [ ] Reduzir a altura da capa e aplicar degradê inferior escuro, sem alterar a arte original.
- [ ] Preservar proporções e enquadramento da imagem; evitar estiramento.
- [ ] Reposicionar o retrato circular à esquerda, com moldura dourada, sombra e pequena sobreposição.
- [ ] Organizar título, nickname, descrição, botão Editar perfil com lápis SVG e data de criação, nessa ordem.
- [ ] Preservar símbolo padrão, título e dados atuais.
- [ ] Ajustar hierarquia tipográfica, espaçamentos, nicknames longos e codificação UTF-8.
- [ ] Adaptar o layout para telas móveis, evitando sobreposições e overflow.
- [ ] Reaproveitar o controle de propriedade do perfil para exibir ações de edição somente ao proprietário.

**Validação:** perfis com e sem capa/retrato, diferentes proporções de capa, descrição extensa, nickname longo, proprietário e visitante; comparação visual com a referência aprovada em desktop e mobile.

### P02 — Edição de foto de perfil e capa

**Requisitos:** RF-02, RF-03, RN-01, RN-05, RN-06, RN-08. **Dependência:** P01.

- [ ] Adicionar controles SVG de câmera nos locais definidos pela SPEC; ocultá-los para visitantes.
- [ ] Implementar menus de adicionar, substituir, reposicionar/enquadrar e remover, conforme o tipo de foto.
- [ ] Substituir a exposição do input nativo de arquivo por controles personalizados, mantendo a seleção de arquivos funcional e acessível.
- [ ] Implementar prévia temporária: retangular no caso da capa, circular no caso do retrato.
- [ ] Permitir ajuste antes da confirmação e preservar a opção de retrato neutro.
- [ ] Reutilizar a persistência existente; atualizar somente o campo alterado e os metadados necessários.
- [ ] Em cancelamento ou falha de gravação, manter os dados anteriores; não apresentar sucesso falso.
- [ ] Liberar recursos temporários de imagem quando não forem mais usados, caso sejam criados.

**Validação:** adicionar, substituir, reposicionar, remover, restaurar retrato neutro, cancelar, recarregar a página, falha de persistência e tentativa de edição como visitante. Confirmar que outras informações permanecem intactas.

### P03 — Modal de edição independente

**Requisitos:** RF-04, RN-01 a RN-06, RN-08. **Dependências:** P01, P02.

- [ ] Abrir o modal sobre o perfil ao clicar em Editar perfil, sem redirecionar para a personalização inicial.
- [ ] Apresentar seis seções com valores atuais: foto de perfil, foto de capa, nickname, descrição, signo e arcano.
- [ ] Reutilizar os editores de imagem da P02 e os seletores existentes; integrar as melhorias das etapas seguintes.
- [ ] Adicionar ações de edição discretas, com lápis ou câmera SVG conforme a função.
- [ ] Implementar estado temporário por edição, confirmação e cancelamento independentes.
- [ ] Preservar as validações de nickname, incluindo os reservados, signo obrigatório e arcano opcional.
- [ ] Permitir limpar o arcano sem apagar o signo nem outros campos.
- [ ] Atualizar o conteúdo exibido após gravação bem-sucedida, sem exigir passagem pelas demais seções.
- [ ] Garantir foco, navegação por teclado, fechamento e retorno ao perfil sem gravar alterações canceladas.

**Validação:** editar cada uma das seis seções isoladamente; testar nickname inválido/reservado, signo ausente, remoção do arcano, cancelamento, falha de persistência e tentativa de edição como visitante.

### P04 — Separação da personalização inicial

**Requisito:** RF-05. **Dependência:** P03.

- [ ] Manter o formulário existente de quatro etapas para novos perfis ainda não concluídos.
- [ ] Reutilizar o mecanismo atual de identificação da conclusão da personalização.
- [ ] Garantir que perfis já concluídos usem a edição direta ou o modal.
- [ ] Ajustar os pontos de entrada necessários, incluindo acesso direto ao formulário, sem bloquear usuários legítimos ainda em personalização.
- [ ] Evitar reinicialização de perfis existentes ou migrações desnecessárias.

**Validação:** perfil novo, perfil incompleto, perfil concluído, perfil legado, recarga da página e acesso direto aos fluxos. Confirmar preservação dos dados e das quatro etapas iniciais.

### P05 — Grade dos arcanos maiores

**Requisitos:** RF-06, RF-07, RN-03, RN-07. **Dependências:** P00; integrar com P03/P04.

- [ ] Criar ou reutilizar os 22 SVGs conforme o catálogo simbólico abaixo, associando-os aos IDs existentes.
- [ ] Padronizar dimensões, espessura, moldura circular, cor dourada e espaçamento pelo seletor zodiacal aprovado.
- [ ] Exibir nomes completos, com quebra de linha quando necessária, sem truncamento.
- [ ] Substituir as miniaturas exclusivamente na grade de seleção.
- [ ] Preservar o formato físico, artes originais, numeração, arquétipo, palavras-chave e significado das cartas completas.
- [ ] Preservar a apresentação das cartas completas no perfil, Home, Seu Legado e prévias.
- [ ] Preservar a seleção opcional e os valores persistidos; hover não altera seleção.

| Arcano | SVG representativo |
|---|---|
| O Louco | Trouxa de viajante |
| O Mago | Infinito |
| A Sacerdotisa | Lua crescente entre pilares |
| A Imperatriz | Coroa e trigo |
| O Imperador | Trono |
| O Hierofante | Chaves cruzadas |
| Os Enamorados | Corações entrelaçados |
| O Carro | Carruagem |
| A Força | Leão |
| O Eremita | Lanterna |
| A Roda da Fortuna | Roda mística |
| A Justiça | Balança |
| O Enforcado | Figura suspensa |
| A Morte | Foice |
| A Temperança | Dois cálices |
| O Diabo | Cabeça com chifres |
| A Torre | Torre atingida por raio |
| A Estrela | Estrela de oito pontas |
| A Lua | Lua crescente |
| O Sol | Sol radiante |
| O Julgamento | Trombeta |
| O Mundo | Coroa de louros |

**Validação:** 22 arcanos distintos, correspondência correta entre ícone e carta, nenhum emoji, nenhum nome cortado, seleção e remoção funcionais, cartas completas inalteradas nas demais áreas. Não alterar a numeração já adotada pelo projeto.

### P06 — Completar o catálogo zodiacal

**Requisito:** RF-08. **Dependência:** P00; pode avançar em paralelo com P05.

- [ ] Listar Áries, Touro, Gêmeos, Câncer, Leão, Virgem, Libra, Escorpião, Sagitário, Capricórnio, Aquário e Peixes com seus respectivos assets.
- [ ] Completar somente as ilustrações ausentes, tomando o medalhão de Escorpião como referência artística.
- [ ] Preservar ilustrações e ícones já aprovados; não substituir arquivos aprovados para uniformização arbitrária.
- [ ] Manter acabamento dourado, ametista e estética mística, medieval e ocultista.
- [ ] Submeter as novas ilustrações à aprovação visual da Criadora.
- [ ] Corrigir caminhos e capitalização dos nomes dos arquivos para compatibilidade com GitHub Pages e seu base path.
- [ ] Remover avisos de ilustração pendente somente após a efetiva disponibilização dos assets correspondentes; não declarar aprovação inexistente.
- [ ] Preservar elemento, período, palavras-chave, significado e botões Aplicar/Voltar.

**Validação:** 12 medalhões carregados, associação correta signo–imagem, ausência de arquivos quebrados e avisos obsoletos; verificação dos assets no build e no ambiente Pages autorizado.

**Gate artístico:** a ausência de uma referência ou de uma arte necessária deve ser registrada. Não substituir a arte aprovada por placeholders definitivos.

### P07 — Correção das prévias flutuantes

**Requisitos:** RF-07, RF-09, RN-07, RNF-02. **Dependências:** P05, P06.

- [ ] Identificar o item ativo de forma inequívoca pelo ID existente.
- [ ] Cancelar o temporizador de abertura anterior quando o cursor trocar de item ou sair da área pertinente.
- [ ] Limitar a abertura inicial a 150 ms; quando aberta, atualizar a prévia imediatamente ao trocar de item.
- [ ] Atualizar texto, imagem e demais metadados a partir do mesmo item ativo, evitando mistura de conteúdos.
- [ ] Invalidar callbacks e resultados assíncronos obsoletos (por exemplo, usando token de geração ou mecanismo equivalente da arquitetura existente).
- [ ] Caso a imagem atual ainda não esteja disponível, utilizar um estado neutro de carregamento, sem exibir a imagem do item anterior.
- [ ] Pré-carregar as 12 imagens zodiacais na abertura do seletor, evitando bloqueio da interface.
- [ ] Limpar temporizadores e callbacks ao fechar ou destruir o componente.
- [ ] Ajustar posicionamento da prévia aos limites do viewport, inclusive em telas pequenas.
- [ ] Disponibilizar acesso às informações por foco/teclado ou interação explícita em dispositivos sem hover, sem seleção persistida automática.
- [ ] Preservar o comportamento de seleção e dos botões Aplicar/Voltar.

**Modelo de comportamento proposto:** fechada → aguardando abertura → aberta. A troca de item invalida o trabalho anterior; a prévia aberta não volta a aguardar o atraso inicial. A saída/fechamento cancela operações pendentes conforme a interação do componente.

**Validação:** alternância rápida A → B → C; resposta assíncrona de A chegando após C; saída antes dos 150 ms; troca com prévia aberta; imagem indisponível; fechamento durante carregamento; limites da tela; teclado e touch. Confirmar que nenhum cenário modifica a seleção por hover.

### P08 — Validação integrada e entrega

**Dependências:** P01 a P07.

- [ ] Executar a suíte completa de testes e os novos testes.
- [ ] Executar as verificações TypeScript da aplicação e dos testes, conforme configuração existente.
- [ ] Executar build de produção/GitHub Pages com os comandos reais do repositório.
- [ ] Confirmar que bundles e CSS respeitam os orçamentos rígidos vigentes; registrar avisos remanescentes.
- [ ] Executar `git diff --check` e revisar o escopo das alterações.
- [ ] Revisar visualmente desktop e mobile, proprietário e visitante, perfis novos e existentes.
- [ ] Verificar regressões nas estatísticas, conquistas, símbolos da jornada, Home e Seu Legado.
- [ ] Obter aprovação visual da Criadora e registrar eventuais pendências.
- [ ] Atualizar Roadmap e Memory Bank com status real, decisões, commits e resultados da validação.
- [ ] Seguir o fluxo autorizado de integração e publicação; verificar workflow, site e carregamento dos assets no GitHub Pages após publicação.

**Saída:** relatório de entrega com commits, resultados dos testes/build, evidências visuais, status de aprovação e verificação do deploy. Não declarar conclusão integral se algum gate estiver pendente.

## 5. Matriz de rastreabilidade

| Requisito da SPEC | Etapa responsável |
|---|---|
| RF-01 — Cabeçalho | P01 |
| RF-02 — Foto de capa | P02 |
| RF-03 — Foto de perfil | P02 |
| RF-04 — Modal | P03 |
| RF-05 — Personalização inicial | P04 |
| RF-06 — Seletor de arcanos | P05 |
| RF-07 — Prévia dos arcanos | P05, P07 |
| RF-08 — Catálogo zodiacal | P06 |
| RF-09 — Prévias flutuantes | P07 |
| RN-01 a RN-08 — Regras de negócio | P01–P07, P08 |
| RNF-01 a RNF-04 — Visual, responsividade, arquitetura e compatibilidade | P00–P08 |

## 6. Plano de testes

| Área | Cobertura mínima | Resultado esperado |
|---|---|---|
| Propriedade | Proprietário e visitante; tentativa de ação direta | Apenas proprietário pode editar pelo fluxo existente |
| Persistência | Alteração individual, recarga, cancelamento, erro | Dados anteriores e campos não editados preservados |
| Fotos | Adição, troca, enquadramento, remoção | Proporções e prévias corretas; retrato neutro disponível |
| Modal | Seis seções, validações, fechamento e foco | Edição independente sem redirecionamento |
| Personalização | Novo, incompleto, concluído e legado | Fluxos corretos sem reinicializar dados |
| Arcanos | 22 IDs, SVGs, seleção e prévias | Correspondência correta e cartas originais preservadas |
| Zodíaco | 12 signos, imagens, aplicação e retorno | Catálogo completo; signo obrigatório |
| Concorrência | Troca rápida, timers e respostas fora de ordem | Nenhuma prévia obsoleta ou seleção involuntária |
| Responsividade | Desktop, mobile, nomes longos e bordas do viewport | Sem corte, distorção ou overflow indevido |
| Regressão | Funcionalidades existentes e produção | Suíte, TypeScript e build aprovados |

Usar o framework de testes já presente. Priorizar testes unitários e de componente para regras e estados; usar testes de integração existentes e validação manual visual onde necessário. Para o atraso inicial de 150 ms, utilizar controle de tempo nos testes existentes quando suportado; distinguir atraso programado de latência de carregamento da rede.

## 7. Riscos e controles

| Risco | Controle |
|---|---|
| Sobrescrita de perfil durante edição parcial | Atualizar somente o campo confirmado usando o estado persistido atual |
| Perda de fotos ou enquadramento | Reutilizar armazenamento existente e preservar a versão anterior até a confirmação bem-sucedida |
| Edição exposta ao visitante | Verificar a propriedade tanto na interface quanto no fluxo de alteração, dentro do modelo de segurança existente |
| Prévias com dados obsoletos | Cancelamento de timers e invalidação de respostas assíncronas |
| Assets quebrados no Pages | Verificar caminhos, capitalização, base path e build publicado |
| Crescimento do CSS/bundle | Reutilizar estilos e componentes; validar orçamentos a cada entrega |
| Arte não aprovada | Preservar referências existentes e obter aprovação das novas ilustrações |
| Regressões ou conflito com outra feature | Branch isolada conforme fluxo, diffs restritos e testes incrementais |

## 8. Definition of Done

- [ ] Todos os requisitos da SPEC e critérios de aceitação satisfeitos.
- [ ] Cabeçalho, edição independente e personalização inicial validados.
- [ ] 22 ícones SVG de arcanos e 12 medalhões zodiacais disponíveis.
- [ ] Prévias corretas, imediatas na troca de item e com atraso inicial máximo de 150 ms.
- [ ] Dados, regras de negócio, imagens aprovadas e demais funcionalidades preservados.
- [ ] Responsividade e alternativas ao hover verificadas.
- [ ] Nenhuma dependência nova ou mudança fora do escopo.
- [ ] Testes existentes e novos, TypeScript, build e orçamentos aprovados.
- [ ] Roadmap e Memory Bank atualizados; commits identificados.
- [ ] Aprovação visual da Criadora registrada.
- [ ] Validação do GitHub Pages concluída após publicação autorizada.

## 9. Registro de execução

| Etapa | Status | Commit / evidência |
|---|---|---|
| P00 | Pendente | — |
| P01 | Pendente | — |
| P02 | Pendente | — |
| P03 | Pendente | — |
| P04 | Pendente | — |
| P05 | Pendente | — |
| P06 | Pendente | — |
| P07 | Pendente | — |
| P08 | Pendente | — |

## 10. Premissas e pendências

- Este plano foi derivado da SPEC disponível na conversa, sem inspeção do repositório. Nenhuma tarefa foi executada e nenhuma implementação foi verificada.
- Identificadores de feature, branch, arquivos, serviços, comandos de teste/build e limites numéricos de orçamento serão confirmados na P00, não inventados neste documento.
- A disponibilidade das referências aprovadas e a quantidade de ilustrações ausentes ainda precisam ser verificadas.
- A divisão em nove etapas (incluindo diagnóstico), a estratégia de isolamento, os testes de falha e o modelo de estado das prévias são decisões propostas de execução, não mudanças nas regras de produto.
- O mecanismo de propriedade e persistência deve ser preservado; uma eventual mudança de arquitetura ou de segurança fora do escopo requer autorização separada.
