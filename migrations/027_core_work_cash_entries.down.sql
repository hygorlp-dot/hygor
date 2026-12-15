-- Rollback da F2 relacional (027). O blob legado (data.caixaObra) não é tocado.
-- core_relational_revisions pertence à 026 e fica (a 026 tem o próprio down).
-- Reverter exige também tirar a 027 do script de lote, senão o deploy seguinte
-- a reaplica.
drop function if exists public.core_work_cash_apply(text, jsonb, boolean);
drop table if exists public.core_work_cash_entries;

notify pgrst, 'reload schema';
