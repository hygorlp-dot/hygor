import { active, buildFinancialLedger, toCents } from "../src/domains/financeiro/ledger.js";
import { activeCashAllocations } from "../src/domains/conciliacao/cash-allocations.js";

const sourceKey = (type, id) => JSON.stringify([type, id]);
const originKey = event => sourceKey(event.settlesSourceType || event.sourceType, event.settlesSourceId || event.sourceId);
const outsideDre = event => event.metadata?.funding === true || event.metadata?.internalTransfer === true
  || ["funding", "loan", "transfer"].includes(event.metadata?.financialKind)
  || ["capital_socio", "aporte_cliente", "credito"].includes(event.category);

export function buildDreBankAudit(data, canonical, year, months) {
  const { events } = buildFinancialLedger(data, { supplementalEvents: canonical.events });
  const recognition = new Map();
  const rentalRecognition = new Map();
  const linkedRentalPayments = new Map((data.payments || [])
    .filter(payment => active(payment) && payment.transacaoId && (payment.rentalReceiptId || payment.rentalBatchInvoiceIds?.length))
    .map(payment => [String(payment.id), payment]));
  const cashEvents = new Map();
  const cashByBank = new Map();
  const add = (map, key, value) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(value);
  };
  for (const event of events) {
    if (["cost", "cost_reversal", "revenue", "revenue_reversal"].includes(event.effect)) {
      add(recognition, originKey(event), event);
    }
    if (!["cash_in", "cash_out"].includes(event.effect)) continue;
    cashEvents.set(event.id, event);
    if (event.transactionId) add(cashByBank, String(event.transactionId), { event, cents: event.amountCents });
  }
  for (const link of activeCashAllocations(data)) {
    const event = cashEvents.get(link.eventId);
    if (event && !event.transactionId) add(cashByBank, String(link.transactionId), { event, cents: link.amountCents });
  }

  const tracedSources = new Set(months.flatMap(month => Object.values(month?.memorial || {}).flat()
    .map(item => sourceKey(item.sourceType, item.sourceId))));
  for (const month of months) {
    for (const item of month?.memorial?.receitaLocacoes || []) {
      if (item.sourceType !== "rental_receipt") continue;
      rentalRecognition.set(String(item.sourceId), item);
      add(recognition, sourceKey(item.sourceType,item.sourceId), {...item,effect:"revenue"});
    }
  }
  const rentalSlices = (part, bankId) => {
    const {event,cents} = part;
    const payment = event.sourceType === "recebimento_avulso" ? linkedRentalPayments.get(event.sourceId) : null;
    if (payment?.transacaoId !== bankId) return [part];
    const candidates = payment.rentalReceiptId ? [rentalRecognition.get(String(payment.rentalReceiptId))] :
      [...rentalRecognition.values()].filter(item=>payment.rentalBatchInvoiceIds.includes(item.record?.invoiceId));
    const linked = candidates.filter(item=>item?.record?.transactionId === bankId);
    if (linked.reduce((sum,item)=>sum+item.amountCents,0) !== cents) return [part];
    return linked.map(item=>({cents:item.amountCents,event:{
      ...event,sourceType:item.sourceType,sourceId:item.sourceId,
    }}));
  };
  const traces = new Map();
  const summary = Array.from({ length: 12 }, () => ({
    movements: 0, explained: 0, pending: 0, ignored: 0, unassigned: 0,
    incomingCents: 0, outgoingCents: 0, samePeriodNetCents: 0,
    otherPeriodNetCents: 0, outsideDreNetCents: 0, pendingNetCents: 0, ignoredNetCents: 0,
  }));
  for (const bank of (data.transacoes || []).filter(active)) {
    const date = String(bank.data || "");
    const competence = date.slice(0, 7);
    const signedCents = toCents(bank.valor);
    const direction = signedCents < 0 ? "cash_out" : "cash_in";
    const sign = Math.sign(signedCents);
    const parts = (cashByBank.get(String(bank.id)) || []).filter(part => part.event.effect === direction);
    const partial = bank.status === "parcial";
    const hasValidParts = parts.length > 0 && (bank.status === "conciliado" || partial)
      && parts.every(part => Number.isSafeInteger(part.cents) && part.cents > 0)
      && parts.reduce((total, part) => total + part.cents, 0) <= Math.abs(signedCents);
    const current = competence.startsWith(`${year}-`) ? summary[Number(competence.slice(5, 7)) - 1] : null;
    if (current) {
      current.movements++;
      if (!bank.contaBancariaId) current.unassigned++;
      if (sign > 0) current.incomingCents += signedCents;
      else current.outgoingCents -= signedCents;
      if (bank.status === "ignorado") {
        current.ignored++;
        current.ignoredNetCents += signedCents;
        continue;
      }
    }
    let remaining = signedCents;
    for (const { event, cents } of hasValidParts ? parts.flatMap(part=>rentalSlices(part,bank.id)) : []) {
      const key = originKey(event);
      const related = recognition.get(key) || [];
      const periods = new Set(related.filter(item => direction === "cash_in"
        ? ["revenue", "cost_reversal"].includes(item.effect)
        : ["cost", "revenue_reversal"].includes(item.effect)).map(item => item.competence));
      const bucket = periods.size === 1 ? (periods.has(competence) ? "samePeriodNetCents" : "otherPeriodNetCents")
        : !periods.size && outsideDre(event) ? "outsideDreNetCents" : null;
      if (bucket) {
        if (current) current[bucket] += cents * sign;
        remaining -= cents * sign;
      }
      if (tracedSources.has(key)) add(traces, key, { id: String(bank.id), date, cents, direction, status: bank.status });
    }
    if (current) {
      if (!remaining && hasValidParts && !partial) current.explained++;
      else current.pending++;
      current.pendingNetCents += remaining;
    }
  }
  return { summary, traces: Object.fromEntries(traces) };
}
