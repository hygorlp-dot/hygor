import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogMaterialSearch, catalogMatches } from "./CatalogMaterialSearch.jsx";

const materiais = [
  { id: "m1", codigo: "MARCELL001", descricao: "PLACA ACM", unidade: "un", ativo: true },
  { id: "m2", codigo: "MARCELL002", descricao: "PLACA DE GESSO", unidade: "m2", ativo: false },
  { id: "m3", codigo: "MARCELL003", descricao: "CIMENTO CP II", unidade: "sc" },
];

const mounted = [];
function montar(props = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const onPick = vi.fn();
  act(() => root.render(<CatalogMaterialSearch materiais={materiais} onPick={onPick} {...props}/>));
  mounted.push({ container, root });
  return { container, onPick };
}
const digitar = (container, valor) => act(() => {
  const input = container.querySelector("input");
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, valor);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
const resultados = container => [...container.querySelectorAll(".purchase-request-result")];

afterEach(() => {
  while (mounted.length) { const { container, root } = mounted.pop(); act(() => root.unmount()); container.remove(); }
});

describe("busca do catálogo próprio em Compras", () => {
  it("encontra o insumo criado em Cadastros por descrição ou código, sem acento nem caixa", () => {
    expect(catalogMatches(materiais, "placa acm").map(m => m.id)).toEqual(["m1"]);
    expect(catalogMatches(materiais, "marcell003").map(m => m.id)).toEqual(["m3"]);
    expect(catalogMatches(materiais, "  ")).toEqual([]);
  });
  it("não oferece insumo inativo", () => {
    expect(catalogMatches(materiais, "placa").map(m => m.id)).toEqual(["m1"]);
  });
  it("lista o resultado ao digitar, entrega o insumo escolhido e limpa a busca", () => {
    const { container, onPick } = montar();
    expect(resultados(container)).toHaveLength(0);
    digitar(container, "acm");
    expect(resultados(container).map(el => el.textContent)).toEqual(["MARCELL001PLACA ACMAdicionar · un"]);
    act(() => resultados(container)[0].click());
    expect(onPick).toHaveBeenCalledWith(materiais[0]);
    expect(container.querySelector("input").value).toBe("");
    expect(resultados(container)).toHaveLength(0);
  });
  it("avisa quando nada corresponde", () => {
    const { container } = montar({ emptyHint: "Nada no catálogo." });
    digitar(container, "tijolo");
    expect(container.textContent).toContain("Nada no catálogo.");
  });
});
