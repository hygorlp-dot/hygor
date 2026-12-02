import { isIssuedRentalInvoice } from "../src/domains/equipamentos/rental-invoices.js";
import { isFinancialDate } from "../src/domains/financeiro/dates.js";
import { active } from "../src/domains/financeiro/facts.js";

export function companyDreRentalReceipts(data, competence) {
  const invoices = new Map((data.rentalInvoices || [])
    .filter(invoice => invoice.competence === competence && isIssuedRentalInvoice(invoice) && active(invoice))
    .map(invoice => [invoice.id, invoice]));
  const rentals = new Map((data.locacoesEquip || []).map(rental => [rental.id, rental]));
  const equipment = new Map((data.equipamentos || []).map(item => [item.id, item]));
  const recognized = [];
  const seen = new Set();

  for (const receipt of data.rentalInvoiceReceipts || []) {
    const invoice = invoices.get(receipt.invoiceId);
    if (!invoice || !receipt.id || seen.has(receipt.id) || !active(receipt) ||
      receipt.status !== "confirmed" || !receipt.transactionId || !isFinancialDate(receipt.paymentDate) ||
      !Number.isSafeInteger(receipt.amountCents) || receipt.amountCents <= 0) continue;
    const rental = rentals.get(invoice.rentalId);
    if (receipt.rentalId !== invoice.rentalId || receipt.workId !== invoice.workId) continue;
    seen.add(receipt.id);
    recognized.push({invoice, receipt, equipment:equipment.get(rental?.equipamentoId)});
  }
  return recognized;
}
