import { describe, expect, it } from "vitest";
import { deveBuscarAlteracoesDeOutros } from "./remote-refresh.js";

describe("busca das alterações salvas por outras pessoas", () => {
  it("busca quando os dados da empresa mudaram e nada do usuário está em andamento", () => {
    expect(deveBuscarAlteracoesDeOutros({ vista: "2026-12-16T13:00:00Z", recebida: "2026-12-16T13:01:00Z", ocupado: false })).toBe(true);
  });
  it("não busca com edição do usuário em andamento, para não apagar o que ele digita", () => {
    expect(deveBuscarAlteracoesDeOutros({ vista: "2026-12-16T13:00:00Z", recebida: "2026-12-16T13:01:00Z", ocupado: true })).toBe(false);
  });
  it("não busca quando nada mudou", () => {
    expect(deveBuscarAlteracoesDeOutros({ vista: "2026-12-16T13:00:00Z", recebida: "2026-12-16T13:00:00Z", ocupado: false })).toBe(false);
  });
  it("sem referência anterior ou sem versão informada, não busca", () => {
    expect(deveBuscarAlteracoesDeOutros({ vista: null, recebida: "2026-12-16T13:00:00Z", ocupado: false })).toBe(false);
    expect(deveBuscarAlteracoesDeOutros({ vista: "2026-12-16T13:00:00Z", recebida: null, ocupado: false })).toBe(false);
  });
});
