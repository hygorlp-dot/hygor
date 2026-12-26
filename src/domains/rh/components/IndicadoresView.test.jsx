import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { WorkflowContext } from "../../../features/workflow/WorkflowNavigation.jsx";
import { buildEmployeeDirectory } from "../employee-directory.js";
import Indicadores from "./IndicadoresView.jsx";

let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); });

it("zero vencido sem validade cadastrada não aparece como documentação em dia", () => {
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  const data = { employees: [{ id: "e1", name: "Ana Souza", active: true }], advances: [] };
  act(() => root.render(<Indicadores data={data} currentUser={{ id: "u", role: "rh" }} />));
  const item = [...container.querySelectorAll(".mrc-kpi-strip__item")].find(el => el.textContent.includes("Documentação vencida"));
  expect(item.textContent).toContain("1 ativo sem validade informada");
  expect(item.dataset.tone).toBeUndefined();
  expect(container.querySelectorAll(".mrc-kpi-strip__item")).toHaveLength(4);
  expect(container.textContent).toContain("1 ativo ainda não tem validade cadastrada");
  expect(container.textContent).not.toContain("de 1 ativos");
});

it("o indicador abre em Equipes a lista que o compõe", () => {
  const navigate = vi.fn(), views = new Map();
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  const data = { obras: [], employees: [{ id: "e1", name: "Ana Souza", active: true }], advances: [] };
  act(() => root.render(<WorkflowContext.Provider value={{ navigate, views }}><Indicadores data={data} currentUser={{ id: "u", role: "rh" }} /></WorkflowContext.Provider>));
  act(() => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Ver 1 ativo sem validade")).click());
  expect(navigate).toHaveBeenCalledWith("equipe", { obraId: "" });
  expect(views.get(JSON.stringify(["equipe", "", "pending"]))).toBe("undated");
  expect(buildEmployeeDirectory(data, { asOf: "2026-12-25", pending: "undated" }).rows).toHaveLength(1);
});
