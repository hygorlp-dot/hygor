// F3 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md):
// aplica a migration 028 e carrega data.notasFiscais do blob nas tabelas-sombra
// core_supplier_invoices*, pela mesma RPC da escrita ao vivo. Mesmo molde de
// scripts/apply-procurement-shadow.mjs. GRAVA no banco: só com pedido explícito.
//
//   VERCEL_ENV=production COMPANY_ID=arcd node scripts/apply-supplier-invoices-shadow.mjs
//
// Gate: o blob montado de volta das tabelas tem de dar o mesmo texto, o mesmo
// razão e os mesmos fatos financeiros (plano, seção 2.6); senão o script falha.
import fs from "node:fs";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { decodeAppData } from "../server/data-codec.js";
import { assembleSupplierInvoices, coreSupplierInvoicesApplyArgs } from "../server/supplier-invoices-relational.js";
import { compareCoreRelationalEquivalence } from "../server/core-relational-equivalence.js";

if (process.env.VERCEL_ENV !== "production") {
  process.stdout.write("F3 notas fiscais: ambiente não produtivo; migration automática ignorada.\n");
  process.exit(0);
}

const required=["POSTGRES_URL_NON_POOLING","SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY"];
const missing=required.filter(name => !process.env[name]);
if (missing.length) throw new Error(`F3 notas fiscais: variáveis ausentes: ${missing.join(", ")}.`);

const company=process.env.COMPANY_ID || "arcd";
const sql=postgres(process.env.POSTGRES_URL_NON_POOLING, {
  ssl:"require", max:1, connect_timeout:20, idle_timeout:5,
});
const db=createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth:{ persistSession:false, autoRefreshToken:false },
});

try {
  await sql.begin(tx => tx.unsafe(
    fs.readFileSync(new URL("../migrations/028_core_supplier_invoices.up.sql", import.meta.url), "utf8")));
  // notasFiscais fica na linha core (não está em DOMAIN_FIELDS de server/domain-row-routing.js).
  const { data:row, error:loadError }=await db.from("company_app_data").select("value")
    .eq("company_id", company).eq("key", "arced_ponto_v1").maybeSingle();
  if (loadError) throw loadError;
  if (!row?.value) {
    process.stdout.write("F3 notas fiscais: migration aplicada; não há dataset legado para projetar.\n");
  } else {
    const legacyData=decodeAppData(row.value);
    // Id ausente ou repetido interrompe a carga aqui, antes de gravar.
    const args=coreSupplierInvoicesApplyArgs(company, legacyData.notasFiscais);
    const [applied]=await sql`
      select public.core_supplier_invoices_apply(
        ${args.p_company_id}, ${sql.json(args.p_invoices)}, ${sql.json(args.p_allocations)},
        ${sql.json(args.p_payments)}, true
      ) as result`;
    const invoiceRows=await sql`select id, position, has_allocations, has_payments, source_hash, payload, archived_at
      from public.core_supplier_invoices where company_id=${company}`;
    const allocationRows=await sql`select invoice_id, position, payload, archived_at
      from public.core_supplier_invoice_allocations where company_id=${company}`;
    const paymentRows=await sql`select invoice_id, position, payload, archived_at
      from public.core_supplier_invoice_payments where company_id=${company}`;
    const divergences=[];
    const expected=new Map(args.p_invoices.map(item => [item.id, item.sourceHash]));
    const live=invoiceRows.filter(item => !item.archived_at);
    live.forEach(item => {
      if (!expected.has(item.id)) divergences.push({ key:item.id, reason:"unexpected" });
      else if (expected.get(item.id) !== item.source_hash) divergences.push({ key:item.id, reason:"hash_mismatch" });
    });
    expected.forEach((_, id) => { if (!live.some(item => item.id === id)) divergences.push({ key:id, reason:"missing" }); });
    // Seção ausente no blob e sem linhas continua ausente (ausente ≠ []).
    const sections=Object.prototype.hasOwnProperty.call(legacyData, "notasFiscais") || invoiceRows.length
      ? { notasFiscais:assembleSupplierInvoices(invoiceRows, allocationRows, paymentRows) } : {};
    compareCoreRelationalEquivalence(legacyData, sections)
      .forEach(item => divergences.push({ key:item.check, reason:item.section || "diverge" }));
    if (divergences.length) {
      process.stderr.write(`F3 notas fiscais detalhes: ${JSON.stringify(divergences.slice(0, 30))}\n`);
      throw new Error(`F3 notas fiscais: gate recusado; ${divergences.length} divergência(s).`);
    }
    process.stdout.write(`F3 notas fiscais (${company}): ${Object.entries(applied.result || {})
      .map(([key, value]) => `${key}=${value}`).join(", ")}; 0 divergências.\n`);
  }
} finally {
  await sql.end({ timeout:2 });
}
