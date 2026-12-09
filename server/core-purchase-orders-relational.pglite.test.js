// @vitest-environment node
//
// Execução real da migration 026 (F1 do plano relacional de pedidos) sobre a
// 014, em PGlite: idempotência, rollback, permissões, lápides, contador de
// revisão e a ida e volta blob → tabelas → blob com o mesmo texto e o mesmo
// razão. Mesmo padrão de procurement-registry-sync-legacy.pglite.test.js.
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { assemblePurchaseOrders, buildProcurementRegistrySnapshot, corePurchaseOrdersApplyArgs } from "./procurement-registry-shadow.js";
import { compareCoreRelationalEquivalence } from "./core-relational-equivalence.js";

vi.setConfig({ testTimeout: 30000 });

const sqlFile = name => fs.readFileSync(path.resolve(process.cwd(), "migrations", name), "utf8");
const AUDIT = sqlFile("20260725_append_only_audit.sql");
const CORE_007 = sqlFile("007_create_core_registry_projection.up.sql");
const PROCUREMENT_014 = sqlFile("014_create_procurement_projection.up.sql");
const UP_026 = sqlFile("026_core_purchase_orders_relational.up.sql");
const DOWN_026 = sqlFile("026_core_purchase_orders_relational.down.sql");

const pedidos = () => [
  {
    status: "enviado", id: "ped-1", obraId: "obra-nova", fornecedorId: "forn-novo", numero: "PC-1",
    data: "2026-11-03", valorTotal: 1000,
    pagamentos: [
      { valor: 100, data: "2026-11-05", origem: "empresa" },
      { valor: 100, data: "2026-11-05", origem: "empresa" },
      { id: "pg-3", valor: 300, data: "2026-11-06", transacaoId: "tx-3", nota: "texto com \u0000 nulo" },
    ],
  },
  { id: "ped-2", obraId: "obra-nova", numero: "PC-2", status: "enviado", data: "2026-11-10",
    itens: [{ quantidade: 2, precoUnit: 50 }] },
];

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
});

afterEach(async () => { await db.close(); });

const apply = args => db.query(
  "select core_purchase_orders_apply($1, $2::jsonb, $3::jsonb, $4) as result",
  [args.p_company_id, JSON.stringify(args.p_orders), JSON.stringify(args.p_payments), args.p_complete],
).then(({ rows }) => rows[0].result);

const readBack = async company => {
  const orders = (await db.query(
    "select id, position, has_payments, payload, archived_at from core_purchase_orders where company_id = $1",
    [company],
  )).rows;
  const payments = (await db.query(
    "select order_id, position, payload, archived_at from core_purchase_order_payments where company_id = $1",
    [company],
  )).rows;
  return assemblePurchaseOrders(orders, payments);
};

describe("026 core_purchase_orders relacional (execução real)", () => {
  it("é idempotente sobre a 014 reaplicada e tem rollback completo", async () => {
    await db.exec(PROCUREMENT_014);
    await db.exec(UP_026);
    await db.exec(UP_026);
    const { rows } = await db.query(
      "select data_type from information_schema.columns where table_name = 'core_purchase_orders' and column_name = 'payload'",
    );
    expect(rows[0].data_type).toBe("text");
    await db.exec(DOWN_026);
    const after = await db.query(`
      select (select data_type from information_schema.columns where table_name = 'core_purchase_orders' and column_name = 'payload') as payload,
             to_regclass('public.core_purchase_order_payments') as payments,
             (select count(*)::int from pg_constraint where conrelid = 'public.core_purchase_orders'::regclass and contype = 'f') as fks`);
    expect(after.rows[0]).toEqual({ payload: "jsonb", payments: null, fks: 3 });
    await db.exec(UP_026);
  });

  it("não deixa tabela nem função acessível a anon ou authenticated", async () => {
    const { rows } = await db.query(`
      select r.rolname, has_table_privilege(r.rolname, 'public.core_purchase_order_payments', 'select') as payments,
             has_table_privilege(r.rolname, 'public.core_relational_revisions', 'select') as revisions,
             has_function_privilege(r.rolname, 'public.core_purchase_orders_apply(text,jsonb,jsonb,boolean)', 'execute') as apply
        from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role') order by r.rolname`);
    expect(rows).toEqual([
      { rolname: "anon", payments: false, revisions: false, apply: false },
      { rolname: "authenticated", payments: false, revisions: false, apply: false },
      { rolname: "service_role", payments: true, revisions: true, apply: true },
    ]);
  });

  it("grava pedido de obra e fornecedor sem cadastro e devolve o mesmo texto e razão", async () => {
    const source = { pedidos: pedidos() };
    const result = await apply(corePurchaseOrdersApplyArgs("empresa-1", source.pedidos));
    expect(result).toMatchObject({ purchaseOrders: 2, purchaseOrderPayments: 3, changed: 5, archived: 0, revision: 1 });
    const assembled = await readBack("empresa-1");
    expect(JSON.stringify(assembled)).toBe(JSON.stringify(source.pedidos));
    expect(compareCoreRelationalEquivalence(source, { pedidos: assembled })).toEqual([]);
    const { rows } = await db.query(
      "select position, legacy_id, amount_cents::int, transaction_id, origem from core_purchase_order_payments order by position");
    expect(rows).toEqual([
      { position: 0, legacy_id: null, amount_cents: 10000, transaction_id: null, origem: "empresa" },
      { position: 1, legacy_id: null, amount_cents: 10000, transaction_id: null, origem: "empresa" },
      { position: 2, legacy_id: "pg-3", amount_cents: 30000, transaction_id: "tx-3", origem: null },
    ]);
  });

  it("não reescreve nem sobe a revisão quando nada mudou", async () => {
    await apply(corePurchaseOrdersApplyArgs("empresa-1", pedidos()));
    const again = await apply(corePurchaseOrdersApplyArgs("empresa-1", pedidos()));
    expect(again).toMatchObject({ changed: 0, archived: 0, revision: 1 });
  });

  it("vira lápide o pagamento removido e, na carga completa, o pedido que saiu", async () => {
    await apply(corePurchaseOrdersApplyArgs("empresa-1", pedidos()));
    const next = pedidos();
    next[0].pagamentos.pop();
    const partial = await apply(corePurchaseOrdersApplyArgs("empresa-1", next, { ids: ["ped-1"] }));
    expect(partial).toMatchObject({ archived: 1, revision: 2 });
    const complete = await apply(corePurchaseOrdersApplyArgs("empresa-1", [next[0]]));
    expect(complete).toMatchObject({ archived: 1, revision: 3 });
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify([next[0]]));
    const { rows } = await db.query("select count(*)::int as total from core_purchase_order_payments");
    expect(rows[0].total).toBe(3);
  });

  it("escrita parcial não arquiva pedidos ausentes", async () => {
    await apply(corePurchaseOrdersApplyArgs("empresa-1", pedidos()));
    const result = await apply(corePurchaseOrdersApplyArgs("empresa-1", pedidos(), { ids: ["ped-2"] }));
    expect(result).toMatchObject({ changed: 0, archived: 0 });
    expect(await readBack("empresa-1")).toHaveLength(2);
  });

  it("aceita data inexistente e caractere nulo fora do payload sem perder o texto original", async () => {
    const source = [{
      id: "ped-9", numero: "PC\u00009", status: "enviado", data: "2026-02-30",
      pagamentos: [{ valor: 10, data: "2026-13-01", origem: "em\u0000presa" }],
    }];
    await apply(corePurchaseOrdersApplyArgs("empresa-1", source));
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(source));
    const { rows } = await db.query(`
      select o.numero, o.order_date, p.paid_on, p.origem
        from core_purchase_orders o join core_purchase_order_payments p on p.order_id = o.id`);
    expect(rows).toEqual([{ numero: "PC9", order_date: null, paid_on: null, origem: "empresa" }]);
  });

  it("recusa id repetido, pagamento sem pedido e empresa vazia", async () => {
    const args = corePurchaseOrdersApplyArgs("empresa-1", pedidos());
    await expect(apply({ ...args, p_orders: [args.p_orders[0], args.p_orders[0]] })).rejects.toThrow(/duplicate_id/);
    await expect(apply({ ...args, p_orders: [args.p_orders[1]] })).rejects.toThrow(/invalid_payment/);
    await expect(apply({ ...args, p_company_id: " " })).rejects.toThrow(/invalid_company/);
  });

  it("procurement_registry_sync_legacy delega os pedidos e registra a execução", async () => {
    const snapshot = buildProcurementRegistrySnapshot({ pedidos: pedidos(), cotacoes: [] });
    const { rows } = await db.query(
      "select procurement_registry_sync_legacy($1, $2, $3::jsonb) as result",
      ["empresa-1", "ator-1", JSON.stringify(snapshot)],
    );
    expect(rows[0].result).toMatchObject({ quotations: 0, purchaseOrders: 2, purchaseOrderPayments: 3 });
    expect(JSON.stringify(await readBack("empresa-1"))).toBe(JSON.stringify(pedidos()));
    const runs = await db.query("select count(*)::int as total from procurement_registry_shadow_runs");
    expect(runs.rows[0].total).toBe(1);
  });
});
