import { describe, expect, it } from "vitest";
import { createExecutiveSummaryEngine } from "./executive-summary.js";
import { calcDREConsolidado, calcDREObra } from "../financeiro/legacy-calculations.js";
import {
  INTERNAL_RENTAL_MONTH, INTERNAL_RENTAL_YEAR, internalRentalExpected, internalRentalScenario,
} from "../../fixtures/internal-rental-scenario.js";

// Mesmo cenário e valores de src/domains/dre/internal-rental.test.js e
// server/dre-internal-rental.test.js, com o mesmo motor que o Dashboard usa.
describe("Dashboard — locação interna (frota própria em obra própria)", () => {
  const { calcResumoExecutivo } = createExecutiveSummaryEngine({
    calcDREObra, calcDREConsolidado, today: () => "2026-07-31",
    colors: { red: "red", orange: "orange", green: "green" },
  });

  it.each([
    ["sem recebimento", false, internalRentalExpected.semRecebimento],
    ["com recebimento de R$ 3.100 no mês", true, internalRentalExpected.comRecebimento],
  ])("%s: resultado do mês igual à DRE da empresa", (_nome, received, esperado) => {
    const resumo = calcResumoExecutivo(internalRentalScenario({ received }), INTERNAL_RENTAL_YEAR, INTERNAL_RENTAL_MONTH);
    expect(resumo.dre).toMatchObject({
      faturamento: esperado.receitaLocacao,
      totalCustos: esperado.custoLocacaoObra,
      lucroBruto: esperado.resultado,
    });
    expect(resumo.obras[0].custoMes).toBe(esperado.custoLocacaoObra);
  });
});
