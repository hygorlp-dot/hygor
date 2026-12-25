import React, { useState } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button, Dialog } from "./index.js";
import { RecordMore } from "./RecordMore.jsx";

const mounted = [];
function render(ui) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(ui));
  mounted.push({ container, root });
  return container;
}

afterEach(() => {
  while (mounted.length) {
    const { container, root } = mounted.pop();
    act(() => root.unmount());
    container.remove();
  }
  document.body.querySelectorAll(".arcd-dialog-backdrop").forEach(node => node.remove());
});

// Item de menu que abre diálogo sem triggerRef, como o Modal legado: o retorno
// depende do elemento focado quando o diálogo abre.
function MenuWithDialog() {
  const [open, setOpen] = useState(false);
  return <>
    <RecordMore label="Cadastros da frota" text="Cadastros">
      <Button variant="quiet" onClick={() => setOpen(true)}>Proprietários</Button>
      <Button variant="quiet" disabled>Indisponível</Button>
    </RecordMore>
    <Dialog open={open} onOpenChange={setOpen} title="Proprietários">Conteúdo</Dialog>
  </>;
}

describe("RecordMore", () => {
  it("fecha o menu ao escolher um item e devolve o foco ao botão do menu ao fechar o diálogo", () => {
    const container = render(<MenuWithDialog />);
    const details = container.querySelector("details.record-more");
    const summary = details.querySelector("summary");
    act(() => { details.open = true; });
    const item = [...details.querySelectorAll("button")].find(button => button.textContent === "Proprietários");
    item.focus();
    act(() => item.click());
    expect(details.open).toBe(false);
    expect(document.querySelector('[role="dialog"]')).toBeTruthy();
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(summary);
  });

  it("clique fora de um item (rótulo, área vazia) não fecha o menu", () => {
    const onClick = vi.fn();
    const container = render(<RecordMore label="Mais ações"><small>Marcação bloqueada</small><Button onClick={onClick}>Ação</Button></RecordMore>);
    const details = container.querySelector("details");
    act(() => { details.open = true; });
    act(() => details.querySelector("small").click());
    expect(details.open).toBe(true);
    act(() => details.querySelector("button").click());
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(details.open).toBe(false);
  });

  it("Escape fecha e devolve o foco ao botão do menu", () => {
    const container = render(<RecordMore label="Mais ações"><Button>Ação</Button></RecordMore>);
    const details = container.querySelector("details");
    act(() => { details.open = true; });
    const item = details.querySelector("button");
    item.focus();
    act(() => item.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(details.querySelector("summary"));
  });
});
