# Compras e DRE das obras

**Relatório de oportunidades · 04/12/2026**

O caminho a preservar é **origem identificada → obra e etapa → fato financeiro → competência → memorial do DRE**. A maior oportunidade é torná-lo conferível nos dois sentidos para cada tipo de custo, inclusive quando pedido, nota, medição e baixa convivem no mesmo processo. O ERP já tem um razão comum, uma projeção por obra e as consultas de Compras entregues entre C0 e C5. Esta avaliação usa o checkout local e dados de teste. A frequência e o valor das ocorrências em obras reais dependem de homologação com uma base autorizada.

## Onde cada etapa entra no DRE

| Origem | O que a obra pode conferir | Efeito financeiro vigente |
| --- | --- | --- |
| Orçamento de controle, solicitação e cotação | Versão, item, etapa, quantidade, unidade e origem da decisão. | Referência e previsão. A decisão comercial por si só não reconhece custo nem movimenta o caixa. |
| Contrato de fornecimento e pedido emitido | Contrato e item vinculados, saldo em quantidade, preço e obra do pedido. | O contrato estabelece condições. O pedido vivo compõe o compromisso. O saldo ainda a faturar desconta a parcela reconhecida. |
| Recebimento físico | Pedido, item e recebimento ligados à entrada pela identidade de origem. Conversão de embalagem para a unidade do estoque. | Entrada física e atualização do saldo de entrega. Receber ou consumir o material não deve replicar o custo da nota. |
| Nota fiscal de compra | Documento, pedido, valor, competência, obra e, quando existente, rateio. | A nota reconhecível alimenta o custo e a obrigação. Os rateios distribuem o mesmo valor entre obras. Divergência de itens ou falta de vínculo pede conferência na origem. |
| Contrato de serviço e medição de terceiro | Valor contratado, medição, etapa contratual, aprovação, nota vinculada, principal e garantia. | A medição reconhecida alimenta o custo pelo valor bruto. Principal e garantia dividem a obrigação. A nota vinculada e a liberação da garantia preservam o custo original. |
| Baixa e conciliação | Obrigação ou garantia de origem, data, pagador, valor bruto, líquido, comprovante e extrato, conforme o registro e a permissão. | Baixas reduzem o saldo. O caixa segue a data da saída registrada. O pagamento espelhado na nota e na medição deve ser contado uma única vez. |
| Fechamento mensal | Competência, versão salva e documento de origem. | A posição fechada usa o snapshot quando disponível. O memorial de navegação usa a base carregada e deve indicar essa referência. Variações entre as duas fontes merecem revisão explícita. |

Fontes do repositório. [Razão financeiro](../src/domains/financeiro/ledger.js) · [Posição de compras](../src/domains/compras/purchase-position.js) · [Posição de contratos](../src/domains/compras/service-contract-position.js) · [API do DRE](../api/data.js)

## Oportunidades priorizadas

| Prioridade | Oportunidade e ação | Critério de aceite por obra |
| --- | --- | --- |
| Alta | **Apropriação rastreável.** Conferir a cadeia obra → versão do orçamento → etapa → item por IDs. Dar uma fila única a notas e medições com obra ausente, etapa indisponível ou rateio divergente. | A soma dos rateios fecha com o documento até o centavo. Itens pendentes ficam identificados. Uma obra não vê ou absorve documentos de outra. |
| Alta | **Homologação da unicidade.** Exercitar a mesma compra ou medição com nota vinculada, baixa parcial, comprovante e extrato. Incluir reenvio, estorno e correção em competência fechada. | Um fato de custo na obra e competência corretas. Cada baixa confirmada altera o saldo uma vez. Caixa confere pelo pagamento e o estorno preserva a referência original. |
| Alta | **Reconciliação de competência fechada.** Dar visibilidade, no memorial, à fonte e à data da posição consultada. Comparar snapshot fechado e posição corrente por identidade de origem. | O total apresentado fecha com a fonte indicada. Cada diferença fica explicada por documento, obra, competência e evento, com o procedimento de revisão existente. |
| Média | **Previsão sem sobreposição.** Confrontar saldo orçamentário, pedido a faturar, escopo contratado ainda não medido e custo realizado. Reusar os vínculos explícitos de escopo quando pedido e contrato representam o mesmo serviço. | Se o contrato, o pedido e a medição descrevem o mesmo escopo, a previsão não soma as três bases. Quando a etapa ou o escopo forem incertos, a revisão fica pendente. |
| Média | **Agenda de retenções e pagamentos.** Mostrar garantia retida, liberada e paga, tributo identificado, líquido, pagador e documento por obra. Continuar a política de compras administrativas e do pagador no C6. | A medição bruta corresponde ao DRE. As obrigações fecham com a separação entre principal e garantia. Movimentos de terceiros e caixa próprio seguem a origem comprovada. |
| Média | **Cobertura de evidência.** Medir quantas origens têm identificação de documento, obra, competência, etapa e, quando aplicável, extrato. Mostrar numerador, denominador e idade das pendências. | O indicador abre a lista que o explica. A medição de cobertura evita expor comprovantes a perfis sem acesso. |
| Aplicado localmente em parte | **Negociação entre obras.** A consulta compara propostas completas por insumo com custos e alçada por cotação. Distribuição de valores comuns e aprovação pelo agregado dependem de decisão. | A amostra confirmou os centavos de cada cotação, o compromisso por pedido e o custo por obra e competência. |

## Casos de referência para homologação local

- **Materiais.** O caso C0 parte de R$ 1.000 de pedido e recebe 60 de 100 unidades. A nota registra R$ 600 de custo em novembro. Uma baixa de R$ 300 em dezembro reduz o saldo para R$ 300 e aparece no caixa de dezembro, com R$ 0 de novo custo nesse mês. [Teste do caso C0](../server/procurement-financial-facts.test.js)
- **Serviço com garantia.** O caso do C5 parte de R$ 500 medidos em setembro. O principal é R$ 450 e a garantia, R$ 50. Uma baixa de R$ 200 em outubro deixa R$ 250 de principal e R$ 50 de garantia. O DRE reconhece R$ 500 em setembro e o caixa registra R$ 200 em outubro. [Teste de posição do contrato](../src/domains/compras/service-contract-position.test.js)
- **Retenção e evidência.** A suíte existente verifica a liberação por condição e evidência, o pagamento do líquido e da garantia e o bloqueio de alterações após baixa. A referência do documento de serviço espelhado preserva um único custo. [Testes de garantia](../src/domains/financeiro/technical-retention.test.js) · [Testes de vínculo de terceiros](../src/domains/financeiro/third-party-link-integrity.test.js)

## Sequência de execução

1. **Compras e engenharia:** conferir a amostra por obra, etapa e identidade nos fluxos de materiais e serviços. Registrar as pendências pela origem em que podem ser corrigidas.
2. **Financeiro e controladoria:** reconciliar o custo por competência, a obrigação na data de referência e o caixa em intervalo de pagamento. Testar o mesmo conjunto em dois meses, com duas obras e com uma delas fora do acesso do operador.
3. **C6 e C7.** Classificação administrativa, pagador e comparação de propostas entre obras foram verificados localmente. Reembolso, taxa, valores compartilhados e alçada pelo agregado aguardam decisão.
4. **C9:** exigir reconciliação explicada até o centavo na amostra, trilha das exceções e retorno ao módulo de origem antes de liberar cada onda. Acompanhar cobertura de vínculos, divergências abertas, diferenças por competência e baixas sem prova de conciliação.

## Oportunidades aplicadas no checkout local

| Oportunidade | Entrega e limite |
| --- | --- |
| Reconciliação do fechamento | Em **DRE obras → detalhamento de custos da obra e mês → Conferir notas e medições com o fechamento**, o servidor compara notas e medições pelo identificador do evento, da origem, da obra e da competência. A pessoa vê os valores das duas bases, a diferença por evento e a data do fechamento. Quando o histórico antigo carece desses detalhes, a tela informa a indisponibilidade da comparação e mostra o razão atual. Os totais do DRE e o fechamento são preservados. |
| Apropriação rastreável | A nova consulta mostra a etapa de rateio da nota quando há vínculo explícito no orçamento de controle da mesma obra. Na medição, reaproveita a validação das ligações com as etapas e identifica valores sem base integral. A mesma seção apresenta pendências de rateio, vínculo nota–medição e origem com obra ausente quando a relação explícita com o pedido ou contrato permite identificar a obra responsável pela conferência. Continua pendente a fila operacional transversal para registros sem qualquer vínculo. |
| Unicidade e segurança | A homologação local compara documentos e medições sem agregar dados de outra obra, usa baixas e retenções do razão existente e cobre proteção de competências fechadas. A nova consulta passa pelas permissões do servidor e devolve somente os campos de conferência, sem anexos ou comprovantes. As divergências são apresentadas para revisão na origem. |

A previsão por vínculo explícito já dispõe de casos de proteção contra sobreposição. A rodada local revalidou 38 testes de previsão de serviços, posição de compromissos, controle de custos e caixa por obra. A ampliação da previsão, da agenda de retenções e da cobertura além de notas e medições segue no roteiro, assim como a política de pagador. A negociação entre obras depende da decisão de rateio e alçada. A próxima homologação com dados reais deve confirmar quanto das diferenças decorre de ausência de histórico, vínculos pendentes ou alterações nas fontes. [Previsão de serviços](../src/domains/financeiro/service-forecast.test.js) · [Compromissos por obra](../src/domains/financeiro/work-commitments.test.js)

### Classificação administrativa e pagador no C6

Compras abre a consulta de despesas operacionais do DRE da empresa para perfis autorizados. A consulta reutiliza categoria, centro de custo e registro administrativo existentes. O retorno recupera a obra e a aba de Compras. A baixa exibe o efeito da origem escolhida antes do envio. Uma nota pode sugerir o pagador previsto apenas quando o vínculo identifica o pedido da mesma obra. O painel da compra discrimina a saída bancária da empresa, a saída no caixa da obra e a liquidação direta pelo cliente. [Taxonomia](../src/domains/dre/expense-taxonomy.js) · [Diálogo de pagamento](../src/features/financeiro/PaymentDialog.jsx) · [Razão](../src/domains/financeiro/ledger.js)

Na amostra local, a nota de R$ 1.000,00 ficou em outubro na obra A e a obra B ficou sem esse custo. Em novembro as baixas de R$ 300,00 pela empresa, R$ 200,00 pela obra e R$ 100,00 pelo cliente deixaram R$ 400,00 a pagar. As saídas próprias somaram R$ 500,00. A despesa administrativa de R$ 80,00, em Engenharia / apoio, ficou no DRE da empresa. O cenário executa os comandos operacionais, o razão e a projeção. [Teste com a amostra](../server/procurement-financial-facts.test.js)

Ficam pendentes as regras de reembolso, de geração própria de taxa e de classificação automática de documentos de Compras como despesas da empresa. A taxa existente sobre despesas da obra segue a configuração vigente. [Base da taxa no DRE](../src/domains/dre/calculations.js)

[Roteiro de implementação e resultados de validação](ROTEIRO-IMPLEMENTACAO-COMPRAS-MARCELL.md)
