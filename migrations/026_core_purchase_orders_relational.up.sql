-- F1 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md):
-- pedidos de compra e seus pagamentos em tabelas, em SOMBRA. O blob
-- (data.pedidos em company_app_data) continua sendo a fonte oficial; nada
-- aqui muda o que o aplicativo lê.
--
-- Mudanças sobre a migration 014:
--  1. core_purchase_orders deixa de ter chave estrangeira para core_projects,
--     core_suppliers e core_quotations, e obra/fornecedor passam a aceitar
--     nulo. Essas tabelas são projeções em lote que não acompanham cadastro
--     novo: com as FKs, pedido de obra/fornecedor recente era recusado (a
--     escrita ao vivo falhava só em log) e o lote descartava o pedido. A tabela
--     precisa guardar TODO pedido para um dia substituir o blob.
--  2. payload passa a TEXT com o JSON exato do blob: preserva a ordem das
--     chaves (a mesclagem por seção compara com JSON.stringify) e aceita o
--     escape \u0000, que json e jsonb recusam (teste PGlite). Consulta:
--     payload::json, exceto nas raras linhas com \u0000. Hoje a tabela está
--     vazia em produção (consulta de 07/12/2026).
--  3. colunas derivadas para consulta (posição no array, data, competência,
--     total em centavos) e updated_at.
--  4. core_purchase_order_payments: pagamentos do pedido, chave
--     (empresa, pedido, posição) - pagamento sem id ou repetido não colide.
--  5. core_relational_revisions: contador por empresa, para a revisão da DRE
--     quando a leitura migrar (F5).
--  6. core_purchase_orders_apply: única função de escrita (lote e ao vivo),
--     grava lápide (archived_at) em vez de apagar; procurement_registry_sync_legacy
--     passa a delegar os pedidos a ela.
-- Idempotente: pode rodar de novo, inclusive depois de a 014 ser reaplicada
-- pelo script de sombra (que aplica 014 e em seguida esta).

do $$
declare v_constraint record;
begin
  for v_constraint in
    select conname from pg_constraint
     where conrelid = 'public.core_purchase_orders'::regclass and contype = 'f'
  loop
    execute format('alter table public.core_purchase_orders drop constraint %I', v_constraint.conname);
  end loop;
end $$;

alter table public.core_purchase_orders alter column project_id drop not null;
alter table public.core_purchase_orders alter column supplier_id drop not null;

do $$
begin
  if (select data_type from information_schema.columns
       where table_schema = 'public' and table_name = 'core_purchase_orders'
         and column_name = 'payload') = 'jsonb' then
    alter table public.core_purchase_orders alter column payload drop default;
    alter table public.core_purchase_orders alter column payload type text using payload::text;
    alter table public.core_purchase_orders alter column payload set default '{}';
  end if;
end $$;

alter table public.core_purchase_orders
  add column if not exists position integer not null default 0 check (position >= 0),
  add column if not exists order_date date,
  add column if not exists competence text,
  add column if not exists total_cents bigint not null default 0,
  add column if not exists has_payments boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_core_purchase_orders_project_date
  on public.core_purchase_orders(company_id, project_id, order_date);

create table if not exists public.core_purchase_order_payments (
  company_id     text        not null,
  order_id       text        not null,
  position       integer     not null check (position >= 0),
  legacy_id      text,
  amount_cents   bigint      not null default 0,
  paid_on        date,
  payload        text        not null,
  -- Calculadas pelo mesmo desmontador que gera o payload (não editáveis à parte).
  transaction_id text,
  origem         text,
  status         text,
  archived_at    timestamptz,
  updated_at     timestamptz not null default now(),
  primary key (company_id, order_id, position),
  foreign key (company_id, order_id)
    references public.core_purchase_orders(company_id, id) on delete restrict
);
create index if not exists idx_core_purchase_order_payments_transaction
  on public.core_purchase_order_payments(company_id, transaction_id)
  where transaction_id is not null;
create index if not exists idx_core_purchase_order_payments_paid_on
  on public.core_purchase_order_payments(company_id, paid_on);

create table if not exists public.core_relational_revisions (
  company_id text        primary key,
  revision   bigint      not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);

alter table public.core_purchase_order_payments enable row level security;
alter table public.core_relational_revisions enable row level security;
revoke all on table public.core_purchase_order_payments from public, anon, authenticated;
revoke all on table public.core_relational_revisions from public, anon, authenticated;
grant select, insert, update on table public.core_purchase_order_payments to service_role;
grant select, insert, update on table public.core_relational_revisions to service_role;

create or replace function public.core_purchase_orders_apply(
  p_company_id text,
  p_orders jsonb,
  p_payments jsonb,
  p_complete boolean
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_orders jsonb := coalesce(p_orders, '[]'::jsonb);
  v_payments jsonb := coalesce(p_payments, '[]'::jsonb);
  v_item jsonb;
  v_now timestamptz := clock_timestamp();
  v_count integer;
  v_changed integer := 0;
  v_archived integer := 0;
  v_revision bigint;
begin
  if btrim(coalesce(p_company_id, '')) = '' then
    raise exception 'core_purchase_orders_invalid_company' using errcode = '22023';
  end if;
  if jsonb_typeof(v_orders) <> 'array' or jsonb_typeof(v_payments) <> 'array' then
    raise exception 'core_purchase_orders_invalid_snapshot' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_orders) item
              where btrim(coalesce(item->>'id', '')) = '' or item->>'payload' is null
                 or coalesce((item->>'position')::integer, -1) < 0) then
    raise exception 'core_purchase_orders_invalid_order' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_orders) item
              group by item->>'id' having count(*) > 1) then
    raise exception 'core_purchase_orders_duplicate_id' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_payments) payment
              where payment->>'payload' is null
                 or coalesce((payment->>'position')::integer, -1) < 0
                 or not exists (select 1 from jsonb_array_elements(v_orders) item
                                 where item->>'id' = payment->>'orderId')) then
    raise exception 'core_purchase_orders_invalid_payment' using errcode = '22023';
  end if;

  -- Lote e escrita ao vivo da mesma empresa não se intercalam.
  perform pg_advisory_xact_lock(hashtextextended(p_company_id || ':core-purchase-orders', 0));

  for v_item in select value from jsonb_array_elements(v_orders) loop
    insert into public.core_purchase_orders as current_row (
      company_id, id, project_id, supplier_id, quote_id, request_id, numero, status, active,
      source_version, source_hash, payload, synced_at, archived_at,
      position, order_date, competence, total_cents, has_payments, updated_at
    ) values (
      p_company_id, v_item->>'id', nullif(v_item->>'projectId', ''), nullif(v_item->>'supplierId', ''),
      nullif(v_item->>'quoteId', ''), nullif(v_item->>'requestId', ''),
      coalesce(v_item->>'numero', ''), coalesce(nullif(v_item->>'status', ''), 'enviado'),
      coalesce((v_item->>'active')::boolean, true),
      coalesce((v_item->>'sourceVersion')::integer, 0), v_item->>'sourceHash',
      v_item->>'payload', v_now, null,
      (v_item->>'position')::integer, nullif(v_item->>'orderDate', '')::date,
      nullif(v_item->>'competence', ''), coalesce((v_item->>'totalCents')::bigint, 0),
      coalesce((v_item->>'hasPayments')::boolean, false), v_now
    )
    on conflict (company_id, id) do update set
      project_id = excluded.project_id, supplier_id = excluded.supplier_id,
      quote_id = excluded.quote_id, request_id = excluded.request_id,
      numero = excluded.numero, status = excluded.status, active = excluded.active,
      source_version = excluded.source_version, source_hash = excluded.source_hash,
      payload = excluded.payload, synced_at = excluded.synced_at, archived_at = null,
      position = excluded.position, order_date = excluded.order_date,
      competence = excluded.competence, total_cents = excluded.total_cents,
      has_payments = excluded.has_payments, updated_at = excluded.updated_at
    where current_row.payload is distinct from excluded.payload
       or current_row.source_hash is distinct from excluded.source_hash
       or current_row.position is distinct from excluded.position
       or current_row.has_payments is distinct from excluded.has_payments
       or current_row.archived_at is not null;
    get diagnostics v_count = row_count;
    v_changed := v_changed + v_count;
  end loop;

  for v_item in select value from jsonb_array_elements(v_payments) loop
    insert into public.core_purchase_order_payments as current_row (
      company_id, order_id, position, legacy_id, amount_cents, paid_on, payload,
      transaction_id, origem, status, archived_at, updated_at
    ) values (
      p_company_id, v_item->>'orderId', (v_item->>'position')::integer,
      nullif(v_item->>'legacyId', ''), coalesce((v_item->>'amountCents')::bigint, 0),
      nullif(v_item->>'paidOn', '')::date, v_item->>'payload',
      nullif(v_item->>'transactionId', ''), nullif(v_item->>'origem', ''), nullif(v_item->>'status', ''),
      null, v_now
    )
    on conflict (company_id, order_id, position) do update set
      legacy_id = excluded.legacy_id, amount_cents = excluded.amount_cents,
      paid_on = excluded.paid_on, payload = excluded.payload,
      transaction_id = excluded.transaction_id, origem = excluded.origem, status = excluded.status,
      archived_at = null, updated_at = excluded.updated_at
    where current_row.payload is distinct from excluded.payload
       or current_row.archived_at is not null;
    get diagnostics v_count = row_count;
    v_changed := v_changed + v_count;
  end loop;

  -- Pagamento que saiu de um pedido enviado nesta chamada vira lápide.
  update public.core_purchase_order_payments payment
     set archived_at = v_now, updated_at = v_now
   where payment.company_id = p_company_id and payment.archived_at is null
     and exists (select 1 from jsonb_array_elements(v_orders) item where item->>'id' = payment.order_id)
     and not exists (select 1 from jsonb_array_elements(v_payments) sent
                      where sent->>'orderId' = payment.order_id
                        and (sent->>'position')::integer = payment.position);
  get diagnostics v_count = row_count;
  v_archived := v_archived + v_count;

  -- Só a carga completa sabe que um pedido saiu do blob.
  if p_complete then
    update public.core_purchase_orders current_row
       set active = false, archived_at = v_now, synced_at = v_now, updated_at = v_now
     where current_row.company_id = p_company_id and current_row.archived_at is null
       and not exists (select 1 from jsonb_array_elements(v_orders) item where item->>'id' = current_row.id);
    get diagnostics v_count = row_count;
    v_archived := v_archived + v_count;
    update public.core_purchase_order_payments payment
       set archived_at = v_now, updated_at = v_now
     where payment.company_id = p_company_id and payment.archived_at is null
       and not exists (select 1 from jsonb_array_elements(v_orders) item where item->>'id' = payment.order_id);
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
    'purchaseOrders', jsonb_array_length(v_orders),
    'purchaseOrderPayments', jsonb_array_length(v_payments),
    'changed', v_changed, 'archived', v_archived,
    'revision', coalesce(v_revision, 0)
  );
end;
$$;

revoke all on function public.core_purchase_orders_apply(text, jsonb, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.core_purchase_orders_apply(text, jsonb, jsonb, boolean)
  to service_role;

-- Mesma assinatura da 014; cotações iguais, pedidos delegados à função acima.
create or replace function public.procurement_registry_sync_legacy(
  p_company_id text,
  p_actor_id text,
  p_snapshot jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_now timestamptz := clock_timestamp();
  v_schema_version integer := coalesce((p_snapshot->>'schemaVersion')::integer, 0);
  v_orders jsonb;
  v_result jsonb;
begin
  if btrim(coalesce(p_company_id, '')) = '' or btrim(coalesce(p_actor_id, '')) = '' then
    raise exception 'procurement_registry_invalid_actor_or_company' using errcode = '22023';
  end if;
  if v_schema_version <> 1 or coalesce((p_snapshot->>'complete')::boolean, false) is not true then
    raise exception 'procurement_registry_invalid_snapshot' using errcode = '22023';
  end if;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'quotations', '[]'::jsonb))
  loop
    insert into public.core_quotations(
      company_id, id, project_id, material_id, request_id, status, active, quantity,
      source_version, source_hash, payload, synced_at, archived_at
    ) values (
      p_company_id, v_item->>'id', v_item->>'projectId', v_item->>'materialId',
      nullif(v_item->>'requestId', ''), coalesce(v_item->>'status', 'aberta'),
      coalesce((v_item->>'active')::boolean, true), coalesce((v_item->>'quantity')::numeric, 0),
      coalesce((v_item->>'sourceVersion')::integer, 0), v_item->>'sourceHash',
      coalesce(v_item->'payload', '{}'::jsonb), v_now, null
    )
    on conflict (company_id, id) do update set
      project_id = excluded.project_id, material_id = excluded.material_id,
      request_id = excluded.request_id, status = excluded.status, active = excluded.active,
      quantity = excluded.quantity, source_version = excluded.source_version,
      source_hash = excluded.source_hash, payload = excluded.payload,
      synced_at = excluded.synced_at, archived_at = null;
  end loop;

  v_orders := public.core_purchase_orders_apply(
    p_company_id,
    coalesce(p_snapshot->'purchaseOrders', '[]'::jsonb),
    coalesce(p_snapshot->'purchaseOrderPayments', '[]'::jsonb),
    true
  );

  update public.core_quotations row set
    active = false, archived_at = v_now, synced_at = v_now
  where row.company_id = p_company_id and row.archived_at is null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_snapshot->'quotations', '[]'::jsonb)) item
      where item->>'id' = row.id
    );

  v_result := jsonb_build_object(
    'schemaVersion', v_schema_version,
    'quotations', jsonb_array_length(coalesce(p_snapshot->'quotations', '[]'::jsonb))
  ) || v_orders;

  insert into public.procurement_registry_shadow_runs(
    company_id, schema_version, actor_id, result
  ) values (p_company_id, v_schema_version, p_actor_id, v_result);
  insert into public.audit_events(
    company_id, aggregate_type, aggregate_id, action, actor_id, actor_name,
    correlation_id, before_snapshot, after_snapshot, source
  ) values (
    p_company_id, 'procurement_registry_shadow', p_company_id, 'procurement_registry_shadow_synced',
    p_actor_id, 'Sistema', gen_random_uuid(), '{}'::jsonb, v_result, 'migration/026'
  );
  return v_result;
end;
$$;

revoke all on function public.procurement_registry_sync_legacy(text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.procurement_registry_sync_legacy(text, text, jsonb)
  to service_role;

notify pgrst, 'reload schema';
