import { describe, expect, it } from "vitest";
import { findRequestedMaterial } from "./request-material-match.js";

const catalogo = [
  { id: "m1", codigo: "MARCELL001", descricao: "PLACA ACM", unidade: "un" },
  { id: "m2", codigo: "00001379", fonteRef: "SINAPI", descricao: "CIMENTO PORTLAND", unidade: "KG" },
];

describe("vínculo do item da solicitação com o catálogo", () => {
  it("usa o id quando o insumo continua no catálogo", () => {
    expect(findRequestedMaterial({ materialId: "m1", descricaoRef: "outro nome" }, catalogo)?.id).toBe("m1");
  });
  it("recupera pelo código e fonte quando o id não existe mais", () => {
    expect(findRequestedMaterial({ materialId: "antigo", codigoRef: "marcell001", fonteRef: "PRÓPRIO" }, catalogo)?.id).toBe("m1");
    expect(findRequestedMaterial({ codigoRef: "00001379", fonteRef: "ORSE" }, catalogo)).toBeUndefined();
  });
  it("recupera pela descrição e unidade exatas, sem aceitar semelhança", () => {
    expect(findRequestedMaterial({ descricaoRef: "  placa   acm ", unidadeRef: "UN" }, catalogo)?.id).toBe("m1");
    expect(findRequestedMaterial({ descricaoRef: "PLACA ACM 3MM", unidadeRef: "UN" }, catalogo)).toBeUndefined();
    expect(findRequestedMaterial({ descricaoRef: "PLACA ACM", unidadeRef: "M2" }, catalogo)).toBeUndefined();
  });
  it("não vincula item sem código nem descrição", () => {
    expect(findRequestedMaterial({ materialId: "", descricaoRef: "" }, [{ id: "x", descricao: "", unidade: "UN" }])).toBeUndefined();
  });
});
