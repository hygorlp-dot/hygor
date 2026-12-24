import { describe, expect, it } from "vitest";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import {
  INTERNAL_RENTAL_MONTH, INTERNAL_RENTAL_YEAR, internalRentalExpected, internalRentalScenario,
} from "../src/fixtures/internal-rental-scenario.js";

// Mesmo cenário e valores de src/domains/dre/internal-rental.test.js: a DRE da
// empresa, o consolidado do DRE por obra e a obra usam a mesma base da locação.
describe("DRE do servidor — locação interna (frota própria em obra própria)", () => {
  it.each([
    ["sem recebimento", false, internalRentalExpected.semRecebimento],
    ["com recebimento de R$ 3.100 no mês", true, internalRentalExpected.comRecebimento],
  ])("%s: DRE empresa, consolidado e obra fecham no mesmo resultado", (_nome, received, esperado) => {
    const year = INTERNAL_RENTAL_YEAR, month = INTERNAL_RENTAL_MONTH;
    const [empresa, consolidado, obra] = buildRequestedDreProjectionRows(internalRentalScenario({ received }), [
      { year, month, scope: "company_dre" },
      { year, month, scope: "empresa" },
      { year, month, scope: "obra-1" },
    ]).map(row => row.payload);
    expect(obra).toMatchObject({ equipCost: esperado.custoLocacaoObra, totalCustos: esperado.custoLocacaoObra });
    expect(consolidado).toMatchObject({
      equipReceita: esperado.receitaLocacao, equipCostObras: esperado.custoLocacaoObra,
      faturamento: esperado.receitaLocacao, totalCustos: esperado.custoLocacaoObra, lucroBruto: esperado.resultado,
    });
    expect(empresa).toMatchObject({
      receitaLocacoes: esperado.receitaLocacao, faturamentoTotal: esperado.receitaLocacao,
      totalCSP: esperado.custoLocacaoObra, lucroBruto: esperado.resultado, lucroLiquido: esperado.resultado,
    });
  });
});
