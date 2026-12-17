import { describe, expect, it } from "vitest";
import { calcOrcadoComprado } from "./budget-tracking.js";
import { openPurchaseCommitments } from "../financeiro/cost-forecast.js";
import { buildFinancialLedger, selectCommitments, toCents } from "../financeiro/ledger.js";
import { calcControleCustosOrcamento } from "../orcamentos/legacy-reference.js";
import { forecastStageRoot } from "../financeiro/forecast-duplication.js";
import { stockForecast } from "../financeiro/stock-forecast.js";

// Aço comprado para a obra toda: 100 kg a R$ 10 = R$ 1.000,00, com 10 kg
// recebidos. Etapa principal Fundação; Estrutura e Cobertura com 30 kg cada.
// Fundação fica com o restante: 40 kg = R$ 400,00.
const orcamento = {
  id: "orc-1", obraId: "o-1",
  etapas: [{ id: "fund", nome: "Fundação", ordem: 1 }, { id: "estr", nome: "Estrutura", ordem: 2 }, { id: "cob", nome: "Cobertura", ordem: 3 }],
  itens: [{ id: "a", etapaId: "fund", quantidade: 1, precoUnit: 5000 }, { id: "b", etapaId: "estr", quantidade: 1, precoUnit: 5000 }, { id: "c", etapaId: "cob", quantidade: 1, precoUnit: 5000 }],
};
const pedido = rateioEtapas => ({
  id: "p-aco", numero: "PC-1", obraId: "o-1", status: "enviado", data: "2026-12-10",
  itens: [{ id: "i-aco", materialId: "m-aco", qtd: 100, precoUnit: 10, qtdRecebida: 10, orcNivel1Id: "fund", rateioEtapas }],
});
const base = rateioEtapas => ({
  obras: [{ id: "o-1" }],
  budgetBaselines: [{ obraId: "o-1", tipo: "controle", ativo: true, budgetId: "orc-1" }],
  orcamentos: [orcamento],
  materiais: [{ id: "m-aco", descricao: "Aço", unidade: "KG" }],
  pedidos: [pedido(rateioEtapas)],
  notasFiscais: [],
});
const dividido = [{ orcNivel1Id: "estr", qtd: 30 }, { orcNivel1Id: "cob", qtd: 30 }];
const linhas = data => Object.fromEntries(calcOrcadoComprado(data, "o-1").linhas.map(l => [l.it.id, [l.comprometido, l.recebido]]));

describe("pedido dividido entre etapas nos consumidores", () => {
  it("orçado × comprometido mostra cada etapa e a soma é o total do pedido", () => {
    expect(linhas(base(dividido))).toEqual({ fund: [400, 40], estr: [300, 30], cob: [300, 30] });
    // Sem divisão, tudo continua na etapa principal (pedidos antigos).
    expect(linhas(base(undefined))).toEqual({ fund: [1000, 100], estr: [0, 0], cob: [0, 0] });
  });

  it("o pedido aparece na lista de cada etapa com a sua parte", () => {
    const r = calcOrcadoComprado(base(dividido), "o-1");
    expect(r.linhas.map(l => [l.it.id, l.pedidos.map(p => [p.id, p.valor])])).toEqual([
      ["fund", [["p-aco", 400]]], ["estr", [["p-aco", 300]]], ["cob", [["p-aco", 300]]],
    ]);
  });

  it("comprometido em aberto divide o saldo do razão sem duplicar", () => {
    const data = base(dividido);
    const ledger = buildFinancialLedger(data);
    const root = id => forecastStageRoot(orcamento, id);
    const result = openPurchaseCommitments(data, "o-1", orcamento, root, new Set(), ledger);
    const saldo = selectCommitments(ledger, { obraId: "o-1" }).items.find(i => i.sourceType === "pedido").balanceCents;
    expect(saldo).toBe(toCents(1000));
    expect(Object.fromEntries(result)).toEqual({ fund: 40000, estr: 30000, cob: 30000 });
  });

  it("razão e DRE continuam com um compromisso só, no valor total", () => {
    const antes = buildFinancialLedger(base(undefined)).events.filter(e => e.sourceType === "pedido");
    const depois = buildFinancialLedger(base(dividido)).events.filter(e => e.sourceType === "pedido");
    expect(depois.map(e => [e.id, e.effect, e.amountCents])).toEqual(antes.map(e => [e.id, e.effect, e.amountCents]));
    expect(depois).toHaveLength(1);
    expect(depois[0].amountCents).toBe(100000);
  });

  it("valor solicitado também é dividido pela solicitação", () => {
    const data = { ...base(undefined), pedidos: [], solicitacoesCompra: [{ id: "s", obraId: "o-1", status: "enviada",
      itens: [{ id: "si", quantidade: 100, precoRef: 10, unidadeRef: "KG", unidadeCompra: "KG", fatorConversao: 1, orcNivel1Id: "fund", rateioEtapas: dividido }] }] };
    const r = calcControleCustosOrcamento(data, orcamento);
    expect(Object.fromEntries(r.etapas.map(e => [e.id, e.solicitado]))).toEqual({ fund: 400, estr: 300, cob: 300 });
  });

  it("controle de custos do orçamento divide comprometido e recebido", () => {
    const r = calcControleCustosOrcamento(base(dividido), orcamento);
    expect(Object.fromEntries(r.etapas.map(e => [e.id, [e.comprometido, e.recebido]]))).toEqual({ fund: [400, 40], estr: [300, 30], cob: [300, 30] });
  });
});

describe("estoque de item dividido depois do recebimento", () => {
  // Aço orçado: 400 kg na Fundação e 600 kg na Estrutura. Pedido de 1000 kg,
  // principal Fundação e 600 kg na Estrutura. A entrada do recebimento leva
  // só a etapa principal (receipt.js); a previsão reparte pela divisão.
  const orc = { id: "orc-1", obraId: "o-1", etapas: [{ id: "fund", nome: "Fundação" }, { id: "estr", nome: "Estrutura" }],
    itens: [{ id: "a", etapaId: "fund", tipo: "insumo", materialId: "m-aco", codigo: "ACO", descricao: "Aço", unidade: "KG", quantidade: 400, precoUnit: 10, vinculo: "confirmado" },
      { id: "b", etapaId: "estr", tipo: "insumo", materialId: "m-aco", codigo: "ACO", descricao: "Aço", unidade: "KG", quantidade: 600, precoUnit: 10, vinculo: "confirmado" }] };
  const cenario = recebido => ({
    obras: [{ id: "o-1" }], orcamentos: [orc], materiais: [{ id: "m-aco", codigo: "ACO", descricao: "Aço", unidade: "KG" }],
    pedidos: [{ id: "p1", obraId: "o-1", status: "enviado", itens: [{ id: "i1", materialId: "m-aco", qtd: 1000, precoUnit: 10, qtdRecebida: recebido, unidadeRef: "KG", fatorConversao: 1, orcNivel1Id: "fund", rateioEtapas: [{ orcNivel1Id: "estr", qtd: 600 }] }] }],
    movEstoque: recebido ? [{ id: "e1", obraId: "o-1", materialId: "m-aco", tipo: "entrada", qtd: recebido, pedidoId: "p1", pedidoItemId: "i1", orcNivel1Id: "fund" }] : [],
  });
  const porEtapa = data => Object.fromEntries(stockForecast(data, "o-1", orc).rows.map(r => [r.stageId, [r.physical, r.openOrders, r.issues]]));

  it("antes e depois do recebimento, cada etapa fica coberta pela sua parte", () => {
    expect(porEtapa(cenario(0))).toEqual({ fund: [0, 400, []], estr: [0, 600, []] });
    expect(porEtapa(cenario(1000))).toEqual({ fund: [400, 0, []], estr: [600, 0, []] });
    const previsao = stockForecast(cenario(1000), "o-1", orc);
    expect(previsao.byStage.get("estr") || 0).toBe(0);
  });
});
