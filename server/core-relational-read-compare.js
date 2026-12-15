// Leitura comparada de pedidos (F2 do plano relacional, estágio S3 da seção 3):
// monta os pedidos a partir de core_purchase_orders/core_purchase_order_payments,
// compara com data.pedidos do blob e registra divergências em
// procurement_registry_shadow_runs. O blob continua sendo o que a tela e a DRE
// usam; nada aqui altera o retorno da leitura.
import { createHash } from "node:crypto";
import { assemblePurchaseOrders } from "./procurement-registry-shadow.js";
import { compareCoreRelationalEquivalence } from "./core-relational-equivalence.js";

export const READ_COMPARE_ACTOR = "system:leitura-comparada";
const PAGE = 1000, MAX_IDS = 50;

// Chave desligada por padrão: CORE_RELACIONAL_LEITURA_CONFERIR=pedidos.
export const isPurchaseOrdersReadCompareEnabled = (env = process.env) =>
  String(env.CORE_RELACIONAL_LEITURA_CONFERIR || "").split(",").map(item => item.trim()).includes("pedidos");

export const readAll = async (db, table, columns, companyId) => {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from(table).select(columns)
      .eq("company_id", companyId).range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < PAGE) return rows;
  }
};

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const idOf = item => String(item?.id ?? "").trim();

// Só ids e nomes de checagem: nunca conteúdo de pedido (dado financeiro).
export const diffPurchaseOrders = (legacy, assembled) => {
  const legacyById = new Map((legacy || []).map(item => [idOf(item), item]));
  const tableById = new Map(assembled.map(item => [idOf(item), item]));
  const faltando = [...legacyById.keys()].filter(id => !tableById.has(id));
  const sobrando = [...tableById.keys()].filter(id => !legacyById.has(id));
  const diferentes = [...legacyById.keys()].filter(id => tableById.has(id) && !same(legacyById.get(id), tableById.get(id)));
  const ordem = !faltando.length && !sobrando.length && !diferentes.length;
  return { faltando, sobrando, diferentes, ordem };
};

export function createPurchaseOrdersReadCompare(db, { env = process.env, log = console } = {}) {
  return async ({ companyId, data }) => {
    if (!isPurchaseOrdersReadCompareEnabled(env) || !companyId || !data) return null;
    try {
      const [orders, payments] = await Promise.all([
        readAll(db, "core_purchase_orders", "id,position,payload,has_payments,archived_at", companyId),
        readAll(db, "core_purchase_order_payments", "order_id,position,payload,archived_at", companyId),
      ]);
      const assembled = assemblePurchaseOrders(orders, payments);
      const legacy = Array.isArray(data.pedidos) ? data.pedidos : [];
      // Texto igual implica razão e fatos iguais; o cálculo pesado só roda na divergência.
      const legacyText = JSON.stringify(legacy), tableText = JSON.stringify(assembled);
      if (legacyText === tableText) return { divergent: false, pedidos: legacy.length };
      // Divergência igual à última registrada: não recalcula o razão nem grava de novo a cada load.
      const assinatura = createHash("sha256").update(legacyText).update("\u0001").update(tableText).digest("hex");
      const { data: last, error: lastError } = await db.from("procurement_registry_shadow_runs").select("result")
        .eq("company_id", companyId).eq("actor_id", READ_COMPARE_ACTOR)
        .order("created_at", { ascending: false }).limit(1);
      if (lastError) throw lastError;
      if (last?.[0]?.result?.assinatura === assinatura) return { divergent: true, repetida: true };
      const { faltando, sobrando, diferentes, ordem } = diffPurchaseOrders(legacy, assembled);
      const checks = compareCoreRelationalEquivalence({ ...data, pedidos: legacy }, { pedidos: assembled }).map(item => item.check);
      const result = {
        kind: "leitura_comparada_pedidos", divergent: true, checks, assinatura,
        pedidosBlob: legacy.length, pedidosTabelas: assembled.length, somenteOrdem: ordem,
        faltando: faltando.slice(0, MAX_IDS), sobrando: sobrando.slice(0, MAX_IDS), diferentes: diferentes.slice(0, MAX_IDS),
      };
      const { error } = await db.from("procurement_registry_shadow_runs").insert({
        company_id: companyId, schema_version: 1, actor_id: READ_COMPARE_ACTOR, result,
      });
      if (error) throw error;
      log.warn(`Leitura comparada de pedidos (${companyId}): divergência registrada (${checks.join(",") || "texto"}).`);
      return result;
    } catch (err) {
      log.error(`Leitura comparada de pedidos (${companyId}) falhou:`, err?.message || err);
      return { divergent: null, error: true };
    }
  };
}
