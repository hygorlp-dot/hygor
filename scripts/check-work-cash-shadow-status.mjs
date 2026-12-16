// scripts/check-work-cash-shadow-status.mjs
//
// Conferência da F2 (caixa da obra em sombra, migration 027). SOMENTE LEITURA:
// nenhum insert/update/upsert. Decodifica a linha core da empresa (gzip, não
// legível por SQL), monta o caixa a partir de core_work_cash_entries e compara
// com data.caixaObra: texto, razão (eventos e pendências) e fatos financeiros.
// Imprime só contagens e chaves, nunca conteúdo de lançamento.
//
//   COMPANY_ID=mrc node scripts/check-work-cash-shadow-status.mjs
//
// Requer SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY. Sai com código 1 se houver
// divergência.
import { createClient } from "@supabase/supabase-js";
import { decodeAppData } from "../server/data-codec.js";
import { assembleWorkCashEntries, compareWorkCashRows, splitWorkCashEntries } from "../server/work-cash-relational.js";
import { compareCoreRelationalEquivalence } from "../server/core-relational-equivalence.js";

const missing = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter(name => !process.env[name]);
if (missing.length) throw new Error(`check-work-cash-shadow-status: variáveis ausentes: ${missing.join(", ")}.`);

const company = process.env.COMPANY_ID || "arcd";
const db = createClient(String(process.env.SUPABASE_URL).trim(), String(process.env.SUPABASE_SERVICE_ROLE_KEY).trim(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: row, error } = await db.from("company_app_data").select("value")
  .eq("company_id", company).eq("key", "arced_ponto_v1").maybeSingle();
if (error) throw error;
const data = row?.value ? decodeAppData(row.value) : {};

const rows = [];
for (let from = 0; ; from += 1000) {
  const { data: page, error: pageError } = await db.from("core_work_cash_entries")
    .select("entry_key,position,payload,source_hash,archived_at")
    .eq("company_id", company).order("entry_key").range(from, from + 999);
  if (pageError) throw pageError;
  rows.push(...(page || []));
  if ((page || []).length < 1000) break;
}
const live = rows.filter(item => !item.archived_at);

const divergences = [];
try {
  divergences.push(...compareWorkCashRows(splitWorkCashEntries(data.caixaObra), rows));
} catch (failure) {
  divergences.push({ key: "desmontador", reason: failure.message });
}
const sections = Object.prototype.hasOwnProperty.call(data, "caixaObra") || live.length
  ? { caixaObra: assembleWorkCashEntries(rows) } : {};
compareCoreRelationalEquivalence(data, sections)
  .forEach(item => divergences.push({ key: item.check, reason: item.section || "diverge" }));

process.stdout.write(`check-work-cash-shadow-status (${company}): blob ${Array.isArray(data.caixaObra) ? data.caixaObra.length : 0}, ` +
  `tabela ${live.length} ativas e ${rows.length - live.length} lápides; ` +
  `${divergences.length ? `DIVERGÊNCIAS: ${JSON.stringify(divergences.slice(0, 30))}` : "equivalente"}.\n`);
if (divergences.length) process.exitCode = 1;
