import { describe, expect, it } from "vitest";
import { SINAL_MOV, TIPOS_MOV, baixarPorComposicao, calcSaldos, custoMedioPonderado, materiaisAbaixoMinimo, saldoDe } from "./calculations.js";

describe("SINAL_MOV", () => {
  it("deriva o sinal de cada tipo de movimento a partir de TIPOS_MOV", () => {
    expect(SINAL_MOV.entrada).toBe(1);
    expect(SINAL_MOV.consumo).toBe(-1);
    expect(SINAL_MOV.perda).toBe(-1);
    // Decidido em 22/10/2026: é a sobra que a obra devolve ao estoque (+1),
    // não devolução ao fornecedor.
    expect(SINAL_MOV.devolucao).toBe(1);
    expect(TIPOS_MOV.find(t => t.v === "devolucao").l).toBe("Devolução da obra");
    expect(SINAL_MOV.ajuste).toBe(1);
    expect(Object.keys(SINAL_MOV)).toEqual(TIPOS_MOV.map(t => t.v));
  });
});

describe("calcSaldos / saldoDe", () => {
  it("soma entradas e subtrai consumos por obra+material", () => {
    const saldos = calcSaldos([
      { obraId: "o1", materialId: "m1", tipo: "entrada", qtd: 100 },
      { obraId: "o1", materialId: "m1", tipo: "consumo", qtd: 30 },
      { obraId: "o1", materialId: "m1", tipo: "perda", qtd: 5 },
      { obraId: "o2", materialId: "m1", tipo: "entrada", qtd: 10 },
    ]);
    expect(saldoDe(saldos, "o1", "m1")).toBe(65);
    expect(saldoDe(saldos, "o2", "m1")).toBe(10);
    expect(saldoDe(saldos, "o1", "m2")).toBe(0);
  });

  it("ignora movimentos estornados ou cancelados", () => {
    const saldos = calcSaldos([
      { obraId: "o1", materialId: "m1", tipo: "entrada", qtd: 100 },
      { obraId: "o1", materialId: "m1", tipo: "consumo", qtd: 30, status: "estornado" },
    ]);
    expect(saldoDe(saldos, "o1", "m1")).toBe(100);
  });
});

describe("baixarPorComposicao", () => {
  it("multiplica o coeficiente de cada item pela quantidade executada", () => {
    const comp = { itens: [{ materialId: "cimento", coef: 0.5 }, { materialId: "areia", coef: 1.2 }] };
    expect(baixarPorComposicao(comp, 10)).toEqual([
      { materialId: "cimento", qtd: 5 },
      { materialId: "areia", qtd: 12 },
    ]);
  });

  it("ignora itens sem material ou com coeficiente zero/negativo", () => {
    const comp = { itens: [{ materialId: "", coef: 1 }, { materialId: "x", coef: 0 }, { materialId: "y", coef: -1 }] };
    expect(baixarPorComposicao(comp, 10)).toEqual([]);
  });
});

describe("custoMedioPonderado (C1.5)", () => {
  it("pondera pelas quantidades das entradas ativas, de todas as obras", () => {
    const movs = [
      { materialId: "m1", obraId: "o1", tipo: "entrada", qtd: 100, valorUnit: 10 },
      { materialId: "m1", obraId: "o2", tipo: "entrada", qtd: 300, valorUnit: 14 },
      { materialId: "m1", obraId: "o1", tipo: "consumo", qtd: 50, valorUnit: 99 },
      { materialId: "m1", obraId: "o1", tipo: "entrada", qtd: 999, valorUnit: 1, status: "cancelado" },
      { materialId: "m2", obraId: "o1", tipo: "entrada", qtd: 1, valorUnit: 500 },
    ];
    expect(custoMedioPonderado(movs, "m1")).toBe(13);
  });

  it("sem entrada com custo devolve null", () => {
    expect(custoMedioPonderado([{ materialId: "m1", tipo: "entrada", qtd: 5 }], "m1")).toBeNull();
    expect(custoMedioPonderado([], "m1")).toBeNull();
  });
});


// L13 (27/12/2026): repor = o que falta para o mínimo − solicitação e pedido abertos, na unidade do estoque.
describe("materiaisAbaixoMinimo: reposição descontando o já pedido", () => {
  const base = extra => ({
    obras: [{ id: "o1", name: "Alfa", status: "active" }, { id: "o2", name: "Beta", status: "active" }],
    materiais: [{ id: "cim", descricao: "Cimento", unidade: "kg", estoqueMin: 1000 }, { id: "are", descricao: "Areia", unidade: "m3", estoqueMin: 10 }],
    movEstoque: [
      { obraId: "o1", materialId: "cim", tipo: "entrada", qtd: 200 }, { obraId: "o1", materialId: "are", tipo: "entrada", qtd: 4 },
      { obraId: "o2", materialId: "cim", tipo: "entrada", qtd: 900 },
    ],
    solicitacoesCompra: [], pedidos: [], ...extra,
  });
  const linha = (data, obraId, materialId) => materiaisAbaixoMinimo(data).find(l => l.obraId === obraId && l.materialId === materialId);

  it("sem compra aberta, repor é o déficit inteiro", () => {
    expect(linha(base(), "o1", "cim")).toMatchObject({ saldo: 200, minimo: 1000, jaPedido: 0, repor: 800, semConversao: [] });
  });

  it("soma solicitação sem pedido e saldo a receber de pedido, convertendo a unidade de compra", () => {
    const data = base({
      // 4 sacos de 50 kg = 200 kg; pedido de 10 sacos com 4 recebidos = 6 × 50 = 300 kg.
      solicitacoesCompra: [{ id: "s1", numero: "SC-1", obraId: "o1", status: "enviada", itens: [{ materialId: "cim", quantidade: 4, unidadeRef: "KG", unidadeCompra: "SC", fatorConversao: 50 }] }],
      pedidos: [{ id: "p1", numero: "PC-1", obraId: "o1", status: "parcial", itens: [{ materialId: "cim", qtd: 10, qtdRecebida: 4, unidadeRef: "KG", unidadeCompra: "SC", fatorConversao: 50 }] }],
    });
    expect(linha(data, "o1", "cim")).toMatchObject({ jaPedido: 500, repor: 300 });
    // Outra obra e outro material não são descontados.
    expect(linha(data, "o2", "cim")).toMatchObject({ jaPedido: 0, repor: 100 });
    expect(linha(data, "o1", "are")).toMatchObject({ jaPedido: 0, repor: 6 });
  });

  it("ignora cancelada, com pedido gerado, excluída, pedido recebido ou cancelado e item já recebido inteiro", () => {
    const item = { materialId: "cim", quantidade: 500, qtd: 500 };
    const data = base({
      solicitacoesCompra: [
        { numero: "SC-1", obraId: "o1", status: "cancelada", itens: [item] }, { numero: "SC-2", obraId: "o1", status: "pedido_gerado", itens: [item] },
        { numero: "SC-3", obraId: "o1", status: "em_analise", pedidoId: "p9", itens: [item] }, { numero: "SC-4", obraId: "o1", status: "enviada", deletedAt: "2026-12-01", itens: [item] },
      ],
      pedidos: [
        { numero: "PC-1", obraId: "o1", status: "recebido", itens: [item] }, { numero: "PC-2", obraId: "o1", status: "cancelado", itens: [item] },
        { numero: "PC-3", obraId: "o1", status: "parcial", itens: [{ ...item, qtdRecebida: 500 }] },
      ],
    });
    expect(linha(data, "o1", "cim")).toMatchObject({ jaPedido: 0, repor: 800, semConversao: [] });
  });

  it("pedido em rascunho ou enviado conta; quando cobre o déficit, repor zera e a linha continua abaixo do mínimo", () => {
    const data = base({ pedidos: [
      { numero: "PC-1", obraId: "o1", status: "rascunho", itens: [{ materialId: "cim", qtd: 300 }] },
      { numero: "PC-2", obraId: "o1", status: "enviado", itens: [{ materialId: "cim", qtd: 700 }] },
    ] });
    expect(linha(data, "o1", "cim")).toMatchObject({ saldo: 200, minimo: 1000, jaPedido: 1000, repor: 0 });
  });

  it("sem conversão segura para a unidade do estoque, não desconta e devolve o documento para o aviso", () => {
    const data = base({
      solicitacoesCompra: [
        // Unidade de compra diferente sem fator, e unidade de referência diferente da do cadastro.
        { numero: "SC-7", obraId: "o1", status: "enviada", itens: [{ materialId: "cim", quantidade: 4, unidadeRef: "KG", unidadeCompra: "SC" }] },
        { numero: "SC-8", obraId: "o1", status: "enviada", itens: [{ materialId: "cim", quantidade: 4, unidadeRef: "T", unidadeCompra: "T" }] },
      ],
      pedidos: [{ obraId: "o1", status: "enviado", itens: [{ materialId: "cim", qtd: 100 }] }],
    });
    expect(linha(data, "o1", "cim")).toMatchObject({ jaPedido: 100, repor: 700, semConversao: ["SC-7", "SC-8"] });
  });
});
