import { monthName } from "../../legacy/format.js";

const metrics = ["faturamentoTotal", "lucroBruto", "lucroLiquido"];

export function companyDreHistory({year, month, report, currentMonth}) {
  return Array.from({length:6}, (_, index) => {
    const date = new Date(year, month - 5 + index, 1);
    const competence = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const monthLabel = `${monthName(date.getMonth())}/${String(date.getFullYear()).slice(2)}`;
    const selected = index === 5;
    const snapshot = selected ? report?.current : report?.history?.[index];
    const closed = (selected && report?.source === "closed_snapshot") || report?.closedHistory?.includes(competence);
    const available = metrics.every(field => Number.isFinite(snapshot?.[field]));
    const partial = !closed && competence === currentMonth;
    return {
      mes:monthLabel,
      available,
      partial,
      ...Object.fromEntries(metrics.map(field => [field, available ? snapshot[field] : null])),
    };
  });
}
