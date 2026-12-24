import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import DreDistribuicaoCustosChart from "./DreDistribuicaoCustosChart.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, host;
const render = dre => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<DreDistribuicaoCustosChart dre={dre}/>));
  return host.textContent;
};
afterEach(() => { act(() => root?.unmount()); host?.remove(); });

const consolidado = valores => ({ faturamentoObras: 0, laborCost: 0, benefitCost: 0, tercCost: 0, rescTotal: 0, outrasTotal: 0, ...valores });

describe("distribuição de custos do DRE", () => {
  it("custo só de locação de equipamentos não aparece como 'nenhum custo'", () => {
    const texto = render(consolidado({ equipCostObras: 3100, totalCustos: 3100 }));
    expect(texto).toContain("Todo o custo do período está em Equipamentos");
    expect(texto).not.toContain("Nenhum custo lançado");
  });

  it("materiais por nota e transferência entram no grupo Materiais", () => {
    const texto = render(consolidado({ comprasCost: 500, transferCost: 200, totalCustos: 700 }));
    expect(texto).toContain("Todo o custo do período está em Materiais");
  });

  it("sem custo nenhum mostra o estado vazio", () => {
    expect(render(consolidado({ totalCustos: 0 }))).toContain("Nenhum custo lançado no período.");
  });
});
