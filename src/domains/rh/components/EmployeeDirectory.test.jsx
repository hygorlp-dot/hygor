import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { EmployeeDirectory } from "./EmployeeDirectory.jsx";
import { buildEmployeeDirectory } from "../employee-directory.js";

let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); });

const render = (onDismiss, props = {}) => {
  const data = { obras: [{ id: "a", name: "Obra A" }], employees: [{ id: "e1", name: "Ana Souza", role: "Pedreira", obra: "a", active: true, startDate: "2026-01-05" }] };
  const directory = buildEmployeeDirectory(data, { asOf: "2026-12-25", canReadPay: true });
  const pagination = { rows: directory.rows, count: directory.rows.length, start: 1, end: directory.rows.length, page: 1, pageCount: 1, onPageChange: () => {} };
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  act(() => root.render(<EmployeeDirectory directory={directory} pagination={pagination} works={data.obras}
    filters={{ search: "", work: "all", status: "ativo", mode: "all", pending: "all" }} onFilter={() => {}} onClear={() => {}}
    canManage onOpen={() => {}} onDismiss={onDismiss} onDetails={() => {}} selectedId={null} {...props} />));
};

it("deixa Desligar no menu ⋯ da linha, longe de Consultar, e devolve o foco ao ⋯ antes da confirmação", () => {
  const onDismiss = vi.fn();
  render(onDismiss);
  const row = container.querySelector(".employee-directory__row");
  const direct = [...row.querySelectorAll(".employee-directory__actions > button")].map(button => button.textContent.trim());
  expect(direct).toEqual(["Consultar"]);
  const menu = row.querySelector("details.record-more");
  expect(menu.querySelector("summary").getAttribute("aria-label")).toBe("Mais ações de Ana Souza");
  act(() => { menu.open = true; });
  const dismiss = [...menu.querySelectorAll("button")].find(button => button.textContent.trim() === "Desligar");
  expect(dismiss.dataset.mrcRole).toBe("destructive");
  act(() => dismiss.click());
  expect(onDismiss).toHaveBeenCalledWith("e1");
  expect(menu.open).toBe(false);
  expect(document.activeElement).toBe(menu.querySelector("summary"));
});

it("diz de que são as validades e não chama de recorte a contagem total", () => {
  render(() => {});
  expect(container.querySelector(".employee-directory__row").textContent).toContain("ASO e NR sem validade informada");
  const labels = [...container.querySelectorAll(".mrc-kpi__label")].map(label => label.textContent);
  expect(labels).toContain("Todas as situações");
  expect(labels).not.toContain("No recorte");
});

it("os cabeçalhos ordenam e anunciam a ordem, e os filtros de adiantamento e PIX são só de quem gerencia", () => {
  const onSort = vi.fn();
  render(() => {}, { onSort });
  const cabecalho = texto => [...container.querySelectorAll("thead th")].find(th => th.textContent.startsWith(texto));
  expect(cabecalho("Funcionário").getAttribute("aria-sort")).toBe("ascending");
  act(() => cabecalho("Admissão").querySelector("button").click());
  expect(onSort).toHaveBeenLastCalledWith(["start", 1]);
  act(() => cabecalho("Funcionário").querySelector("button").click());
  expect(onSort).toHaveBeenLastCalledWith(["name", -1]);
  const opcoes = () => [...container.querySelectorAll("option")].map(o => o.value);
  expect(opcoes()).toContain("advances");expect(opcoes()).toContain("no_pix");
  act(() => root.unmount()); container.remove();
  render(() => {}, { canManage: false });
  expect(opcoes()).not.toContain("advances");expect(opcoes()).not.toContain("no_pix");
});

it("sem nada a conferir, o indicador diz quantos estão sem validade e abre essa lista", () => {
  const onFilter = vi.fn();
  render(() => {}, { onFilter });
  const item = [...container.querySelectorAll(".mrc-kpi__action")].find(b => b.textContent.startsWith("A conferir"));
  expect(item.querySelector(".mrc-kpi__value").textContent).toBe("1");
  act(() => item.click());
  expect(onFilter).toHaveBeenLastCalledWith("pending", "attention");
  act(() => root.unmount()); container.remove();
  const directory = buildEmployeeDirectory({ obras: [{ id: "a", name: "Obra A" }], employees: [{ id: "e1", name: "Ana", role: "Pedreira", obra: "a", active: true, startDate: "2026-01-05", dailyRate: 100 }] }, { asOf: "2026-12-25", canReadPay: true });
  render(() => {}, { onFilter, directory });
  const semValidade = [...container.querySelectorAll(".mrc-kpi__action")].find(b => b.textContent.startsWith("A conferir"));
  expect(semValidade.querySelector(".mrc-kpi__detail").textContent).toBe("Sem validade informada não entra: 1 ativo");
  act(() => semValidade.click());
  expect(onFilter).toHaveBeenCalledWith("status", "ativo");
  expect(onFilter).toHaveBeenLastCalledWith("pending", "no_dates");
});

it("só a situação diferente de Ativo ganha selo", () => {
  render(() => {});
  const celula = container.querySelector('[data-label="Situação"]');
  expect(celula.textContent).toBe("Ativo");
  expect(celula.querySelector("[data-tone]")).toBeNull();
});
