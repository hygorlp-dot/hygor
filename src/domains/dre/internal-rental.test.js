import { describe, expect, test } from "vitest";
import { createDreCalculations } from "./calculations.js";
import { calcEquipCustoObra, calcEquipFaturamentoEmpresa } from "../equipamentos/calculations.js";
import {
  INTERNAL_RENTAL_MONTH, INTERNAL_RENTAL_YEAR, internalRentalExpected, internalRentalScenario,
} from "../../fixtures/internal-rental-scenario.js";

// Mesmo cenário e valores de server/dre-internal-rental.test.js e
// src/domains/controladoria/executive-summary-internal-rental.test.js.
const diasDoMes = (y, m) => Array.from({ length: new Date(y, m + 1, 0).getDate() },
  (_, i) => `${y}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
const motor = createDreCalculations({
  getDays: diasDoMes,
  getQ: (y, m) => ({ q1: diasDoMes(y, m).slice(0, 15), q2: diasDoMes(y, m).slice(15) }),
  monthName: m => String(m + 1),
  calcObraLaborCost: () => ({ laborCost: 0, benefitCost: 0 }),
  calcEquipCustoObra,
  calcEquipFaturamentoEmpresa,
});

describe("locação interna (frota própria em obra própria) no consolidado", () => {
  test.each([
    ["sem recebimento", false, internalRentalExpected.semRecebimento],
    ["com recebimento de R$ 3.100 no mês", true, internalRentalExpected.comRecebimento],
  ])("%s: receita pelo recebido, custo na obra, sem eliminação", (_nome, received, esperado) => {
    const data = internalRentalScenario({ received });
    const dre = motor.calcDREConsolidado(data, INTERNAL_RENTAL_YEAR, INTERNAL_RENTAL_MONTH);
    expect(dre.obras[0].equipCost).toBe(esperado.custoLocacaoObra);
    expect(dre).toMatchObject({
      equipReceita: esperado.receitaLocacao,
      equipCostObras: esperado.custoLocacaoObra,
      equipCustoEmpresa: 0,
      faturamentoObras: 0,
      faturamento: esperado.receitaLocacao,
      totalCustos: esperado.custoLocacaoObra,
      lucroBruto: esperado.resultado,
    });
    // A locação calculada pelo uso fica só como referência.
    expect(dre.equipReceitaCompetencia).toBe(3100);
    expect(dre.reconciliation).toMatchObject({ eliminacoesInternas: 0, diferencaCents: 0 });
  });
});
