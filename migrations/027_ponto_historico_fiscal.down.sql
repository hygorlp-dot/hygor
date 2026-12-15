-- Reversão da 027 (PONTO-004). Só roda com o histórico fiscal VAZIO: registro
-- administrativo já gravado consumiu NSR do estabelecimento, e apagá-lo abriria
-- lacuna na sequência fiscal. Nesse caso a reversão é recusada, de propósito.
-- Não toca em nada da 016/017/018: batidas, NSRs, hashes e contadores ficam como estão.
do $$
begin
  if to_regclass('public.ponto_fiscal_administrativos') is not null
     and exists(select 1 from public.ponto_fiscal_administrativos) then
    raise exception 'REVERSAO_RECUSADA: ha registros administrativos fiscais com NSR. A 027 nao pode ser revertida.';
  end if;
  if to_regclass('public.ponto_fiscal_ativacoes') is not null
     and exists(select 1 from public.ponto_fiscal_ativacoes) then
    raise exception 'REVERSAO_RECUSADA: ha empresa com historico fiscal ativado.';
  end if;
  if to_regclass('public.ponto_operacao_ajustes') is not null
     and (exists(select 1 from public.ponto_operacao_ajustes) or exists(select 1 from public.ponto_operacao_provas)) then
    raise exception 'REVERSAO_RECUSADA: ha provas ou ajustes de relogio registrados.';
  end if;
end $$;

-- Gatilhos em tabelas da 017 (as tabelas ficam).
drop trigger if exists ponto_fiscal_estabelecimento on public.ponto_estabelecimentos;
drop trigger if exists ponto_fiscal_inicio_batida on public.ponto_eventos;
drop trigger if exists ponto_fiscal_vinculo on public.ponto_estabelecimento_obras;

-- Funções (as que dependem de outras primeiro).
drop function if exists public.ponto_save_legacy_operation_with_audit(text,text,timestamptz,jsonb,text,text,uuid,text,jsonb,jsonb,text,text,text,jsonb,jsonb);
drop function if exists public.ponto_company_save_with_audit(text,text,timestamptz,jsonb,text,text,uuid,text,jsonb,jsonb,jsonb,jsonb);
drop function if exists public.ponto_arp_registrar_operacional(text,uuid,jsonb,jsonb);
drop function if exists public.ponto_operacao_ajustar_relogio(text,uuid,text,integer,bigint,jsonb,jsonb,jsonb);
drop function if exists public.ponto_operacao_registrar_prova(text,text,uuid,jsonb,text,jsonb);
drop function if exists public.ponto_fiscal_vincular_obra(text,text,uuid,jsonb);
drop function if exists public.ponto_fiscal_ativar(text,jsonb,jsonb);
drop function if exists public.ponto_fiscal_disponibilidade(text,uuid,boolean,jsonb,text);
drop function if exists public.ponto_fiscal_vinculo_trigger();
drop function if exists public.ponto_fiscal_observar(text,uuid,integer,jsonb,text,jsonb);
drop function if exists public.ponto_fiscal_salvar_estabelecimento(text,uuid,jsonb,jsonb);
drop function if exists public.ponto_fiscal_batida_trigger();
drop function if exists public.ponto_fiscal_estabelecimento_trigger();
drop function if exists public.ponto_fiscal_sincronizar_cadastro(text,jsonb,jsonb);
drop function if exists public.ponto_fiscal_projetar_empregados(jsonb);
drop function if exists public.ponto_fiscal_iniciar(text,uuid,text);
drop function if exists public.ponto_fiscal_admin_registrar(text,uuid,integer,jsonb,text,text,text);

-- Tabelas (vazias, conferido acima). As de transição e cadastro não carregam NSR.
drop table if exists public.ponto_operacao_provas;
drop table if exists public.ponto_operacao_ajustes;
drop table if exists public.ponto_operacao_relogios;
drop table if exists public.ponto_fiscal_cadastros_estabelecimento;
drop table if exists public.ponto_fiscal_cadastros;
drop table if exists public.ponto_fiscal_administrativos;
drop table if exists public.ponto_fiscal_transicoes;
drop table if exists public.ponto_fiscal_ativacoes;
drop table if exists public.ponto_fiscal_instalacao;
notify pgrst,'reload schema';
