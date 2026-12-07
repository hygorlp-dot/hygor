-- Restaura a RPC da 021, preservando os recibos e eventos já gravados.
begin;

do $$
begin
  if to_regprocedure('public.financial_execute_command_period_checked(text,text,jsonb)') is not null then
    drop function if exists public.financial_execute_command(text,text,jsonb);
    alter function public.financial_execute_command_period_checked(text,text,jsonb)
      rename to financial_execute_command;
    alter function public.financial_execute_command(text,text,jsonb) security definer;
    alter function public.financial_execute_command_unchecked(text,text,jsonb) security definer;
    revoke all on function public.financial_execute_command(text,text,jsonb) from public, anon, authenticated;
    grant execute on function public.financial_execute_command(text,text,jsonb) to service_role;
    grant execute on function public.financial_execute_command_unchecked(text,text,jsonb) to service_role;
  end if;
end;
$$;

notify pgrst, 'reload schema';
commit;
