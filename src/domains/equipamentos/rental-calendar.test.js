import { describe, expect, it } from "vitest";
import { availabilityOnDate, indexEquipmentUnavailability } from "./availability.js";
import { rentalCalendarRow } from "./rental-calendar.js";

const days = ["2026-11-01", "2026-11-02", "2026-11-03"];
const equipment = { id: "eq", quantidadeTotal: 5, tarifas: { dia: 100 } };
const rental = (id, obraId, inicio, fim, overrides = {}) => ({
  id, equipamentoId: equipment.id, obraId, inicio, fim, quantidade: 1, status: "ativa", ...overrides,
});
const selected = rental("selected", "p108", days[0], days[1]);
const other = rental("other", "other", days[0], days[2], { quantidade: 2 });

describe("grade de locações", () => {
  it("recorta receita, dias e eventos por obra, com disponibilidade de toda a frota", () => {
    const data = { locacoesEquip: [selected, other] };
    const events = indexEquipmentUnavailability(data).get(equipment.id);
    const row = rentalCalendarRow({ rentals: data.locacoesEquip, equipment, days, workId: "p108", equipmentEvents: events });

    expect(row).toMatchObject({ receita: 200, diasLocado: 2, diasOciosos: 1, obras: ["p108"] });
    expect(row.grade.map(day => day.eventos.map(event => event.rentalId))).toEqual([["selected"], ["selected"], []]);
    expect(availabilityOnDate(data, equipment, days[0], events).livre).toBe(2);
    expect(rentalCalendarRow({ rentals: data.locacoesEquip, equipment, days, equipmentEvents: events }))
      .toMatchObject({ receita: 800, diasLocado: 3, obras: ["p108", "other"] });
  });

  it("não reconhece receita nem ocupação para locações em rascunho ou aguardando aprovação", () => {
    const rentals = [
      rental("draft", "p108", days[0], days[1], { lifecycleState: "draft" }),
      rental("awaiting", "p108", days[1], days[2], { lifecycleState: "awaiting_approval" }),
    ];
    const equipmentEvents = indexEquipmentUnavailability({ locacoesEquip: rentals }).get(equipment.id);
    const row = rentalCalendarRow({ rentals, equipment, days, workId: "p108", equipmentEvents });

    expect(row).toMatchObject({ receita: 0, diasLocado: 0, diasOciosos: 3, obras: [] });
    expect(row.grade.every(day => !day.eventos.length)).toBe(true);
  });

  it("ignora locações canceladas e programadas na receita e na ocupação", () => {
    const rentals = [selected, rental("cancelled", "p108", days[0], days[2], { status: "cancelada" }),
      rental("scheduled", "p108", days[2], "", { status: "programada" })];
    const events = indexEquipmentUnavailability({ locacoesEquip: rentals }).get(equipment.id);
    const row = rentalCalendarRow({ rentals, equipment, days, workId: "p108", equipmentEvents: events });

    expect(row).toMatchObject({ receita: 200, diasLocado: 2 });
    expect(row.grade.flatMap(day => day.eventos).some(event => event.rentalId === "cancelled")).toBe(false);
  });

  it("filtra pela obra do cliente quando o local está em rentalSiteReferences (obraId vazio)", () => {
    const site = "rental-site:arcd:obra-1";
    const naObraDoCliente = rental("cliente", "", days[0], days[1], { rentalSiteReferences: { workId: site } });
    const data = { locacoesEquip: [naObraDoCliente, other] };
    const events = indexEquipmentUnavailability(data).get(equipment.id);
    const row = rentalCalendarRow({ rentals: data.locacoesEquip, equipment, days, workId: site, equipmentEvents: events });

    expect(row).toMatchObject({ receita: 200, diasLocado: 2, obras: [site] });
    expect(row.grade.map(day => day.eventos.map(event => event.rentalId))).toEqual([["cliente"], ["cliente"], []]);
  });
});
