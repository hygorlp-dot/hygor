// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmacaoHost, confirmar, pedirMotivo } from "./index.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, container;
const montar = () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<><button id="abrir">Abrir</button><ConfirmacaoHost /></>));
};
const dialogo = () => document.querySelector('[role="dialog"]');
const botao = nome => [...dialogo().querySelectorAll("button")].find(item => item.textContent === nome);
afterEach(() => { if (root) act(() => root.unmount()); container?.remove(); root = null; vi.restoreAllMocks(); });

describe("perguntas de confirmação", () => {
  it("mostra título e consequência e responde sim ou não", async () => {
    montar();
    let resposta;
    await act(async () => { confirmar({ title: "Excluir a regra Aluguel?", description: "A regra some.", confirmLabel: "Excluir regra" }).then(valor => { resposta = valor; }); });
    expect(dialogo().textContent).toContain("Excluir a regra Aluguel?");
    expect(dialogo().textContent).toContain("A regra some.");
    await act(async () => botao("Excluir regra").click());
    expect(resposta).toBe(true);
    expect(dialogo()).toBeNull();
    await act(async () => { confirmar({ title: "Outra?" }).then(valor => { resposta = valor; }); });
    await act(async () => botao("Cancelar").click());
    expect(resposta).toBe(false);
  });

  it("com tamanho mínimo, o botão espera o motivo e o texto curto não se perde", async () => {
    montar();
    await act(async () => { pedirMotivo({ title: "Reabrir?", confirmLabel: "Reabrir", minReason: 8 }); });
    const campo = dialogo().querySelector("textarea");
    const escrever = texto => act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(campo, texto); campo.dispatchEvent(new Event("input", { bubbles: true })); });
    await escrever("curto");
    expect(botao("Reabrir").disabled).toBe(true);
    expect(campo.value).toBe("curto");
    await escrever("foto trocada");
    expect(botao("Reabrir").disabled).toBe(false);
  });

  it("só confirma com motivo, devolve o texto limpo e não reaproveita o motivo anterior", async () => {
    montar();
    let motivo;
    const pedir = () => act(async () => { pedirMotivo({ title: "Cancelar o pedido PC-1?", confirmLabel: "Cancelar pedido" }).then(valor => { motivo = valor; }); });
    await pedir();
    expect(botao("Cancelar pedido").disabled).toBe(true);
    const campo = dialogo().querySelector("textarea");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(campo, "  Preço errado ");
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => botao("Cancelar pedido").click());
    expect(motivo).toBe("Preço errado");
    await pedir();
    expect(dialogo().querySelector("textarea").value).toBe("");
    await act(async () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(motivo).toBe("");
    expect(dialogo()).toBeNull();
  });

  it("devolve o foco a quem abriu a pergunta", async () => {
    montar();
    const abrir = container.querySelector("#abrir");
    abrir.focus();
    await act(async () => { confirmar({ title: "Seguir?" }); });
    await act(async () => botao("Cancelar").click());
    expect(document.activeElement).toBe(abrir);
  });

  it("usa a janela do navegador quando a tela não tem o anfitrião", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(window, "prompt").mockReturnValue(null);
    expect(await confirmar({ title: "Seguir?" })).toBe(true);
    expect(await pedirMotivo({ title: "Por quê?" })).toBe("");
  });
});
