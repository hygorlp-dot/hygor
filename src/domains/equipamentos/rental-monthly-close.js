import { cobrancaLocacao, diasLocacaoNoPeriodo } from "./calculations.js";

export function rentalMonthBounds(month) {
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month || "")) return null;
  const [year, number] = month.split("-").map(Number);
  return { start: month + "-01", end: new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10) };
}

export function previousRentalCompetence(today) {
  const bounds = rentalMonthBounds(String(today || "").slice(0, 7));
  if (!bounds) return "";
  return new Date(Date.parse(bounds.start + "T00:00:00Z") - 86400000).toISOString().slice(0, 7);
}

export function rentalClosingBacklog(data, today, workId = "all") {
  const competence = previousRentalCompetence(today);
  const bounds = rentalMonthBounds(competence);
  if (!bounds || data.rentalCompanyTransfer?.role !== "destination") return null;
  const invoiced = new Set((data.rentalInvoices || [])
    .filter(row => row.competence === competence && row.status !== "cancelled").map(row => row.rentalId));
  const count = (data.locacoesEquip || []).filter(row => row.obraId
    && (workId === "all" || row.obraId === workId)
    && !["cancelada", "cancelled", "programada", "scheduled"].includes(row.status)
    && !invoiced.has(row.id) && diasLocacaoNoPeriodo(row, bounds.start, bounds.end) > 0).length;
  return count ? { competence, count } : null;
}

export function rentalMonthlyPreview(data, rental, month) {
  const failure = reason => ({ ok: false, reason });
  const bounds = rentalMonthBounds(month);
  if (!rental || !bounds || !rental.obraId || (data.rentalArchivedIds || []).includes(rental.id) ||
    ["cancelada", "cancelled", "programada", "scheduled"].includes(rental.status)) {
    return failure("Escolha uma locação válida para a competência.");
  }
  const days = diasLocacaoNoPeriodo(rental, bounds.start, bounds.end);
  if (!(days > 0)) return failure("A locação não tem dias nesta competência.");
  if ((data.rentalInvoices || []).some(row => row.rentalId === rental.id && row.competence === month && row.status !== "cancelled")) {
    return failure("Esta locação já tem fatura na competência. Confira a cobrança existente.");
  }
  const items = (data.rentalChargeItems || []).filter(row =>
    row.rentalId === rental.id && row.competence === month && row.status !== "cancelled");
  if (items.length) {
    if (items.some(row => !["open", "measured"].includes(row.status) || row.workId !== rental.obraId)) {
      return failure("Há linhas de cobrança que precisam ser conferidas antes do fechamento.");
    }
    if (!items.some(row => row.type === "rental")) {
      return failure("Há ajustes sem linha de locação. Use Medir competência na locação e volte para fechar o mês.");
    }
    const amountCents = items.reduce((sum, row) => sum + Number(row.netAmountCents), 0);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) return failure("As linhas existentes precisam ter saldo positivo.");
    return { ok: true, days, amountCents, items, source: "measured" };
  }
  const equipment = (data.equipamentos || []).find(row => row.id === rental.equipamentoId);
  const price = cobrancaLocacao(rental, equipment, days);
  const amountCents = Math.round(price.liquido * 100);
  if (!equipment || price.semTarifa || !Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return failure("Confira o equipamento, a tarifa e os descontos. A cobrança precisa ter saldo positivo.");
  }
  return { ok: true, days, amountCents, source: "contract", items: [{
    id: `monthly-rental:${rental.id}:${month}`, rentalId: rental.id, workId: rental.obraId,
    competence: month, type: "rental", status: "measured", source: "monthly_close",
    description: "Locação mensal", unit: "competência", quantityMilli: 1000,
    unitPriceCents: Math.round(price.bruto * 100), grossAmountCents: Math.round(price.bruto * 100),
    discountAmountCents: Math.round(price.desconto * 100), taxAmountCents: 0, netAmountCents: amountCents,
    utilizationStart: rental.inicio > bounds.start ? rental.inicio : bounds.start,
    utilizationEnd: rental.fim && rental.fim < bounds.end ? rental.fim : bounds.end,
  }] };
}
