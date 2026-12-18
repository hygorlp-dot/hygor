// @vitest-environment node
//
// PR A das locações da MRC: o snapshot do cadastro de equipamentos passa a
// montar os locais de cliente (externalSites). Executa a função real da
// migration 030 (a que está em produção) com o snapshot montado de dados com
// os quatro casos de hoje e confere que nada falha por FK nem fica divergente.
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import {
  EQUIPMENT_REGISTRY_MIGRATIONS, buildEquipmentRegistrySnapshot, compareEquipmentRegistrySnapshot, externalArchiveBlocker,
} from "./equipment-registry-shadow.js";

vi.setConfig({ testTimeout: 30000 });
const ler = nome => fs.readFileSync(path.resolve(process.cwd(), "migrations", nome), "utf8");
let db;

beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`do $$ begin
    if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
  end $$;
  create table if not exists public.company_app_data (company_id text not null, key text not null, value jsonb not null default '{}'::jsonb,
    updated_at timestamptz not null default now(), updated_by text, primary key (company_id, key));`);
  await db.exec(ler("20260725_append_only_audit.sql"));
  await db.exec(ler("007_create_core_registry_projection.up.sql"));
  for (const nome of EQUIPMENT_REGISTRY_MIGRATIONS) await db.exec(ler(nome));
  await db.query("insert into public.core_projects(company_id,id,name,source_hash) values ('mrc','obra-mrc','Obra própria',$1)", ["a".repeat(64)]);
}, 60000);
afterEach(async () => { await db.close(); }, 15000);

const dados = {
  equipamentos: [{ id: "eq-1", nome: "Andaime" }, { id: "eq-2", nome: "Betoneira" }],
  locacoesEquip: [
    // Local gravado (linha Codex: o local fica em obraId).
    { id: "loc-gravado", equipamentoId: "eq-1", obraId: "rental-site:arcd:obra-1", inicio: "2026-12-01", status: "ativa" },
    // Locação depois de 08/12: obraId vazio, local em rentalSiteReferences, escolhido da lista viva.
    { id: "loc-viva", equipamentoId: "eq-2", obraId: "", rentalSiteReferences: { workId: "rental-site:arcd:obra-2" }, inicio: "2026-12-10", status: "ativa" },
    // Obra própria da MRC.
    { id: "loc-propria", equipamentoId: "eq-1", obraId: "obra-mrc", inicio: "2026-11-01", fim: "2026-11-30", status: "encerrada" },
    // Cliente de fora: não cabe na tabela da 030; fica fora e é contado.
    { id: "loc-fora", equipamentoId: "eq-2", obraId: "rental-client:construtora-x", inicio: "2026-12-05", status: "ativa" },
  ],
  manutencoesEquip: [
    { id: "man-1", equipamentoId: "eq-1", obraId: "rental-site:arcd:obra-1", data: "2026-12-03", custo: 120, status: "concluida" },
  ],
  rentalClientSites: [{ id: "rental-site:arcd:obra-1", label: "ARCD · Obra 1", sourceCompanyId: "arcd", sourceProjectId: "obra-1" }],
  rentalClientWorks: [{ id: "rental-site:arcd:obra-2", label: "Obra 2", sourceCompanyId: "arcd", sourceProjectId: "obra-2" }],
};

const sincronizar = snapshot => db.query("select public.equipment_registry_sync_legacy('mrc','teste',$1::jsonb) as r", [JSON.stringify(snapshot)]);
const lerTabelas = async () => {
  const q = async tabela => (await db.query(`select id, source_hash, archived_at from public.${tabela} where company_id='mrc'`)).rows;
  return {
    equipment: await q("core_equipment"), owners: await q("core_equipment_owners"),
    allocations: await q("core_equipment_allocations"), maintenanceEvents: await q("core_equipment_maintenance_events"),
    externalSites: await q("equipment_rental_client_sites"),
  };
};

describe("cadastro de equipamentos com locais de cliente", () => {
  it("monta os locais gravados e os escolhidos da lista viva, e deixa o cliente de fora contado", () => {
    const snapshot = buildEquipmentRegistrySnapshot(dados);
    expect(snapshot.externalSites.map(s => s.id).sort()).toEqual(["rental-site:arcd:obra-1", "rental-site:arcd:obra-2"]);
    expect(snapshot.allocations.map(a => [a.id, a.projectId, a.externalSiteId])).toEqual([
      ["loc-gravado", null, "rental-site:arcd:obra-1"],
      ["loc-viva", null, "rental-site:arcd:obra-2"],
      ["loc-propria", "obra-mrc", null],
    ]);
    expect(snapshot.externalClientsSkipped).toBe(1);
    expect(externalArchiveBlocker(["loc-gravado", "loc-viva", "man-1"], snapshot)).toBe("");
  });

  it("a função da 030 aceita o snapshot sem erro de FK e fica sem divergência", async () => {
    const snapshot = buildEquipmentRegistrySnapshot(dados);
    await sincronizar(snapshot);
    expect(compareEquipmentRegistrySnapshot(snapshot, await lerTabelas())).toEqual([]);
    const { rows } = await db.query("select id, project_id, external_site_id from public.core_equipment_allocations where company_id='mrc' order by id");
    expect(rows).toEqual([
      { id: "loc-gravado", project_id: null, external_site_id: "rental-site:arcd:obra-1" },
      { id: "loc-propria", project_id: "obra-mrc", external_site_id: null },
      { id: "loc-viva", project_id: null, external_site_id: "rental-site:arcd:obra-2" },
    ]);
  });

  it("manutenção sem obra continua no snapshot (a 030 permite), e não é arquivada", () => {
    const snapshot = buildEquipmentRegistrySnapshot({ ...dados, manutencoesEquip: [{ id: "man-sem-obra", equipamentoId: "eq-1", obraId: "", data: "2026-12-02" }] });
    expect(snapshot.maintenanceEvents.map(m => [m.id, m.projectId, m.externalSiteId])).toEqual([["man-sem-obra", null, null]]);
  });

  it("local da própria empresa vira obra própria (a 030 exige empresas diferentes)", () => {
    const snapshot = buildEquipmentRegistrySnapshot({ ...dados, locacoesEquip: [{ id: "loc-mrc", equipamentoId: "eq-1", obraId: "rental-site:mrc:obra-mrc", inicio: "2026-12-01" }] }, { companyId: "mrc" });
    expect(snapshot.allocations.map(a => [a.projectId, a.externalSiteId])).toEqual([["obra-mrc", null]]);
    expect(snapshot.externalSites.map(s => s.id)).toEqual(["rental-site:arcd:obra-1"]);
  });

  it("sem a lista viva (caso do prebuild), o local é montado pelo próprio ID", () => {
    const snapshot = buildEquipmentRegistrySnapshot({ ...dados, rentalClientWorks: undefined });
    expect(snapshot.externalSites.find(s => s.id === "rental-site:arcd:obra-2")).toMatchObject({ sourceCompanyId: "arcd", sourceProjectId: "obra-2", label: "obra-2" });
  });

  it("recusa sincronizar se fosse arquivar locação ativa em local de cliente", () => {
    const snapshot = buildEquipmentRegistrySnapshot(dados);
    expect(externalArchiveBlocker(["loc-gravado", "loc-sumida"], snapshot)).toContain("arquivaria 1 locação");
    expect(externalArchiveBlocker([], snapshot)).toBe("");
  });

  it("sincronizar de novo não arquiva nem duplica locais", async () => {
    const snapshot = buildEquipmentRegistrySnapshot(dados);
    await sincronizar(snapshot);
    await sincronizar(snapshot);
    const { rows } = await db.query("select count(*)::int as ativos from public.equipment_rental_client_sites where company_id='mrc' and archived_at is null");
    expect(rows[0].ativos).toBe(2);
  });
});
