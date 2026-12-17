-- Reverte as funções administrativas do Portal do Cliente. As tabelas são da
-- 005 e permanecem. Depois deste rollback, criar acesso, publicar, suspender
-- e trocar senha voltam a falhar no servidor até a reaplicação.
drop function if exists public.client_portal_change_password(text,uuid,text,text);
drop function if exists public.client_portal_manage(text,text,text,text,jsonb);
