import { describe, expect, it } from "vitest";
import { availabilityOnDate, indexEquipmentUnavailability } from "./availability.js";
import { equipmentPhysicalWorkIds, fleetAvailabilityBadge, fleetPeakUsage, summarizeRentalCalendar, weekdayShort } from "./fleet-occupancy.js";

const betoneira = { id: "b", status: "disponivel", quantidadeTotal: 2 };
const rental = { id: "r", equipamentoId: "b", obraId: "o", inicio: "2026-12-01", fim: "", quantidade: 1, status: "ativa" };

describe("selo da frota por unidade (EQ-2)", () => {
  it("1 de 2 em uso mostra Parcial com a unidade livre, não Disponível", () => {
    const data = { equipamentos: [betoneira], locacoesEquip: [rental] };
    const events = indexEquipmentUnavailability(data).get("b");
    const badge = fleetAvailabilityBadge(betoneira, availabilityOnDate(data, betoneira, "2026-12-24", events));
    expect(badge).toMatchObject({ state: "partial", label: "Parcial: 1 livre de 2" });
  });

  it("todas livres: Disponível, em tom neutro; nenhuma livre: diz o motivo", () => {
    expect(fleetAvailabilityBadge(betoneira, { total: 2, livre: 2 })).toMatchObject({ label: "Disponível", tone: "neutral" });
    expect(fleetAvailabilityBadge(betoneira, { total: 2, livre: 0, locado: 2 }).label).toBe("Locado: nenhuma livre");
    expect(fleetAvailabilityBadge({ ...betoneira, quantidadeTotal: 1 }, { total: 1, livre: 0, locado: 1 }).label).toBe("Locado");
  });

  it("situação de bloqueio do cadastro prevalece", () => {
    expect(fleetAvailabilityBadge({ status: "avariado" }, { total: 1, livre: 0 })).toMatchObject({ label: "Avariado", tone: "danger" });
  });
});

describe("resumo do mapa", () => {
  it("soma receita e repasse em centavos e calcula a ocupação por unidade", () => {
    const summary = summarizeRentalCalendar([
      { receita: 3100, custo: 0, unidadeDiasLocados: 31, unidadeDiasPossiveis: 62, unidadesTotal: 2 },
      { receita: 960.1, custo: 960.1, unidadeDiasLocados: 16, unidadeDiasPossiveis: 31, unidadesTotal: 1 },
    ]);
    expect(summary).toMatchObject({ receita: 4060.1, repasse: 960.1, resultadoAposRepasse: 3100, unidadeDiasLocados: 47, unidadeDiasPossiveis: 93, unidades: 3 });
    expect(summary.ocupacaoPct).toBeCloseTo(50.54, 2);
  });

  it("pico de uso por unidade e livres no pico", () => {
    const peak = fleetPeakUsage(["a", "b"], iso => iso === "a" ? [{ total: 2, livre: 1 }, { total: 1, livre: 1 }] : [{ total: 2, livre: 0 }, { total: 1, livre: 1 }]);
    expect(peak).toEqual({ peak: 2, total: 3, freeAtPeak: 1 });
  });

  it("dia da semana do cabeçalho", () => {
    expect(weekdayShort("2026-12-05")).toBe("sáb");
    expect(weekdayShort("2026-12-07")).toBe("seg");
  });
});

describe("local físico do equipamento (EQ-R2)", () => {
  const andaime = { id: "and", nome: "Andaime fachadeiro", quantidadeTotal: 1, obraAtualId: "serra-verde" };
  it("sem locação ativa, o local vem de obraAtualId (o selo continua pela locação)", () => {
    expect(equipmentPhysicalWorkIds(andaime, { lots: [], units: [], allocations: [] })).toEqual(["serra-verde"]);
    expect(equipmentPhysicalWorkIds({ ...andaime, obraAtualId: "" }, {})).toEqual([]);
  });
  it("posição em obra do cadastro físico tem precedência e não repete a obra", () => {
    const registry = {
      units: [{ id: "u1", legacySourceId: "and" }, { id: "u2", legacySourceId: "and" }, { id: "x", legacySourceId: "outro" }],
      lots: [],
      allocations: [
        { unitId: "u1", type: "work", locationId: "alameda", quantity: 1 },
        { unitId: "u2", type: "work", locationId: "alameda", quantity: 1 },
        { unitId: "x", type: "work", locationId: "longe", quantity: 1 },
        { unitId: "u2", type: "depot", locationId: "depot", quantity: 1 },
      ],
    };
    expect(equipmentPhysicalWorkIds(andaime, registry)).toEqual(["alameda"]);
  });
});
