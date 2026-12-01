import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import { buildRentalCounterpartCosts, counterpartCostsEqual } from "./rental-cost-bridge.js";
import { isDeepStrictEqual } from "node:util";

const firstDay = "2026-11-01";
const lastDay = "2026-11-30";
const sections = {
  locacoesEquip: row => row.id,
  rentalChargeItems: row => row.rentalId,
  rentalInvoices: row => row.rentalId,
  rentalInvoiceReceipts: row => row.rentalId,
  equipmentUnavailability: row => row.rentalId,
};

export function prepareNovemberRentalArchive(arcd, mrc) {
  if (arcd.rentalCompanyTransfer?.role !== "source" || mrc.rentalCompanyTransfer?.role !== "destination") {
    throw Error("Confira a separação de origem ARCD e operação MRC.");
  }
  const rentals = mrc.locacoesEquip || [];
  const old = rentals.filter(row => row.inicio && row.fim && row.fim < firstDay);
  const ids = new Set(old.map(row => row.id));
  if (ids.size !== 198 || ids.has(undefined)) throw Error("A lista de 198 contratos mudou. Confira a nova captura.");
  const spanning = rentals.filter(row => row.inicio <= lastDay && (!row.fim || row.fim >= firstDay) &&
    (row.inicio < firstDay || !row.fim || row.fim > lastDay));
  if (spanning.length !== 3) throw Error("Os três contratos que atravessam novembro precisam ser reconferidos.");
  if (rentals.some(row => !ids.has(row.id) && (!row.inicio || row.inicio > lastDay))) {
    throw Error("Há contratos fora do conjunto aprovado que precisam de classificação.");
  }

  const archive = {}, mrcOperational = { ...mrc }, originalOrder = {};
  for (const [section, rentalId] of Object.entries(sections)) {
    const rows = mrc[section] || [];
    if (!Object.hasOwn(mrc, section)) continue;
    originalOrder[section] = rows.map(row => row.id);
    if (new Set(originalOrder[section]).size !== rows.length) throw Error("Há identidade duplicada em " + section);
    archive[section] = rows.filter(row => ids.has(rentalId(row)));
    mrcOperational[section] = rows.filter(row => !ids.has(rentalId(row)));
  }
  const sites = new Map((mrc.rentalClientSites || []).map(row => [row.id, row]));
  const equipment = new Map((mrc.equipamentos || []).map(row => [row.id, row]));
  const arcdConsultation = {
    companyId: "arcd", sourceCompanyId: "mrc", purpose: "historical-consultation", records: archive,
    sites: [...new Set(old.map(row => row.obraId))].map(id => sites.get(id) || (mrc.obras || []).find(row => row.id === id)).filter(Boolean),
    equipment: [...new Set(old.map(row => row.equipamentoId))].map(id => equipment.get(id)).filter(Boolean),
  };
  return { arcdConsultation, mrcOperational, originalOrder, spanningIds: spanning.map(row => row.id) };
}

// Reconstituição exclusiva para cálculos e conferência da cópia local.
// O arquivo de consulta da ARCD nunca vira receita operacional da ARCD.
export function restoreRentalFinancialSource(plan) {
  const data = { ...plan.mrcOperational };
  for (const [section, order] of Object.entries(plan.originalOrder)) {
    const combined = [...data[section], ...plan.arcdConsultation.records[section]];
    const rows = new Map(combined.map(row => [row.id, row]));
    if (combined.length !== rows.size || rows.size !== order.length || order.some(id => !rows.has(id))) {
      throw Error("Arquivo incompleto ou com registros duplicados em " + section);
    }
    data[section] = order.map(id => rows.get(id));
  }
  return data;
}

export function verifyNovemberRentalArchive(arcd, original, plan) {
  const reconstructed = restoreRentalFinancialSource(plan);
  for (const [section, rows] of Object.entries(original)) {
    if (!isDeepStrictEqual(rows, reconstructed[section])) throw Error("A origem financeira mudou em " + section);
  }
  const beforeFacts = buildRentalCounterpartCosts(original, "mrc");
  const restoredFacts = buildRentalCounterpartCosts(reconstructed, "mrc");
  if (!counterpartCostsEqual(beforeFacts, restoredFacts)) throw Error("Custos vinculados da ARCD divergentes.");
  const plannedArcdCosts = (arcd.equipmentRentalCostFacts || []).filter(row => row.sourceCompanyId === "mrc");
  if (!counterpartCostsEqual(beforeFacts, plannedArcdCosts)) throw Error("O custo atual da ARCD diverge da origem MRC.");
  const requests = Array.from({ length: 12 }, (_, month) => ({
    year: 2026, month, scope: "company_dre", includeMemorial: true,
  }));
  const before = buildRequestedDreProjectionRows(original, requests);
  const after = buildRequestedDreProjectionRows(reconstructed, requests);
  if (!isDeepStrictEqual(before, after)) throw Error("Os DREs ou os memoriais divergem.");
  return {
    archived: plan.arcdConsultation.records.locacoesEquip.length,
    operational: plan.mrcOperational.locacoesEquip.length,
    spanning: plan.spanningIds.length,
    archivedRelated: Object.fromEntries(Object.entries(plan.arcdConsultation.records).map(([section, rows]) => [section, rows.length])),
    dreMonthsVerified: before.length, arcdCostFactsVerified: restoredFacts.length, sourcePreserved: true,
  };
}
