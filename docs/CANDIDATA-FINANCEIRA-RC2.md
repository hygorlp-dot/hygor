# Fechamento técnico da candidata financeira RC2

**A liberação financeira e a operação integrada continuam pendentes.** O escopo demonstrado continua sendo o piloto isolado com dados fictícios e integrações externas desativadas. A RC2 dá continuidade ao [parecer v24](CANDIDATA-FINANCEIRA.md) e às [evidências da auditoria contábil](AUDITORIA-CONTABIL-CPC47.md).

## Versão e escopo verificado

Pacote `2.0.0`, projeção `2026-12-contraprestacoes-antecipadas-v24`, checkout `C:/dev/repositorio-mrc`, branch `codex/company-isolation-final-20261119`, base Git `cc4463f52955f1e0c6b5a1762c4bee7f1878b88e` e alterações locais identificadas por hash. RC2 identifica a compilação e os instrumentos de conferência. As regras, migrações e versão da projeção financeira são as da v24. Não houve publicação ou migração remota. [Manifesto da candidata](../artifacts/candidata-financeira-rc2/versao.json) · [Configuração de compilação](../vite.config.mjs)

| Validação | Resultado e âmbito |
| --- | --- |
| Entrada de R$ 200 | Verificado localmente com cobrança antes da transferência. A previsão fica fora do recebível, a emissão gera R$ 200 a receber e o passivo no razão, e a baixa gera caixa de R$ 200 com receita zero. Reimportação e repetição preservam um efeito de baixa, com o corte do Portal na emissão. [Prova](../server/contract-revenue-candidate.test.js) |
| Aditivo de R$ 1.000 → R$ 1.200 | Verificado localmente para a mesma obrigação e 40% ativos e reconfirmados na data efetiva. Sob a premissa de ajuste cumulativo, R$ 480 de receita acumulada e R$ 80 de ajuste, sem segunda cobrança ou baixa. O cálculo preparado permanece isolado da gravação. [Prova de cálculo](../server/contract-revenue-candidate.test.js) · [Fichas reais a decidir](CANDIDATA-FINANCEIRA-DECISOES.md) |
| Estorno e origem da receita | A regressão v24 conserva R$ 1.000 de faturamento de fevereiro no cenário com contrato de R$ 2.500 e boletim de 40%, baixa de março estornada e uma fonte de reconhecimento. [Regressão](../server/contract-revenue-candidate.test.js) |
| Histórico | Cinco linhas do conjunto sintético recompuseram o esperado e uma ficou sem posição contábil comparável. Há detecção de diferença de um centavo e guardas contra cruzamento de empresas e reutilização da linha de balancete. Repetir a simulação com os mesmos insumos gerou arquivo idêntico. [Procedimento e extração](CANDIDATA-FINANCEIRA-HISTORICO.md) · [Resultado](../artifacts/candidata-financeira-rc2/ponte-contabil.json) |
| Recuperação | PGlite restaurou as 1.005 linhas do backup lógico da v24. Na RC2, o ensaio restaurou também a referência privada e a cópia separada de um anexo de teste. Antes da cópia o resolvedor devolveu 404. Após conferir o SHA-256 dos bytes, devolveu 200 para a empresa e obra autorizadas e 403 para outra empresa. Graph e Storage foram simulados. [Teste](../server/company-backup.test.js) · [Resultados](../artifacts/candidata-financeira-rc2/vitest-dirigido.log) |

## Orçamento do bundle

O controle mede a soma do Node `gzipSync` sobre cada `.js` e `.css` elegível de `assets` do build. O teto total continua em **1.891.328 bytes** e o teto genérico de cada JS em 204.800 bytes. A v24 mediu **1.925.800 bytes**, excesso de **34.472**. É um agregado do build, não um único arquivo acima do limite na v24. O excesso acompanhou a fragmentação de módulos maiores e o crescimento do JavaScript desde a referência de novembro. O grupo experimental único ultrapassou o limite individual. Outras variantes anteciparam módulos operacionais para o login ou o Portal. [Regra original](../scripts/bundle-budgets.mjs) · [Base v24](../artifacts/candidata-financeira-20261203/bundle-v24-final.json) · [Experimentos](../artifacts/candidata-financeira-rc2/topologia.jsonl)

A RC2 agrupa código operacional que fica fora das dependências estáticas do login, ERP, Portal do Cliente e entradas públicas de fornecedor. O máximo configurado no agrupador segmenta os grupos para respeitar o teto por arquivo. As telas legadas que antes tinham um divisor local voltaram a ser compiladas junto à área autenticada. O controle passou com **1.889.961 bytes gzip**, redução de **35.839**, com **1.367 bytes de folga**, inclusive na compilação sem mapas. Ambas usaram Windows, Node 24.18.0 e o comando local do Vite. O teto e o conjunto de extensões medido permaneceram iguais. [Lógica de divisão](../scripts/deferred-operational-chunks.mjs) · [Resultado do controle](../artifacts/candidata-financeira-rc2/bundle-final.json) · [Compilação sem mapas](../artifacts/candidata-financeira-rc2/bundle-sem-mapas.json)

| Fecho de imports estáticos JS | v24 | RC2 |
| --- | ---: | ---: |
| Login público | 4 arquivos, 133.834 bytes gzip | 4 arquivos, 134.166 bytes gzip |
| ERP após autenticação | 14 arquivos, 554.425 bytes gzip | 12 arquivos, 676.150 bytes gzip |
| Portal do Cliente | 6 arquivos, 296.515 bytes gzip | 6 arquivos, 282.225 bytes gzip |

A redução total veio com custo adicional de **121.725 bytes gzip** após a autenticação. É um compromisso desta candidata. A medição aponta bytes e arquivos carregáveis, sem estimar latência em rede real. O login público não puxa os grupos deferidos. O exame em navegador cobre as entradas e as telas afetadas. [Comparativo das entradas](../artifacts/candidata-financeira-rc2/topologia-final.jsonl)

Para reproduzir o controle da compilação sem mapas em uma pasta local distinta, use o build local para evitar o prebuild de produção.

```powershell
npm run build:local -- --sourcemap false --outDir artifacts/candidata-financeira-rc2/build-sem-mapas
$env:BUNDLE_DIST_DIR='artifacts/candidata-financeira-rc2/build-sem-mapas'
$env:BUNDLE_REPORT_PATH='artifacts/candidata-financeira-rc2/bundle-sem-mapas.json'
npm run quality:bundle
```

## Verificação, piloto e integrações

Usados nesta rodada o ECC `verification-loop` para seleção dos controles e separação da evidência local, o roteiro ECC `code-reviewer` para revisar o diff e as fronteiras de origem e o ECC `e2e-testing` para isolamento dos cenários, execução por build e rastreio das falhas. Os totais da v24 e da RC2 têm casos em comum. A prova anterior de PostgreSQL 17.12 real e descartável preserva seu escopo. A RC2 não repete esse ensaio sobre um ambiente de produção. [Vitest](../artifacts/candidata-financeira-rc2/vitest-geral.log) · [Lint e manual](../artifacts/candidata-financeira-rc2/lint.log) · [Arquitetura](../artifacts/candidata-financeira-rc2/arquitetura.log) · [Tipos](../artifacts/candidata-financeira-rc2/tipos.log) · [Playwright](../artifacts/candidata-financeira-rc2/playwright.json) · [PostgreSQL da auditoria integrada](../artifacts/auditoria-integrada-20261202/resiliencia/postgres-restore.json)

A suíte Vitest passou em **5.939 testes**, com 25 condicionais pulados. O lote dirigido passou em 28 testes, incluídos na suíte geral. O navegador passou em **34 execuções** sobre `build-final`, sem pulos ou falhas. Incluiu a navegação pelos módulos autorizados, os dois portais, Compra, Engenharia, Comercial, casos financeiros e exportações PDF/XLSX. Lint, arquitetura, tipos, manual e as duas compilações locais passaram. A validação de bundle foi feita no Node 24 local e não substitui a execução do CI em Node 22.

| Integração ou sessão | Evidência local e condição de homologação |
| --- | --- |
| Banco e Conciliação | OFX fictício com conta, FITID, duplicação, saldo e reenvio em simulação. Para Banco Inter, TI e Financeiro precisam de conta e credencial de homologação, amostras autorizadas de movimentos e confirmação de revogação e deduplicação. Manter o piloto com sincronização e automação externa desativadas. |
| OneDrive e Storage | Backup lógico, leitura de manifesto, reabertura e autorização cruzada exercitados localmente com emuladores. TI deve identificar ambiente e namespaces isolados, contas de teste com permissão e sem permissão e versão de cada objeto. Medir RTO, RPO e integridade de banco e anexos juntos sob a identidade restaurada. |
| Portal e cotação do fornecedor | Entradas locais exercitadas com API simulada. Comercial, Compras e Engenharia precisam confirmar identidade, obra, expiração, revogação, não exposição entre empresas e documentos autorizados no destino de homologação. A assinatura de contratos segue documental e externa ao produto, conforme o modelo atual. |
| Usuários responsáveis | Roteiros para Engenharia, Suprimentos, Financeiro, Contabilidade e TI prontos. Participação e aceite dos responsáveis permanecem pendentes na RC2. [Roteiros de aceitação](ui-ux/aceite-usuarios.md) |

## Lista de encerramento

| Estado | Responsável e entrada necessária | Condição objetiva |
| --- | --- | --- |
| Corrigido e verificado no cenário local | Engenharia de software. Evidência da RC2 com hash e controles por arquivo e total. | Manter o resultado dos testes do contrato e do bundle na mesma candidata que irá à homologação. |
| Preparado e aguardando documentos | Financeiro e Comercial. Vias assinadas por obra, revisão e entidade em 2026, boletins, documentos de cobrança, extratos e razão analítico dos períodos da ocorrência e da baixa. | Rodar o comparativo com a amostra autorizada, explicar cada diferença material e aprovar a simulação de regularização antes de alterar históricos reais. [Extração](CANDIDATA-FINANCEIRA-HISTORICO.md) |
| Aguardando validação contábil | Contabilidade, com Engenharia e Comercial nas evidências de origem. Responder C01–C06 com documento, entidade, vigência e razão da decisão. | Aprovar referencial, principal ou agente, obrigações, progresso, aplicação de entrada e aditivos e conciliar as posições com a escrita da entidade. [Fichas](CANDIDATA-FINANCEIRA-DECISOES.md) |
| Aguardando homologação externa | TI e donos dos fluxos. Fornecer ambiente, contas de teste, credenciais segregadas, objetos e metas de recuperação. | Homologar somente as dependências essenciais ao uso autorizado, inclusive a restauração com permissões efetivas. |
| Aguardando aceite humano | Engenharia, Suprimentos, Comercial, Financeiro, Contabilidade, TI e Direção conforme o recorte. Participantes e critérios da sessão. | Registrar resultado, falhas, responsável e aceite sobre o manifesto da RC2, seguida de autorização da Direção para o escopo demonstrado depois dos itens pertinentes. |
