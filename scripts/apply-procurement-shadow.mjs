import fs from "node:fs";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { decodeAppData } from "../server/data-codec.js";
import {
  assemblePurchaseOrders,
  buildProcurementRegistrySnapshot,
  compareProcurementRegistrySnapshot,
} from "../server/procurement-registry-shadow.js";
import { compareCoreRelationalEquivalence } from "../server/core-relational-equivalence.js";

if (process.env.VERCEL_ENV !== "production") {
  process.stdout.write("CORE-003: ambiente não produtivo; migration automática ignorada.\n");
  process.exit(0);
}

const required=["POSTGRES_URL_NON_POOLING","SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY"];
const missing=required.filter(name => !process.env[name]);
if (missing.length) {
  throw new Error(`CORE-003: variáveis ausentes: ${missing.join(", ")}.`);
}

const company=process.env.COMPANY_ID || "arcd";
const key="arced_ponto_v1";
const actor="system:production-deploy";
const sql=postgres(process.env.POSTGRES_URL_NON_POOLING, {
  ssl:"require", max:1, connect_timeout:20, idle_timeout:5,
});
const db=createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth:{ persistSession:false, autoRefreshToken:false },
});

try {
  // A 014 recria a função de sincronização da versão antiga; a 026 vem logo
  // depois e a substitui (pedidos relacionais com pagamentos).
  // Numa transação só: se a 026 falhar, a 014 não fica valendo sozinha.
  await sql.begin(async tx => {
    for (const migration of [
      "014_create_procurement_projection.up.sql",
      "026_core_purchase_orders_relational.up.sql",
    ]) {
      await tx.unsafe(fs.readFileSync(new URL(`../migrations/${migration}`, import.meta.url), "utf8"));
    }
  });
  // cotacoes/pedidos nunca saíram da linha core (server/domain-row-
  // routing.js, DOMAIN_FIELDS) - diferente do CORE-002 (equipamentos), não
  // precisa mesclar uma segunda linha antes de projetar.
  const { data:row, error:loadError }=await db
    .from("company_app_data")
    .select("value")
    .eq("company_id", company)
    .eq("key", key)
    .maybeSingle();
  if (loadError) throw loadError;
  if (!row?.value) {
    process.stdout.write("CORE-003: migration aplicada; não há dataset legado para projetar.\n");
    process.exitCode=0;
  } else {
    const legacyData=decodeAppData(row.value);
    const snapshot=buildProcurementRegistrySnapshot(legacyData);
    const [syncRow]=await sql`
      select public.procurement_registry_sync_legacy(
        ${company}, ${actor}, ${sql.json(snapshot)}
      ) as result
    `;
    const all=async(table, columns) => {
      const rows=[];
      for (let from=0;;from+=1000) {
        const { data, error }=await db.from(table).select(columns)
          .eq("company_id", company).range(from, from+999);
        if (error) throw error;
        rows.push(...(data || []));
        if ((data || []).length < 1000) break;
      }
      return rows;
    };
    const [quotations, purchaseOrders]=await Promise.all([
      all("core_quotations","id,source_hash,archived_at"),
      all("core_purchase_orders","id,source_hash,archived_at"),
    ]);
    const divergences=compareProcurementRegistrySnapshot(snapshot, { quotations, purchaseOrders });
    // Gate da F1: o blob montado de volta das tabelas tem de dar o mesmo
    // texto, o mesmo razão e os mesmos fatos financeiros (plano, seção 2.6).
    const orderRows=await sql`select id, position, has_payments, payload::text as payload, archived_at
      from public.core_purchase_orders where company_id=${company}`;
    const paymentRows=await sql`select order_id, position, payload::text as payload, archived_at
      from public.core_purchase_order_payments where company_id=${company}`;
    // Seção ausente no blob e sem linhas continua ausente (ausente ≠ []).
    const sections=Object.prototype.hasOwnProperty.call(legacyData, "pedidos") || orderRows.length
      ? { pedidos:assemblePurchaseOrders(orderRows, paymentRows) } : {};
    compareCoreRelationalEquivalence(legacyData, sections)
      .forEach(item => divergences.push({ section:"equivalencia", key:item.check, reason:item.section || "diverge" }));
    if (divergences.length) {
      process.stderr.write(`CORE-003 detalhes: ${JSON.stringify(divergences.slice(0, 30))}\n`);
      throw new Error(`CORE-003: gate recusado; ${divergences.length} divergência(s) de compras.`);
    }
    process.stdout.write(
      `CORE-003: ${Object.entries(syncRow.result || {}).filter(([key]) => key !== "schemaVersion")
        .map(([key, value]) => `${key}=${value}`).join(", ")}; 0 divergências.\n`,
    );
  }
} finally {
  await sql.end({ timeout:2 });
}
