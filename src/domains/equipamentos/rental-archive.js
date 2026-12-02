// Primeiro mês da operação de locação da MRC. O histórico anterior segue
// disponível na ARCD, sem gerar novas faturas ou lançamentos.
export const MRC_RENTAL_FIRST_COMPETENCE = "2026-11";

export function isRentalCompetenceInCompany(data, competence) {
  const transfer = data?.rentalCompanyTransfer;
  const mrcFleet = transfer?.status === "active" && transfer.role === "destination" &&
    transfer.sourceCompanyId === "arcd" && transfer.destinationCompanyId === "mrc";
  return !mrcFleet || competence >= MRC_RENTAL_FIRST_COMPETENCE;
}

// A origem histórica continua disponível ao DRE; apenas a operação é filtrada.
export function rentalOperationalView(data) {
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
