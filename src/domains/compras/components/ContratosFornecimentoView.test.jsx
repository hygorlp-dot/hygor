import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { C } from "../../../legacy/palette.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import ContratosFornecimentoView from "./ContratosFornecimentoView.jsx";

const mounted = [];
const norm = text => String(text || "").replace(/\s+/g, " ").trim();
const data = {
  fornecedores: [{ id: "f1", nome: "Concreteira Sul" }, { id: "f2", nome: "Inativa", ativo: false }],
  materiais: [{ id: "m1", descricao: "Concreto 30 MPa", unidade: "M3" }],
  obras: [{ id: "o1", name: "Residencial Aurora" }],
  contratosFornecimento: [
    { id: "c1", numero: "CF-1", fornecedorId: "f1", obraId: "o1", status: "ativo", version: 2, vigenciaInicio: "2026-01-01", vigenciaFim: "2099-12-31",
      itens: [{ id: "i1", materialId: "m1", unidadeRef: "M3", unidadeCompra: "M3", fatorConversao: 1, precoUnit: 520, qtdContratada: 100 }] },
    { id: "c2", numero: "CF-0", fornecedorId: "f1", status: "encerrado", vigenciaInicio: "2025-01-01", vigenciaFim: "2025-06-30", encerradoPor: "Ana", motivoEncerramento: "Fim do acordo", itens: [] },
  ],
  pedidos: [],
};

function render(props = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const handlers = { dispatchCommand: vi.fn(async () => ({ ok: true })), showToast: vi.fn() };
  act(() => root.render(<ContratosFornecimentoView data={data} currentUser={{ id: "u1", nome: "Ana" }} C={C} podeEditar {...handlers} {...props} />));
  mounted.push({ container, root });
  return { container, ...handlers };
}
afterEach(() => {
  while (mounted.length) { const { container, root } = mounted.pop(); act(() => root.unmount()); container.remove(); }
  vi.restoreAllMocks();
});

const button = text => [...document.querySelectorAll("button")].find(item => norm(item.textContent).includes(text));
const click = element => act(() => { element.click(); });
const field = label => {
  const el = [...document.querySelectorAll("label")].find(item => norm(item.textContent) === label);
  return el ? document.getElementById(el.htmlFor) : null;
};
const setValue = (label, value) => {
  const el = field(label);
  const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  act(() => { el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true })); });
};

describe("contratos de fornecimento", () => {
  it("lista só os vigentes, com saldo, e mostra os encerrados quando pedido", () => {
    const { container } = render();
    const text = norm(container.textContent);
    expect(text).toContain("CF-1 · Concreteira Sul");
    expect(text).toContain("Vigente");
    expect(text).toContain("saldo 100 de 100 M3");
    expect(text).not.toContain("CF-0");
    click(button("Mostrar encerrados"));
    expect(norm(container.textContent)).toContain("Encerrado por Ana: Fim do acordo");
  });

  it("mostra estado vazio sem contratos", () => {
    const { container } = render({ data: { ...data, contratosFornecimento: [] } });
    expect(norm(container.textContent)).toContain("Nenhum contrato de fornecimento");
  });

  it("cria um contrato pelo comando do servidor, com total e itens numéricos", async () => {
    const { dispatchCommand, showToast } = render();
    click(button("Novo contrato"));
    setValue("Fornecedor *", "f1");
    setValue("Fim da vigência *", "2027-03-31");
    setValue("Insumo 1 *", "m1");
    setValue("Preço acordado (R$/M3) *", "500");
    setValue("Quantidade contratada (M3) *", "10");
    expect(norm(document.body.textContent)).toMatch(/Valor contratado: R\$\s?5\.000,00/);
    click(button("Adicionar insumo"));
    click([...document.querySelectorAll("button")].filter(item => norm(item.textContent) === "Remover insumo").at(-1));
    await act(async () => { button("Salvar contrato").click(); });
    const command = dispatchCommand.mock.calls[0][0](data);
    expect(command).toMatchObject({ type: OPERATIONAL_COMMAND.SUPPLY_CONTRACT_SAVED, expectedVersion: 0, actorId: "u1" });
    expect(command.payload.contract).toMatchObject({ fornecedorId: "f1", vigenciaFim: "2027-03-31", itens: [{ materialId: "m1", precoUnit: 500, qtdContratada: 10 }] });
    expect(showToast).toHaveBeenCalledWith("Contrato de fornecimento salvo.");
    expect(button("Salvar contrato")).toBeUndefined();
  });

  it("mantém o formulário aberto e avisa quando o servidor recusa", async () => {
    const { showToast } = render({ dispatchCommand: vi.fn(async () => ({ ok: false, reason: "Versão desatualizada" })) });
    click(button("Editar"));
    await act(async () => { button("Salvar contrato").click(); });
    expect(showToast).toHaveBeenCalledWith("Versão desatualizada", "error");
    expect(button("Salvar contrato")).toBeDefined();
  });

  it("exige servidor para gravar", async () => {
    const { showToast } = render({ dispatchCommand: undefined });
    click(button("Editar"));
    await act(async () => { button("Salvar contrato").click(); });
    expect(showToast).toHaveBeenCalledWith("Alterar contratos exige conexão com o servidor.", "error");
  });

  it("encerra com motivo e não encerra sem motivo", async () => {
    const { dispatchCommand } = render();
    vi.spyOn(window, "prompt").mockReturnValueOnce("  ").mockReturnValueOnce("Preço renegociado");
    await act(async () => { button("Encerrar").click(); });
    expect(dispatchCommand).not.toHaveBeenCalled();
    await act(async () => { button("Encerrar").click(); });
    const command = dispatchCommand.mock.calls[0][0](data);
    expect(command).toMatchObject({ type: OPERATIONAL_COMMAND.SUPPLY_CONTRACT_CLOSED, expectedVersion: 2, payload: { contractId: "c1", reason: "Preço renegociado" } });
  });

  it("sem permissão não oferece criar, editar nem encerrar", () => {
    render({ podeEditar: false });
    expect(button("Novo contrato")).toBeUndefined();
    expect(button("Editar")).toBeUndefined();
    expect(button("Encerrar")).toBeUndefined();
  });
});
