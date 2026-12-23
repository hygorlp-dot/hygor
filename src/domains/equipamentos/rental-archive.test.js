// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createDreCalculations } from "../dre/calculations.js";
import { calcEquipFaturamentoEmpresa } from "./calculations.js";
import {
  isRentalCompetenceInCompany,
  MRC_RENTAL_FIRST_COMPETENCE,
  rentalOperationalView,
} from "./rental-archive.js";

const dreRules = createDreCalculations({
  getDays: () => ["2026-10-05", "2026-11-05"],
  getQ: () => ({ q1: ["2026-10-05"], q2: ["2026-11-05"] }),
  monthName: month => ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"][month],
  calcObraLaborCost: () => ({ laborCost: 0, benefitCost: 0 }),
  calcObraTercCost: () => 0,
  calcTercEmpresaCost: () => 0,
  calcObraTercEmpresaCost: () => 0,
  calcObraComprasCost: () => 0,
  calcEquipCustoObra: () => 0,
  calcEquipFaturamentoEmpresa,
});

const buildFixture = () => {
  const archivedIds = Array.from({ length: 198 }, (_, i) => `loc-arch-${String(i + 1).padStart(3, "0")}`);
  const activeIds = Array.from({ length: 38 }, (_, i) => `loc-act-${String(i + 1).padStart(3, "0")}`);
  const allIds = [...archivedIds, ...activeIds];
  return {
    rentalCompanyTransfer: {
      id: "rental-company-mrc-20261201-v1",
      status: "active",
      role: "destination",
      sourceCompanyId: "arcd",
      destinationCompanyId: "mrc",
    },
    rentalArchivedIds: archivedIds,
    obras: [{ id: "obra-1", name: "Obra Teste", status: "ativa" }],
    equipamentos: [{ id: "eq-1", nome: "Betoneira", proprietarioId: "", valorDiaria: 100 }],
    locacoesEquip: allIds.map((id, idx) => ({
      id,
      obraId: "obra-1",
      equipamentoId: "eq-1",
      inicio: idx < 198 ? "2026-10-01" : "2026-11-01",
      fim: idx < 198 ? "2026-10-15" : "2026-11-15",
      qtd: 1,
      tarifaDia: 100,
    })),
    rentalChargeItems: [
      { id: "ci-arch", rentalId: "loc-arch-001", amountCents: 5000 },
      { id: "ci-act", rentalId: "loc-act-001", amountCents: 15000 },
    ],
    rentalInvoices: [
      { id: "inv-arch", rentalId: "loc-arch-001", competence: "2026-08", netAmountCents: 5000 },
      { id: "inv-act", rentalId: "loc-act-001", competence: "2026-11", netAmountCents: 15000 },
    ],
    rentalInvoiceReceipts: [
      { id: "rec-arch", rentalId: "loc-arch-001", amountCents: 5000 },
      { id: "rec-act", rentalId: "loc-act-001", amountCents: 15000 },
    ],
    equipmentUnavailability: [
      ...Array.from({ length: 150 }, (_, i) => ({ id: `un-arch-${i + 1}`, rentalId: archivedIds[i] })),
      { id: "un-act-1", rentalId: "loc-act-001" },
    ],
  };
};

describe("rental-archive (LOC-C)", () => {
  it("filtra 198 contratos arquivados e vínculos na visão operacional sem mutar a origem", () => {
    const source = buildFixture();
    const view = rentalOperationalView(source);

    expect(view.locacoesEquip).toHaveLength(38);
    expect(view.locacoesEquip.every(row => row.id.startsWith("loc-act-"))).toBe(true);
    expect(view.rentalChargeItems.map(row => row.id)).toEqual(["ci-act"]);
    expect(view.rentalInvoices.map(row => row.id)).toEqual(["inv-act"]);
    expect(view.rentalInvoiceReceipts.map(row => row.id)).toEqual(["rec-act"]);
    expect(view.equipmentUnavailability.map(row => row.id)).toEqual(["un-act-1"]);

    // Origem continua intacta para auditoria e DRE.
    expect(source.locacoesEquip).toHaveLength(236);
    expect(source.rentalInvoices).toHaveLength(2);
    expect(source.equipmentUnavailability).toHaveLength(151);
  });

  it("retorna a própria referência quando não há contratos arquivados", () => {
    const plain = { locacoesEquip: [{ id: "loc-1" }] };
    expect(rentalOperationalView(plain)).toBe(plain);
    const empty = { rentalArchivedIds: [], locacoesEquip: [{ id: "loc-1" }] };
    expect(rentalOperationalView(empty)).toBe(empty);
  });

  it("preserva o corte de competência da MRC (LOC-B) e o cálculo do DRE sobre os dados completos", () => {
    const source = buildFixture();
    expect(MRC_RENTAL_FIRST_COMPETENCE).toBe("2026-11");
    expect(isRentalCompetenceInCompany(source, "2026-10")).toBe(false);
    expect(isRentalCompetenceInCompany(source, "2026-11")).toBe(true);

    const beforeView = dreRules.calcDREConsolidado(source, 2026, 10);
    rentalOperationalView(source);
    const afterView = dreRules.calcDREConsolidado(source, 2026, 10);
    expect(afterView).toEqual(beforeView);
  });
});
