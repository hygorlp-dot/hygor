import { describe, expect, it } from "vitest";
import { resumoDaCotacao as resumo } from "./quote-map.js";

// O formato de moeda usa espaço inseparável entre "R$" e o valor; o teste compara com espaço comum.
const resumoDaCotacao = (...args) => resumo(...args).map(frase => frase.replace(/\u00a0/g, " "));

const nomes = { f1: "Alfa", f2: "Beta" };
const nome = id => nomes[id] || "";
const cotacao = (propostas, extra = {}) => ({
  id: "c1", status: "aberta",
  itens: [{ id: "i1", materialId: "m1", qtd: 10 }, { id: "i2", materialId: "m2", qtd: 4 }],
  propostas, ...extra,
});

describe("resumo da cotação em frases", () => {
  it("diz quem ganha em cada item e quanto se economiza ao dividir", () => {
    const frases = resumoDaCotacao(cotacao([
      { id: "p1", fornecedorId: "f1", prazoDias: 5, precos: { i1: 10, i2: 50 } },
      { id: "p2", fornecedorId: "f2", prazoDias: 2, precos: { i1: 12, i2: 40 } },
    ]), nome);
    expect(frases[0]).toBe("2 itens a decidir, com preço de 2 fornecedores.");
    expect(frases[1]).toBe("Menor preço: Alfa em 1 item; Beta em 1 item.");
    // Tudo de Beta: 120 + 160 = 280. Dividido: 100 + 160 = 260.
    expect(frases[2]).toContain("Comprar tudo de Beta custa R$ 280,00.");
    expect(frases[2]).toContain("R$ 260,00");
    expect(frases[2]).toContain("R$ 20,00 a menos (7,1%), em 2 pedidos.");
    expect(frases.at(-1)).toBe("Prazo de entrega: Beta, 2 dias; Alfa, 5 dias.");
  });

  it("reconhece quando um só fornecedor já é a combinação mais barata", () => {
    const frases = resumoDaCotacao(cotacao([
      { id: "p1", fornecedorId: "f1", precos: { i1: 10, i2: 40 } },
      { id: "p2", fornecedorId: "f2", precos: { i1: 12, i2: 45 } },
    ]), nome);
    expect(frases[1]).toBe("Menor preço: Alfa em 2 itens.");
    expect(frases[2]).toBe("Comprar tudo de Alfa custa R$ 260,00 e já é a combinação mais barata.");
    expect(frases).toHaveLength(3);
  });

  it("avisa item sem concorrência e quando ninguém cotou tudo", () => {
    const frases = resumoDaCotacao(cotacao([
      { id: "p1", fornecedorId: "f1", precos: { i1: 10 } },
      { id: "p2", fornecedorId: "f2", precos: { i2: 40 } },
    ]), nome);
    expect(frases[2]).toBe("Nenhum fornecedor cotou todos os itens. Pelo menor preço de cada item, o total é R$ 260,00, em 2 pedidos.");
    expect(frases[3]).toBe("2 itens têm só uma proposta; justificativa recomendada.");
  });

  it("ignora itens já decididos e devolve vazio sem preço", () => {
    const decidida = cotacao([{ id: "p1", fornecedorId: "f1", precos: { i1: 10, i2: 40 } }], { decisoes: { i1: { propostaId: "p1", pedidoId: "x" } } });
    expect(resumoDaCotacao(decidida, nome)[0]).toBe("1 item a decidir, com preço de 1 fornecedor.");
    expect(resumoDaCotacao(cotacao([]), nome)).toEqual([]);
    expect(resumoDaCotacao(null, nome)).toEqual([]);
  });
});
