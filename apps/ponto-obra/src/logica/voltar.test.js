import { describe, expect, it } from "vitest";
import { acaoDoVoltar } from "./voltar.js";

describe("botão voltar do Android", () => {
  it("na tela de ponto não fecha o aplicativo", () => {
    expect(acaoDoVoltar({ fase: "ponto" })).toBe("ficar");
  });

  it("no modo Encarregado: subtela volta ao menu; menu e entrada por PIN voltam ao ponto", () => {
    expect(acaoDoVoltar({ fase: "encarregado", autenticado: true, tela: "diagnostico" })).toBe("menu");
    expect(acaoDoVoltar({ fase: "encarregado", autenticado: true, tela: "manual" })).toBe("menu");
    expect(acaoDoVoltar({ fase: "encarregado", autenticado: true, tela: "menu" })).toBe("ponto");
    // Antes do PIN não há subtela a preservar, mesmo que o estado diga outra coisa.
    expect(acaoDoVoltar({ fase: "encarregado", autenticado: false, tela: "cadastro" })).toBe("ponto");
  });

  it("fora do terminal vale o padrão do Android, para ninguém ficar preso", () => {
    for (const fase of ["parear", "erro", "carregando", "revogado", undefined]) expect(acaoDoVoltar({ fase })).toBe("sair");
  });
});
