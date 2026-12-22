// Primeiro mês da operação de locação da MRC. Competências anteriores ficam
// fora da DRE de locações da MRC; o histórico e o custo das obras seguem na ARCD.
export const MRC_RENTAL_FIRST_COMPETENCE = "2026-11";

export function isMrcRentalDestination(data) {
  const transfer = data?.rentalCompanyTransfer;
  return transfer?.status === "active" && transfer.role === "destination" &&
    transfer.sourceCompanyId === "arcd" && transfer.destinationCompanyId === "mrc";
}

export function isRentalCompetenceInCompany(data, competence) {
  return !isMrcRentalDestination(data) || String(competence || "") >= MRC_RENTAL_FIRST_COMPETENCE;
}

// A origem histórica continua disponível ao DRE; apenas a operação é filtrada.
export function rentalOperationalView(data) {
  if (!data || typeof data !== "object") return data;
  const ids = new Set(data.rentalArchivedIds || []);
  if (!ids.size) return data;
  return {
    ...data,
    locacoesEquip: (data.locacoesEquip || []).filter(row => !ids.has(row.id)),
    rentalChargeItems: (data.rentalChargeItems || []).filter(row => !ids.has(row.rentalId)),
    rentalInvoices: (data.rentalInvoices || []).filter(row => !ids.has(row.rentalId)),
    rentalInvoiceReceipts: (data.rentalInvoiceReceipts || []).filter(row => !ids.has(row.rentalId)),
    equipmentUnavailability: (data.equipmentUnavailability || []).filter(row => !ids.has(row.rentalId)),
  };
}
