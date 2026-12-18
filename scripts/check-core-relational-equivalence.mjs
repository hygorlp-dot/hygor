// F0 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md).
//
// SOMENTE LEITURA: não grava nada em nenhuma tabela. Decodifica a linha core
// da empresa (gzip, não legível por SQL) e imprime só CONTAGENS:
//  - por seção (pedidos, notasFiscais, caixaObra) e filhos: total, itens sem
//    id, ids repetidos, entradas que não são objeto, textos com \u0000;
//  - ida e volta dos pedidos pelo desmontador/montador em memória, com o mesmo
//    texto, razão e fatos financeiros (sem tocar as tabelas).
// Nenhum conteúdo de registro é impresso.
//
//   COMPANY_ID=arcd npm run core-relational:check
//
// Requer SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from "@supabase/supabase-js";
import { decodeAppData } from "../server/data-codec.js";
import { assemblePurchaseOrders, splitPurchaseOrders } from "../server/procurement-registry-shadow.js";
import { compareCoreRelationalEquivalence, inspectLegacySections } from "../server/core-relational-equivalence.js";

const missing = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter(name => !process.env[name]);
if (missing.length) throw new Error(`core-relational:check: variáveis ausentes: ${missing.join(", ")}.`);

const company = process.env.COMPANY_ID || "arcd";
const db = createClient(String(process.env.SUPABASE_URL).trim(), String(process.env.SUPABASE_SERVICE_ROLE_KEY).trim(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: row, error } = await db.from("company_app_data").select("value")
  .eq("company_id", company).eq("key", "arced_ponto_v1").maybeSingle();
if (error) throw error;
if (!row?.value) {
  process.stdout.write(`core-relational:check (${company}): sem linha core.\n`);
  process.exit(0);
}

const data = decodeAppData(row.value);
const report = inspectLegacySections(data);
process.stdout.write(`core-relational:check (${company})\n${JSON.stringify(report, null, 2)}\n`);

try {
  const { orders, payments } = splitPurchaseOrders(data.pedidos);
  const toDb = list => list.map(item => ({ ...item, order_id: item.orderId, has_payments: item.hasPayments }));
  const sections = Object.prototype.hasOwnProperty.call(data, "pedidos")
    ? { pedidos: assemblePurchaseOrders(toDb(orders), toDb(payments)) } : {};
  const divergences = compareCoreRelationalEquivalence(data, sections);
  process.stdout.write(`pedidos: ${orders.length} pedido(s), ${payments.length} pagamento(s); ` +
    `${divergences.length ? `DIVERGÊNCIAS: ${JSON.stringify(divergences)}` : "ida e volta equivalente"}.\n`);
  if (divergences.length) process.exitCode = 1;
} catch (failure) {
  process.stdout.write(`pedidos: carga recusada pelo desmontador (${failure.message}).\n`);
  process.exitCode = 1;
}
