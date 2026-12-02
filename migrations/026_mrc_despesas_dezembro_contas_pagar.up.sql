-- A linha de origem é decodificada e validada pelo aplicador dentro da mesma transação.
-- A etapa temporária recebe somente os três vínculos aprovados.
do $$
declare
  matched integer;
begin
  perform t.id
    from financial_titles t join target_mrc_expense_payables f
      on t.origin_type=f.origin_type and t.origin_id=f.origin_id
   where t.company_id='mrc'
   order by t.id for update of t;
  perform s.id
    from settlements s join financial_titles t on t.id=s.title_id
    join target_mrc_expense_payables f on t.origin_type=f.origin_type and t.origin_id=f.origin_id
   where t.company_id='mrc'
   order by s.id for update of s;

  select count(*) into matched
    from financial_titles t join target_mrc_expense_payables f
      on t.origin_type=f.origin_type and t.origin_id=f.origin_id
   where t.company_id='mrc' and t.direction='payable'
     and coalesce(t.obra_id,'')=f.obra_id and t.original_amount=f.amount
     and t.metadata->>'legacyId'=f.origin_id
     and (t.status='settled' or (t.status='open' and t.due_date is not distinct from f.due_date))
     and exists (
       select 1 from settlements s where s.title_id=t.id and s.company_id='mrc'
         and s.bank_transaction_id is null and s.amount=f.amount
         and s.metadata->>'legacyType'=f.origin_type and s.metadata->>'legacyId'=f.origin_id
         and ((s.status='active' and t.status='settled' and s.settlement_date=date '2026-12-20')
           or (s.status='reversed' and t.status='open'))
         and not exists (select 1 from reconciliation_links l where l.settlement_id=s.id)
     )
     and (select count(*) from settlements s where s.title_id=t.id)=1;
  if matched <> 3 then
    raise exception 'Títulos da MRC divergentes ou com baixa real. Operação cancelada.';
  end if;

  update settlements s set status='reversed'
    from financial_titles t join target_mrc_expense_payables f
      on t.origin_type=f.origin_type and t.origin_id=f.origin_id
   where t.company_id='mrc' and s.title_id=t.id and s.status='active';

  update financial_titles t set status='open',due_date=f.due_date,version=t.version+1
    from target_mrc_expense_payables f
   where t.company_id='mrc' and t.origin_type=f.origin_type and t.origin_id=f.origin_id
     and (t.status <> 'open' or t.due_date is distinct from f.due_date);
end $$;
