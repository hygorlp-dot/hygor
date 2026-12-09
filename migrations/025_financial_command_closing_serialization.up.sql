-- Serializa os comandos nativos com a leitura e gravação do fechamento.
-- A chave deve ser a mesma de api/data.js e financial_sync_legacy_facts.

begin;

do $$
begin
  if to_regprocedure('public.financial_execute_command_period_checked(text,text,jsonb)') is null then
    alter function public.financial_execute_command(text,text,jsonb)
      rename to financial_execute_command_period_checked;
  end if;
end;
$$;

-- As duas funções auxiliares só executam dentro da RPC, com o papel do dono.
-- A migration 019 concede service_role apenas às funções SECURITY DEFINER.
alter function public.financial_execute_command_period_checked(text,text,jsonb) security invoker;
alter function public.financial_execute_command_unchecked(text,text,jsonb) security invoker;
revoke all on function public.financial_execute_command_period_checked(text,text,jsonb) from public, anon, authenticated, service_role;
revoke all on function public.financial_execute_command_unchecked(text,text,jsonb) from public, anon, authenticated, service_role;

create or replace function public.financial_execute_command(
  p_company_id text,
  p_actor_id text,
  p_command jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_key text := p_command->>'idempotencyKey';
  v_type text := p_command->>'type';
  v_receipt public.idempotency_records%rowtype;
begin
  if coalesce(v_key,'') = '' then
    raise exception 'idempotencyKey é obrigatório';
  end if;

  -- Ordem: trava da empresa, depois chave do comando e linhas da operação.
  -- O chamador de fechamento já detém a trava da empresa na mesma transação.
  perform pg_advisory_xact_lock(hashtextextended(p_company_id || ':financial-shadow-sync',0));

  select receipt.* into v_receipt
    from public.idempotency_records receipt
   where receipt.company_id = p_company_id and receipt.command_key = v_key;

  if found then
    -- Recibo e auditoria nasceram juntos no mesmo commit. A resposta não
    -- pode ser reaproveitada por outro ator ou para conteúdo diferente.
    if not exists (
      select 1 from public.audit_events audit
       where audit.company_id = p_company_id
         and audit.created_at = v_receipt.created_at
         and audit.aggregate_type = 'financial_command'
         and audit.actor_id = p_actor_id
         and audit.action = v_type
         and audit.payload = p_command
    ) then
      raise exception 'A chave já foi usada. Confira o comando original e seu histórico.';
    end if;
    return v_receipt.response || jsonb_build_object('idempotent',true);
  end if;

  return public.financial_execute_command_period_checked(p_company_id,p_actor_id,p_command);
end;
$$;

revoke all on function public.financial_execute_command(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.financial_execute_command(text,text,jsonb) to service_role;
notify pgrst, 'reload schema';

commit;
