import { describe, expect, test } from "vitest";
import { createDreCalculations } from "./calculations.js";
import { dreCostLines, dreReferenceLines, dreRevenueLines } from "./statement-lines.js";
import { calcEquipCustoObra, calcEquipFaturamentoEmpresa } from "../equipamentos/calculations.js";
import { createFinancialGoldenRules, financialReference } from "../../fixtures/financial-reference.js";
import {
  INTERNAL_RENTAL_MONTH, INTERNAL_RENTAL_YEAR, internalRentalScenario,
} from "../../fixtures/internal-rental-scenario.js";

const soma = linhas => Math.round(linhas.reduce((total, linha) => total + linha.value, 0) * 100) / 100;
const diasDoMes = (y, m) => Array.from({ length: new Date(y, m + 1, 0).getDate() },
  (_, i) => `${y}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
const motor = createDreCalculations({
  getDays: diasDoMes, getQ: (y, m) => ({ q1: diasDoMes(y, m), q2: diasDoMes(y, m) }), monthName: m => String(m + 1),
  calcObraLaborCost: () => ({ laborCost: 0, benefitCost: 0 }), calcEquipCustoObra, calcEquipFaturamentoEmpresa,
});

describe("linhas do demonstrativo do DRE (tela, PDF e Excel)", () => {
  test.each([false, true])("locação interna (recebida=%s): linhas fecham com os totais do consolidado", received => {
    const dre = motor.calcDREConsolidado(internalRentalScenario({ received }), INTERNAL_RENTAL_YEAR, INTERNAL_RENTAL_MONTH);
    const custos = dreCostLines(dre);
    expect(custos.find(linha => linha.key === "equipCost")).toMatchObject({
      label: "(-) Locação de equipamentos nas obras", value: 3100,
    });
    expect(soma(custos)).toBe(dre.totalCustos);
    expect(soma(dreRevenueLines(dre))).toBe(dre.faturamento);
    expect(dreRevenueLines(dre).some(linha => linha.key === "equipReceita")).toBe(received);
    // A obra mostra o mesmo custo de locação na própria linha.
    expect(dreCostLines(dre.obras[0]).find(linha => linha.key === "equipCost")).toMatchObject({
      label: "(-) Locação de equipamentos", value: 3100,
    });
    expect(soma(dreCostLines(dre.obras[0]))).toBe(dre.obras[0].totalCustos);
  });

  test("cenário de referência com despesas e locação externa: obras e consolidado fecham", () => {
    const regras = createFinancialGoldenRules(), { data, year, month } = financialReference;
    const consolidado = regras.calcDREConsolidado(data, year, month);
    expect(soma(dreRevenueLines(consolidado))).toBe(consolidado.faturamento);
    expect(soma(dreCostLines(consolidado))).toBe(consolidado.totalCustos);
    for (const obra of consolidado.obras) {
      expect(soma(dreRevenueLines(obra))).toBe(obra.faturamento);
      expect(soma(dreCostLines(obra))).toBe(obra.totalCustos);
    }
  });

  test("despesa da empresa e material enviado: sinal e referência não distorcem a soma", () => {
    const linhas = dreCostLines({ faturamentoObras: 0, transferCost: -50, custosCorporativos: 20, totalCustos: -30 });
    expect(linhas.find(linha => linha.key === "transferCost")).toMatchObject({ label: "(+) Material enviado a outra obra", value: -50, display: 50 });
    expect(soma(linhas)).toBe(-30);
    expect(dreReferenceLines({ tercEmpresaObras: 40 })).toHaveLength(1);
    expect(dreReferenceLines({ tercEmpresaObra: 0 })).toHaveLength(0);
  });
});
