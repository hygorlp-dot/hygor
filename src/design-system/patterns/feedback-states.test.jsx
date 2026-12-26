import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmptyState, ErrorState, LoadingState } from "./FeedbackState.jsx";
import { Alert, AlertDescription } from "../../components/ui/alert.jsx";

const mounted = [];
function render(ui) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(ui));
  mounted.push({ container, root });
  return container;
}
afterEach(() => { for (const { container, root } of mounted.splice(0)) { act(() => root.unmount()); container.remove(); } });

describe("F5 · vazio, carregando e erro se distinguem além da cor", () => {
  it("erro tem o tratamento de perigo, ícone próprio e anúncio de alerta", () => {
    const view = render(<><EmptyState title="Nenhum registro neste filtro" /><ErrorState title="Não foi possível carregar os registros" /></>);
    const [empty, error] = view.querySelectorAll(".arcd-feedback-state");
    expect(error.classList.contains("arcd-feedback-state--error")).toBe(true);
    expect(empty.classList.contains("arcd-feedback-state--error")).toBe(false);
    expect([empty.dataset.state, error.dataset.state]).toEqual(["empty", "error"]);
    expect(error.getAttribute("role")).toBe("alert");
    expect(empty.getAttribute("role")).toBeNull();
    const [emptyIcon, errorIcon] = [empty, error].map(item => item.querySelector("svg.arcd-feedback-state__icon"));
    expect(emptyIcon && errorIcon).toBeTruthy();
    expect(errorIcon.getAttribute("aria-hidden")).toBe("true");
    expect(errorIcon.getAttribute("class")).not.toBe(emptyIcon.getAttribute("class"));
  });

  it("só o vazio com span ocupa a linha toda de uma grade", () => {
    const view = render(<div style={{display:"grid"}}><EmptyState span title="Nenhum diário" /><EmptyState title="Nenhum registro" /></div>);
    const [comSpan, semSpan] = view.querySelectorAll(".arcd-feedback-state");
    expect(comSpan.classList.contains("arcd-feedback-state--span")).toBe(true);
    expect(semSpan.classList.contains("arcd-feedback-state--span")).toBe(false);
  });
  it("carregando anuncia o estado e mostra o indicador, sem o ícone de vazio", () => {
    vi.useFakeTimers();
    const view = render(<LoadingState label="os registros" />);
    act(() => { vi.advanceTimersByTime(250); });
    vi.useRealTimers();
    const status = view.querySelector('[role="status"]');
    expect(status).toBeTruthy();
    expect(view.querySelector(".arcd-feedback-state__icon")).toBeNull();
  });
});

describe("F21 · alertas com ícone por tom", () => {
  it("cada tom traz um ícone decorativo diferente, oculto do leitor de tela", () => {
    const view = render(<>{["default", "warning", "destructive"].map(variant => <Alert key={variant} variant={variant}><AlertDescription>Vencimento pendente.</AlertDescription></Alert>)}</>);
    const icons = [...view.querySelectorAll('[role="alert"]')].map(alert => alert.querySelector("svg[data-alert-icon]"));
    expect(icons.every(Boolean)).toBe(true);
    expect(icons.every(icon => icon.getAttribute("aria-hidden") === "true")).toBe(true);
    expect(new Set(icons.map(icon => icon.getAttribute("class"))).size).toBe(3);
    expect(view.querySelector('[role="alert"]').textContent).toBe("Vencimento pendente.");
  });

  it("o consumidor pode dispensar o ícone", () => {
    const view = render(<Alert icon={false}>Sem ícone.</Alert>);
    expect(view.querySelector("svg")).toBeNull();
  });
});
