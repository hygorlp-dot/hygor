import { describe, expect, it, vi } from "vitest";
import { garantirPermissaoGps } from "./permissao-gps.js";

describe("permissão de localização", () => {
  it("já concedida: não abre a tela de permissão", async () => {
    const pedir = vi.fn();
    expect(await garantirPermissaoGps({ consultar: async () => ({ granted: true, canAskAgain: true }), pedir, estado: {} })).toBe(true);
    expect(pedir).not.toHaveBeenCalled();
  });

  it("não concedida: pede uma única vez por sessão, mesmo que o efeito rode várias vezes", async () => {
    const estado = {}, pedir = vi.fn(async () => ({ granted: false }));
    const consultar = async () => ({ granted: false, canAskAgain: true });
    for (let i = 0; i < 20; i++) expect(await garantirPermissaoGps({ consultar, pedir, estado })).toBe(false);
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it("concedida no pedido: devolve true; negada de vez: não pede", async () => {
    expect(await garantirPermissaoGps({ consultar: async () => ({ granted: false, canAskAgain: true }), pedir: async () => ({ granted: true }), estado: {} })).toBe(true);
    const pedir = vi.fn();
    expect(await garantirPermissaoGps({ consultar: async () => ({ granted: false, canAskAgain: false }), pedir, estado: {} })).toBe(false);
    expect(pedir).not.toHaveBeenCalled();
  });
});
