import { describe, expect, it } from "vitest";
import { availabilityOnDate, indexEquipmentUnavailability } from "./availability.js";
import { calcEquipMes } from "./calculations.js";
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

  it("a receita do recorte é a mesma da Cobrança e da DRE (calcEquipMes): só a cancelada sai", () => {
    const rentals = [selected,
      rental("draft", "p108", days[0], days[1], { lifecycleState: "draft" }),
      rental("cancelled", "p108", days[0], days[2], { status: "cancelada" }),
      rental("scheduled", "p108", days[2], days[2], { status: "programada" })];
    const month = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
    const data = { equipamentos: [equipment], locacoesEquip: rentals };
    const row = rentalCalendarRow({ rentals, equipment, days: month, equipmentEvents: [] });

    expect(row.receita).toBe(calcEquipMes(data, equipment.id, "2026-11").receita);
    expect(row.receita).toBe(500);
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

describe("ocupação por unidade (EQ-2)", () => {
  it("frota de 2 com 1 unidade locada o mês todo ocupa 50%, não 100%", () => {
    const month = Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
    const betoneira = { id: "b", quantidadeTotal: 2, tarifas: { dia: 100 } };
    const rentals = [{ id: "r", equipamentoId: "b", obraId: "o", inicio: "2026-09-01", fim: "", quantidade: 1, status: "ativa" }];
    const row = rentalCalendarRow({ rentals, equipment: betoneira, days: month, equipmentEvents: [] });

    expect(row.diasLocado).toBe(31);
    expect(row).toMatchObject({ unidadesTotal: 2, unidadeDiasLocados: 31, unidadeDiasPossiveis: 62 });
    expect(row.ocupacaoPct).toBe(50);
  });

  it("não passa de 100% quando a locação pede mais unidades do que existem", () => {
    const days3 = ["2026-12-01", "2026-12-02"];
    const one = { id: "u", quantidadeTotal: 1 };
    const rentals = [{ id: "r", equipamentoId: "u", inicio: "2026-12-01", fim: "2026-12-02", quantidade: 3, status: "ativa" }];
    expect(rentalCalendarRow({ rentals, equipment: one, days: days3 }).ocupacaoPct).toBe(100);
  });
});

describe("contagem de locações da grade (EQ-R6)", () => {
  it("rentalIds e contratos seguem o mesmo filtro da receita: obra, período e cancelada", () => {
    const rentals = [selected, other,
      rental("cancelled", "p108", days[0], days[2], { status: "cancelada" }),
      rental("outside", "p108", "2026-10-01", "2026-10-15")];
    const all = rentalCalendarRow({ rentals, equipment, days, equipmentEvents: [] });
    expect(all.rentalIds).toEqual(["selected", "other"]);
    expect(all.contratos).toBe(2);
    const onlyWork = rentalCalendarRow({ rentals, equipment, days, workId: "p108", equipmentEvents: [] });
    expect(onlyWork.rentalIds).toEqual(["selected"]);
    expect(onlyWork.contratos).toBe(1);
  });
});
