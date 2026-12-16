import { describe, it, expect, vi } from "vitest";
import { carregamentoUnico } from "./carregamento-unico.js";

describe("recursos nativos compartilhados entre remontagens", () => {
  it("compartilha carga concorrente e reutiliza o mesmo recurso depois de pronta", async () => {
    const recurso = {};
    const carregar = vi.fn(async () => recurso);
    const obter = carregamentoUnico(carregar);
    const resultados = await Promise.all(Array.from({ length: 8 }, () => obter()));
    expect(resultados.every(r => r === recurso)).toBe(true);
    expect(await obter()).toBe(recurso);
    expect(carregar).toHaveBeenCalledTimes(1);
  });
  it("permite nova tentativa após falha sem duplicar cargas em andamento", async () => {
    const carregar = vi.fn().mockRejectedValueOnce(new Error("falhou")).mockResolvedValue({});
    const obter = carregamentoUnico(carregar);
    const falhas = await Promise.allSettled([obter(), obter()]);
    expect(falhas.every(r => r.status === "rejected")).toBe(true);
    expect(carregar).toHaveBeenCalledTimes(1);
    await obter();
    await obter();
    expect(carregar).toHaveBeenCalledTimes(2);
  });
});
