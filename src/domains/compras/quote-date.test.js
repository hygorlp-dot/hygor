import { expect, it } from "vitest";
import { erroDataCotacao } from "./quote-date.js";

// L14 (27/12/2026): cotação com data depois de hoje é recusada.
it("recusa só a data depois de hoje, pela data de negócio da Bahia e não pelo relógio UTC", () => {
  const recusa = "Cotação não aceita data depois de hoje.";
  // 02h UTC do dia 28 ainda é 23h do dia 27 na Bahia.
  expect(erroDataCotacao("2026-12-28", "2026-12-28T02:00:00.000Z")).toBe(recusa);
  expect(erroDataCotacao("2026-12-27", "2026-12-28T02:00:00.000Z")).toBe("");
  expect(erroDataCotacao("2026-12-28", "2026-12-28T03:00:00.000Z")).toBe("");
  expect(erroDataCotacao("2026-01-05", "2026-12-28T03:00:00.000Z")).toBe("");
  expect(erroDataCotacao("", "2026-12-28T03:00:00.000Z")).toBe("");
});
