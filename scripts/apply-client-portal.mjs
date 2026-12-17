// scripts/apply-client-portal.mjs
//
// Aplica as funções administrativas do Portal do Cliente
// (migrations/20261114125534_client_portal_atomic_publication.up.sql).
// Sem elas, criar acesso, publicar, suspender e trocar senha respondem
// PGRST202 (achado de 17/12/2026: a migration nunca tinha sido aplicada em
// produção nem registrada no prebuild).
//
// Grava no banco. Só roda com VERCEL_ENV=production e pedido explícito do
// responsável (AGENTS.md §4). Idempotente: create or replace + grants.
//
// Manual: npm run client-portal:migrate (requer POSTGRES_URL_NON_POOLING)
import fs from "node:fs";
import postgres from "postgres";
import {clientPortalFunctionIssues,CLIENT_PORTAL_FUNCTIONS} from "../server/client-portal-migration-check.js";

if (process.env.VERCEL_ENV !== "production") {
  process.stdout.write("client-portal: ambiente não produtivo; migration automática ignorada.\n");
  process.exit(0);
}
if (!process.env.POSTGRES_URL_NON_POOLING) {
  throw new Error("client-portal: variável ausente: POSTGRES_URL_NON_POOLING.");
}

const sql = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl:"require", max:1, connect_timeout:20, idle_timeout:5 });
try {
  await sql.begin(async tx => {
    await tx.unsafe(fs.readFileSync(new URL("../migrations/20261114125534_client_portal_atomic_publication.up.sql", import.meta.url), "utf8"));
  });
  const rows = await sql`
    select p.proname as name, p.prosecdef as definer,
           has_function_privilege('service_role', p.oid, 'execute') as service,
           has_function_privilege('anon', p.oid, 'execute') as anon,
           has_function_privilege('authenticated', p.oid, 'execute') as authenticated
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.proname = any(${CLIENT_PORTAL_FUNCTIONS})`;
  const issues = clientPortalFunctionIssues(rows);
  if (issues.length) throw new Error(`client-portal: ${issues.join("; ")}.`);
  // A API (PostgREST) só enxerga função nova depois de recarregar o catálogo.
  await sql`notify pgrst, 'reload schema'`;
  process.stdout.write("client-portal: funções aplicadas, restritas a service_role; catálogo da API recarregado.\n");
} finally {
  await sql.end({ timeout:2 });
}
