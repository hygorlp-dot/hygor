import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import Equipe from "./EquipeView.jsx";
import { WorkflowContext } from "../../../features/workflow/WorkflowNavigation.jsx";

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

it('abre filtrada em "Sem chave PIX" pelo estado lembrado que a Folha deixa', async () => {
  const comPix = { ...data, employees: [{ ...data.employees[0], pixKey: "  " }, { ...data.employees[1], pixKey: "bia@pix.test" }] };
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  const views = new Map([[JSON.stringify(["equipe", "", "pending"]), "no_pix"]]);
  await act(async () => root.render(<WorkflowContext.Provider value={{ views, navigate: vi.fn(), intent: null, scopes: {} }}>
    <Equipe data={comPix} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role: "rh" }} dispatchCommand={vi.fn()} /></WorkflowContext.Provider>));
  expect(nomes()).toEqual(["Ana Souza"]);
  const campo = [...container.querySelectorAll("select")].find(s => [...s.options].some(o => o.value === "no_pix"));
  expect(campo.selectedOptions[0].textContent).toBe("Sem chave PIX");
});

it("a função sugere as que já estão em uso", async () => {
  await montar("admin");
  await act(async () => container.querySelector('[aria-label="Abrir ficha de Ana Souza"]').click());
  const funcao = document.querySelector('input[list="funcoes-em-uso"]');
  expect(funcao.value).toBe("Pedreira");
  expect([...document.querySelectorAll("#funcoes-em-uso option")].map(o => o.value)).toEqual(["Pedreira", "Pintora"]);
});

it("funcionário novo de campo exige escolher a obra em vez de cair na primeira da lista", async () => {
  await montar("admin");
  await act(async () => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Cadastrar funcionário")).click());
  const obra = [...document.querySelectorAll('[role="dialog"] select')].find(s => [...s.options].some(o => o.value === "a"));
  expect(obra.selectedOptions[0].textContent).toBe("Selecione a obra");
  await act(async () => [...document.querySelectorAll('[role="dialog"] button')].find(b => /^(Salvar|Cadastrar)/.test(b.textContent.trim())).click());
  expect(obra.getAttribute("aria-invalid")).toBe("true");
});

it("repetir o cadastro que falhou reenvia o mesmo id e a mesma chave; corrigir o campo apaga o aviso e muda a chave", async () => {
  const dispatchCommand = vi.fn(async () => ({ ok: false, reason: "Sem conexão." }));
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(<Equipe data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role: "admin" }} dispatchCommand={dispatchCommand} />));
  const botao = texto => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === texto).at(-1);
  const campo = rotulo => [...document.querySelectorAll('[role="dialog"] label')].find(l => l.textContent.startsWith(rotulo)).control;
  const digitar = (alvo, valor) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(alvo, valor); alvo.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => botao("Cadastrar funcionário").click());
  await act(async () => botao("Salvar").click());
  expect(document.querySelector(".employee-edit-feedback").textContent).toBe("Confira os campos marcados.");
  expect(campo("Nome completo").getAttribute("aria-invalid")).toBe("true");
  await digitar(campo("Nome completo"), "Carla Dias");
  expect(campo("Nome completo").getAttribute("aria-invalid")).not.toBe("true");
  await digitar(campo("Diária"), "200"); await digitar(campo("Admissão"), "2026-12-01");
  const obra = campo("Obra");
  await act(async () => { obra.value = "a"; obra.dispatchEvent(new Event("change", { bubbles: true })); });
  await act(async () => botao("Salvar").click()); await act(async () => botao("Salvar").click());
  await digitar(campo("Diária"), "210"); await act(async () => botao("Salvar").click());
  const [um, dois, tres] = dispatchCommand.mock.calls.map(([fabrica]) => fabrica(data));
  expect(dois).toEqual(um);
  expect(tres.payload.employee.id).toBe(um.payload.employee.id);
  expect(tres.idempotencyKey).not.toBe(um.idempotencyKey);
});
