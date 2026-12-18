import {active,INVOICE_RETENTION_KEYS,invoiceAllocationCents,toCents,statusOf,notaReconhecivel} from './facts.js';
export {active,toCents,notaReconhecivel} from './facts.js';
import {orderPaymentLinks} from './order-payment-links.js';
import {technicalRetentionCents,thirdPartyCashAmount} from '../terceirizados/technical-retention.js';
import {valorPagamentoNota} from './payables.js';
/**
 * Razão gerencial derivado. Não é persistido: os fatos continuam em seus
 * módulos de origem e são convertidos aqui em efeitos financeiros canônicos.
 */

import { companyExpenseCategory } from "../dre/expense-taxonomy.js";
import { classifyReceiptForDre, receiptRecognitionDate } from "../dre/receipt-classification.js";
import { workCashInternalTransfer } from "./work-cash.js";
import { contractAdvanceBillingDate, isContractAdvance } from "./contract-advance.js";
import { isFinancialDate } from "./dates.js";

export const fromCents = value => Number(value || 0) / 100;

// Arquivamento só muda a organização da interface: jamais anula um fato
// econômico. Cancelamento, rejeição e estorno, por sua vez, são estados sem
// efeito na projeção derivada. A normalização evita que acentos ou a variante
// inglesa alterem o resultado financeiro.
// "enviado" é o status real que purchase-order-commands.js grava para todo
// pedido ativo (normalizeOrder só persiste "rascunho"/"enviado"/"cancelado"
// via purchase-cancellation-command.js) — sem ele aqui, nenhum pedido nunca
// aparecia como comprometido, pois "aprovado"/"emitido" nunca são gravados.
const APPROVED_ORDER = new Set(["enviado", "enviada", "aprovado", "aprovada", "emitido", "emitida", "comprado", "recebido", "entregue", "pago", "parcial", "arquivado", "arquivada", "archived"]);
// Exportados para as colunas derivadas das tabelas core_* (mesma regra do razão, sem cópia).
export const ledgerIsoDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").slice(0, 10))
  ? String(value).slice(0, 10) : "";
export const ledgerCompetenceOf = value => /^\d{4}-\d{2}$/.test(String(value || "").slice(0, 7))
  ? String(value).slice(0, 7) : "";
const isoDate = ledgerIsoDate;
const competenceOf = ledgerCompetenceOf;
export const positiveCents = (...values) => {
  for (const value of values) {
    const cents = toCents(value);
    if (cents > 0) return cents;
  }
  return 0;
};
const stableToken = value => {
  const text = String(value || "");
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
};
const sourceId = (item, fallback) => String(item?.id || stableToken(fallback));
export const sumOrder = order => {
  const explicit = positiveCents(order?.valorTotal, order?.total, order?.valor);
  if (explicit) return explicit;
  return (order?.itens || []).reduce((sum, item) =>
    sum + toCents(Number(item.quantidade || item.qtd || 0) * Number(item.precoUnit || item.preco || item.valorUnitario || 0)), 0);
};
export const invoiceAmount = invoice => positiveCents(invoice?.valorBruto, invoice?.valorTotal, invoice?.total, invoice?.valor);
const thirdMeasurementAmount = measurement => positiveCents(measurement?.total, measurement?.valor, measurement?.valorPrevisto, measurement?.valorBruto);
const thirdMeasurementDate = measurement => isoDate(measurement.data) || isoDate(measurement.dataMedicao)
  || (competenceOf(measurement.competencia) ? `${measurement.competencia}-01` : "");

// Pagamento direto do cliente ao fornecedor baixa a obrigação da obra, mas o
// dinheiro nunca passou pela conta da empresa: não é saída de caixa dela.
// Vira o efeito próprio `third_party_payment` (visível, fora do caixa).
const paidByClient = origin => String(origin || "") === "cliente_direto";

export const recebimentosDaMedicao = measurement => {
  // Uma lista com histórico continua sendo a origem após o último estorno.
  const receipts = measurement?.recebimentos;
  if (Array.isArray(receipts) && receipts.length) {
    return receipts.filter(active).map(receipt => ({ ...receipt, legacy: receipt.legacy === true }));
  }
  const amount = positiveCents(measurement?.valorRecebido);
  if (!amount) return [];
  return [{
    id: `legacy-${sourceId(measurement, `${measurement?.obraId}|${measurement?.competencia}`)}`,
    valor: fromCents(amount),
    data: measurement?.dataPagamento || "",
    origem: "legado",
    transacaoId: measurement?.transacaoId || "",
    legacy: true,
  }];
};

export const measurementReceiptId = (measurementId, receipt) =>
  sourceId(receipt, `${measurementId}|${receipt.data}|${receipt.valor}|${receipt.transacaoId}`);

const measurementCompetence = measurement =>
  competenceOf(measurement?.competencia)
  || competenceOf(measurement?.dataEmissao)
  || competenceOf(measurement?.emissao)
  || competenceOf(measurement?.dataVencimento)
  || competenceOf(measurement?.vencimento);

// Exportada para o portal do cliente escolher as parcelas pela mesma data.
export const measurementDate = measurement =>
  isoDate(measurement?.dataEmissao)
  || isoDate(measurement?.emissao)
  || isoDate(measurement?.dataVencimento)
  || isoDate(measurement?.vencimento)
  || (measurementCompetence(measurement) ? `${measurementCompetence(measurement)}-01` : "");

// Exportada para as colunas de core_supplier_invoices (mesma regra, sem cópia).
export const invoiceDate = invoice =>
  isoDate(invoice?.emissao) || isoDate(invoice?.dataEmissao)
  || isoDate(invoice?.vencimento) || isoDate(invoice?.dataVencimento)
  || (competenceOf(invoice?.competencia) ? `${competenceOf(invoice.competencia)}-01` : "");

const allocationRows = invoice => {
  if (!Array.isArray(invoice?.rateios) || !invoice.rateios.length) {
    return [{ id: "principal", obraId: invoice?.obraId || "", amountCents: invoiceAmount(invoice) }];
  }
  return invoice.rateios.filter(active).map(rateio => ({
    id: sourceId(rateio, `${rateio.obraId}|${rateio.etapaId}|${rateio.valor}|${rateio.percentual}`),
    obraId: rateio.obraId || invoice?.obraId || "",
    amountCents: invoiceAllocationCents(rateio,invoiceAmount(invoice)),
  })).filter(row => row.amountCents > 0);
};

const invoiceRetentionDetails = invoice => Object.fromEntries(INVOICE_RETENTION_KEYS
  .map(key => [key, toCents(invoice.retencoes?.[key])])
  .filter(([, amount]) => Number.isSafeInteger(amount) && amount > 0));
const positionToleranceCents = sourceType => sourceType==="nota_fiscal"||sourceType==="retencao_nota"?0:1;

const proportionalCentShares = (amountCents, balanceCents, totalCents) => {
  const denominator = BigInt(totalCents);
  const shares = balanceCents.map(balance => {
    const product = BigInt(amountCents) * BigInt(balance);
    return { cents: Number(product / denominator), remainder: Number(product % denominator) };
  });
  const remaining = amountCents - shares.reduce((sum, item) => sum + item.cents, 0);
  // O maior resto recebe o centavo residual. Empates conservam a ordem
  // dos rateios. Nenhuma parte implícita excede o saldo de origem.
  [...shares].sort((a, b) => b.remainder - a.remainder)
    .slice(0, remaining).forEach(item => { item.cents += 1; });
  return shares.map(item => item.cents);
};

// A baixa da nota segue os saldos dos rateios por obra. O desembolso continua
// sendo um único fato de caixa, no local e na data do pagamento original.
const invoiceSettlementParts = (payment, amountCents, obraId, outstandingByWork) => {
  const decrease = (work, amount) => {
    if (outstandingByWork.has(work)) {
      outstandingByWork.set(work, Math.max(0, outstandingByWork.get(work) - amount));
    }
    return { obraId: work, amountCents: amount };
  };
  if (payment.obraId || !Number.isSafeInteger(amountCents)) {
    return [decrease(obraId, amountCents)];
  }

  const balances = [...outstandingByWork].filter(([, amount]) => amount > 0);
  const total = balances.reduce((sum, [, amount]) => sum + amount, 0);
  if (total <= 0 || !Number.isSafeInteger(total)) return [decrease(obraId, amountCents)];

  const applied = Math.min(amountCents, total);
  const cents = proportionalCentShares(applied, balances.map(([, balance]) => balance), total);
  const shares = balances.map(([work], index) => ({ work, cents: cents[index] }));

  const excess = amountCents - applied;
  const principal = shares.find(item => item.work === obraId);
  if (excess && principal) principal.cents += excess;
  const parts = shares.filter(item => item.cents > 0).map(item => decrease(item.work, item.cents));
  if (excess && !principal) parts.push(decrease(obraId, excess));
  return parts;
};

const eventMatches = (event, filters = {}, mode = "date") => {
  if (filters.obraId && event.obraId !== filters.obraId) return false;
  if (!filters.includeCorporate && filters.obraId && !event.obraId) return false;
  const date = mode === "competence" ? event.competence : event.date;
  if (filters.competence && event.competence !== filters.competence) return false;
  if (filters.startDate && (!date || date < filters.startDate.slice(0, mode === "competence" ? 7 : 10))) return false;
  if (filters.endDate && (!date || date > filters.endDate.slice(0, mode === "competence" ? 7 : 10))) return false;
  if (filters.asOfDate && event.date && event.date > filters.asOfDate) return false;
  return true;
};

/** Converte os fatos legados em eventos determinísticos, em centavos. */
export const buildFinancialLedger = (data = {}, options = {}) => {
  const events = [];
  const issues = [];
  const eventIds = new Set();
  const cashTransactions = new Map();
  const cashLinks = new Map();
  // Pagamentos de pedido cujo caixa já sai pelo pedido (saldo) e pelas notas (alocações).
  const orderPaymentCashIds = new Set();
  const obras = new Map((data.obras || []).map(item => [item.id, item]));
  const fornecedores = new Map((data.fornecedores || []).map(item => [item.id, item]));
  const transactions = new Map((data.transacoes || []).map(item => [item.id, item]));
  const orders = new Map((data.pedidos || []).map(item => [item.id, item]));
  const invoicesByOrder = new Map();
  const thirdPaymentsByMeasurement = new Map();
  const thirdMeasurementByInvoice = new Map();
  const invoicePaymentIds = new Set();
  const invoicePaymentTransactions = new Set();

  (data.notasFiscais || []).forEach(invoice => {
    if (invoice.pedidoId) {
      const list = invoicesByOrder.get(invoice.pedidoId) || [];
      list.push(invoice); invoicesByOrder.set(invoice.pedidoId, list);
    }
    if (invoice.medicaoTercId) thirdMeasurementByInvoice.set(invoice.id, invoice.medicaoTercId);
    (notaReconhecivel(invoice) ? invoice.pagamentos || [] : []).filter(active).forEach(payment => {
      if (payment.id) invoicePaymentIds.add(payment.id);
      if (payment.transacaoId && !payment.pedidoPagamentoId) invoicePaymentTransactions.add(payment.transacaoId);
    });
  });
  (data.medicoesTerc || []).forEach(measurement => {
    if (measurement.notaFiscalId) thirdMeasurementByInvoice.set(measurement.notaFiscalId, measurement.id);
  });
  (data.pagsTerceiros || []).forEach(payment => {
    const measurementId = payment.medicaoTercId || payment.medicaoId || "";
    if (!measurementId) return;
    const list = thirdPaymentsByMeasurement.get(measurementId) || [];
    list.push(payment); thirdPaymentsByMeasurement.set(measurementId, list);
  });

  const issue = (code, sourceType, item, description, extra = {}) => issues.push({
    code, severity: extra.severity || "warning", sourceType,
    sourceId: sourceId(item, `${sourceType}|${description}`),
    obraId: item?.obraId || extra.obraId || "", description, ...extra,
  });

  const add = raw => {
    const amountCents = Math.abs(Math.round(Number(raw.amountCents || 0)));
    if (!(amountCents > 0) || !Number.isFinite(amountCents)) {
      issue("INVALID_AMOUNT", raw.sourceType, { id: raw.sourceId, obraId: raw.obraId }, "Valor financeiro inválido.", { severity: "error" });
      return;
    }
    const event = {
      id: raw.id, effect: raw.effect, amountCents,
      date: isoDate(raw.date), competence: competenceOf(raw.competence || raw.date),
      obraId: raw.obraId || "", category: raw.category || "outros",
      description: raw.description || "", counterparty: raw.counterparty || "",
      sourceType: raw.sourceType, sourceId: String(raw.sourceId || ""),
      sourceSubId: String(raw.sourceSubId || ""), documentNumber: raw.documentNumber || "",
      settlesSourceType: raw.settlesSourceType || "", settlesSourceId: raw.settlesSourceId || "",
      transactionId: raw.transactionId || "", status: raw.status || "recognized",
      legacy: !!raw.legacy, unallocated: !!raw.unallocated, metadata: raw.metadata || {},
    };
    if (!event.id || eventIds.has(event.id)) {
      issue("DUPLICATE_EVENT_ID", event.sourceType, { id: event.sourceId, obraId: event.obraId }, `ID financeiro duplicado: ${event.id || "(vazio)"}`, { severity: "error" });
      return;
    }
    if (!event.date) issue("INVALID_DATE", event.sourceType, { id: event.sourceId, obraId: event.obraId }, "Documento sem data financeira válida.");
    if (event.transactionId && ["cash_in", "cash_out"].includes(event.effect)) {
      // Dois destinos legítimos podem ter o mesmo valor. Só os fatos que o
      // comando registrou explicitamente como parcelas do rateio recebem
      // chaves próprias; espelhos de nota/pedido continuam deduplicados.
      const generated = transactions.get(event.transactionId)?.gerados || [];
      const sourceSection = { recebimento_avulso:"payments", outra_despesa:"outrasDesp", despesa_empresa:"despesasEmpresa", medicao:"recebimentoMedicao" }[event.sourceType];
      const explicitSplit = generated.length > 1 && sourceSection && generated.some(item => item?.tipo === sourceSection
        && String(item.id) === String(event.sourceSubId || event.sourceId));
      const orderSplit=event.metadata?.orderPaymentSplit;
      const key = `${event.effect}|${event.transactionId}|${event.amountCents}${orderSplit?`|order-split:${event.sourceType}:${event.sourceId}:${event.sourceSubId}`:""}${explicitSplit ? `|rateio:${event.sourceType}:${event.sourceId}:${event.sourceSubId}` : ""}`;
      if (cashTransactions.has(key)) {
        issue("DUPLICATE_TRANSACTION_EFFECT", event.sourceType, { id: event.sourceId, obraId: event.obraId },
          `A transação ${event.transactionId} já produziu o mesmo efeito de caixa.`, {
            transactionId: event.transactionId, duplicateOf: cashTransactions.get(key),
          });
        return;
      }
      cashTransactions.set(key, event.id);
    }
    if (event.sourceSubId && ["cash_in", "cash_out"].includes(event.effect)) {
      const key = `${event.effect}|${event.sourceSubId}|${event.amountCents}`;
      if (cashLinks.has(key)) {
        issue("DUPLICATE_TRANSACTION_EFFECT", event.sourceType, { id: event.sourceId, obraId: event.obraId },
          `O pagamento/recebimento ${event.sourceSubId} já produziu efeito de caixa.`, {
            duplicateOf: cashLinks.get(key),
          });
        return;
      }
      cashLinks.set(key, event.id);
    }
    eventIds.add(event.id); events.push(event);
  };

  (data.medicoes || []).filter(active).forEach(measurement => {
    const id = sourceId(measurement, `${measurement.obraId}|${measurement.competencia}|${measurement.valorPrevisto}`);
    const amountCents = positiveCents(measurement.valorPrevisto, measurement.valor);
    const date = measurementDate(measurement);
    const competence = measurementCompetence(measurement);
    const advance = isContractAdvance(measurement);
    const base = {
      amountCents, date, competence, obraId: measurement.obraId || "", category: "faturamento",
      description: measurement.descricao || `Medição ${measurement.numeroParcela || measurement.numero || ""}`.trim(),
      counterparty: obras.get(measurement.obraId)?.cliente || "Cliente",
      sourceType: "medicao", sourceId: id, documentNumber: (advance && measurement.billingDetails?.documento) || measurement.numeroParcela || measurement.numero || "",
      metadata: { dueDate:isoDate(measurement.dataVencimento || measurement.vencimento) },
    };
    const billingDate = advance ? contractAdvanceBillingDate(measurement) : date;
    if (!advance) add({ ...base, id: `medicao:${id}:revenue`, effect: "revenue" });
    if (!advance || billingDate) {
      add({ ...base, date:billingDate, competence:advance ? billingDate.slice(0,7) : competence,
        id: `medicao:${id}:receivable`, effect: "receivable_increase" });
    }
    let advanceBeforeBillingCents = 0;
    recebimentosDaMedicao(measurement).forEach(receipt => {
      const receiptId = measurementReceiptId(id, receipt);
      const receiptDate = receipt.data || measurement.dataPagamento;
      if (advance && !isFinancialDate(receiptDate)) {
        issue("CONTRACT_ADVANCE_RECEIPT_WITHOUT_DATE","medicao",measurement,
          "Confira a data da baixa antecipada antes de apurar caixa e saldo contratual.", {severity:"error", receiptId});
        return;
      }
      const receiptBase = {
        ...base, amountCents: positiveCents(receipt.valor, receipt.amount),
        date:receiptDate, competence:advance ? receiptDate.slice(0,7) : competence, sourceSubId: receiptId,
        transactionId: receipt.transacaoId || "", legacy: !!receipt.legacy,
        metadata: { origem: receipt.origem || "", measurementStatus: measurement.recebido ? "recebido" : "aberto" },
      };
      add({ ...receiptBase, id: `medicao:${id}:receipt:${receiptId}:cash`, effect: "cash_in" });
      if (!advance || billingDate) {
        const settlementDate = advance && receiptBase.date < billingDate ? billingDate : receiptBase.date;
        add({ ...receiptBase, date:settlementDate, competence:advance ? settlementDate.slice(0,7) : competence,
          id: `medicao:${id}:receipt:${receiptId}:settle`, effect: "receivable_decrease", settlesSourceType: "medicao", settlesSourceId: id });
      }
      if (advance && (!billingDate || receiptBase.date < billingDate) && receiptBase.amountCents > 0) {
        advanceBeforeBillingCents += receiptBase.amountCents;
        add({ ...receiptBase, competence:receiptBase.date.slice(0,7),
          id: `medicao:${id}:receipt:${receiptId}:contract-liability`, effect:"contract_liability_increase" });
      }
      if (receipt.legacy) issue("LEGACY_MEASUREMENT_RECEIPT", "medicao", measurement, "Recebimento reconstruído do campo espelho legado.", { severity: "info" });
    });
    if (advance && billingDate && amountCents > advanceBeforeBillingCents) {
      add({ ...base, date:billingDate, competence:billingDate.slice(0,7), amountCents:amountCents-advanceBeforeBillingCents,
        id:`medicao:${id}:contract-liability`, effect:"contract_liability_increase" });
    }
  });

  const recebimentosAvulsos = data.payments || [];
  recebimentosAvulsos.filter(active).forEach(receipt => {
    const id = sourceId(receipt, `${receipt.obraId}|${receipt.date}|${receipt.amount}|${receipt.description}`);
    const classification = classifyReceiptForDre(receipt);
    const base = {
      amountCents: positiveCents(receipt.amount, receipt.valor), date: receipt.date || receipt.data,
      competence:receipt.competencia || competenceOf(receipt.date || receipt.data),
      obraId: receipt.obraId || "", category: classification.category,
      description: receipt.description || receipt.descricao || "Recebimento avulso",
      sourceType: "recebimento_avulso", sourceId: id, transactionId: receipt.transacaoId || "",
      unallocated: classification.unallocated, metadata: { origem: receipt.origem || "manual", conciliado: !!receipt.conciliado,
        efeitoDRE:receipt.efeitoDRE || "a_classificar", funding:classification.funding },
    };
    if (classification.recognizeRevenue) add({ ...base, id:`recebimento_avulso:${id}:revenue`, effect:"revenue", date:receiptRecognitionDate(receipt) });
    add({ ...base, id: `recebimento_avulso:${id}:cash`, effect: "cash_in" });
    if (receipt.medicaoId) add({ ...base, id: `recebimento_avulso:${id}:settle`, effect: "receivable_decrease", settlesSourceType: "medicao", settlesSourceId: receipt.medicaoId });
    if (classification.unallocated) issue("RECEIPT_UNALLOCATED", "recebimento_avulso", receipt, "Recebimento sem vínculo com medição ou contrato.", { severity: "info" });
  });

  (data.pedidos || []).filter(active).forEach(order => {
    const status = statusOf(order);
    if (status && !APPROVED_ORDER.has(status)) return;
    const id = sourceId(order, `${order.obraId}|${order.numero}|${order.data}`);
    const totalCents = sumOrder(order);
    if (!order.obraId) issue("ORDER_WITHOUT_PROJECT", "pedido", order, "Pedido aprovado sem obra.");
    const base = {
      amountCents: totalCents, date: order.data || order.emissao,
      competence: competenceOf(order.competencia || order.data), obraId: order.obraId || "",
      category: "compras", description: `Pedido ${order.numero || id}`,
      counterparty: fornecedores.get(order.fornecedorId)?.nome || order.fornecedorNome || "",
      sourceType: "pedido", sourceId: id, documentNumber: order.numero || "",
    };
    add({ ...base, id: `pedido:${id}:commitment`, effect: "commitment_increase" });
    const recognized = (invoicesByOrder.get(order.id) || []).filter(notaReconhecivel)
      .reduce((sum, invoice) => sum + invoiceAmount(invoice), 0);
    if (recognized > 0) add({ ...base, id: `pedido:${id}:recognized`, effect: "commitment_decrease", amountCents: Math.min(totalCents, recognized), metadata: { recognizedInvoiceCents: recognized } });
    (order.pagamentos || []).filter(active).forEach(payment => {
      if ((payment.id && invoicePaymentIds.has(payment.id))
        || (payment.transacaoId && invoicePaymentTransactions.has(payment.transacaoId))) return;
      const paymentId = sourceId(payment, `${id}|${payment.data}|${payment.valor}|${payment.transacaoId}`);
      if (!paidByClient(payment.origem || order.origemPagamento)) orderPaymentCashIds.add(String(paymentId));
      const links=orderPaymentLinks(data,order,payment);
      const remainder=Math.max(0,positiveCents(payment.valor,payment.amount)-links.filter(l=>l.modern).reduce((sum,l)=>sum+l.valorCents,0));
      if(remainder>0)add({
        ...base, id: `pedido:${id}:payment:${paymentId}:cash`,
        effect: paidByClient(payment.origem || order.origemPagamento) ? "third_party_payment" : "cash_out",
        amountCents: remainder, date: payment.data,
        sourceSubId: paymentId, transactionId: payment.transacaoId || "",
        unallocated: true,
        metadata: {
          obligationMissing:true, conciliado:!!payment.conciliado,
          origem:payment.origem || order.origemPagamento || "",
          orderPaymentSplit:links.some(l=>l.modern),
        },
      });
      if(remainder>0)issue("PAYMENT_UNALLOCATED", "pedido", order, "Pagamento de pedido sem documento de competência vinculado.", { severity: "info" });
    });
  });

  (data.notasFiscais || []).filter(notaReconhecivel).forEach(invoice => {
    const id = sourceId(invoice, `${invoice.obraId}|${invoice.numero}|${invoice.valorBruto}`);
    const amountCents = invoiceAmount(invoice);
    const date = invoiceDate(invoice);
    const competence = competenceOf(invoice.competencia) || competenceOf(date);
    const allocations = allocationRows(invoice);
    const allocatedCents = allocations.reduce((sum, row) => sum + row.amountCents, 0);
    const linkedThirdMeasurementId = thirdMeasurementByInvoice.get(invoice.id) || "";
    const linkedCandidate = linkedThirdMeasurementId
      ? (data.medicoesTerc || []).find(item => item.id === linkedThirdMeasurementId)
      : null;
    const linkedThirdMeasurement = linkedCandidate&&active(linkedCandidate)
      &&String(linkedCandidate.obraId||'')===String(invoice.obraId||'')
      &&allocations.every(row=>String(row.obraId||'')===String(linkedCandidate.obraId||''))
      ?linkedCandidate:null;
    const order = orders.get(invoice.pedidoId);
    const activePayments = (invoice.pagamentos || []).filter(active);
    const issuePeriod = {
      date: isoDate(invoice.emissao) || isoDate(invoice.dataEmissao), competence,
      relatedDates: [
        ...(invoice.pedidoId ? [isoDate(order?.data || order?.emissao)] : []),
        ...(linkedThirdMeasurementId ? [linkedCandidate ? thirdMeasurementDate(linkedCandidate) : ""] : []),
        ...activePayments.map(payment => isoDate(payment.data)),
      ],
      relatedCompetences: [
        ...(order?.competencia ? [competenceOf(order.competencia)] : []),
        ...(linkedCandidate?.competencia ? [competenceOf(linkedCandidate.competencia)] : []),
      ],
    };
    if(linkedThirdMeasurementId&&!linkedThirdMeasurement){
      issue('INVALID_THIRD_PARTY_INVOICE_LINK','nota_fiscal',invoice,
        'A nota reconhecida aponta para medição ausente, inativa ou de outra obra. O custo da nota foi preservado; regularize os documentos de origem.',{...issuePeriod,severity:'error',measurementId:linkedThirdMeasurementId});
    }
    if (!invoice.obraId && !invoice.rateios?.length) {
      issue("NF_WITHOUT_PROJECT", "nota_fiscal", invoice, "Nota fiscal reconhecida sem obra.", { severity: "warning" });
      issue("NF_WITHOUT_VALID_ALLOCATION", "nota_fiscal", invoice, "Nota fiscal sem rateio e sem obra para apropriação.", { ...issuePeriod, severity: "error" });
    }
    if (allocatedCents !== amountCents) {
      issue("NF_ALLOCATION_MISMATCH", "nota_fiscal", invoice, "Soma dos rateios difere do valor reconhecido.", {
        ...issuePeriod, severity: "error", differenceCents: allocatedCents - amountCents,
      });
    }
    if (linkedThirdMeasurement && Math.abs(thirdMeasurementAmount(linkedThirdMeasurement)-amountCents)>1) {
      issue("THIRD_PARTY_INVOICE_MISMATCH", "nota_fiscal", invoice,
        "O valor da nota fiscal difere da medição do terceiro.", {
          ...issuePeriod, severity:"error",
          differenceCents:amountCents-thirdMeasurementAmount(linkedThirdMeasurement),
        });
    }
    const retentionDetails = invoiceRetentionDetails(invoice);
    const retainedCents = Object.values(retentionDetails).reduce((sum, value) => sum + value, 0);
    const netCents = toCents(valorPagamentoNota(invoice));
    const canSplitRetention = !linkedThirdMeasurement && retainedCents > 0
      && Number.isSafeInteger(amountCents) && allocatedCents === amountCents && netCents >= 0 && netCents === amountCents - retainedCents;
    if (retainedCents > 0 && !canSplitRetention) {
      issue("NF_RETENTION_UNRECONCILED", "nota_fiscal", invoice,
        "As retenções precisam ser conferidas com o valor líquido, os rateios e a obrigação da origem.", {
          ...issuePeriod, retainedCents, netCents,
        });
    }
    const allocatedRetentions = canSplitRetention
      ? proportionalCentShares(retainedCents, allocations.map(row => row.amountCents), allocatedCents) : [];
    const outstandingByWork = new Map();
    if (!linkedThirdMeasurement) allocations.forEach((allocation, index) => {
      const base = {
        amountCents: allocation.amountCents, date, competence, obraId: allocation.obraId,
        category: invoice.categoria || "material",
        description: `${invoice.tipo?.toUpperCase() || "NF"} ${invoice.numero || id}`,
        counterparty: invoice.fornecedorNome || fornecedores.get(invoice.fornecedorId)?.nome || "",
        sourceType: "nota_fiscal", sourceId: id, sourceSubId: allocation.id,
        documentNumber: invoice.numero || "", legacy: !statusOf(invoice) || statusOf(invoice) === "recebida",
      };
      add({ ...base, id: `nota_fiscal:${id}:allocation:${allocation.id}:cost`, effect: "cost" });
      const retention = allocatedRetentions[index] || 0;
      const supplierCents = allocation.amountCents - retention;
      if (supplierCents > 0) {
        add({ ...base, id: `nota_fiscal:${id}:allocation:${allocation.id}:payable`, effect: "payable_increase", amountCents: supplierCents });
        outstandingByWork.set(allocation.obraId, (outstandingByWork.get(allocation.obraId) || 0) + supplierCents);
      }
      if (retention > 0) {
        add({ ...base, id: `retencao_nota:${id}:allocation:${allocation.id}:payable`, effect: "payable_increase",
          sourceType: "retencao_nota", amountCents: retention, category: "retencao_nota", counterparty: "",
          description: `Retenções da NF ${invoice.numero || id}`, metadata: { retentionTypes: Object.keys(retentionDetails) },
        });
      }
    });
    const obligationDate = linkedThirdMeasurement ? thirdMeasurementDate(linkedThirdMeasurement) : date;
    const settlementDate = payment => {
      const paidOn = isoDate(payment.data);
      return paidOn && paidOn < obligationDate ? obligationDate : paidOn;
    };
    const paymentWork = payment => payment.obraId || invoice.obraId || allocations[0]?.obraId || "";
    const partsByPayment = new Map();
    // Recalcule a posição de uma nota rateada na ordem efetiva de baixa,
    // sem alterar a ordem dos fatos de caixa ou seus identificadores.
    if (outstandingByWork.size > 1 ||
        (outstandingByWork.size === 1 && activePayments.some(payment => !outstandingByWork.has(paymentWork(payment))))) {
      const chronologicalPayments = [...activePayments].sort((a, b) =>
        String(settlementDate(a) || "").localeCompare(String(settlementDate(b) || ""))
        || Number(Boolean(b.obraId)) - Number(Boolean(a.obraId)));
      for (const payment of chronologicalPayments) {
        const amountCents = positiveCents(payment.valor, payment.amount);
        partsByPayment.set(payment, invoiceSettlementParts(payment, amountCents, paymentWork(payment), outstandingByWork));
      }
    }
    activePayments.forEach(payment => {
      const paymentId = sourceId(payment, `${id}|${payment.data}|${payment.valor}|${payment.transacaoId}`);
      const base = {
        amountCents: positiveCents(payment.valor, payment.amount), date: payment.data,
        competence, obraId: paymentWork(payment),
        category: invoice.categoria || "material", description: `Pagamento NF ${invoice.numero || id}`,
        counterparty: invoice.fornecedorNome || "", sourceType: "pagamento_nota",
        sourceId: id, sourceSubId: paymentId, documentNumber: invoice.numero || "",
        transactionId: payment.transacaoId || "",
        settlesSourceType: linkedThirdMeasurement ? "medicao_terceiro" : "nota_fiscal",
        settlesSourceId: linkedThirdMeasurement
          ? sourceId(linkedThirdMeasurement, linkedThirdMeasurementId)
          : id,
        metadata:{ conciliado:!!payment.conciliado, origem:payment.origem || "", orderPaymentSplit:!!payment.pedidoPagamentoId, pagamentoPedidoId:payment.pedidoPagamentoId||"" },
      };
      add({ ...base, id: `nota_fiscal:${id}:payment:${paymentId}:cash`, effect: paidByClient(payment.origem) ? "third_party_payment" : "cash_out" });
      const settleId = `nota_fiscal:${id}:payment:${paymentId}:settle`;
      const parts = partsByPayment.get(payment) || [{ obraId: base.obraId, amountCents: base.amountCents }];
      parts.forEach((part, index) => add({
        ...base, ...part, date: settlementDate(payment),
        id: part.obraId === base.obraId ? settleId : `${settleId}:allocation:${index}`,
        effect: "payable_decrease",
      }));
    });
  });

  (data.medicoesTerc || []).filter(active).forEach(measurement => {
    const status = statusOf(measurement);
    if (status === "rascunho" || status === "rejeitada") return;
    const id = sourceId(measurement, `${measurement.obraId}|${measurement.tercId}|${measurement.data}|${measurement.total}`);
    const date = thirdMeasurementDate(measurement);
    const amountCents = thirdMeasurementAmount(measurement);
    const base = {
      amountCents, date, competence: competenceOf(measurement.competencia) || competenceOf(date),
      obraId: measurement.obraId || "", category: "terceirizado",
      description: measurement.descricao || `Medição de terceiro ${measurement.numero || id}`,
      sourceType: "medicao_terceiro", sourceId: id, documentNumber: measurement.numero || "",
    };
    add({ ...base, id: `medicao_terceiro:${id}:cost`, effect: "cost" });
    const guaranteeCents=technicalRetentionCents(measurement),retention=measurement.technicalRetention;
    add({ ...base, amountCents:amountCents-guaranteeCents,id: `medicao_terceiro:${id}:payable`, effect: "payable_increase" });
    if(guaranteeCents)add({...base,amountCents:guaranteeCents,sourceType:'garantia_terceiro',id:`garantia_terceiro:${id}:payable`,description:`Garantia técnica · ${base.description}`,counterparty:retention.beneficiaryName||'',effect:'payable_increase',metadata:{guarantee:true,releaseDate:retention.release?.date||'',dueDate:retention.release?.dueDate||'',condition:retention.condition}});
    const nested = Array.isArray(measurement.pagamentos) ? measurement.pagamentos : [];
    const external = thirdPaymentsByMeasurement.get(measurement.id) || [];
    [...nested, ...external].filter(active).forEach(payment => {
      if ((payment.id && invoicePaymentIds.has(payment.id))
        || (payment.transacaoId && invoicePaymentTransactions.has(payment.transacaoId))) return;
      const paymentId = sourceId(payment, `${id}|${payment.data}|${payment.amount || payment.valor}|${payment.transacaoId}`);
      const paymentBase = {
        ...base, amountCents: positiveCents(payment.amount, payment.valor, payment.liquido),
        date: payment.data || payment.date, sourceType: "pagamento_terceiro", sourceSubId: paymentId,
        transactionId: payment.transacaoId || "", settlesSourceType: "medicao_terceiro", settlesSourceId: id,
        metadata:{ conciliado:!!payment.conciliado, origem:payment.origem || "", pagador:String(payment.pagador || "") },
      };
      const financialPayment=payment.guaranteePayment?{...paymentBase,sourceType:'pagamento_garantia_terceiro',settlesSourceType:'garantia_terceiro'}:paymentBase;
      add({ ...financialPayment,amountCents:toCents(thirdPartyCashAmount(payment)), id: `medicao_terceiro:${id}:payment:${paymentId}:cash`, effect: "cash_out" });
      add({ ...financialPayment, id: `medicao_terceiro:${id}:payment:${paymentId}:settle`, effect: "payable_decrease" });
    });
  });

  const linkedThirdPaymentIds = new Set([...thirdPaymentsByMeasurement.values()].flat().map(item => item.id));
  (data.pagsTerceiros || []).filter(item => active(item) && !linkedThirdPaymentIds.has(item.id)).forEach(payment => {
    const id = sourceId(payment, `${payment.obraId}|${payment.tercId}|${payment.date}|${payment.amount}`);
    const base = {
      amountCents: positiveCents(payment.amount, payment.valor, payment.liquido),
      date: payment.date || payment.data, obraId: payment.obraId || "", category: "terceirizado",
      description: payment.descricao || "Pagamento de terceiro sem medição",
      sourceType: "pagamento_terceiro_legado", sourceId: id, transactionId: payment.transacaoId || "",
      legacy: true, unallocated: true,
      metadata: {
        legacyPaymentBasedCost:true, conciliado:!!payment.conciliado,
        origem:payment.origem || payment.pagador || "", pagador:String(payment.pagador || ""),
      },
    };
    if (payment.reconhecerCusto === false) {
      add({ ...base, id: `pagamento_terceiro_legado:${id}:cash`, effect: "cash_out" });
      issue("THIRD_PARTY_PAYMENT_UNALLOCATED", "pagamento_terceiro", payment,
        "Pagamento de terceiro sem medição vinculada; saída mantida fora do DRE até a alocação.", { severity:"info" });
      return;
    }
    add({ ...base, id: `pagamento_terceiro_legado:${id}:cost`, effect: "cost" });
    add({ ...base, id: `pagamento_terceiro_legado:${id}:cash`, effect: "cash_out" });
    issue("THIRD_PARTY_PAYMENT_WITHOUT_MEASUREMENT", "pagamento_terceiro_legado", payment, "Custo reconhecido pelo pagamento por falta de medição.", { severity: "warning" });
  });

  (data.outrasDesp || []).filter(active).forEach(expense => {
    const id = sourceId(expense, `${expense.obraId}|${expense.competencia}|${expense.descricao}|${expense.valor}`);
    const date = isoDate(expense.data) || (competenceOf(expense.competencia) ? `${expense.competencia}-01` : "");
    const base = {
      amountCents: positiveCents(expense.valor), date,
      competence: competenceOf(expense.competencia) || competenceOf(date),
      obraId: expense.obraId || "", category: expense.categoria || "outros",
      description: expense.descricao || "Despesa da obra", sourceType: "outra_despesa", sourceId: id,
      metadata: { contaAdmin: expense.contaAdmin !== false },
    };
    add({ ...base, id: `outra_despesa:${id}:cost`, effect: "cost" });
    const paid = expense.pago === true || expense.dataPagamento || expense.pagamentoId || expense.transacaoId || expense.caixaObraId;
    if (paid) add({ ...base, id: `outra_despesa:${id}:cash`, effect: "cash_out", date: expense.dataPagamento || expense.data || transactions.get(expense.transacaoId)?.data, transactionId: expense.transacaoId || "" });
  });

  // E1.1: material transferido entre obras. Ao confirmar a chegada, o custo
  // (quantidade × custo médio gravado no envio) sai da obra de origem e entra
  // na de destino, no mês da chegada. Em trânsito, nada muda: o custo continua
  // na origem. Sem efeito de caixa: ninguém pagou nada na transferência.
  const transferSaidas = new Map((data.movEstoque || [])
    .filter(item => item?.tipo === "transferencia_saida" && active(item)).map(item => [item.id, item]));
  (data.movEstoque || []).filter(item => item?.tipo === "transferencia_entrada" && active(item)).forEach(arrival => {
    const departure = transferSaidas.get(arrival.transferenciaSaidaId);
    if (!departure) return;
    const amountCents = toCents(Number(arrival.qtd || 0) * Number(arrival.valorUnit || 0));
    if (!(amountCents > 0)) return;
    const id = sourceId(departure, `${departure.obraId}|${arrival.obraId}|${departure.materialId}|${departure.data}`);
    const base = {
      amountCents, date: arrival.data, competence: competenceOf(arrival.data),
      category: "material", sourceType: "transferencia_estoque", sourceId: id,
      description: `Transferência de material ${departure.descricao ? `· ${departure.descricao}` : ""}`.trim(),
      metadata: { materialId: departure.materialId, qtd: Number(arrival.qtd || 0), valorUnit: Number(arrival.valorUnit || 0),
        obraOrigemId: departure.obraId, obraDestinoId: arrival.obraId },
    };
    add({ ...base, id: `transferencia_estoque:${id}:origem`, obraId: departure.obraId, sourceSubId: departure.id, effect: "cost_reversal" });
    add({ ...base, id: `transferencia_estoque:${id}:destino`, obraId: arrival.obraId, sourceSubId: arrival.id, effect: "cost" });
  });

  (data.despesasEmpresa || []).filter(active).forEach(expense => {
    const id = sourceId(expense, `${expense.competencia}|${expense.descricao}|${expense.valor}`);
    const rawCents = toCents(expense.valor);
    const date = isoDate(expense.data) || (competenceOf(expense.competencia) ? `${expense.competencia}-01` : "");
    const base = {
      amountCents: Math.abs(rawCents), date, competence: competenceOf(expense.competencia) || competenceOf(date),
      obraId: "", category: companyExpenseCategory(expense.categoria).id,
      description: expense.descricao || "Despesa corporativa", sourceType: "despesa_empresa", sourceId: id,
      metadata: {
        corporate: true,
        negativeNature: rawCents < 0 ? (expense.naturezaNegativa || "ajuste_legado") : "",
        expenseDetails:{
          fornecedor:expense.fornecedor||"",documento:expense.documento||"",
          centroCusto:expense.centroCusto||"escritorio",vencimento:expense.vencimento||"",
          formaPagamento:expense.formaPagamento||"",cartao:expense.cartao||"",
          parcelas:Number(expense.parcelas||1),pago:expense.pago===true,
          dataPagamento:expense.dataPagamento||"",recorrente:expense.recorrente===true,
          observacao:expense.observacao||"",
        },
      },
    };
    add({ ...base, id: `despesa_empresa:${id}:${rawCents < 0 ? "reversal" : "cost"}`, effect: rawCents < 0 ? "cost_reversal" : "cost" });
    const paid = expense.pago === true || expense.dataPagamento || expense.pagamentoId || expense.transacaoId;
    if (paid) add({ ...base, id: `despesa_empresa:${id}:cash`, effect: rawCents < 0 ? "cash_in" : "cash_out", date: expense.dataPagamento || expense.data || transactions.get(expense.transacaoId)?.data, transactionId: expense.transacaoId || "" });
  });

  const payrollSettlementTransactions = new Set();
  (data.titulosFolha || []).filter(active).forEach(title => {
    const id=sourceId(title,`${title.employeeId}|${title.competencia}|${title.liquido}`);
    const totalCents=positiveCents(title.liquido);
    const rawAllocations=(title.rateiosPorObra||[]).filter(item=>positiveCents(item.valor)>0);
    const allocationSum=rawAllocations.reduce((sum,item)=>sum+positiveCents(item.valor),0);
    const allocations=rawAllocations.length
      ? rawAllocations.map(item=>({obraId:item.obraId||"",amountCents:positiveCents(item.valor)}))
      : [{obraId:"",amountCents:totalCents}];
    if(rawAllocations.length&&Math.abs(allocationSum-totalCents)>1)issue(
      "PAYROLL_ALLOCATION_MISMATCH","titulo_folha",title,
      "O rateio do título de folha não fecha com o valor líquido.",{
        severity:"error",differenceCents:allocationSum-totalCents,
      });
    if(!rawAllocations.length)issue(
      "PAYROLL_TITLE_WITHOUT_ALLOCATION","titulo_folha",title,
      "Título de folha sem rateio por obra; obrigação mantida no corporativo.",{severity:"info"},
    );
    allocations.forEach((allocation,index)=>{
      const base={
        amountCents:allocation.amountCents,date:title.origem==="holerite_clt"?title.periodoFim:title.vencimento||title.periodoFim||`${title.competencia}-01`,
        competence:title.competencia,obraId:allocation.obraId,category:"mao_obra",
        description:`Folha ${title.funcionarioNome||title.employeeId||id}`,
        sourceType:"titulo_folha",sourceId:id,sourceSubId:`rateio-${index}`,
        metadata:{dueDate:isoDate(title.vencimento),payrollCostRecognizedByAttendance:true},
      };
      add({...base,id:`titulo_folha:${id}:allocation:${index}:payable`,effect:"payable_increase"});
    });
    (title.liquidacoes||[]).filter(active).forEach(settlement=>{
      if(settlement.transacaoId)payrollSettlementTransactions.add(settlement.transacaoId);
      const settlementId=sourceId(settlement,`${id}|${settlement.data}|${settlement.valor}|${settlement.transacaoId}`);
      const settlementCents=positiveCents(settlement.valor);
      let remaining=settlementCents;
      allocations.forEach((allocation,index)=>{
        const proportional=index===allocations.length-1
          ? remaining
          : Math.min(remaining,Math.round(settlementCents*allocation.amountCents/Math.max(totalCents,1)));
        remaining-=proportional;
        if(proportional<=0)return;
        const base={
          amountCents:proportional,date:settlement.data,competence:title.competencia,
          obraId:allocation.obraId,category:"mao_obra",
          description:`Liquidação da folha ${title.funcionarioNome||title.employeeId||id}`,
          sourceType:"pagamento_folha",sourceId:id,sourceSubId:`${settlementId}-rateio-${index}`,
          transactionId:index===0?(settlement.transacaoId||""):"",
          settlesSourceType:"titulo_folha",settlesSourceId:id,
        };
        add({...base,id:`titulo_folha:${id}:settlement:${settlementId}:allocation:${index}:cash`,effect:"cash_out"});
        add({...base,id:`titulo_folha:${id}:settlement:${settlementId}:allocation:${index}:settle`,effect:"payable_decrease"});
      });
    });
  });
  (data.pagamentosFolha||[]).filter(item=>active(item)&&!payrollSettlementTransactions.has(item.transacaoId)).forEach(payment=>{
    const id=sourceId(payment,`${payment.employeeId}|${payment.data}|${payment.valor}|${payment.transacaoId}`);
    add({
      id:`pagamento_folha:${id}:cash`,effect:"cash_out",amountCents:positiveCents(payment.valor),
      date:payment.data,obraId:payment.obraId||"",category:"mao_obra",
      description:payment.adiantamentoId?"Adiantamento de folha pago":"Pagamento de folha sem título vinculado",sourceType:"pagamento_folha",
      sourceId:id,transactionId:payment.transacaoId||"",unallocated:!payment.adiantamentoId,
      metadata:{payrollCostRecognizedByAttendance:true,...(payment.adiantamentoId?{adiantamentoId:payment.adiantamentoId}:{})},
    });
    if(!payment.adiantamentoId)issue("PAYROLL_PAYMENT_WITHOUT_TITLE","pagamento_folha",payment,
      "Pagamento de folha sem título vinculado; saída mantida como não alocada.",{severity:"warning"});
  });

  (data.caixaObra || []).filter(active).forEach(entry => {
    const kind = String(entry.tipo || entry.natureza || "").toLowerCase();
    const isDespesa = ["despesa","saida","pagamento"].includes(kind);
    const internalTransfer = workCashInternalTransfer(entry);
    const effect = isDespesa || (internalTransfer && kind === "devolucao") ? "cash_out" : "cash_in";
    const id = sourceId(entry, `${entry.obraId}|${entry.data}|${entry.valor}|${entry.descricao}`);
    const linked = !!(entry.notaFiscalId||entry.pedidoId||entry.medicaoId||entry.pagamentoId);
    const base = {
      date:entry.data || entry.date, competence: competenceOf(entry.data || entry.date),
      obraId:entry.obraId || "", category:entry.categoria || "caixa_obra",
      description:entry.descricao || "Movimento do caixa da obra", sourceType:"caixa_obra",
      sourceId:id, transactionId:entry.transacaoId || "", unallocated:!linked && !internalTransfer,
      metadata:{efeitoDRE:entry.efeitoDRE||"sem_efeito", ...(internalTransfer ? {internalTransfer:true} : {})},
    };
    // Espelho de pagamento de pedido: depois de alocado, o valor cheio não casa mais
    // com o saldo do pedido nem com as alocações, então a chave por valor não pega.
    if (effect === "cash_out" && orderPaymentCashIds.has(String(entry.pagamentoId || ""))) {
      issue("DUPLICATE_TRANSACTION_EFFECT", "caixa_obra", { id, obraId: base.obraId },
        `O pagamento/recebimento ${entry.pagamentoId} já produziu efeito de caixa.`);
    } else add({
      ...base, id:`caixa_obra:${id}:${effect}`, effect, amountCents:positiveCents(entry.valor,entry.amount),
      sourceSubId:entry.pagamentoId || entry.recebimentoId || "",
    });
    // Achado de 25/08/2026 (ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md):
    // "despesa" lançada direto no caixa da obra (material, mão de obra ou
    // terceirizado pago com dinheiro da obra, sem nota/pedido/medição) só
    // emitia o efeito de caixa acima - nunca virava custo no DRE, mesmo
    // efeitoDRE já dizendo "custo_obra" há muito tempo (só ficava preso em
    // metadata, nunca lido por selectDRE). Quando JÁ está vinculada a um
    // pagamento existente (linked=true - ex.: pagamento de nota/pedido que
    // também espelha uma saída no caixa da obra), o custo já foi
    // reconhecido pelo bloco de nota/pedido/medição - emitir de novo aqui
    // duplicaria; dedup por sourceSubId em add() só cobre cash_in/cash_out,
    // não cost, por isso o `!linked` abaixo é quem evita a duplicidade.
    // "Aporte" nunca vira receita da empresa (confirmado com o usuário -
    // é aporte de capital na obra, não faturamento da construtora).
    if (isDespesa && !linked && !internalTransfer) {
      add({ ...base, id:`caixa_obra:${id}:cost`, effect:"cost", amountCents:positiveCents(entry.valor,entry.amount) });
      issue("WORK_CASH_EXPENSE_WITHOUT_DOCUMENT","caixa_obra",entry,
        "Despesa do caixa da obra sem nota/pedido/medição vinculada; custo reconhecido pelo lançamento manual.",{severity:"info"});
    }
  });

  (data.rescisoes || []).filter(active).forEach(rescission => {
    const obra = rescission.obraId ? obras.get(rescission.obraId)
      : [...obras.values()].find(item => item.name === rescission.obraName);
    if (!rescission.obraId && obra) issue("RESCISSION_LINKED_BY_NAME", "rescisao", rescission, "Rescisão vinculada à obra pelo nome legado.", { obraId: obra.id, severity: "info" });
    const id = sourceId(rescission, `${rescission.obraName}|${rescission.demissao}|${rescission.totalLiquido}`);
    add({
      id: `rescisao:${id}:cost`, effect: "cost", amountCents: positiveCents(rescission.totalLiquido, rescission.valor),
      date: rescission.demissao || rescission.data, competence: competenceOf(rescission.competencia || rescission.demissao),
      obraId: rescission.obraId || obra?.id || "", category: "rescisao", description: "Rescisão",
      sourceType: "rescisao", sourceId: id, legacy: !rescission.obraId,
    });
  });

  (options.supplementalEvents || []).forEach(event => add(event));

  const transactionIdsWithCash = new Set(events.filter(event => event.transactionId && ["cash_in", "cash_out"].includes(event.effect)).map(event => event.transactionId));
  (data.transacoes || []).filter(active).forEach(transaction => {
    if (transaction.status === "ignorado" || transactionIdsWithCash.has(transaction.id)) return;
    issue("UNCLASSIFIED_BANK_TRANSACTION", "transacao_bancaria", transaction,
      transaction.status === "conciliado"
        ? "Transação marcada como conciliada sem efeito financeiro vinculado."
        : "Transação bancária ainda não classificada.",
      { severity:transaction.status === "conciliado"?"warning":"info",transactionId:transaction.id });
  });

  const reportOverSettlement = (increaseEffect, decreaseEffect, code, description) => {
    const positions = new Map();
    events.filter(event => [increaseEffect, decreaseEffect].includes(event.effect)).forEach(event => {
      const kind = event.effect === increaseEffect ? event.sourceType : event.settlesSourceType || event.sourceType;
      const id = event.effect === increaseEffect ? event.sourceId : event.settlesSourceId || event.sourceId;
      const key = `${kind}|${id}|${event.obraId}`;
      const position = positions.get(key) || { kind, id, obraId:event.obraId, increaseCents:0, decreaseCents:0 };
      if (event.effect === increaseEffect) position.increaseCents += event.amountCents;
      else position.decreaseCents += event.amountCents;
      positions.set(key, position);
    });
    positions.forEach(position => {
      const differenceCents = position.decreaseCents - position.increaseCents;
      if (differenceCents <= positionToleranceCents(position.kind)) return;
      issue(code, position.kind, { id:position.id, obraId:position.obraId }, description, {
        severity:"error", differenceCents,
      });
    });
  };
  reportOverSettlement(
    "receivable_increase", "receivable_decrease", "RECEIVABLE_OVERPAID",
    "Recebimentos vinculados excedem o valor do documento.",
  );
  reportOverSettlement(
    "payable_increase", "payable_decrease", "PAYABLE_OVERPAID",
    "Pagamentos vinculados excedem o valor da obrigação.",
  );

  events.sort((a, b) => a.id.localeCompare(b.id));
  return {
    events, issues,
    indexes: { obras, fornecedores, transactions, invoicesByOrder, thirdPaymentsByMeasurement, thirdMeasurementByInvoice },
  };
};

const sumEffects = (events, positive, negative) =>
  events.reduce((sum, event) => sum + (positive.includes(event.effect) ? event.amountCents : negative.includes(event.effect) ? -event.amountCents : 0), 0);

const groupEffects = (events, positive, negative, field) => {
  const grouped = {};
  events.forEach(event => {
    const key = event[field] || "outros";
    const signal = positive.includes(event.effect) ? 1 : negative.includes(event.effect) ? -1 : 0;
    if (signal) grouped[key] = (grouped[key] || 0) + (signal * event.amountCents);
  });
  return grouped;
};

const monetaryGroups = centsByKey => Object.fromEntries(
  Object.entries(centsByKey).map(([key, cents]) => [key, fromCents(cents)]),
);

export const selectDRE = (ledger, filters = {}) => {
  const rangeMode = !filters.competence
    && (String(filters.startDate || "").length === 10 || String(filters.endDate || "").length === 10)
    ? "date" : "competence";
  const events = ledger.events.filter(event => eventMatches(event, filters, rangeMode)
    && ["revenue", "revenue_reversal", "cost", "cost_reversal"].includes(event.effect));
  const revenueCents = sumEffects(events, ["revenue"], ["revenue_reversal"]);
  const costCents = sumEffects(events, ["cost"], ["cost_reversal"]);
  const resultCents = revenueCents - costCents;
  const revenueByCategoryCents = groupEffects(events, ["revenue"], ["revenue_reversal"], "category");
  const costByCategoryCents = groupEffects(events, ["cost"], ["cost_reversal"], "category");
  const revenueBySourceCents = groupEffects(events, ["revenue"], ["revenue_reversal"], "sourceType");
  const costBySourceCents = groupEffects(events, ["cost"], ["cost_reversal"], "sourceType");
  return {
    revenueCents, costCents, resultCents,
    revenue: fromCents(revenueCents), costs: fromCents(costCents), result: fromCents(resultCents),
    revenueByCategoryCents, costByCategoryCents, revenueBySourceCents, costBySourceCents,
    revenueByCategory: monetaryGroups(revenueByCategoryCents),
    costByCategory: monetaryGroups(costByCategoryCents),
    revenueBySource: monetaryGroups(revenueBySourceCents),
    costBySource: monetaryGroups(costBySourceCents),
    margin: revenueCents ? resultCents / revenueCents * 100 : 0, events,
  };
};

// Centraliza a leitura das despesas administrativas no razão. Telas de
// controladoria não devem somar `despesasEmpresa` diretamente.
export const selectCorporateOperatingCosts = (ledger, filters = {}) => {
  const events=(ledger?.events||[]).filter(event=>
    !event.obraId&&["despesa_empresa","canonical_title"].includes(event.sourceType)
    && eventMatches(event,filters,"competence")
    && ["cost","cost_reversal"].includes(event.effect));
  const costCents=sumEffects(events,["cost"],["cost_reversal"]);
  return {costCents,costs:fromCents(costCents),events};
};

export const selectCashFlow = (ledger, filters = {}) => {
  // An explicit cash date range takes precedence over the originating
  // document's competence. Shared DRE filters must not hide later settlements.
  const cashFilters = filters.startDate || filters.endDate || filters.asOfDate
    ? { ...filters, competence:"" } : filters;
  const events = ledger.events.filter(event => eventMatches(event, cashFilters, "date") && ["cash_in", "cash_out"].includes(event.effect)
    && (!event.metadata?.internalTransfer || (cashFilters.obraId && cashFilters.obraId !== "all")));
  const cashInCents = sumEffects(events, ["cash_in"], []);
  const cashOutCents = sumEffects(events, ["cash_out"], []);
  // Pago pelo cliente direto ao fornecedor: baixa a obrigação, não mexe no saldo.
  const thirdPartyEvents = ledger.events.filter(event => eventMatches(event, cashFilters, "date") && event.effect === "third_party_payment");
  const thirdPartyPaidCents = sumEffects(thirdPartyEvents, ["third_party_payment"], []);
  return {
    cashInCents, cashOutCents, balanceCents: cashInCents - cashOutCents,
    cashIn: fromCents(cashInCents), cashOut: fromCents(cashOutCents), balance: fromCents(cashInCents - cashOutCents), events,
    thirdPartyPaidCents, thirdPartyPaid: fromCents(thirdPartyPaidCents), thirdPartyEvents,
  };
};

const selectPosition = (ledger, filters, increase, decrease) => {
  const relevant = ledger.events.filter(event => eventMatches(event, filters, "date") && [increase, decrease].includes(event.effect));
  const groups = new Map();
  relevant.forEach(event => {
    const key = `${event.settlesSourceType || event.sourceType}|${event.settlesSourceId || event.sourceId}|${event.obraId}`;
    const current = groups.get(key) || { key, sourceType: event.settlesSourceType || event.sourceType, sourceId: event.settlesSourceId || event.sourceId, obraId: event.obraId, increaseCents: 0, decreaseCents: 0, events: [] };
    if (event.effect === increase) current.increaseCents += event.amountCents;
    else current.decreaseCents += event.amountCents;
    current.events.push(event); groups.set(key, current);
  });
  const items = [...groups.values()].map(item => {
    const balanceCents=Math.max(0,item.increaseCents-item.decreaseCents);
    const overpaidCents=Math.max(0,item.decreaseCents-item.increaseCents);
    const guarantee=item.events.find(event=>event.metadata?.guarantee)?.metadata;
    const guaranteeHeld=Boolean(guarantee&&(!guarantee.releaseDate||filters.asOfDate&&guarantee.releaseDate>filters.asOfDate));
    const dueDate=guaranteeHeld?'':item.events.find(event=>event.metadata?.dueDate)?.metadata?.dueDate||"";
    const status=balanceCents<=positionToleranceCents(item.sourceType)?"liquidado":item.decreaseCents>0?"parcial":
      dueDate&&filters.asOfDate&&dueDate<filters.asOfDate?"vencido":"aberto";
    return {...item,balanceCents,overpaidCents,dueDate,status,guaranteeHeld};
  });
  return { items, balanceCents: items.reduce((sum, item) => sum + item.balanceCents, 0), overpaidCents: items.reduce((sum, item) => sum + item.overpaidCents, 0) };
};

export const selectAccountsReceivable = (ledger, filters = {}) => selectPosition(ledger, filters, "receivable_increase", "receivable_decrease");
export const selectAccountsPayable = (ledger, filters = {}) => selectPosition(ledger, filters, "payable_increase", "payable_decrease");
export const selectCommitments = (ledger, filters = {}) => selectPosition(ledger, filters, "commitment_increase", "commitment_decrease");

export const selectFinancialMovements = (ledger, filters = {}) =>
  ledger.events.filter(event => eventMatches(event, filters, ["revenue", "cost", "revenue_reversal", "cost_reversal"].includes(event.effect) ? "competence" : "date"))
    .map(event => ({
      id: event.id, origem: event.sourceType, documento: event.documentNumber,
      obraId: event.obraId, categoria: event.category, competencia: event.competence,
      data: event.date, valorCents: event.amountCents, valor: fromCents(event.amountCents),
      natureza: event.effect, status: event.status, sourceId: event.sourceId,
      sourceSubId: event.sourceSubId, transactionId: event.transactionId,
      descricao: event.description, unallocated: event.unallocated,
      metadata:event.metadata,
    }));

export const validateFinancialReconciliation = (ledger, filters = {}, consolidation = null) => {
  const dre = selectDRE(ledger, filters);
  const cash = selectCashFlow(ledger, filters);
  const closingThrough = filters.closingThrough || "";
  const positionFilters = {
    ...filters, startDate: "", endDate: "", competence: "",
    asOfDate: closingThrough || filters.asOfDate,
  };
  const receivable = selectAccountsReceivable(ledger, positionFilters);
  const payable = selectAccountsPayable(ledger, positionFilters);
  const commitments = selectCommitments(ledger, positionFilters);
  const checks = [];
  const check = (code, expectedCents, actualCents) => checks.push({
    code, ok: Math.abs(expectedCents - actualCents) <= 1,
    expectedCents, actualCents, differenceCents: actualCents - expectedCents,
  });
  check("DRE_RESULT_EQUATION", dre.revenueCents - dre.costCents, dre.resultCents);
  check("CASH_BALANCE_EQUATION", cash.cashInCents - cash.cashOutCents, cash.balanceCents);
  check("DRE_REVENUE_DETAIL_MATCH", dre.revenueCents, sumEffects(dre.events, ["revenue"], ["revenue_reversal"]));
  check("DRE_COST_DETAIL_MATCH", dre.costCents, sumEffects(dre.events, ["cost"], ["cost_reversal"]));
  check("CASH_IN_DETAIL_MATCH", cash.cashInCents, sumEffects(cash.events, ["cash_in"], []));
  check("CASH_OUT_DETAIL_MATCH", cash.cashOutCents, sumEffects(cash.events, ["cash_out"], []));
  check("RECEIVABLE_NON_NEGATIVE", 0, receivable.items.reduce((sum, item) => sum + item.overpaidCents, 0));
  check("PAYABLE_NON_NEGATIVE", 0, payable.items.reduce((sum, item) => sum + item.overpaidCents, 0));
  check("COMMITMENT_NON_NEGATIVE", 0, commitments.items.reduce((sum, item) => sum + item.overpaidCents, 0));
  check("UNIQUE_EVENT_IDS", ledger.events.length, new Set(ledger.events.map(event => event.id)).size);
  check("INTEGER_CENTS", 0, ledger.events.filter(event => !Number.isInteger(event.amountCents)).length);
  check("FINITE_VALUES", 0, ledger.events.filter(event => !Number.isFinite(event.amountCents)).length);
  if (consolidation) check("CONSOLIDATION_EQUATION", consolidation.expectedCents, consolidation.actualCents);
  // Em um fechamento, exclua somente os achados cuja origem documentada
  // é futura tanto pela data do documento quanto pela competência.
  const issues = closingThrough ? ledger.issues.filter(item =>
    !isFinancialDate(item.date) || !isFinancialDate(`${item.competence}-01`)
    || item.date <= closingThrough || item.competence <= closingThrough.slice(0, 7)
    || item.relatedDates?.some(date => !isFinancialDate(date) || date <= closingThrough)
    || item.relatedCompetences?.some(competence => !isFinancialDate(`${competence}-01`)
      || competence <= closingThrough.slice(0, 7))) : ledger.issues;
  const errors = [...issues.filter(item => item.severity === "error"), ...checks.filter(item => !item.ok)];
  return { ok: errors.length === 0, checks, errors, warnings: issues.filter(item => item.severity !== "error") };
};
