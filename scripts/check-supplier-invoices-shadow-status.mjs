// F3 do plano relacional: conferência da sombra de notas fiscais (migration 028).
//
// SOMENTE LEITURA (nenhum insert/update/rpc). Decodifica data.notasFiscais do
// blob, lê core_supplier_invoices* e compara:
//  - por nota: ausente, sobrando ou hash diferente (o hash inclui a posição);
//  - montado das tabelas × blob: texto, razão (eventos e pendências) e fatos.
// Imprime só contagens, ids divergentes e a revisão relacional; nunca conteúdo.
//
//   COMPANY_ID=arcd node scripts/check-supplier-invoices-shadow-status.mjs
//
// Requer SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY. Sai com código 1 se divergir.
import { createClient } from "@supabase/supabase-js";
import { decodeAppData } from "../server/data-codec.js";
import { assembleSupplierInvoices, splitSupplierInvoices } from "../server/supplier-invoices-relational.js";
import { compareCoreRelationalEquivalence } from "../server/core-relational-equivalence.js";

const missing = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter(name => !process.env[name]);
if (missing.length) throw new Error(`check-supplier-invoices-shadow-status: variáveis ausentes: ${missing.join(", ")}.`);

const company = process.env.COMPANY_ID || "arcd";
const db = createClient(String(process.env.SUPABASE_URL).trim(), String(process.env.SUPABASE_SERVICE_ROLE_KEY).trim(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Paginação com ordem total pela chave primária (senão páginas repetem ou pulam linhas).
const all = async (table, columns, key) => {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    let query = db.from(table).select(columns).eq("company_id", company);
    key.forEach(column => { query = query.order(column); });
    const { data, error } = await query.range(from, from + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < 1000) break;
  }
  return rows;
};

const { data: row, error } = await db.from("company_app_data").select("value")
  .eq("company_id", company).eq("key", "arced_ponto_v1").maybeSingle();
if (error) throw error;
const data = row?.value ? decodeAppData(row.value) : {};

const [invoiceRows, allocationRows, paymentRows] = await Promise.all([
  all("core_supplier_invoices", "id,position,has_allocations,has_payments,source_hash,payload,archived_at", ["id"]),
  all("core_supplier_invoice_allocations", "invoice_id,position,payload,archived_at", ["invoice_id", "position"]),
  all("core_supplier_invoice_payments", "invoice_id,position,payload,archived_at", ["invoice_id", "position"]),
]);
const { data: revision, error: revisionError } = await db.from("core_relational_revisions")
  .select("revision,updated_at").eq("company_id", company).maybeSingle();
if (revisionError) throw revisionError;

const divergences = [];
let split;
try {
  split = splitSupplierInvoices(data.notasFiscais);
} catch (failure) {
  process.stdout.write(`notas fiscais (${company}): blob recusado pelo desmontador (${failure.message}).\n`);
  process.exit(1);
}
const expected = new Map(split.invoices.map(item => [item.id, item.sourceHash]));
const live = invoiceRows.filter(item => !item.archived_at);
const liveIds = new Set(live.map(item => item.id));
live.forEach(item => {
  if (!expected.has(item.id)) divergences.push({ key: item.id, reason: "unexpected" });
  else if (expected.get(item.id) !== item.source_hash) divergences.push({ key: item.id, reason: "hash_mismatch" });
});
expected.forEach((_, id) => { if (!liveIds.has(id)) divergences.push({ key: id, reason: "missing" }); });
const sections = Object.prototype.hasOwnProperty.call(data, "notasFiscais") || invoiceRows.length
  ? { notasFiscais: assembleSupplierInvoices(invoiceRows, allocationRows, paymentRows) } : {};
compareCoreRelationalEquivalence(data, sections)
  .forEach(item => divergences.push({ key: item.check, reason: item.section || "diverge" }));

const active = rows => rows.filter(item => !item.archived_at).length;
process.stdout.write([
  `notas fiscais (${company}): blob ${split.invoices.length} nota(s), ${split.allocations.length} rateio(s), ${split.payments.length} pagamento(s)`,
  `tabelas: ${active(invoiceRows)} nota(s), ${active(allocationRows)} rateio(s), ${active(paymentRows)} pagamento(s) ativos; ` +
    `${invoiceRows.length - active(invoiceRows)} nota(s) em lápide`,
  `revisão relacional: ${revision?.revision ?? 0}${revision?.updated_at ? ` (${revision.updated_at})` : ""}`,
  divergences.length ? `DIVERGÊNCIAS (${divergences.length}): ${JSON.stringify(divergences.slice(0, 30))}` : "sem divergência",
].join("\n") + "\n");
if (divergences.length) process.exitCode = 1;
