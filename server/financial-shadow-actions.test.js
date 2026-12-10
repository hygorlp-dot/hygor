import { describe, expect, it, vi } from "vitest";
import { createFinancialShadowHandler } from "./financial-shadow-actions.js";

const admin = { id: "u1", role: "admin", active: true, abasAcesso: ["fin"] };

function fakeSql({ rows = [], fail } = {}) {
  const calls = { unsafe: [], queries: [], json: [], ended: 0 };
  const sql = async (strings, ...values) => {
    calls.queries.push({ text: strings.join("?"), values });
    if (fail) throw fail;
    return rows;
  };
  sql.unsafe = async text => { calls.unsafe.push(text); };
  sql.json = value => { calls.json.push(value); return { json: value }; };
  sql.end = async () => { calls.ended += 1; };
  return { sql, calls };
}

function fakeDb() {
  const ops = [];
  const chain = (op) => {
    const node = {
      eq: (...args) => { op.filters.push(args); return node; },
      then: (resolve) => resolve({ error: null }),
    };
    return node;
  };
  return {
    ops,
    from: table => ({
      update: values => { const op = { table, kind: "update", values, filters: [] }; ops.push(op); return chain(op); },
      insert: async values => { ops.push({ table, kind: "insert", values }); return { error: null }; },
    }),
  };
}

function setup(overrides = {}) {
  const order = [];
  const deps = {
    db: fakeDb(),
    currentCompany: () => "mrc",
    relatorioSombraFinanceira: vi.fn(async () => ({ ok: true, divergencias: [] })),
    exigirCustosArquivados: vi.fn(async atual => { order.push("archived"); return { ...atual, recomposto: true }; }),
    projectionVersion: "test-v1",
    directUrl: () => "postgres://direct",
    migrationsDir: () => "/m",
    fileExists: () => true,
    readFile: file => `-- ${file}`,
    ...overrides,
  };
  return { deps, order, handle: createFinancialShadowHandler(deps) };
}

describe("ações do motor financeiro em sombra", () => {
  it("só administrador acessa relatório, migração e carga", async () => {
    const { handle, deps } = setup();
    for (const action of ["financial-shadow-report", "financial-shadow-migrate", "financial-shadow-sync"]) {
      const res = await handle({ action, usuario: { id: "u2", role: "financeiro" }, atual: {} });
      expect(res.status).toBe(403);
    }
    expect(deps.relatorioSombraFinanceira).not.toHaveBeenCalled();
    expect(deps.exigirCustosArquivados).not.toHaveBeenCalled();
  });

  it("relatório informa se o usuário pode gerar projeções faltantes", async () => {
    const { handle } = setup();
    const ok = await handle({ action: "financial-shadow-report", usuario: admin, atual: {} });
    expect(ok).toEqual({ status: 200, json: { ok: true, divergencias: [], canGenerateMissingDre: true } });
    const obra = await handle({ action: "financial-shadow-report", usuario: { ...admin, obraId: "o1" }, atual: {} });
    expect(obra.json.canGenerateMissingDre).toBe(false);
  });

  it("relatório devolve 409 sem a migration e repassa outros erros", async () => {
    const semTabela = setup({ relatorioSombraFinanceira: async () => { throw new Error('relation "financial_shadow_runs" does not exist'); } });
    expect((await semTabela.handle({ action: "financial-shadow-report", usuario: admin, atual: {} })).status).toBe(409);
    const outro = setup({ relatorioSombraFinanceira: async () => { throw new Error("timeout"); } });
    await expect(outro.handle({ action: "financial-shadow-report", usuario: admin, atual: {} })).rejects.toThrow("timeout");
  });

  it("migração recusa sem conexão direta ou com arquivo ausente", async () => {
    const semUrl = setup({ directUrl: () => "" });
    expect((await semUrl.handle({ action: "financial-shadow-migrate", usuario: admin })).status).toBe(503);
    const semArquivo = setup({ fileExists: file => !file.includes("022_") });
    expect((await semArquivo.handle({ action: "financial-shadow-migrate", usuario: admin })).status).toBe(500);
  });

  it("migração aplica as oito migrations em ordem e confere os objetos", async () => {
    const { sql, calls } = fakeSql({ rows: [{ table_ok: true, function_ok: true, projection_ok: true }] });
    const { handle } = setup({ openDirect: () => sql });
    const res = await handle({ action: "financial-shadow-migrate", usuario: admin });
    expect(res).toEqual({ status: 200, json: { ok: true, migration: "001-003_financial_engine", table_ok: true, function_ok: true, projection_ok: true } });
    expect(calls.unsafe).toHaveLength(8);
    expect(calls.unsafe[0]).toContain("001_sync_legacy_financial.up.sql");
    expect(calls.unsafe[7]).toContain("022_closed_period_legacy_source_guard.up.sql");
    expect(calls.ended).toBe(1);
  });

  it("migração devolve 409 e fecha a conexão quando a conferência falha", async () => {
    const { sql, calls } = fakeSql({ rows: [{ table_ok: true, function_ok: false, projection_ok: true }] });
    const { handle } = setup({ openDirect: () => sql });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await handle({ action: "financial-shadow-migrate", usuario: admin })).status).toBe(409);
    expect(calls.ended).toBe(1);
  });

  it("carga recompõe os custos arquivados antes do snapshot enviado ao banco", async () => {
    const { sql, calls } = fakeSql({ rows: [{ result: { facts: 3 } }] });
    const { handle, order, deps } = setup({ openDirect: () => { order.push("connect"); return sql; } });
    const res = await handle({ action: "financial-shadow-sync", usuario: admin, atual: { medicoes: [] } });
    expect(res.status).toBe(200);
    expect(res.json.sync).toEqual({ facts: 3 });
    expect(order).toEqual(["archived", "connect"]);
    expect(deps.exigirCustosArquivados).toHaveBeenCalledWith({ medicoes: [] });
    expect(calls.queries[0].values.slice(0, 2)).toEqual(["mrc", "u1"]);
    expect(calls.json).toHaveLength(1);
    expect(calls.ended).toBe(1);
  });

  it("carga recusada pelo banco devolve 409 sem registrar divergências", async () => {
    const { sql } = fakeSql({ fail: new Error("function financial_sync_legacy_facts does not exist") });
    const { handle, deps } = setup({ openDirect: () => sql });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handle({ action: "financial-shadow-sync", usuario: admin, atual: {} });
    expect(res.status).toBe(409);
    expect(res.json.error).toContain("FIN-002");
    expect(deps.db.ops).toHaveLength(0);
  });

  it("carga fecha casos antigos e abre um caso por divergência com gravidade pelo valor", async () => {
    const { sql } = fakeSql({ rows: [{ result: {} }] });
    const divergencias = [{ scope: "empresa", difference: -150 }, { scope: "obra-1", difference: 20 }];
    const { handle, deps } = setup({ openDirect: () => sql, relatorioSombraFinanceira: async () => ({ divergencias }) });
    await handle({ action: "financial-shadow-sync", usuario: admin, atual: {} });
    const [update, insert] = deps.db.ops;
    expect(update).toMatchObject({ table: "data_quality_cases", kind: "update", values: { status: "resolved" } });
    expect(update.filters).toEqual([["company_id", "mrc"], ["category", "financial_shadow_divergence"], ["status", "open"]]);
    expect(insert.values.map(c => [c.severity, c.entity_type, c.entity_id])).toEqual([
      ["high", "company", "empresa"], ["medium", "obra", "obra-1"],
    ]);
  });

  it("geração de projeções exige admin da MRC e lista válida", async () => {
    const outraEmpresa = setup({ currentCompany: () => "outra" });
    expect((await outraEmpresa.handle({ action: "financial-dre-generate-missing", usuario: admin, atual: {}, body: {} })).status).toBe(403);
    const { handle, deps } = setup();
    const res = await handle({ action: "financial-dre-generate-missing", usuario: admin, atual: {}, body: { sourceIds: [] } });
    expect(res.status).toBe(400);
    expect(deps.exigirCustosArquivados).toHaveBeenCalled();
  });

  it("geração grava só as projeções que faltam, com revisão e versão atuais", async () => {
    const fixture = {
      obras: [{ id: "work-qa", name: "Obra QA" }],
      outrasDesp: [{ id: "cost", obraId: "work-qa", data: "2026-11-19", competencia: "2026-11", valor: 25 }],
    };
    const ids = ["2026-11:q2:work-qa", "2026-11:mes:company_dre"];
    const calls = { lookups: [], upserts: [] };
    const db = {
      from: () => ({
        select: () => {
          const query = { eq: () => query, in: async (_column, values) => {
            calls.lookups.push(values);
            return { data: values.includes(ids[0]) ? [{ source_id: ids[0] }] : [], error: null };
          } };
          return query;
        },
        upsert: (rows, options) => {
          calls.upserts.push({ rows, options });
          return { select: async () => ({ data: rows.map(row => ({ source_id: row.source_id })), error: null }) };
        },
      }),
    };
    const loadCanonical = vi.fn(async () => ({ revision: "r9", events: [] }));
    const { handle } = setup({ db, loadCanonical, exigirCustosArquivados: async atual => atual });
    const res = await handle({
      action: "financial-dre-generate-missing", usuario: admin, atual: fixture, body: { sourceIds: ids },
      updatedAt: "t1", rowVersions: { core: "v1" }, rowVersionsPontoObra: {},
    });
    expect(res).toEqual({ status: 200, json: { ok: true, requested: 2, generated: 1 } });
    expect(calls.upserts).toHaveLength(1);
    const [{ rows, options }] = calls.upserts;
    expect(options).toEqual({ onConflict: "company_id,event_type,source_type,source_id", ignoreDuplicates: true });
    expect(rows.map(row => row.source_id)).toEqual([ids[1]]);
    expect(rows[0].payload).toMatchObject({ projectionVersion: "test-v1", sourceRevision: "core=t1|linhas:core=v1|ponto:|canonical:r9" });
    expect(rows[0].created_by).toBe("u1");
  });

  it("geração não grava nada quando todas as projeções já existem", async () => {
    const fixture = { obras: [{ id: "work-qa" }], outrasDesp: [{ competencia: "2026-11", data: "2026-11-19" }] };
    const upsert = vi.fn();
    const db = { from: () => ({
      select: () => { const q = { eq: () => q, in: async (_c, values) => ({ data: values.map(source_id => ({ source_id })), error: null }) }; return q; },
      upsert,
    }) };
    const { handle } = setup({ db, exigirCustosArquivados: async atual => atual });
    const res = await handle({ action: "financial-dre-generate-missing", usuario: admin, atual: fixture, body: { sourceIds: ["2026-11:mes:empresa"] } });
    expect(res).toEqual({ status: 200, json: { ok: true, requested: 1, generated: 0 } });
    expect(upsert).not.toHaveBeenCalled();
  });
});
