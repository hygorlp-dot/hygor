import { describe, expect, it } from "vitest";
import { buildRentalCountSheet } from "./rental-count-sheet.js";
import { NO_WORK } from "./rental-operations.js";
import { buildRentalData, HOJE } from "./rental-operations.fixture.js";

const resumo = sheet => sheet.map(page => [page.rotulo, page.itens.map(item => `${item.equipamento}:${item.quantidade}`)]);

describe("ficha de contagem por obra", () => {
  it("lista só o que está na obra hoje: sem programada, encerrada ou cancelada", () => {
    expect(resumo(buildRentalCountSheet(buildRentalData(), { hoje: HOJE }))).toEqual([
      ["K1-04 — Terras Alpha", ["Andaime tubular:1", "BETONEIRA 400 L:1"]],
      ["P1-08 — Oásis Home Park", ["Gerador 5 kVA:1"]],
    ]);
  });

  it("filtra por obra e não expõe valor nem proprietário", () => {
    const [page, ...resto] = buildRentalCountSheet(buildRentalData(), { hoje: HOJE, obraId: "ob-a" });
    expect(resto).toEqual([]);
    expect(page.totalUnidades).toBe(2);
    const campos = Object.keys(page.itens[0]);
    expect(campos).not.toContain("valor");
    expect(campos).not.toContain("proprietarioId");
    expect(page.itens[0]).toMatchObject({ categoria: "Acesso", identificacao: "EQ-040", desde: "2026-09-03" });
  });

  it("soma locações do mesmo equipamento na obra e desconta devolução parcial", () => {
    const data = buildRentalData();
    data.equipmentUnits = [
      { id: "u1", assetTag: "AND-01" }, { id: "u2", assetTag: "AND-02" }, { id: "u3", assetTag: "AND-03" },
    ];
    data.locacoesEquip.push({
      id: "L8", equipamentoId: "eq-and", obraId: "ob-a", inicio: "2026-08-20", fim: "", quantidade: 3, status: "ativa",
      equipmentUnitIds: ["u1", "u2", "u3"],
      rentalCheckpoints: [
        { type: "partial_return", quantity: 1, equipmentUnitIds: ["u2"], status: "recorded" },
        { type: "partial_return", quantity: 1, equipmentUnitIds: ["u3"], status: "cancelled" },
      ],
    });
    const [page] = buildRentalCountSheet(data, { hoje: HOJE, obraId: "ob-a" });
    expect(page.itens[0]).toMatchObject({
      equipamento: "Andaime tubular", quantidade: 3, locacoes: 2, desde: "2026-08-20",
      patrimonios: ["AND-01", "AND-03"], identificacao: "AND-01, AND-03",
    });
  });

  it("locação totalmente devolvida sai da ficha; sem obra vai para o fim", () => {
    const data = buildRentalData();
    data.locacoesEquip.push(
      { id: "L9", equipamentoId: "eq-ger", obraId: "ob-a", inicio: "2026-09-01", fim: "", quantidade: 1, status: "ativa",
        rentalCheckpoints: [{ type: "return", quantity: 1, status: "recorded" }] },
      { id: "L10", equipamentoId: "eq-bet", obraId: "", inicio: "2026-09-01", fim: "", quantidade: 1, status: "ativa" },
    );
    const sheet = buildRentalCountSheet(data, { hoje: HOJE });
    expect(sheet.at(-1)).toMatchObject({ obraId: NO_WORK, rotulo: "Sem obra informada" });
    expect(sheet.find(page => page.obraId === "ob-a").itens.map(item => item.equipamento)).not.toContain("Gerador 5 kVA");
  });

  it("obra sem nada locado não gera página", () => {
    expect(buildRentalCountSheet(buildRentalData(), { hoje: "2026-06-01" })).toEqual([]);
  });
});
