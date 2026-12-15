// F3 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md,
// seção 2.3): desmonta data.notasFiscais em linhas de core_supplier_invoices +
// core_supplier_invoice_allocations + core_supplier_invoice_payments (migration
// 028) e monta de volta exatamente o mesmo array. Mesmas regras da F1
// (splitPurchaseOrders/assemblePurchaseOrders):
//  - `payload` é o TEXTO JSON do item (ordem das chaves e \u0000 preservados);
//  - `rateios` e `pagamentos` ficam no pai como marcador null NA MESMA POSIÇÃO
//    da chave e voltam das filhas na ordem de `position`; `documentos` e o
//    resto ficam inteiros no payload;
//  - chave ausente continua ausente; nada recebe `id` que não tinha;
//  - nenhuma nota é descartada: entrada inválida interrompe a carga.
// As colunas tipadas saem das mesmas funções do razão; o razão lê o payload.
import crypto from "node:crypto";
import { INVOICE_RETENTION_KEYS, invoiceAllocationCents } from "../src/domains/financeiro/facts.js";
import {
  invoiceAmount, invoiceDate, ledgerCompetenceOf, positiveCents, toCents,
} from "../src/domains/financeiro/ledger.js";
import { valorPagamentoNota } from "../src/domains/financeiro/payables.js";
import { columnDate, columnText } from "./procurement-registry-shadow.js";

const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
// bigint da coluna; valor absurdo ou não numérico vira 0 só na coluna de consulta.
const cents = value => Number.isSafeInteger(value) ? value : 0;
const optionalText = value => value == null || value === "" ? null : columnText(value);
const version = value => Number.isInteger(Number(value)) && Number(value) >= 0 ? Number(value) : 0;
const childRows = (invoiceId, list, columns) => list.map((item, position) => ({
  invoiceId, position,
  ...(isObject(item) ? columns(item) : {}),
  legacyId: isObject(item) ? optionalText(item.id) : null,
  payload: JSON.stringify(item),
}));

export const splitSupplierInvoices = notasFiscais => {
  if (notasFiscais != null && !Array.isArray(notasFiscais)) throw new Error("data.notasFiscais não é uma lista.");
  const invoices = [], allocations = [], payments = [], seen = new Set();
  (notasFiscais || []).forEach((invoice, position) => {
    if (!isObject(invoice)) throw new Error(`Nota fiscal na posição ${position} não é um objeto.`);
    const id = String(invoice.id ?? "").trim();
    if (!id) throw new Error(`Nota fiscal na posição ${position} não tem id.`);
    if (id.includes("\u0000")) throw new Error(`Nota fiscal na posição ${position} tem id com caractere nulo.`);
    if (seen.has(id)) throw new Error(`Nota fiscal ${id} aparece mais de uma vez.`);
    seen.add(id);
    const hasAllocations = Array.isArray(invoice.rateios);
    const hasPayments = Array.isArray(invoice.pagamentos);
    // Sobrescrever uma chave existente mantém a posição dela no objeto.
    const payload = { ...invoice };
    if (hasAllocations) payload.rateios = null;
    if (hasPayments) payload.pagamentos = null;
    const original = JSON.stringify(invoice);
    const grossCents = invoiceAmount(invoice);
    invoices.push({
      id, position,
      projectId: optionalText(invoice.obraId), supplierId: optionalText(invoice.fornecedorId),
      orderId: optionalText(invoice.pedidoId), thirdMeasurementId: optionalText(invoice.medicaoTercId),
      numero: optionalText(invoice.numero), tipo: optionalText(invoice.tipo),
      status: optionalText(invoice.status), categoria: optionalText(invoice.categoria),
      issuedOn: columnDate(invoice.emissao) || columnDate(invoice.dataEmissao),
      competence: optionalText(ledgerCompetenceOf(invoice.competencia) || ledgerCompetenceOf(invoiceDate(invoice))),
      dueOn: columnDate(invoice.vencimento) || columnDate(invoice.dataVencimento),
      grossCents: cents(grossCents), netCents: cents(toCents(valorPagamentoNota(invoice))),
      retentions: Object.fromEntries(INVOICE_RETENTION_KEYS
        .map(key => [key, toCents(invoice.retencoes?.[key])])
        .filter(([, amount]) => Number.isSafeInteger(amount) && amount > 0)),
      hasAllocations, hasPayments,
      sourceVersion: version(invoice.version),
      // Posição entra no hash: troca de ordem também é divergência (plano, seção 3).
      sourceHash: crypto.createHash("sha256").update(`${position}\n${original}`).digest("hex"),
      payload: JSON.stringify(payload),
    });
    if (hasAllocations) allocations.push(...childRows(id, invoice.rateios, rateio => ({
      projectId: optionalText(rateio.obraId), stageId: optionalText(rateio.etapaId),
      amountCents: cents(invoiceAllocationCents(rateio, grossCents)),
      percentual: rateio.percentual == null || rateio.percentual === "" || !Number.isFinite(Number(rateio.percentual))
        ? null : Number(rateio.percentual),
      status: optionalText(rateio.status),
    })));
    if (hasPayments) payments.push(...childRows(id, invoice.pagamentos, payment => ({
      projectId: optionalText(payment.obraId),
      amountCents: cents(positiveCents(payment.valor, payment.amount)),
      paidOn: columnDate(payment.data),
      transactionId: optionalText(payment.transacaoId), origem: optionalText(payment.origem),
      orderPaymentId: optionalText(payment.pedidoPagamentoId),
      conciliado: Boolean(payment.conciliado), status: optionalText(payment.status),
    })));
  });
  return { invoices, allocations, payments };
};

// Argumentos da RPC core_supplier_invoices_apply. `ids` limita a escrita ao
// vivo às notas alteradas; a posição continua sendo a do array inteiro.
export const coreSupplierInvoicesApplyArgs = (companyId, notasFiscais, { ids = null } = {}) => {
  const { invoices, allocations, payments } = splitSupplierInvoices(notasFiscais);
  const wanted = ids ? new Set([...ids].map(id => String(id ?? "").trim())) : null;
  return {
    p_company_id: String(companyId || ""),
    p_invoices: wanted ? invoices.filter(row => wanted.has(row.id)) : invoices,
    p_allocations: wanted ? allocations.filter(row => wanted.has(row.invoiceId)) : allocations,
    p_payments: wanted ? payments.filter(row => wanted.has(row.invoiceId)) : payments,
    p_complete: !wanted,
  };
};

const parse = value => typeof value === "string" ? JSON.parse(value) : value;
const byInvoice = rows => {
  const map = new Map();
  rows.filter(row => !row.archived_at).forEach(row => {
    const invoiceId = row.invoice_id ?? row.invoiceId;
    if (!map.has(invoiceId)) map.set(invoiceId, []);
    map.get(invoiceId).push(row);
  });
  return map;
};
const ordered = rows => (rows || []).sort((a, b) => a.position - b.position).map(row => parse(row.payload));

// Inverso de splitSupplierInvoices a partir das linhas gravadas (archived_at
// marca lápide). Linhas aceitam snake_case (banco) ou camelCase.
export const assembleSupplierInvoices = (invoiceRows = [], allocationRows = [], paymentRows = []) => {
  const allocations = byInvoice(allocationRows), payments = byInvoice(paymentRows);
  return invoiceRows.filter(row => !row.archived_at)
    .sort((a, b) => a.position - b.position)
    .map(row => {
      const invoice = parse(row.payload);
      if (row.has_allocations ?? row.hasAllocations) invoice.rateios = ordered(allocations.get(row.id));
      if (row.has_payments ?? row.hasPayments) invoice.pagamentos = ordered(payments.get(row.id));
      return invoice;
    });
};
