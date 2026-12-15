import { describe, expect, it } from "vitest";
import { migrarCodigosInternos } from "./internal-codes.js";

const comp = codigo => ({ codigo });

describe("códigos internos de composição na carga", () => {
  it("preserva códigos já gravados nos dois prefixos e é estável ao recarregar", () => {
    const dados = { materiais: [comp("ARCD001")], composicoesEmpresa: [comp("MARCELL007"), comp("ARCD003"), comp("marcell002")], composicoes: [comp("MARCELL010")] };
    const primeira = migrarCodigosInternos(dados);
    expect(primeira.codigosEmpresa).toEqual(["MARCELL007", "ARCD003", "MARCELL002"]);
    expect(primeira.codigosEstoque).toEqual(["MARCELL010"]);
    const recarga = migrarCodigosInternos({ ...dados, composicoesEmpresa: primeira.codigosEmpresa.map(comp), composicoes: primeira.codigosEstoque.map(comp) });
    expect(recarga.codigosEmpresa).toEqual(primeira.codigosEmpresa);
  });

  it("excluir uma composição não desloca o código das seguintes", () => {
    const antes = migrarCodigosInternos({ composicoesEmpresa: [comp("MARCELL001"), comp("MARCELL002"), comp("MARCELL003")] });
    const depois = migrarCodigosInternos({ composicoesEmpresa: [comp("MARCELL001"), comp("MARCELL003")] });
    expect(antes.codigosEmpresa).toEqual(["MARCELL001", "MARCELL002", "MARCELL003"]);
    expect(depois.codigosEmpresa).toEqual(["MARCELL001", "MARCELL003"]);
    expect(depois.resolver("MARCELL003")).toBe("MARCELL003");
  });

  it("dá código novo a quem não tem código interno ou repete outro, sem colidir com insumo", () => {
    const { codigosEmpresa, resolver } = migrarCodigosInternos({
      materiais: [comp("MARCELL001"), comp("ARCD002")],
      composicoesEmpresa: [comp("CP-001"), comp("MARCELL005"), comp("MARCELL005"), comp("")],
    });
    expect(codigosEmpresa).toEqual(["MARCELL002", "MARCELL005", "MARCELL003", "MARCELL004"]);
    expect(new Set(codigosEmpresa).size).toBe(4);
    expect(resolver("cp-001")).toBe("MARCELL002");
  });

  it("referência gravada pela posição (regra antiga) continua apontando para a mesma composição", () => {
    // Composição gravada como MARCELL051; a regra antiga a mostrava como MARCELL002 (2ª posição)
    // e um orçamento salvo nesse intervalo guardou MARCELL002.
    const { codigosEmpresa, resolver } = migrarCodigosInternos({
      materiais: Array.from({ length: 50 }, (_, i) => comp(`ARCD${String(i + 1).padStart(3, "0")}`)),
      composicoesEmpresa: [comp("ARCD060"), comp("MARCELL051")],
    });
    expect(codigosEmpresa).toEqual(["ARCD060", "MARCELL051"]);
    expect(resolver("MARCELL001")).toBe("MARCELL051");
    expect(resolver("MARCELL051")).toBe("MARCELL051");
    expect(resolver("ARCD060")).toBe("ARCD060");
  });

  it("composição legada nunca regravada: a referência pelo código que a regra antiga dava resolve para o código novo", () => {
    const { codigosEmpresa, resolver } = migrarCodigosInternos({ materiais: [comp("MARCELL001")], composicoesEmpresa: [comp("CP-001")] });
    expect(codigosEmpresa).toEqual(["MARCELL002"]);
    expect(resolver("MARCELL001")).toBe("MARCELL002");
    expect(resolver("CP-001")).toBe("MARCELL002");
  });

  it("código gravado vence a leitura pela posição, e referência desconhecida fica como está", () => {
    const { resolver } = migrarCodigosInternos({ composicoesEmpresa: [comp("MARCELL002"), comp("MARCELL001")] });
    expect(resolver("MARCELL001")).toBe("MARCELL001");
    expect(resolver("MARCELL002")).toBe("MARCELL002");
    expect(resolver("sinapi-88316")).toBe("SINAPI-88316");
    expect(migrarCodigosInternos().codigosEmpresa).toEqual([]);
  });
});
