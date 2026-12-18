import { describe, expect, it, vi } from "vitest";
import { navigateRentalCalendar, nextRentalCalendarCell } from "./rental-calendar-navigation.js";

const header = { row: 0, day: -1 };
const first = { row: 0, day: 0 };
const last = { row: 0, day: 5 };
const below = { row: 1, day: 4 };
const far = { row: 2, day: 5 };
const cells = [header, first, last, below, far];

describe("teclado da grade de locações", () => {
  it("pula os dias sem ação e inclui o cadastro do equipamento", () => {
    expect(nextRentalCalendarCell(cells, first, "ArrowRight")).toBe(last);
    expect(nextRentalCalendarCell(cells, first, "ArrowLeft")).toBe(header);
    expect(nextRentalCalendarCell(cells, last, "ArrowRight")).toBeUndefined();
  });

  it("vai para a próxima linha e escolhe o evento mais próximo do dia atual", () => {
    expect(nextRentalCalendarCell(cells, last, "ArrowDown")).toBe(below);
    expect(nextRentalCalendarCell(cells, below, "ArrowUp")).toBe(last);
    expect(nextRentalCalendarCell(cells, below, "ArrowDown")).toBe(far);
    expect(nextRentalCalendarCell(cells, below, "Enter")).toBeUndefined();
  });
});

it("move o foco ao tratar a seta e preserva atalhos com modificador", () => {
  const host = document.createElement("div");
  host.innerHTML = `
    <button data-rental-calendar-cell data-calendar-row="0" data-calendar-day="0">Primeiro dia</button>
    <button data-rental-calendar-cell data-calendar-row="0" data-calendar-day="2">Terceiro dia</button>
    <button>Sem ação na grade</button>`;
  const [firstButton, nextButton, outsideButton] = host.querySelectorAll("button");
  nextButton.scrollIntoView = vi.fn();
  document.body.append(host);
  try {
    firstButton.focus();
    const event = { currentTarget: host, target: firstButton, key: "ArrowRight", preventDefault: vi.fn() };
    navigateRentalCalendar({ ...event, ctrlKey: true });
    navigateRentalCalendar({ ...event, target: outsideButton });
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(firstButton);

    navigateRentalCalendar(event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(nextButton);
    expect(nextButton.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
  } finally {
    host.remove();
  }
});
