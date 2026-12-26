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
  const visiveis = grupos.slice(0, 3).map(grupo => ({ ...grupo, nome:nome(grupo) }));
  const resto = grupos.length > 3 ? " · outros" : "";
  if (grupos.length === 1 && grupos[0].value > 0) return `Custo do período: todo em ${visiveis[0].nome}`;
  // Grupo negativo (transferência líquida enviada) ou total não positivo faz percentual passar de 100%
  // ou perder sentido: mostra os valores em reais.
  const negativo = grupos.some(grupo => grupo.value < 0);
  if (negativo || total <= 0) {
    return `Custo do período: ${visiveis.map(grupo => `${grupo.nome} ${fmt(grupo.value)}`).join(" · ")}${resto}${negativo ? " · inclui transferência líquida negativa" : ""}`;
  }
  return `Custo do período: ${visiveis.map(grupo => `${grupo.nome} ${pct1(grupo.value / total * 100)}`).join(" · ")}${resto}`;
};
