import { describe, expect, it } from "vitest";
import {
  dividirCentavosPorEtapa, dividirValorPorEtapa, etapasDaObraParaRateio, itemDividido, normalizarRateioEtapas,
  quantidadePrincipal, rateioHerdado, validarRateioEtapas,
} from "./stage-split.js";

// Cenário do aço: 14 barras de 4,2 mm a R$ 8,70 = R$ 121,80.
const aco = (rateioEtapas = []) => ({ id: "i1", qtd: 14, precoUnit: 8.7, orcNivel1Id: "fund", orcItemId: "item-fund", rateioEtapas });

describe("divisão de item de pedido entre etapas", () => {
  it("item sem divisão fica inteiro na etapa principal (pedidos antigos)", () => {
    expect(dividirCentavosPorEtapa({ qtd: 14, orcNivel1Id: "fund", orcItemId: "x" }, 12180))
      .toEqual([{ orcNivel1Id: "fund", orcItemId: "x", principal: true, qtd: 14, cents: 12180 }]);
    expect(itemDividido({ qtd: 1 })).toBe(false);
  });

  it("divide por quantidade e a principal fica com o restante", () => {
    const partes = dividirCentavosPorEtapa(aco([{ orcNivel1Id: "terreo", qtd: 3.5 }, { orcNivel1Id: "pav1", qtd: 3.5 }, { orcNivel1Id: "cob", qtd: 3.5 }]), 12180);
    expect(partes.map(p => [p.orcNivel1Id, p.qtd, p.cents])).toEqual([
      ["fund", 3.5, 3045], ["terreo", 3.5, 3045], ["pav1", 3.5, 3045], ["cob", 3.5, 3045],
    ]);
    expect(partes[0].orcItemId).toBe("item-fund");
    expect(partes.slice(1).every(p => p.orcItemId === "")).toBe(true);
  });

  it("a soma das partes é sempre o total, mesmo com dízima", () => {
    const item = { qtd: 3, orcNivel1Id: "a", rateioEtapas: [{ orcNivel1Id: "b", qtd: 1 }, { orcNivel1Id: "c", qtd: 1 }] };
    const partes = dividirCentavosPorEtapa(item, 100);
    expect(partes.reduce((s, p) => s + p.cents, 0)).toBe(100);
    expect(partes.every(p => p.cents >= 0)).toBe(true);
  });

  it("etapas extras com toda a quantidade não deixam centavos negativos", () => {
    const item = { qtd: 3, orcNivel1Id: "a", rateioEtapas: [{ orcNivel1Id: "b", qtd: 1 }, { orcNivel1Id: "c", qtd: 1 }, { orcNivel1Id: "d", qtd: 1 }] };
    const partes = dividirCentavosPorEtapa(item, 101);
    expect(partes.reduce((s, p) => s + p.cents, 0)).toBe(101);
    expect(partes.every(p => p.cents >= 0)).toBe(true);
    expect(partes[0]).toMatchObject({ orcNivel1Id: "a", qtd: 0, cents: 0 });
  });

  it("dados que passam do total são limitados à quantidade comprada", () => {
    const partes = dividirCentavosPorEtapa({ qtd: 2, orcNivel1Id: "a", rateioEtapas: [{ orcNivel1Id: "b", qtd: 5 }] }, 1000);
    expect(partes.map(p => [p.orcNivel1Id, p.qtd, p.cents])).toEqual([["a", 0, 0], ["b", 2, 1000]]);
  });

  it("versão em reais mantém a soma", () => {
    const partes = dividirValorPorEtapa(aco([{ orcNivel1Id: "terreo", qtd: 4 }]), 121.8);
    expect(partes.map(p => p.valor)).toEqual([87, 34.8]);
  });

  it("normaliza e calcula a quantidade da principal", () => {
    expect(normalizarRateioEtapas([{ orcNivel1Id: " b ", qtd: "2" }, { orcNivel1Id: "", qtd: 1 }, { orcNivel1Id: "c", qtd: 0 }]))
      .toEqual([{ orcNivel1Id: "b", qtd: 2 }]);
    expect(quantidadePrincipal(aco([{ orcNivel1Id: "terreo", qtd: 4 }]))).toBe(10);
  });

  it("valida etapa principal, repetição, quantidade e existência", () => {
    expect(validarRateioEtapas(aco())).toBe("");
    expect(validarRateioEtapas({ ...aco([{ orcNivel1Id: "b", qtd: 1 }]), orcNivel1Id: "" })).toMatch(/etapa principal/);
    expect(validarRateioEtapas(aco([{ orcNivel1Id: "fund", qtd: 1 }]))).toMatch(/uma vez/);
    expect(validarRateioEtapas(aco([{ orcNivel1Id: "b", qtd: 1 }, { orcNivel1Id: "b", qtd: 1 }]))).toMatch(/uma vez/);
    expect(validarRateioEtapas(aco([{ orcNivel1Id: "b", qtd: 0 }]))).toMatch(/maior que zero/);
    expect(validarRateioEtapas(aco([{ orcNivel1Id: "b", qtd: 15 }]))).toMatch(/passa da quantidade/);
    expect(validarRateioEtapas(aco([{ orcNivel1Id: "b", qtd: 1 }]), new Set(["fund"]))).toMatch(/não existe/);
    expect(validarRateioEtapas(aco([{ orcNivel1Id: "b", qtd: 14 }]), new Set(["fund", "b"]))).toBe("");
  });

  it("item da solicitação usa a quantidade de compra", () => {
    const sol = { quantidade: 60, orcNivel1Id: "cob", rateioEtapas: [{ orcNivel1Id: "comp", qtd: 18 }] };
    expect(quantidadePrincipal(sol)).toBe(42);
    expect(dividirValorPorEtapa(sol, 454.2).map(p => p.valor)).toEqual([317.94, 136.26]);
    expect(validarRateioEtapas({ ...sol, rateioEtapas: [{ orcNivel1Id: "comp", qtd: 61 }] })).toMatch(/passa da quantidade/);
  });

  it("herança mantém as quantidades e só reduz quando não cabem", () => {
    const origem = { rateioEtapas: [{ orcNivel1Id: "a", qtd: 3 }, { orcNivel1Id: "b", qtd: 3 }] };
    expect(rateioHerdado(origem, 10)).toEqual([{ orcNivel1Id: "a", qtd: 3 }, { orcNivel1Id: "b", qtd: 3 }]);
    expect(rateioHerdado(origem, 4)).toEqual([{ orcNivel1Id: "a", qtd: 2 }, { orcNivel1Id: "b", qtd: 2 }]);
    expect(rateioHerdado(origem, 0)).toEqual([]);
    expect(rateioHerdado({}, 10)).toEqual([]);
  });

  it("etapas aceitas são as de orçamentos não excluídos da obra", () => {
    const data = { orcamentos: [{ obraId: "o", etapas: [{ id: "a" }] }, { obraId: "o", deletedAt: "x", etapas: [{ id: "b" }] }, { obraId: "z", etapas: [{ id: "c" }] }] };
    expect([...etapasDaObraParaRateio(data, "o")]).toEqual(["a"]);
  });
});
