import { expect, it } from "vitest";
import { HOLIDAY_WEEKLY_RULE } from "./holiday-rule-config.js";
import { getHolidayPayRule, getPayrollHolidays } from "./attendance-engine.js";
import { weeklyHolidayCases } from "../../fixtures/holiday-weekly-rule.js";

// Guarda da trava real (sem trocar a configuração). Para ativar a regra
// semanal, leia holiday-rule-config.js: os pré-requisitos vêm antes deste teste.
it("a regra semanal do feriado continua travada e a data de corte é 01/01/2027", () => {
  expect(HOLIDAY_WEEKLY_RULE).toEqual({ lastHolidayOnPreviousRule:"2027-01-01", active:false });
  expect(Object.isFrozen(HOLIDAY_WEEKLY_RULE)).toBe(true);
});

it("com a configuração real, todo cenário da regra semanal ainda segue a regra anterior", () => {
  for (const { data, holiday } of weeklyHolidayCases) {
    const cenario = data();
    expect(getHolidayPayRule(cenario, cenario.employees[0], holiday, getPayrollHolidays(cenario, 2027))).not.toHaveProperty("weeklyRule");
  }
});
