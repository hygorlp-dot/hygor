import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import Equipe from "./EquipeView.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); });
const data = { obras: [{ id: "a", name: "Obra A" }], advances: [], config: {}, employees: [
  { id: "e1", name: "Ana Souza", role: "Pedreira", obra: "a", active: true, startDate: "2026-05-05" },
  { id: "e2", name: "Bia Reis", role: "Pintora", obra: "a", active: true, startDate: "2026-01-05" }] };
const montar = role => {
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  return act(async () => root.render(<Equipe data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role }} dispatchCommand={vi.fn()} />));
};
const nomes = () => [...container.querySelectorAll(".employee-directory__row .mrc-record-action")].map(b => b.textContent);
const ordenar = texto => act(async () => [...container.querySelectorAll("thead button")].find(b => b.textContent.startsWith(texto)).click());

it("a lista ordena por nome e por admissão, nos dois sentidos", async () => {
  await montar("admin");
  expect(nomes()).toEqual(["Ana Souza", "Bia Reis"]);
  await ordenar("Funcionário");
  expect(nomes()).toEqual(["Bia Reis", "Ana Souza"]);
  await ordenar("Admissão");
  expect(nomes()).toEqual(["Bia Reis", "Ana Souza"]);
  await ordenar("Admissão");
  expect(nomes()).toEqual(["Ana Souza", "Bia Reis"]);
});

it("para quem não gerencia, o nome abre a consulta em vez de baixar um PDF", async () => {
  await montar("engenheiro");
  await act(async () => container.querySelector('[aria-label="Abrir ficha de Ana Souza"]').click());
  const painel = document.querySelector("#employee-directory-detail");
  expect(painel.textContent).toContain("Ana Souza");
  expect(painel.textContent).not.toContain("Editar cadastro");
});
