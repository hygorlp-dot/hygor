import { applyEquipmentCommand, EQUIPMENT_COMMAND } from "../src/domains/equipamentos/commands.js";
import { rentalMonthlyPreview } from "../src/domains/equipamentos/rental-monthly-close.js";
import { active, buildFinancialLedger, selectCashFlow, toCents } from "../src/domains/financeiro/ledger.js";
import { isDateInClosedPeriod, isCompetenceInClosedPeriod } from "../src/domains/financeiro/workflows.js";
import { validateClosedCompanyDreMutation } from "./closed-dre-mutation-guard.js";

// Prepara uma operação indivisível sobre uma cópia. A origem aprovada e a
// persistência da empresa são responsabilidade do chamador.
export function prepareJointRentalSettlement(data, { transactionId, paymentId, workId, competence, allocations, actorId, now, issueDate }) {
  const fail = reason => ({ ok: false, data, reason });
  if (!Array.isArray(allocations) || allocations.length < 2 || new Set(allocations.map(row => row.rentalId)).size !== allocations.length) {
    return fail("Informe locações distintas para a baixa conjunta.");
  }
  const transaction = (data.transacoes || []).find(row => row.id === transactionId);
  const payment = (data.payments || []).find(row => row.id === paymentId && row.transacaoId === transactionId);
  const bankAmount = toCents(transaction?.valor);
  if (!transaction || transaction.status !== "conciliado" || transaction.importReversal || transaction.vinculo
    || !payment || !active(payment) || payment.efeitoDRE !== "receita" || payment.categoria !== "receita_locacoes"
    || payment.competencia !== competence || payment.date !== transaction.data || payment.obraId
    || payment.rentalInvoiceId || payment.locacaoId || toCents(payment.amount) !== bankAmount || bankAmount <= 0) {
    return fail("O crédito ou o lançamento avulso mudou. Confira a origem antes de aplicar.");
  }
  if (isDateInClosedPeriod(data, transaction.data) || isCompetenceInClosedPeriod(data, competence)) {
    return fail("O movimento ou a receita pertence a período financeiro fechado.");
  }
  if ((data.rentalInvoiceReceipts || []).some(row => row.transactionId === transactionId && active(row))
    || (data.reconciliationLinks || []).some(row => row.transactionId === transactionId && active(row))) {
    return fail("O crédito já tem uma baixa ou alocação financeira.");
  }
  if (allocations.some(row => !Number.isSafeInteger(row.amountCents) || row.amountCents <= 0)
    || allocations.reduce((sum, row) => sum + row.amountCents, 0) !== bankAmount) {
    return fail("As parcelas devem somar exatamente o valor do Pix.");
  }

  let next = data;
  const receipts = [];
  for (const allocation of allocations) {
    const rental = (data.locacoesEquip || []).find(row => row.id === allocation.rentalId && row.obraId === workId);
    const preview = rentalMonthlyPreview(next, rental, competence);
    if (!preview.ok || preview.amountCents !== allocation.amountCents || Number(rental.version || 0) !== allocation.version) {
      return fail("Uma das locações mudou ou já foi faturada. Revise o conjunto.");
    }
    const result = applyEquipmentCommand(next, {
      type: EQUIPMENT_COMMAND.EQUIPMENT_RENTAL_INVOICE_ISSUED,
      expectedVersion: allocation.version, actorId, idempotencyKey: `joint-close-${transactionId}-${rental.id}`,
      payload: { monthlyClose: true, expectedAmountCents: allocation.amountCents,
        invoice: { rentalId: rental.id, competence, dueDate: issueDate } },
    }, now);
    if (!result.ok) return fail(result.reason);
    next = result.data;
    receipts.push({
      id: `joint-receipt:${transactionId}:${rental.id}`, invoiceId: result.entityId,
      rentalId: rental.id, workId, transactionId, paymentDate: transaction.data,
      amountCents: allocation.amountCents, status: "confirmed", source: "bank_reconciliation",
      createdAt: now, createdById: actorId,
    });
  }
  const byInvoice = new Map(receipts.map(row => [row.invoiceId, row]));
  next = {
    ...next,
    rentalInvoiceReceipts: [...(next.rentalInvoiceReceipts || []), ...receipts],
    rentalInvoices: next.rentalInvoices.map(invoice => byInvoice.has(invoice.id) ? {
      ...invoice, status: "paid", receivedAmountCents: invoice.netAmountCents,
      openAmountCents: 0, paidAt: transaction.data, version: invoice.version + 1, updatedAt: now,
    } : invoice),
    payments: next.payments.map(row => row.id === paymentId ? { ...row, efeitoDRE: "vinculado",
      rentalBatchInvoiceIds: [...byInvoice.keys()], rentalBatchTransactionId: transactionId } : row),
    transacoes: next.transacoes.map(row => row.id === transactionId ? { ...row,
      vinculo: { tipo: "rentalInvoiceBatch", id: transactionId, invoiceIds: [...byInvoice.keys()], paymentId },
    } : row),
    historicoConc: [...(next.historicoConc || []), {
      id: `joint-settlement:${transactionId}`, criadoEm: now, transacaoId: transactionId,
      acao: "recebimento_locacao_conjunto", descricao: "Crédito existente aplicado a faturas de locação", valor: bankAmount / 100,
      operadorId: actorId, statusAnterior: transaction.status, statusNovo: transaction.status,
    }],
  };
  const beforeLedger = buildFinancialLedger(data), afterLedger = buildFinancialLedger(next);
  const beforeCash = selectCashFlow(beforeLedger), afterCash = selectCashFlow(afterLedger);
  const linkedCash = afterCash.events.filter(event => event.transactionId === transactionId);
  if (beforeCash.cashInCents !== afterCash.cashInCents || beforeCash.cashOutCents !== afterCash.cashOutCents
    || linkedCash.length !== 1 || linkedCash[0].effect !== "cash_in" || linkedCash[0].amountCents !== bankAmount) {
    return fail("O caixa não fecha com uma única entrada para o Pix.");
  }
  const guard = validateClosedCompanyDreMutation({before:data,after:next});
  if (!guard.ok) return fail(guard.error || "A baixa alteraria um período fechado.");
  return { ok: true, data: next, receipts };
}
