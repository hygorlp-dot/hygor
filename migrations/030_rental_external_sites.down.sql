-- Reverte a 030 (aplicada em produção como 025_rental_external_sites, tag archive/2026-12/codex/equipment-field-checklist-release-20261202).
-- Recusa rollback com locais externos ativos; reverter o cutover primeiro.
do $$ begin if exists(select 1 from public.core_equipment_allocations where external_site_id is not null) or exists(select 1 from public.core_equipment_maintenance_events where external_site_id is not null or project_id is null) then raise exception 'Reverta os dados de locação antes do schema'; end if; end $$;
alter table public.core_equipment_allocations drop constraint if exists core_equipment_allocations_external_site_fk;
alter table public.core_equipment_allocations drop constraint if exists core_equipment_allocations_location_check;
alter table public.core_equipment_allocations drop column if exists external_site_id;
alter table public.core_equipment_allocations alter column project_id set not null;
alter table public.core_equipment_maintenance_events drop constraint if exists core_equipment_maintenance_events_external_site_fk;
alter table public.core_equipment_maintenance_events drop constraint if exists core_equipment_maintenance_events_location_check;
alter table public.core_equipment_maintenance_events drop column if exists external_site_id;
alter table public.core_equipment_maintenance_events alter column project_id set not null;
drop table if exists public.equipment_rental_client_sites;
create or replace function public.equipment_registry_sync_legacy(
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
    raise exception 'equipment_registry_invalid_actor_or_company' using errcode='22023';
  end if;
  if v_schema_version <> 1 or coalesce((p_snapshot->>'complete')::boolean, false) is not true then
    raise exception 'equipment_registry_invalid_snapshot' using errcode='22023';
  end if;

  -- Ordem importa: equipamento antes de alocação/manutenção (FK).
  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'equipment','[]'::jsonb))
  loop
    insert into public.core_equipment(
      company_id,id,name,category,asset_tag,status,active,owner_id,current_project_id,
      acquisition_value,source_version,source_hash,payload,synced_at,archived_at
    ) values (
      p_company_id,v_item->>'id',v_item->>'name',coalesce(v_item->>'category',''),
      coalesce(v_item->>'assetTag',''),coalesce(v_item->>'status','disponivel'),
      coalesce((v_item->>'active')::boolean,true),nullif(v_item->>'ownerId',''),
      nullif(v_item->>'currentProjectId',''),coalesce((v_item->>'acquisitionValue')::numeric,0),
      coalesce((v_item->>'sourceVersion')::integer,0),v_item->>'sourceHash',
      coalesce(v_item->'payload','{}'::jsonb),v_now,null
    )
    on conflict (company_id,id) do update set
      name=excluded.name,category=excluded.category,asset_tag=excluded.asset_tag,
      status=excluded.status,active=excluded.active,owner_id=excluded.owner_id,
      current_project_id=excluded.current_project_id,acquisition_value=excluded.acquisition_value,
      source_version=excluded.source_version,source_hash=excluded.source_hash,
      payload=excluded.payload,synced_at=excluded.synced_at,archived_at=null;
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'owners','[]'::jsonb))
  loop
    insert into public.core_equipment_owners(
      company_id,id,name,owner_type,active,source_hash,payload,synced_at,archived_at
    ) values (
      p_company_id,v_item->>'id',v_item->>'name',coalesce(v_item->>'ownerType','terceiro'),
      coalesce((v_item->>'active')::boolean,true),v_item->>'sourceHash',
      coalesce(v_item->'payload','{}'::jsonb),v_now,null
    )
    on conflict (company_id,id) do update set
      name=excluded.name,owner_type=excluded.owner_type,active=excluded.active,
      source_hash=excluded.source_hash,payload=excluded.payload,
      synced_at=excluded.synced_at,archived_at=null;
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'allocations','[]'::jsonb))
  loop
    insert into public.core_equipment_allocations(
      company_id,id,equipment_id,project_id,start_date,end_date,status,active,
      source_version,source_hash,payload,synced_at,archived_at
    ) values (
      p_company_id,v_item->>'id',v_item->>'equipmentId',v_item->>'projectId',
      (v_item->>'startDate')::date,nullif(v_item->>'endDate','')::date,
      coalesce(v_item->>'status','ativa'),coalesce((v_item->>'active')::boolean,true),
      coalesce((v_item->>'sourceVersion')::integer,0),v_item->>'sourceHash',
      coalesce(v_item->'payload','{}'::jsonb),v_now,null
    )
    on conflict (company_id,id) do update set
      equipment_id=excluded.equipment_id,project_id=excluded.project_id,
      start_date=excluded.start_date,end_date=excluded.end_date,status=excluded.status,
      active=excluded.active,source_version=excluded.source_version,source_hash=excluded.source_hash,
      payload=excluded.payload,synced_at=excluded.synced_at,archived_at=null;
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'maintenanceEvents','[]'::jsonb))
  loop
    insert into public.core_equipment_maintenance_events(
      company_id,id,equipment_id,project_id,start_date,end_date,cost,description,status,
      source_hash,payload,synced_at,archived_at
    ) values (
      p_company_id,v_item->>'id',v_item->>'equipmentId',v_item->>'projectId',
      (v_item->>'startDate')::date,nullif(v_item->>'endDate','')::date,
      coalesce((v_item->>'cost')::numeric,0),coalesce(v_item->>'description',''),
      coalesce(v_item->>'status','programada'),v_item->>'sourceHash',
      coalesce(v_item->'payload','{}'::jsonb),v_now,null
    )
    on conflict (company_id,id) do update set
      equipment_id=excluded.equipment_id,project_id=excluded.project_id,
      start_date=excluded.start_date,end_date=excluded.end_date,cost=excluded.cost,
      description=excluded.description,status=excluded.status,source_hash=excluded.source_hash,
      payload=excluded.payload,synced_at=excluded.synced_at,archived_at=null;
  end loop;

  -- Arquiva o que saiu do snapshot - ordem inversa da inserção (dependentes
  -- primeiro), embora "restrict" nunca deixaria isso importar de fato aqui
  -- (arquivar não apaga a linha).
  update public.core_equipment_maintenance_events row set archived_at=v_now,synced_at=v_now
  where row.company_id=p_company_id and row.archived_at is null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_snapshot->'maintenanceEvents','[]'::jsonb)) item
      where item->>'id'=row.id
    );
  update public.core_equipment_allocations row set
    active=false,archived_at=v_now,synced_at=v_now
  where row.company_id=p_company_id and row.archived_at is null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_snapshot->'allocations','[]'::jsonb)) item
      where item->>'id'=row.id
    );
  update public.core_equipment_owners row set
    active=false,archived_at=v_now,synced_at=v_now
  where row.company_id=p_company_id and row.archived_at is null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_snapshot->'owners','[]'::jsonb)) item
      where item->>'id'=row.id
    );
  update public.core_equipment row set
    active=false,archived_at=v_now,synced_at=v_now
  where row.company_id=p_company_id and row.archived_at is null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_snapshot->'equipment','[]'::jsonb)) item
      where item->>'id'=row.id
    );

  v_result := jsonb_build_object(
    'schemaVersion',v_schema_version,
    'equipment',jsonb_array_length(coalesce(p_snapshot->'equipment','[]'::jsonb)),
    'owners',jsonb_array_length(coalesce(p_snapshot->'owners','[]'::jsonb)),
    'allocations',jsonb_array_length(coalesce(p_snapshot->'allocations','[]'::jsonb)),
    'maintenanceEvents',jsonb_array_length(coalesce(p_snapshot->'maintenanceEvents','[]'::jsonb))
  );

  insert into public.equipment_registry_shadow_runs(
    company_id,schema_version,actor_id,result
  ) values (p_company_id,v_schema_version,p_actor_id,v_result);
  insert into public.audit_events(
    company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,
    correlation_id,before_snapshot,after_snapshot,source
  ) values (
    p_company_id,'equipment_registry_shadow',p_company_id,'equipment_registry_shadow_synced',
    p_actor_id,'Sistema',gen_random_uuid(),'{}'::jsonb,v_result,'migration/009'
  );
  return v_result;
end;
$$;

revoke all on function public.equipment_registry_sync_legacy(text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.equipment_registry_sync_legacy(text,text,jsonb)
  to service_role;

notify pgrst,'reload schema';
