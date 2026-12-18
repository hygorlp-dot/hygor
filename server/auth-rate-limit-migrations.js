// Ordem obrigatória ao (re)aplicar o limite de tentativas: 20260726 e 20260727
// recriam as funções com search_path=public; a 032 (aplicada em produção como
// 025 em 03/12/2026) fixa search_path=pg_catalog, public, pg_temp de novo.
export const AUTH_RATE_LIMIT_MIGRATIONS = Object.freeze([
  "20260726_auth_rate_limit.sql",
  "20260727_auth_rate_limit_success.sql",
  "032_auth_rate_limit_search_path.up.sql",
]);
