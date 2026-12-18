import fs from "node:fs";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { decodeAppData } from "../server/data-codec.js";
import { DOMAIN_ROW, mergeDomainRows } from "../server/domain-row-routing.js";
import {
  buildEquipmentRegistrySnapshot,
  externalArchiveBlocker,
  EQUIPMENT_REGISTRY_MIGRATIONS,
  compareEquipmentRegistrySnapshot,
} from "../server/equipment-registry-shadow.js";

if (process.env.VERCEL_ENV !== "production") {
  process.stdout.write("CORE-002: ambiente não produtivo; migration automática ignorada.\n");
  process.exit(0);
}

const required=["POSTGRES_URL_NON_POOLING","SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY"];
const missing=required.filter(name => !process.env[name]);
if (missing.length) {
  throw new Error(`CORE-002: variáveis ausentes: ${missing.join(", ")}.`);
}

const company=process.env.COMPANY_ID || "arcd";
const key="arced_ponto_v1";
// Achado de 24/08/2026: os campos de equipamento (equipamentos,
// locacoesEquip, manutencoesEquip, proprietariosEquip, etc.) já saem da
// linha core desde a Fase 1 de separação de linhas (server/domain-row-
// routing.js, DOMAIN_ROW.EQUIPAMENTOS) - vivem em `${key}__equipamentos`.
// Ler só a linha core (como o CORE-001 faz, correto lá porque obras/
// employees/fornecedores/terceirizados NUNCA saem da core) projetaria
// sempre um snapshot vazio aqui. Mescla as duas linhas, mesmo padrão de
// mergeDomainRows/lerLinha() em api/data.js.
const equipamentosKey=`${key}__equipamentos`;
const actor="system:production-deploy";
const sql=postgres(process.env.POSTGRES_URL_NON_POOLING, {
  ssl:"require", max:1, connect_timeout:20, idle_timeout:5,
});
const db=createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth:{ persistSession:false, autoRefreshToken:false },
});

try {
  // 009 + 030 numa só transação: a função nunca fica na versão antiga entre
  // as duas, e o lock_timeout evita que o ALTER enfileire leituras atrás dele.
  await sql.begin(async tx => {
    await tx`set local lock_timeout='5s'`;
    for (const nome of EQUIPMENT_REGISTRY_MIGRATIONS) {
      await tx.unsafe(fs.readFileSync(new URL(`../migrations/${nome}`, import.meta.url), "utf8"));
    }
  });
  const [{ data:row, error:loadError }, { data:equipamentosRow, error:equipamentosError }]=await Promise.all([
    db.from("company_app_data").select("value")
      .eq("company_id", company).eq("key", key).maybeSingle(),
    db.from("company_app_data").select("value")
      .eq("company_id", company).eq("key", equipamentosKey).maybeSingle(),
  ]);
  if (loadError) throw loadError;
  if (equipamentosError) throw equipamentosError;
  if (!row?.value) {
    process.stdout.write("CORE-002: migration aplicada; não há dataset legado para projetar.\n");
    process.exitCode=0;
  } else {
    const corePayload=decodeAppData(row.value);
    const legacy=equipamentosRow?.value
      ? mergeDomainRows(corePayload, { [DOMAIN_ROW.EQUIPAMENTOS]: decodeAppData(equipamentosRow.value) })
      : corePayload;
    const snapshot=buildEquipmentRegistrySnapshot(legacy, { companyId:company });
    // A função da 030 arquiva o que falta no snapshot: antes de chamá-la, confere
    // que nenhuma locação/manutenção ativa em local de cliente seria arquivada.
    const externasAtivas=await sql`
      select id from public.core_equipment_allocations
       where company_id=${company} and external_site_id is not null and archived_at is null
      union all
      select id from public.core_equipment_maintenance_events
       where company_id=${company} and external_site_id is not null and archived_at is null
    `;
    const bloqueio=externalArchiveBlocker(externasAtivas.map(row => row.id), snapshot);
    // Pula só a sincronização: as migrations já foram aplicadas e os passos
    // seguintes do prebuild (inclusive a 019) continuam rodando.
    if (bloqueio) {
      process.stdout.write(`${bloqueio}\n`);
    } else {
    const [syncRow]=await sql`
      select public.equipment_registry_sync_legacy(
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
    const [equipment, owners, allocations, maintenanceEvents, externalSites]=await Promise.all([
      all("core_equipment","id,source_hash,archived_at"),
      all("core_equipment_owners","id,source_hash,archived_at"),
      all("core_equipment_allocations","id,source_hash,archived_at"),
      all("core_equipment_maintenance_events","id,source_hash,archived_at"),
      all("equipment_rental_client_sites","id,source_hash,archived_at"),
    ]);
    const divergences=compareEquipmentRegistrySnapshot(snapshot, {
      equipment, owners, allocations, maintenanceEvents, externalSites,
    });
    if (divergences.length) {
      process.stderr.write(`CORE-002 detalhes: ${JSON.stringify(divergences.slice(0, 30))}\n`);
      throw new Error(`CORE-002: gate recusado; ${divergences.length} divergência(s) de equipamento.`);
    }
    process.stdout.write(
      `CORE-002: ${Object.entries(syncRow.result || {}).filter(([key]) => key !== "schemaVersion")
        .map(([key, value]) => `${key}=${value}`).join(", ")}; 0 divergências.\n`,
    );
    }
  }
} finally {
  await sql.end({ timeout:2 });
}
