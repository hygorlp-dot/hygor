import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerWorkspaceEditor } from "../features/workflow/editing-scope.js";
import { useWorkspaceNavigation } from "./use-workspace-navigation.js";

const admin = { id: "u1", role: "admin", nome: "Admin" };
// Cada hook montado escuta o histórico; desmontar ao fim evita que um teste mexa na URL do outro.
const mounted = new Set();
// Monta o hook num componente mínimo; `result.current` é o retorno mais recente.
const open = (hash, user = admin) => {
  window.history.replaceState(null, "", `/${hash}`);
  const result = { current: null }, el = document.createElement("div"), root = createRoot(el);
  const Harness = () => { result.current = useWorkspaceNavigation(user, {}); return null; };
  act(() => root.render(<Harness />));
  const unmount = () => { if (mounted.delete(unmount)) act(() => root.unmount()); };
  mounted.add(unmount);
  return { result, unmount };
};
// Volta uma entrada e espera o navegador avisar (a travessia do histórico é assíncrona).
const back = () => act(() => new Promise(resolve => { window.addEventListener("popstate", () => resolve(), { once: true }); setTimeout(resolve, 1500); window.history.back(); }));
const waitFor = check => vi.waitFor(check, { timeout: 2000 });

describe("endereço da tela e histórico do navegador", () => {
  beforeEach(() => { window.sessionStorage.clear(); document.body.innerHTML = ""; });
  afterEach(() => { [...mounted].forEach(unmount => unmount()); });

  it("abre na tela do endereço e grava cada troca de tela na URL", () => {
    const { result } = open("#/cmp");
    expect(result.current.tab).toBe("cmp");
    act(() => result.current.irPara("est"));
    expect(window.location.hash).toBe("#/est");
    act(() => result.current.irPara("obras", "o1"));
    expect(window.location.hash).toBe("#/obras/o1");
  });

  it("voltar do navegador retorna à tela anterior sem sair do sistema", async () => {
    const { result } = open("#/cmp");
    act(() => result.current.irPara("est"));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.tab).toBe("cmp"));
    expect(window.location.hash).toBe("#/cmp");
  });

  it("com alterações não salvas, pergunta antes de trocar de tela pelo menu ou pelo voltar", async () => {
    const pergunta = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { result } = open("#/cmp");
    act(() => result.current.irPara("config"));
    const liberar = registerWorkspaceEditor(true);
    try {
      await act(async () => result.current.irPara("est"));
      expect(pergunta).toHaveBeenCalledOnce();
      expect(result.current.tab).toBe("config");
      await back();
      expect(result.current.tab).toBe("config");
      expect(window.location.hash).toBe("#/config");
      pergunta.mockReturnValue(true);
      await act(async () => result.current.irPara("est"));
      expect(result.current.tab).toBe("est");
    } finally { liberar(); pergunta.mockRestore(); }
  });

  it("ignora tela sem permissão e obra fora da restrição do usuário", () => {
    const restrito = { id: "u2", role: "engenheiro", nome: "Eng", obraId: "o1" };
    const semAcesso = open("#/usuarios", restrito);
    expect(semAcesso.result.current.tab).not.toBe("usuarios");
    semAcesso.unmount();
    const outraObra = open("#/obras/o2", restrito);
    expect(outraObra.result.current.obraAberta).toBe("");
    outraObra.unmount();
    expect(open("#/obras/o1", restrito).result.current.obraAberta).toBe("o1");
  });

  it("link de pedido vira a intenção de abrir o pedido em Compras", () => {
    const { result } = open("#/cmp/o1/pedido/p9");
    expect(result.current.workflowIntent).toMatchObject({ tabId: "cmp", action: "open-order", record: { pedidoId: "p9" }, scope: { obraId: "o1" } });
  });

  it("com um diálogo aberto o voltar não troca a tela", async () => {
    const { result } = open("#/cmp");
    act(() => result.current.irPara("est"));
    document.body.innerHTML = '<div role="dialog"></div>';
    act(() => window.history.back());
    await waitFor(() => expect(window.location.hash).toBe("#/est"));
    expect(result.current.tab).toBe("est");
  });

  it("âncora da própria página não prende o botão voltar", async () => {
    const { result } = open("#/cmp");
    act(() => result.current.irPara("home"));
    const antes = window.history.length;
    act(() => { window.location.hash = "#dashboard-missoes"; });
    await waitFor(() => expect(window.location.hash).toBe("#/home"));
    expect(window.history.length).toBe(antes + 1);
    await back();
    expect(window.location.hash).toBe("#/home");
    await back();
    await waitFor(() => expect(result.current.tab).toBe("cmp"));
  });
});
