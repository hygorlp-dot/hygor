import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Toast, useToast } from "./Toast.jsx";

let el, root, api;
function Host({ children }) { api = useToast(); return <>{children}<Toast toast={api.toast} onDismiss={api.dismiss} onPause={api.pause} onResume={api.resume} onExpire={api.expire}/></>; }
beforeEach(() => { vi.useFakeTimers(); el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });
const status = () => document.querySelector('.arcd-toast__message[aria-live="polite"]');
const alert = () => document.querySelector('.arcd-toast__message[aria-live="assertive"]');
const wait = ms => act(() => { vi.advanceTimersByTime(ms); });
const pointer = (node, type, relatedTarget = null) => act(() => { node.dispatchEvent(new MouseEvent(type, { bubbles: true, relatedTarget })); });

it("regiões vivas ficam montadas antes do aviso; o papel só existe com mensagem e erro vai para role=alert", () => {
  act(() => root.render(<Host/>));
  expect(status().getAttribute("aria-live")).toBe("polite");
  expect(status().textContent).toBe("");
  // Sem mensagem, nenhum papel status/alert: um alerta vazio em todo diálogo confunde.
  expect(document.querySelectorAll('[role="status"],[role="alert"]')).toHaveLength(0);
  act(() => api.showToast("Pedido salvo."));
  expect(status().textContent).toBe("Pedido salvo.");
  expect(status().getAttribute("role")).toBe("status");
  expect(alert().textContent).toBe("");
  expect(document.querySelectorAll('[role="alert"]')).toHaveLength(0);
  act(() => api.showToast("Não foi possível salvar o pedido.", "error"));
  expect(alert().textContent).toBe("Não foi possível salvar o pedido.");
  expect(alert().getAttribute("role")).toBe("alert");
  expect(status().textContent).toBe("");
  expect(document.querySelectorAll('[role="status"]')).toHaveLength(0);
});

it("some sozinho, mas o tempo para com o ponteiro em cima e retoma ao sair", () => {
  act(() => root.render(<Host/>));
  act(() => api.showToast("Pedido salvo."));
  wait(2000);
  const region = status().parentElement;
  pointer(region, "pointerover");
  wait(10000);
  expect(status().textContent).toBe("Pedido salvo.");
  pointer(region, "pointerout", document.body);
  wait(1400);
  expect(status().textContent).toBe("Pedido salvo.");
  wait(200);
  expect(status().textContent).toBe("");
});

it("erro fica até ser substituído; ao fechar o diálogo em que apareceu, ainda dura o tempo de leitura", async () => {
  act(() => root.render(<Host><div className="arcd-modal-notice"/></Host>));
  act(() => api.showToast("Falhou.", "error"));
  wait(60000);
  expect(alert().textContent).toBe("Falhou.");
  await act(async () => { root.render(<Host/>); });
  wait(6000);
  expect(alert().textContent).toBe("Falhou.");
  wait(500);
  expect(alert().textContent).toBe("");
  act(() => api.showToast("Falhou.", "error"));
  act(() => api.showToast("Salvo."));
  expect(alert().textContent).toBe("");
  wait(3300);
  expect(status().textContent).toBe("");
});

it("foco no aviso pausa; Fechar remove o aviso e devolve o foco a quem estava antes", () => {
  act(() => root.render(<Host><input aria-label="Quantidade"/></Host>));
  const field = el.querySelector("input");
  act(() => field.focus());
  act(() => api.showToast("Pedido salvo."));
  const close = document.querySelector('button[aria-label="Dispensar aviso"]');
  act(() => close.focus());
  wait(10000);
  expect(status().textContent).toBe("Pedido salvo.");
  act(() => close.click());
  expect(status().textContent).toBe("");
  expect(document.querySelector('button[aria-label="Dispensar aviso"]')).toBe(null);
  expect(document.activeElement).toBe(field);
});

it("Escape no aviso fecha só o aviso", () => {
  let outer = 0;
  act(() => root.render(<div onKeyDown={e => { if (e.key === "Escape") outer++; }}><Host/></div>));
  act(() => api.showToast("Pedido salvo."));
  const close = document.querySelector('button[aria-label="Dispensar aviso"]');
  act(() => { close.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
  expect(status().textContent).toBe("");
  expect(outer).toBe(0);
});

it("com diálogo aberto, o aviso entra no espaço do diálogo (.arcd-modal-notice) em vez de flutuar", () => {
  const notice = document.createElement("div"); notice.className = "arcd-modal-notice"; document.body.append(notice);
  try {
    act(() => root.render(<Host/>));
    act(() => api.showToast("Item incluído."));
    const region = status().parentElement;
    expect(notice.contains(region)).toBe(true);
    expect(region.classList.contains("arcd-toast--inline")).toBe(true);
  } finally { act(() => root.render(null)); notice.remove(); }
});
