import "fake-indexeddb/auto";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import CompletedPurchaseDialog from "./CompletedPurchaseDialog.jsx";
import { uploadPaymentProof } from "../../../features/financeiro/payment-proof-upload.js";

vi.mock("../../../features/financeiro/payment-proof-upload.js", async original => ({
  ...(await original()),
  uploadPaymentProof: vi.fn(async ({ file }) => ({ workspace: { driveId: "drive" }, document: { id: "doc-1", nome: file.name, url: "https://example.test/pix.pdf" } })),
}));

const obras = [
  { id: "o-caixa", name: "Obra com caixa", hasCaixa: true },
  { id: "o-sem", name: "Obra sem caixa", hasCaixa: false },
];
const data = {
  obras,
  fornecedores: [{ id: "f-1", nome: "Fornecedor", ativo: true }],
  materiais: [{ id: "m-1", codigo: "M1", descricao: "Cimento", unidade: "sc", ativo: true }],
  transacoes: [],
};
const user = { id: "u-1", nome: "Admin", role: "admin" };

const mounted = [];
afterEach(() => {
  mounted.splice(0).forEach(({ root, container }) => { act(() => root.unmount()); container.remove(); });
  document.body.innerHTML = "";
});

function montar(dispatch) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const render = lista => act(() => root.render(<CompletedPurchaseDialog data={{ ...data, obras: lista }} obras={lista} user={user} dispatch={dispatch} onClose={() => {}} onSaved={() => {}}/>));
  render(obras);
  mounted.push({ root, container });
  return render;
}

const campo = rotulo => {
  const label = [...document.querySelectorAll("label")].find(item => item.textContent.trim().startsWith(rotulo));
  if (!label) throw new Error(`Campo não encontrado: ${rotulo}`);
  return document.getElementById(label.htmlFor);
};

function mudar(rotulo, valor) {
  const el = campo(rotulo);
  const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, valor);
  act(() => { el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true })); });
}

function preencherPagoPeloCaixa() {
  mudar("Obra da compra", "o-caixa");
  mudar("Fornecedor", "f-1");
  mudar("Data da compra", "2026-12-01");
  mudar("Material 1", "m-1");
  mudar("Quantidade", "2");
  mudar("Preço unitário", "10");
  mudar("Número da nota", "123");
  mudar("Data de emissão", "2026-12-01");
  mudar("Valor da nota", "20");
  mudar("Pagamento da compra", "pago");
  mudar("Data do pagamento", "2026-12-01");
  mudar("Quem pagou", "caixa_obra");
  expect(campo("Quem pagou").value).toBe("caixa_obra");
}

const confirmar = () => act(async () => {
  [...document.querySelectorAll("button")].find(b => b.textContent === "Confirmar compra").click();
});

describe("CompletedPurchaseDialog", () => {
  it("não grava Caixa da obra depois de trocar para uma obra sem caixa", async () => {
    const dispatch = vi.fn(async () => ({ ok: true }));
    montar(dispatch);
    preencherPagoPeloCaixa();

    mudar("Obra da compra", "o-sem");
    expect(campo("Quem pagou").value).toBe("empresa");

    await confirmar();
    expect(dispatch).toHaveBeenCalledTimes(1);
    const comando = await dispatch.mock.calls[0][0]({});
    expect(comando.payload).toMatchObject({ obraId: "o-sem", pagamento: { origem: "empresa" } });
  });

  it("envia o comprovante uma vez e o entrega junto do pagamento", async () => {
    uploadPaymentProof.mockClear();
    const dispatch = vi.fn().mockResolvedValueOnce({ ok: false, status: 400, reason: "Confira a obra e o fornecedor." }).mockResolvedValue({ ok: true });
    montar(dispatch);
    preencherPagoPeloCaixa();
    const input = document.querySelector('input[type="file"]');
    const file = new File(["x"], "pix.pdf", { type: "application/pdf" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(document.body.textContent).toContain("pix.pdf");

    await confirmar();
    expect(uploadPaymentProof).toHaveBeenCalledWith(expect.objectContaining({ file, folder: "NF 123", date: "2026-12-01" }));
    const comando = await dispatch.mock.calls[0][0]({});
    expect(comando.payload).toMatchObject({ workspace: { driveId: "drive" }, pagamento: { comprovante: { id: "doc-1", nome: "pix.pdf" } } });
    // A recusa do servidor não faz o mesmo arquivo subir de novo.
    await confirmar();
    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(uploadPaymentProof).toHaveBeenCalledTimes(1);
  });

  it("sem comprovante, o pagamento segue sem o campo e sem envio de arquivo", async () => {
    uploadPaymentProof.mockClear();
    const dispatch = vi.fn(async () => ({ ok: true }));
    montar(dispatch);
    preencherPagoPeloCaixa();
    await confirmar();
    const comando = await dispatch.mock.calls[0][0]({});
    expect(comando.payload.pagamento).not.toHaveProperty("comprovante");
    expect(uploadPaymentProof).not.toHaveBeenCalled();
  });

  it("recusa o envio se o caixa da obra for desativado com o diálogo aberto", async () => {
    const dispatch = vi.fn(async () => ({ ok: true }));
    const render = montar(dispatch);
    preencherPagoPeloCaixa();
    render(obras.map(obra => ({ ...obra, hasCaixa: false })));
    await confirmar();
    expect(dispatch).not.toHaveBeenCalled();
    expect(document.querySelector("[role=alert]").textContent).toContain("O caixa desta obra não está ativado");
  });

  it("lê 1.000 como mil unidades no pedido, não como uma", async () => {
    const dispatch = vi.fn(async () => ({ ok: true }));
    montar(dispatch);
    mudar("Obra da compra", "o-sem");
    mudar("Fornecedor", "f-1");
    mudar("Data da compra", "2026-12-01");
    mudar("Material 1", "m-1");
    mudar("Quantidade", "1.000");
    expect(document.body.textContent).toContain("Lido como 1.000");
    mudar("Preço unitário", "2");
    mudar("Número da nota", "124");
    mudar("Data de emissão", "2026-12-01");
    mudar("Valor da nota", "2000");
    await confirmar();
    expect(dispatch).toHaveBeenCalledTimes(1);
    const comando = await dispatch.mock.calls[0][0]({});
    expect(comando.payload.itens).toEqual([{ materialId: "m-1", qtd: 1000, precoUnit: 2 }]);
    expect(comando.payload.nota.valor).toBe(2000);
  });
});
