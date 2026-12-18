// @vitest-environment node
// As funções do limite de tentativas de login estão com search_path fixado em
// produção desde 03/12/2026 (migration 025 da auditoria, aqui 032). Este teste
// executa a sequência que o prebuild reaplica e confere o resultado no banco.
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { AUTH_RATE_LIMIT_MIGRATIONS } from "./auth-rate-limit-migrations.js";

vi.setConfig({ testTimeout: 30000 });
const ler = nome => fs.readFileSync(path.resolve(process.cwd(), "migrations", nome), "utf8");
let db;

beforeEach(async () => {
  db = new PGlite();
  await db.exec(`do $$ begin
    if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
  end $$;`);
}, 60000);
afterEach(async () => { await db.close(); }, 15000);

const configs = async () => (await db.query(`select p.proname, array_to_string(p.proconfig, ',') as config,
  has_function_privilege('anon', p.oid, 'execute') as anon_exec
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname like 'auth_rate_limit%' order by 1`)).rows;

it("a sequência do prebuild termina com search_path fixado nas três funções, mesmo reaplicada", async () => {
  for (let vez = 0; vez < 2; vez++) for (const nome of AUTH_RATE_LIMIT_MIGRATIONS) await db.exec(ler(nome));
  expect(await configs()).toEqual(["auth_rate_limit_failure", "auth_rate_limit_status", "auth_rate_limit_success"]
    .map(proname => ({ proname, config: "search_path=pg_catalog, public, pg_temp", anon_exec: false })));
});

it("as funções seguem funcionando com o search_path fixado", async () => {
  for (const nome of AUTH_RATE_LIMIT_MIGRATIONS) await db.exec(ler(nome));
  await db.query("select public.auth_rate_limit_failure('arcd', $1, 2, 300)", ["h".repeat(64)]);
  const { rows } = await db.query("select * from public.auth_rate_limit_status('arcd', $1)", ["h".repeat(64)]);
  expect(rows).toHaveLength(1);
});
