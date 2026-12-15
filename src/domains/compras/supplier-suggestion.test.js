import { describe, expect, it } from "vitest";
import { CATS_MATERIAL, fornecedoresParaMateriais } from "./LegacySupport.jsx";
import { SUPPLIER_CATEGORIES, supplierCategoriesForMaterial } from "../suppliers/categories.js";

const data = {
  materiais: [{ id: "cim", categoria: "estrutural" }, { id: "fio", categoria: "eletrico" }, { id: "sem", categoria: "" }],
  fornecedores: [
    { id: "f-cim", nome: "Cimenteira", categorias: ["cimento"] },
    { id: "f-ele", nome: "Elétrica", categorias: ["eletrico"] },
    { id: "f-casa", nome: "Casa de construção", categorias: ["casa_construcao"] },
    { id: "f-loc", nome: "Locadora", categorias: ["locacao"] },
    { id: "f-inativo", nome: "Inativo", categorias: ["cimento"], ativo: false },
  ],
  pedidos: [{ fornecedorId: "f-loc", status: "enviado", itens: [{ materialId: "cim", qtdRecebida: 5 }] }],
};
const ids = lista => lista.map(row => row.forn.id);

describe("sugestão de fornecedor por material", () => {
  it("sugere quem vende o ramo que atende a categoria do insumo", () => {
    expect(ids(fornecedoresParaMateriais({ ...data, pedidos: [] }, ["cim"])).sort()).toEqual(["f-casa", "f-cim"]);
    expect(ids(fornecedoresParaMateriais({ ...data, pedidos: [] }, ["fio"])).sort()).toEqual(["f-casa", "f-ele"]);
  });

  it("quem atende mais categorias do pedido vem primeiro, e histórico de entrega pesa mais", () => {
    const semHistorico = fornecedoresParaMateriais({ ...data, pedidos: [] }, ["cim", "fio"]);
    expect(semHistorico[0].forn.id).toBe("f-casa");
    expect(semHistorico[0].motivos).toEqual(["atende 2 categorias destes materiais"]);
    expect(fornecedoresParaMateriais(data, ["cim"])[0].forn.id).toBe("f-loc");
  });

  it("não sugere inativo nem quando o insumo não tem categoria", () => {
    expect(ids(fornecedoresParaMateriais(data, ["cim"]))).not.toContain("f-inativo");
    expect(fornecedoresParaMateriais({ ...data, pedidos: [] }, ["sem"])).toEqual([]);
  });

  it("toda categoria de insumo aponta só para ramos que existem", () => {
    const ramos = new Set(SUPPLIER_CATEGORIES.map(c => c.v));
    for (const { v } of CATS_MATERIAL) {
      const atende = supplierCategoriesForMaterial(v);
      expect(atende.length, v).toBeGreaterThan(0);
      expect(atende.filter(ramo => !ramos.has(ramo)), v).toEqual([]);
    }
    expect(supplierCategoriesForMaterial("inexistente")).toEqual([]);
  });
});
