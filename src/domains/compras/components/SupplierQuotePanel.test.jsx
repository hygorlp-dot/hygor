// @vitest-environment jsdom
// Revisão da resposta do portal: zero, em branco e marca mantida por Compras.
import { afterEach, describe, expect, it, vi } from "vitest";
import { botao, campo, clicar, desmontarTudo, montar, preencher, texto } from "../test-fixtures/dom.js";
import SupplierQuotePanel from "./SupplierQuotePanel.jsx";

const nomes = { a: "Cimento", b: "Areia", c: "Brita" };
const data = { fornecedores: [{ id: "f1", nome: "Alfa" }], materiais: Object.entries(nomes).map(([id, descricao]) => ({ id, descricao })) };
const itens = Object.keys(nomes).map(id => ({ id, materialId: id, qtd: 1, unidadeRef: "UN" }));
const quote = {
  id: "c1", version: 2, status: "aberta", itens, propostas: [{ id: "p1", fornecedorId: "f1", precos: {} }],
  respostasFornecedor: [{
    id: "r1", proposalId: "p1", fornecedorId: "f1", status: "pendente", nome: "Vendas", recebidaEm: "2026-12-20T12:00:00Z", total: 9, itens,
    offer: { precos: { a: 9, b: 0 }, prazoDias: 3, condicoesPagamento: "30 dias", documentos: [], custoFinal: { frete: 0, desconto: 0, impostos: 0, despesas: 0 } },
  }],
};
const abrir = dispatchCommand => montar(<SupplierQuotePanel quote={quote} data={data} canManage dispatchCommand={dispatchCommand} currentUser={{ id: "u1", role: "compras", nome: "Compras" }} />);
const linha = nome => texto([...document.querySelectorAll("article li")].find(li => li.textContent.includes(nome)));

afterEach(desmontarTudo);

describe("SupplierQuotePanel", () => {
  it("não mostra item em branco nem recusado como R$ 0,00", async () => {
    await abrir(vi.fn());
    expect(linha("Cimento")).toMatch(/9,00 \/ UN$/);
    expect(linha("Areia")).toBe("Areia · Não fornece este item");
    expect(linha("Brita")).toBe("Brita · Preço a informar");
  });

  it("avisa quais itens com preço continuam indisponíveis por marca de Compras", async () => {
    const dispatch = vi.fn(async () => ({ ok: true, summary: { itensMantidosIndisponiveis: ["a"] } }));
    await abrir(dispatch);
    await preencher(campo("Motivo da revisão · Alfa"), "Conferida");
    await clicar(botao("Aceitar resposta no mapa"));
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(texto(document.querySelector('[role="status"]'))).toMatch(/1 item continua indisponível.*Cimento/);
  });

  it("avisa item em branco que ficou com o preço anterior e o novo total", async () => {
    await abrir(vi.fn(async () => ({ ok: true, summary: { itensMantidosIndisponiveis: [], itensComPrecoAnterior: ["c"], totalRespondido: 9, totalNoMapa: 29 } })));
    await preencher(campo("Motivo da revisão · Alfa"), "Conferida");
    await clicar(botao("Aceitar resposta no mapa"));
    expect(texto(document.querySelector('[role="status"]'))).toMatch(/preço anterior: Brita.*Total respondido: R\$ 9,00\. Total no mapa: R\$ 29,00/);
  });

  it("sem marca mantida, não mostra aviso", async () => {
    await abrir(vi.fn(async () => ({ ok: true, summary: { itensMantidosIndisponiveis: [] } })));
    await preencher(campo("Motivo da revisão · Alfa"), "Conferida");
    await clicar(botao("Aceitar resposta no mapa"));
    expect(document.querySelector('[role="status"]')).toBeNull();
  });
});
