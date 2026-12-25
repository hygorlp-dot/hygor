import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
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
