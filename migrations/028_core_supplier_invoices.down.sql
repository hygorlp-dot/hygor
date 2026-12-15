-- Rollback da F3 relacional (028). O blob legado (data.notasFiscais) não é
-- tocado: as tabelas são só sombra e nada no aplicativo as lê.
-- core_relational_revisions fica: é compartilhada com a 026 (pedidos) e com a
-- fatia do caixa; quem a cria primeiro é a 026, e só o down da 026 a remove.
drop function if exists public.core_supplier_invoices_apply(text, jsonb, jsonb, jsonb, boolean);
drop table if exists public.core_supplier_invoice_payments;
drop table if exists public.core_supplier_invoice_allocations;
drop table if exists public.core_supplier_invoices;

notify pgrst, 'reload schema';
