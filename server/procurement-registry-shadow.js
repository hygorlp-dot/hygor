import crypto from "node:crypto";
import { ledgerCompetenceOf, ledgerIsoDate, positiveCents, sumOrder } from "../src/domains/financeiro/ledger.js";

export const PROCUREMENT_REGISTRY_SCHEMA_VERSION = 1;

const array = value => Array.isArray(value) ? value : [];
const text = value => String(value ?? "").trim();
const version = value => Number.isInteger(Number(value)) && Number(value) >= 0
  ? Number(value)
  : 0;
const stable = value => {
  if (Array.isArray(value)) return value.map(stable);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, stable(value[key])]),
  );
};
const hash = value => crypto
  .createHash("sha256")
  .update(JSON.stringify(stable(value)))
  .digest("hex");
const withHash = row => ({ ...row, sourceHash:hash(row.payload) });

// CORE-003 (24/08/2026, ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): projeta
// data.cotacoes/data.pedidos - a fonte canônica ainda editada por comando
// operacional (src/domains/compras/purchase-order-commands.js). Propostas,
// itens e pagamentos ficam inteiros dentro de `payload`, sem tabela filha
// própria (mesmo princípio de escopo mínimo do CORE-001/CORE-002).
// Exportadas (31/08/2026) para reuso por purchase-quote-order-live-write.js
// - a escrita ao vivo de QUOTATION_SAVED/PURCHASE_ORDER_SAVED precisa do
// MESMO cálculo de source_hash usado aqui, ou a próxima sincronização em
// lote acusaria "hash_mismatch" por divergência de cálculo, não de dado.
export const quotationRow = quote => withHash({
  id:text(quote?.id),
  projectId:text(quote?.obraId),
  // Structured legacy columns identify the first real line of a quote map;
  // the full map (including different units) stays in payload. Do not sum
  // quantities from unrelated materials into a fictitious aggregate.
  materialId:text(quote?.materialId || quote?.itens?.[0]?.materialId),
  requestId:text(quote?.solicitacaoId),
  status:text(quote?.status || "aberta"),
  active:text(quote?.status) !== "cancelada",
  quantity:Number(quote?.qtd ?? quote?.itens?.[0]?.qtd) || 0,
  sourceVersion:version(quote?.version),
  payload:quote || {},
});

export const purchaseOrderRow = order => withHash({
  id:text(order?.id),
  projectId:text(order?.obraId),
  supplierId:text(order?.fornecedorId),
  quoteId:text(order?.cotacaoId),
  requestId:text(order?.solicitacaoId),
  numero:text(order?.numero),
  status:text(order?.status || "enviado"),
  active:text(order?.status) !== "cancelado",
  sourceVersion:version(order?.version),
  payload:order || {},
});

export const buildProcurementRegistrySnapshot = data => {
  const quotations=array(data?.cotacoes).map(quotationRow)
    .filter(row => row.id && row.projectId && row.materialId);
  // Migration 026: pedidos não dependem mais de cotação, obra ou fornecedor
  // projetados - TODO pedido entra (com pagamentos), na ordem do blob.
  const { orders:purchaseOrders, payments:purchaseOrderPayments }=splitPurchaseOrders(data?.pedidos);
  const snapshot={
    schemaVersion:PROCUREMENT_REGISTRY_SCHEMA_VERSION,
    complete:true,
    quotations,purchaseOrders,purchaseOrderPayments,
  };
  return {
    ...snapshot,
    counts:Object.fromEntries(
      Object.entries(snapshot)
        .filter(([, value]) => Array.isArray(value))
        .map(([key, value]) => [key, value.length]),
    ),
  };
};

const keyFor = {
  quotations:row => text(row.id),
  purchaseOrders:row => text(row.id),
};

export const compareProcurementRegistrySnapshot = (snapshot, canonical = {}) => {
  const divergences=[];
  Object.entries(keyFor).forEach(([section, getKey]) => {
    const expected=new Map(array(snapshot?.[section]).map(row => [getKey(row), row.sourceHash]));
    const actualRows=array(canonical?.[section]).filter(row => !row.archived_at);
    const actual=new Map(actualRows.map(row => [getKey(row), text(row.source_hash ?? row.sourceHash)]));
    expected.forEach((sourceHash, key) => {
      if (!actual.has(key)) divergences.push({ section, key, reason:"missing" });
      else if (actual.get(key) !== sourceHash) divergences.push({ section, key, reason:"hash_mismatch" });
    });
    actual.forEach((_, key) => {
      if (!expected.has(key)) divergences.push({ section, key, reason:"unexpected" });
    });
  });
  return divergences;
};

// F1 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md):
// desmonta data.pedidos em linhas de core_purchase_orders + core_purchase_order_payments
// (migration 026) e monta de volta exatamente o mesmo array.
//
// Regras que mantêm o razão igual (seção 2.1 do plano):
//  - `payload` viaja e é gravado como TEXTO JSON (coluna text): preserva a ordem
//    das chaves, que a mesclagem por seção compara com JSON.stringify, e o
//    escape \u0000, que json/jsonb recusam;
//  - `pagamentos` fica no pai como marcador null NA MESMA POSIÇÃO da chave e
//    volta da tabela filha na ordem de `position`;
//  - nada recebe `id` que não tinha; a chave da filha é (pedido, position);
//  - nenhum pedido é descartado: entrada inválida interrompe a carga.

const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
// Colunas de consulta viajam cruas no jsonb da RPC, que recusa \u0000; o
// payload (fonte do razão) continua íntegro, só a coluna perde o caractere.
export const columnText = value => value == null ? null : String(value).replaceAll("\u0000", "");
// Data no formato certo mas inexistente (2026-02-30) quebraria o ::date da RPC
// e a carga inteira; vira nula só na coluna de consulta.
export const columnDate = value => {
  const iso = ledgerIsoDate(value);
  if (!iso) return null;
  const parsed = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso ? iso : null;
};

export const splitPurchaseOrders = pedidos => {
  if (pedidos != null && !Array.isArray(pedidos)) throw new Error("data.pedidos não é uma lista.");
  const orders = [], payments = [], seen = new Set();
  (pedidos || []).forEach((order, position) => {
    if (!isObject(order)) throw new Error(`Pedido na posição ${position} não é um objeto.`);
    const row = purchaseOrderRow(order);
    if (!row.id) throw new Error(`Pedido na posição ${position} não tem id.`);
    if (row.id.includes("\u0000")) throw new Error(`Pedido na posição ${position} tem id com caractere nulo.`);
    if (seen.has(row.id)) throw new Error(`Pedido ${row.id} aparece mais de uma vez.`);
    seen.add(row.id);
    const hasPayments = Array.isArray(order.pagamentos);
    // Sobrescrever uma chave existente mantém a posição dela no objeto.
    const payload = hasPayments ? { ...order, pagamentos: null } : order;
    orders.push({
      id: row.id, position,
      projectId: columnText(row.projectId || null), supplierId: columnText(row.supplierId || null),
      quoteId: columnText(row.quoteId || null), requestId: columnText(row.requestId || null),
      numero: columnText(row.numero), status: columnText(row.status), active: row.active,
      sourceVersion: row.sourceVersion, sourceHash: row.sourceHash,
      orderDate: columnDate(order.data || order.emissao),
      competence: columnText(ledgerCompetenceOf(order.competencia || order.data) || null),
      totalCents: sumOrder(order), hasPayments,
      payload: JSON.stringify(payload),
    });
    if (hasPayments) order.pagamentos.forEach((payment, index) => payments.push({
      orderId: row.id, position: index,
      legacyId: isObject(payment) && payment.id != null && payment.id !== "" ? columnText(payment.id) : null,
      amountCents: isObject(payment) ? positiveCents(payment.valor, payment.amount) : 0,
      paidOn: isObject(payment) ? columnDate(payment.data) : null,
      transactionId: isObject(payment) && payment.transacaoId ? columnText(payment.transacaoId) : null,
      origem: isObject(payment) && payment.origem ? columnText(payment.origem) : null,
      status: isObject(payment) && payment.status ? columnText(payment.status) : null,
      payload: JSON.stringify(payment),
    }));
  });
  return { orders, payments };
};

// Argumentos da RPC core_purchase_orders_apply. `ids` limita a escrita ao vivo
// aos pedidos alterados; a posição continua sendo a do array inteiro.
export const corePurchaseOrdersApplyArgs = (companyId, pedidos, { ids = null } = {}) => {
  const { orders, payments } = splitPurchaseOrders(pedidos);
  const wanted = ids ? new Set([...ids].map(id => String(id ?? "").trim())) : null;
  return {
    p_company_id: String(companyId || ""),
    p_orders: wanted ? orders.filter(row => wanted.has(row.id)) : orders,
    p_payments: wanted ? payments.filter(row => wanted.has(row.orderId)) : payments,
    p_complete: !wanted,
  };
};

const parse = value => typeof value === "string" ? JSON.parse(value) : value;

// Inverso de splitPurchaseOrders a partir das linhas gravadas (archived_at
// marca lápide). Linhas aceitam snake_case (banco) ou camelCase.
export const assemblePurchaseOrders = (orderRows = [], paymentRows = []) => {
  const byOrder = new Map();
  paymentRows.filter(row => !row.archived_at).forEach(row => {
    const orderId = row.order_id ?? row.orderId;
    if (!byOrder.has(orderId)) byOrder.set(orderId, []);
    byOrder.get(orderId).push(row);
  });
  return orderRows.filter(row => !row.archived_at)
    .sort((a, b) => a.position - b.position)
    .map(row => {
      const order = parse(row.payload);
      if (row.has_payments ?? row.hasPayments) {
        order.pagamentos = (byOrder.get(row.id) || [])
          .sort((a, b) => a.position - b.position).map(item => parse(item.payload));
      }
      return order;
    });
};

