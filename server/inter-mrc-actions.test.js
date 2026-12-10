import { describe, expect, it, vi } from "vitest";
import { createInterMrcHandler, INTER_MRC_ACTIONS } from "./inter-mrc-actions.js";

const financeiro = { id: "u1", role: "financeiro", nome: "Financeiro", abas: ["conc"] };
const key = "a".repeat(64);
const atual = { contasBancarias: [{ id: "inter" }], transacoes: [], extratos: [] };

function setup({ company = "mrc", inter = { ok: true, account: { id: "inter" }, rows: [] }, transactional = true, blocked = false } = {}) {
  const deps = {
    currentCompany: () => company,
    rateLimitCentral: vi.fn(async () => (blocked ? { blocked: true } : {})),
    executarMutacaoEmpresaBloqueada: vi.fn(),
    executarComandoOperacionalBloqueado: vi.fn(),
    readInter: vi.fn(async () => inter),
    hasTransactionalDb: () => transactional,
  };
  const handle = createInterMrcHandler(deps);
  const call = (action, extra = {}) => handle({ action, body: {}, usuario: financeiro, atual, rowVersions: {}, usaPin: false, readOnlyReview: false, ip: "1.1.1.1", ...extra });
  return { deps, call };
}

describe("rotas do Inter fora do api/data.js", () => {
  it("expõe as quatro rotas bancárias", () => {
    expect([...INTER_MRC_ACTIONS].sort()).toEqual(["inter-mrc-import-one", "inter-mrc-match", "inter-mrc-read", "inter-mrc-sync"]);
  });

  it("consulta repassa status e não guarda cache; PIN não consulta", async () => {
    const { call, deps } = setup({ inter: { status: 200, ok: true, rows: [1] } });
    expect(await call("inter-mrc-read")).toEqual({ status: 200, json: { ok: true, rows: [1] }, headers: { "Cache-Control": "no-store" } });
    expect((await call("inter-mrc-read", { usaPin: true })).status).toBe(403);
    expect(deps.readInter).toHaveBeenCalledTimes(1);
  });

  it("revisão somente leitura não grava em nenhuma rota de escrita", async () => {
    const { call, deps } = setup();
    for (const action of ["inter-mrc-match", "inter-mrc-import-one", "inter-mrc-sync"]) {
      expect(await call(action, { readOnlyReview: true })).toEqual({ status: 403, json: { error: "Revisão somente para leitura." } });
    }
    expect(deps.readInter).not.toHaveBeenCalled();
  });

  it("confirmar e importar exigem MRC, papel financeiro, aba conc e nenhuma obra", async () => {
    for (const [company, usuario] of [["arcd", financeiro], ["mrc", { ...financeiro, role: "engenharia" }], ["mrc", { ...financeiro, obraId: "o1" }]]) {
      const { call, deps } = setup({ company });
      expect((await call("inter-mrc-match", { usuario })).status).toBe(403);
      expect((await call("inter-mrc-import-one", { usuario })).status).toBe(403);
      expect(deps.executarMutacaoEmpresaBloqueada).not.toHaveBeenCalled();
    }
  });

  it("confirmar valida a referência, respeita o limite e recusa sem banco transacional", async () => {
    const valid = { reference: "COMPROVANTE1", amountCents: 1000, transactionId: "t1", movementKey: key, date: "2026-12-01" };
    expect((await setup({ transactional: false }).call("inter-mrc-match", { body: valid })).status).toBe(503);
    expect((await setup().call("inter-mrc-match", { body: { ...valid, reference: "x" } })).status).toBe(400);
    const limited = setup({ blocked: true });
    expect((await limited.call("inter-mrc-match", { body: valid })).status).toBe(429);
    expect(limited.deps.readInter).not.toHaveBeenCalled();
  });

  it("confirmação recusada na trava conta falha e devolve 409", async () => {
    const { call, deps } = setup();
    deps.executarMutacaoEmpresaBloqueada.mockResolvedValue({ kind: "error", error: "Já conciliado." });
    const body = { reference: "COMPROVANTE1", amountCents: 1000, transactionId: "t1", movementKey: key, date: "2026-12-01" };
    expect(await call("inter-mrc-match", { body })).toMatchObject({ status: 409, json: { error: "Já conciliado." } });
    expect(deps.rateLimitCentral).toHaveBeenLastCalledWith("inter-match|u1|1.1.1.1", "failure");
  });

  it("importar um movimento passa pela trava protegendo o DRE fechado", async () => {
    const row = { date: "2026-12-01", movementKey: key };
    const { call, deps } = setup({ inter: { ok: true, account: { id: "inter" }, rows: [] } });
    expect((await call("inter-mrc-import-one", { body: { date: "2026-12-01", movementKey: "curta" } })).status).toBe(400);
    expect((await call("inter-mrc-import-one", { body: row })).status).toBe(409);
    expect(deps.executarComandoOperacionalBloqueado).not.toHaveBeenCalled();
  });

  it("importação aceita vai à trava como financeira e protegendo o DRE fechado", async () => {
    const { interMovementKey } = await import("./inter-mrc-sync.js");
    const bankRow = { date: "2026-12-01", amountCents: 98400, description: "PIX recebido", bankId: "inter-bank-1", endToEndId: "E123456789" };
    const movementKey = interMovementKey(bankRow);
    const { call, deps } = setup({ inter: { ok: true, account: { id: "inter", banco: "Inter" }, rows: [bankRow], period: { start: "2026-12-01", end: "2026-12-01" } } });
    deps.executarComandoOperacionalBloqueado.mockResolvedValue({ kind: "save", data: atual, link: { id: "l1" }, updatedAt: "agora" });
    const result = await call("inter-mrc-import-one", { body: { date: "2026-12-01", movementKey } });
    expect(result).toMatchObject({ status: 200, json: { ok: true, link: { id: "l1" }, idempotent: false } });
    expect(deps.executarComandoOperacionalBloqueado).toHaveBeenCalledWith(expect.objectContaining({
      financial: true, protectClosedDre: true, interSingle: bankRow, usuario: financeiro,
    }));
  });

  it("confirmação aceita conta sucesso no limite de tentativas", async () => {
    const { call, deps } = setup();
    deps.executarMutacaoEmpresaBloqueada.mockResolvedValue({ kind: "save", data: atual, match: { id: "m1" }, updatedAt: "agora" });
    const body = { reference: "COMPROVANTE1", amountCents: 1000, transactionId: "t1", movementKey: key, date: "2026-12-01" };
    expect(await call("inter-mrc-match", { body })).toMatchObject({ status: 200, json: { ok: true, match: { id: "m1" } } });
    expect(deps.executarMutacaoEmpresaBloqueada).toHaveBeenCalledWith(expect.objectContaining({ action: "inter_statement_match_confirmed" }));
    expect(deps.rateLimitCentral).toHaveBeenLastCalledWith("inter-match|u1|1.1.1.1", "success");
  });

  it("conciliar o período devolve o comando para o caminho comum de comandos", async () => {
    const { call } = setup({ inter: { ok: true, account: { id: "inter", banco: "Inter" }, rows: [], period: { start: "2026-12-01", end: "2026-12-05" } } });
    const result = await call("inter-mrc-sync");
    expect(result.headers).toEqual({ "Cache-Control": "no-store" });
    expect(result.run.bank.ok).toBe(true);
    expect(result.run.command).toBeTruthy();
    expect((await call("inter-mrc-sync", { usaPin: true })).status).toBe(403);
  });
});
