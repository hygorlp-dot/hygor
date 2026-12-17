import { accountingErpComparisonFromDre } from "../src/domains/financeiro/accounting-indicators.js";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import { closedCompanyDreEntries } from "./financial-closing-read.js";

// Comparação "base contábil × ERP" sobre a DRE oficial da empresa, a mesma do
// DRE empresarial e do DRE anual: competência fechada vale pela fotografia do
// fechamento; competência aberta é calculada pelo motor do servidor
// (company_dre), com os títulos nativos do Financeiro.
//
// `data` precisa ser a base completa do servidor: lerLinha() (core + linhas de
// domínio + ponto das obras) com os custos arquivados. A linha core travada de
// um comando operacional não serve: não tem `attendance`.

const competences = (start, end) => {
  const out = [];
  for (let year = Number(start.slice(0, 4)), month = Number(start.slice(5, 7)) - 1;
    `${year}-${String(month + 1).padStart(2, "0")}` <= end.slice(0, 7);
    month === 11 ? (year++, month = 0) : month++) {
    out.push({ year, month, ym: `${year}-${String(month + 1).padStart(2, "0")}` });
  }
  return out;
};

// Se todas as competências estão fechadas, não é preciso ler os custos
// arquivados do ponto (mesma economia do DRE anual).
export const accountingComparisonOpenCompetences = (data, { start, end }) => {
  const closed = new Set(closedCompanyDreEntries(data).map(item => item.competencia));
  return competences(start, end).filter(item => !closed.has(item.ym)).map(item => item.ym);
};

export const buildAccountingErpComparison = (data, { start, end }, canonical = {}) => {
  const closed = new Map(closedCompanyDreEntries(data).map(item => [item.competencia, item.payload]));
  const months = competences(start, end);
  const live = new Map(buildRequestedDreProjectionRows(
    data,
    months.filter(item => !closed.has(item.ym))
      .map(({ year, month }) => ({ year, month, period: "mes", scope: "company_dre" })),
    canonical.events || [],
  ).map(row => [row.payload.ym, row.payload]));
  return accountingErpComparisonFromDre({
    start, end,
    // Pendência do razão canônico não afeta competência fechada (a fotografia
    // já foi conferida no fechamento).
    issues: months.every(item => closed.has(item.ym)) ? 0 : (canonical.issues || []).length,
    months: months.map(({ ym }) => closed.has(ym)
      ? { ym, source: "fechado", payload: closed.get(ym) }
      : { ym, source: "calculado", payload: live.get(ym) }),
  });
};
