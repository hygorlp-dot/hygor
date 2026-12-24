import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Equipamentos from "./EquipamentosView.jsx";

// Frota da crítica de 24/12/2026: betoneira própria com 2 unidades, 1 locada o mês todo.
const data = () => ({
  obras: [{ id: "obra-a", name: "Residencial Alameda", status: "active" }],
  equipamentos: [{ id: "eq-b", nome: "Betoneira QA", patrimonio: "EQ-QA", ativo: true, status: "disponivel", quantidadeTotal: 2, tarifas: { dia: 100 } }],
  locacoesEquip: [{ id: "loc-1", equipamentoId: "eq-b", obraId: "obra-a", inicio: "2026-09-01", fim: "", quantidade: 1, status: "ativa", lifecycleState: "active", tarifas: { dia: 100 } }],
  manutencoesEquip: [],
});

const mounted = [];
function render(props = {}) {
  const container = document.createElement("div");
  container.className = "arcd-main";
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<Equipamentos data={data()} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role: "admin" }} dispatchCommand={vi.fn()} {...props} />));
  mounted.push({ root, container });
  return container;
}
const norm = text => String(text || "").replace(/\s+/g, " ").trim();
const kpi = (root, label) => [...root.querySelectorAll(".mrc-kpi-strip__item")].find(item => norm(item.querySelector("dt")?.textContent).startsWith(label));
const monthSelects = root => [...root.querySelectorAll("label")].filter(label => /^(Mês|Período de referência)$/.test(norm(label.textContent)));

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-24T12:00:00")); });
afterEach(() => {
  while (mounted.length) { const { root, container } = mounted.pop(); act(() => root.unmount()); container.remove(); }
  vi.useRealTimers();
});

describe("Central de locação (EQ-1, EQ-2, EQ-3)", () => {
  it("um seletor de mês só e uma faixa única com ocupação por unidade", () => {
    const root = render({ contexto: "financeiro" });
    expect(monthSelects(root)).toHaveLength(1);
    expect(root.querySelectorAll(".mrc-kpi-strip")).toHaveLength(1);
    expect(root.querySelectorAll(".mrc-kpi-strip__item")).toHaveLength(4);
    expect(norm(kpi(root, "Ocupação no mês").querySelector(".mrc-kpi__value").textContent)).toBe("50%");
    expect(norm(kpi(root, "Em uso no pico").querySelector(".mrc-kpi__value").textContent)).toBe("1 de 2 un.");
  });

  it("receita não é chamada de lucro nem de resultado; o mesmo valor aparece com um nome só", () => {
    const root = render({ contexto: "financeiro" });
    const text = norm(root.textContent);
    expect(text).not.toMatch(/Lucro/);
    expect(text).not.toMatch(/\(ões\)|\(s\)/);
    expect(norm(kpi(root, "Receita de locação (pelo uso)").querySelector(".mrc-kpi__value").textContent)).toBe("R$ 3.100,00");
    const labelsWith3100 = [...root.querySelectorAll(".mrc-kpi-strip__item")].filter(item => norm(item.querySelector(".mrc-kpi__value").textContent) === "R$ 3.100,00");
    expect(labelsWith3100).toHaveLength(1);
    expect(root.querySelector('[aria-label="Como ler: Receita de locação (pelo uso)"]')).not.toBeNull();
  });

  it("uma ação principal no cabeçalho; cadastros no menu", () => {
    const root = render({ contexto: "financeiro" });
    const hero = root.querySelector(".page-hero, header") || root;
    const visibleButtons = [...hero.querySelectorAll("button")].filter(button => !button.closest(".record-more") && /Nova locação|Novo cliente|Novo equipamento|Proprietários|Reservar/.test(button.textContent));
    expect(visibleButtons.map(button => norm(button.textContent))).toEqual(["Nova locação", "Reservar ou bloquear"]);
    expect(norm(root.querySelector(".record-more").textContent)).toMatch(/Novo equipamento.*Novo cliente da locadora.*Proprietários/);
  });
});

describe("Equipamentos (EQ-1, EQ-2, EQ-5)", () => {
  it("o cartão mostra 'Parcial: 1 livre de 2' e 'Receita no mês', sem 'Lucro'", () => {
    const root = render({ contexto: "engenharia" });
    const card = root.querySelector(".equipment-fleet-card");
    expect(norm(card.querySelector(".arcd-badge").textContent)).toBe("Parcial: 1 livre de 2");
    expect(norm(card.textContent)).toMatch(/Receita no mês.*R\$ 3\.100,00/);
    expect(norm(card.textContent)).not.toMatch(/Lucro|PRÓPRIO|Resultado no mês/);
    expect(norm(card.textContent)).toMatch(/Próprio/);
  });

  it("a aba Frota aparece como página atual na primeira linha de abas", () => {
    const root = render({ contexto: "engenharia" });
    const current = root.querySelector('.workflow-tabs > nav [aria-current="page"]');
    expect(norm(current?.textContent)).toMatch(/^Frota/);
    expect(monthSelects(root)).toHaveLength(1);
  });
});
