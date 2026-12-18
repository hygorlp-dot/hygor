# Homologação local de Compras C9

04/12/2026 · Checkout local · Dados fictícios

## Parecer

A cadeia foi homologada localmente com a mesma solicitação, cotação, pedido, recebimento, nota e baixa. O teste financeiro também exerceu aprovação por perfil, aceite do fornecedor, conciliação de baixa existente e estorno. O piloto continua condicionado à escolha da empresa e das obras, à definição dos responsáveis e ao aceite da amostra autorizada. O procedimento deste C9 ficou em ambiente local.

**Bloqueio de tamanho resolvido localmente.** O build padrão caiu de 1.903.235 para 1.888.333 bytes gzip de JS e CSS. A redução de 14.902 bytes deixou 2.995 bytes de margem sob o teto vigente de 1.891.328. [Medição original](../artifacts/compras-c9/bundle-metrics-final.json) · [Medição corrigida](../artifacts/compras-c9-bundle/bundle-final.json)

## Conciliação por obra e competência

| Marco | Obra A | Obra B |
| --- | --- | --- |
| Solicitação assistida e decisão de aprovação | Nenhuma entrada de estoque. R$ 0,00 em compromisso, caixa e DRE | R$ 90,00 aparecem somente após o documento próprio ser registrado |
| Pedido confirmado de 10 unidades de compra | R$ 200,00 comprometidos e R$ 0,00 no DRE | Nenhum pedido ou recebimento da cadeia A |
| Entrega física parcial | 6 de 10 unidades de compra. No cenário do servidor, 6 sacos de 20 kg geraram 120 kg em uma única entrada. R$ 0,00 de custo nessa etapa | Estoque preservado |
| Nota de outubro | R$ 120,00 de custo e título de R$ 120,00. Restam R$ 80,00 do pedido a documentar | R$ 90,00 em outubro pela nota própria |
| Baixa bancária de novembro | R$ 80,00 de caixa próprio. Na jornada do navegador, a carteira e a ficha mostram saldo de R$ 40,00 | Nota e saldo próprios preservados |
| Baixa complementar pelo cliente no teste financeiro | R$ 40,00 liquidados diretamente pelo cliente. Obrigação da obra A quitada | Nenhuma saída atribuída ao pagamento do cliente na obra A |
| Desvínculo e estorno no teste financeiro | Desvincular o débito mantém a baixa existente. Estornar a baixa bancária depois reabre R$ 80,00 de saldo | Sem mudança |

Em novembro, o custo realizado dessa cadeia foi R$ 0,00. O DRE de outubro permaneceu com R$ 120,00 na obra A e R$ 90,00 na obra B após a conciliação e o estorno, inclusive no memorial filtrado pelo identificador da nota. A obra de controle ficou zerada nos dois meses. O teste recusou aprovação fora da obra e estorno direto enquanto o pagamento estava conciliado. [Cenário financeiro integrado](../server/procurement-c9.test.js)

## Interface e evidências

- O ECC Browser QA e o MARCELL UI/UX Guardian orientaram a revisão da jornada no Chromium. Foram usados Preciso e Noite em 390 × 844 e 1440 × 900, e Noite em 768 × 900. A jornada conferiu a entrada assistida, cotação, recebimento, formulário fiscal, carteira, débito e memorial da mesma nota. Exercitou também foco por teclado, ausência de rolagem horizontal da página e axe no painel de DRE e caixa.
- No tema Noite, a perda de resposta após a gravação do pagamento gerou o reenvio da mesma chave e de todo o mesmo comando. A ficha continuou com uma única baixa. A política de autorização foi exercitada à parte com os perfis de Compras, Engenharia, Financeiro e Administração.
- A primeira rodada ampla apontou duas expectativas antigas no teste do Excel. O arquivo gerado já contém Conferência, Recebimentos, Índice de anexos e Pagamentos além das abas originais. O teste agora confere as abas, o total de R$ 250,00 do pedido filtrado, a obra do recorte e as abas sem registros. A correção ficou nos testes.
- O menu de ações de Compras abria atrás dos indicadores da fila e interceptava o clique em **Piloto de conferência**. O menu do cabeçalho passou a usar o popover compartilhado. Os rótulos e o caminho do manual continuam aplicáveis.
- A simulação inicial mantinha o relógio em outubro ao consultar uma baixa de novembro. A carteira geral e o resumo de caixa apresentavam a baixa de R$ 80,00, enquanto a ficha de baixas até a data de referência mostrava saldo de R$ 120,00. A jornada foi repetida com o relógio na data da baixa. A política para registro com data futura ficou explicitada na matriz de decisão.
- A UI foi exercitada com API interceptada em localhost, com redutores e projeção reais para o cenário integrado. As provas de persistência, reparo do cadastro, conciliação e fechamento usaram PGlite descartável e a suíte local da API. Login real, serviços externos, aceites operacionais com dados reais, leitores de tela e restauração de ambiente publicado permanecem fora das provas executadas.

## Resultados das verificações

| Verificação | Resultado |
| --- | --- |
| Domínio, permissões, comandos e recuperação | 381 testes dirigidos em 13 arquivos, além de 8 testes na checagem final do menu e da cadeia financeira do C9. |
| PGlite e API local | 38 testes em seis arquivos de cadastro de compras, reparo, integridade da conciliação, serialização no fechamento e leitura do DRE. |
| Rodada ampla de navegador | 139 de 141 inicialmente aprovados. Os dois testes do painel do piloto falharam na abertura. A seleção posterior usou a navegação atual e revelou a sobreposição do menu de Compras. |
| Revalidação do build corrigido | 20 cenários passaram, com os dois painéis de piloto, cinco jornadas completas, menus, teclado, recortes responsivos e exportação. Nos painéis, a avaliação e a exportação dos indicadores produziram zero gravações financeiras. |
| Validação padrão da rodada original | Lint, contratos de UI, manual, arquitetura, tipos e compilação passaram. A compilação emitiu avisos de empacotamento do ExcelJS e tamanho de arquivos. A checagem do bundle reprovou nessa rodada. |

A prévia de navegador foi compilada em pasta isolada com a minificação extra desativada. A resolução de nomes externos foi bloqueada e os endpoints foram interceptados com dados fictícios. A compilação padrão do aplicativo é avaliada separadamente para o orçamento de publicação. Capturas e traces estão em `artifacts/compras-c9`, com as evidências finais do navegador em `artifacts/compras-c9/artifacts/compras-c9/candidate`. A revisão visual foi feita nas capturas geradas, sem série de referência pixel a pixel nem medição de desempenho de produção. A ajuda e o manual foram conferidos com `manual:check`. O caminho e o nome da ação do piloto foram preservados. [DRE e caixa no celular](../artifacts/compras-c9/dre-compra-celular.png) · [DRE e caixa no desktop](../artifacts/compras-c9/dre-compra-desktop.png)

```powershell
npm run validate:local
node node_modules/vitest/vitest.mjs run server/procurement-c9.test.js src/domains/compras/components/OrderActionMenu.test.jsx
node node_modules/@playwright/test/cli.js test --config artifacts/compras-c9/playwright.candidate.config.mjs --workers=3 e2e/operational-pilot.spec.js e2e/purchase-workspace.spec.js --grep 'piloto de|C9 acompanha|layout, teclado|menu|exportar para Excel baixa'
```

## Redução do bundle e revalidação

O ECC Benchmark Optimization Loop usou o mesmo medidor de JS e CSS da homologação original. Na comparação isolada, a mesma compilação de diagnóstico passou de 1.908.248 para 1.893.461 bytes gzip com o adaptador JSX. Essa comparação desativou a minificação adicional nos dois builds e serviu para selecionar o ajuste. A decisão de aceite usa a compilação padrão com todos os plugins e os limites existentes.

O adaptador do Vite expõe as funções do runtime JSX instalado como referências ESM. O empacotador pode então gerar chamadas diretas nos componentes. Quando a distribuição de produção do React confirma que `jsx` e `jsxs` são a mesma função, ambas as exportações usam a mesma referência. O plugin mantém os dois vínculos separados se esse contrato mudar. A ajuda contextual continua aplicável e a checagem do manual confirmou 158 guias para 65 abas. [Adaptador do runtime JSX](../scripts/esm-jsx-runtime.mjs)

| Compilação | JS e CSS em bytes gzip | Resultado do orçamento |
| --- | ---: | --- |
| Padrão do C9 antes do ajuste | 1.903.235 | Excesso de 11.907 bytes |
| Padrão após o ajuste | 1.888.333 | Aprovado com 2.995 bytes de margem |
| Configuração de publicação compilada localmente | 1.886.084 | Aprovada com 5.244 bytes de margem |

`npm run validate:local` passou em lint, contratos de UI, manual, arquitetura, tipos e compilação. As duas medições finais usaram `node scripts/bundle-metrics.mjs` e passaram também nos limites individuais e de mídia. A configuração de publicação foi compilada com `VERCEL_ENV=production` e `npm run build:local`, em pasta separada no checkout. Os avisos do ExcelJS e de tamanho de arquivos foram registrados pelas compilações. [Validação padrão](../artifacts/compras-c9-bundle/validate-local.log) · [Medição da configuração de publicação](../artifacts/compras-c9-bundle/bundle-release.json)

### UI/UX no build padrão

O ECC Browser QA e o MARCELL UI/UX Guardian orientaram os 24 cenários aprovados no Chromium sobre o próprio `dist` medido. A jornada completa foi repetida nos cinco recortes de tela e tema. Também passaram menus, teclado, axe na seção de DRE e caixa, filtros, exportação de Excel, leitura de PDF e painéis do piloto. Na comparação com as capturas anteriores, três ficaram idênticas. A maior diferença apareceu no Noite a 390 px, com o aviso temporário de confirmação visível em uma captura. O conteúdo e a disposição da seção de DRE e caixa foram conferidos nas duas. [Execução no navegador](../artifacts/compras-c9-bundle/browser-final.log) · [Comparação das capturas](../artifacts/compras-c9-bundle/visual-comparison.json)

A configuração de publicação compilada localmente passou em três cenários adicionais, com a jornada C9 no Noite a 390 px e no Preciso a 1440 px, mais a extração de texto pelo worker de PDF. [Execução na configuração de publicação](../artifacts/compras-c9-bundle/browser-release.log)

### DRE por obra no build padrão

O navegador confirmou R$ 120,00 na obra Alameda e R$ 90,00 na obra Horizonte em outubro. A baixa bancária de R$ 80,00 entrou no caixa de novembro, com saldo de R$ 40,00 após essa baixa e custo realizado de R$ 0,00 em novembro. A jornada abriu a nota vinculada pelo memorial da compra. Três cenários separados conferiram a navegação do memorial nos recortes anual, mensal e mensal fechado. A rodada de 29 testes dirigidos também revalidou o estorno, a obra de controle e a leitura de competências fechadas. Os dois testes do medidor e da minificação passaram separadamente. A API do navegador foi interceptada em localhost com dados fictícios. [Testes de domínio e API](../artifacts/compras-c9-bundle/domain-tests.log) · [Testes de empacotamento](../artifacts/compras-c9-bundle/bundle-tests.log)

## Decisões antes de liberar

| Prioridade e responsáveis sugeridos | Decisão | Evidência para o aceite |
| --- | --- | --- |
| Escopo e janela aprovados · Administração | Designar titulares e substitutos e decidir os acessos de cada membro na central. | Relacionar perfis às obras e comprovar recusa por um perfil de controle. |
| Antes de iniciar · Compras, Almoxarifado e Financeiro | Aprovar a amostra de homologação e as tolerâncias de prazo e quantidade. Assinar a conferência de origem, alçada, recebido físico, nota, baixa e DRE por competência. | Os IDs devem corresponder do início ao fim. Toda divergência financeira precisa de histórico e resolução. |
| Regra decidida · Financeiro | Bloquear baixa futura e acompanhar o título em aberto na previsão de caixa. | Repetir a consulta no dia anterior e no dia da baixa, conferindo saldo e totais no mesmo recorte. |
| Antes de operar com dados reais · Compras e responsável pelo tratamento de dados | Aprovar a retenção e o acesso aos textos originais e às confirmações locais, além da regra para reutilização legítima da mesma mensagem. | Exercitar reenvio, necessidade nova e expurgo com um dado pessoal fictício. [Pendências do C8](RELATORIO-PENDENCIAS-COMPRAS-C8-20261204.md) |
| Se incluídos no piloto · Compras e Financeiro | Aprovar cobrança de taxas e reembolso, distribuição de frete e descontos comuns, centavo residual e alçada agregada entre obras. Autorizar formatos e canais externos por escopo. | Aprovar os casos separados do C6, C7 e C8 com a regra decidida, o documento de origem e o efeito de reversão. |
| Antes de publicar · Administração, Operações e Financeiro | Autorizar o ambiente e a janela de publicação. Indicar quem suspende a entrada e quem concilia os comandos pendentes, com critério para reabertura. Escolher a referência de tempo, cobertura e exceções a monitorar. | Ensaiar a suspensão e a compensação financeira em ambiente descartável. Comparar o piloto com a linha de base de C0. |
| Concluído localmente · Engenharia de software | Recuperar a margem no orçamento de JS e CSS do ERP. | O medidor oficial aprovou o build corrigido com o teto vigente. Repetir a checagem na candidata que vier a ser autorizada para publicação. |

## Reversão ensaiada e acompanhamento

O cenário desvinculou o extrato, estornou a baixa e conferiu novamente a obrigação e o DRE. A prova PGlite também cobriu reexecução idempotente e bloqueio por competência fechada. Para suspender o piloto, preservar a trilha dos registros, recuperar as confirmações pendentes pela chave original e validar a carteira, o estoque e o DRE com os mesmos identificadores. Observar vínculos sem origem, falhas na confirmação, duplicidades, desvios de valores por competência, prazo de solicitação até pedido e tempo de resposta do fornecedor. Os limites de duração e cobertura devem ser aprovados pelos responsáveis.

## Preparação do piloto local

Escopo e janela aprovados em 04/12/2026. O ensaio usa uma base descartável, com identidades, documentos e movimentos fictícios. As datas de outubro e novembro pertencem à amostra e são independentes da janela operacional de dezembro.

| Decisão | Proposta para o ensaio |
| --- | --- |
| Empresa | **MARCELL Piloto Compras**, empresa fictícia, com os cadastros desta amostra isolados do ERP real. |
| Obras | **Residencial Alameda** para o ciclo completo, **Residencial Horizonte** para a nota independente e **Obra Controle** para verificar isolamento e custo zero. A Obra Controle fica fora da operação dos perfis de obra. |
| Janela | **07 a 11/12/2026, das 9h às 11h, horário da Bahia**. Dia 7 para perfis e linha de base, dias 8 e 9 para a jornada, dia 10 para recuperação, conciliação e estorno, dia 11 para revisão e decisão. |
| Escopo | C0 a C4 como base e controles de C5 a C8 já definidos, exercitando entrada assistida por texto. Usar o C9 para comprovar a cadeia completa. Casos de classificação administrativa, pagador e rateio com política ainda aberta ficam sujeitos à respectiva decisão antes de entrar na operação. |

### Responsáveis e substituição

| Papel | Responsabilidade | Substituição proposta |
| --- | --- | --- |
| Administração | Autorizar o recorte, designar operadores, decidir início, pausa e retomada. | Outro administrador indicado para o ensaio. |
| Compras | Registrar a origem, cotar, emitir pedido, registrar o aceite fictício e recuperar tentativas pendentes. | Outro operador com perfil de Compras no mesmo recorte. |
| Engenharia da Alameda e da Horizonte | Conferir a necessidade e a alçada na própria obra. A Engenharia da Horizonte executa a tentativa negada na Alameda. | Engenheiro substituto com vínculo à mesma obra. |
| Almoxarifado | Conferir unidade, quantidade e entrada física. A Administração fornece o perfil compatível da base C9 para executar o recebimento. | Operador autorizado para a mesma obra, com conferência das quantidades. |
| Financeiro | Conferir nota, carteira, origem do recurso, conciliação, memória do DRE, estorno e rejeição de baixas futuras. | Outro operador com perfil financeiro no mesmo recorte. |
| Engenharia de software | Manter a prévia local, coletar evidências de UX e permissões e ajudar a recuperar confirmações. | Outro mantenedor do checkout, indicado pela Administração. |

O administrador indica titulares e substitutos e decide quem pode acessar cada obra e ação. Na área que o solicitante chama de Central de Operações, o caminho vigente no ERP é **Central do Administrador → Usuários e permissões**. Os controles **Editar membro** e **Restrições por ação** são usados pelo administrador conforme o perfil e a empresa. Os papéis deste relatório são sugestões operacionais, e as identidades fictícias usadas nos testes existem somente nas respectivas bases descartáveis.

### Regra aprovada para baixas futuras

Permitir **baixa realizada somente com data igual ou anterior à data civil do servidor na Bahia**, em competência financeira aberta, com evidência do pagamento efetivo e conforme as permissões vigentes. Acompanhar o saldo do título pela data de vencimento em **Previsões → Caixa de 13 semanas**. Se a data programada for diferente do vencimento, anotar na programação do ensaio e preservar o vencimento do título. Enquanto estiver prevista, a obrigação fica em aberto e seus efeitos de baixa, caixa realizado e custo adicional no DRE ficam em zero. O custo da nota segue sua própria competência.

Na data da liquidação, registrar a baixa efetiva e conciliar o débito existente pelo vínculo original. Se a resposta se perder, recuperar a mesma tentativa. O campo **Data do pagamento** informa o erro e preserva o valor digitado. O servidor usa o próprio relógio para registrar baixas e recusa a confirmação de baixa de nota ou pedido pela Conciliação quando o débito tem data futura. O mesmo calendário vale para alocar adiantamentos e reclassificar a origem de baixas. A correção de históricos fica com o Financeiro, usando os mecanismos auditáveis vigentes. [Formulário](../src/features/financeiro/PaymentDialog.jsx) · [Comando financeiro](../src/domains/financeiro/payable-payment-commands.js) · [Conciliação](../server/reconciliation-command.js)

### Amostra pronta para ensaio

O [arquivo de origem](amostras/compras-c9-cimento.txt) pode ser copiado para a entrada assistida. A prova executável de referência usa o mesmo texto, as mesmas obras e valores. Usar o cadastro fictício de Cimento CP II em kg, embalagem de 20 kg por saco e os fornecedores Depósito QA e Concorrente QA. Registrar os IDs gerados pelo navegador junto aos identificadores da amostra. [Cenário executável](../server/procurement-c9.test.js) · [Jornada de navegador](../e2e/purchase-workspace.spec.js)

| Caso | Dados e ação | Resultado esperado |
| --- | --- | --- |
| P01 | Em 23/10/2026, revisar a mensagem para Alameda, solicitar 10 sacos, aprovar pela Engenharia da Alameda, comparar R$ 20,00 por saco em 3 dias com R$ 25,00 em 4 dias. Emitir `PC-C9-A`, registrar envio e aceite simulados. | Uma solicitação, um pedido de R$ 200,00 e R$ 0,00 no DRE. Engenharia da Horizonte tem a aprovação recusada. |
| P02 | Em 24/10, receber 6 dos 10 sacos na Alameda. Reenviar a mesma confirmação em caso de perda de resposta simulada. | Uma entrada de 120 kg, 4 sacos ainda a entregar, R$ 0,00 no DRE até a nota. Divergência de quantidade ou embalagem exige investigação antes do aceite. |
| P03 | Em 25/10, registrar a nota `NF-A` de R$ 120,00 na Alameda, com vencimento em 15/11, e a nota independente `NF-B` de R$ 90,00 na Horizonte. | Alameda tem R$ 120,00 de custo e R$ 120,00 a pagar, com R$ 80,00 do pedido ainda a documentar. Horizonte tem R$ 90,00 de custo e saldo próprio. Obra Controle permanece zerada. |
| P04 | Fixar a referência em 03/11 e simular uma tentativa de baixa de R$ 80,00 com data de 04/11, em uma cópia do cenário P03. Conferir a programação simulada de R$ 80,00 para 04/11. | Bloquear a baixa, manter R$ 120,00 em aberto e prever o saldo do título no vencimento em 15/11 no recorte elegível. Caixa realizado e DRE de novembro ficam zerados. |
| P05 | Em 04/11, comprovar R$ 80,00 da conta da empresa, conciliar com `tx-a`, depois registrar R$ 40,00 pagos diretamente pelo cliente. | Após a baixa bancária o saldo é R$ 40,00. Após a baixa do cliente o saldo é zero. Caixa próprio de novembro R$ 80,00 e pagamento do cliente R$ 40,00 em separado, sem nova despesa no DRE. |
| P06 | Tentar estornar a baixa conciliada. Desvincular o extrato e depois estornar a baixa bancária. | O estorno direto é recusado. Desvincular preserva a baixa. Estornar reabre R$ 80,00, zera a saída própria realizada deste caso e preserva a baixa direta de R$ 40,00, o estoque e o DRE. |

### Aceite de UI/UX

- Executar em 1440 × 900 e 390 × 844 nos temas Preciso e Noite, com conferência adicional em 768 × 900 no tema Noite. Capturar os estados de revisão da solicitação, recebimento, confirmação, baixa e memória do DRE.
- Conferir ordem de Tab, acionamento por Enter, fechamento por Esc quando previsto e retorno de foco. Sem rolagem horizontal da página. Quando a cotação exigir rolagem local, o teclado deve alcançar a última coluna e o campo deve ter nome identificável. Conferir alvos de toque do sistema de 44 px e alinhamento no eixo comum com tolerância de 1 CSS px.
- Confirmar que mensagens de erro identificam o campo e preservam valores válidos. Após confirmação, reabrir o mesmo registro e conferir obra, itens e documentos. Em resposta perdida, a recuperação usa o mesmo comando ou bloqueia nova gravação até a conferência. A ajuda deve abrir sem perda de filtros ou rascunho.
- Exigir zero violações do axe no recorte testado, zero erros de aplicação durante a jornada e conferência humana do fluxo por um operador. Registrar versão do build, tema, largura, perfil, caso, resultado e evidência. [Padrão MARCELL](PADRAO-INTERFACE.md#verificação-no-navegador)

### Aceite de DRE por obra

- Conferir em centavos na carteira, no estoque, no razão e no memorial do DRE. Outubro deve exibir **Alameda R$ 120,00**, **Horizonte R$ 90,00** e **Controle R$ 0,00**. Novembro deve exibir **R$ 0,00 de custo realizado nas três obras** para a amostra. O total de outubro da amostra é R$ 210,00.
- Rastrear solicitação → cotação → pedido → recebimento → nota → baixa → extrato, com a mesma obra e origem. Horizonte aparece apenas com sua nota independente. A previsão fica em evidência própria, separada de compromisso de pedido, estoque, custo reconhecido e caixa.
- Exigir **zero divergência em centavos, zero duplicidade e zero gravação fora do escopo**. A tentativa de um perfil de outra obra deve ser recusada. A reversão deve conservar o histórico, a competência e a nota de origem. Registrar o saldo de cada etapa e o ID da evidência antes e depois do estorno.

### Decisão ao fim da janela

Registrar por caso `operador · build · obra · competência · ID de origem · esperado · observado · evidência · decisão`. Qualquer vazamento entre obras, baixa duplicada, diferença no DRE, perda de trilha ou falha de recuperação suspende novas gravações do ensaio. Preservar a sessão e os identificadores, resolver confirmações pela chave original e repetir os casos afetados em uma cópia descartável. Administração decide com o aceite de Compras, Almoxarifado e Financeiro. Uma futura operação com dados reais exige autorização própria, incluindo retenção de originais e formato da amostra.

Na preparação, passaram 34 testes locais de cadeia de compras, pagamentos e leitura de fechamento. O parser leu a amostra com o mesmo resultado da referência C9. O motor ainda aceitava uma baixa para 04/11 com relógio em 03/11, lacuna que deu origem ao caso P04. [Testes da preparação](../artifacts/compras-piloto-preparacao/testes-domino.log) · [Prova anterior da data](../artifacts/compras-piloto-preparacao/prova-amostra-e-data.log)

## Execução técnica local do piloto · 04/12/2026

O ECC Change Impact e E2E Testing orientaram a prova da mesma solicitação até o estorno. A validação foi automatizada com dados fictícios. A janela aprovada para o ensaio com operadores é de 07 a 11/12, com indicação de membros e definição manual dos acessos pelo administrador.

| Caso | Resultado observado |
| --- | --- |
| P01 | Uma solicitação, cotação e pedido confirmado de R$ 200,00. Aprovação de outra obra recusada. DRE zerado antes da nota. |
| P02 | Uma entrada de 120 kg após receber 6 sacos. Reenvio idempotente e 4 sacos em aberto. |
| P03 | R$ 120,00 no DRE de outubro da Alameda e R$ 90,00 na Horizonte. Obra Controle com R$ 0,00 e Alameda com R$ 80,00 do pedido ainda a documentar. |
| P04 | Em 04/11 às 02:59:59 UTC, ainda 03/11 na Bahia, o formulário e o servidor recusaram a baixa para 04/11. A API ignorou o relógio adiantado enviado pelo cliente. A Conciliação também recusou o débito futuro. Ficaram R$ 120,00 em aberto e na previsão de 15/11, com caixa realizado e DRE de novembro zerados. |
| P05 | À meia-noite da Bahia em 04/11, a baixa de R$ 80,00 foi aceita no cenário. Após a baixa bancária, saldo de R$ 40,00. Após o pagamento direto pelo cliente, saldo zero e valores de caixa próprio e terceiro separados. A reabertura e a perda de resposta foram exercitadas no navegador. |
| P06 | A tentativa de estorno conciliado foi recusada. Desvincular e estornar reabriu R$ 80,00 e zerou a saída própria do caso. Estoque, baixa de terceiro e DRE por competência foram preservados. |

Passaram 127 testes em sete arquivos, incluindo a cadeia C9 e a API com PGlite descartável. Outros 240 testes passaram na rodada de autorização, restrições por ação e mutações de Conciliação. A regra rejeita a mutação antes de produzir novo fato financeiro. O DRE continua derivado do razão e dos mesmos documentos de origem. [Execução dos testes](../artifacts/compras-piloto-execucao/testes-finais.log) · [Acessos e conciliação](../artifacts/compras-piloto-execucao/acessos-conciliacao.log)

Na revisão final da alocação de adiantamentos, passaram 30 testes em quatro arquivos. A alocação para uma nota foi bloqueada antes da virada do dia na Bahia e liberada à meia-noite local. O caixa permaneceu com uma única saída pelo adiantamento original. A suíte também reexecutou C9 e a prova da API. [Adiantamentos e C9 após o ajuste de calendário](../artifacts/compras-piloto-execucao/adiantamentos-e-c9.log)

No Chromium, a prévia de diagnóstico passou nos cinco recortes da jornada. A confirmação por teclado devolveu o foco à data inválida, preservou o valor digitado e não chamou a API. Uma simulação de relógio do navegador adiantado confirmou que a rejeição do servidor também aparece no campo e permite corrigir o rascunho. O eixo dos campos ficou dentro de 1 px no desktop e os controles empilharam no celular. O axe aprovou os campos do pagamento e a região de DRE na jornada. A inspeção inicial do diálogo inteiro apontou um landmark de cabeçalho duplicado na estrutura compartilhada. O achado ficou registrado no log da primeira sonda. A ajuda de Compras, Pagamentos e Conciliação foi alinhada à regra e o manual foi gerado. [Sonda de navegador](../artifacts/compras-piloto-execucao/browser-sonda-final.log) · [Achado do cabeçalho](../artifacts/compras-piloto-execucao/browser-sonda.log) · [Checagem do manual](../artifacts/compras-piloto-execucao/manual-check.log)

O `npm run validate:local` passou. Os 15 cenários de Chromium no build padrão incluíram a jornada C9, o memorial anual, mensal e mensal fechado, os dois painéis do piloto, navegação por teclado e o recorte de permissão da Engenharia. A checagem adicional em desktop abriu a ajuda contextual, leu a regra de data e confirmou o retorno de foco e a preservação do rascunho. [Validação padrão](../artifacts/compras-piloto-execucao/validate-local.log) · [Chromium no build padrão](../artifacts/compras-piloto-execucao/browser-final.log) · [Prova da ajuda](../artifacts/compras-piloto-execucao/browser-ajuda.log)

O build local final passou no orçamento com **1.888.769 bytes gzip**, 2.559 abaixo do teto vigente. Passaram sete cenários no próprio build medido, com a jornada nos cinco recortes e dois testes de alocação, retomada e desfazimento. [Medição final](../artifacts/compras-piloto-execucao/bundle-calendario-bahia.json) · [Navegador no build final](../artifacts/compras-piloto-execucao/browser-calendario-bahia.log)

## Correção do cabeçalho do diálogo · 04/12/2026

O cabeçalho interno do diálogo de pagamento era anunciado como um segundo cabeçalho de página. A compilação anterior reproduziu `landmark-no-duplicate-banner` no Chromium em 390 px, tema Noite. O componente compartilhado passou a usar contêineres de layout para a faixa de título e para o rodapé. O título continua vinculado ao nome acessível do diálogo, e as ações mantêm seus controles. [Reprodução](../artifacts/compras-piloto-dialogo/reproducao.log) · [Componente compartilhado](../src/design-system/primitives/Dialog.jsx)

Com ECC Accessibility e MARCELL UI/UX Guardian, o axe passou a auditar o diálogo inteiro nos cinco recortes do C9. A prova exige título único e ausência de marcos de cabeçalho e rodapé de página dentro do diálogo. A sonda passou em nove cenários, incluindo os formulários de Compras e Orçamento, a gaveta de Equipamentos e o retorno ao menu após fechar o formulário. A faixa superior de 50 px coincidiu pixel a pixel com as capturas anteriores nos cinco recortes. O Impeccable não apontou achados mecânicos no componente. A revisão de ajuda confirmou que os guias existentes continuam descrevendo o fluxo. [Sonda no Chromium](../artifacts/compras-piloto-dialogo/sonda-browser.log) · [Comparação visual](../artifacts/compras-piloto-dialogo/comparacao-visual.json) · [Impeccable](../artifacts/compras-piloto-dialogo/impeccable.json)

O formulário de solicitação de Compras passou nas seis larguras complementares de 360, 720, 767, 1024, 1366 e 1920 px. A prova verificou ações dentro da área visível, circulação do foco e seu retorno ao botão de abertura. O recorte de 720 × 450 exercitou a área CSS equivalente à metade de 1440 × 900. [Larguras complementares](../artifacts/compras-piloto-dialogo/larguras.log)

Os 36 testes dirigidos passaram, incluindo a cadeia C9, a API de DRE com PGlite descartável, a alocação de adiantamentos e um consumidor do diálogo. Na amostra, o DRE de outubro registrou R$ 120,00 na Alameda, R$ 90,00 na Horizonte e R$ 0,00 na Controle. Em novembro, a baixa de R$ 80,00 movimentou o caixa próprio e o custo realizado da amostra ficou em R$ 0,00. [Testes dirigidos](../artifacts/compras-piloto-dialogo/testes.log)

`npm run validate:local` passou em lint, manual, arquitetura, tipos e compilação. O build padrão mediu **1.888.785 bytes gzip** de JS e CSS, com **2.543 bytes de margem** sob o teto de 1.891.328. Nesse build passaram 20 cenários no Chromium, incluindo os cinco recortes do C9, memoriais anual, mensal e mensal fechado, painéis do piloto e recuperação de alocação. O cabeçalho duplicado fica encerrado como pendência técnica do piloto. [Validação padrão](../artifacts/compras-piloto-dialogo/validate-local.log) · [Medição do bundle](../artifacts/compras-piloto-dialogo/bundle.json) · [Chromium no build padrão](../artifacts/compras-piloto-dialogo/browser-final.log)

A Administração define os acessos do ensaio em **Central do Administrador → Usuários e permissões**. Os perfis usados na validação pertencem às amostras fictícias locais.

## Abertura do piloto acompanhado · 04/12/2026

Ambiente aberto em [127.0.0.1:42981](http://127.0.0.1:42981/), com a empresa fictícia MARCELL Piloto Compras recebida pela opção ARCD da aplicação. A abertura foi conferida no Chromium. A base começou em 23/10/2026 no relógio do cenário, com Alameda, Horizonte e Controle, nenhum pedido, recebimento ou nota, e os seis valores iniciais de DRE em zero. A janela com os operadores permanece a aprovada para 07 a 11/12. [Verificação da abertura](../artifacts/compras-piloto-operadores/verificar-abertura.log)

Na abertura técnica, existia apenas a conta fictícia inicial da Administração. O administrador cria os membros, define telas e obra e ativa os respectivos logins na Central. Use endereços de teste no domínio `compras-piloto.invalid`. Após cadastrar um membro, feche a janela de PIN e escolha **Ativar login** nas ações do membro. Cada operador usa a senha de teste entregue pelo administrador. Antes de P01, o administrador edita a Alameda em **Obras** e indica o **Engenheiro de campo responsável** para que a alçada siga para a Engenharia da obra. [Acesso inicial da Administração](../artifacts/compras-piloto-operadores/acesso-inicial.txt)

A sessão usa uma cópia fixa do `dist` aprovado na correção do cabeçalho, com 1.888.785 bytes gzip. O HTML de entrada, antes da injeção do relógio local de ensaio, tem SHA-256 `c4f30cabf286538291dc962d9d2e06cc6fdefb0b265b828aceddaeb891e605d0`. A gravação e a auditoria do ensaio ficam em arquivo local. O servidor aplica as políticas e projeções de Compras do ERP sobre a base fictícia, com autenticação local e rotas externas bloqueadas. [Servidor do ensaio](../artifacts/compras-piloto-operadores/servidor.mjs) · [Referência automatizada reexecutada](../artifacts/compras-piloto-operadores/referencia-automatizada.log)

Uma cópia descartável separada passou pelos seis casos via API local. A prova conferiu ativação em ato administrativo, negação de acesso cruzado, rejeição antes da virada do dia na Bahia, repetição idempotente e estorno. A cópia terminou com R$ 120,00 no DRE da Alameda, R$ 90,00 na Horizonte e R$ 0,00 na Controle em outubro, com R$ 0,00 de custo realizado em novembro. Esses resultados são a referência técnica para a observação com os operadores. [Execução na cópia descartável](../artifacts/compras-piloto-operadores/prova-seis-casos.log)

### Registro de acompanhamento e aceite

O ECC Browser QA orienta a observação da jornada e a distinção entre evidência automatizada e decisão do operador. A facilitação anota o identificador da operação, a competência e a evidência observada antes de pedir o aceite. Em P04 e P05, usar a virada de 03 para 04/11 no relógio fictício. No estorno, a Administração desfaz primeiro a conciliação e o Financeiro confere a obrigação e o DRE. Os resultados técnicos de referência estão na matriz P01–P06 acima.

| Caso | Participante ou código de teste | Evidência observada e ID de origem | Aceite de UI/UX | Aceite de DRE por obra |
| --- | --- | --- | --- | --- |
| P01 · Solicitação, aprovação e pedido | Operadores a designar na Central | Administração fictícia formalizou `SC-0001` (`9fw3fknkm7pg`). Aprovação e pedido a observar. | Pendente de aceite humano | Pendente de aceite humano. DRE técnico conferido na solicitação. |
| P02 · Recebimento parcial e reenvio | A designar na Central | A observar | Pendente | Pendente |
| P03 · Notas da Alameda e Horizonte | A designar na Central | A observar | Pendente | Pendente |
| P04 · Baixa futura e previsão | A designar na Central | A observar | Pendente | Pendente |
| P05 · Baixas e vínculo bancário | A designar na Central | A observar | Pendente | Pendente |
| P06 · Desvínculo e estorno | A designar na Central | A observar | Pendente | Pendente |

O aceite de UI/UX deve registrar o dispositivo, o tema e a ação observada. No aceite financeiro, registrar os valores por obra em outubro e novembro, a nota de origem, o saldo antes e depois da baixa e o resultado do estorno. Os registros realizados pelo administrador ou pelos operadores e o aceite explícito entram nesta matriz após a sessão humana.

### Retomada em 07/12/2026

Servidor em loopback reativado com a mesma cópia do build e a base fictícia preservada. A conta inicial de Administração entrou com as 65 abas do perfil e acesso às três obras. A área de Compras ficou aberta na Residencial Alameda, com a fila vazia e a ação **Nova solicitação** disponível para P01. A sessão humana e os aceites permanecem pendentes de observação.

### P01 · Solicitação formalizada em 07/12/2026

Na Residencial Alameda, a Administração fictícia usou **Entrada assistida → Ler texto localmente** com o texto da amostra de cimento. A leitura encontrou `MAT-1` no catálogo. A revisão confirmou **10 sacos de 20 kg**, equivalentes a **200 kg**, necessários em 31/10/2026 no calendário do cenário. O ERP confirmou `SC-0001`. A consulta reaberta pela fila confirmou obra, material, prazo e a situação **Aguardando aprovação**. A base local conservou a linha original, o vínculo ao catálogo, o fator de conversão e um único evento de formalização. A aprovação `apr_mxddiy8f_y3bhxh` permanece em andamento na etapa **Engenheiro da obra**, com cotação e pedido a executar.

O projetor de DRE foi executado sobre a base persistida após a solicitação. Em outubro e novembro, **Alameda, Horizonte e Controle ficaram em R$ 0,00 de custo realizado**. A Alameda também ficou sem título a pagar e sem lançamento de estoque. A quantidade solicitada constitui demanda de compra. O compromisso financeiro começa na etapa de pedido e o custo realizado da amostra depende da nota.

O ECC Browser QA e o MARCELL UI/UX Guardian orientaram a revisão. Ao usar **Consultar versão atual** em uma edição protegida anterior, a tela falhou com a referência `ARCD-15LZYCG`. A edição foi preservada. A revisão de salvamento foi corrigida no código local para mostrar **Não informado** quando o valor em comparação é nulo. Os controles e as instruções existentes da ajuda descrevem o mesmo procedimento de conferência.

O teste de regressão reproduziu a falha no build original. No build corrigido, passaram 12 verificações no Chromium nos temas Preciso e Noite a 390 e 1440 px, incluindo consulta por teclado, auditoria axe do diálogo, retorno de foco e preservação da edição ao fechar. A tentativa inicial em servidor de desenvolvimento excedeu o tempo de navegação e foi repetida na compilação local. Passaram também os cinco recortes da jornada C9, 18 testes dirigidos e `npm run validate:local`. [Recuperação no Preciso](../artifacts/compras-piloto-operadores/recuperacao-build-marcell.log) · [Recuperação no Noite](../artifacts/compras-piloto-operadores/recuperacao-build-noite.log) · [Jornada C9](../artifacts/compras-piloto-dialogo/e2e-42991.json)

O build corrigido foi ativado no piloto em loopback. Ele mediu **1.888.717 bytes gzip**, com **2.611 bytes de margem** sob o teto vigente. O HTML de entrada tem SHA-256 `6b0b103529f75384749cf351c958ce15a6dd094335c694760b672ea1b5168eec`. A versão anterior ficou arquivada localmente. Após reiniciar o servidor, a API confirmou a mesma solicitação, um evento de formalização, uma conta de Administração e o DRE zerado nas seis combinações de obra e mês. A aprovação, a cotação e o pedido seguem para a sessão com os operadores. A definição desses acessos continua na Central. [Orçamento do bundle](../artifacts/compras-piloto-operadores/bundle-recuperacao.json)
