# Roteiro da conciliação pelo extrato Inter

## 1. Comparação e alinhamento

Implementada e validada localmente. Em **Consultar Inter**, a lista organiza data, movimento, valor, situação e ação. Datas seguem o formato brasileiro, valores usam a mesma margem à direita e os registros preservam a ordem de leitura no celular.

**Comparar extratos** coloca Banco Inter e Extrato importado sob os mesmos campos. A lista de candidatos considera somente registros da conta consultada e identifica referências em comum. O filtro de situação reduz a fila. Voltar à lista preserva o período e o filtro.

## 2. Confirmar que é o mesmo movimento

Implementada localmente. Em **Comparar extratos**, informar a referência completa do comprovante. O servidor confirma o movimento no Inter e confere conta, data, valor e evidência no registro importado. O ERP grava a associação com operador e horário. A referência aparece de forma abreviada na tela. Consultas e importações posteriores reconhecem a origem associada.

## 3. Importar e revisar um movimento

Implementada localmente. Em **Consultar Inter**, movimentos com situação **A importar** e referência única oferecem **Importar e revisar**. A caixa mostra o movimento antes da importação. O servidor confere a identidade no banco e reaplica a deduplicação sob bloqueio. A revisão abre no mesmo lugar com o movimento pendente. A associação à fatura ou ao lançamento continua pelo comando financeiro vigente.

## 4. Refinar a revisão no celular

Implementada no fluxo de importação e revisão do extrato. O rodapé compartilhado mantém **Importar e revisar** e **Confirmar vínculos** visíveis, com altura de toque e margem de segurança no celular. A confirmação exibe o valor selecionado. O retorno mantém o período e a situação consultados, com foco de volta à linha ou ao filtro quando a linha sair do recorte.

Validação em navegador local com dados fictícios, nos temas Preciso, Noite e Cristal, a 1.440 px e 390 px. O teste abriu a linha pelo teclado, importou apenas o movimento escolhido entre dois de mesmo valor, conferiu a ação fixa durante a rolagem, confirmou um vínculo de teste e verificou o retorno do foco ao filtro.

## Critérios financeiros

A comparação consulta dados da MRC. A confirmação reaproveita o movimento e o registro financeiro de origem. Conferir a P1-08, o caixa, o DRE e a separação das empresas antes da publicação. O desconto da P1-08 depende do comprovante.

Os testes locais verificaram que a importação individual cria um único movimento pendente, preserva os eventos do caixa e do DRE e reaproveita o mesmo registro ao repetir a solicitação. Nenhum registro financeiro real foi alterado nesta etapa.
