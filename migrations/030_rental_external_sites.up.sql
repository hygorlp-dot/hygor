-- Registro no repositório da migration aplicada em produção em 02/12/2026 com o
-- nome 025_rental_external_sites (linha Codex, tag archive/2026-12/codex/equipment-field-checklist-release-20261202).
-- O número 025 já é usado na main por outra migration; o conteúdo abaixo é idêntico ao aplicado.
-- Reaplicada depois da 009 por scripts/apply-equipment-registry-shadow.mjs, para a função
-- equipment_registry_sync_legacy nunca voltar à versão sem locais externos.
-- Locais externos de locação: não criam obras próprias da locadora.
create table if not exists public.equipment_rental_client_sites(
 company_id text not null,id text not null,label text not null,source_company_id text not null,source_project_id text not null,source_hash text not null,payload jsonb not null default '{}'::jsonb,archived_at timestamptz,
 primary key(company_id,id),check(company_id<>source_company_id)
);
alter table public.equipment_rental_client_sites enable row level security;
revoke all on public.equipment_rental_client_sites from public,anon,authenticated;
grant select,insert,update on public.equipment_rental_client_sites to service_role;
alter table public.core_equipment_allocations alter column project_id drop not null;
alter table public.core_equipment_allocations add column if not exists external_site_id text;
alter table public.core_equipment_allocations drop constraint if exists core_equipment_allocations_external_site_fk;
alter table public.core_equipment_allocations add constraint core_equipment_allocations_external_site_fk foreign key(company_id,external_site_id) references public.equipment_rental_client_sites(company_id,id);
alter table public.core_equipment_allocations drop constraint if exists core_equipment_allocations_location_check;
alter table public.core_equipment_allocations add constraint core_equipment_allocations_location_check check ((project_id is null) <> (external_site_id is null));
alter table public.core_equipment_maintenance_events alter column project_id drop not null;
alter table public.core_equipment_maintenance_events add column if not exists external_site_id text;
alter table public.core_equipment_maintenance_events drop constraint if exists core_equipment_maintenance_events_external_site_fk;
alter table public.core_equipment_maintenance_events add constraint core_equipment_maintenance_events_external_site_fk foreign key(company_id,external_site_id) references public.equipment_rental_client_sites(company_id,id);
alter table public.core_equipment_maintenance_events drop constraint if exists core_equipment_maintenance_events_location_check;
alter table public.core_equipment_maintenance_events add constraint core_equipment_maintenance_events_location_check check (project_id is null or external_site_id is null);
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

  for v_item in select value from jsonb_array_elements(coalesce(p_snapshot->'externalSites','[]'::jsonb)) loop
    insert into public.equipment_rental_client_sites(company_id,id,label,source_company_id,source_project_id,source_hash,payload)
    values(p_company_id,v_item->>'id',v_item->>'label',v_item->>'sourceCompanyId',v_item->>'sourceProjectId',v_item->>'sourceHash',v_item->'payload')
    on conflict(company_id,id) do update set label=excluded.label,source_hash=excluded.source_hash,payload=excluded.payload,archived_at=null;
  end loop;
  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'allocations','[]'::jsonb))
  loop
    insert into public.core_equipment_allocations(
      company_id,id,equipment_id,project_id,external_site_id,start_date,end_date,status,active,
      source_version,source_hash,payload,synced_at,archived_at
    ) values (
      p_company_id,v_item->>'id',v_item->>'equipmentId',nullif(v_item->>'projectId',''),nullif(v_item->>'externalSiteId',''),
      (v_item->>'startDate')::date,nullif(v_item->>'endDate','')::date,
      coalesce(v_item->>'status','ativa'),coalesce((v_item->>'active')::boolean,true),
      coalesce((v_item->>'sourceVersion')::integer,0),v_item->>'sourceHash',
      coalesce(v_item->'payload','{}'::jsonb),v_now,null
    )
    on conflict (company_id,id) do update set
      equipment_id=excluded.equipment_id,project_id=excluded.project_id,external_site_id=excluded.external_site_id,
      start_date=excluded.start_date,end_date=excluded.end_date,status=excluded.status,
      active=excluded.active,source_version=excluded.source_version,source_hash=excluded.source_hash,
      payload=excluded.payload,synced_at=excluded.synced_at,archived_at=null;
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_snapshot->'maintenanceEvents','[]'::jsonb))
  loop
    insert into public.core_equipment_maintenance_events(
      company_id,id,equipment_id,project_id,external_site_id,start_date,end_date,cost,description,status,
      source_hash,payload,synced_at,archived_at
    ) values (
      p_company_id,v_item->>'id',v_item->>'equipmentId',nullif(v_item->>'projectId',''),nullif(v_item->>'externalSiteId',''),
      (v_item->>'startDate')::date,nullif(v_item->>'endDate','')::date,
      coalesce((v_item->>'cost')::numeric,0),coalesce(v_item->>'description',''),
      coalesce(v_item->>'status','programada'),v_item->>'sourceHash',
      coalesce(v_item->'payload','{}'::jsonb),v_now,null
    )
    on conflict (company_id,id) do update set
      equipment_id=excluded.equipment_id,project_id=excluded.project_id,external_site_id=excluded.external_site_id,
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

  update public.equipment_rental_client_sites row set archived_at=v_now
  where row.company_id=p_company_id and row.archived_at is null
    and not exists(select 1 from jsonb_array_elements(coalesce(p_snapshot->'externalSites','[]'::jsonb)) item where item->>'id'=row.id);
  v_result := jsonb_build_object(
    'schemaVersion',v_schema_version,
    'equipment',jsonb_array_length(coalesce(p_snapshot->'equipment','[]'::jsonb)),
    'owners',jsonb_array_length(coalesce(p_snapshot->'owners','[]'::jsonb)),
    'allocations',jsonb_array_length(coalesce(p_snapshot->'allocations','[]'::jsonb)),
    'maintenanceEvents',jsonb_array_length(coalesce(p_snapshot->'maintenanceEvents','[]'::jsonb)),
    'externalSites',jsonb_array_length(coalesce(p_snapshot->'externalSites','[]'::jsonb))
  );

  insert into public.equipment_registry_shadow_runs(
    company_id,schema_version,actor_id,result
  ) values (p_company_id,v_schema_version,p_actor_id,v_result);
  insert into public.audit_events(
    company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,
    correlation_id,before_snapshot,after_snapshot,source
  ) values (
    p_company_id,'equipment_registry_shadow',p_company_id,'equipment_registry_shadow_synced',
    p_actor_id,'Sistema',gen_random_uuid(),'{}'::jsonb,v_result,'migration/025'
  );
  return v_result;
end;
$$;

revoke all on function public.equipment_registry_sync_legacy(text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.equipment_registry_sync_legacy(text,text,jsonb)
  to service_role;

notify pgrst,'reload schema';
