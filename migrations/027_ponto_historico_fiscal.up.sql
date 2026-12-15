-- 027 (PONTO-004): histórico fiscal administrativo do ponto (registros tipo 2, 4, 5 e 6),
-- transição por estabelecimento, relógio operacional auditável e ingresso operacional da ARP.
-- Origem: linha REP-P (commit 927c2fab e seguintes), trazida para a main em 15/12/2026.
-- INSTALAR NÃO ATIVA: nada é gravado enquanto a empresa não constar em ponto_fiscal_ativacoes
-- (função ponto_fiscal_ativar, ação restrita ao administrador). Os registros administrativos
-- usam o MESMO contador de NSR das marcações; ativar é decisão fiscal, não técnica.
-- Forward-only: não altera NSRs, hashes, payloads ou horários já aceitos.
-- História administrativa separada, mesmo contador/trava da ARP 017.
create table if not exists public.ponto_fiscal_instalacao (
  id boolean primary key default true check(id), instalado_em timestamptz not null default clock_timestamp()
);
insert into public.ponto_fiscal_instalacao(id) values(true) on conflict do nothing;
-- Instalar nao ativa a escrita fiscal: permite publicar codigo compativel primeiro.
create table if not exists public.ponto_fiscal_ativacoes (
 company_id text primary key, ativado_em timestamptz not null default clock_timestamp(), responsavel_id text not null
);
create table if not exists public.ponto_fiscal_transicoes (
  company_id text not null, estabelecimento_id uuid not null, iniciado_em timestamptz not null,
  ultimo_nsr_anterior bigint not null, hash_anterior text not null,
  batidas_anteriores bigint not null, legados_anteriores bigint not null,
  lacuna_anterior boolean not null, responsavel_id text not null, estado_estabelecimento jsonb not null,
  primary key(company_id,estabelecimento_id),
  foreign key(company_id,estabelecimento_id) references public.ponto_estabelecimentos(company_id,id)
);
create table if not exists public.ponto_fiscal_administrativos (
  company_id text not null, estabelecimento_id uuid not null, event_id uuid not null,
  nsr bigint not null check(nsr between 1 and 999999999), tipo integer not null check(tipo in(2,4,5,6)),
  gravado_em timestamptz not null, gravado_em_texto text not null,
  origem text not null, chave text not null, responsavel_id text not null,
  dados jsonb not null check(jsonb_typeof(dados)='object'), conteudo_texto text not null,
  fiscal_previous_hash text not null check(fiscal_previous_hash ~ '^[a-f0-9]{64}$'),
  fiscal_hash text not null check(fiscal_hash ~ '^[a-f0-9]{64}$'),
  primary key(company_id,event_id), unique(company_id,estabelecimento_id,nsr),
  unique(company_id,estabelecimento_id,chave),
  foreign key(company_id,estabelecimento_id) references public.ponto_estabelecimentos(company_id,id)
);
create table if not exists public.ponto_fiscal_cadastros (
  company_id text primary key, empregados jsonb not null check(jsonb_typeof(empregados)='array'),
  atualizado_em timestamptz not null default clock_timestamp()
);
create table if not exists public.ponto_fiscal_cadastros_estabelecimento (
 company_id text not null, estabelecimento_id uuid not null, empregados jsonb not null,
 primary key(company_id,estabelecimento_id),
 foreign key(company_id,estabelecimento_id) references public.ponto_estabelecimentos(company_id,id)
);


-- GUC é contexto interno, não autorização: grants abaixo impedem acesso direto.
create or replace function public.ponto_fiscal_admin_registrar(
 p_company text,p_estab uuid,p_tipo integer,p_dados jsonb,p_origem text,p_chave text,p_ator text
) returns public.ponto_fiscal_administrativos
language plpgsql security definer set search_path=public,pg_temp as $$
declare c record; r public.ponto_fiscal_administrativos; n bigint;
 stamp text;
 ident uuid:=gen_random_uuid(); payload jsonb; h text;
begin
 if p_tipo not in(2,4,5,6) or jsonb_typeof(p_dados) is distinct from 'object'
   or coalesce(p_ator,'')='' or coalesce(p_chave,'')='' or length(p_chave)>250 then
   raise exception 'EVENTO_ADMINISTRATIVO_INVALIDO'; end if;
 perform set_config('ponto.arp_ingresso','sim',true);
 insert into public.ponto_arp_contadores(company_id,estabelecimento_id) values(p_company,p_estab)
   on conflict do nothing;
 select * into c from public.ponto_arp_contadores where company_id=p_company and estabelecimento_id=p_estab for update;
 select * into r from public.ponto_fiscal_administrativos
   where company_id=p_company and estabelecimento_id=p_estab and chave=p_chave;
 if found then
   if r.tipo<>p_tipo or r.origem<>p_origem or r.responsavel_id<>p_ator or r.dados<>p_dados then
     raise exception 'CHAVE_ADMINISTRATIVA_CONFLITANTE'; end if;
   return r;
 end if;
 n:=c.ultimo_nsr+1;
 stamp:=to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 payload:=jsonb_build_object('tipo',p_tipo,'dados',p_dados,'origem',p_origem,'responsavelId',p_ator,'chave',p_chave);
 h:=encode(sha256(convert_to(concat_ws('|','fiscal-admin-v1',p_company,p_estab::text,n::text,ident::text,stamp,payload::text,c.ultimo_hash_fiscal),'UTF8')),'hex');
 insert into public.ponto_fiscal_administrativos values
   (p_company,p_estab,ident,n,p_tipo,stamp::timestamptz,stamp,p_origem,p_chave,p_ator,p_dados,payload::text,c.ultimo_hash_fiscal,h)
   returning * into r;
 update public.ponto_arp_contadores set ultimo_nsr=n,ultimo_hash_fiscal=h,atualizado_em=clock_timestamp()
   where company_id=p_company and estabelecimento_id=p_estab;
 return r;
end $$;

create or replace function public.ponto_fiscal_iniciar(p_company text,p_estab uuid,p_ator text)
returns public.ponto_fiscal_transicoes language plpgsql security definer set search_path=public,pg_temp as $$
declare c record; e public.ponto_estabelecimentos; t public.ponto_fiscal_transicoes; inicio timestamptz:=clock_timestamp();
begin
 select * into e from public.ponto_estabelecimentos where company_id=p_company and id=p_estab;
 if not found then raise exception 'ESTABELECIMENTO_INEXISTENTE'; end if;
 perform set_config('ponto.arp_ingresso','sim',true);
 insert into public.ponto_arp_contadores(company_id,estabelecimento_id) values(p_company,p_estab) on conflict do nothing;
 select * into c from public.ponto_arp_contadores where company_id=p_company and estabelecimento_id=p_estab for update;
 select * into t from public.ponto_fiscal_transicoes where company_id=p_company and estabelecimento_id=p_estab;
 if found then return t; end if;
 insert into public.ponto_fiscal_transicoes
 select p_company,p_estab,inicio,c.ultimo_nsr,c.ultimo_hash_fiscal,
   (select count(*) from public.ponto_arp_registros where company_id=p_company and estabelecimento_id=p_estab),
   (select count(*) from public.ponto_marcacoes m join public.ponto_estabelecimento_obras o
     on o.company_id=m.company_id and o.obra_id=m.obra_id where m.company_id=p_company and o.estabelecimento_id=p_estab),
   c.ultimo_nsr>0 or e.criado_em<(select ativado_em from public.ponto_fiscal_ativacoes where company_id=p_company),p_ator,to_jsonb(e)
 returning * into t;
 return t;
end $$;

-- Projeção mínima: não armazena telefone, salário, conta ou biometria.
create or replace function public.ponto_fiscal_projetar_empregados(p_lista jsonb) returns jsonb
language sql immutable set search_path=public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',x->>'id','cpf',regexp_replace(coalesce(x->>'cpf',''),'[^0-9]','','g'),
  'nome',coalesce(x->>'name',x->>'nome'),'obra',coalesce(x->>'obraId',x->>'obra',''),'ativo',coalesce((x->>'active')::boolean,true)) order by x->>'id'),'[]'::jsonb)
 from jsonb_array_elements(p_lista) x
$$;

create or replace function public.ponto_fiscal_sincronizar_cadastro(p_company text,p_ator jsonb,p_empregados jsonb)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare anterior jsonb; proximo jsonb; escopo jsonb; a jsonb; b jsonb; e record; oper text; ator text:=p_ator->>'id';
begin
 if not exists(select 1 from public.ponto_fiscal_ativacoes where company_id=p_company) then return; end if;
 if p_empregados is null then return; end if;
 if jsonb_typeof(p_empregados)<>'array' or coalesce(ator,'')='' then raise exception 'CADASTRO_FISCAL_INVALIDO'; end if;
 proximo:=public.ponto_fiscal_projetar_empregados(p_empregados);
 if exists(select 1 from jsonb_array_elements(proximo) x where coalesce(x->>'id','')='')
   or (select count(*) from jsonb_array_elements(proximo))<>(select count(distinct x->>'id') from jsonb_array_elements(proximo) x)
   then raise exception 'IDENTIFICADOR_EMPREGADO_INVALIDO'; end if;
 -- Uma trava por empresa antes de qualquer contador; estabelecimentos em ordem fixa.
 perform pg_advisory_xact_lock(hashtextextended('ponto-cadastro:'||p_company,0));
 select empregados into anterior from public.ponto_fiscal_cadastros where company_id=p_company for update;
 for e in select * from public.ponto_estabelecimentos where company_id=p_company order by id loop
   perform public.ponto_fiscal_iniciar(p_company,e.id,ator);
   select empregados into anterior from public.ponto_fiscal_cadastros_estabelecimento where company_id=p_company and estabelecimento_id=e.id;
   select coalesce(jsonb_agg(x order by x->>'id'),'[]'::jsonb) into escopo from jsonb_array_elements(proximo) x
    where (x->>'ativo')::boolean and exists(select 1 from public.ponto_estabelecimento_obras o where o.company_id=p_company and o.estabelecimento_id=e.id and o.obra_id=x->>'obra');
   for a,b in select old.x,new.x from jsonb_array_elements(coalesce(anterior,'[]'::jsonb)) old(x)
      full join jsonb_array_elements(escopo) new(x) on old.x->>'id'=new.x->>'id' order by coalesce(old.x->>'id',new.x->>'id') loop
     if a is not distinct from b then continue; end if;
     oper:=case when b is null then 'E' when a is null then 'I' else 'A' end;
     perform public.ponto_fiscal_admin_registrar(p_company,e.id,5,
       jsonb_build_object('operacao',oper,'employeeId',coalesce(b->>'id',a->>'id'),
        'cpf',case when oper='E' then a->>'cpf' else b->>'cpf' end,
        'nome',case when oper='E' then a->>'nome' else b->>'nome' end,
        'responsavelCpf',p_ator->>'cpf','antes',a,'depois',b,'observacaoInicial',anterior is null),
       'cadastro_erp',gen_random_uuid()::text,ator);
   end loop;
   insert into public.ponto_fiscal_cadastros_estabelecimento values(p_company,e.id,escopo) on conflict(company_id,estabelecimento_id) do update set empregados=excluded.empregados;
 end loop;
 insert into public.ponto_fiscal_cadastros values(p_company,proximo,clock_timestamp()) on conflict(company_id)
  do update set empregados=excluded.empregados,atualizado_em=excluded.atualizado_em;
end $$;

-- O trigger captura inclusive escritas fora da tela. CPF ausente continua explícito.
create or replace function public.ponto_fiscal_estabelecimento_trigger() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare ator text; contexto jsonb; dados jsonb;
begin
 if not exists(select 1 from public.ponto_fiscal_ativacoes where company_id=new.company_id) then return new; end if;
 if tg_op='UPDATE' and (to_jsonb(new)-array['atualizado_em','atualizado_por'])=(to_jsonb(old)-array['atualizado_em','atualizado_por']) then return new; end if;
 contexto:=nullif(current_setting('ponto.fiscal_ator',true),'')::jsonb;
 ator:=coalesce(contexto->>'id',new.atualizado_por,new.criado_por);
 perform public.ponto_fiscal_iniciar(new.company_id,new.id,ator);
 dados:=jsonb_build_object('empregador',jsonb_build_object('tipo',new.tipo_inscricao,'numero',new.numero_inscricao,'nome',new.nome,'cno',new.cno,'caepf',new.caepf),
   'local',coalesce(contexto->>'local',''),'responsavelCpf',contexto->>'cpf','operacao',tg_op,
   'antes',case when tg_op='UPDATE' then to_jsonb(old) else null end,'depois',to_jsonb(new));
 perform public.ponto_fiscal_admin_registrar(new.company_id,new.id,2,dados,'estabelecimento',gen_random_uuid()::text,ator);
 return new;
end $$;
drop trigger if exists ponto_fiscal_estabelecimento on public.ponto_estabelecimentos;
create trigger ponto_fiscal_estabelecimento after insert or update on public.ponto_estabelecimentos
 for each row execute function public.ponto_fiscal_estabelecimento_trigger();

create or replace function public.ponto_fiscal_batida_trigger() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if exists(select 1 from public.ponto_fiscal_ativacoes where company_id=new.company_id) and new.tipo_registro='ponto' then perform public.ponto_fiscal_iniciar(new.company_id,new.estabelecimento_id,'coletor:'||new.dispositivo_id::text); end if;
 return new;
end $$;
drop trigger if exists ponto_fiscal_inicio_batida on public.ponto_eventos;
create trigger ponto_fiscal_inicio_batida before insert on public.ponto_eventos
 for each row execute function public.ponto_fiscal_batida_trigger();

-- RPC para salvar o estabelecimento com contexto do usuário autenticado na mesma transação.
create or replace function public.ponto_fiscal_salvar_estabelecimento(p_company text,p_id uuid,p_dados jsonb,p_ator jsonb)
returns setof public.ponto_estabelecimentos language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if coalesce(p_ator->>'id','')='' then raise exception 'RESPONSAVEL_AUSENTE'; end if;
 perform set_config('ponto.fiscal_ator',p_ator::text,true);
 return query insert into public.ponto_estabelecimentos(company_id,id,nome,tipo_inscricao,numero_inscricao,cno,caepf,cei,timezone,ativo,criado_por)
 values(p_company,p_id,p_dados->>'nome',p_dados->>'tipo_inscricao',p_dados->>'numero_inscricao',p_dados->>'cno',p_dados->>'caepf',p_dados->>'cei',p_dados->>'timezone',(p_dados->>'ativo')::boolean,p_ator->>'id')
 on conflict(company_id,id) do update set nome=excluded.nome,tipo_inscricao=excluded.tipo_inscricao,numero_inscricao=excluded.numero_inscricao,
 cno=excluded.cno,caepf=excluded.caepf,cei=excluded.cei,timezone=excluded.timezone,ativo=excluded.ativo,
 atualizado_por=p_ator->>'id',atualizado_em=clock_timestamp() returning *;
end $$;

-- Ajuste real informado / estado observado: não confundir medição NTP com ajuste.
create or replace function public.ponto_fiscal_observar(p_company text,p_estab uuid,p_tipo integer,p_dados jsonb,p_chave text,p_ator jsonb)
returns public.ponto_fiscal_administrativos language plpgsql security definer set search_path=public,pg_temp as $$
declare d jsonb:=p_dados; r public.ponto_fiscal_administrativos;
begin
 if not exists(select 1 from public.ponto_fiscal_ativacoes where company_id=p_company) then raise exception 'HISTORICO_FISCAL_NAO_ATIVADO'; end if;
 perform public.ponto_fiscal_iniciar(p_company,p_estab,p_ator->>'id');
 if p_tipo=4 then
   if nullif(p_ator->>'cpf','') is null or nullif(d->>'antes','') is null or nullif(d->>'depois','') is null then raise exception 'AJUSTE_SEM_EVIDENCIA'; end if;
   perform (d->>'antes')::timestamptz; perform (d->>'depois')::timestamptz;
   d:=d||jsonb_build_object('responsavelCpf',p_ator->>'cpf');
 elsif p_tipo=6 then
   if coalesce(d->>'evento','') not in('02','07','08') then raise exception 'EVENTO_SENSIVEL_INVALIDO'; end if;
 else raise exception 'TIPO_OBSERVACAO_INVALIDO'; end if;
 select * into r from public.ponto_fiscal_admin_registrar(p_company,p_estab,p_tipo,d,'observacao_autenticada',p_chave,p_ator->>'id');
 return r;
end $$;

-- Só imutabilidade e ingresso interno; leitura exclusiva do backend.
do $$ declare t text; begin
 foreach t in array array['ponto_fiscal_instalacao','ponto_fiscal_ativacoes','ponto_fiscal_transicoes','ponto_fiscal_administrativos'] loop
  execute format('create or replace trigger %I before update or delete on public.%I for each row execute function public.ponto_arp_imutavel()',t||'_imutavel',t);
  execute format('create or replace trigger %I before truncate on public.%I for each statement execute function public.ponto_arp_imutavel()',t||'_no_truncate',t);
 end loop;
 foreach t in array array['ponto_fiscal_instalacao','ponto_fiscal_ativacoes','ponto_fiscal_transicoes','ponto_fiscal_administrativos','ponto_fiscal_cadastros','ponto_fiscal_cadastros_estabelecimento'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to service_role',t);
 end loop;
end $$;
revoke all on function public.ponto_fiscal_admin_registrar(text,uuid,integer,jsonb,text,text,text),
 public.ponto_fiscal_iniciar(text,uuid,text),public.ponto_fiscal_projetar_empregados(jsonb),
 public.ponto_fiscal_sincronizar_cadastro(text,jsonb,jsonb),public.ponto_fiscal_salvar_estabelecimento(text,uuid,jsonb,jsonb),
 public.ponto_fiscal_observar(text,uuid,integer,jsonb,text,jsonb),public.ponto_fiscal_estabelecimento_trigger(),public.ponto_fiscal_batida_trigger()
 from public,anon,authenticated;
grant execute on function public.ponto_fiscal_sincronizar_cadastro(text,jsonb,jsonb),
 public.ponto_fiscal_salvar_estabelecimento(text,uuid,jsonb,jsonb),public.ponto_fiscal_observar(text,uuid,integer,jsonb,text,jsonb) to service_role;
notify pgrst,'reload schema';

create or replace function public.ponto_company_save_with_audit(
 p_company_id text,p_key text,p_expected_updated_at timestamptz,p_value jsonb,
 p_actor_id text,p_actor_name text,p_correlation_id uuid,p_action text,p_before jsonb,p_after jsonb,
 p_fiscal_ator jsonb,p_fiscal_empregados jsonb
) returns table(updated_at timestamptz,applied boolean)
language plpgsql security definer set search_path=public,pg_temp as $$
declare r record;
begin
 select * into r from public.company_save_with_audit(p_company_id,p_key,p_expected_updated_at,p_value,
  p_actor_id,p_actor_name,p_correlation_id,p_action,p_before,p_after);
 if r.applied then
  if p_fiscal_ator->>'id' is distinct from p_actor_id then raise exception 'ATOR_FISCAL_DIVERGENTE'; end if;
  perform public.ponto_fiscal_sincronizar_cadastro(p_company_id,p_fiscal_ator,p_fiscal_empregados);
 end if;
 return query select r.updated_at,r.applied;
end $$;
revoke all on function public.ponto_company_save_with_audit(text,text,timestamptz,jsonb,text,text,uuid,text,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ponto_company_save_with_audit(text,text,timestamptz,jsonb,text,text,uuid,text,jsonb,jsonb,jsonb,jsonb) to service_role;

create or replace function public.ponto_fiscal_vinculo_trigger() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare c text; cadastro jsonb; ator text; contexto jsonb;
begin
 c:=case when tg_op='DELETE' then old.company_id else new.company_id end;
 contexto:=nullif(current_setting('ponto.fiscal_ator',true),'')::jsonb;
 ator:=coalesce(contexto->>'id',case when tg_op='DELETE' then 'sql:'||session_user else new.vinculado_por end);
 select empregados into cadastro from public.ponto_fiscal_cadastros where company_id=c;
 if cadastro is not null then perform public.ponto_fiscal_sincronizar_cadastro(c,jsonb_build_object('id',ator,'cpf',contexto->>'cpf'),cadastro); end if;
 if tg_op='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists ponto_fiscal_vinculo on public.ponto_estabelecimento_obras;
create trigger ponto_fiscal_vinculo after insert or update or delete on public.ponto_estabelecimento_obras
 for each row execute function public.ponto_fiscal_vinculo_trigger();
revoke all on function public.ponto_fiscal_vinculo_trigger() from public,anon,authenticated;

-- Estado observado por monitor/coletor; repetir o mesmo estado não inventa eventos.
create or replace function public.ponto_fiscal_disponibilidade(p_company text,p_estab uuid,p_disponivel boolean,p_ator jsonb,p_chave text)
returns public.ponto_fiscal_administrativos language plpgsql security definer set search_path=public,pg_temp as $$
declare anterior public.ponto_fiscal_administrativos; r public.ponto_fiscal_administrativos; codigo text;
begin
 if not exists(select 1 from public.ponto_fiscal_ativacoes where company_id=p_company) then return null; end if;
 if p_disponivel is null then raise exception 'ESTADO_SERVICO_AUSENTE'; end if;
 perform public.ponto_fiscal_iniciar(p_company,p_estab,p_ator->>'id');
 -- iniciar mantém a trava do contador até o commit, serializando com batidas.
 codigo:=case when p_disponivel then '07' else '08' end;
 select * into anterior from public.ponto_fiscal_administrativos where company_id=p_company and estabelecimento_id=p_estab
  and tipo=6 and dados->>'evento' in('07','08') order by nsr desc limit 1;
 if found and anterior.dados->>'evento'=codigo then return anterior; end if;
 select * into r from public.ponto_fiscal_observar(p_company,p_estab,6,jsonb_build_object('evento',codigo),p_chave,p_ator);
 return r;
end $$;
revoke all on function public.ponto_fiscal_disponibilidade(text,uuid,boolean,jsonb,text) from public,anon,authenticated;
grant execute on function public.ponto_fiscal_disponibilidade(text,uuid,boolean,jsonb,text) to service_role;

create index if not exists ponto_fiscal_admin_servico_idx on public.ponto_fiscal_administrativos(company_id,estabelecimento_id,nsr desc) where tipo=6;

create or replace function public.ponto_fiscal_ativar(p_company text,p_ator jsonb,p_empregados jsonb)
returns public.ponto_fiscal_ativacoes language plpgsql security definer set search_path=public,pg_temp as $$
declare e record; r public.ponto_fiscal_ativacoes;
begin
 if coalesce(p_ator->>'id','')='' or jsonb_typeof(p_empregados) is distinct from 'array' then raise exception 'ATIVACAO_FISCAL_INVALIDA'; end if;
 perform pg_advisory_xact_lock(hashtextextended('ponto-cadastro:'||p_company,0));
 select * into r from public.ponto_fiscal_ativacoes where company_id=p_company;
 if found then return r; end if;
 insert into public.ponto_fiscal_ativacoes(company_id,responsavel_id) values(p_company,p_ator->>'id') returning * into r;
 for e in select id from public.ponto_estabelecimentos where company_id=p_company order by id loop
  perform public.ponto_fiscal_iniciar(p_company,e.id,p_ator->>'id');
 end loop;
 perform public.ponto_fiscal_sincronizar_cadastro(p_company,p_ator,p_empregados);
 return r;
end $$;
revoke all on function public.ponto_fiscal_ativar(text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ponto_fiscal_ativar(text,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';

create or replace function public.ponto_fiscal_vincular_obra(p_company text,p_obra text,p_estab uuid,p_ator jsonb)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if coalesce(p_ator->>'id','')='' then raise exception 'RESPONSAVEL_AUSENTE'; end if;
 perform set_config('ponto.fiscal_ator',p_ator::text,true);
 if p_estab is null then delete from public.ponto_estabelecimento_obras where company_id=p_company and obra_id=p_obra;
 else insert into public.ponto_estabelecimento_obras(company_id,obra_id,estabelecimento_id,vinculado_por)
  values(p_company,p_obra,p_estab,p_ator->>'id') on conflict(company_id,obra_id) do update
  set estabelecimento_id=excluded.estabelecimento_id,vinculado_por=excluded.vinculado_por,vinculado_em=clock_timestamp();
 end if;
end $$;
revoke all on function public.ponto_fiscal_vincular_obra(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ponto_fiscal_vincular_obra(text,text,uuid,jsonb) to service_role;
notify pgrst,'reload schema';

-- Operacao prospectiva: estado logico de hora e provas assinadas de monitor.
-- Nada muda ate configurar o monitor e ativar a empresa explicitamente.
create table if not exists public.ponto_operacao_relogios (
 company_id text primary key, correcao_ms integer not null default 0 check(abs(correcao_ms)<=300000),
 revisao bigint not null default 0, atualizado_em timestamptz not null default clock_timestamp()
);
create table if not exists public.ponto_operacao_ajustes (
 company_id text not null, pedido uuid not null, prova_hash text not null, dados jsonb not null,
 revisao bigint not null, primary key(company_id,pedido)
);
create table if not exists public.ponto_operacao_provas (
 company_id text not null, monitor_id text not null, estabelecimento_id uuid not null, desafio uuid not null,
 sequencia bigint not null check(sequencia>0), observado_em timestamptz not null, gravado_em timestamptz not null default clock_timestamp(),
 prova_hash text not null, dados jsonb not null, event_id uuid,
 primary key(company_id,monitor_id,estabelecimento_id,desafio),unique(company_id,monitor_id,estabelecimento_id,sequencia)
);
create or replace function public.ponto_operacao_registrar_prova(p_company text,p_monitor text,p_estab uuid,p_prova jsonb,p_hash text,p_ator jsonb)
returns public.ponto_operacao_provas language plpgsql security definer set search_path=public,pg_temp as $$
declare anterior public.ponto_operacao_provas; r public.ponto_operacao_provas; admin public.ponto_fiscal_administrativos;
 codigo text; seq bigint:=(p_prova->>'sequencia')::bigint; ident uuid:=(p_prova->>'desafio')::uuid;
begin
 if not exists(select 1 from public.ponto_fiscal_ativacoes where company_id=p_company) then raise exception 'HISTORICO_FISCAL_NAO_ATIVADO'; end if;
 perform public.ponto_fiscal_iniciar(p_company,p_estab,p_ator->>'id');
 select * into r from public.ponto_operacao_provas where company_id=p_company and monitor_id=p_monitor and estabelecimento_id=p_estab and desafio=ident;
 if found then if r.prova_hash<>p_hash then raise exception 'PROVA_CONFLITANTE'; end if;return r;end if;
 select * into anterior from public.ponto_operacao_provas where company_id=p_company and monitor_id=p_monitor and estabelecimento_id=p_estab order by sequencia desc limit 1;
 if found and seq<=anterior.sequencia then raise exception 'PROVA_FORA_DE_ORDEM';end if;
 codigo:=case when (p_prova->>'disponivel')::boolean then '07' else '08' end;
 select * into admin from public.ponto_fiscal_administrativos where company_id=p_company and estabelecimento_id=p_estab
  and tipo=6 and dados->>'evento' in('07','08') order by nsr desc limit 1;
 if not found or admin.dados->>'evento'<>codigo then
  select * into admin from public.ponto_fiscal_admin_registrar(p_company,p_estab,6,
   jsonb_build_object('evento',codigo,'observadoEm',p_prova->>'verificadoEm','componentes',p_prova->'componentes','monitorId',p_monitor,'desafio',ident),
   'monitor_assinado',ident::text,p_ator->>'id');
 else admin:=null;end if;
 insert into public.ponto_operacao_provas(company_id,monitor_id,estabelecimento_id,desafio,sequencia,observado_em,prova_hash,dados,event_id)
 values(p_company,p_monitor,p_estab,ident,seq,(p_prova->>'verificadoEm')::timestamptz,p_hash,p_prova,admin.event_id) returning * into r;
 return r;
end $$;
create or replace function public.ponto_operacao_ajustar_relogio(p_company text,p_pedido uuid,p_hash text,p_correcao integer,p_host_ms bigint,p_dados jsonb,p_ator jsonb,p_estabs jsonb)
returns public.ponto_operacao_ajustes language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.ponto_operacao_ajustes; estado public.ponto_operacao_relogios; e record; antes text; depois text;
begin
 if p_correcao is null or p_host_ms is null or p_estabs is null or jsonb_typeof(p_estabs)<>'array' or coalesce(p_ator->>'id','')='' or abs(p_correcao)>300000 or coalesce(p_ator->>'cpf','')!~'^[0-9]{11}$' then raise exception 'AJUSTE_SEM_RESPONSAVEL_OU_FORA_DO_LIMITE';end if;
 if not exists(select 1 from public.ponto_fiscal_ativacoes where company_id=p_company) then raise exception 'HISTORICO_FISCAL_NAO_ATIVADO';end if;
 insert into public.ponto_operacao_relogios(company_id) values(p_company) on conflict do nothing;
 select * into estado from public.ponto_operacao_relogios where company_id=p_company for update;
 select * into r from public.ponto_operacao_ajustes where company_id=p_company and pedido=p_pedido;
 if found then if r.prova_hash<>p_hash then raise exception 'AJUSTE_CONFLITANTE';end if;return r;end if;
 if exists(select 1 from public.ponto_estabelecimentos where company_id=p_company and ativo
  and not (p_estabs @> jsonb_build_array(id::text))) then raise exception 'MONITOR_SEM_ESCOPO_GLOBAL_DO_RELOGIO';end if;
 -- Guardar medicao contra HLB nao significa aplicar ajuste.
 insert into public.ponto_tempo_verificacoes(id,fonte,servidor,verificado_em,offset_ms,atraso_ms,incerteza_ms,estrato,ok)
 values(p_pedido,'monitor_ntp:'||p_company,p_dados->'medicao'->>'servidor',to_timestamp(p_host_ms/1000.0),p_correcao,
  (p_dados->'medicao'->>'atrasoNtpMs')::numeric,(p_dados->'medicao'->>'incertezaMs')::numeric,(p_dados->'medicao'->>'estrato')::integer,true);
 if abs(estado.correcao_ms-p_correcao)<1000 then
  insert into public.ponto_operacao_ajustes values(p_company,p_pedido,p_hash,p_dados||'{"aplicado":false}'::jsonb,estado.revisao) returning * into r;return r;
 end if;
 antes:=to_char(to_timestamp((p_host_ms+estado.correcao_ms)/1000.0) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 depois:=to_char(to_timestamp((p_host_ms+p_correcao)/1000.0) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 for e in select id from public.ponto_estabelecimentos where company_id=p_company and ativo order by id loop
  perform public.ponto_fiscal_iniciar(p_company,e.id,p_ator->>'id');
  perform public.ponto_fiscal_admin_registrar(p_company,e.id,4,jsonb_build_object('antes',antes,'depois',depois,
   'responsavelCpf',p_ator->>'cpf','fonte','relogio_logico_repp','pedido',p_pedido,'evidencia',p_dados),
   'ajuste_logico_repp',p_pedido::text,p_ator->>'id');
 end loop;
 update public.ponto_operacao_relogios set correcao_ms=p_correcao,revisao=revisao+1,atualizado_em=clock_timestamp() where company_id=p_company returning * into estado;
 insert into public.ponto_operacao_ajustes values(p_company,p_pedido,p_hash,p_dados||'{"aplicado":true}'::jsonb,estado.revisao) returning * into r;return r;
end $$;
-- Serializa ajuste e ingresso; nunca altera o instante original do coletor.
create or replace function public.ponto_arp_registrar_operacional(p_company_id text,p_dispositivo_id uuid,p_eventos jsonb,p_hora jsonb)
returns table(event_id uuid,local_sequence bigint,status text,nsr bigint,fiscal_hash text,estabelecimento_id uuid,gravado_em text,motivo text)
language plpgsql security definer set search_path=public,pg_temp as $$
declare v bigint;
begin
 insert into public.ponto_operacao_relogios(company_id) values(p_company_id) on conflict do nothing;
 select revisao into v from public.ponto_operacao_relogios where company_id=p_company_id for update;
 if v is distinct from (p_hora->>'revisaoRelogio')::bigint then raise exception 'REVISAO_RELOGIO_DESATUALIZADA';end if;
 return query select * from public.ponto_arp_registrar(p_company_id,p_dispositivo_id,p_eventos,p_hora);
end $$;
do $$ declare t text;begin
 foreach t in array array['ponto_operacao_relogios','ponto_operacao_ajustes','ponto_operacao_provas'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to service_role',t);
  if t<>'ponto_operacao_relogios' then
   execute format('create or replace trigger %I before update or delete on public.%I for each row execute function public.ponto_arp_imutavel()',t||'_imutavel',t);
   execute format('create or replace trigger %I before truncate on public.%I for each statement execute function public.ponto_arp_imutavel()',t||'_no_truncate',t);
  end if;
 end loop;
end $$;
revoke all on function public.ponto_operacao_registrar_prova(text,text,uuid,jsonb,text,jsonb),
 public.ponto_operacao_ajustar_relogio(text,uuid,text,integer,bigint,jsonb,jsonb,jsonb),
 public.ponto_arp_registrar_operacional(text,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ponto_operacao_registrar_prova(text,text,uuid,jsonb,text,jsonb),
 public.ponto_operacao_ajustar_relogio(text,uuid,text,integer,bigint,jsonb,jsonb,jsonb),
 public.ponto_arp_registrar_operacional(text,uuid,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';

-- Salvamento idempotente (024) com o cadastro fiscal na mesma transação. Resposta
-- repetida (replay) não sincroniza de novo: o cadastro já foi registrado na 1ª vez.
create or replace function public.ponto_save_legacy_operation_with_audit(
 p_company_id text,p_key text,p_expected_updated_at timestamptz,p_value jsonb,
 p_actor_id text,p_actor_name text,p_correlation_id uuid,p_action text,p_before jsonb,p_after jsonb,
 p_operation text,p_operation_id text,p_request_hash text,
 p_fiscal_ator jsonb,p_fiscal_empregados jsonb
) returns table(updated_at timestamptz,applied boolean,replayed boolean,correlation_id uuid)
language plpgsql security definer set search_path=public,pg_temp as $$
declare r record;
begin
 select * into r from public.save_legacy_operation_with_audit(p_company_id,p_key,p_expected_updated_at,p_value,
  p_actor_id,p_actor_name,p_correlation_id,p_action,p_before,p_after,p_operation,p_operation_id,p_request_hash);
 if r.applied and not coalesce(r.replayed,false) then
  if p_fiscal_ator->>'id' is distinct from p_actor_id then raise exception 'ATOR_FISCAL_DIVERGENTE'; end if;
  perform public.ponto_fiscal_sincronizar_cadastro(p_company_id,p_fiscal_ator,p_fiscal_empregados);
 end if;
 return query select r.updated_at,r.applied,r.replayed,r.correlation_id;
end $$;
revoke all on function public.ponto_save_legacy_operation_with_audit(text,text,timestamptz,jsonb,text,text,uuid,text,jsonb,jsonb,text,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ponto_save_legacy_operation_with_audit(text,text,timestamptz,jsonb,text,text,uuid,text,jsonb,jsonb,text,text,text,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
