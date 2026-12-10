import crypto from "crypto";
import { describe, expect, it, vi } from "vitest";
import { createReconciliationRoute } from "./reconciliation-route.js";
import { DOMAIN_ROW } from "./domain-row-routing.js";

const financeiro = { id: "fin", role: "financeiro", active: true, nome: "Financeiro" };
const admin = { id: "adm", role: "admin", active: true, nome: "Admin" };
const key = "conciliacao-chave-0001";
const closed = [{ id: "f11", status: "fechado", competencia: "2026-11", snapshot: { canonicalDre: { payload: { linhas: [] } } } }];
const payload = { transactionId: "t1", paymentId: "p1" };
const hashOf = value => crypto.createHash("sha256").update(JSON.stringify(value, (_, v) =>
  v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v)).digest("hex");

// A trava falsa executa o mutate sobre o payload atual, como a trava real faz dentro da transação.
const lockRunning = async ({ mutate, linha }) => mutate({ payload: linha.payload, updatedAt: "trava" });

function setup({ transactional = true, guard = { ok: true } } = {}) {
  const deps = {
    executarMutacaoMultiLinha: vi.fn(lockRunning), executarMutacaoEmpresaBloqueada: vi.fn(lockRunning),
    validarImutabilidadeDreFechado: vi.fn(async () => guard),
    salvarFinanceiroComAuditoria: vi.fn(), sincronizarPedidosConciliacao: vi.fn(), sincronizarComprasAlteradas: vi.fn(),
    lerLinha: vi.fn(), hasTransactionalDb: () => transactional,
  };
  const route = createReconciliationRoute(deps);
  const call = ({ command, usuario = financeiro, atual = { transacoes: [] } }) =>
    route({ body: { command }, usuario, atual, updatedAt: "u0", rowVersions: {}, linha: { payload: atual } });
  return { deps, call };
}

describe("rota da conciliação fora do api/data.js", () => {
  it("recusa tipo inválido, chave curta e estorno por quem não é administrador", async () => {
    const { call, deps } = setup();
    expect(await call({ command: { type: "QUALQUER" } })).toEqual({ status: 400, json: { error: "Comando de conciliação inválido." } });
    expect((await call({ command: { type: "CONFIRM_PAYMENT", idempotencyKey: "curta", payload } })).status).toBe(400);
    expect((await call({ command: { type: "REVERSE_RECONCILIATION", idempotencyKey: key, payload } })).status).toBe(403);
    expect(deps.executarMutacaoEmpresaBloqueada).not.toHaveBeenCalled();
  });

  it("vínculo parcial e baixa de locação exigem conexão transacional", async () => {
    const { call, deps } = setup({ transactional: false });
    expect((await call({ command: { type: "LINK_PARTIAL_CASH", idempotencyKey: key, payload } })).status).toBe(503);
    expect((await call({ command: { type: "LINK_RENTAL_COLLECTION", idempotencyKey: key, payload } })).status).toBe(503);
    expect(deps.salvarFinanceiroComAuditoria).not.toHaveBeenCalled();
  });

  it("sem conexão transacional e com competência fechada, falha fechado", async () => {
    const { call, deps } = setup({ transactional: false });
    const result = await call({ command: { type: "CONFIRM_PAYMENT", idempotencyKey: key, payload }, atual: { transacoes: [], fechamentosFinanceiros: closed } });
    expect(result).toMatchObject({ status: 503, json: { code: "CLOSED_DRE_TRANSACTION_REQUIRED" } });
    expect(deps.salvarFinanceiroComAuditoria).not.toHaveBeenCalled();
  });

  it("repetição idêntica devolve o recibo antes da trava de competência fechada", async () => {
    const { call, deps } = setup();
    const receipt = { idempotencyKey: key, actorId: "fin", type: "CONFIRM_PAYMENT", transactionId: "t1", payloadHash: hashOf(payload), resumo: { ok: true, vinculo: { tipo: "pagamento" } } };
    const atual = { transacoes: [{ id: "t1", data: "2026-11-10", valor: -100 }], fechamentosFinanceiros: closed, reconciliationCommandLog: [receipt] };
    const result = await call({ command: { type: "CONFIRM_PAYMENT", idempotencyKey: key, payload }, atual });
    expect(result).toMatchObject({ status: 200, json: { ok: true, idempotent: true, resumo: receipt.resumo, updatedAt: "trava" } });
    expect(deps.sincronizarPedidosConciliacao).toHaveBeenCalledWith(atual, receipt, financeiro);
    expect(deps.executarMutacaoEmpresaBloqueada).toHaveBeenCalledWith(expect.objectContaining({ financial: true, action: "reconciliation_confirm_payment" }));
  });

  it("mesma chave com outro conteúdo é conflito; movimento de competência fechada é bloqueado", async () => {
    const { call } = setup();
    const receipt = { idempotencyKey: key, actorId: "fin", type: "CONFIRM_PAYMENT", transactionId: "t1", payloadHash: "outro" };
    const conflict = await call({ command: { type: "CONFIRM_PAYMENT", idempotencyKey: key, payload }, atual: { transacoes: [], reconciliationCommandLog: [receipt] } });
    expect(conflict).toMatchObject({ status: 409, json: { code: "RECONCILIATION_COMMAND_CONFLICT", currentUpdatedAt: "trava" } });
    const blocked = await call({ command: { type: "CONFIRM_PAYMENT", idempotencyKey: key, payload },
      atual: { transacoes: [{ id: "t1", data: "2026-11-10", valor: -100 }], fechamentosFinanceiros: closed } });
    expect(blocked).toMatchObject({ status: 409, json: { code: "CLOSED_DRE_IMMUTABLE", closedCompetence: "2026-11" } });
  });

  const paymentData = () => ({
    transacoes: [{ id: "debit", valor: -300, data: "2026-12-05", status: "pendente" }],
    notasFiscais: [{ id: "n1", status: "aprovada", valorLiquido: 300, pagamentos: [] }],
    medicoes: [], pedidos: [], historicoConc: [], outrasDesp: [], despesasEmpresa: [], payments: [], caixaObra: [],
    pagsTerceiros: [], medicoesTerc: [], pagamentosFolha: [], comercial: { contratos: [] },
  });
  const pay = { type: "CONFIRM_PAYMENT", idempotencyKey: key, payload: { transactionId: "debit", targetType: "nota", targetId: "n1" } };

  it("pagamento confirmado grava na trava da empresa, registra o recibo e sincroniza compras", async () => {
    const { call, deps } = setup();
    const atual = paymentData();
    const result = await call({ command: pay, atual });
    expect(result).toMatchObject({ status: 200, json: { ok: true, resumo: { ok: true }, sections: expect.any(Object) } });
    expect(deps.validarImutabilidadeDreFechado).toHaveBeenCalledOnce();
    const [base, saved] = deps.sincronizarComprasAlteradas.mock.calls[0];
    expect(base).toBe(atual);
    expect(saved.notasFiscais[0].pagamentos[0].valor).toBe(300);
    expect(saved.reconciliationCommandLog).toMatchObject([{ idempotencyKey: key, type: "CONFIRM_PAYMENT", transactionId: "debit", actorId: "fin" }]);
  });

  it("DRE fechado alterado pelo comando é recusado depois de aplicar, sem gravar", async () => {
    const changes = [{ competence: "2026-11", field: "despesas" }];
    const { call, deps } = setup({ guard: { ok: false, code: "CLOSED_DRE_IMMUTABLE", error: "Competência fechada.", changes } });
    const result = await call({ command: pay, atual: paymentData() });
    expect(result).toEqual({ status: 409, json: { error: "Competência fechada.", code: "CLOSED_DRE_IMMUTABLE", closedDreChanges: changes } });
    expect(deps.sincronizarComprasAlteradas).not.toHaveBeenCalled();
  });

  it("estorno do administrador trava as linhas core e de equipamentos juntas", async () => {
    const { call, deps } = setup();
    await call({ command: { type: "REVERSE_RECONCILIATION", idempotencyKey: key, payload }, usuario: admin });
    expect(deps.executarMutacaoMultiLinha).toHaveBeenCalledWith(expect.objectContaining({ domains: [DOMAIN_ROW.CORE, DOMAIN_ROW.EQUIPAMENTOS] }));
    expect(deps.executarMutacaoEmpresaBloqueada).not.toHaveBeenCalled();
  });
});
