-- Preserva assinaturas, retorno e grants das RPCs já usadas pelo ERP.
alter function public.auth_rate_limit_status(text,text) set search_path to pg_catalog, public, pg_temp;
alter function public.auth_rate_limit_failure(text,text,integer,integer) set search_path to pg_catalog, public, pg_temp;
alter function public.auth_rate_limit_success(text,text) set search_path to pg_catalog, public, pg_temp;
