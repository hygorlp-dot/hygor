import { describe, expect, it, vi } from "vitest";
import { createPurchaseOrdersReadCompare, isPurchaseOrdersReadCompareEnabled, READ_COMPARE_ACTOR } from "./core-relational-read-compare.js";
import { splitPurchaseOrders } from "./procurement-registry-shadow.js";

const ON = { CORE_RELACIONAL_LEITURA_CONFERIR: "pedidos" };
const pedidos = () => [
  { id: "ped-1", numero: "OC-1", status: "aceito", data: "2026-12-01", itens: [{ descricao: "Cimento", qtd: 10, valor: 30 }],
    pagamentos: [{ id: "pg-1", valor: 100, data: "2026-12-05" }] },
  { id: "ped-2", numero: "OC-2", status: "enviado", data: "2026-12-02", itens: [{ descricao: "Areia", qtd: 2, valor: 80 }] },
];

// Linhas como a RPC core_purchase_orders_apply grava (snake_case, payload em texto).
const rowsOf = list => {
  const { orders, payments } = splitPurchaseOrders(list);
  return {
    core_purchase_orders: orders.map(item => ({ id: item.id, position: item.position, payload: item.payload, has_payments: item.hasPayments, archived_at: null })),
    core_purchase_order_payments: payments.map(item => ({ order_id: item.orderId, position: item.position, payload: item.payload, archived_at: null })),
  };
};

const fakeDb = tables => {
  const calls = { reads: [], inserts: [] };
  const runs = [];
  return {
    calls,
    from: table => ({
      select: () => ({
        eq: (column, value) => ({
          range: async (from, to) => {
            calls.reads.push({ table, column, value });
            return { data: (tables[table] || []).slice(from, to + 1), error: null };
          },
          // Última execução registrada (procurement_registry_shadow_runs).
          eq: () => ({ order: () => ({ limit: async () => ({ data: runs.slice(-1), error: null }) }) }),
        }),
      }),
      insert: async row => { calls.inserts.push({ table, row }); runs.push(row); return { error: null }; },
    }),
  };
};
const silentLog = () => ({ warn: vi.fn(), error: vi.fn() });

describe("leitura comparada de pedidos", () => {
  it("chave desligada: não lê as tabelas nem registra nada", async () => {
    const db = fakeDb(rowsOf(pedidos()));
    const result = await createPurchaseOrdersReadCompare(db, { env: {}, log: silentLog() })({ companyId: "arcd", data: { pedidos: pedidos() } });
    expect(result).toBeNull();
    expect(db.calls.reads).toEqual([]);
    expect(isPurchaseOrdersReadCompareEnabled({ CORE_RELACIONAL_LEITURA_CONFERIR: "notas, pedidos" })).toBe(true);
  });

  it("tabelas iguais ao blob: nenhuma divergência registrada, leitura filtrada pela empresa", async () => {
    const db = fakeDb(rowsOf(pedidos()));
    const result = await createPurchaseOrdersReadCompare(db, { env: ON, log: silentLog() })({ companyId: "arcd", data: { pedidos: pedidos() } });
    expect(result).toEqual({ divergent: false, pedidos: 2 });
    expect(db.calls.inserts).toEqual([]);
    expect(db.calls.reads.every(read => read.column === "company_id" && read.value === "arcd")).toBe(true);
  });

  it("pagamento a menos nas tabelas: registra ids e as checagens, sem conteúdo", async () => {
    const tables = rowsOf(pedidos());
    tables.core_purchase_order_payments[0].archived_at = "2026-12-08T00:00:00Z";
    const db = fakeDb(tables);
    const log = silentLog();
    const result = await createPurchaseOrdersReadCompare(db, { env: ON, log })({ companyId: "arcd", data: { pedidos: pedidos() } });
    expect(result).toMatchObject({ divergent: true, diferentes: ["ped-1"], faltando: [], sobrando: [], somenteOrdem: false });
    expect(result.checks).toContain("texto");
    expect(db.calls.inserts).toHaveLength(1);
    expect(db.calls.inserts[0]).toMatchObject({ table: "procurement_registry_shadow_runs", row: { company_id: "arcd", actor_id: READ_COMPARE_ACTOR } });
    expect(JSON.stringify(db.calls.inserts[0].row)).not.toContain("Cimento");
    expect(log.warn).toHaveBeenCalledTimes(1);
  });

  it("divergência repetida não recalcula nem grava de novo; nova divergência grava", async () => {
    const tables = rowsOf([pedidos()[0]]);
    const db = fakeDb(tables);
    const compare = createPurchaseOrdersReadCompare(db, { env: ON, log: silentLog() });
    await compare({ companyId: "arcd", data: { pedidos: pedidos() } });
    expect(await compare({ companyId: "arcd", data: { pedidos: pedidos() } })).toEqual({ divergent: true, repetida: true });
    expect(db.calls.inserts).toHaveLength(1);
    await compare({ companyId: "arcd", data: { pedidos: [...pedidos(), { id: "ped-3", numero: "OC-3" }] } });
    expect(db.calls.inserts).toHaveLength(2);
  });

  it("pedido só no blob e pedido só nas tabelas aparecem separados", async () => {
    const tables = rowsOf([pedidos()[0], { id: "ped-9", numero: "OC-9", status: "enviado" }]);
    const result = await createPurchaseOrdersReadCompare(fakeDb(tables), { env: ON, log: silentLog() })({ companyId: "arcd", data: { pedidos: pedidos() } });
    expect(result).toMatchObject({ faltando: ["ped-2"], sobrando: ["ped-9"], diferentes: [] });
  });

  it("mesmo conteúdo em outra ordem é marcado como só ordem", async () => {
    const tables = rowsOf([...pedidos()].reverse());
    const result = await createPurchaseOrdersReadCompare(fakeDb(tables), { env: ON, log: silentLog() })({ companyId: "arcd", data: { pedidos: pedidos() } });
    expect(result).toMatchObject({ divergent: true, somenteOrdem: true });
  });

  it("falha ao ler as tabelas não lança erro para a leitura principal", async () => {
    const db = { from: () => ({ select: () => ({ eq: () => ({ range: async () => ({ data: null, error: new Error("fora do ar") }) }) }) }) };
    const log = silentLog();
    await expect(createPurchaseOrdersReadCompare(db, { env: ON, log })({ companyId: "arcd", data: { pedidos: pedidos() } }))
      .resolves.toEqual({ divergent: null, error: true });
    expect(log.error).toHaveBeenCalled();
  });
});
