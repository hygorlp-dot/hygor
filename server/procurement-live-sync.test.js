import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./company-context.js", () => ({ currentCompany: () => "arcd" }));
const { createProcurementLiveSync } = await import("./procurement-live-sync.js");

const pedido = (id, extra = {}) => ({ id, numero: id, status: "aberto", ...extra });
const fakeDb = () => {
  const calls = [];
  return { calls, rpc: async (name, args) => { calls.push({ name, args }); return { error: null }; } };
};
const run = async (before, after) => {
  const db = fakeDb();
  await createProcurementLiveSync(db).sincronizarComprasAlteradas({ pedidos: before }, { pedidos: after }, { id: "u1" });
  return db.calls.filter(call => call.name === "core_purchase_orders_apply").map(call => call.args);
};

describe("sincronizarComprasAlteradas: pedidos", () => {
  it("vários pedidos alterados vão numa única RPC parcial", async () => {
    const calls = await run([pedido("a"), pedido("b"), pedido("c")],
      [pedido("a", { status: "x" }), pedido("b"), pedido("c", { status: "y" })]);
    expect(calls).toHaveLength(1);
    expect(calls[0].p_complete).toBe(false);
    expect(calls[0].p_orders.map(row => row.id)).toEqual(["a", "c"]);
  });

  it("pedido novo no fim continua parcial", async () => {
    const calls = await run([pedido("a")], [pedido("a"), pedido("b")]);
    expect(calls).toEqual([expect.objectContaining({ p_complete: false })]);
    expect(calls[0].p_orders.map(row => row.id)).toEqual(["b"]);
  });

  it("pedido removido do meio envia a lista completa", async () => {
    const calls = await run([pedido("a"), pedido("b"), pedido("c")], [pedido("a"), pedido("c")]);
    expect(calls).toHaveLength(1);
    expect(calls[0].p_complete).toBe(true);
    expect(calls[0].p_orders.map(row => [row.id, row.position])).toEqual([["a", 0], ["c", 1]]);
  });

  it("troca de posição envia a lista completa", async () => {
    const calls = await run([pedido("a"), pedido("b")], [pedido("b"), pedido("a")]);
    expect(calls[0].p_complete).toBe(true);
  });

  it("lista nova vazia não arquiva tudo pela escrita ao vivo", async () => {
    expect(await run([pedido("a")], [])).toEqual([]);
  });

  it("id com espaço ainda é enviado", async () => {
    const calls = await run([pedido(" a ")], [pedido(" a ", { status: "x" })]);
    expect(calls[0].p_orders.map(row => row.id)).toEqual(["a"]);
  });

  it("nada mudou: nenhuma RPC", async () => {
    expect(await run([pedido("a")], [pedido("a")])).toEqual([]);
  });

  it("falha da RPC não derruba o salvamento", async () => {
    const db = { rpc: async () => ({ error: new Error("fora do ar") }) };
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(createProcurementLiveSync(db).sincronizarComprasAlteradas(
      { pedidos: [] }, { pedidos: [pedido("a")] }, { id: "u1" })).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

const dadosSolicitacao = {solicitacoesCompra: [{id: "sol-1", obraId: "obra-nova", itens: []}], cotacoes: [{id: "cot-1", obraId: "obra-nova", itens: []}]};
const bancoComUpsert = () => { const upsert = vi.fn(async () => ({error: null})); return {upsert, db: {from: vi.fn(() => ({upsert}))}}; };

describe("cópias relacionais desligadas por padrão (FK para core_projects)", () => {
  afterEach(() => { delete process.env.PURCHASE_REQUESTS_LIVE_SYNC; delete process.env.QUOTATIONS_LIVE_SYNC; });

  it("solicitação: desligada não toca em purchase_requests", async () => {
    const {db, upsert} = bancoComUpsert();
    await createProcurementLiveSync(db).sincronizarSolicitacaoCompraAoVivo({companyId: "arcd", requestId: "sol-1", mergedData: dadosSolicitacao, actor: {id: "u"}});
    expect(db.from).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("solicitação: volta a copiar com PURCHASE_REQUESTS_LIVE_SYNC=1", async () => {
    process.env.PURCHASE_REQUESTS_LIVE_SYNC = "1";
    const {db, upsert} = bancoComUpsert();
    await createProcurementLiveSync(db).sincronizarSolicitacaoCompraAoVivo({companyId: "arcd", requestId: "sol-1", mergedData: dadosSolicitacao, actor: {id: "u"}});
    expect(db.from).toHaveBeenCalledWith("purchase_requests");
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("cotação: desligada não toca em core_quotations; com QUOTATIONS_LIVE_SYNC=1 copia", async () => {
    const desligada = bancoComUpsert();
    await createProcurementLiveSync(desligada.db).sincronizarCotacaoAoVivo({companyId: "arcd", quoteId: "cot-1", mergedData: dadosSolicitacao, actor: {id: "u"}});
    expect(desligada.db.from).not.toHaveBeenCalled();
    process.env.QUOTATIONS_LIVE_SYNC = "1";
    const ligada = bancoComUpsert();
    await createProcurementLiveSync(ligada.db).sincronizarCotacaoAoVivo({companyId: "arcd", quoteId: "cot-1", mergedData: dadosSolicitacao, actor: {id: "u"}});
    expect(ligada.db.from).toHaveBeenCalledWith("core_quotations");
  });
});
