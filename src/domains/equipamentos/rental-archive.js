// Primeiro mês da operação de locação da MRC. Competências anteriores ficam
// fora do cálculo de receita e repasse na MRC; o histórico segue na ARCD.
export const MRC_RENTAL_FIRST_COMPETENCE = "2026-11";

export function isRentalCompetenceInCompany(data, competence) {
  const transfer = data?.rentalCompanyTransfer;
  const mrcFleet = transfer?.status === "active" && transfer.role === "destination" &&
    transfer.sourceCompanyId === "arcd" && transfer.destinationCompanyId === "mrc";
  return !mrcFleet || String(competence || "") >= MRC_RENTAL_FIRST_COMPETENCE;
}
