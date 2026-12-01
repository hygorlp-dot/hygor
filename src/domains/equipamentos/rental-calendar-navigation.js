const directions = {
  ArrowLeft: { axis: "day", step: -1 },
  ArrowRight: { axis: "day", step: 1 },
  ArrowUp: { axis: "row", step: -1 },
  ArrowDown: { axis: "row", step: 1 },
};

export function nextRentalCalendarCell(cells, current, key) {
  const direction = directions[key];
  if (!direction) return undefined;
  const { axis, step } = direction;
  const candidates = cells.filter(cell => step * (cell[axis] - current[axis]) > 0);
  if (axis === "day") {
    return candidates.filter(cell => cell.row === current.row)
      .sort((a, b) => step * (a.day - b.day))[0];
  }
  return candidates.sort((a, b) => step * (a.row - b.row) ||
    Math.abs(a.day - current.day) - Math.abs(b.day - current.day))[0];
}

export function navigateRentalCalendar(event) {
  if (!directions[event.key] || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const selector = "button[data-rental-calendar-cell]";
  const currentButton = event.target.closest(selector);
  if (!currentButton) return;
  const position = button => ({
    button,
    row: Number(button.dataset.calendarRow),
    day: Number(button.dataset.calendarDay),
  });
  const cells = Array.from(event.currentTarget.querySelectorAll(selector), position);
  event.preventDefault();
  const next = nextRentalCalendarCell(cells, position(currentButton), event.key)?.button;
  if (next) {
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest", inline: "center" });
  }
}
