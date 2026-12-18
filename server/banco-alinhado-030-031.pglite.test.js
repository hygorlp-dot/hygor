// @vitest-environment node
//
// As migrations 030 e 031 registram na main o que já estava aplicado em
// produção desde a linha Codex (025_rental_external_sites e
// 024_private_legacy_audit_archive). Este teste executa o SQL de verdade:
// a 030 é idempotente e mantém os locais externos mesmo depois de a 009 ser
// reaplicada (ordem do scripts/apply-equipment-registry-shadow.mjs); a 031
// recusa rodar sem a prova do backup e, com ela, arquiva a auditoria antiga
// uma única vez.
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { EQUIPMENT_REGISTRY_MIGRATIONS, externalSitesSyncBlocker } from "./equipment-registry-shadow.js";

vi.setConfig({ testTimeout: 30000 });

const ler = nome => fs.readFileSync(path.resolve(process.cwd(), "migrations", nome), "utf8");
const AUDIT = ler("20260725_append_only_audit.sql");
const CORE = ler("007_create_core_registry_projection.up.sql");
const EQUIP_009 = ler("009_create_equipment_registry_projection.up.sql");
const SITES_030 = ler("030_rental_external_sites.up.sql");
const ARCHIVE_031 = ler("031_private_legacy_audit_archive.up.sql");
const HASH = "a".repeat(64);

let db;

beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $$;
    create table if not exists public.company_app_data (
      company_id text not null, key text not null, value jsonb not null default '{}'::jsonb,
      updated_at timestamptz not null default now(), updated_by text, primary key (company_id, key));
  `);
  await db.exec(AUDIT);
  await db.exec(CORE);
  await db.exec(EQUIP_009);
  await db.query("insert into public.core_projects(company_id,id,name,source_hash) values ('mrc','obra-1','Obra MRC',$1)", [HASH]);
}, 60000);

afterEach(async () => { await db.close(); }, 15000);

const snapshot = extra => ({
  schemaVersion: 1, complete: true, owners: [], maintenanceEvents: [],
  equipment: [{ id: "eq-1", name: "Andaime", sourceHash: HASH, payload: {} }],
  allocations: [], ...extra,
});
const sync = s => db.query("select public.equipment_registry_sync_legacy('mrc','teste',$1::jsonb) as r", [JSON.stringify(s)]);

describe("030 · locais externos de locação", () => {
  it("é idempotente e grava alocação em obra de cliente sem obra própria", async () => {
    await db.exec(SITES_030);
    await db.exec(SITES_030);
    await sync(snapshot({
      externalSites: [{ id: "site-1", label: "Cliente ARCD · Obra X", sourceCompanyId: "arcd", sourceProjectId: "obra-x", sourceHash: HASH, payload: {} }],
      allocations: [{ id: "al-1", equipmentId: "eq-1", externalSiteId: "site-1", startDate: "2026-12-01", sourceHash: HASH, payload: {} }],
    }));
    const { rows } = await db.query("select project_id, external_site_id, archived_at from public.core_equipment_allocations where id='al-1'");
    expect(rows).toEqual([{ project_id: null, external_site_id: "site-1", archived_at: null }]);
  });

  it("reaplicar a lista do script sobre a 030 já aplicada mantém a função com locais externos", async () => {
    await db.exec(SITES_030);
    expect(EQUIPMENT_REGISTRY_MIGRATIONS.at(-1)).toBe("030_rental_external_sites.up.sql");
    await db.exec(`begin; set local lock_timeout='5s'; ${EQUIPMENT_REGISTRY_MIGRATIONS.map(ler).join("\n")}; commit;`);
    await sync(snapshot({
      externalSites: [{ id: "site-2", label: "Cliente", sourceCompanyId: "arcd", sourceProjectId: "obra-y", sourceHash: HASH, payload: {} }],
    }));
    const { rows } = await db.query("select count(*)::int as n from public.equipment_rental_client_sites where id='site-2'");
    expect(rows[0].n).toBe(1);
  });

  it("não deixa a anon nem a authenticated lerem os locais nem executarem a função", async () => {
    await db.exec(SITES_030);
    const { rows } = await db.query(`select
      has_table_privilege('anon','public.equipment_rental_client_sites','select') as anon_le,
      has_table_privilege('authenticated','public.equipment_rental_client_sites','select') as auth_le,
      has_function_privilege('anon','public.equipment_registry_sync_legacy(text,text,jsonb)','execute') as anon_exec,
      has_function_privilege('service_role','public.equipment_registry_sync_legacy(text,text,jsonb)','execute') as service_exec`);
    expect(rows[0]).toEqual({ anon_le: false, auth_le: false, anon_exec: false, service_exec: true });
  });
});

describe("trava da sincronização enquanto o código não monta locais externos", () => {
  it("recusa quando o banco tem locação externa e o snapshot não traz externalSites", () => {
    expect(externalSitesSyncBlocker(234, snapshot())).toContain("234 registro(s)");
    expect(externalSitesSyncBlocker("3", snapshot())).toContain("3 registro(s)");
  });
  it("libera sem locação externa ou quando o snapshot já monta os locais", () => {
    expect(externalSitesSyncBlocker(0, snapshot())).toBe("");
    expect(externalSitesSyncBlocker(5, snapshot({ externalSites: [] }))).toBe("");
  });
});

describe("031 · arquivo privado da auditoria antiga", () => {
  const provar = async () => {
    const { rows } = await db.query(`select count(*)::text as n,
      md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by md5(to_jsonb(t)::text)),'')) as d
      from public.audit_events t`);
    return rows[0];
  };

  it("recusa rodar sem a prova do backup e não move nada", async () => {
    await expect(db.exec(ARCHIVE_031)).rejects.toThrow(/Verified audit archive source proof required/);
    await db.exec("rollback");
    const { rows } = await db.query("select to_regclass('company_cutover_private.legacy_audit_events') is null as sem_arquivo");
    expect(rows[0].sem_arquivo).toBe(true);
  });

  it("com a prova certa arquiva uma vez; rodar de novo não muda o arquivo", async () => {
    await db.query("insert into public.audit_events(company_id, aggregate_type, aggregate_id, action, actor_id) values ('arcd','teste','t-1','teste','u')");
    const prova = await provar();
    const comProva = `set marcell.audit_archive_rows='${prova.n}'; set marcell.audit_archive_md5='${prova.d}';\n${ARCHIVE_031}`;
    await db.exec(comProva);
    await db.exec(comProva);
    const { rows } = await db.query(`select
      (select count(*)::int from company_cutover_private.legacy_audit_events) as arquivo,
      (select count(*)::int from public.audit_events) as atual`);
    expect(rows[0]).toEqual({ arquivo: 1, atual: 0 });
  });
});
