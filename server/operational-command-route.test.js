import { describe, expect, it, vi } from "vitest";
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";

// Só o caminho sem conexão direta chama applyOperationalCommand aqui; o espião
// confere o ator que o servidor entrega ao domínio.
vi.mock("../src/domains/sync/operational-commands.js", async importOriginal => ({
  ...await importOriginal(),
  applyOperationalCommand: vi.fn(() => ({ ok: false, reason: "conflito de teste" })),
}));
import { createOperationalCommandRoute } from "./operational-command-route.js";

const admin = { id: "u1", role: "admin", nome: "Admin" };
const key = "abcdefghijklmnop-1234";
const obras = [{ id: "o1", nome: "Obra 1" }];
const financeiro = { type: OPERATIONAL_COMMAND.MANUAL_RECEIPT_CREATED, idempotencyKey: key, payload: { receipt: { obraId: "o1" } } };
const cadastro = { type: OPERATIONAL_COMMAND.SUPPLIER_SAVED, idempotencyKey: key, payload: {} };
const dreFechado = {
  competencia: "2026-10", status: "fechado",
  snapshot: { canonicalDre: { payload: { lucroLiquido: 10 } } },
};

function setup(overrides = {}) {
  const deps = {
    db: {},
    secret: "s",
    executarComandoOperacionalBloqueado: vi.fn(async () => ({
      kind: "save", basePayload: { obras }, data: { obras }, updatedAt: "t2",
    })),
    salvarComAuditoria: vi.fn(),
    salvarFinanceiroComAuditoria: vi.fn(),
    sincronizarComprasAlteradas: vi.fn(async () => {}),
    sincronizarSolicitacaoCompraAoVivo: vi.fn(),
    sincronizarCotacaoAoVivo: vi.fn(),
    sincronizarPedidoAoVivo: vi.fn(),
    lerLinha: vi.fn(),
    keyForDomain: () => "k",
    linhaEfetivaParaEscrita: domain => domain,
    validarImportacaoAutomatica: vi.fn(),
    indicePerfisMudou: () => false,
    atualizarIndicePerfisSeguro: vi.fn(),
    excludedSections: [],
    hasTransactionalDb: () => true,
    ...overrides,
  };
  return { deps, run: createOperationalCommandRoute(deps) };
}

const call = (run, rawCommand, atual = { obras }) =>
  run({ rawCommand: structuredClone(rawCommand), usuario: admin, atual, updatedAt: "t1", rowVersions: {} });

describe("comando operacional fora do api/data.js", () => {
  it("com conexão direta, todo comando vai para a fila do banco antes do fallback", async () => {
    const { run, deps } = setup();
    expect((await call(run, cadastro)).status).toBe(200);
    expect((await call(run, financeiro)).status).toBe(200);
    const [[geral], [financeira]] = deps.executarComandoOperacionalBloqueado.mock.calls;
    expect(geral).toMatchObject({ financial: false, protectClosedDre: false, interSync: false });
    expect(financeira).toMatchObject({ financial: true, protectClosedDre: true });
    expect(deps.salvarComAuditoria).not.toHaveBeenCalled();
    expect(deps.salvarFinanceiroComAuditoria).not.toHaveBeenCalled();
    expect(deps.lerLinha).not.toHaveBeenCalled();
    expect(deps.sincronizarComprasAlteradas).toHaveBeenCalledTimes(2);
  });

  it("repassa o erro da fila com código e mudanças no DRE fechado", async () => {
    const { run } = setup({
      executarComandoOperacionalBloqueado: async () => ({
        kind: "error", status: 409, error: "fechado", code: "CLOSED_DRE_IMMUTABLE", closedDreChanges: [{ competencia: "2026-10" }],
      }),
    });
    expect(await call(run, financeiro)).toEqual({
      status: 409,
      json: { error: "fechado", reason: "fechado", code: "CLOSED_DRE_IMMUTABLE", closedDreChanges: [{ competencia: "2026-10" }] },
    });
  });

  it("sem conexão direta, comando financeiro com competência fechada falha fechado sem gravar", async () => {
    const { run, deps } = setup({ hasTransactionalDb: () => false });
    const res = await call(run, financeiro, { obras, fechamentosFinanceiros: [dreFechado] });
    expect(res.status).toBe(503);
    expect(res.json.code).toBe("CLOSED_DRE_TRANSACTION_REQUIRED");
    expect(deps.executarComandoOperacionalBloqueado).not.toHaveBeenCalled();
    expect(deps.salvarFinanceiroComAuditoria).not.toHaveBeenCalled();
    expect(deps.salvarComAuditoria).not.toHaveBeenCalled();
  });

  it("recusa perfil sem permissão e chave idempotente inválida antes de qualquer gravação", async () => {
    const { run, deps } = setup();
    const semPermissao = await run({ rawCommand: structuredClone(financeiro), usuario: { id: "u2", role: "almoxarife" }, atual: { obras }, updatedAt: "t1", rowVersions: {} });
    expect(semPermissao.status).toBe(403);
    const chave = await call(run, { ...cadastro, idempotencyKey: "curta" });
    expect(chave.status).toBe(400);
    expect(deps.executarComandoOperacionalBloqueado).not.toHaveBeenCalled();
  });

  it("sem conexão direta, o perfil do comando vem do usuário autenticado, nunca do navegador", async () => {
    const { run } = setup({ hasTransactionalDb: () => false });
    const forjado = { ...cadastro, actorId: "outro", actorRole: "admin", actorObraId: "", actorName: "Forjado" };
    const usuario = { id: "u9", role: "compras", obraId: "", nome: "Compras" };
    const res = await run({ rawCommand: forjado, usuario, atual: { obras }, updatedAt: "t1", rowVersions: {} });
    expect(res).toEqual({ status: 409, json: { conflict: true, reason: "conflito de teste", currentUpdatedAt: "t1" } });
    expect(applyOperationalCommand.mock.calls.at(-1)[1]).toMatchObject({ actorId: "u9", actorRole: "compras", actorName: "Compras" });
  });
});
