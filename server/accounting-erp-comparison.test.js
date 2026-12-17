import { describe, expect, it } from "vitest";
import { data as fixture } from "../scripts/fixtures/accounting-data.mjs";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import { accountingComparisonOpenCompetences, buildAccountingErpComparison } from "./accounting-erp-comparison.js";

const outubro = { start: "2026-10-01", end: "2026-10-31" };
const dreDaEmpresa = (data, year, month) => buildRequestedDreProjectionRows(data,
  [{ year, month, period: "mes", scope: "company_dre" }])[0].payload;
const fechado = (ym, payload) => ({ id: `fech-${ym}`, status: "fechado", competencia: ym, fechadoEm: "2026-11-01T00:00:00Z",
  snapshot: { canonicalDre: { sourceId: `${ym}:mes:company_dre`, payload } } });

describe("comparação contábil sobre a DRE da empresa (servidor)", () => {
  it("usa o lucro líquido da DRE da empresa, com a mão de obra do ponto", () => {
    const data = structuredClone(fixture);
    const dre = dreDaEmpresa(data, 2026, 9);
    expect(dre.laborTotal).toBeGreaterThan(0);
    const comparison = buildAccountingErpComparison(data, outubro);
    expect(comparison).toMatchObject({ result: Math.round(dre.lucroLiquido * 100), revenue: Math.round(dre.faturamentoTotal * 100), closedMonths: 0 });
    // A linha core travada, sem o ponto das obras, daria outro resultado.
    const { attendance: _ponto, ...semPonto } = data;
    expect(buildAccountingErpComparison(semPonto, outubro).result).not.toBe(comparison.result);
  });

  it("competência fechada vale pela fotografia do fechamento, como no DRE anual", () => {
    const data = structuredClone(fixture);
    data.fechamentosFinanceiros = [fechado("2026-10", { faturamentoTotal: 1000, totalCSP: 400, totalDespOp: 100, lucroLiquido: 432.1 })];
    expect(accountingComparisonOpenCompetences(data, outubro)).toEqual([]);
    // Pendência do razão canônico não pesa sobre competência já fechada.
    expect(buildAccountingErpComparison(data, outubro, { events: [], issues: [{ id: "x" }] }))
      .toMatchObject({ result: 43210, closedMonths: 1, issues: 0, months: [{ ym: "2026-10", source: "fechado" }] });
  });

  it("soma os meses do período, inclusive na virada do ano, e conta pendências do razão canônico", () => {
    const data = structuredClone(fixture);
    data.fechamentosFinanceiros = [fechado("2025-12", { lucroLiquido: 10 })];
    const comparison = buildAccountingErpComparison(data, { start: "2025-12-01", end: "2026-02-28" }, { events: [], issues: [{ id: "x" }] });
    expect(comparison.months.map(row => [row.ym, row.source])).toEqual([["2025-12", "fechado"], ["2026-01", "calculado"], ["2026-02", "calculado"]]);
    expect(accountingComparisonOpenCompetences(data, { start: "2025-12-01", end: "2026-02-28" })).toEqual(["2026-01", "2026-02"]);
    expect(comparison.result).toBe(1000 + comparison.months.slice(1).reduce((sum, row) => sum + row.result, 0));
    expect(comparison.issues).toBe(1);
  });
});
