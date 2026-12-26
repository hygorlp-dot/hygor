import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands.js";
import { LaborProvisions } from "./LaborProvisions.jsx";

const openReportPreview = vi.fn();
vi.mock("../../../reports/report-preview.js", () => ({ openReportPreview: (...args) => openReportPreview(...args) }));

const mounted = [];
const norm = text => String(text || "").replace(/\s+/g, " ").trim();
const employees = [
  { id: "e1", name: "Iveson Alves", startDate: "2025-01-01", obra: "o1", remunerationMode: "clt", monthlySalary: 3000, version: 4 },
  { id: "e2", name: "Paula Reis", startDate: "2025-01-01", obra: "o2", remunerationMode: "clt", monthlySalary: 2400, version: 1,
    laborProvisions: { "2026-11": { competence: "2026-11", included: true, base: 2400, average: 0, fgtsPercent: 8, finePercent: 40, extraReserve: 0, fgtsOnVacation: true, openingMonth: "2026-11", openingBalance: "0", usedReserve: "0", fgtsSeveranceBase: "1000", notes: "" } } },
  { id: "e3", name: "Futuro Admitido", startDate: "2027-01-01", obra: "o1", monthlySalary: 2000 },
];
const data = { employees, obras: [{ id: "o1", name: "Obra Alfa" }, { id: "o2", name: "Obra Beta" }], changeLog: [] };

function render(props = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const handlers = { dispatchCommand: vi.fn(async () => ({ ok: true })), showToast: vi.fn(), onDirtyChange: vi.fn() };
  act(() => root.render(<LaborProvisions data={data} currentUser={{ id: "u1", nome: "Ana", role: "rh" }} year={2026} month={10} {...handlers} {...props} />));
  mounted.push({ container, root });
  return { container, ...handlers };
}
afterEach(() => {
  while (mounted.length) { const { container, root } = mounted.pop(); act(() => root.unmount()); container.remove(); }
  vi.restoreAllMocks();
  openReportPreview.mockReset();
});
const button = text => [...document.querySelectorAll("button")].find(item => norm(item.textContent).startsWith(text));
const field = label => {
  const el = [...document.querySelectorAll("label")].find(item => norm(item.textContent).startsWith(label));
  return el?.htmlFor ? document.getElementById(el.htmlFor) : el?.querySelector("input,select,textarea");
};
const setValue = (label, value) => {
  const el = field(label);
  const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  act(() => { el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true })); });
};

describe("provisões trabalhistas", () => {
  it("lista só quem já estava admitido na competência e totaliza a reserva", () => {
    const { container } = render();
    const text = norm(container.textContent);
    expect(text).toContain("Iveson Alves");
    expect(text).toContain("Paula Reis");
    expect(text).not.toContain("Futuro Admitido");
    expect(text).toContain("2 funcionários incluídos");
    expect(text).toContain("Reserva mensal");
  });

  it("filtra por obra e mostra estado vazio em competência sem equipe", () => {
    const { container } = render();
    setValue("Obra das provisões", "o2");
    expect(norm(container.textContent)).not.toContain("Ajustar Iveson Alves");
    setValue("Competência das provisões", "2020-01");
    expect(norm(container.textContent)).toContain("Nenhum funcionário neste filtro.");
    setValue("Competência das provisões", "abc");
    expect(field("Competência das provisões").value).toBe("2020-01");
  });

  it("ajusta a reserva, avisa alteração pendente e salva sem criar pagamento", async () => {
    const { container, dispatchCommand, showToast, onDirtyChange } = render();
    act(() => { button("Ajustar Iveson Alves").click(); });
    expect(norm(container.textContent)).toContain("Reserva de Iveson Alves");
    setValue("Média mensal de adicionais e variáveis (R$)", "300");
    setValue("Cenário para reserva da multa", "20");
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(norm(container.textContent)).toContain("Alterações não salvas");
    await act(async () => { button("Salvar provisões").click(); });
    const command = dispatchCommand.mock.calls[0][0](data);
    expect(command).toMatchObject({ type: OPERATIONAL_COMMAND.EMPLOYEE_SAVED, expectedVersion: 4, actorId: "u1" });
    expect(command.payload.employee.laborProvisions["2026-11"]).toMatchObject({ average: "300", finePercent: "20" });
    expect(showToast).toHaveBeenCalledWith("Provisões salvas. Nenhum pagamento ou lançamento no DRE foi criado.");
    expect(norm(container.textContent)).toContain("Salvo");
  });

  it("mostra a falha do servidor e pede confirmação para descartar alterações", async () => {
    const { showToast } = render({ dispatchCommand: vi.fn(async () => ({ ok: false, reason: "Versão desatualizada" })) });
    act(() => { button("Ajustar Iveson Alves").click(); });
    setValue("Média mensal de adicionais e variáveis (R$)", "100");
    await act(async () => { button("Salvar provisões").click(); });
    expect(showToast).toHaveBeenCalledWith("Versão desatualizada", "error");
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    await act(async () => { button("Ajustar Paula Reis").click(); });
    expect(norm(document.body.textContent)).toContain("Reserva de Iveson Alves");
    await act(async () => { button("Ajustar Paula Reis").click(); });
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(norm(document.body.textContent)).toContain("Reserva de Paula Reis");
  });

  it("exporta o PDF quando nenhum funcionário tem base incompleta", () => {
    render({ data: { ...data, employees: [employees[1]] } });
    act(() => { button("Exportar provisões PDF").click(); });
    expect(openReportPreview).toHaveBeenCalledWith(expect.stringContaining("Provisões trabalhistas"));
  });

  it("quem não é RH nem administrador só consulta", () => {
    render({ currentUser: { id: "v", role: "visualizador" } });
    act(() => { button("Consultar Iveson Alves").click(); });
    expect(document.querySelector("fieldset").disabled).toBe(true);
  });
});
