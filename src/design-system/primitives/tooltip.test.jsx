import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Tooltip } from "./Tooltip.jsx";
import { Button } from "../../components/ui/button.jsx";

let el, root;
beforeEach(() => { vi.useFakeTimers(); el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });
const tip = trigger => document.getElementById(trigger.getAttribute("aria-describedby").split(" ").at(-1));
const flush = (ms = 0) => act(() => { vi.advanceTimersByTime(ms); });
// React deriva onPointerEnter/Leave de pointerover/pointerout com relatedTarget.
const pointer = (node, type, pointerType = "mouse", relatedTarget = null) => {
  const event = new MouseEvent(type === "pointerenter" ? "pointerover" : "pointerout", { bubbles: true, relatedTarget });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  act(() => { node.dispatchEvent(event); });
};

it("liga a dica ao gatilho por aria-describedby, sem mudar o nome e sem capturar o foco", () => {
  act(() => root.render(<Tooltip content="Exporta só a obra em foco"><button type="button" aria-describedby="extra">Exportar</button></Tooltip>));
  const trigger = el.querySelector("button");
  const bubble = tip(trigger);
  expect(trigger.getAttribute("aria-describedby").split(" ")).toEqual(["extra", bubble.id]);
  expect(bubble.getAttribute("role")).toBe("tooltip");
  expect(bubble.textContent).toBe("Exporta só a obra em foco");
  expect(bubble.dataset.state).toBe("closed");
  expect(trigger.textContent).toBe("Exportar");
  expect(bubble.hasAttribute("tabindex")).toBe(false);
});

it("abre com foco e fecha com Escape sem deixar o Escape chegar ao diálogo", () => {
  let dialogEscapes = 0;
  act(() => root.render(<div onKeyDown={event => { if (event.key === "Escape") dialogEscapes++; }}><Tooltip content="Dica"><button type="button">Ação</button></Tooltip></div>));
  const trigger = el.querySelector("button");
  act(() => trigger.focus()); flush();
  expect(tip(trigger).dataset.state).toBe("open");
  expect(document.activeElement).toBe(trigger);
  // Aberta, fica no body: não é cortada por overflow nem por transform do contêiner.
  expect(tip(trigger).parentElement).toBe(document.body);
  act(() => { trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
  expect(tip(trigger).dataset.state).toBe("closed");
  expect(dialogEscapes).toBe(0);
  // Fechada, o próximo Escape segue para quem estiver acima (o diálogo).
  act(() => { trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
  expect(dialogEscapes).toBe(1);
  act(() => trigger.blur());
});

it("abre com o ponteiro após a pausa, continua aberta sobre a dica e fecha ao sair", () => {
  act(() => root.render(<Tooltip content="Dica"><button type="button">Ação</button></Tooltip>));
  const trigger = el.querySelector("button");
  pointer(trigger, "pointerenter"); flush(100);
  expect(tip(trigger).dataset.state).toBe("closed");
  flush(300);
  expect(tip(trigger).dataset.state).toBe("open");
  pointer(trigger, "pointerleave", "mouse", tip(trigger)); flush(500);
  expect(tip(trigger).dataset.state).toBe("open");
  pointer(tip(trigger), "pointerleave", "mouse", document.body); flush(150);
  expect(tip(trigger).dataset.state).toBe("closed");
});

it("toque não abre pelo ponteiro; perto do topo, a dica abre abaixo do gatilho", () => {
  act(() => root.render(<Tooltip content="Dica"><button type="button">Ação</button></Tooltip>));
  const trigger = el.querySelector("button");
  pointer(trigger, "pointerenter", "touch"); flush(500);
  expect(tip(trigger).dataset.state).toBe("closed");
  trigger.getBoundingClientRect = () => ({ top: 2, bottom: 30, left: 0, right: 20, width: 20, height: 28 });
  act(() => trigger.focus()); flush();
  let bubble = tip(trigger);
  // O CSS prende o centro (x) à largura da tela; aqui só a âncora é calculada.
  expect([bubble.dataset.side, bubble.style.getPropertyValue("--mrc-tooltip-x"), bubble.style.getPropertyValue("--mrc-tooltip-y")]).toEqual(["bottom", "10px", "30px"]);
  act(() => trigger.blur()); flush();
  trigger.getBoundingClientRect = () => ({ top: 300, bottom: 328, left: 100, right: 140, width: 40, height: 28 });
  act(() => trigger.focus()); flush();
  bubble = tip(trigger);
  expect([bubble.dataset.side, bubble.style.getPropertyValue("--mrc-tooltip-x"), bubble.style.getPropertyValue("--mrc-tooltip-y")]).toEqual(["top", "120px", "300px"]);
  act(() => trigger.blur());
});

it("botão indisponível com motivo: a dica abre com foco e com toque/clique, e o clique segue bloqueado", () => {
  let calls = 0;
  act(() => root.render(<Button disabled disabledReason="Conclua a conferência antes de aprovar." onClick={() => calls++}>Aprovar</Button>));
  const button = el.querySelector("button");
  expect(tip(button).getAttribute("role")).toBe("tooltip");
  act(() => button.click()); flush();
  expect(calls).toBe(0);
  expect(tip(button).dataset.state).toBe("open");
  act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  expect(tip(button).dataset.state).toBe("closed");
  act(() => button.focus()); flush();
  expect(tip(button).dataset.state).toBe("open");
  act(() => button.blur());
  expect(tip(button).dataset.state).toBe("closed");
});

it("sem conteúdo, devolve o filho intacto", () => {
  act(() => root.render(<Tooltip content=""><button type="button">Ação</button></Tooltip>));
  expect(el.querySelector("button").hasAttribute("aria-describedby")).toBe(false);
  expect(document.querySelector("[role=tooltip]")).toBe(null);
});

it("aberta pelo ponteiro com o foco num campo, Escape fecha a dica e também chega ao diálogo", () => {
  let dialogEscapes = 0;
  act(() => root.render(<div onKeyDown={event => { if (event.key === "Escape") dialogEscapes++; }}><input aria-label="Campo"/><Tooltip content="Dica"><button type="button">Ação</button></Tooltip></div>));
  const field = el.querySelector("input"), trigger = el.querySelector("button");
  act(() => field.focus());
  pointer(trigger, "pointerenter");
  flush(400);
  expect(tip(trigger).dataset.state).toBe("open");
  act(() => { field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
  expect(tip(trigger).dataset.state).toBe("closed");
  expect(dialogEscapes).toBe(1);
});
