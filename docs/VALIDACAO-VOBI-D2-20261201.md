# D2 — piloto de retenções informadas em notas de fornecedores

Em 01/12/2026, o responsável selecionou notas de fornecedores com retenção já informada como primeiro recorte para conferência com a Contabilidade. O piloto usou a cópia local `C:/Users/hygor/AppData/Local/Temp/marcell-d1-cc766233ed/checkout`, sobre a base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e` e com as alterações locais preservadas. Conferimos SHA-256 idêntico ao checkout original para os comandos de notas e pagamentos, o saldo da nota, o razão, a projeção e o diálogo de pagamento.

## Resultados

O roteiro salvou e aprovou notas sintéticas e tentou registrar um pagamento por nota usando os comandos do financeiro, sem banco. Valores em reais. A coluna de razão inclui a posição lida também na projeção da obra.

| Cenário | Bruto | Retido informado | Líquido | Pagamento registrado | Saldo na tela após o pagamento | Saldo no razão após o pagamento | Custo no DRE antes e depois |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Controle sem retenção | 100 | 0 | 100 | 100 | 0 | 0 | 100 |
| Retenção parcial | 100 | 5 | 95 | 95 | 0 | 5 | 100 |
| Caso-limite de líquido zero | 100 | 100 | 0 | 1 | 99 | 99 | 100 |

- **Origem e saldo.** O comando da nota calculou os líquidos de R$ 100, R$ 95 e R$ 0. Na retenção parcial, a tela marcou a nota como paga, enquanto o razão manteve R$ 5 vinculados à mesma nota. No caso-limite, a leitura do saldo substituiu o zero pelo bruto, e o comando aceitou R$ 1. Esse caso verifica o tratamento de um zero explícito no software.
- **DRE e caixa.** O razão e a projeção mensal da obra registraram custo de R$ 100 uma vez por nota, inclusive depois do pagamento. A saída de caixa acompanhou exclusivamente os pagamentos simulados de R$ 100, R$ 95 e R$ 1. O piloto não executou recolhimento, estorno nem persistência pela API.
- **UI/UX.** A inspeção do diálogo confirmou que o valor sugerido vem da função de saldo exercitada pelo roteiro. A interface deve permitir conferir bruto, retido informado e saldo do fornecedor, com termos distintos para retenção tributária e garantia. O auxílio contextual e o manual devem acompanhar qualquer ajuste visível. Nesta etapa, a verificação foi de código e de funções, sem revisão visual em navegador.

## Evidências e reprodução

O ambiente local usou configuração fictícia e bloqueio de conexões externas no processo Node. Nenhum dado real, acesso à produção ou publicação. As únicas adições da etapa são este registro, o apontamento no roadmap e os artefatos do diagnóstico.

- **Referência.** 48 testes aprovados, zero falhas ou pulos, em cinco arquivos. [Log](../artifacts/vobi-d2-20261201/d2-referencia.log) · [Comando e código de saída](../artifacts/vobi-d2-20261201/d2-referencia-result.json).
- **Reprodução.** Usou `node <raiz-da-cópia>/run-job.mjs d2-diagnostico <caminho-absoluto>/diagnostico.mjs`. O executor usa a pasta `checkout` como diretório de trabalho, registra a execução e reserva nomes únicos para as evidências. [Roteiro](../artifacts/vobi-d2-20261201/diagnostico.mjs) · [Saída](../artifacts/vobi-d2-20261201/d2-diagnostico.log) · [Comando e código de saída](../artifacts/vobi-d2-20261201/d2-diagnostico-result.json).

## Decisões para o próximo passo

1. Preservar o líquido zero informado e impedir o registro de pagamento do fornecedor quando o saldo for zero. Exercitar tanto nota sem líquido registrado, que usa o bruto como fallback histórico, quanto nota com líquido explicitamente zero, inclusive no fluxo com pedido vinculado. Implementado localmente na rodada abaixo.
2. Com a Contabilidade, definir o destino dos R$ 5 do exemplo parcial, quem recolhe, vencimento, classificação, evidência e estorno. Se o recorte exigir uma obrigação tributária separada, validar o vínculo à nota, a baixa do fornecedor, a liquidação do tributo e a ausência de custo duplicado.
3. Depois da definição, validar a mudança pela API e em banco local descartável. Conferir DRE e caixa nos mesmos cenários e revisar diálogo, ajuda e manual nos temas Preciso e Noite em desktop e celular.

## Correção local do líquido zero

Em 01/12/2026, a leitura do valor de pagamento passou a preservar zero explícito na normalização da nota, na fila, no diálogo e no comando financeiro. Notas antigas com líquido ausente continuam usando o bruto como referência. A validação bloqueia qualquer pagamento positivo quando a nota tem saldo zero, incluindo R$ 0,01. A fila exibe **Sem saldo para o fornecedor**, deixa a conferência fiscal disponível quando pendente e preserva o histórico. A ajuda para Financeiro e Compras e o manual gerado foram atualizados.

A validação usou uma nova cópia em `C:/Users/hygor/AppData/Local/Temp/marcell-d2-7c05c0e352/checkout`, na mesma revisão-base. Os nove arquivos de código, teste, ajuda e manual alterados na rodada têm hashes iguais no original e na cópia. A conferência dos 2.268 arquivos selecionados para a cópia identificou somente essas nove diferenças em relação à captura inicial. [Comparação SHA-256](../artifacts/vobi-d2-20261201/correcao/hashes-alteracoes.json).

- **Regressão e integração.** O teste novo falhou antes da correção porque o comando aceitou R$ 0,01 para nota com líquido zero e pedido vinculado. Depois, 64 testes direcionados e 213 testes de autorização e integração com mocks passaram, sem falhas ou pulos. A integração emitiu dois avisos de `upsert` ausente em mock do índice de login. [Antes](../artifacts/vobi-d2-20261201/correcao/antes.log) · [Testes direcionados](../artifacts/vobi-d2-20261201/correcao/testes-result.json) · [Integração](../artifacts/vobi-d2-20261201/correcao/api.log).
- **DRE e caixa.** A reprodução confirmou custo de R$ 100 no razão e na projeção da obra, saldo do fornecedor de R$ 0 e saída de caixa de R$ 0 no caso-limite. O comando recusou a tentativa. O razão ainda mantém o valor bruto da nota na posição geral. No caso parcial, a saída permaneceu R$ 95 e a divergência de R$ 5 após a baixa continua pendente. [Reprodução após a correção](../artifacts/vobi-d2-20261201/correcao/diagnostico-pos.log).
- **Interface.** Quatro cenários com Chromium, API simulada, Preciso e Noite em 1440 e 390 px. A fila mostrou saldo zero sem botão de pagamento e histórico acessível por teclado. A nota parcialmente retida continuou sugerindo R$ 95 no diálogo. A referência visual anterior foi o build local preservado da D1. Na mesma fila, o indicador **Autorizado a pagar** ainda mostra R$ 100 para o caso parcial de R$ 95 no cartão. Esse indicador e seu detalhamento precisam do aceite da D2. [Navegador antes](../artifacts/vobi-d2-20261201/correcao/browser-antes.log) · [Navegador depois](../artifacts/vobi-d2-20261201/correcao/browser.log) · [Preciso móvel](../artifacts/vobi-d2-20261201/correcao/browser-d2-marcell-390.png) · [Noite desktop](../artifacts/vobi-d2-20261201/correcao/browser-d2-noite-1440.png).
- **Validação local.** `npm run validate:local` passou em lint, arquitetura, tipos e compilação. O manual ficou sincronizado com 150 guias. A rodada usou dados sintéticos e configurações fictícias. A integração com persistência real, o recolhimento, o estorno tributário e a publicação permanecem fora da validação realizada. [Log da validação](../artifacts/vobi-d2-20261201/correcao/validate.log).

## Indicador e memorial de pagamentos

Em 01/12/2026, o indicador **Autorizado a pagar**, o filtro **Autorizadas a pagar** e o memorial passaram a consultar as mesmas notas com saldo do fornecedor no recorte de obra da fila. O resumo conta cada nota uma vez, pela obra da nota, inclusive quando o custo está rateado. O memorial preserva a identificação da nota, o vencimento e o acesso à Central de documentos. A ajuda explica a diferença em relação à posição geral do razão. O manual foi regenerado.

- **Antes e depois.** No cenário sintético com uma nota de R$ 100 rateada em duas obras e saldo do fornecedor de R$ 95, o indicador e o memorial mostravam R$ 105. O cálculo anterior somava o bruto rateado e incluía R$ 5 residuais de outra nota cujo fornecedor já tinha sido pago. Agora o indicador e o memorial mostram R$ 95, com uma linha para a nota em aberto, e o cartão continua em R$ 95. A posição geral exibe R$ 205 nas duas versões. Na segunda obra, o razão mantém R$ 60 do rateio e o saldo autorizado fica em R$ 0, em linha com o recorte da fila. [Log anterior](../artifacts/vobi-d2-20261201/indicador/indicador-baseline.log) · [Log final](../artifacts/vobi-d2-20261201/indicador/indicador-final.log).
- **DRE e caixa.** A reprodução dos três cenários anteriores gerou saída byte a byte idêntica, incluindo custos, caixa e posição no razão. Nenhuma regra de reconhecimento, liquidação ou classificação foi alterada. [Resultado financeiro](../artifacts/vobi-d2-20261201/indicador/dre.log).
- **UI/UX e testes.** 61 testes direcionados passaram, sem falhas ou pulos. Quatro cenários sintéticos no Chromium passaram nos temas Preciso e Noite, em 1440 e 390 px, com filtro de obra, abertura por teclado, Escape devolvendo o foco, vencimento visível e o diálogo ainda sugerindo R$ 95. [Testes](../artifacts/vobi-d2-20261201/indicador/testes-final.log) · [Roteiro de navegador](../artifacts/vobi-d2-20261201/indicador/browser-d2.mjs) · [Preciso móvel](../artifacts/vobi-d2-20261201/indicador/indicador-final-marcell-390.png) · [Noite desktop](../artifacts/vobi-d2-20261201/indicador/indicador-final-noite-1440.png).
- **Cópia de validação.** Base `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e`, cópia `C:/Users/hygor/AppData/Local/Temp/marcell-d2-indicador-7fcd3ca6b4/checkout`. Quatro arquivos de interface, ajuda e manual diferiram da captura inicial e têm os mesmos hashes no checkout e na cópia. O orçamento do pacote passou com 1.891.049 bytes gzip, 279 abaixo do teto. [Hashes](../artifacts/vobi-d2-20261201/indicador/hashes-alteracoes.json) · [Métricas](../artifacts/vobi-d2-20261201/indicador/bundle-final-metrics.json).
- **Validação local.** `npm run validate:local` passou no estado final, com lint, arquitetura, tipos e compilação. [Comando e código de saída](../artifacts/vobi-d2-20261201/indicador/validar-final-result.json) · [Log](../artifacts/vobi-d2-20261201/indicador/validar-final.log).

O responsável confirmou que a Contabilidade ainda está definindo o tratamento do valor retido. A D2 permanece aberta para esse tratamento, incluindo quem recolhe, classificação, vencimento, evidência e estorno. A rodada foi local, com API simulada no navegador, sem persistência real ou publicação.
