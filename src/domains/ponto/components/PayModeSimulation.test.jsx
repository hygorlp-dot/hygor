import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands.js";
import { PayModeSimulation } from "./PayModeSimulation.jsx";

const mounted = [];
const norm = text => String(text || "").replace(/\s+/g, " ").trim();
const employees = [
  { id: "e1", name: "Iveson Alves", startDate: "2025-01-01", obra: "o1", dailyRate: 180, monthlySalary: 3000, vtDaily: 10, vrDaily: 20, version: 2 },
  { id: "e2", name: "Paula Reis", startDate: "2025-01-01", obra: "o2", dailyRate: 150, monthlySalary: 2500, version: 5 },
];
const attendance = { e1: Object.fromEntries(["03", "04", "05", "06", "07"].map(d => [`2026-11-${d}`, { status: "P" }])) };
const data = { employees, attendance, obras: [{ id: "o1", name: "Obra Alfa" }, { id: "o2", name: "Obra Beta" }], changeLog: [] };

function render(props = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const handlers = { dispatchCommand: vi.fn(async () => ({ ok: true })), showToast: vi.fn() };
  act(() => root.render(<PayModeSimulation data={data} currentUser={{ id: "u1", nome: "Ana", role: "admin" }} year={2026} month={10} {...handlers} {...props} />));
  mounted.push({ container, root });
  return { container, ...handlers };
}
afterEach(() => {
  while (mounted.length) { const { container, root } = mounted.pop(); act(() => root.unmount()); container.remove(); }
  vi.restoreAllMocks();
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
const radio = (name, value) => document.querySelector(`input[name="pay-mode-${name}"][value="${value}"]`);

describe("simulação CLT ou diária", () => {
  it("compara as duas modalidades por funcionário com os dias do ponto", () => {
    const { container } = render();
    const text = norm(container.textContent);
    expect(text).toContain("Iveson Alves");
    expect(text).toContain("Paula Reis");
    expect(text).toContain("Custo do cenário escolhido");
    act(() => { button("Ajustar Iveson Alves").click(); });
    expect(field("Dias trabalhados no mês").value).toBe("5");
  });

  it("muda regime, modalidade e premissas e salva só os alterados, sem tocar na folha", async () => {
    const { dispatchCommand, showToast, container } = render();
    setValue("Regime tributário", "manual");
    setValue("Encargos patronais totais (%)", "28");
    act(() => { radio("e1", "clt").click(); });
    act(() => { button("Ajustar Iveson Alves").click(); });
    setValue("Dias trabalhados no mês", "22");
    act(() => { field("Incluir custos de admissão nesta competência").click(); });
    expect(norm(container.textContent)).toContain("Simulação não salva");
    await act(async () => { button("Salvar simulação").click(); });
    expect(dispatchCommand).toHaveBeenCalledTimes(2);
    const first = dispatchCommand.mock.calls[0][0](data);
    expect(first).toMatchObject({ type: OPERATIONAL_COMMAND.EMPLOYEE_SAVED, actorId: "u1" });
    expect(first.payload.employee.payModeSimulations["2026-11"]).toMatchObject({ regime: "manual", employerChargesPercent: "28" });
    expect(showToast).toHaveBeenCalledWith("Simulação salva. O cadastro, a folha, os holerites e o DRE não foram alterados.");
  });

  it("informa quantos salvou quando o servidor recusa no meio", async () => {
    const dispatchCommand = vi.fn().mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, reason: "Versão desatualizada" });
    const { showToast, container } = render({ dispatchCommand });
    setValue("Regime tributário", "normal");
    await act(async () => { button("Salvar simulação").click(); });
    expect(showToast).toHaveBeenCalledWith("Versão desatualizada", "error");
    expect(norm(container.textContent)).toContain("Falha ao salvar (1 de 2 salvos)");
  });

  it("pede confirmação para descartar e para trocar o filtro com alterações", async () => {
    const { container } = render();
    act(() => { radio("e2", "clt").click(); });
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true).mockReturnValueOnce(true);
    setValue("Obra da simulação", "o1");
    await act(async () => {});
    expect(norm(container.textContent)).toContain("Paula Reis");
    setValue("Obra da simulação", "o1");
    await act(async () => {});
    expect(norm(container.textContent)).not.toContain("Ajustar Paula Reis");
    setValue("Competência da simulação", "2020-01");
    await act(async () => {});
    expect(norm(container.textContent)).toContain("Nenhum funcionário neste filtro.");
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("descarta alterações quando confirmado", async () => {
    const { container } = render();
    act(() => { radio("e1", "clt").click(); });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await act(async () => { button("Descartar").click(); });
    expect(norm(container.textContent)).not.toContain("Simulação não salva");
  });

  it("quem não é RH nem administrador só consulta", () => {
    render({ currentUser: { id: "v", role: "visualizador" } });
    expect(radio("e1", "clt").disabled).toBe(true);
    act(() => { button("Consultar Iveson Alves").click(); });
    expect(button("Salvar simulação").disabled).toBe(true);
  });
});
