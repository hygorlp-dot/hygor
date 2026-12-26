import { dreCostGroups } from "../../domains/dre/statement-lines.js";
import { CONTRACT_LABELS } from "../../domains/licenciamento/legacy-checklists.js";
import { fmt, pct1 } from "../../legacy/format.js";

// O tipo de contrato não descreve o custo: "Somente mão de obra" ao lado de um custo
// todo de equipamento levava a ler o custo como MO (crítica de 25/12/2026).
// O rótulo diz que é o contrato, e a composição vem das mesmas linhas do demonstrativo.
export const rotuloContrato = tipo => {
  const nome = CONTRACT_LABELS[tipo];
  return nome ? `Contrato: ${nome.charAt(0).toLocaleLowerCase("pt-BR")}${nome.slice(1)}` : "Contrato sem modalidade informada";
};
const GRUPO_CURTO = { mao_obra:"MO própria" };
export const composicaoCustos = dre => {
  const grupos = dreCostGroups(dre).filter(grupo => Math.abs(grupo.value) > 0.004).sort((a, b) => b.value - a.value);
  if (!grupos.length) return "Sem custo no período";
  const total = grupos.reduce((soma, grupo) => soma + grupo.value, 0);
  const nome = grupo => GRUPO_CURTO[grupo.id] || grupo.name;
  if (grupos.length === 1) return `Custo do período: todo em ${nome(grupos[0])}`;
  return `Custo do período: ${grupos.slice(0, 3).map(grupo => `${nome(grupo)} ${total > 0 ? pct1(grupo.value / total * 100) : fmt(grupo.value)}`).join(" · ")}${grupos.length > 3 ? " · outros" : ""}`;
};
