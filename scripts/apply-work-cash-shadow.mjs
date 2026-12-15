// F2 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md):
// aplica a migration 027 e copia data.caixaObra do blob para
// core_work_cash_entries (carga completa: o que saiu do blob vira lápide).
// Gate: o caixa montado de volta da tabela tem de dar o mesmo texto, o mesmo
// razão e os mesmos fatos financeiros; senão o script falha.
//
// Grava no banco. Só roda com VERCEL_ENV=production e pedido explícito do
// responsável (AGENTS.md §4). Mesmo molde de apply-procurement-shadow.mjs.
import fs from "node:fs";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { decodeAppData } from "../server/data-codec.js";
import { assembleWorkCashEntries, compareWorkCashRows, coreWorkCashApplyArgs } from "../server/work-cash-relational.js";
import { compareCoreRelationalEquivalence } from "../server/core-relational-equivalence.js";

if (process.env.VERCEL_ENV !== "production") {
  process.stdout.write("CORE-F2: ambiente não produtivo; migration automática ignorada.\n");
  process.exit(0);
}

const required=["POSTGRES_URL_NON_POOLING","SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY"];
const missing=required.filter(name => !process.env[name]);
if (missing.length) {
  throw new Error(`CORE-F2: variáveis ausentes: ${missing.join(", ")}.`);
}

const company=process.env.COMPANY_ID || "arcd";
const sql=postgres(process.env.POSTGRES_URL_NON_POOLING, {
  ssl:"require", max:1, connect_timeout:20, idle_timeout:5,
});
const db=createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth:{ persistSession:false, autoRefreshToken:false },
});

try {
  await sql.begin(async tx => {
    await tx.unsafe(fs.readFileSync(new URL("../migrations/027_core_work_cash_entries.up.sql", import.meta.url), "utf8"));
  });
  // caixaObra é da linha core (fora de DOMAIN_FIELDS, server/domain-row-routing.js).
  const { data:row, error:loadError }=await db
    .from("company_app_data")
    .select("value")
    .eq("company_id", company)
    .eq("key", "arced_ponto_v1")
    .maybeSingle();
  if (loadError) throw loadError;
  if (!row?.value) {
    process.stdout.write("CORE-F2: migration aplicada; não há dataset legado para projetar.\n");
  } else {
    const legacyData=decodeAppData(row.value);
    const args=coreWorkCashApplyArgs(company, legacyData.caixaObra);
    const [applied]=await sql`
      select public.core_work_cash_apply(${args.p_company_id}, ${sql.json(args.p_entries)}, true) as result
    `;
    const rows=await sql`select entry_key, position, payload, source_hash, archived_at
      from public.core_work_cash_entries where company_id=${company}`;
    const divergences=compareWorkCashRows(args.p_entries, rows);
    const live=rows.filter(item => !item.archived_at);
    // Seção ausente no blob e sem linhas continua ausente (ausente ≠ []).
    const sections=Object.prototype.hasOwnProperty.call(legacyData, "caixaObra") || live.length
      ? { caixaObra:assembleWorkCashEntries(rows) } : {};
    compareCoreRelationalEquivalence(legacyData, sections)
      .forEach(item => divergences.push({ key:item.check, reason:item.section || "diverge" }));
    if (divergences.length) {
      process.stderr.write(`CORE-F2 detalhes: ${JSON.stringify(divergences.slice(0, 30))}\n`);
      throw new Error(`CORE-F2: gate recusado; ${divergences.length} divergência(s) no caixa da obra.`);
    }
    process.stdout.write(
      `CORE-F2: ${Object.entries(applied.result || {}).map(([key, value]) => `${key}=${value}`).join(", ")}; 0 divergências.\n`,
    );
  }
} finally {
  await sql.end({ timeout:2 });
}
