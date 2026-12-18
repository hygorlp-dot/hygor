-- Rollback da F1 relacional (026). O blob legado (data.pedidos) não é tocado.
-- Pagamentos relacionais e o contador de revisão são descartados; as colunas
-- derivadas saem; payload volta a jsonb; obra/fornecedor voltam a ser
-- obrigatórios e as chaves estrangeiras da 014 voltam como NOT VALID (linhas
-- gravadas sem cadastro correspondente não impedem a reversão).
drop function if exists public.core_purchase_orders_apply(text, jsonb, jsonb, boolean);
drop table if exists public.core_purchase_order_payments;
drop table if exists public.core_relational_revisions;
drop index if exists public.idx_core_purchase_orders_project_date;

alter table public.core_purchase_orders
  drop column if exists position,
  drop column if exists order_date,
  drop column if exists competence,
  drop column if exists total_cents,
  drop column if exists has_payments,
  drop column if exists updated_at;

do $$
begin
  if (select data_type from information_schema.columns
       where table_schema = 'public' and table_name = 'core_purchase_orders'
         and column_name = 'payload') = 'text' then
    -- Falha se alguma linha tiver \u0000 (jsonb não aceita): reversão exige limpar antes.
    alter table public.core_purchase_orders alter column payload drop default;
    alter table public.core_purchase_orders alter column payload type jsonb using payload::jsonb;
    alter table public.core_purchase_orders alter column payload set default '{}'::jsonb;
  end if;
  if not exists (select 1 from public.core_purchase_orders where project_id is null) then
    alter table public.core_purchase_orders alter column project_id set not null;
  end if;
  if not exists (select 1 from public.core_purchase_orders where supplier_id is null) then
    alter table public.core_purchase_orders alter column supplier_id set not null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'core_purchase_orders_company_id_project_id_fkey') then
    alter table public.core_purchase_orders add constraint core_purchase_orders_company_id_project_id_fkey
      foreign key (company_id, project_id) references public.core_projects(company_id, id) on delete restrict not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'core_purchase_orders_company_id_supplier_id_fkey') then
    alter table public.core_purchase_orders add constraint core_purchase_orders_company_id_supplier_id_fkey
      foreign key (company_id, supplier_id) references public.core_suppliers(company_id, id) on delete restrict not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'core_purchase_orders_company_id_quote_id_fkey') then
    alter table public.core_purchase_orders add constraint core_purchase_orders_company_id_quote_id_fkey
      foreign key (company_id, quote_id) references public.core_quotations(company_id, id) on delete restrict not valid;
  end if;
end $$;

-- Função de sincronização exatamente como na migration 014.
create or replace function public.procurement_registry_sync_legacy(
  p_company_id text,
  p_actor_id text,
  p_snapshot jsonb
) returns jsonb
language plpgsql
security definer
set search_path=public
as $$
declare
  v_item jsonb;
  v_now timestamptz := clock_timestamp();
  v_schema_version integer := coalesce((p_snapshot->>'schemaVersion')::integer, 0);
  v_result jsonb;
begin
  if btrim(coalesce(p_company_id,'')) = '' or btrim(coalesce(p_actor_id,'')) = '' then
    raise exception 'procurement_registry_invalid_actor_or_company' using errcode='22023';
  end if;
  if v_schema_version <> 1 or coalesce((p_snapshot->>'complete')::boolean, false) is not true then
    raise exception 'procurement_registry_invalid_snapshot' using errcode='22023';
  end if;

  -- Ordem importa: cotação antes de pedido (FK quote_id).
  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'quotations','[]'::jsonb))
  loop
    insert into public.core_quotations(
      company_id,id,project_id,material_id,request_id,status,active,quantity,
      source_version,source_hash,payload,synced_at,archived_at
    ) values (
      p_company_id,v_item->>'id',v_item->>'projectId',v_item->>'materialId',
      nullif(v_item->>'requestId',''),coalesce(v_item->>'status','aberta'),
      coalesce((v_item->>'active')::boolean,true),coalesce((v_item->>'quantity')::numeric,0),
      coalesce((v_item->>'sourceVersion')::integer,0),v_item->>'sourceHash',
      coalesce(v_item->'payload','{}'::jsonb),v_now,null
    )
    on conflict (company_id,id) do update set
      project_id=excluded.project_id,material_id=excluded.material_id,
      request_id=excluded.request_id,status=excluded.status,active=excluded.active,
      quantity=excluded.quantity,source_version=excluded.source_version,
      source_hash=excluded.source_hash,payload=excluded.payload,
      synced_at=excluded.synced_at,archived_at=null;
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'purchaseOrders','[]'::jsonb))
  loop
    insert into public.core_purchase_orders(
      company_id,id,project_id,supplier_id,quote_id,request_id,numero,status,active,
      source_version,source_hash,payload,synced_at,archived_at
    ) values (
      p_company_id,v_item->>'id',v_item->>'projectId',v_item->>'supplierId',
      nullif(v_item->>'quoteId',''),nullif(v_item->>'requestId',''),
      coalesce(v_item->>'numero',''),coalesce(v_item->>'status','enviado'),
      coalesce((v_item->>'active')::boolean,true),
      coalesce((v_item->>'sourceVersion')::integer,0),v_item->>'sourceHash',
      coalesce(v_item->'payload','{}'::jsonb),v_now,null
    )
    on conflict (company_id,id) do update set
      project_id=excluded.project_id,supplier_id=excluded.supplier_id,
      quote_id=excluded.quote_id,request_id=excluded.request_id,numero=excluded.numero,
      status=excluded.status,active=excluded.active,source_version=excluded.source_version,
      source_hash=excluded.source_hash,payload=excluded.payload,
      synced_at=excluded.synced_at,archived_at=null;
  end loop;

  -- Arquiva o que saiu do snapshot - ordem inversa da inserção (dependente
  -- primeiro), embora "restrict" nunca deixaria isso importar de fato aqui
  -- (arquivar não apaga a linha, e cotações/pedidos são append-only no
  -- blob - este ramo raramente dispara na prática, mas cobre o mesmo caso
  -- defensivo que CORE-001/CORE-002 já cobrem).
  update public.core_purchase_orders row set
    active=false,archived_at=v_now,synced_at=v_now
  where row.company_id=p_company_id and row.archived_at is null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_snapshot->'purchaseOrders','[]'::jsonb)) item
      where item->>'id'=row.id
    );
  update public.core_quotations row set
    active=false,archived_at=v_now,synced_at=v_now
  where row.company_id=p_company_id and row.archived_at is null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_snapshot->'quotations','[]'::jsonb)) item
      where item->>'id'=row.id
    );

  v_result := jsonb_build_object(
    'schemaVersion',v_schema_version,
    'quotations',jsonb_array_length(coalesce(p_snapshot->'quotations','[]'::jsonb)),
    'purchaseOrders',jsonb_array_length(coalesce(p_snapshot->'purchaseOrders','[]'::jsonb))
  );

  insert into public.procurement_registry_shadow_runs(
    company_id,schema_version,actor_id,result
  ) values (p_company_id,v_schema_version,p_actor_id,v_result);
  insert into public.audit_events(
    company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,
    correlation_id,before_snapshot,after_snapshot,source
  ) values (
    p_company_id,'procurement_registry_shadow',p_company_id,'procurement_registry_shadow_synced',
    p_actor_id,'Sistema',gen_random_uuid(),'{}'::jsonb,v_result,'migration/014'
  );
  return v_result;
end;
$$;

revoke all on function public.procurement_registry_sync_legacy(text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.procurement_registry_sync_legacy(text,text,jsonb)
  to service_role;

notify pgrst, 'reload schema';
