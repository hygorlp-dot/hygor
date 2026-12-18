import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { issueQuoteLink, quoteLinkKey } from "./supplier-quote-link.js";
import { createSupplierPortalHandler, SUPPLIER_PORTAL_ACTIONS } from "./supplier-portal-actions.js";

const company = "arcd";
const baseData = () => ({
  obras: [{ id: "o" }], fornecedores: [{ id: "f", nome: "Fornecedor" }], materiais: [{ id: "m", descricao: "Material" }],
  cotacoes: [{ id: "q", obraId: "o", status: "aberta", materialId: "m", qtd: 2, propostas: [{ id: "p", fornecedorId: "f", precoUnit: 555 }] }],
});

function setup({ blocked = false, transactional = true, mutation } = {}) {
  const data = baseData();
  const calls = { limit: [], reads: 0, mutations: 0, syncs: [] };
  const handler = createSupplierPortalHandler({
    currentCompany: () => company,
    hasTransactionalDb: () => transactional,
    rateLimitCentral: async (subject, kind) => { calls.limit.push([subject, kind]); return kind === "status" ? { blocked } : {}; },
    lerLinha: async () => { calls.reads++; return { payload: data }; },
    executarMutacaoEmpresaBloqueada: async ({ mutate }) => {
      calls.mutations++;
      if (mutation) return mutation;
      return mutate({ payload: structuredClone(data), updatedAt: "2026-12-09T10:00:00Z" });
    },
    sincronizarCotacaoAoVivo: async args => { calls.syncs.push(["quote", args.quoteId]); },
    sincronizarPedidoAoVivo: async args => { calls.syncs.push(["order", args.orderId]); },
  });
  const token = () => issueQuoteLink({ key: quoteLinkKey(), quote: data.cotacoes[0], proposalId: "p", company }).token;
  return { handler, calls, token, data };
}

beforeAll(() => vi.stubEnv("PEDIDO_ACEITE_SECRET", "s".repeat(40)));
afterAll(() => vi.unstubAllEnvs());

describe("portal do fornecedor", () => {
  let ctx;
  beforeEach(() => { ctx = setup(); });

  it("cobre só as quatro ações públicas", () => {
    expect([...SUPPLIER_PORTAL_ACTIONS].sort()).toEqual(["cotacao-fornecedor-responder", "cotacao-fornecedor-ver", "pedido-aceite-confirmar", "pedido-aceite-ver"]);
  });

  it("bloqueia por tentativas antes de ler a base", async () => {
    const { handler, calls } = setup({ blocked: true });
    const r = await handler({ action: "cotacao-fornecedor-ver", body: {}, ip: "1.1.1.1" });
    expect(r.status).toBe(429);
    expect(calls.reads).toBe(0);
    const r2 = await handler({ action: "pedido-aceite-ver", body: {}, ip: "1.1.1.1" });
    expect(r2.status).toBe(429);
  });

  it("recusa token forjado, conta a falha e não lê a base", async () => {
    const r = await ctx.handler({ action: "cotacao-fornecedor-ver", body: { token: "forjado" }, ip: "2.2.2.2" });
    expect(r.status).toBe(404);
    expect(ctx.calls.reads).toBe(0);
    expect(ctx.calls.limit).toContainEqual(["supplier-quote|2.2.2.2", "failure"]);
    const r2 = await ctx.handler({ action: "pedido-aceite-confirmar", body: { token: "forjado" }, ip: "2.2.2.2" });
    expect(r2.status).toBe(404);
    expect(ctx.calls.limit).toContainEqual(["pedido-aceite|2.2.2.2", "failure"]);
  });

  it("mostra a cotação sem guardar em cache", async () => {
    const r = await ctx.handler({ action: "cotacao-fornecedor-ver", body: { token: ctx.token() }, ip: "3.3.3.3" });
    expect(r.status).toBe(200);
    expect(r.headers).toEqual({ "Cache-Control": "no-store" });
    expect(r.json.cotacao).toBeTruthy();
  });

  it("não recebe resposta sem persistência transacional", async () => {
    const { handler, calls, token } = setup({ transactional: false });
    const r = await handler({ action: "cotacao-fornecedor-responder", body: { token: token() }, ip: "4.4.4.4" });
    expect(r.status).toBe(503);
    expect(calls.mutations).toBe(0);
  });

  it("devolve a recusa da mutação travada e conta a falha", async () => {
    const { handler, calls, token } = setup({ mutation: { kind: "error", status: 409, error: "A cotação mudou. Solicite outro link." } });
    const r = await handler({ action: "cotacao-fornecedor-responder", body: { token: token() }, ip: "5.5.5.5" });
    expect(r).toMatchObject({ status: 409, json: { error: "A cotação mudou. Solicite outro link." } });
    expect(calls.limit).toContainEqual(["supplier-quote|5.5.5.5", "failure"]);
    expect(calls.syncs).toEqual([]);
  });

  it("grava a resposta dentro da trava e sincroniza a cotação", async () => {
    const { handler, calls, token } = setup({ mutation: { kind: "save", data: baseData() } });
    const r = await handler({ action: "cotacao-fornecedor-responder", body: { token: token() }, ip: "6.6.6.6" });
    expect(r).toMatchObject({ status: 200, json: { ok: true, status: "pendente" } });
    expect(calls.syncs).toEqual([["quote", "q"]]);
  });
});
