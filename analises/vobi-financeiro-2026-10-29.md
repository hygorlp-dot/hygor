# Vobi × MARCELL — análise do financeiro

Data: 29/10/2026. Objetivo: melhorar clareza, rastreabilidade e eficiência operacional do MARCELL.

## Escopo e confiabilidade

Inspeção somente de leitura da conta autenticada na Vobi: resumo, despesas, receitas, formulário de despesa, detalhes de parcela, contas, extratos, fila de conciliação, DRE gerencial e fluxo diário. Foram observados estados de desktop e viewport estreito. Formulários foram fechados sem salvar. Nenhum pagamento ou lançamento foi alterado.

Comparação com o código do MARCELL, incluindo a referência origin/main consultada e as alterações recentes de memorial mensal e comparação de valores na conciliação. A avaliação do MARCELL nesta etapa é de implementação, não um teste completo de usabilidade em produção. Não foram medidos tempos de resposta nem auditados saldos das empresas.

Recursos de IA, captura automática de notas e integrações bancárias descritos na documentação não foram ativados nem validados de ponta a ponta. A entrada NF-e recebidas abriu um diálogo incorporado, sem permitir concluir o fluxo nesta inspeção. Não se presume equivalência entre funcionalidades anunciadas e disponíveis no plano da conta.

## Diagnóstico

A vantagem mais aproveitável da Vobi é a organização da rotina: situação financeira → lista filtrada → parcela → documento e ação. O MARCELL já dispõe de capacidades importantes para obras. A maior oportunidade é tornar essas capacidades fáceis de descobrir, manter o contexto entre telas e melhorar a previsão de caixa.

Não recomendo uma substituição geral da interface nem copiar regras de cálculo da concorrente. Recomendo evoluir a camada de navegação e informação sobre os cálculos canônicos existentes.

## Comparação e oportunidades

| Área | Evidência na Vobi | Situação encontrada no MARCELL | Melhoria recomendada |
|---|---|---|---|
| Rotina diária | Abas vencidos, vence hoje, a vencer e pagos/recebidos; quantidade e valor | Central com fila, vencidas, autorizadas, conferência, sem nota, conciliar e pagas | Acrescentar hoje e próximos 7 dias; cartões abrirem exatamente a lista que forma o total |
| Filtros | Base de data explicitada, projeto, conta, categoria, contraparte e outros | Obra/mês/ano no panorama; módulos possuem estados próprios | Contexto compartilhado e visível; identificar competência, vencimento e pagamento |
| Detalhamento | Drawer da parcela com datas, conta, contraparte e documentos | Memorial anual/mensal, central fiscal e pagamento com documentos | Detalhe comum acessível de qualquer indicador, extrato ou relatório |
| Caixa | Fluxo diário com receitas, despesas, saldo e conta selecionável | Histórico e projeção mensal com premissas gerais | Agenda por vencimentos, saldo diário, menor saldo e cenários separados |
| Conciliação | Importado e lançamento lado a lado; sugestões, busca e criação | Já há comparação, evidências, vínculos múltiplos/parciais e rateios | Melhorar fila de exceções e ligação com nota/obra; reaproveitar o motor atual |
| Documentos | Anexos e importação XML na rotina de despesas; IA anunciada | Central fiscal, documentos no Drive, análise assistida e aprovação | Unificar entrada e revisão, mostrar documento ao lado dos campos e pendências |
| DRE | Matriz anual e grupos expansíveis | Memorial detalhado e fechamento histórico | Cobertura dos dados, pendências de classificação e navegação consistente até a origem |
| Orçamento | Documentação relaciona despesa à estrutura do orçamento | Já existe orçado × comprometido × recebido e sem apropriação em compras | Conectar essa base ao custo incorrido e ao pago; explicitar diferenças de conceito |

## Prioridades propostas

### P0 — coerência do contexto financeiro

No código consultado, a visão financeira seleciona obra, mês e ano, mas incorpora `FluxoCaixa` passando apenas `data`. O componente usa a data atual e seu próprio horizonte. Assim, elementos vizinhos podem ter escopos distintos sem uma separação suficientemente forte.

Ação: definir um contexto de consulta que contenha obra, período, conta e base temporal. Cada bloco deve herdar o contexto aplicável ou declarar sua exceção junto ao título. Projeções futuras podem legitimamente usar outra janela, mas precisam mostrar isso explicitamente.

Critérios: trocar a obra não deixa gráfico global apresentado como pertencente à obra; voltar de um lançamento preserva filtros; exportação informa escopo e base temporal; cartão e lista usam a mesma seleção canônica. Esforço relativo: médio.

### P1 — painel que responda “o que preciso resolver hoje?”

Primeira faixa: pagar hoje, receber hoje, vencidos e conciliações pendentes. Cada item exibe quantidade, valor e acesso à lista. Segunda faixa: aprovações pendentes, documentos ausentes, itens sem obra/etapa/categoria e possíveis duplicidades. Separar pendência impeditiva de alerta informativo.

A fila principal deve aparecer antes de gráficos extensos. A Vobi é boa referência para as abas operacionais, mas seu gráfico de despesas ocupou grande parte da primeira tela; esse padrão não deve ser reproduzido no trabalho diário.

Critérios: totais correspondem à lista; estados vazios explicam ausência de itens; permissão controla ações, não apenas visibilidade; filtros hoje/7 dias respeitam fuso e saldo residual. Esforço: médio.

### P1 — memorial universal do lançamento

Expandir o conceito já entregue no DRE para a visão financeira, pagamentos, recebimentos, extrato e orçamento. Um painel lateral no desktop e uma tela completa no celular preservam contexto sem empilhar modais.

Conteúdo recomendado:

- Identificação: descrição, fornecedor/cliente, documento, obra e etapa, categoria, responsável e origem.
- Datas separadas: emissão, competência, vencimento, pagamento e conciliação.
- Valores separados: original, retenções, desconto, juros, pago/recebido, saldo e rateios.
- Documentos: nota fiscal, XML quando disponível, boleto, contrato/pedido e comprovantes, com nomes legíveis.
- Relações: orçamento → pedido → recebimento → nota → parcela → pagamento → movimento bancário, mostrando apenas relações existentes.
- Histórico: criação, alterações, aprovação, liquidação e vínculo bancário, com autor e data quando registrados.

Não transformar cada relação em um novo lançamento. Um documento pode ter várias parcelas, um pagamento pode liquidar vários títulos e um título pode ter liquidações parciais. Identificadores de origem precisam permanecer estáveis.

Critérios: detalhe reproduz o valor selecionado; arquivos ausentes são declarados; links respeitam acesso; retorno conserva posição; períodos fechados preservam o memorial histórico disponível. Esforço: médio a alto.

### P1 — caixa previsto por compromissos reais

O `FluxoCaixa` atual estima mão de obra com 82% de presença e terceiros com 4,3 semanas/mês. Essas premissas estão informadas no componente, mas não substituem uma agenda de liquidez por vencimentos.

Criar visão de 7/30/60/90 dias com saldo inicial datado, entradas e saídas previstas dos títulos, pagamentos parciais e saldo acumulado. Mostrar menor saldo previsto e a data em que ocorre. Separar saldo conciliado, saldo registrado e estimativas para não conferir a mesma confiança a fontes diferentes.

Manter cenários como camada adicional: atraso de recebimento, nova compra ou antecipação. A simulação não grava a movimentação. Atrasados precisam de regra explícita de previsão, sem desaparecer por estarem fora da janela nem serem considerados recebimentos garantidos.

Critérios: uma parcela paga não permanece integralmente no futuro; transferência entre contas próprias não infla o consolidado; pagamento direto do cliente não entra no caixa da empresa; estimativas e títulos não duplicam o mesmo compromisso. Esforço: alto, dependente da cobertura dos títulos.

### P1 — conciliação orientada às exceções

Preservar o motor existente e as melhorias recentes de comparação de valores. Organizar a fila por: correspondência provável, divergência de valor, divergência de contraparte, possível duplicidade e sem candidato. Exibir razões da sugestão e o valor ainda não vinculado.

Conta selecionada, data da última importação e quantidade/valor pendentes devem ficar próximos. Documento, obra e lançamento precisam ser acessíveis sem abandonar a revisão. Diferenciar conferência manual de vínculo bancário efetivamente registrado, após confirmar as fontes desses estados na implementação.

Critérios: saldo parcial visível; nenhuma sugestão apresentada como confirmação; voltar mantém a fila; erros preservam o trabalho; confirmação não duplica custo já reconhecido no DRE. Esforço: médio.

### P2 — central de documentos e pendências

O MARCELL já tem central fiscal e análise assistida. A evolução deve reunir documentos recebidos, dados extraídos, associação a pedido/obra e pendências numa fila comum. Documento original ao lado dos campos reduz alternância de janelas.

IA deve propor campos e explicar incerteza; a revisão confirma o registro. Identificar duplicidade por chave fiscal e por combinação de fornecedor, valor e data. Aproveitar cadastros existentes antes de criar novos. Integrações adicionais de captura só devem ser priorizadas depois de medir o volume e a origem dos documentos.

Critérios: campo extraído distinguível de campo confirmado; alteração fica rastreável; reprocessamento não duplica; arquivo continua acessível no memorial. Esforço: médio para UX; alto para novas integrações.

### P2 — custo completo por obra e etapa

Reaproveitar `budget-tracking.js`, que já calcula orçado, comprometido, recebido e valores sem apropriação. Integrar sua leitura aos fatos financeiros, evitando um segundo cálculo independente.

Apresentar conceitos separadamente: orçamento aprovado, compromisso contratado, recebimento físico, custo incorrido, pagamento e estimativa para concluir. “Realizado” sozinho é ambíguo. Uma compra entregue pode estar sem pagamento; um adiantamento pago pode estar sem entrega.

Abrir cada valor em seus itens. Exibir sem apropriação como pendência explícita. Comparar custos em bases compatíveis, distinguindo orçamento de custo e preço com margem/BDI. Esforço: alto.

### P2 — confiança nos relatórios

Junto ao DRE, informar competência, fechamento, atualização e pendências que podem afetar completude. A documentação da Vobi informa que itens sem categoria podem ficar fora de seu DRE; isso inspira uma checagem de cobertura no MARCELL, não prova o mesmo comportamento no nosso sistema.

Mostrar quantidade e valor pendentes quando calculáveis, com acesso à correção. Separar “sem movimento” de “dados não disponíveis”. Totais e margens podem oferecer explicação da fórmula e detalhamento apropriado. Esforço: médio.

## Direção de layout

Manter identidade visual do MARCELL. Fundo discreto, boa hierarquia tipográfica, valores alinhados à direita e dígitos tabulares. Cor deve comunicar situação com texto/ícone, sem depender apenas de vermelho e verde. Reservar destaque de marca para ação principal e navegação ativa.

Ordem sugerida da tela: título e contexto → indicadores acionáveis → fila e filtros → análise expansível. Bancos e contas em bloco compacto com opção de expandir. No celular, prioridades operacionais precedem a lista completa de contas.

Tabela desktop: vencimento, descrição/contraparte, obra, saldo, situação e ação contextual. Colunas opcionais para competência, conta, categoria e documento. Cabeçalho fixo, ordenação clara e busca por número da nota, fornecedor, descrição e obra. No celular, cartões enxutos com valor, vencimento, contraparte e uma ação principal.

Densidade deve ser ajustada ao trabalho: menos espaço decorativo na fila, mais espaço no documento e na conferência. Ações irreversíveis não ficam misturadas a atalhos de navegação. Teclado, foco visível, rótulos acessíveis e retorno ao item de origem fazem parte da aceitação.

## Organização sugerida do financeiro

1. Hoje: tarefas e exceções.
2. Pagar e receber: títulos, parcelas e agenda.
3. Caixa e bancos: saldos, extratos, previsão e conciliação.
4. Documentos: entrada, conferência e vínculo fiscal.
5. Resultados: DRE, obras e orçamento.
6. Fechamento: pendências, conferências e histórico fechado.

Essa é uma organização conceitual; pode ser aplicada às abas existentes, sem ampliar desnecessariamente o menu lateral. O acesso à mesma entidade deve reutilizar o mesmo detalhe.

## Sequência e métricas

**Primeira entrega:** contexto consistente, indicadores clicáveis, hoje/7 dias e detalhe compartilhado nos fluxos principais. **Segunda:** caixa por títulos e fila de conciliação/documentos. **Terceira:** visão integrada por etapa, cenários e integrações justificadas pelo volume.

Medir antes e depois com tarefas representativas: localizar a nota de um valor do DRE; identificar o que vence hoje; conferir uma divergência bancária; lançar documento já existente; descobrir quando o caixa fica insuficiente. Acompanhar tempo por tarefa, cliques, erros, duplicidades, pendências sem classificação e duração do fechamento. Não há ganho percentual medido nesta análise.

Para desempenho, medir renderização e consulta em volumes reais antes de otimizar. Paginação/virtualização de filas e seletores memoizados podem ajudar, mas esta inspeção não comprova lentidão em produção.

## Evidências técnicas consultadas

- `src/LegacyApp.jsx`: `Financeiro`, `CentralPagamentosFinanceiro`, `CentralFiscal`, `FluxoCaixa`; filtros, documentos, aprovações e premissas de projeção.
- `src/features/financeiro/FinancialOverviewMetrics.jsx`: separação entre competência, caixa e obrigações; cartões de indicadores.
- `src/features/financeiro/DreMemorial.jsx` e `MonthlyDreMemorial.jsx`: detalhamento já disponível para reutilização.
- `src/features/conciliacao/ConciliacaoView.jsx` e `ReconciliationReview.jsx`: contas, importação, candidatos, diferenças e vínculos.
- `src/domains/compras/budget-tracking.js`: base existente de controle por etapa.

## Fontes oficiais da Vobi

- [Central de ajuda financeira](https://ajuda.vobi.com.br/pt-br/collections/3638007-gestao-financeira).
- [Conciliação bancária](https://ajuda.vobi.com.br/pt-br/articles/8632074-como-utilizar-a-conciliacao-bancaria-na-vobi): documentação de importação, sugestões e vínculos.
- [DRE gerencial](https://ajuda.vobi.com.br/pt-br/articles/9641347-como-analisar-os-resultados-da-sua-empresa-com-o-dre-gerencial): base temporal e classificação dos lançamentos.
- [Orçado × realizado](https://ajuda.vobi.com.br/pt-br/articles/8837723-como-utilizar-o-relatorio-orcado-x-realizado-para-o-sucesso-de-suas-obras): apropriação no orçamento e consulta de origens.
- [Rateio entre projetos](https://ajuda.vobi.com.br/pt-br/articles/10134458-como-lancar-despesas-rateadas-entre-projetos-na-vobi): distribuição de despesas.
- [Agente de IA financeiro](https://ajuda.vobi.com.br/pt-br/articles/12691800-agente-de-ia-financeiro-da-vobi-sua-rotina-no-piloto-automatico): canais de captura e revisão anunciados; desempenho e disponibilidade não testados.

As recomendações são propostas para o MARCELL, não afirmações de que a Vobi implementa todos os comportamentos descritos acima.
