# Roteiros de aceitação com usuários do ERP MARCELL

Rodada de 02–03/12/2026. **Aceite humano pendente em todos os roteiros.** Os ensaios foram feitos com o checkout local e dados fictícios. Os participantes operacionais e suas manifestações devem ser registrados na sessão de homologação. [Parecer e critérios](../AUDITORIA-INTEGRADA-ERP.md) · [Matriz de jornadas](qualidade-funcional.md)

## Preparação

O [roteiro da primeira sessão](primeira-sessao-homologacao-20261203.md#sequência-para-a-direção-e-os-operadores) ordena as 26 ocorrências propostas, as funções e os critérios por bloco. A lista nominal e as manifestações são preenchidas na sessão.

Use ambiente de homologação e uma obra, fornecedor, cliente e contas fictícios. Separe perfis e obras com acesso permitido e negado. Reserve a matriz de alçadas, os dispositivos necessários e as versões vigentes dos documentos de teste. A direção designa quem executa e quem responde pelo aceite de cada área. Para a sessão, entregue a tarefa e os insumos. O moderador registra a primeira tentativa sem orientar a sequência. Se houver ajuda, registre em que etapa ela foi necessária e se o participante conseguiu concluir.

O aceite exige resultado relido após reabrir, recortes e vínculos conferidos, permissões verificadas e responsável identificado. Não utilize o ambiente de teste para transmitir uma comunicação externa, realizar pagamentos, usar biometria real ou publicar em produção. Ao simular uma falha, indique se ela aconteceu antes da gravação ou depois que o servidor completou o comando.

| Perfil e tarefa dada ao participante | Insumos | Resultado esperado para conferência após a tarefa |
| --- | --- | --- |
| **Engenharia.** Prepare uma obra de teste para acompanhar o plano. Demonstre qual orçamento a equipe deve usar e o que ocorre quando uma proposta de mudança ainda está em revisão. | Cliente e contrato fictícios, orçamento com versão vigente e rascunho, alçada definida | Obra e contrato ficam vinculados. A versão aprovada continua identificável após reabrir. O planejamento usa a baseline autorizada e conserva o contexto da obra. O acesso restrito à outra obra não permite consultar seus documentos ou alterar a baseline. |
| **Suprimentos.** Atenda a uma necessidade de 10 unidades. Mostre a situação depois que chegaram seis e uma delas precisou ser devolvida. Recupere a confirmação do recebimento após a perda simulada da resposta. | Demanda ligada à obra, fornecedor e item aprováveis, unidade de compra e estoque, documento de devolução fictício | Pedido conserva 10 unidades e registra o recebimento e a devolução aprovados. A movimentação física líquida no estoque é de cinco unidades. A repetição da confirmação conserva uma entrada de seis unidades. O dossiê distingue pedido, entrega física, devolução e eventual nota. |
| **Financeiro.** Demonstre o caminho de uma compra até o fechamento de dois meses, mantendo rastreável a origem de uma baixa parcial, sua conciliação e um ajuste posterior. | Massa no quadro abaixo, documento e extrato fictícios, perfil de equipe financeira e de administrador para aprovação do fechamento | A obrigação, competência, baixas, vínculo bancário, saldo a pagar e memorial recombinam os valores do quadro. Uma sugestão não muda o estado antes da confirmação. O extrato duplicado não cria efeito adicional. O ajuste preserva o histórico. Quem pode consultar DRE e quem pode fechar a competência é verificado com contas distintas. |
| **Direção.** Compare o andamento e a margem de duas obras. Escolha um indicador para explicar de onde veio e apresente um relatório do mesmo período. | Duas obras com execução e margens conhecidas, perfil autorizado e perfil visualizador | O relatório usa os mesmos filtros e explicita o período. O participante identifica competência, caixa e valores corporativos. O PDF ou a exportação conserva a origem e os totais do recorte. Confirme quais dados o perfil visualizador efetivamente pode acessar. |
| **Qualidade e Engenharia.** Registre uma divergência de execução, encaminhe sua avaliação e comprove o estado que permite ou impede liberar a medição. | Serviço fictício, requisito de teste, evidência simulada e perfis definidos | Diário/inspeção conserva obra, data, autor e vínculo. A liberação respeita o critério definido pela área. A correção recebe evidência e revisão. Quando o procedimento de causa e eficácia for externo, o responsável comprova como rastrear esse registro a partir da ocorrência. |
| **Cliente.** Encontre o avanço, um documento liberado e a situação financeira da sua obra. Verifique se a informação continua acessível após revogação e entre em contato pelo canal previsto, em simulação. | Publicação e documentos fictícios, dois clientes em obras diferentes, acesso revogável | Cada sessão mostra seu recorte, sem leitura cruzada. A revogação impede acesso ao conteúdo protegido, inclusive por URL já conhecida. O participante identifica a data do avanço e o canal de dúvida, sem realizar envio externo. |
| **RH e equipe de campo.** Confira um apontamento que foi feito sem internet e sincronizado na volta da conexão. Mostre a lotação e o reflexo da conferência na folha do período. | Aparelho de homologação, horários de teste e duas lotações históricas fictícias | Cada batida aparece uma vez. O painel diferencia captura de lotação e conserva o histórico. O perfil autorizado reabre a folha com o recorte correto. As condições do equipamento e do modo offline ficam registradas. |
| **Administração e TI.** Restabeleça uma cópia de teste e demonstre que uma obra e seus arquivos voltaram acessíveis para as pessoas corretas. | Backup e manifesto de banco e arquivos, armazenamento de teste, perfis autorizado e negado, meta definida pela direção | Hashes, contagens, relações e permissões conferem. Medir a indisponibilidade entre início da restauração e serviço validado, e a perda máxima em relação ao último registro recuperável. Registrar tratamento de dependências e segredos. |

## Massa da sessão financeira

A equipe identifica a natureza de custo direto, obra e data de competência em uma nota fictícia de R$ 1.000,00, emitida em 20/02, com parcelas de R$ 600,00 e R$ 400,00. A primeira vence em 10/03 e recebe baixa de R$ 350,00 em 12/03. O banco registra a saída de R$ 350,00 em 13/03. A segunda vence em 10/04. O extrato de teste começa com R$ 2.000,00 e termina, antes de qualquer outro movimento, em R$ 1.650,00.

| Conferência | Resultado esperado calculado da massa |
| --- | --- |
| Competência de fevereiro | Custo direto de R$ 1.000,00 na obra, caixa de R$ 0,00 ligado à nota. A pagar R$ 1.000,00, sujeito à data de corte da posição selecionada. |
| Baixa, banco e posição de março | Custo dessa nota no mês de R$ 0,00, caixa da baixa de R$ 350,00, saldo da primeira parcela de R$ 250,00 e total da obrigação em aberto de R$ 650,00. O movimento bancário de 13/03 vincula-se à baixa de 12/03. Saldo final da conta R$ 1.650,00. |
| Consulta posterior e repetição | Com o mesmo original e conta, o vínculo e o histórico continuam únicos após recarregar. Um movimento de mesmo valor e data, com outra identidade bancária e evidência própria, permanece distinto. Preserve no relatório a data de corte do saldo. |
| Desfazer vínculo ou estornar | Em competência aberta, use o comando que o caso permitir. Desconciliar apenas desfaz o vínculo bancário quando a baixa existe na origem. Se a baixa criada pelo vínculo precisar ser estornada, a obrigação reabre no valor correspondente e a trilha do estorno permanece. A classificação da nota em fevereiro depende de sua origem e da política de competência. Confira o original, a situação resultante e o termo de autorização. |

A simulação automatizada já verificou outro conjunto independente de recebíveis em duas obras, com baixa parcial, reenvio e estorno persistidos. Ela valida a passagem entre banco e DRE na camada SQL e de projeção. Esta tarefa humana exercita a jornada de contas a pagar e a leitura dos relatórios com os perfis previstos. [Regressão automatizada](../../server/reconciliation-integrity.pglite.test.js)

### Sessão da candidata financeira RC2

Identifique no registro de cada execução o [manifesto da candidata RC2](../../artifacts/candidata-financeira-rc2/versao.json). Use somente dados fictícios, mantenha a integração externa desligada e isole as identidades de cada perfil.

| Tarefa apresentada ao participante | Massa a entregar | Conferência do moderador |
| --- | --- | --- |
| Engenharia e Comercial demonstram qual instrumento e boletim fundamentam a medição. | Contrato de teste R$ 2.500, boletim aprovado de 20/02 com 40%, via original e uma revisão de teste. | Reabertura identifica o mesmo contrato, escopo, versão e boletim. Resultado da obrigação fica em R$ 1.000 em fevereiro, no recorte de teste. |
| Financeiro acompanha uma entrada do planejamento à cobrança, ao banco e ao Portal. | Entrada fictícia de R$ 200, cobrança de 05/03 e extrato de teste. Simular a perda da resposta de uma confirmação. | Previsão fica fora da carteira. A emissão cria R$ 200 a receber e evento de passivo no razão. A baixa única deixa R$ 200 em caixa e receita R$ 0. A visão do cliente não antecipa a cobrança para fevereiro. |
| Contabilidade confere a posição contratual e revisa uma proposta de ajuste. | Contrato fictício de R$ 1.000, aditivo para R$ 1.200 e evidência de 40% reconfirmados na data efetiva. | Para a premissa de ajuste cumulativo, o participante recompõe R$ 480 acumulados e R$ 80 adicionais. Identifica a classificação, a prova exigida e o período. O cálculo isolado não grava lançamento. |
| TI e operador autorizado reabrem um anexo de teste associado à cópia recuperada. | Backup lógico, cópia separada dos bytes do objeto, duas identidades de empresas fictícias e manifesto. | Confirmar SHA-256, versão, relação com a obra e leitura para a identidade permitida. O perfil da outra empresa é recusado. Registrar o procedimento e os tempos de restauração no destino autorizado. |

As tarefas estão preparadas para execução. A prova automatizada não registra participação, aceite ou autorização de operação.

### Sessão da candidata v26

Confirme o manifesto, o endereço protegido e a identificação de homologação antes de iniciar. Use os perfis de RH, Financeiro e Administração separadamente. A sessão usa dados fictícios e mantém o banco, os anexos e a automação de produção fora do exercício.

| Tarefa dada ao participante | Massa | Resultado esperado para o moderador |
| --- | --- | --- |
| RH e Financeiro demonstram o que ainda é devido após a aplicação de um salário antecipado. Acompanham o valor até o pagamento e recuperam a confirmação depois de uma perda de resposta simulada. | Competência julho/2026, R$ 10.000 brutos, R$ 2.000 de encargo próprio fictício, R$ 1.500 de retenções do empregado e R$ 3.000 de adiantamento. Extrato com os dois desembolsos. | R$ 12.000 no resultado de julho. Adiantamento ligado a um único movimento de R$ 3.000 sem nova despesa. R$ 5.500 na carteira por holerite e baixa única de R$ 5.500. Na reabertura, conferir os IDs até o extrato e a posição após a baixa. Retenções e encargos exigem conferência própria por rubrica. |
| Financeiro explica quanto ainda é devido, a quem e com qual documento, após pagar uma nota parcialmente retida. | `withheld-nf`, nota de R$ 100, ISS retido de R$ 5 e saída ao fornecedor de R$ 95. Entregar separadamente comprovante fictício da retenção e, quando houver, guia fictícia. | R$ 100 de custo, R$ 95 de caixa, saldo do fornecedor zero e R$ 5 segregados como ISS retido. Sem guia ou identificação autorizada, o destinatário e o vencimento continuam pendentes. |
| Administração compara a revisão de duas competências e explica quais pendências o fechamento deve considerar. Financeiro identifica uma diferença no extrato. | Julho, nota avulsa inconsistente de agosto e uma pendência anterior para controle. Extrato da conta B1 com `B-PEND` de R$ 10. | A nota de agosto isolada fica no recorte de agosto. Pendência anterior ou vinculada aos fatos do período fica em revisão. O movimento de R$ 10 permanece localizável na conta e na data originais, sem lançamento de resultado. |

Os resultados acima são critérios da sessão. Registrar separadamente a tentativa, o resultado observado e a manifestação de cada responsável sobre a candidata efetivamente exercitada.

## Registro de resultado

Preencha uma linha por participante e tentativa. Se houver divergência, anexe evidência sanitizada, identifique o estado persistido e registre o tratamento. Obtenha a manifestação de aceite do responsável sobre a mesma versão e recorte exercitados.

| Data, ambiente e versão | Perfil e responsável | Roteiro e resultado esperado | Resultado observado e evidência | Ajuda ou erro | Tempo | Conclusão e manifestação |
| --- | --- | --- | --- | --- | --- | --- |
| Pendente | Engenharia | Obra, orçamento e plano | A observar | A registrar | A medir | Pendente |
| Pendente | Suprimentos | Aquisição e estoque | A observar | A registrar | A medir | Pendente |
| Pendente | Financeiro | Origem, baixa, banco e DRE | A observar | A registrar | A medir | Pendente |
| Pendente | Direção | Indicador e relatório | A observar | A registrar | A medir | Pendente |
| Pendente | Qualidade | Ocorrência, inspeção e autorização | A observar | A registrar | A medir | Pendente |
| Pendente | Cliente | Publicação e escopo de acesso | A observar | A registrar | A medir | Pendente |
| Pendente | RH e Campo | Ponto, lotação e folha | A observar | A registrar | A medir | Pendente |
| Pendente | Administração e TI | Continuidade e permissões | A observar | A registrar | A medir | Pendente |
