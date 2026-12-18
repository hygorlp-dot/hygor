import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import MaterialPriceHistory from "./MaterialPriceHistory.jsx";

vi.mock("../../../components/charts/LazyRecharts", () => {
  const Stub = ({ children }) => <div data-chart>{children}</div>;
  return { Line: Stub, LineChart: Stub, ResponsiveContainer: Stub, Tooltip: Stub, XAxis: Stub, YAxis: Stub };
});
const writeTables = vi.fn(async () => {});
vi.mock("../../../lib/spreadsheet", () => ({ writeTables: (...args) => writeTables(...args) }));

const mounted = [];
const norm = text => String(text || "").replace(/\s+/g, " ").trim();
const cost = { frete: 0, desconto: 0, impostos: 0, despesas: 0 };
const line = (id, price, date, qty = 10, extra = {}) => ({ id, materialId: "m1", qtd: qty, qtdRecebida: qty, unidadeRef: "SC", unidadeCompra: "SC", fatorConversao: 1, precoUnitCotado: price, precoUnit: price, recebimentos: [{ data: date, qtd: qty }], ...extra });
const data = {
  materiais: [{ id: "m1", descricao: "Cimento CP-II", unidade: "SC" }, { id: "m2", descricao: "Areia média", unidade: "M3" }],
  fornecedores: [{ id: "f1", nome: "Casa do Construtor" }],
  pedidos: [
    { id: "p1", obraId: "a", numero: "PC1", fornecedorId: "f1", status: "enviado", data: "2026-10-01", custoFinal: cost, itens: [line("i1", 30, "2026-10-02")] },
    { id: "p2", obraId: "a", numero: "PC2", fornecedorId: "f1", status: "enviado", data: "2026-11-01", custoFinal: cost, itens: [line("i2", 33, "2026-11-02")] },
    { id: "p3", obraId: "b", numero: "PC3", fornecedorId: "f1", status: "enviado", data: "2026-11-05", custoFinal: cost, itens: [line("i3", 40, "2026-11-06", 5, { materialId: "m2", unidadeRef: "M3", unidadeCompra: "M3" })] },
  ],
};
const works = [{ id: "a", name: "Obra Alfa" }, { id: "b", name: "Obra Beta" }];

function render(props = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const handlers = { onOpen: vi.fn(), onReturnToPanorama: vi.fn() };
  act(() => root.render(<MaterialPriceHistory data={data} works={works} {...handlers} {...props} />));
  mounted.push({ container, root });
  return { container, ...handlers };
}
afterEach(() => {
  while (mounted.length) { const { container, root } = mounted.pop(); act(() => root.unmount()); container.remove(); }
  writeTables.mockReset();
});
const field = label => {
  const el = [...document.querySelectorAll("label")].find(item => norm(item.textContent) === label);
  return el ? document.getElementById(el.htmlFor) : null;
};
const setValue = (label, value) => {
  const el = field(label);
  const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  act(() => { el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true })); });
};
const button = text => [...document.querySelectorAll("button")].find(item => norm(item.textContent).includes(text));

describe("histórico de preços por material", () => {
  it("pede um material antes de mostrar preços", () => {
    const { container } = render();
    expect(norm(container.textContent)).toContain("Selecione um material para consultar preços");
  });

  it("resume último, menor, média e variação e abre a compra de origem", () => {
    const { container, onOpen } = render();
    setValue("Material do histórico", "m1");
    const text = norm(container.textContent);
    expect(text).toContain("Último preço");
    expect(text).toMatch(/R\$\s?33,00/);
    expect(text).toMatch(/R\$\s?30,00/);
    expect(text).toContain("2 registros");
    expect(container.querySelector("[data-chart]")).not.toBeNull();
    act(() => { button("Abrir compra PC2").click(); });
    expect(onOpen).toHaveBeenCalledWith("p2");
  });

  it("filtra por obra, pesquisa e período, e recusa período invertido", () => {
    const { container } = render();
    setValue("Obra do histórico", "b");
    setValue("Pesquisar material", "areia");
    setValue("Material do histórico", "m2");
    expect(norm(container.textContent)).toContain("1 registro");
    setValue("Data inicial", "2026-12-01");
    setValue("Data final", "2026-11-01");
    expect(container.querySelector('[role="alert"]').textContent).toContain("A data inicial deve ser anterior");
    setValue("Data final", "2026-12-31");
    expect(norm(container.textContent)).toContain("Nenhuma compra neste recorte");
  });

  it("muda a base, o preço comparado e o fornecedor sem perder o material", () => {
    const { container } = render();
    setValue("Material do histórico", "m1");
    setValue("Base do histórico", "orders");
    setValue("Preço comparado", "raw");
    setValue("Fornecedor do histórico", "f1");
    expect(norm(container.textContent)).toContain("2 registros");
    expect(norm(container.textContent)).toContain("Evolução de preço dos itens");
  });

  it("exporta o recorte e avisa quando a exportação falha", async () => {
    render();
    setValue("Material do histórico", "m1");
    await act(async () => { button("Exportar histórico").click(); });
    expect(writeTables).toHaveBeenCalledWith([expect.any(Object)], "historico-precos-material.xlsx");
    writeTables.mockRejectedValueOnce(new Error("falhou"));
    await act(async () => { button("Exportar histórico").click(); });
    expect(document.querySelector('[role="alert"]').textContent).toContain("Não foi possível exportar");
  });

  it("volta ao panorama quando aberto de lá, com o material já escolhido", () => {
    const { container, onReturnToPanorama } = render({ origin: { workId: "a", materialId: "m1", basis: "received" } });
    expect(norm(container.textContent)).toContain("2 registros");
    act(() => { button("Voltar ao panorama").click(); });
    expect(onReturnToPanorama).toHaveBeenCalled();
  });
});
