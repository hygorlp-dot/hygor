import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import postgres from "postgres";
import { prepareMrcExpensePayables, targets } from "../migrations/026_mrc_despesas_dezembro_contas_pagar.mjs";
import { buildFinancialLedger, selectAccountsPayable } from "../src/domains/financeiro/ledger.js";
import { decodeAppData } from "../server/data-codec.js";
import { companySourceView } from "../server/company-source-view.js";
import { buildRequestedDreProjectionRows } from "../server/dre-projection.js";

const [direction, envFile, caFile] = process.argv.slice(2);
if (!["plan", "up", "down"].includes(direction) || !envFile || !caFile) {
  throw new Error("Uso: node scripts/mrc-despesas-dezembro-contas-pagar.mjs plan|up|down caminho-env caminho-ca");
}
const env = parseEnv(await readFile(envFile, "utf8"));
if (new URL(env.SUPABASE_URL).hostname !== "qylubfxunnpbbjnmgsdg.supabase.co" || !env.POSTGRES_URL_NON_POOLING) {
  throw new Error("A conexão precisa apontar para o projeto aprovado da MRC.");
}

const migration = direction === "plan" ? "" : await readFile(
  new URL(`../migrations/026_mrc_despesas_dezembro_contas_pagar.${direction}.sql`, import.meta.url), "utf8",
);
const sql = postgres(env.POSTGRES_URL_NON_POOLING, { max:1, prepare:false, ssl:{ ca:await readFile(caFile,"utf8"), rejectUnauthorized:true } });
try {
  const result = await sql.begin(direction === "plan" ? "isolation level repeatable read read only" : "isolation level serializable", async tx => {
    const [row] = direction === "plan"
      ? await tx`select value from company_app_data where company_id='mrc' and key='arced_ponto_v1'`
      : await tx`select value from company_app_data where company_id='mrc' and key='arced_ponto_v1' for update`;
    if (!row) throw new Error("Base da MRC não encontrada.");
    const prepared = prepareMrcExpensePayables(row.value, direction === "plan" ? "up" : direction);
    const before = buildFinancialLedger(decodeAppData(row.value));
    const after = buildFinancialLedger(decodeAppData(prepared.value));
    const relevant = ledger => JSON.stringify(ledger.events.filter(event => !event.effect.startsWith("payable_")));
    if (relevant(before) !== relevant(after)) throw new Error("A operação alteraria eventos fora das contas a pagar.");
    const ids = new Set(targets.map(row => row.id));
    const forTargets = ledger => selectAccountsPayable(ledger,{asOfDate:"2026-12-02"}).items
      .filter(item => ids.has(item.sourceId));
    const linked = forTargets(after);
    const linkedCents = linked.reduce((sum,item) => sum+item.balanceCents,0);
    if (direction !== "down" && (linked.length !== 3 || linkedCents !== 456000)) throw new Error("O saldo vinculado não fecha.");
    if (direction === "plan") {
      const appRows = await tx`select company_id,key,value,updated_at from company_app_data
        where company_id='mrc' and key<>'onedrive_auth_v1' and left(key,16)<>'arced_presence__'`;
      const original = companySourceView({company_app_data:appRows},"mrc");
      const simulation = companySourceView({company_app_data:appRows.map(item =>
        item.key === "arced_ponto_v1" ? {...item,value:prepared.value} : item)},"mrc");
      if (original.missingArchives.length || simulation.missingArchives.length) throw new Error("Custos arquivados ausentes.");
      const request = [{year:2026,month:11,scope:"empresa"},{year:2026,month:11,scope:"company_dre"}];
      const amounts = data => buildRequestedDreProjectionRows(data,request).map(({payload}) =>
        [payload.faturamento,payload.faturamentoTotal,payload.lucroBruto,payload.totalCustos,payload.entradasCaixa,payload.saidasCaixa,payload.saldoCaixa]);
      if (JSON.stringify(amounts(original.data)) !== JSON.stringify(amounts(simulation.data))) {
        throw new Error("A projeção de caixa ou DRE mudou na simulação.");
      }
    }
    if (direction !== "plan") {
      await tx`create temp table target_mrc_expense_payables (
        origin_type text, origin_id text, obra_id text, amount numeric, due_date date
      ) on commit drop`;
      await tx`insert into target_mrc_expense_payables ${tx(targets.map(item => ({
        origin_type:item.type, origin_id:item.id, obra_id:item.obraId, amount:item.cents/100, due_date:item.due,
      })))}`;
      await tx.unsafe(migration);
      if (prepared.changed) {
        await tx`update company_app_data set value=${tx.json(prepared.value)},updated_at=now()
          where company_id='mrc' and key='arced_ponto_v1'`;
        await tx`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,source,payload)
          values ('mrc','company_app_data','arced_ponto_v1',${direction === "up" ? "link_existing_expense_payables" : "unlink_existing_expense_payables"},
          'migration-026','Migração de dados 026','migration',${tx.json({ ids:[...ids], linkedCents })})`;
      }
    }
    return { direction, pendingChange:prepared.changed, linkedCents, payables:linked.length,
      positions:linked.map(item=>({sourceId:item.sourceId,workId:item.obraId,dueDate:item.dueDate,balanceCents:item.balanceCents})) };
  });
  console.log(JSON.stringify(result));
} finally {
  await sql.end({ timeout:2 });
}
