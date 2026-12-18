# Plano: pedidos, notas fiscais e caixa da obra em tabelas relacionais

Data: 07/12/2026. Base: `local/estado-producao-20261204` (f51e444b).
Origem: recomendação 2 da auditoria de 07/12/2026. Hoje o bloco gzip limita o
crescimento e a auditoria do financeiro: para conferir um bug de caixa foi
preciso baixar e descompactar a base inteira.

Status: **plano**. Nenhuma migration foi escrita nem aplicada. Não houve push,
PR ou deploy. O banco de produção foi consultado só com `select`.

---

## 0. Resumo

- Pedidos, notas fiscais (com pagamentos, rateios e retenções), caixa da obra e
  `reconciliationLinks` moram **só** dentro do gzip da linha
  `company_app_data/arced_ponto_v1`. Existe uma tabela para pedidos
  (`core_purchase_orders`), mas em produção ela está **vazia**.
- Proposta: tabelas `core_*` com chave de texto igual ao `id` legado, colunas
  tipadas derivadas para consulta, `payload` `json` com o objeto legado exato
  (texto e ordem das chaves preservados) e `position`. Um montador único,
  chamado por **todo** leitor da base (tela, DRE, portal, sombra financeira,
  caminho sob bloqueio), recompõe `data.pedidos`, `data.notasFiscais` e
  `data.caixaObra` com a mesma forma, a mesma ordem e o mesmo texto. Assim,
  `ledger.js` e `dre-projection.js` **não mudam**.
- Transição: sombra em lote → escrita dupla de melhor esforço → escrita dupla na
  mesma transação → corte da leitura por chave de ativação (o gzip continua
  sendo gravado) → fim da gravação no gzip. Até a penúltima etapa, a reversão
  é só desligar a chave.
- **Recomendação: começar pela fatia F0+F1 (pedidos).** Ela completa uma tabela
  que já existe, já tem escrita ao vivo ligada no código e só produz compromisso
  e caixa, nunca custo. Também revela por que a sombra de compras nunca
  rodou em produção (seção 1.3).

---

## 1. Inventário

### 1.1 Onde cada coisa mora hoje (evidência no código)

| Dado | Campo em `data` | Onde está gravado | Tabela relacional | Situação |
|---|---|---|---|---|
| Pedidos de compra | `pedidos` (com `itens`, `pagamentos`, `recebimentos`) | gzip, linha CORE | `core_purchase_orders` (migration 014) | **Sombra.** Escrita ao vivo de melhor esforço (`server/procurement-live-sync.js`, `sincronizarPedidoAoVivo`), chamada em `api/data.js:1084,1925,1931,1966,1980,2285,2304`. O blob segue sendo a fonte única ("O blob continua sendo a única fonte de verdade operacional", `server/purchase-quote-order-live-write.js:5`). Só tem `payload` e poucas colunas (status, obra, fornecedor, número). Não tem valor, data nem pagamentos em coluna. |
| Cotações / solicitações | `cotacoes`, `solicitacoesCompra` | gzip CORE | `core_quotations`, `purchase_requests` | Sombra / ao vivo (fora deste plano) |
| Notas fiscais | `notasFiscais` (com `pagamentos`, `rateios`, `retencoes`, `itens`) | gzip CORE | nenhuma em uso | **Só no gzip.** `supplier_invoices`/`supplier_invoice_items` (migration `20260725_financial_engine.sql`) existem, mas nenhum código grava nelas: só aparecem em `server/company-partition-verification.js`. |
| Caixa da obra | `caixaObra` | gzip CORE | nenhuma | **Só no gzip.** Escritor: `src/domains/financeiro/work-cash-commands.js` (comandos `MOVIMENTO_CAIXA_OBRA_CRIADO/CANCELADO`), além de conciliação (`conciliacao/mutations.js`, `existing-payment-link.js`), cancelamento de compra e limpeza bancária local. |
| Vínculos de conciliação | `reconciliationLinks` | gzip CORE | `reconciliation_links` (motor) e `financial_dre_allocations` | **Só no gzip como fonte.** A tabela `reconciliation_links` é do motor canônico (chave uuid, FK a `bank_transactions`/`financial_titles`), não é espelho do campo legado. `financial_dre_allocations` recebe só os vínculos do tipo alocação de caixa (`cashAllocations`, `src/domains/conciliacao/cash-allocations.js:8`) por `financial_sync_dre_allocations`. |
| Fatos financeiros derivados | — | `financial_titles`, `settlements`, `financial_events` | sim | **Projeção**, não origem: `buildLegacyFinancialFacts` (`server/financial-shadow.js`) lê o blob e `financial_sync_legacy_facts` grava. Pedidos e notas entram por `buildProcurementFinancialFacts` (`server/procurement-financial-facts.js`). |

O roteamento por linha confirma que tudo isso é CORE: `DOMAIN_FIELDS`
(`server/domain-row-routing.js`) não lista `pedidos`, `notasFiscais`,
`caixaObra` nem `reconciliationLinks`, e `domainForField` devolve CORE para
qualquer campo fora da lista. Cada gravação de um desses campos reescreve e
recompacta a linha core inteira.

### 1.2 Escrita dupla: existe?

- **Pedidos:** sim, mas de melhor esforço e **depois** da gravação principal. Uma
  falha só vira `console.error` e não desfaz o comando
  (`procurement-live-sync.js:6-7`). Comandos como decisão de cotação,
  cancelamento e anexo ficam de fora da escrita ao vivo e dependem da
  sincronização em lote (`purchase-quote-order-live-write.js:17-23`).
- **Fatos financeiros:** com `FINANCIAL_ENGINE_ENFORCE=false` (padrão,
  `.env.example`), `salvarFinanceiroComAuditoria` grava só o blob
  (`financialPersistenceMode → "audited_shadow"`, `api/data.js:351`). A
  projeção canônica só é gravada pelas rotinas explícitas e pelo modo
  transacional.
- **Notas, caixa, vínculos:** não há escrita dupla.

### 1.3 Produção (consulta somente leitura, 07/12/2026)

| Verificação | Resultado |
|---|---|
| `company_app_data` `arced_ponto_v1` | `arcd` 216.696 caracteres, `mrc` 60.224. Ambas em `__arcdEncoding = arcd-gzip-base64-v1`, com `data` em texto base64. **O conteúdo não é inspecionável por SQL**: não dá para contar pedidos, notas ou movimentos de caixa por consulta. A informação "poucos pedidos e nenhuma nota" vem da auditoria e não foi confirmada aqui. |
| `core_purchase_orders` | **0 linhas** nas duas empresas |
| `procurement_registry_shadow_runs` | **0 execuções** |
| `supplier_invoices`, `purchase_orders` (motor) | 0 linhas |
| `financial_events` | só `despesa_empresa`, `despesa_obra`, `recebimento_avulso` e `dre_snapshot`. **Nenhum** evento de `pedido`, `nota_fiscal` ou caixa. |
| `financial_titles` | `mrc`: 39 despesa_empresa, 1 despesa_obra, 10 recebimento_avulso |
| `reconciliation_links` (motor) | `mrc`: 28 ativos, 12 estornados |
| `financial_dre_allocations` | 0 linhas |

**Por que a sombra de compras está vazia (hipótese com evidência):**
`apply-procurement-shadow.mjs` só sincroniza dentro do `prebuild`, com
`VERCEL_ENV=production`. Mas o `buildCommand` do `vercel.json` não roda o
`prebuild`: roda só `acesso-publico:migrate` (AGENTS.md §3 diz o mesmo). A
escrita ao vivo pode estar falhando sem ninguém ver, ou nenhum pedido foi
salvo pelos caminhos ligados desde a criação da tabela. **Falta conferir nos
logs da Vercel** (`Falha ao sincronizar pedido`) antes de concluir. Essa é a
primeira tarefa da F0.

### 1.4 Por que não reaproveitar `supplier_invoices` / `purchase_orders` do motor

São esqueletos de 25/07/2026 com chave uuid, `unique(company_id, number)` e
FK para `parties`, que nunca foi populada. O `id` legado é texto, o número de
pedido não é único entre obras e nada grava nelas (0 linhas). Reaproveitar
exigiria tabela de correspondência e mudaria a identidade dos eventos do razão.
Ficam como estão. Removê-las é assunto de outra rodada.

---

## 2. Desenho das tabelas

### 2.1 Princípios

1. **Chave = `(company_id, id legado)`.** Os identificadores dos eventos do
   razão (`pedido:<id>:commitment`, `nota_fiscal:<id>:allocation:<rateioId>:cost`,
   `caixa_obra:<id>:cash_out` …) derivam do `id`. Trocar a chave mudaria os
   eventos, os vínculos de conciliação e os snapshots de DRE.
2. **`payload` do tipo `json` (não `jsonb`) guarda o objeto legado exato.** O
   razão lê dezenas de alternativas de campo (`valorBruto || valorTotal ||
   total || valor`, `emissao || dataEmissao || vencimento`, `retencoes.*`,
   `origem`, `pedidoPagamentoId` …). Normalizar isso agora mudaria resultado.
   - **Por que `json`:** `jsonb` reordena as chaves. A mesclagem por seção
     (`server/three-way-merge.js:1`, `same` por `JSON.stringify`),
     `legacyFinancialFactsChanged` e `sincronizarComprasAlteradas` comparam
     texto. Uma base vinda do blob contra uma vinda da tabela daria "alterado
     nos dois lados" em todos os itens: conflito falso ou sobrescrita. `json`
     preserva o texto, e portanto a ordem das chaves.
   - **Filhos (`pagamentos`, `rateios`):** no `payload` do pai ficam como
     marcador `null` **na mesma posição da chave**, e o montador substitui o
     marcador pelo array vindo da tabela filha. Assim a ordem das chaves do pai
     não muda.
   - **Campo ausente ≠ `[]`:** se o objeto original não tinha a chave, o pai não
     ganha o marcador e o montador não cria a chave. A seção inteira só existe em
     `data` se existia no blob, ou se a tabela tem ao menos uma linha.
   - **Colunas tipadas são derivadas, nunca editadas.** Texto simples
     (`pagamentoId`, `notaFiscalId`, `transacaoId` …) vira coluna
     `generated always as (payload->>'…') stored`, para que coluna e payload
     nunca divirjam. Valor e data saem das **mesmas** funções do razão, que
     passam a ser exportadas (`sumOrder` hoje é interno, `ledger.js:49`;
     `invoiceDate` `:100-103`). A competência do pedido é
     `competencia || data`, sem `emissao` (`:356`). Não usar cópias. Conferência
     por `source_hash`, como em `quotationRow`/`purchaseOrderRow`.
   - O razão lê o **payload**, não as colunas. A proteção real contra mudança de
     resultado é o payload íntegro. As colunas servem para consulta e auditoria.
3. **`position` (inteiro) preserva a ordem do array.** O resultado do razão
   depende de ordem em três lugares:
   - `add()` fica com o primeiro fato e descarta os seguintes por id repetido
     (`ledger.js:238`), chave de transação (`:252-259`) e `sourceSubId`
     (`:262-271`);
   - o desempate do `sort` estável na baixa da nota rateada
     (`chronologicalPayments`, `:485-487`);
   - a distribuição dos centavos de retenção pelo índice do rateio
     (`proportionalCentShares`, `:448-449`).

   A ordem entre seções é fixa no código (pedidos `:348` → notas `:388` → caixa
   `:684`) e não muda. `invoicePaymentIds`/`invoicePaymentTransactions` são
   `Set` e não dependem de ordem. Se o montador ler fora de ordem, o mesmo dado
   gera outro DRE.
4. **Nada é apagado.** Registro removido do array vira `removed_at` preenchido
   (lápide). O montador o ignora, e a auditoria continua possível. Cancelado ou
   estornado continua sendo linha, com `status`, como hoje no blob.
   **Todas as tabelas têm `updated_at`**, atualizado também em lápide e em troca
   de posição.
4a. **Chave das tabelas filhas inclui `position`.** Rateio, pagamento ou caixa
   sem `id` recebe no razão um hash (`stableToken`, `:110`). Dois rateios
   idênticos teriam o mesmo hash, e uma PK `(company, pai, id)` faria um sumir
   na volta, mudando `allocatedCents`, `NF_ALLOCATION_MISMATCH` e as parcelas
   de retenção. Filhas usam PK `(company_id, parent_id, position)` e guardam
   `legacy_id` (cru, pode ser nulo) e `derived_id` só como colunas. Nas tabelas
   pai, `id` repetido no blob é contado na F0 e resolvido antes da carga.
   **O montador nunca cria `id`** em item que não tinha.
   `orderPaymentLinks` (`order-payment-links.js:3`) compara o id cru:
   `undefined === undefined` hoje é verdadeiro, e preencher ids mudaria
   `availableOrderPayments`.
5. **Segurança (AGENTS.md §3):** RLS ligada, `revoke all ... from public, anon,
   authenticated`, `grant select, insert, update ... to service_role`. Função
   SECURITY DEFINER com `set search_path = public` e `grant execute ... to
   service_role`. A migration 019 continua rodando por último.
6. **Valores em centavos (`bigint`)** nas colunas, iguais ao `toCents` do razão.
   O `payload` mantém o número original.

### 2.2 Pedidos

Completa a tabela existente `core_purchase_orders` (`alter table ... add column
if not exists`):

```
core_purchase_orders  (já existe: company_id, id, project_id, supplier_id, quote_id,
                       request_id, numero, status, active, source_version,
                       source_hash, payload, synced_at)
  + position        integer not null default 0
  + order_date      date            -- order.data || order.emissao
  + competence      text            -- 'AAAA-MM'
  + total_cents     bigint          -- sumOrder(order)
  + removed_at      timestamptz
  índice (company_id, project_id, order_date)

core_purchase_order_payments (nova)
  company_id text, order_id text, id text   -- pk (company_id, order_id, id)
  position integer, amount_cents bigint, paid_on date,
  transaction_id text, origem text, status text, conciliado boolean,
  payload jsonb, source_hash text, removed_at timestamptz
  índices (company_id, transaction_id), (company_id, paid_on)
```

`itens` e `recebimentos` ficam no `payload` nesta fase. O razão só usa os itens
quando o pedido não tem total explícito, e a consulta de auditoria pedida é de
caixa. Uma tabela de itens entra só se surgir consulta que a exija.

**Pagamento sem `id`:** ver o princípio 4a. A PK da filha é `(company_id,
order_id, position)`. O id derivado é só coluna, e o `payload` volta intacto,
sem `id`. O teste de ida e volta cobre esse caso.

(As listas de colunas das seções 2.2 a 2.4 mostram a PK lógica pelo id. Nas
filhas, vale a regra 4a: PK com `position`. Todas as tabelas ganham
`updated_at`.)

### 2.3 Notas fiscais

```
core_supplier_invoices
  company_id, id                           -- pk
  position, project_id, supplier_id, order_id, third_measurement_id,
  numero, tipo, status, categoria,
  issued_on date, competence text, due_on date,
  gross_cents bigint, net_cents bigint,    -- invoiceAmount / valorPagamentoNota
  retentions jsonb,                        -- só leitura/consulta; fonte é o payload
  payload jsonb, source_hash, source_version, removed_at, synced_at
  índices (company_id, project_id, competence), (company_id, order_id), (company_id, supplier_id)

core_supplier_invoice_allocations          -- invoice.rateios
  company_id, invoice_id, id               -- pk; id = sourceId(rateio,…) do razão
  position, project_id, stage_id, amount_cents, percentual numeric, status,
  payload, source_hash, removed_at

core_supplier_invoice_payments             -- invoice.pagamentos
  company_id, invoice_id, id               -- pk
  position, project_id, amount_cents, paid_on, transaction_id, origem,
  order_payment_id text,                   -- pedidoPagamentoId: elo com o pagamento do pedido
  conciliado, status, payload, source_hash, removed_at
  índices (company_id, transaction_id), (company_id, order_payment_id)
```

`order_payment_id` e `transaction_id` têm coluna própria porque são as chaves
que impedem pagamento em dobro entre pedido e nota
(`invoicePaymentIds`/`invoicePaymentTransactions`, `ledger.js:194-203`, e a
exclusão em `ledger.js:364-366`). São também a pergunta típica de auditoria de
caixa.

### 2.4 Caixa da obra

```
core_work_cash_entries
  company_id, id                           -- pk
  position, project_id, tipo, entry_date, amount_cents, categoria,
  efeito_dre, status, transaction_id,
  invoice_id, order_id, measurement_id, payment_id, receipt_id,  -- vínculos
  payload, source_hash, removed_at, synced_at
  índices (company_id, project_id, entry_date), (company_id, transaction_id), (company_id, payment_id)
```

O custo do caixa é decidido por **quatro vínculos**
(`notaFiscalId || pedidoId || medicaoId || pagamentoId`, `ledger.js:690`), por
`tipo || natureza` (`:685`) e por `naturezaEntrada`, que identifica
transferência interna (`workCashInternalTransfer`, `work-cash.js:3-4`).
Despesa sem vínculo e que não é transferência vira `cost` (`ledger.js:720-724`).
Com vínculo não vira, senão duplicaria o custo já reconhecido pela nota, pelo
pedido ou pela medição. `recebimentoId` não decide custo: só entra no
`sourceSubId` (`:704`). `payment_id` também alimenta `orderPaymentCashIds`
(`:700`). As colunas servem para consultar. O razão continua lendo o payload
(princípio 2).

### 2.5 `reconciliationLinks`: fora das três primeiras fatias

Os vínculos apontam para `transacoes`, que também estão no gzip, e as
alocações de caixa já têm projeção (`financial_dre_allocations`). Migrar
vínculos sem migrar transações só move o problema. Ficam no gzip até uma
rodada de transações bancárias. O montador continua lendo esse campo do blob.

### 2.6 Como `ledger.js` passa a ler das tabelas sem mudar resultado

`ledger.js` **não muda**. Ele recebe `data` e lê arrays. O ponto de troca é
**todo lugar que monta a base da empresa**, não só `lerLinha`:

```
hoje:    core + linhas ──► mergeDomainRows ──► data
depois:  core + linhas ──► mergeDomainRows ──► aplicarSecoesRelacionais(data, rows) ──► data
           data.pedidos      = montarPedidos(rowsPedidos, rowsPagamentos)
           data.notasFiscais = montarNotas(rowsNotas, rowsRateios, rowsPagamentos)
           data.caixaObra    = montarCaixa(rowsCaixa)
```

Leitores que chamam `mergeDomainRows` e precisam do mesmo `data` montado
(levantados por grep em 07/12/2026):

| Leitor | Uso |
|---|---|
| `server/company-data-reader.js` (`montarLinha`, `:56`) → `lerLinha` | tela (filtrada por `server/data-projection.js`) e DRE do servidor |
| `api/data.js:514-517` e `:613` | **caminho sob bloqueio**: o `current` sobre o qual os comandos rodam (incluindo fechamento mensal, `monthly-closing-controls.js:30`) |
| `server/client-portal-source.js:16` | portal do cliente (`api/client.js:178,215`, `client-portal-publication.js`), que lê pedidos, NF e caixa |
| `server/financial-source-snapshot.js:13` | `scripts/apply-financial-shadow.mjs` (grava `financial_events`) e `server/inter-daily-review.js:108` |
| `server/company-source-view.js:14` | cutover, partição e auditoria de arquivos |
| `scripts/finance-real-data-source.mjs`, `scripts/apply-equipment-registry-shadow.mjs`, `scripts/data-migrations/*` | scripts |

Regra: `aplicarSecoesRelacionais` fica numa função única, chamada por todos
(ou dentro do próprio `mergeDomainRows`, recebendo as linhas relacionais).
Um teste de arquitetura falha se surgir chamada a `mergeDomainRows` que não
passe por ela.

- `montar*` = `payload` + filhos reinseridos (`pagamentos`, `rateios`) na
  ordem de `position`, sem lápides. É a inversa exata de `linhas*` (o
  desmontador usado no lote e ao vivo).
- **Uma fonte por seção, nunca a união.** Se a chave de ativação de uma seção
  está ligada, o array vem só da tabela e o campo do blob é ignorado. Desligada,
  vem só do blob.
- **`buildLegacyFinancialFacts` nunca recebe o valor podado.** Hoje
  `api/data.js:394,398,411` calcula os fatos sobre `coreFieldsOnly(value)`.
  Quando as seções saírem da core (S5), isso mandaria um retrato sem pedidos,
  NF e caixa para `financial_save_with_sync`, e os fatos sumiriam de
  `financial_events`. É o mesmo defeito já visto com Equipamentos
  (`api/data.js:336-344`). Os fatos passam a ser calculados sempre sobre o
  `data` montado.
- **Prova de equivalência** (teste e script de conferência):
  1. ida e volta: `montar(desmontar(x))` igual a `x` (deep equal) para cada registro;
  2. razão: `buildFinancialLedger(blob)` igual a `buildFinancialLedger(blob com
     seções montadas)`, comparando `events` **e** `issues`, em ordem;
  3. DRE: `buildDreProjectionRows` igual nos dois lados;
  4. fatos: `buildLegacyFinancialFacts` igual nos dois lados (protege
     `financial_events`);
  5. texto: `JSON.stringify` de cada seção igual nos dois lados (pega a ordem
     das chaves e o caso ausente × `[]`);
  6. fatos sobre a core podada: `buildLegacyFinancialFacts` no caminho de
     gravação (`api/data.js:411`) igual ao do `data` montado, com as seções já
     fora da core.

---

## 3. Estratégia de transição

| Fase | Fonte de leitura | Escrita | Como reverter |
|---|---|---|---|
| **S0 Tabelas + lote** | blob | blob; script em lote copia blob → tabelas | `.down.sql`. Nenhum código lê as tabelas. |
| **S1 Escrita dupla de melhor esforço** | blob | blob + tabelas depois do commit, por diferença (como `sincronizarComprasAlteradas`) | desligar chamada; lote ressincroniza |
| **S2 Escrita dupla transacional** | blob | blob + tabelas **na mesma transação** (`gravarMutacaoNaTransacao`, sob o mesmo bloqueio da linha). Falha aborta o comando. | chave `CORE_RELACIONAL_ESCRITA=off` volta a S1 |
| **S3 Conferência contínua** | blob | idem S2 | — (só observa) |
| **S4 Corte de leitura** | **tabelas** (por seção, chave `CORE_RELACIONAL_LEITURA=pedidos,notas,caixa`) | blob + tabelas (o blob vira a sombra reversa) | desligar a chave: o blob está completo e atualizado |
| **S5 Fim do gzip** | tabelas | só tabelas; seções saem da linha core (`coreFieldsOnly`) | script `exportar-secoes-relacionais-para-blob` (testado **antes** do S5) regrava o blob a partir das tabelas |

**Todos os gravadores precisam entrar na escrita dupla.** Não basta
`gravarMutacaoNaTransacao`:

- `salvarFinanceiroComAuditoria` → `salvarComAuditoria` (`api/data.js:352`),
  que é o caminho padrão no modo `audited_shadow`;
- salvamentos por seção (`api/data.js:3029,3167`);
- `server/local-bank-cleanup.js` (caixa), `server/company-cutover.js`,
  `server/reconciliation-repair.js:56` (grava o blob inteiro);
- scripts de dados (ex.: `scripts/data-migrations/20261204-arcd-b204-oc01865.mjs:108`
  grava `pedidos` direto). **A partir de S2 é proibido gravar essas seções sem
  passar pela função de escrita dupla.** Um teste de arquitetura procura
  gravações de `company_app_data` fora do gancho.

**A diferença grava lápide e posição.** A comparação atual de
`sincronizarComprasAlteradas` percorre só o `after`
(`procurement-live-sync.js:56-58`): item removido nunca vira lápide e troca de
posição não é gravada. Nas tabelas isso deixaria registros fantasmas, que na
leitura virariam custo a mais. A nova diferença compara `before` × `after` por
chave e por posição, e o `source_hash` inclui `position`.

**Caminho sob bloqueio em S4.** O comando roda sobre o `current` remontado
(`api/data.js:514-517,613`). Em S4 esse `current` passa a vir das tabelas
(como a leitura), e o blob travado é comparado com ele: **se diferirem, o
comando aborta** com erro auditado. Sem isso, S4 só provaria a leitura, e a
escrita "por diferença" a partir do blob sobrescreveria em silêncio qualquer
divergência das tabelas. Em S5 o blob não tem mais as seções. Um comando que
partisse dele (`{...current, pedidos:[novo]}`) geraria lápide em todo o resto.

Critérios para avançar:

- **S1 → S2:** `*-shadow-status` sem divergência de hash em duas execuções
  seguidas. Teste PGlite da função transacional verde.
- **S2 → S4:** conferência de equivalência (seção 2.6, itens 1 a 4) sem
  diferença em produção durante 14 dias corridos. A conferência é um script de
  leitura que decodifica o blob no servidor, não SQL. Nenhum
  `console.error` de sincronização no período.
- **S4 → S5:** 30 dias em S4 sem reversão, exportação para blob testada contra
  cópia, e pedido explícito do responsável.

Concorrência: hoje a serialização vem do CAS/bloqueio da linha core. Em S2 a S4
as tabelas são gravadas dentro desse mesmo bloqueio. Em S5 o comando financeiro
continua travando a linha core (`select ... for update`) ou passa a usar
`pg_advisory_xact_lock(company:financeiro)`, a mesma técnica de
`financial_sync_dre_allocations`. Sem isso, dois comandos podem baixar a mesma
nota em paralelo.

---

## 4. Fatias em ordem

Cada fatia segue AGENTS.md §3 e §4: migration idempotente (`if not exists` /
`create or replace` / `drop ... if exists`), `.down.sql`, teste PGlite que
executa o SQL de verdade (e confere que `anon`/`authenticated` não acessam),
registro no `prebuild` **antes** de `acesso-publico:migrate`, script
`npm run <domínio>:migrate` para aplicar antes do deploy. O código que depende
da migration só sobe depois de ela estar aplicada e conferida.

**Atenção:** o registro no `prebuild` **não basta** para chegar à produção. O
`buildCommand` (`vercel.json:14`) não roda o `prebuild`, então uma migration só
registrada ali nunca seria aplicada, e a escrita ao vivo da F1 falharia sem
aviso (é a explicação provável da §1.3). Cada fatia aplica a migration por
comando explícito e autorizado (`npm run <domínio>:migrate`, ou um passo dentro
de `deploy:producao`, a decidir na F0) e confere por `select` antes de subir
código.

Os números são indicativos: usar o próximo livre na hora (hoje o último é 025).

| # | Fatia | Migration | Script | Testes | Fase |
|---|---|---|---|---|---|
| **F0** | Pré-requisitos: (a) conferir nos logs da Vercel por que `core_purchase_orders` está vazia; (b) decidir onde a sincronização em lote roda, já que o deploy não executa `prebuild` (proposta: dentro de `deploy:producao`, antes da publicação); (c) módulo puro `server/core-relational-equivalence.js` com as 6 comparações da seção 2.6; (d) script de leitura que conta, nas 3 seções, itens sem `id`, `id` repetido, entradas que não são objeto, textos com `\u0000` (recusados por `json`/`jsonb`) e chaves ausentes × `[]` | — | `scripts/check-core-relational-equivalence.mjs` (só leitura) | unidade: ida e volta, texto e razão com fixture que tem: pagamento de pedido e de nota sem id e sem `pedidoPagamentoId`; dois rateios idênticos; nota rateada com pagamentos na mesma data (desempate); retenção dividida entre rateios; caixa vinculado, sem vínculo e transferência interna | — |
| **F1** | **Pedidos** | `026_core_purchase_orders_relational.up/.down.sql`: colunas da 2.2 + `core_purchase_order_payments` + `procurement_registry_sync_legacy` estendida para gravar pagamentos | estender `apply-procurement-shadow.mjs` + `check-procurement-registry-shadow-status.mjs` | `core-purchase-orders-relational.pglite.test.js` (DDL, idempotência ao rodar 2×, down, grants); ida e volta de pedido com pagamentos | S0 → S1 |
| **F2** | **Caixa da obra** | `027_core_work_cash_entries.up/.down.sql` + `core_work_cash_sync_legacy(company, jsonb)` | `apply-work-cash-shadow.mjs`, `check-work-cash-shadow-status.mjs`, `npm run work-cash:migrate` | PGlite idem; equivalência com despesa vinculada × não vinculada e aporte | S0 → S1 |
| **F3** | **Notas fiscais** | `028_core_supplier_invoices.up/.down.sql` (3 tabelas) + `core_supplier_invoices_sync_legacy` | `apply-supplier-invoices-shadow.mjs`, `check-…-status.mjs`, `npm run supplier-invoices:migrate` | PGlite idem; equivalência com rateio por percentual, retenções, pagamento com `pedidoPagamentoId`, nota ligada a medição de terceiro | S0 → S1 |
| **F4** | Escrita dupla transacional | `029_core_relational_write.up/.down.sql`: `core_relational_apply_sections(company, actor, jsonb)` SECURITY DEFINER, grava as 3 seções por diferença | — | PGlite: falha da função aborta a transação e o blob não muda | S2, S3 |
| **F5** | Corte de leitura | — (só código) | `aplicarSecoesRelacionais` em `lerLinha`; chave por seção | equivalência no caminho real (`api/data.js`) com Postgres; folha × DRE intactas | S4 |
| **F6** | Fim do gzip para as 3 seções | `030_...` se precisar de índice/constraint final | `exportar-secoes-relacionais-para-blob.mjs` (reversão) | teste de exportação → leitura → razão igual | S5 |

F1, F2 e F3 são independentes e podem ser feitas em paralelo. F4 em diante
precisa das três. O corte (F5) pode ligar seção por seção, com uma ressalva:
**pedidos e notas cortam juntos**, porque o razão cruza pagamento de pedido com
pagamento de nota (`pedidoPagamentoId`, `invoicePaymentTransactions`). Caixa
pode cortar sozinho.

---

## 5. Impacto no DRE por fatia

Regra (AGENTS.md, "Integração de informações e impacto no DRE"): o mesmo fato
não pode gerar custo duplicado. Para cada fatia é preciso distinguir previsão,
compromisso, custo reconhecido e pagamento.

| Fatia | Efeito no resultado realizado | Risco de duplicidade e proteção | `DRE_PROJECTION_VERSION` |
|---|---|---|---|
| F0 | Nenhum. Só leitura e funções puras. | — | não sobe |
| F1 Pedidos (S0/S1) | **Nenhum.** O razão continua lendo `data.pedidos` do blob. Pedido gera só `commitment_*` e `cash_out` não alocado, nunca `cost` (`ledger.js:348-386`). | As tabelas novas **não** são lidas por `buildLegacyFinancialFacts`, `financial_sync_legacy_facts`, `compareProcurementDreRecognition` nem `summarizeCanonicalFinancialRows`. Teste: popular as tabelas não muda `financial_events`. | não sobe |
| F2 Caixa (S0/S1) | **Nenhum** enquanto em sombra. | Na leitura futura, perder um vínculo (`invoice_id`, `order_id`, `measurement_id`, `payment_id`) transforma despesa vinculada em `cost` e **duplica custo**. Proteção: vínculos com coluna própria + teste de equivalência com despesa vinculada. | não sobe |
| F3 Notas (S0/S1) | **Nenhum** enquanto em sombra. | Nota é a única das três que reconhece `cost` por rateio. Riscos: rateio perdido (custo some ou vai para outra obra), ordem dos pagamentos trocada (muda a baixa proporcional e a dedup) e `pedidoPagamentoId` perdido (pagamento conta duas vezes como caixa). Proteção: `position`, colunas de elo e comparação de `issues` além de `events`. | não sobe |
| F4 Escrita dupla transacional | **Nenhum.** A leitura ainda é do blob. | A função grava só as tabelas `core_*`. Não toca `financial_events`. | não sobe |
| F5 Corte de leitura | **Esperado: nenhum valor muda.** O critério de entrada é a equivalência dos 6 testes. | (1) `dreSourceRevision` (`server/dre-projection.js:271`) hoje usa só o `updated_at` das linhas `company_app_data`. Depois do corte, uma gravação só nas tabelas deixaria a DRE salva desatualizada. Entra na revisão um **contador de revisão relacional por empresa** (tabela `core_relational_revisions`), incrementado por `core_relational_apply_sections` a cada gravação, inclusive lápide e troca de posição. `max(updated_at)` sozinho não pega duas gravações no mesmo instante. O contador vai num campo próprio da revisão, **não** em `rowVersions`, que decide o corte de `coreFieldsOnly` (`domain-row-routing.js:199`) e o controle de concorrência. A revisão é montada em vários pontos (`api/data.js:1555,1745,2463,2588,2693`), e todos recebem o campo. (2) Ligar a seção na tabela **e** no blob ao mesmo tempo duplicaria tudo. O montador substitui o array, nunca concatena (teste específico). (3) Depois do corte, rodar a sincronização dos fatos, porque `canonical.revision` entra na mesma revisão. | **sobe uma vez**, no mesmo commit que muda `dreSourceRevision` e a fonte de leitura. O cálculo não muda, mas a fonte muda, e a regra é invalidar a DRE salva. Meses fechados não são afetados (`frozenCurrent`, `api/data.js:2683`). Tela e servidor recebem o mesmo `data` montado, via `montarLinha`. |
| F6 Fim do gzip | Nenhum, **se** os fatos forem calculados sobre o `data` montado (§2.6, item 6). Sem isso, cada gravação com `FINANCIAL_ENGINE_ENFORCE` apagaria de `financial_events` os fatos de compras, NF e caixa (`api/data.js:411`): custo perdido no motor. O mesmo vale para o portal e para a sombra financeira, se algum leitor da §2.6 não passar pelo montador. | O PR da F6 testa `api/data.js:411` com as seções fora da core. A reversão por exportação precisa reproduzir o mesmo razão (teste). | não sobe, salvo se o formato da revisão mudar de novo |

Observação: `server/dre-projection.js:50,61-63` tem uma cópia antiga do total
de compras (`totalPurchase`, predicado `status !== "rascunho"`, só pelos
itens), hoje sem chamador. Não deve ser reaproveitada para as colunas
tipadas.

Folha × DRE (`labor-cost-engine.js`) não é tocada: nenhuma das três seções
entra no custo de mão de obra. A regra de `FolhaView.test.jsx` /
`dre-labor-cost.test.js` não se aplica, mas a suíte roda inteira no PR da F5.

---

## 6. O que fica pendente e decisões do responsável

1. **Conferir a contagem real** de pedidos, notas e movimentos de caixa. Por
   SQL não é possível (gzip). Opções: a primeira execução autorizada do lote,
   ou um script local de leitura que decodifica a linha. Ambos são leitura, mas
   o lote **grava** nas tabelas e precisa de pedido explícito.
2. **Logs da Vercel**: confirmar se `sincronizarPedidoAoVivo` está falhando
   (F0a).
3. **Onde roda a sincronização em lote**, já que o deploy não executa
   `prebuild` (F0b).
4. **Prazo de S3 e S4** (proposta: 14 e 30 dias).
5. Remoção futura das tabelas esqueleto do motor (`purchase_orders`,
   `supplier_invoices` …): rodada própria.

## 6a. Revisão do `dre-integration-guardian` (07/12/2026)

Revisão só de leitura do código, sem build, testes ou banco. Correções
incorporadas a este texto:

- motivo da dependência de ordem reescrito (§2.1-3); vínculos do caixa
  corrigidos (§2.4);
- `payload` em `json` com marcador de filhos, porque `jsonb` reordena chaves e
  quebra a mesclagem por `JSON.stringify` (§2.1-2);
- PK das filhas com `position`, e o montador nunca cria `id` (§2.1-4a);
- montador em todo leitor de `mergeDomainRows`, incluindo portal, sombra
  financeira e caminho sob bloqueio (§2.6);
- fatos financeiros sempre sobre o `data` montado (§2.6, §5 F6);
- todos os gravadores na escrita dupla, com diferença que grava lápide e
  posição, e S4 abortando se blob e tabelas divergirem (§3);
- migration aplicada por comando explícito, não pelo `prebuild` (§4);
- contador de revisão relacional e pontos de cálculo da revisão (§5 F5).

O guardião não conferiu as linhas de `api/data.js` citadas para
`sincronizarPedidoAoVivo`, os comentários de
`purchase-quote-order-live-write.js` nem o SQL de `financial_save_with_sync`.

## 7. Recomendação

Começar pela **F0 + F1 (pedidos)**:

- reaproveita tabela, função de sincronização, escrita ao vivo e script de
  status que já existem: é a menor mudança que exercita o caminho inteiro
  (migration → lote → ao vivo → status → equivalência);
- pedido não reconhece custo, então um erro na fatia não altera o DRE
  realizado;
- resolve antes um defeito concreto: a sombra de compras está vazia em
  produção e ninguém percebeu;
- o módulo de equivalência da F0 serve depois para F2, F3 e o corte.

Notas (F3) são o maior ganho de auditoria, mas também o maior risco de custo
duplicado. Com "nenhuma nota em produção" (dado da auditoria, a confirmar), a
F3 tem pouca carga histórica e pode vir logo depois, desde que a
infraestrutura da F0/F1 já esteja provada.

## 8. Andamento (07/12/2026, à tarde)

**F0 e F1 implementadas localmente**, sem migration aplicada, push ou deploy.

| Peça | Arquivo |
|---|---|
| Migration (sombra de pedidos e pagamentos) | `migrations/026_core_purchase_orders_relational.up.sql` / `.down.sql` |
| Desmontar / montar pedidos | `server/procurement-registry-shadow.js` (`splitPurchaseOrders`, `assemblePurchaseOrders`, `corePurchaseOrdersApplyArgs`) |
| Equivalência (texto, razão, fatos) e diagnóstico | `server/core-relational-equivalence.js` |
| Lote + gate de equivalência | `scripts/apply-procurement-shadow.mjs` (aplica 014 e depois 026) |
| Conferência só de leitura (F0) | `scripts/check-core-relational-equivalence.mjs` (`npm run core-relational:check`) |
| Escrita ao vivo pela mesma RPC | `server/procurement-live-sync.js` |
| Testes | `server/core-purchase-orders-relational.test.js`, `server/core-purchase-orders-relational.pglite.test.js` |

**Decisões tomadas na implementação, que corrigem o texto acima:**

1. **`payload` é `text`, não `json`.** Teste PGlite: `json` e `jsonb` recusam o
   escape `\u0000`, e o blob em gzip aceita. Com `text`, nenhum registro fica
   de fora. Para consultar, usar `payload::json`, que falha só nas linhas com
   `\u0000` (o `core-relational:check` conta quantas são). As colunas de
   consulta (`transaction_id`, `origem`, `status`, valores e datas) são
   calculadas pelo desmontador, não geradas pelo banco.
2. **Payload trafega como texto dentro do `jsonb` da RPC.** A ordem das chaves
   sobrevive ao PostgREST e ao driver.
3. **Sem chave estrangeira para `core_projects` / `core_suppliers` /
   `core_quotations`, e obra/fornecedor aceitam nulo.** Em produção essas
   tabelas existem (arcd: 18 obras e 35 fornecedores; mrc: 3 e 35), mas nada
   as atualiza: o lote nunca roda (§1.3). Pedido de obra ou fornecedor
   cadastrado depois da última carga era recusado pela FK. É a **causa provável**
   de `core_purchase_orders` estar vazia. Não foi possível confirmar nos logs,
   porque o plano Hobby da Vercel guarda só 1 hora.
4. **O lote não descarta pedido.** Antes, pedido sem obra, sem fornecedor ou com
   cotação fora da carga era filtrado em silêncio. Agora entra. Id ausente ou
   repetido **interrompe** a carga com mensagem, sem perder dado.
5. **Item 3 da prova (linhas da DRE) fica para a F5.** Na F1 a DRE não lê as
   tabelas. O gate compara texto, razão (eventos e pendências) e fatos.

**Antes de aplicar em produção (precisa de pedido explícito):**

1. rodar `npm run core-relational:check` (só leitura) para cada empresa e ver as
   contagens;
2. aplicar `npm run procurement-registry:migrate-shadow` com
   `VERCEL_ENV=production`. Ele aplica 014 e 026, carrega os pedidos e recusa
   se houver divergência;
3. só então publicar o código da escrita ao vivo. Antes da 026 aplicada, a RPC
   não existe e a escrita ao vivo só registraria erro em log.

### 8.1 Conferência em produção (08/12/2026, só leitura)

Passo 1 acima executado com `core-relational:check` contra o projeto MARCELL.
Só `select`, nada gravado. Existem duas linhas core (`arcd` e `mrc`).

| Empresa | Pedidos | Pagamentos | Itens | Notas fiscais | Caixa da obra | Ida e volta |
|---|---|---|---|---|---|---|
| arcd | 1 | 1 | 47 | 0 | 0 | equivalente |
| mrc | 0 | 0 | 0 | 0 | 2 | equivalente |

Nenhum registro sem id, com id repetido, que não seja objeto ou com `\u0000`.
O volume é pequeno: a carga da F1 em produção é de um pedido. A F3 (notas)
não tem dado a migrar hoje, e a F2 (caixa) tem 2 lançamentos na `mrc`.
Os passos 2 e 3 continuam dependendo de pedido explícito.

### 8.2 Migration 026 aplicada em produção (08/12/2026)

Aplicada a pedido do responsável com `apply-procurement-shadow.mjs`
(`VERCEL_ENV=production`), para `arcd` e `mrc`. As duas cargas fecharam com
0 divergências (texto, razão e fatos financeiros).

| Item | Antes | Depois |
|---|---|---|
| `core_purchase_orders` | 0 linhas, `payload` jsonb, 3 FKs | 1 linha (arcd), `payload` text, 0 FKs |
| `core_purchase_order_payments` | não existia | 1 linha (arcd) |
| `core_relational_revisions` | não existia | arcd na revisão 1 |
| `procurement_registry_shadow_runs` | 0 | 2 |

Conferido por leitura: RLS ligado, nenhuma permissão para `anon`,
`authenticated` ou `public` nas tabelas novas e na RPC
`core_purchase_orders_apply`.

**Janela até a publicação do código.** O código em produção ainda usa a
escrita ao vivo antiga. Sem as FKs, ela passa a conseguir gravar: grava o
pedido inteiro no `payload`, mas não atualiza `position`, `has_payments` nem a
tabela de pagamentos. É só sombra, porque nada no app lê essas tabelas. A
próxima carga em lote, ou o código novo publicado, corrige a linha. Publicar o
código da F1 depende de pedido explícito.

### 8.3 Código publicado em produção (08/12/2026)

Publicado a pedido do responsável o commit `175808fd` desta branch, que inclui
o wip de 04/12 e a correção do adiantamento do caixa da obra
(`DRE_PROJECTION_VERSION` v26 → v27). A base `8181189b` sozinha não foi
publicada porque o `api/data.js` dela não carrega no Node
(`isBankMovementInClosedPeriod` ausente em `dates.js`).

- `npm run deploy:producao` gerou `dpl_GJNrwdZHPRmAKdJEWQHbdMad2tZ5`. O
  projeto não troca domínios sozinho num deploy pela CLI, então ele foi
  promovido com `vercel promote`. Agora erp, pontos, cliente e
  portaldocliente apontam para `mrc-7gapl8k9c`.
- Como volta: promover `mrc-d58draiqm` (dpl_4acAwfq6anNLecNHEjS9B2Q7jvQZ).
- O `buildCommand` aplica só a 019. A única migration nova em relação a
  `8181189b` é a 026, aplicada antes. As RPCs chamadas pelo código novo
  (`core_purchase_orders_apply`, `company_save_with_audit`,
  `attendance_archive_transaction`) existem em produção com os parâmetros
  usados.
- Nas horas seguintes: nenhum 5xx; uso real no erp com 200. Os 400 de um
  cliente `Python-urllib` em `marcellapp.vercel.app` já ocorriam antes da
  promoção (95 no intervalo anterior) e não vêm desta publicação.
- Ainda não comprovado no banco: DRE em v27 (recalcula quando alguém abre a
  DRE ou o fechamento) e escrita ao vivo de pedido (só ocorre ao salvar um
  pedido na arcd; a mrc não tem pedidos).

### 8.4 Verificação ECC depois da publicação (08/12/2026)

Roteiro `verification-loop` do ECC, adaptado ao projeto (`build:local` no lugar
de `npm run build`), mais os revisores `database-reviewer`, `security-reviewer`
e `code-reviewer` sobre a 026 e o código da F1.

| Fase | Resultado |
| --- | --- |
| `npm run validate:local` (lint, arquitetura, tipos, build) | PASS, antes e depois das correções |
| Suíte completa (`vitest --maxWorkers=4`) | PASS: 799 arquivos, 6114 testes, 27 pulados |
| Testes da sincronização e da 026 | PASS: 26 (o novo falha em 4 de 8 sem a correção) |
| Segurança (isolamento por empresa, permissões, logs, DRE) | Sem achado crítico ou alto |
| Produção | Sem 5xx desde a promoção; uso real com 200 |

`isD4ReconciliationRestricted` existe no código publicado. A falta dele era só
do commit `8181189b`, que não representa o que foi publicado (risco para
`git bisect`, não para produção).

**Corrigido agora (só código, sem migration):**

- A escrita ao vivo faz uma desmontagem e uma RPC por salvamento, em vez de
  uma por pedido alterado. Antes, o custo era quadrático e saía em série antes
  da resposta.
- Pedido removido ou fora da posição anterior envia a lista completa
  (`p_complete=true`), que arquiva o removido e corrige `position`. Uma lista
  nova vazia com pedidos antes não dispara arquivamento pela escrita ao vivo.
- Ids com espaço não são mais pulados em silêncio.
- `apply-procurement-shadow.mjs` aplica 014 e 026 numa transação só.

**Pré-requisitos da F5 (ajuste futuro nos pedidos; o número 027 passou a ser o caixa da obra, veja 8.6):**

1. Ordem das gravações: hoje a última sincronização vence, mesmo que traga uma
   versão mais velha do blob. Também o lote do deploy pode arquivar um pedido
   criado entre a leitura e a RPC. A guarda deve usar uma marca do blob
   (`updated_at` da linha), não `pedido.version`, que nem todo caminho garante.
2. Trocar os `exists` correlacionados sobre `jsonb_array_elements` por arrays
   de ids (anti-join por hash) e filtrar por `order_id` na escrita ao vivo.
3. Incluir `total_cents`, `competence` e `order_date` no `is distinct from`.
4. `set search_path = public, pg_temp`.
5. `.down.sql` em transação, com a checagem de `\u0000` antes dos `drop`.
   Reverter a 026 exige tirá-la de `apply-procurement-shadow.mjs`, senão o
   deploy seguinte a reaplica.
6. Pedido malformado (id repetido ou ausente) faz o split lançar erro. Ao vivo
   isso só gera log; no lote, derruba o `prebuild`. Rodar
   `core-relational:check` (só leitura) antes do próximo deploy que aplique a
   sombra.

Sem impacto no DRE: as tabelas continuam sombra e nada as lê. Ajuda e manual
não mudam, porque não há alteração visível ao usuário.

### 8.5 F2 da coordenação: leitura comparada de pedidos (09/12/2026)

Na numeração da seção 4, isto é o estágio S3 (conferência contínua) aplicado
à leitura de pedidos. Não é a fatia "F2 Caixa da obra".

- **Chave:** `CORE_RELACIONAL_LEITURA_CONFERIR=pedidos`, desligada por padrão.
  Desligada, a ação `load` não faz nenhuma leitura a mais.
- **Ligada:** depois de montar a resposta, `load` lê `core_purchase_orders` e
  `core_purchase_order_payments` da empresa e monta os pedidos com
  `assemblePurchaseOrders`. Depois compara com `data.pedidos` do blob
  (`server/core-relational-read-compare.js`).
  - Texto igual encerra a conferência, porque texto igual implica razão e fatos
    iguais.
  - Na divergência, roda `compareCoreRelationalEquivalence` e grava em
    `procurement_registry_shadow_runs` (`actor_id = system:leitura-comparada`,
    `result.kind = leitura_comparada_pedidos`) só ids (faltando, sobrando,
    diferentes, até 50 de cada), as contagens e os nomes das checagens.
    Nunca grava conteúdo de pedido.
  - Cada registro leva uma `assinatura` (sha256 dos dois textos). Se a
    divergência for igual à última registrada, o `load` não recalcula o razão
    nem grava outra linha. Uma divergência persistente gera um registro, não
    um por abertura do app.
- **Sem migration:** a tabela de registro já existe (014), com RLS e `insert`
  só para `service_role`.
- **DRE:** nenhum efeito. A resposta, o razão e a projeção continuam no blob, e
  `DRE_PROJECTION_VERSION` não muda.
- **Custo com a chave ligada:** duas leituras paginadas por `load`, mais uma
  consulta da última execução quando há divergência. É aceitável hoje
  (1 pedido); reavaliar antes de ligar com muitos pedidos.
- **Revisão `dre-integration-guardian` (09/12):** seguro para o DRE. Nenhum
  vazamento para a resposta, `financial_events`, blob ou projeção. "Equivalente"
  prova a fidelidade do espelho, não a correção do razão. Os pré-requisitos do
  corte de leitura são: uma única porta de leitura para tela, razão, projeção
  e comandos; escrita transacional; subir `DRE_PROJECTION_VERSION` no corte;
  teste com o mesmo cenário pelos dois caminhos, com status reais; e chave de
  volta.

**Para ligar a chave:**

1. Ligar em produção primeiro para a `mrc`, que não tem pedidos, ou em preview,
   e conferir que não aparecem registros falsos.
2. Antes, comprovar uma gravação ao vivo real (salvar um pedido na `arcd`) e
   rodar `core-relational:check`. Sem a gravação ao vivo, a primeira alteração
   de pedido diverge até o próximo lote.
3. Acompanhar por SQL de leitura: `select created_at, result from
   procurement_registry_shadow_runs where actor_id = 'system:leitura-comparada'`.
   O critério S2 → S4 (14 dias sem divergência) passa a ser medido por aí.
4. Os pré-requisitos da F5 da seção 8.4 (ordem das gravações e lote x escrita
   ao vivo) continuam valendo antes de trocar a fonte de leitura.

### 8.6 F2 e F3 preparadas localmente (15/12/2026)

Migrations `027_core_work_cash_entries` (caixa da obra) e
`028_core_supplier_invoices` (notas, rateios e pagamentos), no molde da 026:
payload em `text`, `position`, lápide em `archived_at`, uma única função
`*_apply` SECURITY DEFINER com trava consultiva, RLS e incremento de
`core_relational_revisions`. Montadores/desmontadores em
`server/work-cash-relational.js` e `server/supplier-invoices-relational.js`;
escrita ao vivo pronta (`createWorkCashLiveSync`,
`createSupplierInvoicesLiveSync`), **não ligada**. Scripts
`work-cash:migrate`/`:shadow-status` e `supplier-invoices:migrate`/`:shadow-status`
registrados no `prebuild` antes de `acesso-publico:migrate`.

Testes PGlite cobrem DDL, idempotência, down, grants, ida e volta idêntica
(item/rateio/pagamento sem `id`, `\u0000`, ordem de chaves) e equivalência no
razão (eventos e `issues` iguais; despesa vinculada não vira `cost`; pagamento
com `pedidoPagamentoId` não conta caixa duas vezes).

Desvios: chave do caixa é `entry_key` (`id:<id>` ou `pos:<posição>`) porque o
caixa aceita item sem `id`; nenhuma tabela de execuções própria (a conferência
compara blob e tabelas direto); `source_hash` inclui a posição.

**Nada foi aplicado no banco de produção.** Próximos passos, cada um com pedido
explícito do responsável: aplicar 027 e 028 por comando (`VERCEL_ENV=production`,
`COMPANY_ID=arcd` e depois `mrc`), conferir com `*:shadow-status`, ligar a escrita
ao vivo (S1) e então partir para a F4 (escrita transacional).

Pendências apontadas pelo `dre-integration-guardian` (aprovado como sombra em
15/12/2026), a resolver antes da F5:

1. **Caixa sem `id`:** a chave `pos:` não é estável (remover um item anterior
   regrava a posição e a lápide guarda o texto errado). Antes da F5, recusar
   `pos:` ou exigir zero itens sem `id` no portão de equivalência. Em 08/12 não
   havia nenhum.
2. **Registro persistente das conferências** de caixa e notas (hoje só pedidos
   gravam em `procurement_registry_shadow_runs`), para medir os 14 dias de S2→S4.
3. **Cenários de teste faltantes:** caixa espelho de pagamento de pedido
   (`orderPaymentCashIds`), caixa e notas montados juntos com a mesma
   `transacaoId`, nota de terceiro ligada só por `medicoesTerc[].notaFiscalId`,
   rateio por valor, rateio ou pagamento cancelado e nota fora de
   `notaReconhecivel`.
4. **`third_measurement_id`** vem só de `medicaoTercId`; o razão também liga por
   `medicoesTerc[].notaFiscalId`. Nenhuma consulta da F5 pode decidir custo por
   essa coluna.
5. **Ids que o desmontador trata como repetidos** e o razão como distintos
   (`5` × `"5"`, `"n"` × `" n"`): com `VERCEL_ENV=production` derrubam o lote.
   Conferir antes de aplicar.

