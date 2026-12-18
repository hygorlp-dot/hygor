# Conferência histórica por contrato e conta contábil

A ponte offline relaciona a fonte por ID, o contrato e a obra, os eventos e valores do razão gerencial na v24, a DRE no corte e a linha analítica de balancete apoiada pelo razão contábil. A prova utiliza a [base sintética de contratos e títulos](../artifacts/candidata-financeira-20261203/snapshot-sintetico.json), o [comparativo da v24](../artifacts/candidata-financeira-20261203/comparacao-historicos.json) e uma [extração contábil sintética com valores previstos de forma independente](../scripts/fixtures/contract-history-extract.json). Não houve leitura ou escrita remota nesta prova.

## Entrega da extração autorizada

| Origem | Campos e condições para uma primeira amostra de 2026 |
| --- | --- |
| Entidade, contratos e dossiê | Uma exportação por CNPJ e empresa do ERP em BRL. Incluir ID original, obra, cliente pseudonimizado, versão da via vigente em 2026, aditivos, datas e evidências das obrigações relevantes. Preservar IDs entre arquivos. Separar modalidades e incluir uma origem sem diferença. |
| ERP financeiro e origem técnica | Exportar o snapshot autorizado com domínios consolidados e tabelas nativas. Incluir títulos, medições, baixas, estornos, conciliações, extratos de referência, datas e identificadores, mesmo se cancelados. Indicar vínculos comprovados entre dados legados e nativos. Preservar fechamentos afetados e extrair a projeção anterior para os mesmos cortes. Começar pelo mês da cobrança ou competência e pelo mês da baixa ou estorno quando diferente. |
| Contabilidade | Balancete analítico e razão auxiliar dos mesmos meses fechados, com conta, competência, IDs dos lançamentos, datas, débitos, créditos e alocação por obra e contrato. Quando o balancete for agregado, o contabilista precisa fornecer memória de decomposição no razão. Informar contas de receita, disponibilidades, recebíveis e passivo contratual, com o tratamento dos valores administrados. |

Conservar os originais em local restrito. Na cópia de trabalho, vincule cada linha contábil ao `entityId`, `workId`, `contractId`, mês e métrica do comparativo. Use valores em centavos. Para receita, normalize o efeito líquido de reversões. Para caixa, compare o movimento pertinente à fonte no mês. Para recebíveis e passivo contratual, compare o saldo no fim do mês. Em caso de agregação, mantenha a decomposição que ligue conta e lançamentos a cada origem. Um documento indisponível deve gerar uma lacuna explícita, sem valor presumido.

```powershell
node artifacts/candidata-financeira-20261203/comparar-historicos.mjs artifacts/candidata-financeira-20261203/snapshot-sintetico.json artifacts/candidata-financeira-rc2/projecao-historica.json
node scripts/verificar-ponte-contratual.mjs scripts/fixtures/contract-history-extract.json artifacts/candidata-financeira-rc2/projecao-historica.json artifacts/candidata-financeira-rc2/ponte-contabil.json
```

O [resultado executado](../artifacts/candidata-financeira-rc2/ponte-contabil.json) traz hashes das entradas, IDs dos documentos, razão e conta contábil, valor anterior, atual, esperado, diferença e tratamento. A ponte veta mistura de empresa, de amostra real com sintética e reutilização de uma linha contábil. Reutilização de um lançamento contábil em contas diferentes exige linhas distintas com decomposição. A linha `AUS-02` demonstra posição gerencial de R$ 200 sem posição contábil documentada. Cinco linhas recompuseram o valor esperado no ensaio. Os testes também demonstraram a detecção de diferença de um centavo.

| Caso, período e origem | Antes → esperado | Diagnóstico e simulação proposta |
| --- | --- | --- |
| `DATA-02`, fevereiro, título `tit-can`, baixa `sett-can` | Receita R$ 0 → R$ 120,01 | Período. Reprojetar fevereiro em cópia, manter a baixa de março e conferir caixa e carteira nos dois cortes. |
| `EST-03`, março, medição `med-estorno`, baixa `r` | Caixa R$ 400 → R$ 0 | Projeção. Preservar a baixa estornada e recompor o caixa. Conferir que o título permanece no saldo e a receita original segue em fevereiro. |
| `ENT-02-REV` e `ENT-02-PAS`, fevereiro, `med-entrada` e `COB-QA-01` | Receita R$ 200 → R$ 0. Passivo histórico sem valor comparável → R$ 200. | Classificação. Só aplicar após comprovar a natureza da entrada e sua exigibilidade no instrumento real. Rodar a mesma projeção com e sem a classificação proposta na cópia. |
| `ESP-02`, fevereiro, `med-estorno` e espelho nativo | Receita R$ 1.000 → R$ 1.000 | Origem. Preservar identificação de origem e controlar a deduplicação. Sem alteração de valor. |
| `AUS-02`, fevereiro, `med-entrada` | Recebível R$ 200 na origem. Saldo contábil indisponível. | Informação. Pedir razão analítico, conta e IDs do lançamento de fevereiro e reapurar. |

Na amostra real, congele o snapshot e a referência do fechamento antes de simular. Faça a reprojeção em cópia, prepare uma lista de diferenças por origem e confronte totais compatíveis de DRE, caixa, recebíveis, posição contratual e balancete. Se houver erro na fonte, registre no plano valor, versão, autoria, motivo e vínculo anterior e proposto. Se a origem estiver correta e a diferença vier da projeção, conserve o dado e identifique a versão anterior da projeção em separado. Simule a retomada, repita a comparação e restaure a cópia inicial para provar reversibilidade. A reaplicação sobre os mesmos insumos deve reproduzir os mesmos IDs e deltas. Fechamentos e correções reais dependem de aprovação da simulação e do tratamento pela Contabilidade e pelo Financeiro.

### Recorte complementar para a v26

O recorte solicitado é uma competência fechada da entidade MARCELL, mais a anterior e a posterior, com a primeira competência aberta abrangida pelas correções. Contabilidade informa os meses e entrega saldos de abertura e fechamento em bases equivalentes. A primeira seleção começa pelos casos abaixo e se amplia se o resultado mostrar outras origens com a mesma causa. A execução depende dos arquivos autorizados e de cópia de conferência segregada do piloto fictício.

| Responsável e seleção | Campos e documentos para conferir | Comparação e tratamento simulado |
| --- | --- | --- |
| RH e Financeiro, folha CLT com dedução de adiantamento e folha sem dedução no mesmo recorte | ID pseudonimizado do empregado, competência e versão do holerite, rubrica, lote, ID e data do adiantamento, título e parcela, ID da baixa e identificação do extrato. | Cruzar holerite, aplicação, movimentações e razão. Comparar custo anterior e reprojetado, líquido original, saldo da carteira e caixa. Se houver lançamento genérico duplicado, listar o vínculo proposto com evidência e manter versão antes e depois em cópia. |
| Fiscal, notas registradas com retenção explícita e respectivas baixas | Chave do documento, tipo de retenção, município da prestação, responsável fiscal, vencimento confirmado, guia, autenticação de pagamento e vínculo com obra ou centro de custo. | Cruzar custo bruto, saldo líquido do fornecedor e obrigação por tributo. Marcar prova ausente para destinatário, classificação ou pagamento. A eventual diferença entre razão gerencial e balancete identifica conta e competência. |
| Administração e Financeiro, uma divergência anterior e uma posterior em torno da data de corte | Origem, ID, competência, data de efeito, movimentos e dependências, versão da fotografia do fechamento e data da emissão original. | Simular o recorte em cópia. Registrar por que a pendência pertence ou não ao período e conferir se o snapshot original é preservado. |
| Tesouraria, saída ou entrada sem classificação | Conta pseudonimizada, ID externo/FITID, lote de importação, data de movimento e valor. | Reconciliar o saldo da conta e a diferença com o caixa gerencial. Preservar identidade e fila da pendência até se comprovar a origem por documento. |
