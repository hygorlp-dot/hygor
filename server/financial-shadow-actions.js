import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { buildLegacyFinancialFacts } from "./financial-shadow.js";
import { canGenerateMissingDre, missingDrePlan, buildMissingDreRows } from "./missing-dre-projections.js";
import { dreSourceRevision } from "./dre-projection.js";
import { loadCanonicalDre } from "./financial-dre-integration.js";

// Ações administrativas do motor financeiro: relatório e carga em sombra
// (FIN-002), migração das funções financeiras e geração das projeções de DRE
// que faltam. Saíram do api/data.js sem mudança de regra.
export const FINANCIAL_SHADOW_ACTIONS = new Set([
  "financial-shadow-report",
  "financial-shadow-migrate",
  "financial-dre-generate-missing",
  "financial-shadow-sync",
]);

const FINANCIAL_MIGRATIONS = [
  "001_sync_legacy_financial.up.sql",
  "002_financial_transactional_projection.up.sql",
  "003_accounting_period_enforcement.up.sql",
  "20261023144434_api_reconciliation_integrity.up.sql",
  "021_financial_reversal_status_integrity.up.sql",
  "008_skip_dre_snapshot_sync_on_write.up.sql",
  "20261023154632_dre_cash_allocations.up.sql",
  "022_closed_period_legacy_source_guard.up.sql",
];

const reply = (status, json) => ({ status, json });

export function createFinancialShadowHandler({
  db,
  currentCompany,
  relatorioSombraFinanceira,
  exigirCustosArquivados,
  projectionVersion,
  directUrl = () => process.env.POSTGRES_URL_NON_POOLING,
  openDirect = url => postgres(url, { ssl: "require", max: 1, connect_timeout: 20, idle_timeout: 5 }),
  migrationsDir = () => path.join(process.cwd(), "migrations"),
  fileExists = fs.existsSync,
  readFile = file => fs.readFileSync(file, "utf8"),
  loadCanonical = loadCanonicalDre,
}) {
  const report = async ({ usuario, atual }) => {
    if (usuario.role !== "admin") return reply(403, { error: "Apenas administradores homologam o motor financeiro." });
    try {
      const result = await relatorioSombraFinanceira(atual);
      return reply(200, { ...result, canGenerateMissingDre: canGenerateMissingDre(currentCompany(), usuario) });
    } catch (error) {
      if (/financial_shadow_runs|does not exist|schema cache/i.test(String(error?.message || ""))) {
        return reply(409, { error: "A migration FIN-002 ainda não foi aplicada. Execute migrations/001_sync_legacy_financial.up.sql." });
      }
      throw error;
    }
  };

  const migrate = async ({ usuario }) => {
    if (usuario.role !== "admin") return reply(403, { error: "Apenas administradores preparam o motor financeiro." });
    const url = directUrl();
    if (!url) return reply(503, { error: "A conexão direta do Supabase não está configurada na produção." });
    const migrationPaths = FINANCIAL_MIGRATIONS.map(file => path.join(migrationsDir(), file));
    if (migrationPaths.some(file => !fileExists(file))) return reply(500, { error: "As migrations financeiras versionadas não foram incluídas no deploy." });
    const sql = openDirect(url);
    try {
      for (const migrationPath of migrationPaths) await sql.unsafe(readFile(migrationPath));
      const [check] = await sql`
        select
          to_regclass('public.financial_shadow_runs') is not null as table_ok,
          exists(
            select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
            where n.nspname='public' and p.proname='financial_sync_legacy_facts'
          ) as function_ok,
          exists(
            select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
            where n.nspname='public' and p.proname='financial_save_with_sync'
          ) as projection_ok
      `;
      if (!check?.table_ok || !check?.function_ok || !check?.projection_ok) throw new Error("A validação pós-migração não encontrou os objetos esperados.");
      return reply(200, { ok: true, migration: "001-003_financial_engine", ...check });
    } catch (error) {
      console.error("Falha na migration FIN-002:", error.message);
      return reply(409, { error: "A migration FIN-002 foi revertida pela transação. Consulte os logs do servidor antes de repetir." });
    } finally { await sql.end({ timeout: 2 }); }
  };

  const generateMissing = async ({ usuario, atual, body, updatedAt, rowVersions, rowVersionsPontoObra }) => {
    const company = currentCompany();
    if (!canGenerateMissingDre(company, usuario)) return reply(403, { error: "A geração de projeções exige administrador da MRC sem restrição de obra." });
    const fonte = await exigirCustosArquivados(atual);
    const plan = missingDrePlan(fonte, body?.sourceIds);
    if (!plan) return reply(400, { error: "A lista de projeções é inválida. Atualize o relatório." });
    const existing = new Set();
    for (let offset = 0; offset < plan.length; offset += 40) {
      const { data, error } = await db.from("financial_events").select("source_id")
        .eq("company_id", company).eq("event_type", "dre_snapshot").eq("source_type", "dre_projection")
        .in("source_id", plan.slice(offset, offset + 40).map(row => row.sourceId));
      if (error) throw error;
      for (const row of data || []) existing.add(row.source_id);
    }
    const missing = plan.filter(row => !existing.has(row.sourceId));
    if (!missing.length) return reply(200, { ok: true, requested: plan.length, generated: 0 });
    const canonical = await loadCanonical(db, company);
    const sourceRevision = `${dreSourceRevision({ updatedAt, rowVersions, rowVersionsPontoObra })}|canonical:${canonical.revision}`;
    const rows = buildMissingDreRows({
      data: fonte, requests: missing, canonicalEvents: canonical.events, company, actor: usuario.id,
      sourceRevision, projectionVersion,
    });
    const { data: created, error } = await db.from("financial_events")
      .upsert(rows, { onConflict: "company_id,event_type,source_type,source_id", ignoreDuplicates: true }).select("source_id");
    if (error) throw error;
    return reply(200, { ok: true, requested: plan.length, generated: (created || []).length });
  };

  const sync = async ({ usuario, atual }) => {
    if (usuario.role !== "admin") return reply(403, { error: "Apenas administradores executam a carga financeira em sombra." });
    const fonteFinanceira = await exigirCustosArquivados(atual);
    const snapshot = buildLegacyFinancialFacts(fonteFinanceira);
    const url = directUrl();
    if (!url) return reply(503, { error: "A conexão direta do Supabase não está configurada." });
    const sql = openDirect(url);
    let result;
    try {
      const [row] = await sql`select financial_sync_legacy_facts(${currentCompany()},${usuario.id},${sql.json(snapshot)}) as result`;
      result = row.result;
    } catch (error) {
      console.error("Falha na carga financeira em sombra:", error.message);
      return reply(409, { error: /financial_sync_legacy_facts|does not exist/i.test(error.message)
        ? "A migration FIN-002 ainda não foi aplicada. Prepare o banco antes da carga."
        : "A carga foi recusada pelo banco e nenhuma ativação foi realizada." });
    } finally { await sql.end({ timeout: 2 }); }
    const shadow = await relatorioSombraFinanceira(atual);
    await db.from("data_quality_cases").update({ status: "resolved", resolved_at: new Date().toISOString() })
      .eq("company_id", currentCompany()).eq("category", "financial_shadow_divergence").eq("status", "open");
    if (shadow.divergencias.length) {
      const cases = shadow.divergencias.map(item => ({
        company_id: currentCompany(), category: "financial_shadow_divergence",
        severity: Math.abs(item.difference) >= 100 ? "high" : "medium", entity_type: item.scope === "empresa" ? "company" : "obra",
        entity_id: item.scope, details: item, status: "open",
      }));
      const { error: caseError } = await db.from("data_quality_cases").insert(cases);
      if (caseError) console.error("Falha ao registrar divergências da sombra:", caseError.message);
    }
    return reply(200, { ...shadow, sync: result });
  };

  const handlers = {
    "financial-shadow-report": report,
    "financial-shadow-migrate": migrate,
    "financial-dre-generate-missing": generateMissing,
    "financial-shadow-sync": sync,
  };
  return ({ action, ...context }) => handlers[action](context);
}
