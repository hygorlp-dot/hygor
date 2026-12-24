import { isIssuedRentalInvoice } from "./rental-invoices.js";
import { isMrcRentalDestination, isRentalCompetenceInCompany } from "./rental-archive.js";
import { isFinancialDate } from "../financeiro/dates.js";
import { active, toCents } from "../financeiro/facts.js";

// Receita de locação reconhecida pelo RECEBIDO (decisão do responsável em
// 24/12/2026): entra no resultado só a baixa confirmada da fatura de locação
// (conciliada ao crédito bancário) da competência, mais o recebimento avulso
// classificado como receita de locação. Vale para todas as visões: DRE por
// obra consolidado, Dashboard e DRE da empresa. A locação interna (frota
// própria para obra própria) não é eliminada: o custo entra na obra pelo
// período de uso e a receita da frota entra quando recebida.
// Fonte única: createDreCalculations (cliente e servidor) chama esta função.

// Identidade conferida na migração de titularidade de 02/12/2026.
const mrcFormerOwnFleetOwnerId = "e9jbl0l6ybsa";

export function recognizeRentalRevenue(data, competence, ledgerEvents = []) {
  const invoices = new Map((data.rentalInvoices || [])
    .filter(invoice => isIssuedRentalInvoice(invoice) && active(invoice))
    .map(invoice => [invoice.id, invoice]));
  const rentals = new Map((data.locacoesEquip || []).map(rental => [rental.id, rental]));
  const equipment = new Map((data.equipamentos || []).map(item => [item.id, item]));
  const bank = new Map((data.transacoes || []).map(item => [item.id, item]));
  const receiptsByCredit = new Map();
  const seen = new Set();

  for (const receipt of data.rentalInvoiceReceipts || []) {
    const invoice = invoices.get(receipt.invoiceId);
    if (!invoice || !receipt.id || seen.has(receipt.id) || !active(receipt) ||
      receipt.status !== "confirmed" || !receipt.transactionId || !isFinancialDate(receipt.paymentDate) ||
      !Number.isSafeInteger(receipt.amountCents) || receipt.amountCents <= 0 ||
      receipt.rentalId !== invoice.rentalId || receipt.workId !== invoice.workId) continue;
    seen.add(receipt.id);
    const credit = receiptsByCredit.get(receipt.transactionId) || { byInvoice:new Map(), conflict:false };
    receiptsByCredit.set(receipt.transactionId, credit);
    const existing = credit.byInvoice.get(invoice.id);
    if (existing) {
      if (existing.receipt.amountCents !== receipt.amountCents || existing.receipt.paymentDate !== receipt.paymentDate) credit.conflict=true;
      continue;
    }
    credit.byInvoice.set(invoice.id, { invoice, receipt });
  }

  const isMrcFleet = isMrcRentalDestination(data);
  const receipts = [];
  const balanceByCredit = new Map();

  for (const [transactionId, credit] of receiptsByCredit) {
    const transaction = bank.get(transactionId);
    const entries = [...credit.byInvoice.values()];
    const total = entries.reduce((sum, row) => sum + row.receipt.amountCents, 0);
    const bankCents = toCents(transaction?.valor ?? transaction?.amount);
    if (credit.conflict || (transaction && (!active(transaction) || transaction.importReversal || total > bankCents))) continue;
    if (transaction) balanceByCredit.set(transactionId, bankCents - total);

    for (const { invoice, receipt } of entries) {
      if (invoice.competence !== competence || !isRentalCompetenceInCompany(data, invoice.competence)) continue;
      const item = equipment.get(rentals.get(invoice.rentalId)?.equipamentoId);
      const ownerId = item?.proprietarioId;
      const internalOwner = isMrcFleet && ownerId === mrcFormerOwnFleetOwnerId;
      receipts.push({ invoice, receipt, equipment:item, repasseCents:ownerId && !internalOwner ? receipt.amountCents : 0 });
    }
  }

  const rentalEvents = ledgerEvents.filter(event => !event.obraId &&
    event.effect === "revenue" && event.category === "receita_locacoes");
  const standaloneTotals = new Map();
  for (const event of rentalEvents) {
    if (balanceByCredit.has(event.transactionId)) {
      standaloneTotals.set(event.transactionId, (standaloneTotals.get(event.transactionId) || 0) + event.amountCents);
    }
  }
  const standalone = rentalEvents.filter(event => event.competence === competence &&
    (!balanceByCredit.has(event.transactionId) || standaloneTotals.get(event.transactionId) <= balanceByCredit.get(event.transactionId)));
  return { receipts, standalone };
}
