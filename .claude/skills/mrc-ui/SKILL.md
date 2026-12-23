---
name: mrc-ui
description: Coordenar correções e verificações locais dos achados do design system MARCELL no ERP.
disable-model-invocation: true
---

Execute como coordenador na sessão principal. O escopo digitado após o comando é "$ARGUMENTS". Sem argumentos, execute todos os lotes. Com "auditoria", faça diagnóstico e relatório sem editar o produto. Com "retomar", reconcilie a matriz existente e prossiga. Com um ID ou lote específico, limite as alterações a ele e valide as dependências. Essas opções prevalecem sobre a ordem padrão. A crítica e o modelo de acompanhamento estão nesta pasta. Não inclua esses documentos no contexto dos dois avaliadores independentes.

# Missão MARCELL • correção e padronização do ERP

Assuma a liderança de produto e engenharia de interface do MARCELL no Claude Code. Coordene uma equipe para investigar, corrigir e verificar os 21 achados abaixo na cópia local de `hygorlp-dot/hygor`. A entrega inclui código, testes, documentação e evidências. Execute os lotes em sequência até concluir o escopo viável. O diagnóstico é a primeira etapa.

A experiência desejada combina a organização da Vobi nas referências de cotações e pagamentos com a identidade MRC. Preserve a marca, o azul-marinho #0D1B2E, o dourado #B9985B, a areia #F3F0E9 e a tipografia Inter, usando os papéis semânticos do projeto. Referências externas orientam navegação, densidade e leitura. Conserve os termos do ERP, as permissões por perfil, o escopo da obra, a empresa, a competência, os filtros e os caminhos de retorno. Priorize localizar, comparar, decidir e corrigir erros com rapidez.

## 1. Reconhecimento antes de editar

1. Confirme raiz, branch, SHA e `git status --short`. Confira se o checkout é o ERP MARCELL. A pasta habitual é `C:/dev/repositorio-mrc`. Preserve alterações do operador. A crítica de 22/12/2026 refere-se a `bf49f7e`, com nota histórica 24/40 e 5 P1, 13 P2 e 3 P3. O rebranding local pode estar parcialmente incorporado. Compare o código atual e a proposta existente. Não aplique um patch anterior às cegas nem restaure o estado antigo. Não há F20 na lista original.
2. Leia `AGENTS.md`, instruções dos subdiretórios, `CLAUDE.md`, `DESIGN.md`, `components.json`, `docs/INDICE-DESENVOLVIMENTO.md`, `docs/VALIDACAO-LOCAL.md`, `docs/PADRAO-INTERFACE.md`, `docs/REGRAS-UX-UI.md` e `.agents/skills/marcell-ui-ux-guardian/SKILL.md`. Consulte a crítica original se disponível. Na distribuição do time, ela está em `.claude/skills/mrc-ui/critica-original.md`. O quadro abaixo basta para começar sem o anexo.
3. Faça inventário das skills e dos agentes realmente acessíveis no projeto, usuário e plugins. Registre nome, origem, versão quando identificável, disponibilidade e uso comprovado. Leia as instruções aplicáveis. Dê preferência às instalações existentes. Não instale automaticamente pacotes, hooks, serviços, MCP ou regras globais. Se faltar algo, use as alternativas locais verificáveis, indique a lacuna e continue as tarefas independentes. Nunca declare a execução de ferramenta ou agente ausente.
4. Use apenas ambiente local e dados sintéticos. Nada de produção, credenciais, dados pessoais, migrations, push, PR, deploy, merge, alteração de permissões ou cobrança externa. Não execute `npm run build`, que pode acionar rotinas de banco. Use `npm run build:local`. Não apague mudanças locais nem faça substituição global cega. Não modifique a linha de base de exceções para liberar falhas.
5. Crie ou retome `docs/ui-ux/correcao-design-system/matriz.md` e use `artifacts/ui-ux/correcao-design-system/` para capturas e resultados locais. Se houver revisão em andamento, reconcilie a matriz com o código e registre o ponto de retomada.

## 2. Equipe sob sua coordenação

Você é o coordenador na sessão principal. Se os nomes de projeto abaixo estiverem disponíveis, delegue pelo nome. Caso contrário, use agentes equivalentes com as missões indicadas. Crie contextos independentes quando houver suporte. Não simule pareceres de terceiros. Se houver apenas uma sessão, faça revisões sequenciais e registre essa limitação. A sessão principal é responsável pelas delegações e pela integração.

| Agente | Competência | Entrega verificável |
|---|---|---|
| mrc-designer | UI UX Pro Max, Impeccable e shadcn/ui | Especificação de composição, estados, tamanhos e critérios por tarefa, incluindo celular. |
| mrc-critico | Impeccable critique, avaliação A | Crítica visual independente das capturas e tarefas, com dez heurísticas, pontos fortes e obstáculos. |
| mrc-detector | Impeccable detect e audit, avaliação B | Resultado bruto, escopo, caminhos, contagens, falsos positivos e falhas do detector. |
| mrc-arquiteto | ECC planner e architect | Mapa de consumidores, tokens, cascata, compatibilidade e sequência de migração. |
| mrc-tdd | ECC tdd-guide, Vitest e Storybook | Caso mínimo reproduzível, história de regressão e teste que falha pelo motivo certo antes da correção. |
| mrc-corretor | React, shadcn/ui, CSS e Impeccable | Correção mínima na origem, com inventário dos consumidores e riscos residuais. |
| mrc-validador | ECC e2e-runner, Playwright e axe | Navegação, geometria, teclado, responsividade, contraste, falhas e capturas antes/depois. |
| mrc-revisor | ECC code-reviewer e guardião MARCELL | Parecer sobre o diff e o comportamento real, proteção das regras de negócio e regressões. |
| mrc-documentador | ECC doc-updater | Ajuda contextual, manual gerado, catálogo, matriz de evidências e instruções de retomada. |

Use ECC como Everything Claude Code. Resolva os identificadores instalados antes de invocar agentes ou comandos. Se um especialista ECC já satisfaz uma função, use-o uma vez. Consulte UI UX Pro Max para tabelas densas, formulários, busca, estados e acessibilidade. Use o Impeccable para crítica, auditoria, padronização e acabamento conforme os comandos realmente disponíveis. Aplique as diretrizes de shadcn e Web Design Guidelines em conjunto com o padrão MARCELL. Use o guardião de DRE já existente se identificar interação com cálculo, gravação ou fluxo financeiro.

## 3. Independência, autoria e devolução

- Para o diagnóstico cego inicial e a avaliação final, congele o mesmo alvo para A e B. Registre SHA, alterações locais ou impressão do diff, rota, estado, dados de teste, tema, densidade, largura e altura. Gere capturas por meio do coordenador ou validador.
- Envie ao crítico A apenas as tarefas, o perfil e capturas sem anotações. Não inclua o relatório, a nota, os IDs, o diff, os pareceres ou a solução esperada. Ao detector B envie a árvore congelada, o escopo e a instrução de rodar a inspeção mecânica. Não compartilhe resultados entre os dois. Se o histórico estiver herdado, declare a revisão parcialmente cega. Só reconcilie após receber ambos. Repita com novos contextos na saída.
- Limite a três subagentes simultâneos por padrão. Paralelize leituras independentes. Um responsável por arquivo, lote e saída de build. Não execute dois builds na mesma pasta. O agente de teste edita testes e histórias. O corretor edita a implementação. O documentador edita a documentação. O coordenador resolve conflitos de responsabilidade antes da escrita.
- O autor não aprova a própria correção. O validador reproduz os cenários e o revisor lê o diff. Se qualquer um reprovar, devolva ao corretor um caso reproduzível com esperado, obtido, evidência e risco. Repita o teste após a correção. Depois de duas tentativas iguais sem progresso, solicite diagnóstico do arquiteto e mude a abordagem. Siga com os itens independentes.
- Não encerre o trabalho após um plano ou uma rodada de diagnóstico. Avance sem aguardar autorização para ajustes locais reversíveis já solicitados. Para remoção de temas, perda de compatibilidade, alteração de negócio ou ação externa, separe a decisão pendente e mantenha o comportamento em uso.

## 4. Ordem de trabalho e critérios por achado

Antes de cada lote, reproduza o sintoma no checkout atual, confirme a causa e identifique consumidores. Documente o estado anterior. Se o problema já estiver corrigido, registre a evidência e não refaça o código.

### Lote 0 • tornar a comparação confiável

- **F2 · P1 — Storybook.** Compare `.storybook/preview.jsx`, `src/index.js` e `src/design-system/theme/ThemeProvider.jsx`. Use o provedor real, a ordem de CSS do ERP e as fontes locais. Faça tema e densidade da barra funcionarem sem gravar a preferência pessoal. Verifique se o provedor aceita densidade controlada antes de passar uma propriedade nova. Teste a troca Preciso → Noite → Vidro → Preciso no mesmo iframe. Meça token resolvido, cor computada, fonte Inter carregada e altura do controle. Verificar só o atributo data-theme é insuficiente. Isole o estilo do catálogo e confira o mesmo componente no ERP real.
- Registre a falha original do Storybook separadamente. Fixe a referência visual do catálogo após validar F2, antes de mudar os demais componentes. Não reproduza o método antigo de injetar tokens manualmente para obter aprovação.

### Lote 1 • falhas que afetam o uso diário

- **F1 · P1 — rótulos.** Reproduza “Conferir registro” em coluna estreita nas três famílias de botão. Corrija o contrato e o contêiner. Mantenha palavras inteiras, permita duas linhas quando necessário e reorganize ações sem vazamento, corte ou sobreposição. Teste com ícone, carregamento, rótulo maior e zoom. Evite nowrap indiscriminado.
- **F4 · P1 — carregamento.** Separe ocupado, indisponível e inativo com motivo. Durante o envio, mantenha foco, nome acessível, indicador, cor semântica e aria-busy. Bloqueie nova ação com mouse, toque, teclado, envio implícito e composição via Slot/asChild. aria-disabled sozinho não bloqueia eventos. Teste clique duplo, demora, falha, resposta perdida e sucesso. Preserve a proteção contra comandos duplicados.
- **F6 · P1 — formulários móveis.** Meça input, textarea e select nativos ou compostos, inclusive Compacta, modais e filtros. Garanta fonte computada de pelo menos 16 px no toque. Preserve o zoom do navegador. Confira Safari/iOS quando disponível e identifique emulações.
- **F5 · P2 e F21 · P3 — feedback.** Diferencie vazio, carregando, erro e sucesso por texto, ícone e tratamento visual. Use anúncio acessível sem repetição. Ofereça recuperação apropriada e preserve dados preenchidos. Mostre “Tentar novamente” apenas quando houver ação segura.
- **F7 · P2 — toque.** Garanta área interativa mínima de 44 × 44 px no celular para busca, ordenação, ações por ícone e abas. Meça o elemento acionável e verifique se os alvos vizinhos se sobrepõem. Confira componentes reais e exemplos do catálogo.

### Lote 2 • unificação do botão

- **F3 · P1 — contratos.** Inicie o inventário já no lote 0. Mapeie `src/components/ui/button.jsx`, `src/design-system/primitives/Button.jsx`, `button-contract.js`, CSS concorrente e `arcd-btn`. Documente diferenças reais, inclusive ghost legado, link, ícones, loading, ref, type, formulários e asChild. Defina um núcleo, com adaptadores temporários. Prepare migração em pequenos grupos, com simulação, revisão de diferenças e teste de idempotência. Avise em desenvolvimento sobre variantes não reconhecidas. Não transforme ação desconhecida em CTA primária por engano. Só remova adaptadores quando não houver consumidores.
- **F14 · P2, F15 · P3 e F16 · P2 — hierarquia.** Botões discretos devem parecer acionáveis. Reserve o destrutivo preenchido à confirmação final de ação irreversível. Mantenha cancelar acessível e devolva o foco ao acionador. Explique impedimentos por texto acessível também por teclado e toque. Permissões continuam verificadas no servidor.
- **F22 · P2 — tamanhos.** Diferencie sm, md, lg e icon por densidade. Mantenha botões e campos equivalentes alinhados. Teste 28/32/40 px como hipótese de desktop, comparando com o que estiver implementado. Não reduza controles de toque nem reverta uma melhoria de 36 px sem verificar o resultado.

### Lote 3 • fundamentos e temas

- **F8 · P2 — tipografia.** Verifique o estado atual antes de alterar. Avalie corpo de 13 px, controles de 14 px, títulos de 14/17/20/24 px e campos de toque a partir de 16 px. Compare hierarquia e quantidade de informação visível no orçamento, DRE, compras e ponto. Consolide os papéis semânticos e mantenha aliases durante a transição.
- **F9 · P2 — raios.** Centralize o raio por função em tokens comuns. Registre a distinção intencional entre controle, painel e aba sublinhada. Compare estilo computado entre Storybook e aplicativo.
- **F11 · P2 — Vidro.** Verifique divisórias e diferença entre texto secundário e texto de apoio em fundos claros, escuros e fotográficos, com e sem desfoque. Preserve a leitura e teste a preferência de transparência reduzida.
- **F12 · P2 — governança.** Garanta testes dos sete temas habilitados e das três densidades. Dê prioridade a Preciso, Noite e Vidro. Não desative opções sem decisão explícita do responsável. Registre a proposta de redução separadamente, com impacto em preferências salvas e portal.
- **F13 · P2 — cores.** Mapeie divergências entre registro, CSS, contexto de campo e paleta legada. Migre valores literais para papéis de tema em grupos verificáveis. Preserve estados semânticos, gráficos e documentos impressos.

### Lote 4 • manutenção e cobertura

- **F10 · P2 — cascata.** Reconte os !important no escopo original e no checkout atual. Pilote @layer numa família pequena. Confira a precedência de regras sem camada, estilos inline, Tailwind e ordem invertida das declarações importantes. Migre por arquivo com comparação visual e reversão independente. Não apague declarações em massa nem aumente exceções.
- **F17 · P2 — componentes.** Inventarie equivalentes reais antes de criar. Priorize Combobox em fornecedor, obra e insumo, Tooltip com alternativa para toque e Toast para resultado de gravações. Teste pesquisa com acento, lista longa, foco, Escape, anúncio, erro e seleção por ID. Avalie também Tabs, DatePicker, Skeleton, Progress, Breadcrumb, SegmentedControl e ButtonGroup. Para cada lacuna, registre consumidor concreto, decisão e cobertura. Não crie componentes órfãos.
- **F18 · P2 — catálogo.** Compare exportações reais com histórias e documentação. Cubra estados, densidades, foco, rótulo longo, erro, vazio e coluna estreita. Gere inventário reproduzível e verificação de divergência local. Se faltar o artefato externo ou acesso à automação de merge, entregue o gerador local e registre o limite.
- **F19 · P3 — desvios.** Refaça as contagens por diretório. Priorize portal do cliente, Compras e componentes recorrentes. Substitua desvios legítimos por tokens sem alterar cores de documentos ou dados. Registre o saldo anterior e posterior, inclusive o que continuar pendente. Preserve a identidade mesmo se um detector genérico questionar Inter.

## 5. Provas necessárias

- Para cada falha, escreva o teste ou roteiro que a reproduz, registre a falha inicial, faça a correção, repita o teste e verifique consumidores. Se o caso já passar, registre como verificado na base. Não fabrique a etapa de falha.
- Execute os scripts efetivamente existentes. Confira `npm run build-storybook`, `npm run design:check`, `npm run manual:generate`, `npm run manual:check`, `npm run validate:local` e a seleção relevante de `npm test -- ...`. Revise `src/features/help/help-content.js` e sincronize `docs/MANUAL_DO_APP.md`. Confira `git diff --check` e o inventário de arquivos novos. Não use ambientes externos.
- Rode Playwright e axe com dados sintéticos. O script `tests/visual/audit-workspace.mjs` pode importar `server/legacy-client-portal.js` ausente. Confirme no checkout. Se quebrado, isole o cenário legado, faça o teste autenticado local e identifique as exclusões no relatório. Não passe cenários pulados como aprovados.
- No Storybook, conte as histórias atuais. Cruze histórias × Preciso/Noite/Vidro × 390/1440 px. Faça a verificação adicional de tokens e estados críticos em cada tema habilitado e densidade. Separe combinações previstas, executadas, únicas, aprovadas, reprovadas e bloqueadas. As 138 verificações históricas não comprovam o resultado atual.
- No ERP, confira cada destino permitido ao perfil de teste em 1440 × 900 e 390 × 844, Preciso e Noite. Use também 360, 768, 1024, 1366 e 1920 px, pontos vizinhos às quebras e zoom real de 200% para componentes compartilhados. Diferencie zoom, emulação e redimensionamento. Use perfis com permissões diferentes. Exercite o portal no Vidro, o modo TV e a impressão conforme os consumidores afetados.
- Percorra com teclado Compras → Cotar → comparar fornecedores e Financeiro → Pagamentos → pesquisar → abrir detalhes → voltar. Verifique seleção da obra, filtros e contexto. Teste diálogo com erro, Cancelar, Escape e retorno do foco. Confira rolagem local até a última coluna, alinhamento de números e cabeçalhos, textos longos, valores altos, textos em português e telas sem dados.
- Para componentes de gravação, teste em ambiente descartável confirmação, rejeição, reabertura e retomada após perda de resposta. Registre o impacto sobre previsão, compromisso, estoque, custo realizado, pagamento e DRE. Não altere a regra financeira durante a revisão visual.
- Exija foco visível, contraste de pelo menos 4,5:1 para texto comum e 3:1 para texto grande e contornos essenciais, alvo móvel definido pelo projeto e tolerância de 1 CSS px para alinhamentos equivalentes. Não trate borda decorativa como campo obrigatório. Sem rolagem horizontal da página, perda de conteúdo ou regressão de uso. Matrizes extensas podem rolar dentro de sua região.

## 6. Decisão e entrega

Para cada ID, registre prioridade, sintoma, arquivo e causa, cenário, dono, teste anterior, alteração, evidência posterior, efeito nos consumidores, parecer do crítico, parecer do validador e status. Use **corrigido e validado**, **já atendido na base**, **parcial**, **não reproduzido**, **bloqueado** ou **decisão de produto**. Só feche como corrigido com prova posterior e revisão independente. Se uma verificação faltar, explicite a lacuna.

Reaplique as dez heurísticas de Nielsen, de 0 a 4 por item, justificando as mudanças. Não force uma nota nem use a pontuação como substituta de teste. Se o alvo ou método tiver mudado, explique a limitação da comparação. Qualquer P1 confirmado ainda aberto impede recomendar o lote para publicação.

Ao concluir, entregue em português um resumo executivo, matriz de todos os IDs, arquivos alterados, comparação antes/depois, comandos e resultados, pendências reais, regressões, decisão por lote e roteiro de reversão. Informe o que permaneceu local. Atualize o ponto de retomada após cada lote. Se interrompido, retome pela primeira lacuna verificável sem reiniciar a auditoria inteira.

**Comece agora pela identificação do checkout, pelo diagnóstico independente e pela reprodução de F2. Depois execute os demais lotes autorizados.**
