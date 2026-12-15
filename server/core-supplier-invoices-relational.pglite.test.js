// @vitest-environment node
//
// Execução real da migration 028 (F3 do plano relacional: notas fiscais em
// sombra) depois da 026, em PGlite: idempotência, rollback, permissões,
// lápides, contador de revisão, escrita ao vivo e a ida e volta
// blob → tabelas → blob com o mesmo texto e o mesmo razão.
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { buildFinancialLedger } from "../src/domains/financeiro/ledger.js";
import { compareCoreRelationalEquivalence } from "./core-relational-equivalence.js";
import { assembleSupplierInvoices, coreSupplierInvoicesApplyArgs } from "./supplier-invoices-relational.js";
import { createSupplierInvoicesLiveSync } from "./supplier-invoices-live-sync.js";

vi.setConfig({ testTimeout: 30000 });

const sqlFile = name => fs.readFileSync(path.resolve(process.cwd(), "migrations", name), "utf8");
const AUDIT = sqlFile("20260725_append_only_audit.sql");
const CORE_007 = sqlFile("007_create_core_registry_projection.up.sql");
const PROCUREMENT_014 = sqlFile("014_create_procurement_projection.up.sql");
const UP_026 = sqlFile("026_core_purchase_orders_relational.up.sql");
const UP_028 = sqlFile("028_core_supplier_invoices.up.sql");
const DOWN_028 = sqlFile("028_core_supplier_invoices.down.sql");

// Cenário do razão: rateio por percentual com dois rateios idênticos sem id,
// retenções divididas entre rateios, pagamento sem id, pagamento ligado ao
// pagamento do pedido (pedidoPagamentoId), nota ligada a medição de terceiro,
// \u0000 e ordem de chaves incomum.
const notas = () => [
  {
    zeta: "primeiro", valorBruto: 1000, id: "nf-1", status: "aprovada", obraId: "obra-a",
    pedidoId: "ped-1", fornecedorId: "forn-1", numero: "NF\u00001", tipo: "nfe",
    rateios: [
      { obraId: "obra-a", percentual: 25 },
      { obraId: "obra-a", percentual: 25 },
      { percentual: 50, obraId: "obra-b", etapaId: "etapa-1" },
    ],
    emissao: "2026-11-02", vencimento: "2026-11-30", valorLiquido: 950,
    retencoes: { iss: 30, inss: 20 },
    pagamentos: [
      { valor: 300, data: "2026-11-20", origem: "empresa" },
      { id: "pn-2", valor: 400, data: "2026-11-05", pedidoPagamentoId: "pp-1", transacaoId: "tx-ped", conciliado: true },
    ],
    documentos: [{ nome: "nota\u0000.pdf", url: "x" }],
  },
  { id: "nf-2", obraId: "obra-b", status: "recebida", numero: "2", valorBruto: 200, emissao: "2026-11-03" },
  {
    id: "nf-3", obraId: "obra-a", medicaoTercId: "mt-1", status: "aprovada", numero: "3",
    valorBruto: 500, emissao: "2026-11-12", rateios: [],
    pagamentos: [{ id: "pn-3", valor: 500, data: "2026-11-15" }],
  },
];
const blob = () => ({
  obras: [{ id: "obra-a", nome: "A" }, { id: "obra-b", nome: "B" }],
  pedidos: [{
    id: "ped-1", obraId: "obra-a", fornecedorId: "forn-1", status: "enviado", data: "2026-11-01",
    valorTotal: 1000, pagamentos: [{ id: "pp-1", valor: 400, data: "2026-11-05", transacaoId: "tx-ped" }],
  }],
  medicoesTerc: [{ id: "mt-1", obraId: "obra-a", tercId: "t-1", status: "aprovada", data: "2026-11-10", total: 500, notaFiscalId: "nf-3" }],
  notasFiscais: notas(),
});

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
  await db.exec(CORE_007);
  await db.exec(PROCUREMENT_014);
  await db.exec(UP_026);
  await db.exec(UP_028);
});

afterEach(async () => { await db.close(); });

const apply = args => db.query(
  "select core_supplier_invoices_apply($1, $2::jsonb, $3::jsonb, $4::jsonb, $5) as result",
  [args.p_company_id, JSON.stringify(args.p_invoices), JSON.stringify(args.p_allocations),
    JSON.stringify(args.p_payments), args.p_complete],
).then(({ rows }) => rows[0].result);

const readBack = async company => {
  const q = async sql => (await db.query(sql, [company])).rows;
  return assembleSupplierInvoices(
    await q("select id, position, has_allocations, has_payments, payload, archived_at from core_supplier_invoices where company_id = $1"),
    await q("select invoice_id, position, payload, archived_at from core_supplier_invoice_allocations where company_id = $1"),
    await q("select invoice_id, position, payload, archived_at from core_supplier_invoice_payments where company_id = $1"),
  );
};

describe("028 core_supplier_invoices relacional (execução real)", () => {
  it("é idempotente e tem rollback que preserva o contador compartilhado", async () => {
    await db.exec(UP_028);
    await apply(coreSupplierInvoicesApplyArgs("empresa-1", notas()));
    await db.exec(UP_028);
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(notas()));
    await db.exec(DOWN_028);
    const { rows } = await db.query(`
      select to_regclass('public.core_supplier_invoices') as invoices,
             to_regclass('public.core_supplier_invoice_allocations') as allocations,
             to_regclass('public.core_supplier_invoice_payments') as payments,
             to_regprocedure('public.core_supplier_invoices_apply(text,jsonb,jsonb,jsonb,boolean)') as fn,
             to_regclass('public.core_relational_revisions')::text as revisions`);
    expect(rows[0]).toEqual({ invoices: null, allocations: null, payments: null, fn: null, revisions: "core_relational_revisions" });
    await db.exec(DOWN_028);
    await db.exec(UP_028);
  });

  it("não deixa tabela nem função acessível a anon ou authenticated", async () => {
    const { rows } = await db.query(`
      select r.rolname,
             has_table_privilege(r.rolname, 'public.core_supplier_invoices', 'select') as invoices,
             has_table_privilege(r.rolname, 'public.core_supplier_invoice_allocations', 'select') as allocations,
             has_table_privilege(r.rolname, 'public.core_supplier_invoice_payments', 'select') as payments,
             has_table_privilege(r.rolname, 'public.core_supplier_invoices', 'insert') as insert_invoices,
             has_function_privilege(r.rolname, 'public.core_supplier_invoices_apply(text,jsonb,jsonb,jsonb,boolean)', 'execute') as apply
        from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role') order by r.rolname`);
    expect(rows).toEqual([
      { rolname: "anon", invoices: false, allocations: false, payments: false, insert_invoices: false, apply: false },
      { rolname: "authenticated", invoices: false, allocations: false, payments: false, insert_invoices: false, apply: false },
      { rolname: "service_role", invoices: true, allocations: true, payments: true, insert_invoices: true, apply: true },
    ]);
    const rls = await db.query(`select relname, relrowsecurity from pg_class
      where relname in ('core_supplier_invoices','core_supplier_invoice_allocations','core_supplier_invoice_payments') order by relname`);
    expect(rls.rows.every(row => row.relrowsecurity)).toBe(true);
    const fn = await db.query(`select prosecdef, proconfig from pg_proc where proname = 'core_supplier_invoices_apply'`);
    expect(fn.rows[0].prosecdef).toBe(true);
    expect(fn.rows[0].proconfig.join(",")).toMatch(/search_path=public, pg_temp/);
  });

  it("ida e volta devolve o mesmo texto, o mesmo razão e as mesmas pendências", async () => {
    const source = blob();
    const result = await apply(coreSupplierInvoicesApplyArgs("empresa-1", source.notasFiscais));
    expect(result).toMatchObject({
      supplierInvoices: 3, supplierInvoiceAllocations: 3, supplierInvoicePayments: 3,
      changed: 9, archived: 0, revision: 1,
    });
    const assembled = await readBack("empresa-1");
    expect(JSON.stringify(assembled)).toBe(JSON.stringify(source.notasFiscais));
    expect(Object.prototype.hasOwnProperty.call(assembled[1], "rateios")).toBe(false);
    expect(assembled[0].rateios[0]).not.toHaveProperty("id");
    expect(assembled[0].pagamentos[0]).not.toHaveProperty("id");
    expect(compareCoreRelationalEquivalence(source, { notasFiscais: assembled })).toEqual([]);

    const legacy = buildFinancialLedger(source);
    const relational = buildFinancialLedger({ ...source, notasFiscais: assembled });
    expect(relational.events).toEqual(legacy.events);
    expect(relational.issues).toEqual(legacy.issues);
    // O cenário exercita o que pode mudar o DRE: retenção dividida por rateio,
    // custo da nota de terceiro só pela medição e caixa do pedido uma vez só.
    const ids = legacy.events.map(event => event.id);
    expect(ids.filter(id => id.startsWith("retencao_nota:nf-1:")).length).toBeGreaterThan(1);
    expect(ids.some(id => id.startsWith("nota_fiscal:nf-3:allocation:"))).toBe(false);
    expect(ids).toContain("nota_fiscal:nf-1:payment:pn-2:cash");
    expect(ids.some(id => id.startsWith("pedido:ped-1:payment:"))).toBe(false);
  });

  it("o razão do cenário depende da ordem dos rateios (o teste pegaria montador fora de ordem)", () => {
    const source = blob();
    const swapped = notas();
    swapped[0].rateios = [swapped[0].rateios[2], swapped[0].rateios[0], swapped[0].rateios[1]];
    const checks = compareCoreRelationalEquivalence(source, { notasFiscais: swapped }).map(item => item.check);
    expect(checks).toContain("texto");
    expect(checks).toContain("razao_eventos");
  });

  it("grava colunas de consulta e de elo sem tocar o payload", async () => {
    await apply(coreSupplierInvoicesApplyArgs("empresa-1", notas()));
    const invoice = await db.query(`select numero, issued_on::text, competence, due_on::text, gross_cents::int, net_cents::int,
      retentions, order_id, third_measurement_id from core_supplier_invoices where id = 'nf-1'`);
    expect(invoice.rows[0]).toEqual({
      numero: "NF1", issued_on: "2026-11-02", competence: "2026-11", due_on: "2026-11-30",
      gross_cents: 100000, net_cents: 95000, retentions: { iss: 3000, inss: 2000 }, order_id: "ped-1", third_measurement_id: null,
    });
    const allocations = await db.query(`select position, legacy_id, project_id, stage_id, amount_cents::int, percentual::float
      from core_supplier_invoice_allocations where invoice_id = 'nf-1' order by position`);
    expect(allocations.rows).toEqual([
      { position: 0, legacy_id: null, project_id: "obra-a", stage_id: null, amount_cents: 25000, percentual: 25 },
      { position: 1, legacy_id: null, project_id: "obra-a", stage_id: null, amount_cents: 25000, percentual: 25 },
      { position: 2, legacy_id: null, project_id: "obra-b", stage_id: "etapa-1", amount_cents: 50000, percentual: 50 },
    ]);
    const payments = await db.query(`select position, legacy_id, amount_cents::int, transaction_id, order_payment_id, conciliado
      from core_supplier_invoice_payments where invoice_id = 'nf-1' order by position`);
    expect(payments.rows).toEqual([
      { position: 0, legacy_id: null, amount_cents: 30000, transaction_id: null, order_payment_id: null, conciliado: false },
      { position: 1, legacy_id: "pn-2", amount_cents: 40000, transaction_id: "tx-ped", order_payment_id: "pp-1", conciliado: true },
    ]);
  });

  it("não reescreve nem sobe a revisão quando nada mudou", async () => {
    await apply(coreSupplierInvoicesApplyArgs("empresa-1", notas()));
    const again = await apply(coreSupplierInvoicesApplyArgs("empresa-1", notas()));
    expect(again).toMatchObject({ changed: 0, archived: 0, revision: 1 });
  });

  it("vira lápide o rateio removido e, na carga completa, a nota que saiu", async () => {
    await apply(coreSupplierInvoicesApplyArgs("empresa-1", notas()));
    const next = notas();
    next[0].rateios.pop();
    const partial = await apply(coreSupplierInvoicesApplyArgs("empresa-1", next, { ids: ["nf-1"] }));
    expect(partial).toMatchObject({ archived: 1, revision: 2 });
    const withoutNf2 = [next[0], next[2]];
    const complete = await apply(coreSupplierInvoicesApplyArgs("empresa-1", withoutNf2));
    // nf-2 arquivada; nf-3 mudou de posição (2 → 1).
    expect(complete).toMatchObject({ changed: 1, archived: 1, revision: 3 });
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(withoutNf2));
    const { rows } = await db.query(`select
      (select count(*)::int from core_supplier_invoices) as invoices,
      (select count(*)::int from core_supplier_invoices where archived_at is not null) as archived_invoices,
      (select count(*)::int from core_supplier_invoice_allocations) as allocations,
      (select count(*)::int from core_supplier_invoice_allocations where archived_at is not null) as archived_allocations`);
    expect(rows[0]).toEqual({ invoices: 3, archived_invoices: 1, allocations: 3, archived_allocations: 1 });
    // A nota que volta ao blob sai da lápide.
    const back = await apply(coreSupplierInvoicesApplyArgs("empresa-1", notas()));
    expect(back.changed).toBeGreaterThan(0);
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(notas()));
  });

  it("escrita parcial não arquiva notas ausentes", async () => {
    await apply(coreSupplierInvoicesApplyArgs("empresa-1", notas()));
    const result = await apply(coreSupplierInvoicesApplyArgs("empresa-1", notas(), { ids: ["nf-2"] }));
    expect(result).toMatchObject({ changed: 0, archived: 0 });
    expect(await readBack("empresa-1")).toHaveLength(3);
  });

  it("recusa id repetido, filho sem nota enviada e empresa vazia", async () => {
    const args = coreSupplierInvoicesApplyArgs("empresa-1", notas());
    await expect(apply({ ...args, p_invoices: [args.p_invoices[0], args.p_invoices[0]] })).rejects.toThrow(/duplicate_id/);
    await expect(apply({ ...args, p_invoices: [args.p_invoices[1]], p_payments: [] })).rejects.toThrow(/invalid_allocation/);
    await expect(apply({ ...args, p_invoices: [args.p_invoices[1]], p_allocations: [] })).rejects.toThrow(/invalid_payment/);
    await expect(apply({ ...args, p_company_id: " " })).rejects.toThrow(/invalid_company/);
    expect(() => coreSupplierInvoicesApplyArgs("empresa-1", [{ numero: "sem id" }])).toThrow(/não tem id/);
    expect(() => coreSupplierInvoicesApplyArgs("empresa-1", [{ id: "a" }, { id: "a" }])).toThrow(/mais de uma vez/);
  });

  it("escrita ao vivo grava por diferença e só registra em log quando falha", async () => {
    const rpcDb = {
      rpc: async (name, args) => {
        expect(name).toBe("core_supplier_invoices_apply");
        try { await apply(args); return { error: null }; } catch (error) { return { error }; }
      },
    };
    const { sincronizarNotasFiscaisAlteradas } = createSupplierInvoicesLiveSync(rpcDb);
    const before = { notasFiscais: notas() };
    await sincronizarNotasFiscaisAlteradas({}, before, { id: "u-1" });
    expect(JSON.stringify(await readBack("arcd"))).toBe(JSON.stringify(before.notasFiscais));
    const after = { notasFiscais: [notas()[2], notas()[0]] };
    after.notasFiscais[1].pagamentos.push({ valor: 1, data: "2026-11-25" });
    await sincronizarNotasFiscaisAlteradas(before, after, { id: "u-1" });
    expect(JSON.stringify(await readBack("arcd"))).toBe(JSON.stringify(after.notasFiscais));

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = createSupplierInvoicesLiveSync({ rpc: async () => ({ error: new Error("rpc fora") }) });
    await expect(broken.sincronizarNotasFiscaisAlteradas({}, before, { id: "u-1" })).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(expect.stringContaining("Falha ao sincronizar notas fiscais"), "rpc fora");
    error.mockRestore();
  });
});
