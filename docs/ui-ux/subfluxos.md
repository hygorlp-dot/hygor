# Auditoria de subfluxos do ERP

A cobertura de abertura está na [matriz de destinos](coverage.md). Esta revisão usa a prévia compilada local e respostas de API controladas pelos testes. Os registros de exemplo, simulações de erro e comandos capturados pertencem às bases descartáveis de teste.

## Cenários por tela

Cada relatório JSON inclui cenário, projeto, resultado e arquivos de evidência. A coluna de cenários resume as interações exercitadas. Consulte o resultado individual antes de atribuir aprovação a uma variante.

| Tela ou componente | Cenários exercitados | Suíte de evidência |
| --- | --- | --- |
| Compras · Fila e ficha rápida | Busca, consulta, ação, cancelamento por Fechar e Escape, retorno da área completa, paginação, rolagem e foco. | `record-panel.spec.js` |
| Compras · Pedidos e recebimento | Entrega parcial, saldo, perda de resposta, rejeições 401/403/409, preservação das quantidades e acesso de consulta. | `pilot-exceptions.spec.js` |
| Compras · Carregamento | Espera identificada, Ajuda disponível, cancelamento da Ajuda e retorno do foco preservando a obra. O menu móvel também foi exercitado durante a espera. | `internal-loading.spec.js` |
| Financeiro · Planejamento de pagamentos | Ficha, detalhamento, conferência fiscal, retorno ao quadro, coluna de prazo, rolagem, direção, busca e perfil restrito. | `record-panel.spec.js`, `pilot-exceptions.spec.js`, `work-context-stamp.spec.js` |
| Obras · Detalhe, Materiais e compras | Pedido vinculado, abertura de Chegou, cancelamento e retorno do foco. O panorama vincula avanço, boletim e custo reconhecido. | `internal-loading.spec.js`, `work-context-stamp.spec.js` |
| Obras · Cronograma e calendário | Versão de controle e rascunho do orçamento, feriados por ano e navegação do contexto para áreas da obra. | `work-context-stamp.spec.js` |
| Projetos | Criação, cronômetro, revisões, links, datas inválidas, falha de gravação recuperável, concorrência entre abas e carteira restrita à obra autorizada. | `engineering-projects.spec.js` |
| Planejamento e Avanço físico | Carregamento, troca de obra nos dois sentidos e recorte mantido durante a navegação. | `internal-loading.spec.js`, `work-context-stamp.spec.js` |
| Diário de obra e editor de fotos | Obra no editor, zoom e enquadramento, retorno do foco, cancelar carregamento, desfazer, descarte, erro simulado de envio e perfil de consulta; editor aninhado no cadastro de pendência. | `photo-drafts.spec.js`, `work-context-stamp.spec.js` |
| Licenciamento | Evidências e edição de exigência específica em 320, 390 e 1440 px; conferência do escopo de obra. | `direct-record-actions.spec.js`, `work-context-stamp.spec.js` |
| Frota e Patrimônio | Cadastro pelo nome, ação direta, confirmação de exclusão, mover, histórico e cancelamento. | `direct-record-actions.spec.js` |
| Estoque, Equipamentos e Terceirizados | Obra e pedido vinculados; recorte de cadastro e resumo; navegação com obra em foco. | `work-context-stamp.spec.js` |
| Marcos e Curva A | Propagação da obra em foco e filtro do módulo. | `work-context-stamp.spec.js` |
| Equipes e Ponto por obra | Ficha, busca e lotação, contagem no recorte, restrições de Engenharia e RH, desligamento simulado, agendamento, recuperação de falha e retorno com a data preservada. | `employee-flow.spec.js`, `direct-record-actions.spec.js`, `work-context-stamp.spec.js` |
| Folha e Rescisões | Carregamento, navegação entre folha e ponto, seleção de período e grupo, confirmação antes de limpar cálculo e preservação do histórico. | `internal-loading.spec.js`, `work-context-stamp.spec.js`, `photo-drafts.spec.js` |
| Relatórios e DRE Obras | Gráfico em carregamento sem impedir os filtros; escopo e competência das consultas. | `internal-loading.spec.js`, `work-context-stamp.spec.js` |
| Orçamento | Obra em foco sem ocultar os demais orçamentos; hierarquia de seis níveis e arquivos no recorte do teste de exportação. | `work-context-stamp.spec.js`, `budget-six-levels.spec.js` |
| Propostas e Contratos | Busca pela proposta, restrição de acesso por obra, criação, reabertura, revisão, envio simulado, duplicação de condições e recuperação de salvamento. | `commercial-contracts.spec.js` |
| Minha equipe · Administração | Filtros, edição da ficha, permissões, novo cadastro, cancelamento e ausência de gravação. | `user-directory.spec.js` |

## Resultados no navegador

| Execução | Aprovados | Escopo e evidência |
| --- | ---: | --- |
| Carregamento, fotos, ações, ficha, exceções e contexto | 149 | Desktop e celular, com amostras em 320 px e paisagem. Um caso de menu móvel foi pulado no projeto desktop e passou no celular. [Relatório](../../artifacts/auditoria-ui-20261202/subfluxos-validados-report.json) |
| Equipes e Contratos | 36 | Cadastros, filtros, permissões, revisões, recuperação e navegação. [Relatório](../../artifacts/auditoria-ui-20261202/cadastros-report.json) |
| Projetos | 10 | Datas e temas, links, revisões, cronômetro, falha e acesso. O mesmo lote detectou seis expectativas antigas em Minha equipe. [Relatório](../../artifacts/auditoria-ui-20261202/perfis-projetos-report.json) |
| Minha equipe | 6 | Reteste do formulário e das permissões em três temas, desktop e celular, após ajustar as verificações ao texto e aos controles atuais. [Relatório](../../artifacts/auditoria-ui-20261202/perfis-reteste-final-report.json) |
| Relatório financeiro da obra e Orçamento de seis níveis | 4 | Abertura da prévia, escopo do relatório, arquivos de exportação e preservação dos vínculos exercitados pelo teste. [Relatório](../../artifacts/auditoria-ui-20261202/exportacoes-report.json) |

O build com os ajustes de estados vazios passou em 30 retestes de Compras, Obras, Licenciamento, Diário e Avanço físico. A ficha de Compras teve mais duas provas no tema Preciso. Os cenários de ficha e paginação foram também exercitados no tema Noite. [Reteste de fluxos](../../artifacts/auditoria-ui-20261202/subfluxos-aceite-report.json) · [Preciso](../../artifacts/auditoria-ui-20261202/ficha-preciso-report.json)

O build de aceite passou em 20 retestes de ficha, compras e Modo TV, 14 de PDF, filas e troca de empresa, 4 de identidade de relatório e portal do fornecedor, 7 de Orçamento e 14 de leitura e permissões. As amostras de Orçamento incluíram PDFs de orçamento A3, colunas compactas e composições próprias. Folha e relatório A4 geraram quatro páginas em paisagem e duas páginas em retrato, respectivamente. [Fluxos](../../artifacts/auditoria-ui-20261202/build-final-reteste-report.json) · [PDF, filas e empresas](../../artifacts/auditoria-ui-20261202/aceite-ampliado-regressao-report.json) · [Portal e identidade](../../artifacts/auditoria-ui-20261202/aceite-publico-report.json) · [Orçamento](../../artifacts/auditoria-ui-20261202/orcamento-impresso-report.json) · [Permissões](../../artifacts/auditoria-ui-20261202/permissoes-e-leitura-report.json)

Em Compras, voltar da área completa desmontava a fila e descartava a seleção da ficha rápida. A correção conserva a seleção na sessão durante a navegação para a área completa e fecha a ficha antes de abrir diálogos operacionais. O botão de retorno reabre a ficha no mesmo registro. Escape devolve o foco ao código da compra. Antes da correção, os quatro testes de retorno e paginação falhavam; os mesmos cenários passaram nos dois tamanhos, com foco, filtros e rolagem conferidos. O caminho de recebimento segue o comando existente de estoque. O ajuste opera na seleção da interface e não introduz gravações, eventos financeiros ou efeito no DRE. [Reprodução inicial](../../artifacts/auditoria-ui-20261202/subfluxos-report.json) · [Reteste direcionado](../../artifacts/auditoria-ui-20261202/subfluxos-reteste-report.json)

A espera artificial de Chegou bloqueava o arquivo JavaScript compartilhado e impedia o carregamento do ERP antes da interação. O teste de Obras passou a abrir a confirmação pela entrada normal, conferir a mensagem, fechar com Escape e Fechar e verificar o foco e a ausência de gravação. Os testes de latência de Folha, Rescisões, Compras, Planejamento, gráficos, ajuda e menu móvel continuam simulando a espera da dependência correspondente.

## Estados sem cadastros

As 65 abas foram abertas sem obras, funcionários e registros operacionais, com conta de Administrador e configuração de teste inicial. Cada aba foi exercitada em 390 × 844 e 1440 × 900, nos temas Preciso e Noite. As 260 reapresentações ficaram sem erros de abertura, rolagem horizontal da página e violações automatizadas nessa varredura. O cenário mede a entrada sem cadastros. Estados de busca sem resultados e filtros sem correspondência aparecem nas suítes de fluxo quando exercitados.

| Prioridade | Tela e evidência inicial | Ajuste confirmado |
| --- | --- | --- |
| Média | Gestão do Ponto, matriz sem funcionários. Em 390 px, `scrollable-region-focusable` nos dois temas. | Com recorte vazio, a mensagem indica os filtros a conferir. Com funcionários, a área rolável tem nome acessível e recebe foco. |
| Média | Licenciamento, texto isolado quando não há obra. | Estado vazio compartilhado com título e instrução para iniciar o checklist. |
| Média | Avanço físico, texto isolado quando não há obra. | Estado vazio compartilhado com título e instrução para iniciar a medição. |
| Média | Diário de obra, texto isolado quando não há obra. | Estado vazio compartilhado com título e instrução para iniciar o diário. |
| Baixa | Fila e ficha de Compras, prazo exibido como Em 3 dia(s). | O texto usa Em 1 dia ou Em 3 dias, mantendo as datas e a classificação de risco. |

[Varredura inicial](../../artifacts/auditoria-ui-20261202/sem-cadastros/matrix.json) · [Capturas anteriores de estados vazios](../../artifacts/auditoria-ui-20261202/sem-cadastros-antes/matrix.json) · [260 estados sem cadastros](../../artifacts/auditoria-ui-20261202/sem-cadastros-validados/matrix.json) · [40 combinações com cadastros nas áreas alteradas](../../artifacts/auditoria-ui-20261202/areas-alteradas/matrix.json)

## Modo TV e portal com imagens

**Modo TV.** No tema Noite em 390 px, o texto de apoio da faixa de indicadores ficou próximo de 3,9:1 na amostra de pixels do texto e da superfície. O token de leitura adotado tem contraste estimado de 10,4:1 sobre a mesma superfície amostrada. O cabeçalho e a faixa agora usam a cor de apoio do Modo TV. O controle de tela cheia usa o ícone de expansão e tem nome acessível que informa a ação disponível. O reteste conferiu o nome e a cor computada em 390, 768 e 1440 px, com imagem clara e escura de teste e rotação pausada nos dois temas. As seis combinações ficaram sem violações automáticas. O axe sinalizou texto sobre camadas compostas para inspeção adicional em cinco combinações. [Captura anterior](../../artifacts/auditoria-ui-20261202/tv-com-fotos/tv-noite-390.png) · [Captura corrigida](../../artifacts/auditoria-ui-20261202/tv-com-fotos-validado/tv-noite-390.png) · [Matriz](../../artifacts/auditoria-ui-20261202/tv-com-fotos-validado/matrix.json)

**Portal Legado.** A capa e a foto liberada do Diário renderizaram em 390 e 1440 px, nos dois temas. A publicação chamou a implementação local do servidor com um simulador de armazenamento e a foto reservada ficou fora da página. As quatro combinações ficaram sem violações do axe. A prova cobre a imagem local usada no teste e o acesso local simulado. [Matriz do portal com foto](../../artifacts/auditoria-ui-20261202/portal-legado-com-foto/matrix.json)

## Leitura dos alertas do Impeccable

Os 143 alertas da execução anterior foram conferidos pelo arquivo e pela linha. Eles cobrem 97 observações de cor, 43 de tamanho tipográfico e 3 sugestões genéricas de fonte. A contagem refere-se a ocorrências da ferramenta. O critério de correção continua sendo um desvio confirmado no contexto em que o elemento é exibido.

| Ocorrências | Contexto encontrado no código | Decisão e condição de verificação |
| --- | --- | --- |
| 114 | Templates de impressão de Orçamento e relatórios legados, mais a regra global de impressão. | Os testes finais geraram PDFs de Orçamento e exercitaram o cronograma A2 e a Curva ABC. Formulários e modelos específicos, como fundações e relatórios gerenciais legados, ainda precisam de amostras por modelo. |
| 3 | Classes tipográficas fluidas globais em `LegacyApp.jsx`. | A busca no código da aplicação encontrou as declarações. Confirmar os usos indiretos antes de remover estilos legados. |
| 1 | Número em destaque no resumo do Financeiro. | A escala fluida fica fora da escala documentada. Pendente comparação do recorte com valores longos e dos indicadores vizinhos. |
| 22 | Variações de cabeçalho, leitura a distância e cartões do Modo TV. | O texto de apoio do cabeçalho e dos indicadores foi corrigido. A matriz acima documenta a prova com duas imagens e os casos de contraste em camadas que ainda pedem inspeção. |
| 3 | Capa do portal legado, com gradiente sobre foto e título fluido. | Capa e galeria conferidas com a imagem local. Outros fundos e a escala tipográfica da capa permanecem registrados para verificação específica. |

O arquivo bruto é [impeccable-final.json](../../artifacts/auditoria-ui-20261202/impeccable-final.json).

## Limites

O ambiente local permite registrar estados e permissões reproduzíveis com as bases de teste. Variações de configuração, permissão e dados fora dos cenários da matriz seguem sem validação individual. Impressão física exige as impressoras e configurações usadas na operação. OneDrive, banco, mensagens e equipamentos de ponto exigem integração de teste e acesso ou equipamento autorizado. O Portal Legado foi exercitado com armazenamento simulado. A prova de publicação em armazenamento real exige ambiente de homologação com objetos próprios.

## Reprodução

Os cenários do coletor interceptam a API e geram `matrix.json` e capturas de tela. Com a prévia compilada na porta usada pela auditoria, execute a opção correspondente ao recorte.

```powershell
$env:MARCELL_UI_PORT = '4494'
$env:MARCELL_UI_SCENARIO = 'sem-cadastros'
node tests/visual/audit-workspace.mjs artifacts/auditoria-ui-local/sem-cadastros
$env:MARCELL_UI_SCENARIO = 'tv-com-fotos'
node tests/visual/audit-workspace.mjs artifacts/auditoria-ui-local/tv
$env:MARCELL_UI_SCENARIO = 'portal-com-foto'
node tests/visual/audit-workspace.mjs artifacts/auditoria-ui-local/portal
```
