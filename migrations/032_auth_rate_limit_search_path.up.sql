-- Registro no repositório da migration aplicada em produção em 03/12/2026 com o nome
-- 025_auth_rate_limit_search_path (correções da auditoria de 03/12, tag archive/2026-12/detached/MARCELL-Auditoria-Correcoes-20261203).
-- Reaplicada por scripts/apply-financial-shadow.mjs logo depois de 20260726/20260727,
-- que recriam as funções com search_path=public.
-- Preserva assinaturas, retorno e grants das RPCs já usadas pelo ERP.
alter function public.auth_rate_limit_status(text,text) set search_path to pg_catalog, public, pg_temp;
alter function public.auth_rate_limit_failure(text,text,integer,integer) set search_path to pg_catalog, public, pg_temp;
alter function public.auth_rate_limit_success(text,text) set search_path to pg_catalog, public, pg_temp;
