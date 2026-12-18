-- Reverte a 032 (aplicada em produção como 025_auth_rate_limit_search_path, tag archive/2026-12/detached/MARCELL-Auditoria-Correcoes-20261203).
-- Preserva assinaturas, retorno e grants das RPCs já usadas pelo ERP.
alter function public.auth_rate_limit_status(text,text) set search_path to public;
alter function public.auth_rate_limit_failure(text,text,integer,integer) set search_path to public;
alter function public.auth_rate_limit_success(text,text) set search_path to public;
