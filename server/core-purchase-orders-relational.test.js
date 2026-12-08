import { describe, expect, it } from "vitest";
import {
  assemblePurchaseOrders, corePurchaseOrdersApplyArgs, splitPurchaseOrders,
} from "./procurement-registry-shadow.js";
import { compareCoreRelationalEquivalence, inspectLegacySections } from "./core-relational-equivalence.js";

// Cenário com os casos que mudam o razão se a ida e volta falhar:
// pagamento sem id, dois pagamentos iguais, pagamento de nota ligado ao do
// pedido (pedidoPagamentoId) e caixa espelhando pagamento do pedido.
const data = () => ({
  obras: [{ id: "obra-1", nome: "Obra 1" }],
  fornecedores: [{ id: "forn-1", nome: "Fornecedor" }],
  pedidos: [
    {
      status: "enviado", id: "ped-1", obraId: "obra-1", fornecedorId: "forn-1", numero: "PC-1",
      data: "2026-11-03", valorTotal: 1000,
      pagamentos: [
        { valor: 100, data: "2026-11-05", origem: "empresa" },
        { valor: 100, data: "2026-11-05", origem: "empresa" },
        { id: "pg-3", valor: 300, data: "2026-11-06", transacaoId: "tx-3" },
      ],
      itens: [{ id: "it-1", quantidade: 10, precoUnit: 100 }],
    },
    { id: "ped-2", obraId: "obra-1", fornecedorId: "forn-1", numero: "PC-2", status: "enviado", data: "2026-11-10",
      itens: [{ quantidade: 2, precoUnit: 50 }] },
  ],
  notasFiscais: [{
    id: "nf-1", pedidoId: "ped-1", obraId: "obra-1", numero: "55", status: "aprovada",
    valorBruto: 300, emissao: "2026-11-06",
    pagamentos: [{ id: "pnf-1", valor: 300, data: "2026-11-06", pedidoPagamentoId: "pg-3", transacaoId: "tx-3" }],
  }],
  caixaObra: [{ id: "cx-1", obraId: "obra-1", tipo: "despesa", valor: 100, data: "2026-11-05", pagamentoId: "pg-x" }],
});

// Simula a gravação: linhas como o banco devolve (payload já como objeto,
// igual ao driver ao ler uma coluna json).
const roundTrip = pedidos => {
  const { orders, payments } = splitPurchaseOrders(pedidos);
  return assemblePurchaseOrders(
    orders.map(row => ({ ...row, has_payments: row.hasPayments, payload: JSON.parse(row.payload) })),
    payments.map(row => ({ order_id: row.orderId, position: row.position, payload: JSON.parse(row.payload) })),
  );
};

describe("pedidos relacionais: ida e volta", () => {
  it("devolve o mesmo texto e o mesmo razão do blob", () => {
    const source = data();
    expect(JSON.stringify(roundTrip(source.pedidos))).toBe(JSON.stringify(source.pedidos));
    expect(compareCoreRelationalEquivalence(source, { pedidos: roundTrip(source.pedidos) })).toEqual([]);
  });

  it("mantém pagamentos idênticos e sem id como linhas separadas, sem inventar id", () => {
    const { payments } = splitPurchaseOrders(data().pedidos);
    expect(payments.filter(row => row.orderId === "ped-1").map(row => [row.position, row.legacyId, row.amountCents]))
      .toEqual([[0, null, 10000], [1, null, 10000], [2, "pg-3", 30000]]);
    expect(roundTrip(data().pedidos)[0].pagamentos[0]).not.toHaveProperty("id");
  });

  it("preserva a posição da chave pagamentos no objeto", () => {
    const { orders } = splitPurchaseOrders(data().pedidos);
    expect(Object.keys(JSON.parse(orders[0].payload))).toEqual(Object.keys(data().pedidos[0]));
    expect(JSON.parse(orders[0].payload).pagamentos).toBeNull();
    expect(orders[1].hasPayments).toBe(false);
    expect(roundTrip(data().pedidos)[1]).not.toHaveProperty("pagamentos");
  });

  it("deriva valor, data e competência pelas regras do razão", () => {
    const { orders } = splitPurchaseOrders(data().pedidos);
    expect(orders.map(row => [row.totalCents, row.orderDate, row.competence])).toEqual([
      [100000, "2026-11-03", "2026-11"], [10000, "2026-11-10", "2026-11"],
    ]);
  });

  it("detecta pagamentos fora de ordem e chaves reordenadas", () => {
    const source = data();
    const swapped = roundTrip(source.pedidos);
    swapped[0].pagamentos = [swapped[0].pagamentos[2], swapped[0].pagamentos[0], swapped[0].pagamentos[1]];
    expect(compareCoreRelationalEquivalence(source, { pedidos: swapped }).map(item => item.check))
      .toContain("texto");
    const reordered = roundTrip(source.pedidos).map(order =>
      Object.fromEntries(Object.entries(order).sort(([a], [b]) => a.localeCompare(b))));
    expect(compareCoreRelationalEquivalence(source, { pedidos: reordered })).toEqual([{ check: "texto", section: "pedidos" }]);
  });

  it("ignora lápides ao montar", () => {
    const { orders, payments } = splitPurchaseOrders(data().pedidos);
    const rows = orders.map(row => ({ ...row, archived_at: row.id === "ped-2" ? "2026-12-01" : null }));
    const assembled = assemblePurchaseOrders(rows, payments.map(row => ({ ...row, archived_at: row.position === 1 ? "x" : null })));
    expect(assembled.map(order => order.id)).toEqual(["ped-1"]);
    expect(assembled[0].pagamentos).toHaveLength(2);
  });

  it("recusa entrada que perderia pedido em vez de descartar em silêncio", () => {
    expect(() => splitPurchaseOrders([{ numero: "sem id" }])).toThrow(/não tem id/);
    expect(() => splitPurchaseOrders([{ id: "a" }, { id: "a" }])).toThrow(/mais de uma vez/);
    expect(() => splitPurchaseOrders(["texto"])).toThrow(/não é um objeto/);
  });

  it("escrita ao vivo envia só os pedidos alterados, com a posição do array inteiro", () => {
    const args = corePurchaseOrdersApplyArgs("arcd", data().pedidos, { ids: ["ped-2"] });
    expect(args.p_complete).toBe(false);
    expect(args.p_orders.map(row => [row.id, row.position])).toEqual([["ped-2", 1]]);
    expect(args.p_payments).toEqual([]);
    expect(corePurchaseOrdersApplyArgs("arcd", data().pedidos).p_complete).toBe(true);
  });
});

describe("diagnóstico das seções legadas", () => {
  it("conta itens sem id, repetidos e não objeto sem expor conteúdo", () => {
    const source = data();
    source.caixaObra.push({ id: "cx-1", valor: 1 }, null);
    const report = inspectLegacySections(source);
    expect(report.pedidos).toMatchObject({ presente: true, total: 2, semId: 0 });
    expect(report.pedidos.filhos.pagamentos).toMatchObject({ total: 3, semId: 2 });
    expect(report.caixaObra).toMatchObject({ total: 3, naoObjeto: 1, idRepetido: 1 });
    expect(JSON.stringify(report)).not.toContain("PC-1");
  });
});
