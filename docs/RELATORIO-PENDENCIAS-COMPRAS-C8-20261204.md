# Compras C8 | Pendências para decisão

04/12/2026 · Implementação e conferência locais

## Recorte implementado

A entrada assistida lê texto colado, três colunas de planilha ou um TXT UTF-8 de até 6.000 caracteres, com até 30 linhas preenchidas. O operador confere o insumo, seleciona a linha que quer aproveitar e confirma obra e data no formulário. Linhas incompletas ficam visíveis na revisão. Quando dois itens do catálogo coincidem por descrição e unidade, o operador escolhe pelo código. Um item novo exige uma escolha explícita e entra no catálogo durante o comando de formalização.

O texto original e as linhas escolhidas acompanham a solicitação registrada. Ao reapresentar o mesmo texto em uma obra, uma solicitação ativa equivalente pode ser reaberta. A comparação considera as mesmas quebras de linha, Unicode e margens do texto. O servidor verifica a duplicidade na gravação. Uma resposta perdida pode ser retomada da ficha ou, no mesmo navegador, em **Retomar trabalho salvo**, com a mesma identidade do comando.

## Decisões do C8

| Prioridade e responsáveis sugeridos | Decisão necessária | Critério para liberar |
| --- | --- | --- |
| Antes de homologar com dados reais · Compras e responsável pelo tratamento de dados | Quem pode consultar o texto de origem, por quanto tempo ele deve ficar disponível e como atender expurgo, correção e auditoria. Decidir também o tratamento de cópias de confirmação neste navegador. | Aplicar a política a um texto com dado pessoal fictício, conferir acesso por perfil e obra, e comprovar o expurgo sem perder o vínculo da solicitação. |
| Antes de ampliar identidade · Compras e Engenharia | Tratar o mesmo texto usado legitimamente em outra entrega na mesma obra. Definir se nova data, identificador de conversa ou autorização do responsável diferencia a demanda. A regra local usa texto e obra enquanto houver uma solicitação ativa. | Distinguir reenvio, nova necessidade e substituição de solicitação cancelada. Registrar o motivo de qualquer exceção autorizada. |
| Antes de ampliar o piloto · Compras e Engenharia | Definir quem revisa insumos novos, quais equivalências de unidades podem ser cadastradas e quando a etapa orçamentária é obrigatória para a entrada. | Conferir um caso com dois itens homônimos, outro com unidade de compra diferente e um terceiro com etapa em revisão. Cada vínculo deve ser rastreável ao cadastro ou orçamento de origem. |
| Antes de ampliar documentos · Compras e Financeiro | Definir se PDF, imagem, áudio ou planilha completa entram na fila assistida, e quando um documento sugere solicitação, cotação ou vínculo fiscal existente. NF-e mantém seu importador atual. Definir quais chaves documentais identificam cada formato. | Importar duas vezes o mesmo documento, um arquivo ilegível e um documento de outra obra. Demonstrar revisão humana, destino explícito e preservação do fluxo fiscal. |
| Antes de ativar canal externo · Administração, Compras e responsável pelo tratamento de dados | Aprovar canal e conta, leitura de mensagens, provedores permitidos para OCR ou IA, armazenamento de anexos, responsáveis pelo atendimento e tratamento de indisponibilidade. A leitura TXT deste C8 roda no navegador. O ERP já oferece análise explícita de texto livre e print com a IA configurada. | Validar autorização por obra, origem, retenção, trilha de leitura, fila de falhas, retentativa e desligamento do canal em ambiente isolado. |
| Antes do C9 · Administração e operadores | Definir empresa e obras piloto, responsáveis pelo aceite e pelo suporte, volume de amostras e procedimento para suspender a funcionalidade. | Homologar texto válido, ambiguidade, rejeição, duplicidade, obra sem acesso e perda de resposta. Compras, Almoxarifado e Financeiro devem reconciliar pedido, estoque, nota e DRE por competência. |

## Dependências financeiras de outras etapas

- **C6.** Decidir quando é cabível reembolso e qual documento dá origem a nova taxa ou classificação administrativa automática. O aceite deve comprovar o vínculo com o custo já reconhecido e a baixa pelo pagador real.
- **C7.** Definir o critério de frete, desconto e gastos comuns, o destino do centavo residual, a alçada sobre o total negociado e o tratamento de entrega ou documento fiscal compartilhado.

## Prova local no DRE

A amostra fictícia formalizou sete unidades em cada uma de duas obras, com as aprovações de origem e efeito zero em estoque, compromisso, caixa e DRE nessa etapa. O pedido confirmado na obra A gerou compromisso de R$ 210,00. A nota posterior reconheceu R$ 210,00 na obra A em novembro. A outra obra e a obra de controle ficaram com R$ 0,00 do cenário. O teste também recusou uma solicitação em outra obra, uma origem repetida na mesma obra e o vínculo com um insumo inativado. [Teste integrado](../server/procurement-financial-facts.test.js) · [Roteiro do C8](ROTEIRO-IMPLEMENTACAO-COMPRAS-MARCELL.md#c8--entrada-assistida)
