import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { AditivosContrato } from "./AditivosContrato.jsx";

vi.mock("../../../features/help/HelpButton.jsx", () => ({ HelpButton: () => null }));

const mounted = [];
const norm = text => String(text || "").replace(/\s+/g, " ").trim();
const obra = {
  id: "o1", name: "Residencial Aurora", contractValue: 100000,
  aditivosContrato: [
    { id: "a1", numero: 1, descricao: "Porcelanato na sala", valor: 5000, prazoDias: 10, status: "proposto", version: 1 },
    { id: "a2", numero: 2, descricao: "Supressão do muro", valor: -2000, status: "aprovado", version: 3, responsavel: "Carlos", execucaoStatus: "em_andamento" },
  ],
};

function render(props = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const handlers = { dispatchCommand: vi.fn(async () => ({ ok: true })), showToast: vi.fn() };
  act(() => root.render(<AditivosContrato obra={obra} data={{ obras: [obra] }} currentUser={{ id: "u1", nome: "Ana", role: "admin" }} {...handlers} {...props} />));
  mounted.push({ container, root });
  return { container, ...handlers };
}
afterEach(() => {
  while (mounted.length) { const { container, root } = mounted.pop(); act(() => root.unmount()); container.remove(); }
  vi.restoreAllMocks();
});
const buttons = text => [...document.querySelectorAll("button")].filter(item => norm(item.textContent) === text);
const field = label => {
  const el = [...document.querySelectorAll("label")].find(item => norm(item.textContent).startsWith(label));
  return el?.htmlFor ? document.getElementById(el.htmlFor) : el?.querySelector("select,input,textarea");
};
const setValue = (label, value) => {
  const el = field(label);
  const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  act(() => { el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true })); });
};

describe("aditivos do contrato", () => {
  it("lista aditivos com situação, valor e prazo e mostra o contrato vigente", () => {
    const { container } = render();
    const text = norm(container.textContent);
    expect(text).toContain("Aditivo 1 · Porcelanato na sala");
    expect(text).toContain("Aguardando cliente");
    expect(text).toContain("+10 dias");
    expect(text).toContain("Aditivo 2 · Supressão do muro");
    expect(text).toContain("Execução: Em andamento · Carlos");
  });

  it("mostra o estado vazio", () => {
    const { container } = render({ obra: { ...obra, aditivosContrato: [] } });
    expect(norm(container.textContent)).toContain("Nenhum aditivo registrado");
  });

  it("registra nova mudança pelo comando do servidor", async () => {
    const { dispatchCommand, container } = render();
    act(() => { buttons("Nova mudança ou aditivo")[0].click(); });
    setValue("O que muda", "Troca de esquadrias");
    setValue("Impacto no contrato", "7500");
    setValue("Prazo (dias)", "15");
    setValue("Justificativa", "Pedido do cliente");
    setValue("Responsável pelo acompanhamento", "Davi");
    setValue("Situação da execução", "em_andamento");
    setValue("Como considerar na previsão", "nao_incluir");
    await act(async () => { buttons("Salvar mudança")[0].click(); });
    const command = dispatchCommand.mock.calls[0][0];
    expect(command).toMatchObject({ type: OPERATIONAL_COMMAND.CONTRACT_AMENDMENT_SAVED, expectedVersion: 0, actorId: "u1", payload: { obraId: "o1", operationalOnly: false } });
    expect(command.payload.amendment).toMatchObject({ descricao: "Troca de esquadrias", valor: 7500, prazoDias: 15, justificativa: "Pedido do cliente" });
    expect(container.querySelector('[role="status"]').textContent).toContain("Mudança registrada");
    expect(buttons("Salvar mudança")).toHaveLength(0);
  });

  it("registra a decisão do cliente e cancela com motivo", async () => {
    const { dispatchCommand } = render();
    act(() => { buttons("Registrar decisão")[0].click(); });
    setValue("Decisão do cliente", "recusado");
    setValue("Como o cliente decidiu", "E-mail de 28/10");
    await act(async () => { buttons("Registrar decisão").at(-1).click(); });
    expect(dispatchCommand.mock.calls[0][0]).toMatchObject({ type: OPERATIONAL_COMMAND.CONTRACT_AMENDMENT_DECIDED, payload: { amendmentId: "a1", decision: "recusado", evidencia: "E-mail de 28/10", expectedVersion: 1 } });
    vi.spyOn(window, "prompt").mockReturnValueOnce(null).mockReturnValueOnce("Desistência");
    await act(async () => { buttons("Cancelar")[0].click(); });
    expect(dispatchCommand).toHaveBeenCalledTimes(1);
    await act(async () => { buttons("Cancelar")[0].click(); });
    expect(dispatchCommand.mock.calls[1][0]).toMatchObject({ type: OPERATIONAL_COMMAND.CONTRACT_AMENDMENT_CANCELLED, payload: { amendmentId: "a1", reason: "Desistência" } });
  });

  it("avisa a recusa do servidor, a falta de servidor e a exceção", async () => {
    const recusa = render({ dispatchCommand: vi.fn(async () => ({ ok: false, reason: "Versão desatualizada" })) });
    act(() => { buttons("Editar")[0].click(); });
    await act(async () => { buttons("Salvar mudança")[0].click(); });
    expect(recusa.showToast).toHaveBeenCalledWith("Versão desatualizada", "error");
    act(() => { mounted.pop().root.unmount(); });
    const offline = render({ dispatchCommand: undefined });
    act(() => { buttons("Atualizar acompanhamento")[0].click(); });
    await act(async () => { buttons("Salvar mudança")[0].click(); });
    expect(offline.showToast).toHaveBeenCalledWith("Registro indisponível nesta sessão.", "error");
    act(() => { mounted.pop().root.unmount(); });
    const erro = render({ dispatchCommand: vi.fn(async () => { throw new Error("Sem rede"); }) });
    act(() => { buttons("Editar")[0].click(); });
    await act(async () => { buttons("Salvar mudança")[0].click(); });
    expect(erro.showToast).toHaveBeenCalledWith("Sem rede", "error");
  });

  it("engenheiro registra mas não decide nem cancela; visualizador só lê", () => {
    render({ currentUser: { id: "e1", role: "engenheiro" } });
    expect(buttons("Nova mudança ou aditivo")).toHaveLength(1);
    expect(buttons("Registrar decisão")).toHaveLength(0);
    expect(buttons("Cancelar")).toHaveLength(0);
    act(() => { mounted.pop().root.unmount(); });
    render({ currentUser: { id: "v1", role: "visualizador" } });
    expect(buttons("Nova mudança ou aditivo")).toHaveLength(0);
    expect(buttons("Editar")).toHaveLength(0);
  });
});
