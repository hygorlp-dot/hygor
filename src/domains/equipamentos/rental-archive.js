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
