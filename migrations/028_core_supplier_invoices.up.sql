-- F3 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md,
-- seção 2.3): notas fiscais, rateios e pagamentos em tabelas, em SOMBRA. O blob
-- (data.notasFiscais em company_app_data) continua sendo a fonte oficial; nada
-- aqui muda o que o aplicativo lê nem o DRE.
--
-- Mesma forma da 026 (pedidos):
--  - payload TEXT com o JSON exato do blob (ordem das chaves e \u0000
--    preservados); `rateios` e `pagamentos` ficam no pai como marcador null na
--    posição da chave e voltam das tabelas filhas na ordem de `position`;
--  - filhas com chave (empresa, nota, position): rateio ou pagamento sem id, ou
--    dois idênticos, não colidem; o id cru fica em legacy_id;
--  - colunas de consulta calculadas pelo desmontador (server/supplier-invoices-relational.js);
--  - nada é apagado: item que some vira lápide em archived_at;
--  - uma única função de escrita, core_supplier_invoices_apply, para lote e ao vivo;
--  - core_relational_revisions (criada na 026) sobe a cada gravação efetiva.
-- Sem chave estrangeira para obra, fornecedor, pedido ou medição: a sombra
-- guarda TODA nota, mesmo com cadastro ainda não projetado (lição da 026).
-- Idempotente.

create table if not exists public.core_supplier_invoices (
  company_id           text        not null,
  id                   text        not null,
  position             integer     not null default 0 check (position >= 0),
  project_id           text,
  supplier_id          text,
  order_id             text,
  third_measurement_id text,
  numero               text,
  tipo                 text,
  status               text,
  categoria            text,
  issued_on            date,
  competence           text,
  due_on               date,
  gross_cents          bigint      not null default 0,
  net_cents            bigint      not null default 0,
  retentions           jsonb       not null default '{}'::jsonb,
  has_allocations      boolean     not null default false,
  has_payments         boolean     not null default false,
  source_version       integer     not null default 0,
  source_hash          text,
  payload              text        not null,
  synced_at            timestamptz not null default now(),
  archived_at          timestamptz,
  updated_at           timestamptz not null default now(),
  primary key (company_id, id)
);
create index if not exists idx_core_supplier_invoices_project_competence
  on public.core_supplier_invoices(company_id, project_id, competence);
create index if not exists idx_core_supplier_invoices_order
  on public.core_supplier_invoices(company_id, order_id) where order_id is not null;
create index if not exists idx_core_supplier_invoices_supplier
  on public.core_supplier_invoices(company_id, supplier_id);

create table if not exists public.core_supplier_invoice_allocations (
  company_id   text        not null,
  invoice_id   text        not null,
  position     integer     not null check (position >= 0),
  legacy_id    text,
  project_id   text,
  stage_id     text,
  amount_cents bigint      not null default 0,
  percentual   numeric,
  status       text,
  payload      text        not null,
  archived_at  timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (company_id, invoice_id, position),
  foreign key (company_id, invoice_id)
    references public.core_supplier_invoices(company_id, id) on delete restrict
);
create index if not exists idx_core_supplier_invoice_allocations_project
  on public.core_supplier_invoice_allocations(company_id, project_id);

create table if not exists public.core_supplier_invoice_payments (
  company_id       text        not null,
  invoice_id       text        not null,
  position         integer     not null check (position >= 0),
  legacy_id        text,
  project_id       text,
  amount_cents     bigint      not null default 0,
  paid_on          date,
  transaction_id   text,
  origem           text,
  -- pedidoPagamentoId: elo com o pagamento do pedido (impede caixa em dobro).
  order_payment_id text,
  conciliado       boolean     not null default false,
  status           text,
  payload          text        not null,
  archived_at      timestamptz,
  updated_at       timestamptz not null default now(),
  primary key (company_id, invoice_id, position),
  foreign key (company_id, invoice_id)
    references public.core_supplier_invoices(company_id, id) on delete restrict
);
create index if not exists idx_core_supplier_invoice_payments_transaction
  on public.core_supplier_invoice_payments(company_id, transaction_id)
  where transaction_id is not null;
create index if not exists idx_core_supplier_invoice_payments_order_payment
  on public.core_supplier_invoice_payments(company_id, order_payment_id)
  where order_payment_id is not null;
create index if not exists idx_core_supplier_invoice_payments_paid_on
  on public.core_supplier_invoice_payments(company_id, paid_on);

-- Já criada pela 026; repetida aqui para a 028 não depender da ordem de reversão.
create table if not exists public.core_relational_revisions (
  company_id text        primary key,
  revision   bigint      not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);

alter table public.core_supplier_invoices enable row level security;
alter table public.core_supplier_invoice_allocations enable row level security;
alter table public.core_supplier_invoice_payments enable row level security;
alter table public.core_relational_revisions enable row level security;
revoke all on table public.core_supplier_invoices from public, anon, authenticated;
revoke all on table public.core_supplier_invoice_allocations from public, anon, authenticated;
revoke all on table public.core_supplier_invoice_payments from public, anon, authenticated;
revoke all on table public.core_relational_revisions from public, anon, authenticated;
grant select, insert, update on table public.core_supplier_invoices to service_role;
grant select, insert, update on table public.core_supplier_invoice_allocations to service_role;
grant select, insert, update on table public.core_supplier_invoice_payments to service_role;
grant select, insert, update on table public.core_relational_revisions to service_role;

create or replace function public.core_supplier_invoices_apply(
  p_company_id text,
  p_invoices jsonb,
  p_allocations jsonb,
  p_payments jsonb,
  p_complete boolean
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_invoices jsonb := coalesce(p_invoices, '[]'::jsonb);
  v_allocations jsonb := coalesce(p_allocations, '[]'::jsonb);
  v_payments jsonb := coalesce(p_payments, '[]'::jsonb);
  v_ids text[];
  v_item jsonb;
  v_now timestamptz := clock_timestamp();
  v_count integer;
  v_changed integer := 0;
  v_archived integer := 0;
  v_revision bigint;
begin
  if btrim(coalesce(p_company_id, '')) = '' then
    raise exception 'core_supplier_invoices_invalid_company' using errcode = '22023';
  end if;
  if jsonb_typeof(v_invoices) <> 'array' or jsonb_typeof(v_allocations) <> 'array'
     or jsonb_typeof(v_payments) <> 'array' then
    raise exception 'core_supplier_invoices_invalid_snapshot' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_invoices) item
              where btrim(coalesce(item->>'id', '')) = '' or item->>'payload' is null
                 or coalesce((item->>'position')::integer, -1) < 0) then
    raise exception 'core_supplier_invoices_invalid_invoice' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_invoices) item
              group by item->>'id' having count(*) > 1) then
    raise exception 'core_supplier_invoices_duplicate_id' using errcode = '22023';
  end if;
  v_ids := array(select item->>'id' from jsonb_array_elements(v_invoices) item);
  if exists (select 1 from jsonb_array_elements(v_allocations) child
              where child->>'payload' is null
                 or coalesce((child->>'position')::integer, -1) < 0
                 or not (child->>'invoiceId' = any(v_ids))) then
    raise exception 'core_supplier_invoices_invalid_allocation' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_payments) child
              where child->>'payload' is null
                 or coalesce((child->>'position')::integer, -1) < 0
                 or not (child->>'invoiceId' = any(v_ids))) then
    raise exception 'core_supplier_invoices_invalid_payment' using errcode = '22023';
  end if;

  -- Lote e escrita ao vivo da mesma empresa não se intercalam.
  perform pg_advisory_xact_lock(hashtextextended(p_company_id || ':core-supplier-invoices', 0));

  for v_item in select value from jsonb_array_elements(v_invoices) loop
    insert into public.core_supplier_invoices as current_row (
      company_id, id, position, project_id, supplier_id, order_id, third_measurement_id,
      numero, tipo, status, categoria, issued_on, competence, due_on,
      gross_cents, net_cents, retentions, has_allocations, has_payments,
      source_version, source_hash, payload, synced_at, archived_at, updated_at
    ) values (
      p_company_id, v_item->>'id', (v_item->>'position')::integer,
      nullif(v_item->>'projectId', ''), nullif(v_item->>'supplierId', ''),
      nullif(v_item->>'orderId', ''), nullif(v_item->>'thirdMeasurementId', ''),
      nullif(v_item->>'numero', ''), nullif(v_item->>'tipo', ''),
      nullif(v_item->>'status', ''), nullif(v_item->>'categoria', ''),
      nullif(v_item->>'issuedOn', '')::date, nullif(v_item->>'competence', ''),
      nullif(v_item->>'dueOn', '')::date,
      coalesce((v_item->>'grossCents')::bigint, 0), coalesce((v_item->>'netCents')::bigint, 0),
      coalesce(v_item->'retentions', '{}'::jsonb),
      coalesce((v_item->>'hasAllocations')::boolean, false),
      coalesce((v_item->>'hasPayments')::boolean, false),
      coalesce((v_item->>'sourceVersion')::integer, 0), v_item->>'sourceHash',
      v_item->>'payload', v_now, null, v_now
    )
    on conflict (company_id, id) do update set
      position = excluded.position, project_id = excluded.project_id,
      supplier_id = excluded.supplier_id, order_id = excluded.order_id,
      third_measurement_id = excluded.third_measurement_id, numero = excluded.numero,
      tipo = excluded.tipo, status = excluded.status, categoria = excluded.categoria,
      issued_on = excluded.issued_on, competence = excluded.competence, due_on = excluded.due_on,
      gross_cents = excluded.gross_cents, net_cents = excluded.net_cents,
      retentions = excluded.retentions, has_allocations = excluded.has_allocations,
      has_payments = excluded.has_payments, source_version = excluded.source_version,
      source_hash = excluded.source_hash, payload = excluded.payload,
      synced_at = excluded.synced_at, archived_at = null, updated_at = excluded.updated_at
    where current_row.payload is distinct from excluded.payload
       or current_row.source_hash is distinct from excluded.source_hash
       or current_row.position is distinct from excluded.position
       or current_row.has_allocations is distinct from excluded.has_allocations
       or current_row.has_payments is distinct from excluded.has_payments
       or (current_row.gross_cents, current_row.net_cents, current_row.competence, current_row.issued_on)
          is distinct from (excluded.gross_cents, excluded.net_cents, excluded.competence, excluded.issued_on)
       or current_row.archived_at is not null;
    get diagnostics v_count = row_count;
    v_changed := v_changed + v_count;
  end loop;

  for v_item in select value from jsonb_array_elements(v_allocations) loop
    insert into public.core_supplier_invoice_allocations as current_row (
      company_id, invoice_id, position, legacy_id, project_id, stage_id,
      amount_cents, percentual, status, payload, archived_at, updated_at
    ) values (
      p_company_id, v_item->>'invoiceId', (v_item->>'position')::integer,
      nullif(v_item->>'legacyId', ''), nullif(v_item->>'projectId', ''), nullif(v_item->>'stageId', ''),
      coalesce((v_item->>'amountCents')::bigint, 0), (v_item->>'percentual')::numeric,
      nullif(v_item->>'status', ''), v_item->>'payload', null, v_now
    )
    on conflict (company_id, invoice_id, position) do update set
      legacy_id = excluded.legacy_id, project_id = excluded.project_id, stage_id = excluded.stage_id,
      amount_cents = excluded.amount_cents, percentual = excluded.percentual,
      status = excluded.status, payload = excluded.payload,
      archived_at = null, updated_at = excluded.updated_at
    where current_row.payload is distinct from excluded.payload
       or current_row.amount_cents is distinct from excluded.amount_cents
       or current_row.archived_at is not null;
    get diagnostics v_count = row_count;
    v_changed := v_changed + v_count;
  end loop;

  for v_item in select value from jsonb_array_elements(v_payments) loop
    insert into public.core_supplier_invoice_payments as current_row (
      company_id, invoice_id, position, legacy_id, project_id, amount_cents, paid_on,
      transaction_id, origem, order_payment_id, conciliado, status, payload, archived_at, updated_at
    ) values (
      p_company_id, v_item->>'invoiceId', (v_item->>'position')::integer,
      nullif(v_item->>'legacyId', ''), nullif(v_item->>'projectId', ''),
      coalesce((v_item->>'amountCents')::bigint, 0), nullif(v_item->>'paidOn', '')::date,
      nullif(v_item->>'transactionId', ''), nullif(v_item->>'origem', ''),
      nullif(v_item->>'orderPaymentId', ''), coalesce((v_item->>'conciliado')::boolean, false),
      nullif(v_item->>'status', ''), v_item->>'payload', null, v_now
    )
    on conflict (company_id, invoice_id, position) do update set
      legacy_id = excluded.legacy_id, project_id = excluded.project_id,
      amount_cents = excluded.amount_cents, paid_on = excluded.paid_on,
      transaction_id = excluded.transaction_id, origem = excluded.origem,
      order_payment_id = excluded.order_payment_id, conciliado = excluded.conciliado,
      status = excluded.status, payload = excluded.payload,
      archived_at = null, updated_at = excluded.updated_at
    where current_row.payload is distinct from excluded.payload
       or current_row.amount_cents is distinct from excluded.amount_cents
       or current_row.archived_at is not null;
    get diagnostics v_count = row_count;
    v_changed := v_changed + v_count;
  end loop;

  -- Rateio ou pagamento que saiu de uma nota enviada nesta chamada vira lápide.
  update public.core_supplier_invoice_allocations child
     set archived_at = v_now, updated_at = v_now
   where child.company_id = p_company_id and child.archived_at is null
     and child.invoice_id = any(v_ids)
     and not exists (select 1 from jsonb_to_recordset(v_allocations) as sent("invoiceId" text, position integer)
                      where sent."invoiceId" = child.invoice_id and sent.position = child.position);
  get diagnostics v_count = row_count;
  v_archived := v_archived + v_count;
  update public.core_supplier_invoice_payments child
     set archived_at = v_now, updated_at = v_now
   where child.company_id = p_company_id and child.archived_at is null
     and child.invoice_id = any(v_ids)
     and not exists (select 1 from jsonb_to_recordset(v_payments) as sent("invoiceId" text, position integer)
                      where sent."invoiceId" = child.invoice_id and sent.position = child.position);
  get diagnostics v_count = row_count;
  v_archived := v_archived + v_count;

  -- Só a carga completa sabe que uma nota saiu do blob.
  if p_complete then
    update public.core_supplier_invoices current_row
       set archived_at = v_now, synced_at = v_now, updated_at = v_now
     where current_row.company_id = p_company_id and current_row.archived_at is null
       and not (current_row.id = any(v_ids));
    get diagnostics v_count = row_count;
    v_archived := v_archived + v_count;
    update public.core_supplier_invoice_allocations child
       set archived_at = v_now, updated_at = v_now
     where child.company_id = p_company_id and child.archived_at is null
       and not (child.invoice_id = any(v_ids));
    get diagnostics v_count = row_count;
    v_archived := v_archived + v_count;
    update public.core_supplier_invoice_payments child
       set archived_at = v_now, updated_at = v_now
     where child.company_id = p_company_id and child.archived_at is null
       and not (child.invoice_id = any(v_ids));
    get diagnostics v_count = row_count;
    v_archived := v_archived + v_count;
  end if;

  if v_changed + v_archived > 0 then
    insert into public.core_relational_revisions as current_row (company_id, revision, updated_at)
    values (p_company_id, 1, v_now)
    on conflict (company_id) do update set
      revision = current_row.revision + 1, updated_at = excluded.updated_at;
  end if;
  select revision into v_revision from public.core_relational_revisions where company_id = p_company_id;

  return jsonb_build_object(
    'supplierInvoices', jsonb_array_length(v_invoices),
    'supplierInvoiceAllocations', jsonb_array_length(v_allocations),
    'supplierInvoicePayments', jsonb_array_length(v_payments),
    'changed', v_changed, 'archived', v_archived,
    'revision', coalesce(v_revision, 0)
  );
end;
$$;

revoke all on function public.core_supplier_invoices_apply(text, jsonb, jsonb, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.core_supplier_invoices_apply(text, jsonb, jsonb, jsonb, boolean)
  to service_role;

notify pgrst, 'reload schema';
