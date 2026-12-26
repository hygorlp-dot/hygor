import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { buildEmployeeDirectory } from "../employee-directory.js";
import Indicadores from "./IndicadoresView.jsx";
import { WorkflowContext } from "../../../features/workflow/WorkflowNavigation.jsx";

let root, container, views;
afterEach(() => { act(() => root.unmount()); container.remove(); });
const montar = (data, navigate = null, role = "rh") => {
  views = new Map(); container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  act(() => root.render(<WorkflowContext.Provider value={{ navigate, intent: null, scopes: {}, rememberScope: null, views, returnTo: null, goBack: null }}>
    <Indicadores data={data} currentUser={{ id: "u", role }} /></WorkflowContext.Provider>));
};
const documentacao = () => [...container.querySelectorAll(".mrc-kpi-strip__item")].find(item => item.textContent.startsWith("Documentação"));

// Crítica de 25/12/2026: "Documentação vencida 0" em destaque escondia que ninguém tem validade cadastrada.
it("zero vencido sem validade cadastrada vira alerta de falta de validade, com atalho para Equipes filtrado", () => {
  const navigate = vi.fn();
  montar({ employees: [{ id: "e1", name: "Ana Souza", active: true }], advances: [] }, navigate);
  const item = documentacao();
  expect(item.querySelector(".mrc-kpi__label").textContent).toBe("Documentação");
  expect(item.querySelector(".mrc-kpi__value").textContent).toBe("1 sem validade");
  expect(item.dataset.tone).toBe("warning");
  expect(item.textContent).not.toContain("Documentação vencida");
  expect(container.querySelectorAll(".mrc-kpi-strip__item")).toHaveLength(4);
  expect(container.textContent).toContain("Sem a validade cadastrada em Equipes, o vencimento não é conferido.");
  act(() => item.querySelector("button").click());
  expect(navigate).toHaveBeenCalledWith("equipe", { obraId: "" });
  expect(views.get(JSON.stringify(["equipe", "", "pending"]))).toBe("no_dates");
});

it("com vencido, o indicador continua sendo o de documentação vencida, em perigo, e o atalho abre os vencidos", () => {
  const navigate = vi.fn();
  montar({ employees: [{ id: "e1", name: "Ana", active: true, examExpiresAt: "2020-01-01" }, { id: "e2", name: "Bia", active: true }], advances: [] }, navigate);
  const item = documentacao();
  expect(item.querySelector(".mrc-kpi__label").textContent).toBe("Documentação vencida");
  expect(item.querySelector(".mrc-kpi__value").textContent).toBe("1");
  expect(item.dataset.tone).toBe("danger");
  act(() => item.querySelector("button").click());
  expect(navigate).toHaveBeenCalledWith("equipe", { obraId: "" });
  expect(views.get(JSON.stringify(["equipe", "", "pending"]))).toBe("documents");
});

it("o indicador abre em Equipes a lista que o compõe", () => {
  const navigate = vi.fn(), views = new Map();
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  const data = { obras: [], employees: [{ id: "e1", name: "Ana Souza", active: true }], advances: [] };
  act(() => root.render(<WorkflowContext.Provider value={{ navigate, views }}><Indicadores data={data} currentUser={{ id: "u", role: "rh" }} /></WorkflowContext.Provider>));
  act(() => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Ver 1 ativo sem validade")).click());
  expect(navigate).toHaveBeenCalledWith("equipe", { obraId: "" });
  expect(views.get(JSON.stringify(["equipe", "", "pending"]))).toBe("no_dates");
  expect(buildEmployeeDirectory(data, { asOf: "2026-12-25", pending: "no_dates" }).rows).toHaveLength(1);
});

it("adiantamentos em aberto abre em Equipes quem os tem, em qualquer situação", () => {
  const navigate = vi.fn(), data = { obras: [], employees: [{ id: "e1", name: "Ana", active: true }, { id: "e2", name: "Bia", active: true }],
    advances: [{ id: "a1", empId: "e1", amount: 50 }, { id: "a2", empId: "e2", amount: 70, status: "cancelado" }] };
  montar(data, navigate);
  act(() => [...container.querySelectorAll(".mrc-kpi__action")].find(b => b.textContent.startsWith("Adiantamentos")).click());
  expect(views.get(JSON.stringify(["equipe", "", "pending"]))).toBe("advances");
  expect(views.get(JSON.stringify(["equipe", "", "status"]))).toBe("todos");
  expect(buildEmployeeDirectory(data, { asOf: "2026-12-26", status: "todos", pending: "advances" }).rows.map(r => r.employee.id)).toEqual(["e1"]);
});

it("Abrir DRE leva a obra escolhida e só aparece para quem tem acesso", () => {
  const navigate = vi.fn(), data = { obras: [{ id: "o1", name: "Obra A" }], employees: [{ id: "e1", name: "Ana", active: true, obra: "o1" }], advances: [] };
  const dre = () => [...container.querySelectorAll("button")].find(b => b.textContent === "Abrir DRE");
  montar(data, navigate, "admin");
  const obra = container.querySelector("select");
  act(() => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(obra, "o1"); obra.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(views.get(JSON.stringify(["rh_indic", "", "work"]))).toBe("o1");
  act(() => dre().click());
  expect(navigate).toHaveBeenCalledWith("dre", { obraId: "o1" });
  act(() => root.unmount()); container.remove();
  montar(data, navigate, "engenheiro_sem_acesso");
  expect(dre()).toBeUndefined();
});
