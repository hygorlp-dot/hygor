-- Retira o vínculo operacional somente se nenhuma baixa real tiver sido feita.
-- Os títulos de origem continuam em aberto. Baixas técnicas sem comprovante não são reativadas.
do $$
begin
  if (select count(*) from financial_titles t join target_mrc_expense_payables f
      on t.origin_type=f.origin_type and t.origin_id=f.origin_id
      where t.company_id='mrc' and t.status='open' and t.original_amount=f.amount
        and not exists (select 1 from settlements s where s.title_id=t.id and s.status='active')) <> 3 then
    raise exception 'Os títulos tiveram alterações após o vínculo. Reversão cancelada.';
  end if;
end $$;
