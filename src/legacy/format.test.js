import { describe, expect, it } from "vitest";
import { numeroCodigoArcd, proximoCodigoArcd } from "./format.js";

describe("código interno de insumo e composição", () => {
  it("avança a numeração a cada cadastro novo, lendo o formato que ele mesmo grava", () => {
    const data = { materiais: [] };
    const primeiro = proximoCodigoArcd(data);
    data.materiais.push({ codigo: primeiro });
    const segundo = proximoCodigoArcd(data);
    data.materiais.push({ codigo: segundo });
    expect([primeiro, segundo, proximoCodigoArcd(data)]).toEqual(["MARCELL001", "MARCELL002", "MARCELL003"]);
  });

  it("continua a partir do maior número entre os dois prefixos e as três listas", () => {
    expect(proximoCodigoArcd({
      materiais: [{ codigo: "ARCD007" }, { codigo: "marcell009" }, { codigo: "SINAPI-88316" }, {}],
      composicoes: [{ codigo: "MARCELL012" }],
      composicoesEmpresa: [{ codigo: "ARCD011" }],
    })).toBe("MARCELL013");
    expect(proximoCodigoArcd(null)).toBe("MARCELL001");
  });

  it("reconhece só os formatos internos", () => {
    expect(["ARCD001", "MARCELL120", " marcell5 "].map(numeroCodigoArcd)).toEqual([1, 120, 5]);
    expect(["CP-001", "MARCELL", "XMARCELL1", "", null].map(numeroCodigoArcd)).toEqual([0, 0, 0, 0, 0]);
  });
});
