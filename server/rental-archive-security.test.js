// @vitest-environment node
import { describe, expect, it } from "vitest";
import { projectDataForUser } from "./data-projection.js";
import { authorizeSectionChanges } from "./section-authorizations.js";

const archivedContract = { id: "loc-arch-1", obraId: "obra-a", equipamentoId: "eq-1", inicio: "2026-09-01", fim: "2026-09-30", qtd: 1 };
const archivedOtherWork = { id: "loc-arch-b", obraId: "obra-b", equipamentoId: "eq-1", inicio: "2026-09-01", fim: "2026-09-30", qtd: 1 };
const activeContract = { id: "loc-act-1", obraId: "obra-a", equipamentoId: "eq-1", inicio: "2026-11-01", fim: "", qtd: 1 };
const consultationRows = [
  { id: "loc-arch-1", work: "ARCD · Obra A", equipment: "Betoneira", start: "2026-09-01", end: "2026-09-30", quantity: 1 },
];

const mrcPayload = {
  rentalCompanyTransfer: { id: "t1", status: "active", role: "destination", sourceCompanyId: "arcd", destinationCompanyId: "mrc" },
  rentalArchivedIds: ["loc-arch-1", "loc-arch-b"],
  locacoesEquip: [archivedContract, archivedOtherWork, activeContract],
};

const arcdPayload = {
  rentalCompanyTransfer: { id: "t1", status: "active", role: "source", sourceCompanyId: "arcd", destinationCompanyId: "mrc" },
  rentalHistoryConsultation: consultationRows,
  locacoesEquip: [],
};

describe("segurança do arquivo de locações e histórico ARCD (LOC-C)", () => {
  it("bloqueia alteração direta de rentalArchivedIds e rentalHistoryConsultation mesmo para admin", () => {
    for (const user of [{ id: "u1", role: "admin" }, { id: "u2", role: "financeiro" }]) {
      expect(authorizeSectionChanges(
        user,
        { rentalArchivedIds: [] },
        { before: mrcPayload, after: { ...mrcPayload, rentalArchivedIds: [] } },
      )).toBe("O arquivo de locações é somente leitura.");

      expect(authorizeSectionChanges(
        user,
        { rentalHistoryConsultation: [] },
        { before: arcdPayload, after: { ...arcdPayload, rentalHistoryConsultation: [] } },
      )).toBe("O arquivo de locações é somente leitura.");
    }
  });

  it("bloqueia alterar ou excluir contratos arquivados em locacoesEquip, preservando edição dos ativos", () => {
    for (const user of [{ id: "u1", role: "admin" }, { id: "u2", role: "financeiro" }]) {
      const editedArchived = [
        { ...archivedContract, qtd: 2 },
        archivedOtherWork,
        activeContract,
      ];
      expect(authorizeSectionChanges(
        user,
        { locacoesEquip: editedArchived },
        { before: mrcPayload, after: { ...mrcPayload, locacoesEquip: editedArchived } },
      )).toBe("Os contratos arquivados não podem ser alterados.");

      expect(authorizeSectionChanges(
        user,
        { locacoesEquip: [archivedOtherWork, activeContract] },
        { before: mrcPayload, after: { ...mrcPayload, locacoesEquip: [archivedOtherWork, activeContract] } },
      )).toBe("Os contratos arquivados não podem ser alterados.");

      const editedActive = [
        archivedContract,
        archivedOtherWork,
        { ...activeContract, qtd: 3 },
      ];
      expect(authorizeSectionChanges(
        user,
        { locacoesEquip: editedActive },
        { before: mrcPayload, after: { ...mrcPayload, locacoesEquip: editedActive } },
      )).toBe("");
    }
  });

  it("projeta rentalArchivedIds para quem lê locacoesEquip e restringe rentalHistoryConsultation", () => {
    expect(projectDataForUser(mrcPayload, { id: "eng", role: "engenheiro", obraId: "obra-a" }).rentalArchivedIds).toEqual(["loc-arch-1"]);
    expect(projectDataForUser(mrcPayload, { id: "fin", role: "financeiro" }).rentalArchivedIds).toEqual(["loc-arch-1", "loc-arch-b"]);
    expect(projectDataForUser(mrcPayload, { id: "vis", role: "visualizador" }).rentalArchivedIds).toBeUndefined();

    // Admin e Financeiro geral com equip_fin recebem a consulta de histórico ARCD.
    expect(projectDataForUser(arcdPayload, { id: "adm", role: "admin" }).rentalHistoryConsultation).toEqual(consultationRows);
    expect(projectDataForUser(arcdPayload, { id: "fin", role: "financeiro", accessTabs: ["equip_fin"] }).rentalHistoryConsultation).toEqual(consultationRows);

    // Financeiro restrito a obra, ou outros papéis, não recebem rentalHistoryConsultation.
    expect(projectDataForUser(arcdPayload, { id: "fin-o", role: "financeiro", obraId: "obra-a", accessTabs: ["equip_fin"] }).rentalHistoryConsultation).toBeUndefined();
    for (const role of ["engenheiro", "engenheiro_auditor", "compras", "rh", "comercial", "visualizador"]) {
      expect(projectDataForUser(arcdPayload, { id: role, role }).rentalHistoryConsultation).toBeUndefined();
    }
  });
});
