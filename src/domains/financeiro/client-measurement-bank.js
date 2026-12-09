import { activeCashAllocations } from "../conciliacao/cash-allocations.js";
import { measurementReceiptId, recebimentosDaMedicao, toCents } from "./ledger.js";

const cashEventId = (measurement, receipt) =>
  `medicao:${measurement.id}:receipt:${measurementReceiptId(measurement.id, receipt)}:cash`;

export const EXISTING_MEASUREMENT_RECEIPT = "Confira a baixa existente em Comparar e buscar antes de registrar outro recebimento.";

export function needsMeasurementReceiptReview(data, measurement, transactionId) {
  const links = activeCashAllocations(data);
  return recebimentosDaMedicao(measurement).some(receipt => {
    if (receipt.transacaoId) return receipt.transacaoId === transactionId;
    const eventId = cashEventId(measurement, receipt);
    const linkedCents = links.reduce((total, link) => link.eventId === eventId ? total + link.amountCents : total, 0);
    return linkedCents < toCents(receipt.valor ?? receipt.amount);
  });
}

export function clientMeasurementBankIds(data, measurement) {
  const receipts = recebimentosDaMedicao(measurement);
  const eventIds = new Set(receipts.map(item => cashEventId(measurement, item)));
  return [...new Set([
    ...receipts.map(item => item.transacaoId),
    ...activeCashAllocations(data).filter(link => eventIds.has(link.eventId)).map(link => link.transactionId),
  ].filter(Boolean))];
}
