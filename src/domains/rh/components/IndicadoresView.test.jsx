import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import Indicadores from "./IndicadoresView.jsx";
import { WorkflowContext } from "../../../features/workflow/WorkflowNavigation.jsx";

let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); });
const montar = (data, navigate = null, role = "rh") => {
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  act(() => root.render(<WorkflowContext.Provider value={{ navigate, intent: null, scopes: {}, rememberScope: null, views: null, returnTo: null, goBack: null }}>
    <Indicadores data={data} currentUser={{ id: "u", role }} /></WorkflowContext.Provider>));
};
const documentacao = () => container.querySelector('.mrc-kpi-strip__item[data-kpi="documentacao"]');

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
  expect(container.textContent).toContain("1 ativo ainda não tem validade cadastrada");
  const atalho = [...item.querySelectorAll("button")].find(b => b.textContent === "Ver sem validade em Equipes");
  act(() => atalho.click());
  expect(navigate).toHaveBeenCalledWith("equipe", {}, { action: "review-missing-document-dates" });
});

it("com vencido, o indicador continua sendo o de documentação vencida, em perigo, e o atalho abre os vencidos", () => {
  const navigate = vi.fn();
  montar({ employees: [{ id: "e1", name: "Ana", active: true, examExpiresAt: "2020-01-01" }, { id: "e2", name: "Bia", active: true }], advances: [] }, navigate);
  const item = documentacao();
  expect(item.querySelector(".mrc-kpi__label").textContent).toBe("Documentação vencida");
  expect(item.querySelector(".mrc-kpi__value").textContent).toBe("1");
  expect(item.dataset.tone).toBe("danger");
  const botoes = [...item.querySelectorAll("button")].map(b => b.textContent);
  expect(botoes).toEqual(["Ver vencidos em Equipes"]);
  act(() => item.querySelector("button").click());
  expect(navigate).toHaveBeenCalledWith("equipe", {}, { action: "review-expired-documents" });
});
