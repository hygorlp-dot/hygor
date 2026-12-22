import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import RentalHistoryConsultation from "./RentalHistoryConsultation.jsx";

const mounted = [];
const render = records => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<RentalHistoryConsultation records={records} />));
  mounted.push({ container, root });
  return container;
};

const changeInput = (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

const click = element => act(() => { element.click(); });

afterEach(() => {
  while (mounted.length) {
    const { container, root } = mounted.pop();
    act(() => root.unmount());
    container.remove();
  }
  document.body.innerHTML = "";
});

const buildRecords = () => [
  {
    id: "loc-001",
    work: "ARCD · Residencial São João",
    equipment: "Betoneira 400L",
    start: "2026-08-01",
    end: "2026-08-20",
    quantity: 2,
  },
  ...Array.from({ length: 197 }, (_, idx) => ({
    id: `loc-${String(idx + 2).padStart(3, "0")}`,
    work: `ARCD · Obra ${idx + 2}`,
    equipment: idx % 2 === 0 ? "Andaime Tubular" : "Compactador de Solo",
    start: "2026-09-01",
    end: idx === 1 ? "" : "2026-09-30",
    quantity: 1,
  })),
];

describe("RentalHistoryConsultation (LOC-C)", () => {
  it("exibe resumo com plural correto, busca sem acento, paginação e região rolável por teclado", () => {
    const container = render(buildRecords());

    const summary = container.querySelector("summary");
    expect(summary?.textContent).toBe("Histórico de locações até outubro · 198 contratos");
    click(summary);

    const region = container.querySelector('[role="region"][aria-label="Histórico de locações"]');
    expect(region).toBeTruthy();
    expect(region.getAttribute("tabindex")).toBe("0");

    const headers = [...region.querySelectorAll("thead th")].map(th => th.textContent);
    expect(headers).toEqual(["Obra ou cliente", "Equipamento", "Período", "Quantidade", "Contrato"]);
    expect(region.querySelectorAll("tbody tr")).toHaveLength(12);
    expect(container.textContent).toContain("01/08/2026 a 20/08/2026");
    expect(container.textContent).toContain("01/09/2026 a —");
    expect(container.textContent).toContain("Página 1 de 17");

    const nextButton = [...container.querySelectorAll("button")].find(btn => btn.textContent === "Próxima");
    expect(nextButton).toBeTruthy();
    click(nextButton);
    expect(container.textContent).toContain("Página 2 de 17");

    const search = container.querySelector('input[type="search"]');
    expect(search).toBeTruthy();
    changeInput(search, "sao joao");
    expect(container.querySelector('[role="status"]').textContent).toBe("1 contrato encontrado");
    expect(container.querySelector('[role="region"] tbody').textContent).toContain("loc-001");
    expect([...container.querySelectorAll("button")].find(btn => btn.textContent === "Próxima")).toBeUndefined();

    changeInput(search, "nao-existe-xyz");
    expect(container.querySelector('[role="status"]').textContent).toBe("Nenhum contrato encontrado.");
    expect(container.querySelector('[role="region"][aria-label="Histórico de locações"]')).toBeNull();
  });

  it("usa singular quando há apenas um contrato arquivado", () => {
    const container = render([buildRecords()[0]]);
    expect(container.querySelector("summary")?.textContent).toBe("Histórico de locações até outubro · 1 contrato");
  });
});
