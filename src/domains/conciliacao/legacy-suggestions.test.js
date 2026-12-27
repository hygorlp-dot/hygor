import { describe, expect, it } from "vitest";
import {
  chaveTransacao, diasEntre, parseBRConc, periodoPontoDaTransacao, semAcentoConc,
  somaRateios, sugerirMedicoes, sugerirPagamentoMaoObra, valorEsperadoPonto,
} from "./legacy-suggestions.js";
import { getQ } from "../ponto/attendance-engine.js";
import { yearTurnFortnightExpected, yearTurnFortnightScenario } from "../../fixtures/year-turn-fortnight.js";

describe("conversões do extrato", () => {
  it("lê valores no formato brasileiro, inclusive negativos entre parênteses", () => {
    expect(parseBRConc("1.234,56")).toBe(1234.56);
    expect(parseBRConc("(1.234,56)")).toBe(-1234.56);
    expect(parseBRConc("-10,5")).toBe(-10.5);
    expect(parseBRConc(42)).toBe(42);
    expect(parseBRConc("")).toBe(0);
    expect(parseBRConc("abc")).toBe(0);
  });

  it("deduplica pelo FITID e, sem ele, pela impressão digital da linha", () => {
    expect(chaveTransacao({ fitid: "X1", data: "2026-12-01", valor: 10, descricao: "a" })).toBe("fit:X1");
    expect(chaveTransacao({ data: "2026-12-01", valor: 10, descricao: "PIX Recebido" }))
      .toBe("h:2026-12-01|10.00|pix recebido");
  });

  it("soma rateios e mede distância em dias", () => {
    expect(somaRateios([{ valor: "10.5" }, { valor: 4.5 }, {}])).toBe(15);
    expect(somaRateios(null)).toBe(0);
    expect(diasEntre("2026-12-01", "2026-12-11")).toBe(10);
    expect(diasEntre("", "2026-12-11")).toBe(999);
    expect(semAcentoConc("Conciliação")).toBe("conciliacao");
  });
});

describe("sugestão de medição para uma entrada", () => {
  const data = {
    obras: [{ id: "o1", name: "Residencial Aurora", engineer: "Carlos Lima" }],
    medicoes: [
      { id: "m1", obraId: "o1", valorPrevisto: 1000, dataVencimento: "2026-12-10" },
      { id: "m2", obraId: "o1", valorPrevisto: 500, dataVencimento: "2026-06-01" },
    ],
  };

  it("ordena candidatas por valor, vencimento e nome citado", () => {
    // Cliente e obra são reconhecidos pela primeira palavra do nome.
    const [primeira] = sugerirMedicoes({ valor: 1000, data: "2026-12-11", descricao: "TED CARLOS RESIDENCIAL" }, data);
    expect(primeira.m.id).toBe("m1");
    expect(primeira.motivos).toEqual(expect.arrayContaining(["valor exato", "1d do vencimento", "cliente na descrição", "obra na descrição"]));
    const [semObra] = sugerirMedicoes({ valor: 1000, data: "2026-12-11", descricao: "TED AURORA" }, data);
    expect(semObra.motivos).not.toContain("obra na descrição");
    expect(primeira.parcial).toBe(false);
  });

  it("aceita pagamento parcial e recusa recebimento acima do previsto", () => {
    const [parcial] = sugerirMedicoes({ valor: 800, data: "2026-12-10", descricao: "aurora" }, data);
    expect(parcial.m.id).toBe("m1");
    expect(parcial.parcial).toBe(true);
    expect(sugerirMedicoes({ valor: 5000, data: "2026-12-10", descricao: "" }, data)).toEqual([]);
  });

  it("ignora saídas e medições já recebidas", () => {
    expect(sugerirMedicoes({ valor: -1000, data: "2026-12-10", descricao: "" }, data)).toEqual([]);
    const recebida = { ...data, medicoes: [{ ...data.medicoes[0], recebimentos: [{ valor: 1000, data: "2026-12-09" }] }] };
    expect(sugerirMedicoes({ valor: 1000, data: "2026-12-10", descricao: "aurora" }, recebida)).toEqual([]);
  });
});

describe("conciliação de mão de obra pelo ponto", () => {
  const days = ["2026-12-01", "2026-12-02", "2026-12-03"];
  const emp = { id: "e1", name: "Iveson Alves Souza", dailyRate: 200, vtDaily: 10, vrDaily: 20, pixHolder: "Maria Clara Souza", pixKey: "maria@pix.com" };
  const data = {
    employees: [emp],
    attendance: { e1: { "2026-12-01": { status: "P" }, "2026-12-02": { status: "M" }, "2026-12-03": { status: "F" } } },
  };

  it("calcula o valor esperado com diária inteira, meia diária e benefícios", () => {
    expect(valorEsperadoPonto(data, emp, days)).toEqual({ bruto: 300, beneficios: 45, total: 345, diasP: 1, diasM: 1 });
    expect(valorEsperadoPonto(data, { ...emp, startDate: "2026-12-02" }, days).diasP).toBe(0);
  });

  it("sugere o funcionário quando nome e valor batem com o ponto", () => {
    const [c] = sugerirPagamentoMaoObra({ valor: -345, descricao: "PIX ENVIADO IVESON ALVES" }, data, days);
    expect(c.emp.id).toBe("e1");
    expect(c.divergencia).toBe(0);
    expect(c.diasTrabalhados).toBe(1.5);
    expect(c.pagoATerceiro).toBe(false);
  });

  it("marca pagamento ao titular do PIX e a divergência de valor", () => {
    const [c] = sugerirPagamentoMaoObra({ valor: -400, descricao: "PIX ENVIADO MARIA CLARA SOUZA maria@pix.com" }, data, days);
    expect(c.pagoATerceiro).toBe(true);
    expect(c.divergencia).toBe(55);
    expect(c.motivos).toContain("chave PIX na descricao");
  });

  it("não sugere sem nome no extrato nem para entradas", () => {
    expect(sugerirPagamentoMaoObra({ valor: -345, descricao: "PIX ENVIADO 345" }, data, days)).toEqual([]);
    expect(sugerirPagamentoMaoObra({ valor: 345, descricao: "IVESON ALVES" }, data, days)).toEqual([]);
  });
});

describe("quinzena de referência do pagamento", () => {
  it("usa a 2ª quinzena anterior no início do mês e a corrente depois", () => {
    const inicio = periodoPontoDaTransacao("2026-01-05");
    expect(inicio.days[0].startsWith("2025-12")).toBe(true);
    const meio = periodoPontoDaTransacao("2026-03-15");
    expect(meio.days.every(d => d.startsWith("2026-03"))).toBe(true);
    expect(meio.periodoPonto).toMatch(/ a /);
    const fim = periodoPontoDaTransacao("2026-03-25");
    expect(fim.days).not.toEqual(meio.days);
  });
});

// Mesmo cenário e valores da Folha, do motor e do DRE do servidor.
describe("sugestão de pagamento na 2ª quinzena de dezembro", () => {
  const data = yearTurnFortnightScenario();
  const days = getQ(2026, 11).q2;                                  // 21/12/2026 a 05/01/2027
  it("o valor esperado inclui o feriado de 01/01 do ano seguinte", () => {
    expect(valorEsperadoPonto(data, data.employees[0], days)).toMatchObject({ bruto:yearTurnFortnightExpected.fortnight, total:500, diasP:3 });
  });
  it("o PIX de R$ 500 da folha casa com o ponto, sem acusar diferença", () => {
    const [c] = sugerirPagamentoMaoObra({ valor:-500, descricao:"PIX ENVIADO ANA DIARISTA" }, data, days);
    expect(c).toMatchObject({ esperado:500, pago:500, divergencia:0 });
    expect(c.motivos).toContain("valor exato do ponto");
  });
});
