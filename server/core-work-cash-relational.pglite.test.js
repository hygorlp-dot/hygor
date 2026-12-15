// @vitest-environment node
//
// Execução real da migration 027 (F2 do plano relacional: caixa da obra) em
// PGlite: idempotência, rollback, permissões, lápide, contador de revisão e a
// ida e volta blob → tabela → blob com o mesmo texto e o mesmo razão.
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { buildFinancialLedger } from "../src/domains/financeiro/ledger.js";
import {
  assembleWorkCashEntries, compareWorkCashRows, coreWorkCashApplyArgs, createWorkCashLiveSync, splitWorkCashEntries,
} from "./work-cash-relational.js";
import { compareCoreRelationalEquivalence } from "./core-relational-equivalence.js";

vi.setConfig({ testTimeout: 30000 });

const sqlFile = name => fs.readFileSync(path.resolve(process.cwd(), "migrations", name), "utf8");
const UP_027 = sqlFile("027_core_work_cash_entries.up.sql");
const DOWN_027 = sqlFile("027_core_work_cash_entries.down.sql");

const caixa = () => [
  { id: "cx-nf", obraId: "obra-1", tipo: "despesa", data: "2026-11-03", valor: 120, notaFiscalId: "nf-1",
    categoria: "material", efeitoDRE: "custo_obra" },
  { obraId: "obra-1", data: "2026-11-04", tipo: "despesa", valor: 80.5, pedidoId: "ped-1", descricao: "sem id" },
  { valor: 300, medicaoId: "med-1", tipo: "despesa", id: "cx-med", obraId: "obra-1", data: "2026-11-05" },
  { id: "cx-pg", obraId: "obra-1", tipo: "despesa", data: "2026-11-06", valor: 50, pagamentoId: "pg-1",
    recebimentoId: "rc-1", transacaoId: "tx-1" },
  { id: "cx-livre", obraId: "obra-1", tipo: "despesa", data: "2026-11-07", valor: 42,
    descricao: "texto com \u0000 nulo", efeitoDRE: "custo_obra" },
  { id: "cx-aporte", obraId: "obra-1", tipo: "aporte", data: "2026-11-01", valor: 1000,
    naturezaEntrada: "entrada_caixa_obra", efeitoDRE: "sem_efeito" },
  { id: "cx-transf", obraId: "obra-1", tipo: "aporte", data: "2026-11-02", valor: 500,
    naturezaEntrada: "transferencia_empresa" },
  { id: "cx-devol", obraId: "obra-1", tipo: "devolucao", data: "2026-11-08", valor: 100,
    naturezaEntrada: "devolucao_empresa" },
];

let db;

beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $$;`);
  await db.exec(UP_027);
});

afterEach(async () => { await db.close(); });

const apply = args => db.query(
  "select core_work_cash_apply($1, $2::jsonb, $3) as result",
  [args.p_company_id, JSON.stringify(args.p_entries), args.p_complete],
).then(({ rows }) => rows[0].result);

const readRows = company => db.query(
  "select entry_key, position, payload, archived_at from core_work_cash_entries where company_id = $1",
  [company],
).then(({ rows }) => rows);
const readBack = async company => assembleWorkCashEntries(await readRows(company));

describe("027 core_work_cash_entries (execução real)", () => {
  it("é idempotente ao rodar 2 vezes e tem rollback completo", async () => {
    await db.exec(UP_027);
    await apply(coreWorkCashApplyArgs("empresa-1", caixa()));
    await db.exec(UP_027);
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(caixa()));
    await db.exec(DOWN_027);
    const { rows } = await db.query(`
      select to_regclass('public.core_work_cash_entries') as entries,
             to_regprocedure('public.core_work_cash_apply(text,jsonb,boolean)') as apply`);
    expect(rows[0]).toEqual({ entries: null, apply: null });
    await db.exec(UP_027);
  });

  it("não deixa tabela nem função acessível a anon ou authenticated", async () => {
    const { rows } = await db.query(`
      select r.rolname,
             has_table_privilege(r.rolname, 'public.core_work_cash_entries', 'select') as entries,
             has_table_privilege(r.rolname, 'public.core_relational_revisions', 'select') as revisions,
             has_function_privilege(r.rolname, 'public.core_work_cash_apply(text,jsonb,boolean)', 'execute') as apply
        from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role') order by r.rolname`);
    expect(rows).toEqual([
      { rolname: "anon", entries: false, revisions: false, apply: false },
      { rolname: "authenticated", entries: false, revisions: false, apply: false },
      { rolname: "service_role", entries: true, revisions: true, apply: true },
    ]);
    const rls = await db.query("select relrowsecurity from pg_class where oid = 'public.core_work_cash_entries'::regclass");
    expect(rls.rows[0].relrowsecurity).toBe(true);
  });

  it("ida e volta: mesmo texto, sem criar id, e colunas com os vínculos", async () => {
    const source = caixa();
    const result = await apply(coreWorkCashApplyArgs("empresa-1", source));
    expect(result).toMatchObject({ workCashEntries: 8, changed: 8, archived: 0, revision: 1 });
    const assembled = await readBack("empresa-1");
    expect(JSON.stringify(assembled)).toBe(JSON.stringify(source));
    expect(Object.prototype.hasOwnProperty.call(assembled[1], "id")).toBe(false);
    const { rows } = await db.query(`
      select entry_key, legacy_id, amount_cents::int, invoice_id, order_id, measurement_id, payment_id,
             receipt_id, transaction_id, natureza_entrada, entry_date::text
        from core_work_cash_entries order by position limit 4`);
    expect(rows).toEqual([
      { entry_key: "id:cx-nf", legacy_id: "cx-nf", amount_cents: 12000, invoice_id: "nf-1", order_id: null,
        measurement_id: null, payment_id: null, receipt_id: null, transaction_id: null, natureza_entrada: null, entry_date: "2026-11-03" },
      { entry_key: "pos:1", legacy_id: null, amount_cents: 8050, invoice_id: null, order_id: "ped-1",
        measurement_id: null, payment_id: null, receipt_id: null, transaction_id: null, natureza_entrada: null, entry_date: "2026-11-04" },
      { entry_key: "id:cx-med", legacy_id: "cx-med", amount_cents: 30000, invoice_id: null, order_id: null,
        measurement_id: "med-1", payment_id: null, receipt_id: null, transaction_id: null, natureza_entrada: null, entry_date: "2026-11-05" },
      { entry_key: "id:cx-pg", legacy_id: "cx-pg", amount_cents: 5000, invoice_id: null, order_id: null,
        measurement_id: null, payment_id: "pg-1", receipt_id: "rc-1", transaction_id: "tx-1", natureza_entrada: null, entry_date: "2026-11-06" },
    ]);
  });

  it("equivalência no razão: mesmos eventos e pendências sobre o caixa remontado", async () => {
    const source = { caixaObra: caixa() };
    await apply(coreWorkCashApplyArgs("empresa-1", source.caixaObra));
    const assembled = await readBack("empresa-1");
    const original = buildFinancialLedger(source), rebuilt = buildFinancialLedger({ caixaObra: assembled });
    expect(rebuilt.events).toEqual(original.events);
    expect(rebuilt.issues).toEqual(original.issues);
    // O cenário cobre o que decide o custo: só a despesa sem vínculo vira `cost`.
    expect(original.events.filter(event => event.effect === "cost").map(event => event.sourceId)).toEqual(["cx-livre"]);
    expect(original.events.some(event => event.metadata?.internalTransfer)).toBe(true);
    expect(compareCoreRelationalEquivalence(source, { caixaObra: assembled })).toEqual([]);
  });

  it("aceita ordem de chaves incomum, \\u0000 e data inexistente sem perder o texto", async () => {
    const source = [{ zeta: 1, valor: 10, alfa: { b: 2, a: 1 }, id: "cx-x",
      data: "2026-02-30", obraId: "ob\u0000ra", tipo: "despesa" }];
    await apply(coreWorkCashApplyArgs("empresa-1", source));
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(source));
    const { rows } = await db.query("select project_id, entry_date from core_work_cash_entries");
    expect(rows).toEqual([{ project_id: "obra", entry_date: null }]);
  });

  it("não reescreve nem sobe a revisão quando nada mudou", async () => {
    await apply(coreWorkCashApplyArgs("empresa-1", caixa()));
    const again = await apply(coreWorkCashApplyArgs("empresa-1", caixa()));
    expect(again).toMatchObject({ changed: 0, archived: 0, revision: 1 });
    const { rows } = await db.query("select entry_key, source_hash, archived_at from core_work_cash_entries");
    expect(compareWorkCashRows(splitWorkCashEntries(caixa()), rows)).toEqual([]);
    const moved = [caixa()[1], caixa()[0], ...caixa().slice(2)];
    expect(compareWorkCashRows(splitWorkCashEntries(moved), rows).map(item => item.reason))
      .toEqual(expect.arrayContaining(["hash_mismatch"]));
  });

  it("item removido vira lápide na carga completa; a escrita parcial não arquiva", async () => {
    await apply(coreWorkCashApplyArgs("empresa-1", caixa()));
    const next = caixa().filter(entry => entry.id !== "cx-livre");
    const partial = await apply(coreWorkCashApplyArgs("empresa-1", next, { keys: ["id:cx-aporte"] }));
    expect(partial).toMatchObject({ changed: 1, archived: 0 });
    const complete = await apply(coreWorkCashApplyArgs("empresa-1", next));
    expect(complete).toMatchObject({ archived: 1 });
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(next));
    const { rows } = await db.query(
      "select count(*)::int as total, count(archived_at)::int as lapides from core_work_cash_entries");
    expect(rows[0]).toEqual({ total: 8, lapides: 1 });
    // Voltou ao blob: a lápide é reativada.
    await apply(coreWorkCashApplyArgs("empresa-1", caixa()));
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(caixa()));
  });

  it("recusa id repetido, item que não é objeto e empresa vazia", async () => {
    expect(() => splitWorkCashEntries([{ id: "a" }, { id: "a" }])).toThrow(/mais de uma vez/);
    expect(() => splitWorkCashEntries([null])).toThrow(/não é um objeto/);
    const args = coreWorkCashApplyArgs("empresa-1", caixa());
    await expect(apply({ ...args, p_entries: [args.p_entries[0], args.p_entries[0]] })).rejects.toThrow(/duplicate_key/);
    await expect(apply({ ...args, p_company_id: " " })).rejects.toThrow(/invalid_company/);
  });

  it("sincronizarCaixaAoVivo grava só o alterado e manda a lista inteira quando um item sai", async () => {
    const calls = [];
    const fakeDb = { rpc: async (name, args) => { calls.push(args); await apply(args); return { error: null }; } };
    const { sincronizarCaixaAoVivo } = createWorkCashLiveSync(fakeDb);
    await sincronizarCaixaAoVivo({ companyId: "empresa-1", before: {}, after: { caixaObra: caixa() } });
    const changed = caixa();
    changed[5] = { ...changed[5], valor: 1100 };
    await sincronizarCaixaAoVivo({ companyId: "empresa-1", before: { caixaObra: caixa() }, after: { caixaObra: changed } });
    expect(calls[1]).toMatchObject({ p_complete: false });
    expect(calls[1].p_entries.map(row => row.key)).toEqual(["id:cx-aporte"]);
    const removed = changed.filter(entry => entry.id !== "cx-nf");
    await sincronizarCaixaAoVivo({ companyId: "empresa-1", before: { caixaObra: changed }, after: { caixaObra: removed } });
    expect(calls[2]).toMatchObject({ p_complete: true });
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(removed));
    await sincronizarCaixaAoVivo({ companyId: "empresa-1", before: { caixaObra: removed }, after: { caixaObra: removed } });
    await sincronizarCaixaAoVivo({ companyId: "empresa-1", before: { caixaObra: removed }, after: { caixaObra: [] } });
    expect(calls).toHaveLength(3);
  });

  it("falha da RPC na escrita ao vivo só registra log", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { sincronizarCaixaAoVivo } = createWorkCashLiveSync({ rpc: async () => ({ error: new Error("fora do ar") }) });
    await expect(sincronizarCaixaAoVivo({ companyId: "empresa-1", after: { caixaObra: caixa() }, actor: { id: "u1" } }))
      .resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("ator=u1"), "fora do ar");
    spy.mockRestore();
  });
});
