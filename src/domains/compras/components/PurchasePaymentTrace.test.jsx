import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import PurchasePaymentTrace from "./PurchasePaymentTrace.jsx";

const row = (patch = {}) => ({ id: "baixa-1", order: { id: "p", numero: "PC-01", obraId: "o" }, date: "2026-11-14",
  origin: "cliente_direto", amountCents: 12000, invoices: [], proofs: [], bankLinks: [],
  target: { type: "pedido", id: "p", paymentId: "pg" }, ...patch });
const mounted = [];
afterEach(() => { mounted.splice(0).forEach(({ root, container }) => { act(() => root.unmount()); container.remove(); }); });

function montar(props) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<PurchasePaymentTrace data={{}} date="2026-11-20" trace={{ titles: [], payments: [row()] }} {...props}/>));
  mounted.push({ root, container });
  return container;
}
const botao = (container, texto) => [...container.querySelectorAll("button")].find(item => item.textContent.trim() === texto);

it("oferece Anexar comprovante na baixa e entrega o arquivo escolhido", () => {
  const onAttachProof = vi.fn();
  const container = montar({ onAttachProof });
  expect(container.textContent).toContain("Sem comprovante vinculado à baixa.");
  expect(botao(container, "Anexar comprovante")).toBeTruthy();
  expect(botao(container, "Anexar comprovante").getAttribute("aria-label")).toMatch(/^Anexar comprovante à baixa de R\$\s120,00 do pedido PC-01$/);
  expect(container.textContent).toContain("PDF ou imagem de até 5,5 MB. Anexar não muda valor, data nem saldo da baixa.");
  const input = container.querySelector('input[type="file"]');
  const file = new File(["x"], "pix.pdf", { type: "application/pdf" });
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(onAttachProof).toHaveBeenCalledWith(expect.objectContaining({ id: "baixa-1" }), file);
});

it("não oferece a ação a quem só consulta, a quem não pode anexar nem em baixa sem destino", () => {
  expect(botao(montar({}), "Anexar comprovante")).toBeUndefined();
  expect(botao(montar({ onAttachProof: () => {}, canAttachProof: () => false }), "Anexar comprovante")).toBeUndefined();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<PurchasePaymentTrace data={{}} date="2026-11-20" onAttachProof={() => {}}
    trace={{ titles: [], payments: [row({ target: null })] }}/>));
  mounted.push({ root, container });
  expect(botao(container, "Anexar comprovante")).toBeUndefined();
});

it("sem confirmação do servidor, troca a escolha de arquivo por Reenviar comprovante", () => {
  const onAttachProof = vi.fn();
  const container = montar({ onAttachProof, proof: { rowId: "baixa-1", retry: "baixa-1", error: true, message: "Sem confirmação do servidor." } });
  expect(botao(container, "Anexar comprovante")).toBeUndefined();
  expect(container.querySelector('[role="alert"]').textContent).toBe("Sem confirmação do servidor.");
  expect(document.activeElement).toBe(botao(container, "Reenviar comprovante"));
  act(() => botao(container, "Reenviar comprovante").click());
  expect(onAttachProof).toHaveBeenCalledWith(expect.objectContaining({ id: "baixa-1" }));
});

it("mantém a região de status montada e nela avisa o envio e o resultado", () => {
  expect(montar({ onAttachProof: () => {} }).querySelector('[role="status"]').textContent).toBe("");
  const sending = montar({ onAttachProof: () => {}, proof: { rowId: "baixa-1", busy: true, message: "Enviando comprovante…" } });
  expect(botao(sending, "Enviando…").disabled).toBe(true);
  const container = montar({ onAttachProof: () => {}, proof: { rowId: "baixa-1", message: "pix.pdf anexado à baixa." } });
  expect(container.querySelector('[role="status"]').textContent).toBe("pix.pdf anexado à baixa.");
  expect(container.querySelector('[role="alert"]')).toBeNull();
});

it("chama de outro comprovante quando a baixa já tem um", () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<PurchasePaymentTrace data={{}} date="2026-11-20" onAttachProof={() => {}}
    trace={{ titles: [], payments: [row({ proofs: [{ id: "a", nome: "a.pdf", url: "https://example.test/a.pdf" }] })] }}/>));
  mounted.push({ root, container });
  expect(botao(container, "Anexar outro comprovante").getAttribute("aria-label")).toContain("Anexar outro comprovante à baixa de");
});
