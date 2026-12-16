import { afterEach, describe, expect, it, vi } from "vitest";
import { legacySaveResponder } from "./legacy-save-contract.js";

const resposta = () => { const res = { codigo: 0, corpo: null, status(c) { res.codigo = c; return res; }, json(b) { res.corpo = b; return b; } }; return res; };
afterEach(() => vi.restoreAllMocks());

describe("registro do salvamento recusado", () => {
  it("registra status, código, motivo e seções em conflito, sem o conteúdo gravado", () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = resposta();
    legacySaveResponder(res)(409, { conflict: true, error: "Outro operador alterou o mesmo registro.", conflicts: [{ section: "obras", id: "obra-1" }, { section: "obras", id: "obra-2" }], currentData: { obras: [{ id: "obra-1", cpf: "segredo" }] } });
    expect(res.codigo).toBe(409);
    expect(aviso).toHaveBeenCalledTimes(1);
    const registro = JSON.parse(aviso.mock.calls[0][1]);
    expect(registro).toEqual({ status: 409, code: "", motivo: "Outro operador alterou o mesmo registro.", secoes: ["obras"] });
    expect(aviso.mock.calls[0][1]).not.toContain("segredo");
  });
  it("não registra salvamento aceito", () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    legacySaveResponder(resposta())(200, { ok: true });
    expect(aviso).not.toHaveBeenCalled();
  });
});
