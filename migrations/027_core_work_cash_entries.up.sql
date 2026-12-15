-- F2 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md,
-- seção 2.4): caixa da obra (data.caixaObra) em tabela, em SOMBRA. O blob
-- continua sendo a fonte oficial; nada aqui muda o que o aplicativo lê.
--
-- Mesma forma da 026 (pedidos):
--  - payload TEXT com o JSON exato do item (ordem das chaves e \u0000);
--  - position preserva a ordem do array (o razão deduplica pelo primeiro);
--  - item que sai do blob vira lápide (archived_at), nunca é apagado;
--  - colunas de consulta calculadas pelo desmontador (server/work-cash-relational.js),
--    com os vínculos que decidem o custo no razão (ledger.js, bloco caixaObra);
--  - uma única função de escrita, core_work_cash_apply, para lote e ao vivo.
--
-- Chave: entry_key = 'id:<id legado>' ou, para item sem id, 'pos:<posição>'.
-- O montador nunca cria id (plano, princípio 4a); legacy_id guarda o id cru.
-- Idempotente. core_relational_revisions é da 026; recriada aqui com o mesmo
-- formato só se faltar, para a F2 não depender da ordem de aplicação.

create table if not exists public.core_relational_revisions (
  company_id text        primary key,
  revision   bigint      not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);
alter table public.core_relational_revisions enable row level security;
revoke all on table public.core_relational_revisions from public, anon, authenticated;
grant select, insert, update on table public.core_relational_revisions to service_role;

create table if not exists public.core_work_cash_entries (
  company_id       text        not null,
  entry_key        text        not null check (entry_key ~ '^(id|pos):'),
  legacy_id        text,
  position         integer     not null check (position >= 0),
  project_id       text,
  tipo             text,
  entry_date       date,
  amount_cents     bigint      not null default 0,
  categoria        text,
  efeito_dre       text,
  status           text,
  transaction_id   text,
  invoice_id       text,
  order_id         text,
  measurement_id   text,
  payment_id       text,
  receipt_id       text,
  natureza_entrada text,
  payload          text        not null,
  source_hash      text        not null,
  archived_at      timestamptz,
  synced_at        timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  primary key (company_id, entry_key)
);
create index if not exists idx_core_work_cash_entries_project_date
  on public.core_work_cash_entries(company_id, project_id, entry_date);
create index if not exists idx_core_work_cash_entries_transaction
  on public.core_work_cash_entries(company_id, transaction_id) where transaction_id is not null;
create index if not exists idx_core_work_cash_entries_payment
  on public.core_work_cash_entries(company_id, payment_id) where payment_id is not null;

alter table public.core_work_cash_entries enable row level security;
revoke all on table public.core_work_cash_entries from public, anon, authenticated;
grant select, insert, update on table public.core_work_cash_entries to service_role;

create or replace function public.core_work_cash_apply(
  p_company_id text,
  p_entries jsonb,
  p_complete boolean
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_entries jsonb := coalesce(p_entries, '[]'::jsonb);
  v_keys text[];
  v_item jsonb;
  v_now timestamptz := clock_timestamp();
  v_count integer;
  v_changed integer := 0;
  v_archived integer := 0;
  v_revision bigint;
begin
  if btrim(coalesce(p_company_id, '')) = '' then
    raise exception 'core_work_cash_invalid_company' using errcode = '22023';
  end if;
  if jsonb_typeof(v_entries) <> 'array' then
    raise exception 'core_work_cash_invalid_snapshot' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_entries) item
              where coalesce(item->>'key', '') !~ '^(id|pos):' or item->>'payload' is null
                 or item->>'sourceHash' is null
                 or coalesce((item->>'position')::integer, -1) < 0) then
    raise exception 'core_work_cash_invalid_entry' using errcode = '22023';
  end if;
  select coalesce(array_agg(item->>'key'), '{}') into v_keys from jsonb_array_elements(v_entries) item;
  if cardinality(v_keys) <> (select count(distinct k) from unnest(v_keys) k) then
    raise exception 'core_work_cash_duplicate_key' using errcode = '22023';
  end if;

  -- Lote e escrita ao vivo da mesma empresa não se intercalam.
  perform pg_advisory_xact_lock(hashtextextended(p_company_id || ':core-work-cash', 0));

  for v_item in select value from jsonb_array_elements(v_entries) loop
    insert into public.core_work_cash_entries as current_row (
      company_id, entry_key, legacy_id, position, project_id, tipo, entry_date, amount_cents,
      categoria, efeito_dre, status, transaction_id, invoice_id, order_id, measurement_id,
      payment_id, receipt_id, natureza_entrada, payload, source_hash, archived_at, synced_at, updated_at
    ) values (
      p_company_id, v_item->>'key', v_item->>'legacyId', (v_item->>'position')::integer,
      v_item->>'projectId', v_item->>'tipo', nullif(v_item->>'entryDate', '')::date,
      coalesce((v_item->>'amountCents')::bigint, 0),
      v_item->>'categoria', v_item->>'efeitoDre', v_item->>'status', v_item->>'transactionId',
      v_item->>'invoiceId', v_item->>'orderId', v_item->>'measurementId',
      v_item->>'paymentId', v_item->>'receiptId', v_item->>'naturezaEntrada',
      v_item->>'payload', v_item->>'sourceHash', null, v_now, v_now
    )
    on conflict (company_id, entry_key) do update set
      legacy_id = excluded.legacy_id, position = excluded.position,
      project_id = excluded.project_id, tipo = excluded.tipo, entry_date = excluded.entry_date,
      amount_cents = excluded.amount_cents, categoria = excluded.categoria,
      efeito_dre = excluded.efeito_dre, status = excluded.status,
      transaction_id = excluded.transaction_id, invoice_id = excluded.invoice_id,
      order_id = excluded.order_id, measurement_id = excluded.measurement_id,
      payment_id = excluded.payment_id, receipt_id = excluded.receipt_id,
      natureza_entrada = excluded.natureza_entrada, payload = excluded.payload,
      source_hash = excluded.source_hash, archived_at = null,
      synced_at = excluded.synced_at, updated_at = excluded.updated_at
    where current_row.payload is distinct from excluded.payload
       or current_row.source_hash is distinct from excluded.source_hash
       or current_row.position is distinct from excluded.position
       or current_row.archived_at is not null;
    get diagnostics v_count = row_count;
    v_changed := v_changed + v_count;
  end loop;

  -- Só a carga completa sabe que um item saiu do blob.
  if p_complete then
    update public.core_work_cash_entries current_row
       set archived_at = v_now, synced_at = v_now, updated_at = v_now
     where current_row.company_id = p_company_id and current_row.archived_at is null
       and current_row.entry_key <> all(v_keys);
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
    'workCashEntries', jsonb_array_length(v_entries),
    'changed', v_changed, 'archived', v_archived,
    'revision', coalesce(v_revision, 0)
  );
end;
$$;

revoke all on function public.core_work_cash_apply(text, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.core_work_cash_apply(text, jsonb, boolean)
  to service_role;

notify pgrst, 'reload schema';
