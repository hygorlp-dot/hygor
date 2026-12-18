# Roteiro de implementação de Compras do MARCELL
Versão de 04/12/2026 · plano local de implementação elaborado com ECC Blueprint e Deployment Patterns

O objetivo é ligar orçamento e planejamento a solicitação, cotação, pedido, recebimento, documento fiscal e pagamento pelos identificadores existentes. A primeira entrega utilizável cobre uma obra de ponta a ponta, com origem reabrível e efeitos conferidos em Estoque, Financeiro e DRE. Contratos, compras administrativas, agrupamento entre obras e entrada assistida avançam em entregas próprias. [Análise funcional e evidências de origem](ANALISE-VOBI-COMPRAS-MARCELL-20261204.md)

## Ordem das entregas

| Entrega | Dependência | Resultado esperado |
| --- | --- | --- |
| C0 · Base verificável | Início | Mapa dos campos e consumidores, dados de teste e números de referência por obra e competência. |
| C1 · Origem e dossiê | C0 | Preparar solicitação pelo orçamento e retomar a origem pelo dossiê. |
| C2 · Cotação, aprovação e pedido | C1 | Comparar ofertas, escolher por saldo e emitir pedidos recuperáveis por fornecedor. |
| C3 · Recebimento, NF e pagamento | C2 | Conferir saldo de entrega, estoque, documento, título e baixa por origem. |
| C4 · Panorama e histórico | C2 e C3 | Comparar quantidades e bases de valor com os documentos que explicam cada número. |
| C5 · Contratos e medições | C0 e C3 | Reabrir contrato, medição, retenção e título a partir de Compras. |
| C6 · Compras administrativas e pagador | C3 e política financeira aprovada | Classificar centro de custo e responsabilidade de pagamento. Liberar reembolso ou taxa apenas onde a política já estiver decidida. |
| C7 · Agrupamento entre obras | C2, C3, C4. Valores globais e alçada conjunta aguardam decisão. | Comparar e negociar mantendo quantidade, permissão e apropriação por obra. |
| C8 · Entrada assistida | C1 e C2 | Revisar mensagens e documentos antes de gravar. Canal externo depende de decisão própria. |
| C9 · Homologação e implantação | C0 a C4 para a primeira entrega. C5 a C8 passam novamente ao entrarem em cada onda. | Liberar por empresa e obra, com reconciliação, observabilidade e reversão testadas. |

C4, C5 e C8 admitem trabalho independente quando seus pré-requisitos estão concluídos. Antes de mudanças simultâneas, verificar o diff real e coordenar arquivos compartilhados como `api/data.js`, `LegacyApp.jsx`, a ajuda e o manual. Integrar as edições desses arquivos em sequência. Uma etapa pode ser dividida em alterações menores desde que cada uma preserve o contrato de integração e tenha evidência própria.

## Critérios obrigatórios em cada entrega

### UI/UX e ajuda

1. Antes de desenhar, ler `AGENTS.md`, `DESIGN.md`, `docs/PADRAO-INTERFACE.md` e `docs/REGRAS-UX-UI.md`. Aplicar MARCELL UI/UX Guardian, Impeccable e shadcn. Se a skill shadcn estiver indisponível, consultar a documentação oficial e `components.json` conforme a regra do repositório. Usar UI/UX Pro Max e Web Design Guidelines nos pontos indicados pelo guardião.
2. Usar componentes, temas, tokens e textos compartilhados. Uma ação principal por tela, uma faixa de indicadores quando houver indicadores, cor semântica para desvios e exclusão no menu de ações. Tratar palavras de negócio como rótulos e preservar os códigos persistidos. Não aumentar a baseline de design para liberar a etapa.
3. Registrar antes e depois com Playwright, axe e teclado, nos temas **MARCELL Preciso e MARCELL Noite**, em **1440 × 900 e 390 × 844**. Quando a base compartilhada mudar, conferir consumidores representativos nos tamanhos e zoom do padrão. Revisar crítica Impeccable sem queda da nota e verificar impressão/PDF quando afetados.
4. Testar os estados que a mudança alcança, como vazio, carregamento, erro, edição, confirmação e sucesso. Conferir o foco ao abrir e fechar diálogo, incluindo retorno ao botão do menu quando o item é desmontado. Em tabelas editáveis, usar rolagem local acessível e alcançar a última coluna com teclado. Em campos lado a lado, testar rótulo longo, erro em um campo e empilhamento móvel. Medir os controles equivalentes conforme a tolerância de 1 CSS px do eixo comum e alvo de toque de 44 px previstos no padrão.
5. Reabrir registros gravados e seguir ao módulo consumidor. Simular resposta perdida, conferir o comando original ou impedir repetição até a conferência. Atualizar `src/features/help/help-content.js` e, quando o fluxo exigir, `useHelpTopic`. Atualizar a data de revisão, gerar o manual e conferir a sincronização. Quando as instruções ao usuário continuarem válidas, registrar a revisão e o motivo. [Padrão de interface](PADRAO-INTERFACE.md) · [Ajuda](../src/features/help/help-content.js)

### Dados, permissões e DRE

1. Antes de criar campo, seguir tela → API → comando → persistência → consumidor. Registrar fonte, identidade, unidade, versão, dono do dado e forma de exclusão ou reversão. Reusar as fontes existentes. Vínculos ambíguos seguem para conferência. Conferir registros legados e o caminho efetivo de leitura e escrita por empresa.
2. Classificar cada efeito como previsão, compromisso, quantidade física, custo reconhecido por competência ou pagamento. Usar o razão compartilhado e confirmar que os status efetivamente gravados são os mesmos lidos pelas projeções. As telas devem indicar a base do valor e abrir a sua origem. Comprovar ausência de efeito no resultado quando a etapa for de consulta, preparação ou apresentação.
3. Provar a igualdade entre origem, razão, projeção do servidor e DRE exibida para a mesma empresa, obra e competência. Confrontar estoque e caixa em paralelo pelas suas próprias origens. Mudança de cálculo exige atualizar `DRE_PROJECTION_VERSION` em `api/data.js`. Se tocar custo de mão de obra, usar o mesmo cenário e valor esperado no teste da Folha, no motor e na DRE do servidor. Aplicar a revisão `dre-integration-guardian` para mudanças que afetam o financeiro antes de eventual PR.
4. Testar autorização no servidor, incluindo 403 por perfil ou obra indevida e sigilo em links e exportações. Comandos gravam versão, idempotência, auditoria e referências conforme o mecanismo existente. Provar concorrência, reenvio do mesmo comando, versão vencida e retomada após queda. Testar cancelamento ou estorno referenciado e proteção de competência fechada.
5. Se houver migration, usar SQL idempotente, `.down.sql`, teste PGlite e verificação de permissões. A nova migration deve entrar antes da etapa de proteção do acesso público. Campo encaminhado para armazenamento separado exige conferir `DOMAIN_FIELDS`, a mescla das linhas e o teste com Postgres real previsto pelo projeto. O navegador usa `/api`. [Regras do projeto](../AGENTS.md) · [Razão canônico](../src/domains/financeiro/ledger.js) · [Guardião do DRE](../.claude/agents/dre-integration-guardian.md)

### Caso financeiro comum às entregas

Usar dados fictícios na obra A. Solicitação e cotação de 100 unidades a R$ 10,00 geram R$ 0,00 de novo custo. Pedido vigente de R$ 1.000,00 gera compromisso de R$ 1.000,00. Recebimento de 60 unidades movimenta 60 no estoque. NF apropriada de R$ 600,00 em novembro reconhece R$ 600,00 na competência e, no exemplo sem outros movimentos, deixa R$ 400,00 do pedido a cobrir. Baixa de R$ 300,00 em dezembro deixa R$ 300,00 no título e registra R$ 300,00 de saída em dezembro. O custo da compra permanece R$ 600,00 em novembro. Repetir o comando de recebimento ou baixa com a mesma chave preserva os totais. A obra B permanece sem eventos. Acrescentar variantes com adiantamento, devolução, cancelamento de saldo, NF rateada e período fechado quando a etapa tocar esses fluxos. [Fatos financeiros de compras](../server/procurement-financial-facts.js)

## Execução por entrega

Os testes citados são pontos de partida existentes. Selecionar a suíte conforme o diff e a configuração local. Criar teste quando faltar cobertura para o risco específico. Os critérios comuns acima se aplicam também às entregas com impacto predominantemente visual.

### C0 · Base verificável

- Ler a entrada em `ComprasView`, o comando em `api/data.js`, o escopo, a sincronização de Compras e as tabelas de referência. Mapear IDs, campos, status persistidos, permissões e consumidores. Criar uma amostra local descartável com as obras A e B na mesma empresa, outra empresa para provar isolamento, material, serviço, orçamento, estoque, dois fornecedores na mesma cotação, pedidos e documentos vinculados. Inventariar estado legado e projeção relacional na mesma amostra.
- **Verificar.** Política de cadeia, fatos financeiros, permissões e persistência. Rodar `server/procurement-chain-policy.test.js` e `server/procurement-financial-facts.test.js` no checkout atual. Capturar o fluxo atual de Compras nos recortes de UI/UX, guardar os valores da amostra e estabelecer a referência de tempo de solicitação até pedido, tempo de resposta e proporção de solicitações com origem rastreável.
- **Saída e reversão.** Matriz de fontes e efeitos com responsáveis e divergências documentadas. Nenhuma mudança operacional esperada. A amostra e os registros de execução ficam isolados.

### C1 · Origem e dossiê

- Estender a preparação do Planejamento ao Orçamento usando o formulário, o vínculo de material e o dossiê existentes. Preencher obra, etapa, versão, item e unidade. Preservar a quantidade de referência ao editar a quantidade a comprar. Mostrar fator e fonte de conversão cadastrados quando aplicáveis e encaminhar ambiguidade para conferência. Trocar obra com revalidação e voltar à origem preservando filtros.
- **Verificar.** `purchase-request-workflow.test.js`, `purchase-dossier.test.js` e fluxo de entrada e retorno com Playwright. Cobrir orçamento substituído, material inativo, conversão documentada e conversão ambígua bloqueada, edição de rascunho e 403 fora da obra. Usar a quantidade confirmada para rastrear o mesmo item até o recebimento e provar que a conversão só foi aplicada uma vez.
- **Saída e reversão.** Solicitação reaberta com os mesmos IDs. DRE realizado, estoque e caixa iguais à referência. Desativar o novo ponto de entrada mantendo consulta a solicitações já gravadas.

### C2 · Cotação, aprovação e pedido

- Melhorar a fila do fornecedor e a leitura do mapa existente. Expor unidade, disponibilidade, prazo, preço completo, frete, desconto e justificativa. Registrar decisão por item, considerando saldo e cobertura. Reusar links assinados, revisão interna e alçadas do MARCELL. Emitir pelo comando atual e manter o relacionamento por fornecedor.
- **Verificar.** `quote-map-commands.test.js`, `supplier-quote-link.test.js`, `supplier-acceptance-link.test.js`, os testes de autorização e trava dos comandos e `e2e/supplier-quote.spec.js`. Cobrir compra parcial dividida entre dois fornecedores, dois compradores concorrentes, link vencido ou invalidado por alteração de versão, regra de alçada no valor-limite, aceite, recusa e recuperação da resposta perdida. Usar duas empresas para provar isolamento. Cada fornecedor vê seus itens e sua proposta, com preço de concorrente e referência interna fora da visão pública. Reenvio após a decisão preserva a ordem emitida.
- **Saída e reversão.** Uma decisão gera cada pedido uma vez e o compromisso segue o estado persistido vigente. Custo e caixa permanecem inalterados pela cotação e pela emissão em si. Suspender a nova entrada na emissão preservando o estado e o histórico dos pedidos enviados.

### C3 · Recebimento, NF e pagamento

- Ligar o recebimento existente ao dossiê e à conferência de nota, título e baixa. Destacar diferença de unidade, quantidade, saldo e documento. Reabrir a origem antes de sugerir outro título ou baixa. Tratar itens de serviço pelo fluxo próprio. Preservar a política de estoque, fechamento e competência.
- **Verificar.** `receipt-integrity.test.js`, `purchase-conference.test.js`, `ledger.test.js`, `server/dre-projection.test.js`, `server/procurement-financial-facts.test.js` e cenários em `e2e/purchase-workspace.spec.js` e `e2e/finance-continuity.spec.js`. Repetir o caso financeiro comum em Compras, Estoque, Financeiro e DRE.
- **Saída e reversão.** A nota reconhece a despesa uma vez e a baixa afeta a posição do título e o caixa uma vez. Triagem recuperável quando houver documento ambíguo. Se a nova integração falhar, interromper a entrada afetada e reconciliar com os comandos de reversão vigentes, mantendo trilha e competências fechadas.

### C4 · Panorama e histórico

- Reusar `material-panorama.js`, histórico de preços e referências do fornecedor. Mostrar quantidade orçada, pedida, recebida e pendente com a base de cada total. Comparar valores por mesma unidade e fonte, sinalizar ausência de orçamento e oferecer abertura das origens. Conferir exportações com os mesmos filtros e permissões.
- **Verificar.** `purchase-quantity-conference.test.js`, `purchase-dossier.test.js` e `purchase-evidence-integration.test.js`, além de navegador móvel e desktop. Usar unidade diferente, período sem dados, orçamento ausente, nota parcial, nomes longos e última coluna com teclado. O teste dependente de snapshot só conta se o snapshot autorizado estiver disponível e o caso realmente rodar.
- **Saída e reversão.** Desdobramento de cada métrica fecha por item e obra. O panorama reconcilia com as fontes sem produzir efeitos no DRE. Restaurar a leitura anterior se a nova exibição apresentar divergências.

### C5 · Contratos e medições

- Dar continuidade de Compras aos contratos de fornecimento e a Terceirizados. Mostrar contratado, medido, retido, pago e saldo conforme as fontes existentes. Garantir retorno à medição e ao título com o mesmo recorte e as mesmas permissões.
- **Verificar.** `service-contract-position.test.js`, `measurement-workspace.test.js` e `measurement-commands.test.js`. Cobrir saldos, retenção, valor acima do contratado, pagamento parcial e alteração depois de vínculo financeiro.
- **Saída e reversão.** O mesmo fato de medição não produz custo de serviço duplicado pelo título ou documento vinculado. Voltar à entrada de Terceirizados preservando medições e origens.

### C6 · Compras administrativas e pagador

- Usar centro de custo e categoria existentes para compra administrativa. Documentar a regra aprovada para pagamento do cliente, adiantamento, reembolso e taxa, incluindo exemplos por competência. Implementar primeiro o recorte comprovado e deixar os casos sem decisão em conferência.
- **Verificar.** Razão e projeção com a mesma amostra para empresa, obra e cliente. Cobrir pagador externo, reembolso vinculado a custo já registrado, taxa própria, baixa parcial e tentativa fora do período ou do perfil autorizado. Conferir no navegador que o pagador e a origem aparecem antes da confirmação.
- **Saída e reversão.** Classificação aprovada e reconciliada. Pagamento externo não simula saída no caixa próprio. Suspender a nova geração e manter consulta dos títulos. Ajustes financeiros já gravados seguem o fluxo de reversão da origem.

### C7 · Agrupamento entre obras

- Preservar a regra atual da cadeia por obra. Se aprovado, agrupar a negociação comercial e vincular pedidos por obra ao grupo. Definir como calcular total, arredondar o rateio, avaliar alçada e separar acesso e entrega. Validar o desenho antes de criar ou migrar dados.
- **Verificar.** Duas obras, mesmo fornecedor, frete e desconto compartilhados com resíduo em centavos, acesso a só uma das obras, reenvio, entrega parcial e cancelamento de um item. Confrontar soma de alocações e valores em títulos e DRE por competência.
- **Saída e reversão.** Cada item e valor chegam à obra correta e o grupo fecha até o centavo. Desativar a criação de grupos preservando a operação dos pedidos filhos e o histórico.

#### Recorte executado em 04/12/2026

Em **Compras → Solicitar → Todas as obras**, perfis de gestão sem obra fixa consultam a negociação de solicitações abertas e recentes. O mesmo insumo é identificado pelo cadastro e pela unidade de referência. A quantidade converte embalagens com o fator registrado e a consulta retira itens que já constam em pedidos ativos. A cotação de origem abre pelo ID da solicitação, do item e da obra. A preparação de uma nova cotação usa o item existente. O retorno restaura o recorte de Compras.

O comparativo soma somente os itens do insumo na proposta completa do mesmo fornecedor em todas as origens. Frete, desconto, impostos adicionais e despesas informados em cada proposta entram no rateio proporcional por valor dos itens, com centavos preservados pelos maiores restos. A checagem de alçada usa o total integral de cada cotação, inclusive os itens fora da consulta. A alçada padrão é de R$ 5.000,00, configurável, com o mesmo tratamento para o Administrador e as aprovações de origem. Na decisão existente, o servidor registra pendência quando a alçada é excedida. A consulta não constitui aprovação.

| Decisão requerida | O que definir |
| --- | --- |
| Um valor comercial comum a várias obras | Critério de distribuição de frete, desconto e despesas sem destinação explícita, e desempate do centavo residual entre obras. |
| Alçada da negociação conjunta | Se haverá aprovação também pelo agregado entre obras, em que momento, com quais responsáveis e como tratar alteração ou cancelamento de uma obra. |
| Documento ou logística comuns | Se haverá registro de uma negociação persistente, entrega compartilhada ou documento fiscal único, e qual vínculo individual sustentará a apropriação, a baixa e a reversão. |

**DRE.** No teste local, os pedidos de R$ 4.000,01 na obra A e R$ 6.000,00 na obra B geraram compromissos, com R$ 0,00 de custo e de caixa nesse estágio. O recebimento parcial da obra A alterou seu estoque físico. As notas registraram R$ 4.000,01 em outubro na obra A e R$ 6.000,00 em novembro na obra B. A obra de controle ficou zerada. A rejeição da nota B retirou apenas seu custo. A consulta pode ser removida independentemente dos registros de origem. O cálculo e a versão da projeção do DRE foram preservados. [Teste integrado](../server/procurement-financial-facts.test.js)

**Validação.** O ECC Change Impact orientou a conferência da origem da solicitação aos consumidores no razão. Passaram 66 testes dirigidos em oito arquivos. A prova local cobriu perfil limitado a outra obra, escopo da consulta, item sem vínculo, conversão válida, compromisso, recebimento parcial, custo por competência e rejeição da nota. Passaram 13 cenários no Chromium, cinco do C7 e oito de regressão de cotação e pagamento. O C7 foi verificado em Preciso e Noite a 390 × 844 e 1440 × 900, com teclado, axe, retorno à negociação e retentativa do mesmo comando quando a resposta da geração do pedido se perdeu. Capturas em `artifacts/compras-c7/browser-final`. Ajuda e manual revisados. A amostra usa dados fictícios. A crítica formal independente e a homologação com dados reais seguem pendentes.

`npm run validate:local` passou com avisos de empacotamento do ExcelJS e de tamanho de arquivos. A compilação padrão inclui o C7 e a ajuda atualizada. A prévia usada pelo Chromium desativou apenas a minificação extra. A entrega foi mantida local.

### C8 · Entrada assistida

- Estender o importador existente para triagem com dados sugeridos, origem, itens pendentes e revisão por operador. Usar identidade documental ou cadastral para concluir vínculo. O mesmo artefato reapresentado deve recuperar a sugestão existente. Antes de integrar WhatsApp ou envio externo, validar conta, canal e retenção com os responsáveis.
- **Verificar.** `message-request.test.js` e testes de fluxo para documento repetido, material ambíguo, usuário sem acesso, sugestão rejeitada, aprovação humana e perda de resposta. A fila, sem confirmação de um comando autorizado, tem efeito zero em estoque, compromisso, caixa e DRE realizado.
- **Saída e reversão.** Operador consegue corrigir, vincular ou rejeitar uma sugestão. Desativar importação automática mantendo consulta e revisão das entradas já registradas.

#### Recorte executado em 04/12/2026

A leitura no navegador aceita texto colado, três colunas de planilha e TXT UTF-8. O operador revisa as linhas, distingue os insumos pelo código e confirma o rascunho antes de formalizar. O fluxo registra o texto, o nome do arquivo quando usado e as linhas incluídas. Uma origem repetida na mesma obra oferece a abertura da solicitação ativa, e o comando também verifica duplicidade. Se a confirmação se perder, a ficha e a recuperação do navegador reenviam o mesmo comando. Retirar o controle de leitura preserva as solicitações existentes. A entrada anterior por IA e print continua disponível por ação explícita.

A amostra fictícia confirmou efeito zero da solicitação e da abertura de sua aprovação em estoque, compromisso, caixa e DRE realizado. O pedido de R$ 210,00 criou compromisso na obra A, e a nota posterior reconheceu o custo nessa obra em novembro. As outras obras ficaram zeradas no cenário. O cálculo e a versão do DRE foram preservados. [Teste integrado](../server/procurement-financial-facts.test.js)

**Validação local.** ECC Change Impact e Module Regression orientaram a revisão da solicitação, da recuperação, do pedido e da projeção. Passaram 134 testes em nove arquivos de domínio, autorização, recuperação e DRE. Passaram 15 cenários no Chromium, incluindo quatro do C8 em Preciso e Noite a 390 × 844 e 1440 × 900. Foram exercitados teclado, axe, TXT, texto colado, insumo ambíguo, descarte de leitura e reabertura de origem repetida. A retentativa após perda de resposta foi conferida na ficha e depois de recarregar. A primeira passagem do axe identificou um nível de título fora de ordem, corrigido e revalidado. Capturas em `artifacts/compras-c8/verified`. Ajuda e manual atualizados. A crítica formal independente e a homologação com dados reais seguem pendentes.

`npm run validate:local` passou. A compilação padrão foi refeita após o ajuste final dos rótulos, com avisos de empacotamento do ExcelJS e de tamanho de arquivos. A prévia do Chromium foi compilada em pasta própria, com a minificação extra desativada. A entrega ficou local.

[Relatório de pendências para decisão](RELATORIO-PENDENCIAS-COMPRAS-C8-20261204.md)

### C9 · Homologação e implantação

- **Local.** Rodar os critérios comuns, testes direcionados e o roteiro ponta a ponta. Conferir o mesmo documento e valor nas telas do ERP e na projeção. Validar compatibilidade e reversão em ambiente descartável. Registrar falhas, pulados e limites.
- **Homologação.** Com dados autorizados ou sintéticos representativos, Compras aceita a cadeia e a alçada, Almoxarifado aceita quantidade física e o Financeiro aceita competência, título, caixa e DRE. Um erro de escopo, duplicidade ou diferença financeira sem explicação impede a ativação do fluxo afetado.
- **Piloto e expansão.** Dependem de autorização explícita para publicação. Preparar a execução para uma empresa e recorte de obras, com responsável, artefato de retorno e caminho para suspender a função. Se mudar alguma projeção, comparar primeiro em leitura com a referência vigente. Medir vínculos sem origem, erros de gravação, duplicidades e reconciliação por obra e competência. Comparar com a referência de C0 os tempos de solicitação até pedido e de resposta, além da proporção com origem rastreável. Proteger conteúdo de propostas, códigos de convite e dados pessoais nos logs. Publicar a próxima onda somente após comprovar a anterior. Seguir as regras de Git, Supabase e Vercel do checkout e conferir o commit publicado e seus efeitos.
- **Reversão.** Interromper a entrada afetada, recuperar a versão compatível e preservar o histórico. Isolar e reconciliar os comandos já efetivados pelos IDs originais. Tratar efeitos financeiros por reversão autorizada, respeitando o fechamento. A reversão do deploy e a dos registros têm procedimentos próprios. [Validação local](VALIDACAO-LOCAL.md)

**Execução de 04/12/2026.** A cadeia de uma compra fictícia foi conferida do texto original ao extrato, com validação por obra no razão e no memorial. A navegação do menu do piloto passou a usar o popover compartilhado. O build padrão caiu 14.902 bytes gzip e passou com 2.995 bytes de margem sob o teto vigente. A liberação do piloto continua condicionada à escolha do escopo real e às decisões registradas no parecer. [Homologação do C9 e pendências para o piloto](HOMOLOGACAO-COMPRAS-C9-20261204.md)

A proposta de ensaio local inclui empresa fictícia, obras, papéis, janela, regra para baixas futuras e seis casos com critérios de aceite. [Preparação do piloto local](HOMOLOGACAO-COMPRAS-C9-20261204.md#preparação-do-piloto-local)

Escopo e janela aprovados. O bloqueio de baixas futuras usa o calendário da Bahia no formulário e no servidor. Os seis casos foram executados em ambiente local com dados fictícios. A Administração decide os acessos na central para a janela com operadores. [Execução técnica do piloto](HOMOLOGACAO-COMPRAS-C9-20261204.md#execução-técnica-local-do-piloto--04122026)

## Comandos de verificação e registro

Usar a configuração de navegador e o conjunto de testes pertinentes ao fluxo. Conferir que a porta e as rotas de teste apontam para a prévia local e para os dados descartáveis. Quando uma configuração cobrir um único viewport ou tema, complementar com os outros recortes exigidos.

```powershell
npm run manual:generate
npm run validate:local
npm run design:check
npm run manual:check
node node_modules/vitest/vitest.mjs run server/procurement-chain-policy.test.js server/procurement-financial-facts.test.js src/domains/financeiro/ledger.test.js server/dre-projection.test.js
npm run build:local -- --outDir build/operational-pilot-check
node node_modules/@playwright/test/cli.js test --config playwright.procurement-validation.config.mjs e2e/purchase-workspace.spec.js e2e/supplier-quote.spec.js
node node_modules/@playwright/test/cli.js test --config playwright.finance-continuity.config.mjs e2e/finance-continuity.spec.js
```

O comando de geração do manual é usado quando a revisão muda a fonte da ajuda. `validate:local` verifica lint, arquitetura, tipos e build local, e integra as checagens de design e manual pelo lint. As chamadas explícitas dessas checagens facilitam o diagnóstico. A configuração de Compras inicia a prévia do build isolado em `127.0.0.1:4196`. A de continuidade financeira depende de uma prévia local já aberta em `127.0.0.1:4217`, ou de `WF_FINANCE_BASE_URL` apontando para a prévia local conferida. Para abrir a prévia de desenvolvimento na porta padrão em outro terminal, usar `npm run dev -- --host 127.0.0.1 --port 4217 --strictPort`. Conferir o escopo de APIs simuladas no teste e usar `--list` para confirmar que cada spec foi selecionado. Executar a suíte completa quando exigida pelo risco ou pelo gate de publicação do projeto. `npm run build` tem prebuild com rotinas de banco. Usar `npm run build:local` para compilar isoladamente. [Scripts do repositório](../package.json) · [Configuração de Compras](../playwright.procurement-validation.config.mjs) · [Configuração de continuidade financeira](../playwright.finance-continuity.config.mjs) · [Roteiro de validação](VALIDACAO-LOCAL.md)

Manter este roteiro como referência na retomada. Para cada entrega, guardar data, revisão do checkout, IDs ou identificadores fictícios usados, rotas, perfis, recortes, evidências de UI, comparação do DRE, comandos, resultados, falhas, testes pulados, revisão de ajuda e reversão. Se precisar dividir, reordenar ou adiar uma entrega, registrar a razão, a dependência alterada e os critérios que continuam valendo. [Retomada de tarefas](RETOMADA-DE-TAREFAS.md)

## Execução local de C0 e C1 · 04/12/2026

Checkout `cc4463f5`, com alterações anteriores preservadas. C0 foi conferido com dados descartáveis e a execução avançou para C1. Nenhum destino remoto foi usado para desenvolver ou testar a mudança.

| Informação | Origem da leitura ou gravação | Conferência |
| --- | --- | --- |
| Obra, orçamento, versão, etapa e item | Orçamento da obra, versão de controle ou referência operacional atual, e composição/material com identidade explícita. | O C1 relê a origem ao entrar em Compras e o comando confere a origem novamente ao gravar. Versão substituída, outra obra, material inativo ou unidade incompatível impedem a preparação ou a gravação. |
| Referência e quantidade a comprar | Quantidade do orçamento é a referência inicial. Data, quantidade de compra e fator de outra unidade vêm da revisão do operador. | A amostra conserva 100 UN de referência mesmo quando solicita 6 CX de 10 UN. A conversão resulta em 60 UN. Alterar quantidades não transforma previsão em custo. |
| Solicitação e autorização | A mesma formalização `SOLICITACAO_COMPRA_SALVA` em `/api/data`, com ID versionado, autorização, numeração e alçada existentes. | `data.solicitacoesCompra` carrega a origem. `purchase_requests.payload` projeta o registro com a identidade da empresa. Nenhuma coluna ou migration nova. Troca de obra limpa origem e apropriação. |
| Reabertura e retorno | A lista abre a ficha de origem da solicitação, que usa o ID exato da versão e do item ao voltar para Orçamento. | A origem histórica permanece consultável após substituição da versão se a versão e o item ainda existirem e o perfil tiver acesso. Na mesma sessão, a retomada de um envio sem confirmação usa o comando original. |
| Estoque, compromisso, DRE e caixa | Recebimento e nota continuam nas fontes existentes. Pedido, documento e pagamento alimentam o razão pelos comandos já adotados. | O cenário de C0 concilia R$ 1.000,00 de compromisso, R$ 600,00 de nota em novembro e R$ 300,00 de baixa em dezembro. No C1, o teste compara o razão e a projeção antes e depois da solicitação e comprova ausência de novos efeitos e movimentos de estoque. |

As medidas operacionais de tempo de solicitação até pedido, tempo de resposta dos fornecedores e proporção de registros com origem ainda precisam de uma amostra local representativa ou leitura expressamente autorizada. A amostra automatizada tem horários controlados e verifica integração, sem estimar tempos de operação. O retorno de versão exige a mesma origem cadastral e nenhuma etapa posterior a C1 foi iniciada.

**Validação executada.** A rodada inicial do C0 passou com 225 testes em seis arquivos. No recorte final, passaram 276 testes em 11 arquivos cobrindo cadeia, autorização, escrita de solicitação, sincronização em PGlite e o novo vínculo. Passaram também 48 testes em três arquivos cobrindo projeção do DRE, razão e integridade do recebimento. `npm run validate:local` passou com os avisos de empacotamento já observados no build. O manual foi regenerado e `npm run manual:check` passou após a última revisão do texto.

**Navegador e acessibilidade.** Dez cenários Chromium passaram na prévia local exclusiva, incluindo quatro combinações do C1 em 390 × 844 e 1440 × 900, Preciso e Noite. Os quatro cenários recuperaram a resposta perdida com o mesmo comando, confirmaram um único registro, recarregaram a página, abriram a ficha e devolveram o foco ao item da planilha. O axe passou na seção de origem nas quatro combinações. A recaptura com animações desativadas passou em mais uma execução dos quatro cenários de C1. Capturas locais em `artifacts/compras-c0-c1/evidencias`. O detector Impeccable apontou avisos em trechos preexistentes de relatórios do Orçamento. Não foi gerada nota de crítica independente para esta entrega local.

**Limites e falhas intermediárias.** A primeira tentativa de navegador reutilizou uma prévia com build anterior e falhou ao procurar a recuperação do envio. Uma rodada de desenvolvimento excedeu o tempo de navegação. Na prévia do build atualizado, foi necessário corrigir o localizador da aba **Solicitar** no teste. A última rodada usou a porta 42942 com dados fictícios e terminou com a prévia de teste encerrada pelo Playwright. Nenhum teste de produção, publicação ou migration foi executado. A reversão de C1 pode retirar o atalho de entrada mantendo a leitura dos registros que já carregam a origem.

## Execução local de C2 · 04/12/2026

- **Comparação.** Cada fornecedor mostra quantos itens pendentes cotou. Respostas em revisão ficam fora dessa cobertura até decisão interna. A confirmação mostra fornecedor, total do item, prazo e o saldo de itens deixados para depois. A cobertura usa as propostas já registradas no mapa e indica itens cotados, sem presumir disponibilidade de estoque do fornecedor.
- **Decisão e recuperação.** A aprovação da operação usa a versão vista na revisão. Outra decisão concorrente exige conferir a cotação atual. A proteção local guarda a chave, a versão e os IDs dos pedidos por empresa, usuário e cotação. Após perda da resposta, o operador retoma o mesmo comando pela ficha ou pelo painel **Retomar trabalho salvo** após recarregar. O servidor continua validando a versão, a origem e as permissões.
- **Condições e DRE.** Uma decisão com duas propostas diferentes para o mesmo fornecedor exige revisão para preservar as condições da proposta usada no pedido. O teste com dois fornecedores gera dois compromissos de R$ 20,00, custo reconhecido de R$ 0,00 e saída de caixa de R$ 0,00. As regras de alçada e de reconhecimento do DRE seguem vigentes. Nenhuma migration nova.

**Validação executada.** Passaram 316 testes em 11 arquivos no recorte de cotações, pedidos, autorização, concorrência, links, recuperação e DRE. A rechecagem final de cotações e recuperação passou com 29 testes. `npm run validate:local` passou com os avisos habituais do empacotamento. O build isolado usado no navegador incluiu a última revisão da mensagem de conflito. O manual foi regenerado e o detector Impeccable retornou zero achados nos componentes consultados. A baseline das regras de UX registrou a remoção de duas ocorrências de plural com parênteses em Compras.

**Navegador.** Dez cenários passaram na prévia local, com quatro combinações do C2 em Preciso e Noite, 390 × 844 e 1440 × 900, quatro regressões do C1 e duas verificações de cotação a pedido e condições comerciais. Os cenários do C2 conferiram navegação por teclado, retorno de foco, axe na confirmação, item que ficou pendente e reenvio com o mesmo comando na ficha e após recarga. O pedido esperado foi criado uma vez. Capturas em `artifacts/compras-c2/browser`. A nota formal de crítica independente permanece sem registro nesta rodada local.

**Limites e reversão.** O teste usa respostas e gravações simuladas, com os comandos reais do domínio. Cotações e pedidos reais, mensagens ao fornecedor e publicação ficaram fora da rodada. Para reverter a apresentação, preservar a consulta dos pedidos gerados e manter acessíveis as confirmações pendentes já protegidas.

## Execução local de C3 · 04/12/2026

- **Entrega e estoque.** Na Conferência, **Ver histórico de recebimentos** leva ao pedido em foco. A entrada fica visível na unidade do estoque para quem possui acesso. O vínculo usa o identificador do recebimento, do pedido e do item, com conferência da obra e do material. Entrada sem vínculo único ou estornada fica fora da prova de estoque. Serviços por medição seguem em Terceiros.
- **Entrega e documento.** A comparação por item usa vínculos registrados nas notas ativas e a conversão do pedido. Uma linha fiscal sem vínculo ou uma nota sem detalhamento deixa o total por item em revisão. Unidade ou quantidade inválida mantém em revisão o item afetado. O subtotal conhecido recebe a indicação **conferência parcial**. O saldo recebido sem faturamento vinculado aparece quando a base fiscal permite calcular a diferença.
- **Impacto financeiro.** A consulta lê o pedido e o estoque gravados pelo comando de recebimento e usa os saldos, baixas, extrato e memorial do razão. O cenário C0 manteve R$ 1.000,00 de compromisso inicial, R$ 600,00 de custo em novembro, R$ 300,00 de caixa em dezembro e R$ 0,00 de custo em dezembro. O caso de serviço confirmou que a nota vinculada à medição não reconhece outro custo. A mudança é de consulta, sem migration ou alteração no motor do DRE. Para reverter, restaurar a apresentação anterior e manter o histórico das origens.

**Validação de domínio.** Passaram 89 testes em 10 arquivos, cobrindo recebimento, entrada e estorno do estoque, quantidade fiscal, obrigação, baixa, conferência de documentos e DRE. `npm run validate:local` passou com os avisos de empacotamento sobre `fs` do ExcelJS e tamanho de chunks. Ajuda e manual foram atualizados. A rodada usa dados fictícios e não acessa produção.

**Navegador.** Passaram 14 cenários no Chromium em prévia isolada na porta 42944. O caminho da conferência ao histórico, título e movimento bancário passou em Preciso e Noite, a 390 × 844 e 1440 × 900, com foco por teclado na origem e sem violações do axe na área de conferência. A rechecagem cobriu recebimento parcial, anexos, retorno à nota, memorial do DRE por origem e recuperação de resposta perdida. Na primeira execução, o axe sinalizou um landmark duplicado, corrigido na conferência. A execução também ajustou seletores para distinguir quantidades iguais e verificar o estado da automação no painel atual. Capturas em `artifacts/compras-c3/browser`. A crítica formal independente permanece sem nota registrada. O detector Impeccable não encontrou ocorrências nos componentes alterados.

## Execução local de C4 · 04/12/2026

- **Origens por insumo.** A conferência mostra os itens do orçamento de controle e os documentos que contribuem para as quantidades de solicitação, cotação e pedido. O detalhamento mostra recebido, a receber e preço unitário do pedido na base da linha. Cotações alternativas da mesma solicitação mantêm a maior quantidade já usada no panorama e identificam a cotação que contribuiu. A revisão de orçamento abre o item pela versão, com permissão de Orçamento e recorte de obra.
- **Histórico e Excel.** A partir do insumo, o histórico abre com obra, material e base de pedido ou recebimento. A unidade comparável usa o fator registrado. Embalagens sem conversão aparecem para revisão, fora da média. O retorno recupera a busca e a origem selecionada. As abas **Panorama por insumo** e **Origens por insumo** usam a mesma busca. A aba por etapa conserva o recorte da obra. A exportação do histórico usa o período e os filtros da consulta.
- **DRE.** O panorama e as exportações consultam registros já existentes. O preço exibido na origem é o preço do pedido na unidade da linha. Custo reconhecido, competência e baixa seguem no razão e no memorial do DRE. A abertura das origens e a exportação terminaram sem comandos de gravação nos cenários do navegador. Sem migration. A reversão consiste em restaurar a apresentação e a exportação anteriores.

**Validação de domínio.** `node node_modules/vitest/vitest.mjs run` passou com 74 testes em 10 arquivos. O recorte cobriu `purchase-quantity-conference`, `purchase-dossier`, `purchase-evidence-integration`, `material-price-history`, `export-sheets`, `fluxo-compra-ponta-a-ponta`, `budget-tracking`, `by-work`, `procurement-financial-facts` e `dre-projection`. O caso do snapshot real OC01865 foi pulado porque `ARCD_PURCHASE_DOSSIER_SNAPSHOT` não estava configurado. `npm run validate:local` passou com os avisos de empacotamento sobre `fs` do ExcelJS e tamanho de chunks. A ajuda e o manual foram revisados e regenerados.

**Navegador.** Passaram 10 cenários no Chromium em prévia local com dados fictícios, quatro deles de C4 nos temas Preciso e Noite a 390 × 844 e 1440 × 900. Verificaram foco por teclado, acesso à última coluna, nomes longos, acessibilidade com axe, nota parcial no pedido, base de preço, período sem dados e retorno ao panorama. A exportação confirmou os valores de origem no arquivo Excel. A rechecagem de Preciso no desktop também abriu a solicitação, a cotação e o item exato do Orçamento. A primeira rodada encontrou um seletor de busca incompatível no teste, corrigido usando o rótulo. Capturas em `artifacts/compras-c4/browser-final` e `artifacts/compras-c4/origins-final`. Detector Impeccable sem achados. Crítica formal independente sem nota registrada.

## Execução local de C5 · 04/12/2026

- **Contratos e medições.** A ficha mostra o valor medido e abre a obrigação, a baixa e o saldo do principal e da garantia técnica. Quando medições aprovadas superam o contrato, a ficha informa a diferença. Compras reutiliza os registros de Terceiros e as posições do razão.
- **Continuidade.** A abertura em Terceiros foca a medição pelo ID e pela obra. O atalho do DRE abre o memorial da medição pela competência do fato de custo e exige acesso ao DRE e a Terceiros. O retorno recupera a ficha e o recorte. O vínculo do memorial de notas de compra continua funcionando.
- **Impacto no DRE.** No cenário de R$ 500 medidos em setembro, o principal de R$ 450 e a garantia de R$ 50 formam uma única obrigação bruta. A baixa de R$ 200 em outubro deixa R$ 300 de saldo e não altera o custo reconhecido em setembro. A consulta não autoriza ou executa baixas. Sem migration ou mudança no cálculo. A reversão pode retirar a navegação pela ficha com os registros de origem preservados. [Relatório de oportunidades e vínculos ao DRE](RELATORIO-COMPRAS-VINCULOS-DRE-OBRAS-20261204.md)

**Validação local.** Passaram 78 testes em oito arquivos (`service-contract-position`, `measurement-workspace`, `measurement-commands`, `technical-retention`, `third-party-commands`, `third-party-link-integrity`, `dre-projection` e `procurement-financial-facts`). `npm run validate:local` passou com os avisos de empacotamento do ExcelJS e do tamanho de chunks. Ajuda e manual atualizados.

**Navegador.** Passaram 10 cenários com dados fictícios no Chromium da prévia local. Quatro combinações de Preciso e Noite a 390 × 844 e 1440 × 900 validaram teclado, axe nos títulos, abertura da medição e retorno do DRE. Uma rechecagem em Noite no desktop validou o aviso de R$ 50 acima do contratado. O memorial excluiu outra medição da mesma competência e outras notas, e o perfil Compras manteve a restrição de Terceiros. Capturas em `artifacts/compras-c5/browser` e `artifacts/compras-c5/above-contract`. O detector Impeccable não apontou ocorrências nas fichas de Compras. A crítica formal independente e a conferência com dados reais de obras ficam pendentes.

## Aplicação das oportunidades do DRE · 04/12/2026

- **Conferência antes do piloto.** O memorial de custos da obra no mês compara notas e medições do fechamento salvo com os mesmos eventos no razão atual. A comparação por identidade evidencia inclusive trocas de origem com totais iguais. Sem memorial histórico, a consulta identifica o limite e apresenta apenas o razão atual. Os demais tipos de custo conservam a consulta existente. A conferência usa a API de leitura sem persistir projeções ou fazer ajustes no fechamento.
- **Apropriação.** Atribui a etapa exibida ao rateio explícito da nota no orçamento vigente da obra e reaproveita a conferência de tarefas e etapas para serviços. Rateios divergentes, relações inválidas ou falta de obra com origem identificável ficam disponíveis no mesmo painel. O acesso é validado no servidor e os anexos ficam fora da resposta. A fila transversal para registros sem vínculo permanece pendente, assim como C6 e C7 sujeitos à política de pagador, rateio e alçada.
- **Prova financeira.** Passaram 100 testes em nove arquivos de API PGlite, memorial, competência fechada, Compras, terceiros, retenções e apropriação. A amostra da API comparou R$ 100,00 de nota na posição salva com R$ 120,00 no razão atual, isolou a obra e a competência e provou que o armazenamento ficou intacto. Outra amostra detectou a troca de documento quando os totais eram iguais. A consulta preserva as regras e a versão do cálculo do DRE.
- **Navegador.** Passaram 10 cenários na prévia local. A conferência foi exercitada no Preciso e no Noite, a 390 × 844 e 1440 × 900, com divergência por evento, pendência de rateio, teclado, axe, e retentativa após erro de consulta. A primeira rodada identificou um landmark duplicado na variante de cartão móvel, resolvido reutilizando a apresentação responsiva padrão. Capturas em `artifacts/compras-dre-conferencia/browser-final`. Ajuda e manual atualizados. Dados reais e crítica formal independente ficam pendentes.
- **Regressões e compilação.** Passaram 38 testes adicionais de previsão de serviços, compromissos, controle de custos e caixa por obra. `npm run validate:local` passou na versão final com os avisos de empacotamento do ExcelJS e de tamanho de chunks.

## Execução local de C6 · 04/12/2026

- **Classificação administrativa.** Em Compras, Pagamentos oferece a consulta às despesas operacionais do DRE da empresa para Administração e Financeiro com acesso ao DRE Empresa e sem restrição por obra. O centro de custo usa os códigos existentes e a edição continua no lançamento de origem. O caminho de retorno recupera obra e aba de Compras.
- **Pagador.** Antes da confirmação, a baixa explica o efeito da saída da conta bancária da empresa, do caixa da obra e do pagamento direto do cliente. Na primeira baixa de uma nota, a origem prevista pode vir de um pedido da mesma obra identificado pelo vínculo exato. A baixa usa a origem real confirmada. Se a resposta se perder, o reenvio usa o mesmo comando. O painel da compra separa os valores por origem e evidencia saídas antigas cuja origem precisa de conferência.
- **DRE por obra.** A amostra local reconheceu R$ 1.000,00 em outubro na obra A. A despesa operacional de R$ 80,00 ficou no DRE da empresa, e a obra B ficou com R$ 0,00 do exemplo. Em novembro, as baixas de R$ 600,00 deixaram R$ 400,00 de saldo, com R$ 500,00 de caixa próprio e R$ 100,00 liquidados pelo cliente. A implantação local reutiliza os comandos, o razão e a versão do DRE existentes. A retirada do atalho e da exibição preserva os registros de origem. Para corrigir baixas confirmadas, use a reversão financeira da origem.
- **Pontos em aberto.** Reembolso, geração de taxa e conversão automática de uma compra em despesa da empresa dependem de regra de negócio. O C7 depende de decisão sobre rateio e alçada. A amostra usa dados fictícios. A conferência com dados reais e a crítica formal independente seguem pendentes. [Relatório de vínculos](RELATORIO-COMPRAS-VINCULOS-DRE-OBRAS-20261204.md)

**Verificação local.** O ECC Change Impact orientou a revisão dos comandos e dos consumidores do razão. Passaram 106 testes de domínio e servidor em nove arquivos e 13 cenários no Chromium. As quatro combinações de Preciso e Noite em 390 × 844 e 1440 × 900 cobriram confirmação e reabertura da baixa, filtros do DRE Empresa, acesso à edição da despesa, retorno a Compras e axe nos controles alterados. No celular, os campos se empilham e as ações da despesa ficam acessíveis. No tema Noite, a perda de resposta após a gravação confirmou que a retentativa enviou o mesmo comando. Capturas em `artifacts/compras-c6/browser-final`. Ajuda e manual atualizados.

**Comandos de verificação.** `npm run lint`, `npm run architecture:check`, `npm run typecheck`, `npm run manual:generate` e `npm run build:local`. A prévia executada pelo Playwright usa uma compilação local em `artifacts/compras-c6/build`, com a minificação extra desativada. O compilador emitiu avisos do ExcelJS e de tamanho dos arquivos empacotados. A bateria de testes foi direcionada a Compras, DRE e caixa, com dados fictícios e sem publicação.

**Permissões e período.** Passaram mais 251 testes de política, autorização e bloqueio de comandos operacionais (`operational-command-policy`, `operational-command-authorization` e `operational-command-locking`). A amostra do C6 também verificou a recusa de baixar a nota por um perfil vinculado a outra obra.
