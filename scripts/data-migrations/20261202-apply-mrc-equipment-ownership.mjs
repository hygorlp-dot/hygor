import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual, parseEnv } from 'node:util';
import postgres from 'postgres';
import { companySourceView } from '../../server/company-source-view.js';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { buildEquipmentRegistrySnapshot } from '../../server/equipment-registry-shadow.js';
import { canonicalDreEvents } from '../../server/financial-dre-integration.js';
import { buildRentalCounterpartCosts, counterpartCostsEqual } from '../../server/rental-cost-bridge.js';
import { checkMrcOwnershipDre, prepareMrcEquipmentOwnership } from './20261201-mrc-equipment-ownership.mjs';

const action = process.argv[2];
if (!['--plan', '--apply', '--verify'].includes(action)) throw Error('Use --plan, --apply ou --verify.');
const company = 'mrc';
const core = 'arced_ponto_v1';
const equipmentKey = core + '__equipamentos';
const revision = '20261202-mrc-equipment-ownership';
const auditAction = 'mrc_equipment_ownership_applied';
const actor = 'system:authorized-ownership-migration';
const hy = 'e9jbl0l6ybsa';
const gu = 'ommg3do6ycsg';

const env = parseEnv(fs.readFileSync(process.env.MRC_MIGRATION_ENV || 'C:/dev/repositorio-mrc/.env.local', 'utf8'));
const connection = new URL(env.POSTGRES_URL_NON_POOLING);
if (!connection.username.endsWith('qylubfxunnpbbjnmgsdg') ||
    new URL(env.SUPABASE_URL).hostname !== 'qylubfxunnpbbjnmgsdg.supabase.co') throw Error('Destino inesperado.');
const ca = fs.readFileSync(process.env.MRC_MIGRATION_CA || 'C:/dev/marcell-local-review/company-isolation-20261118/supabase-prod-ca-2021.crt', 'utf8');
const db = postgres(connection.toString(), {max:1, prepare:false, connect_timeout:15, ssl:{ca,rejectUnauthorized:true}});

const sorted = value => Array.isArray(value) ? value.map(sorted) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key,sorted(value[key])])) : value;
const digest = value => createHash('sha256').update(JSON.stringify(sorted(value))).digest('hex');
const unchanged = (data, raw, native, protectedIds) => ({
  invoices: digest([data.rentalInvoices, data.rentalInvoiceReceipts, raw.rentalInvoices, raw.rentalInvoiceReceipts]),
  bank: digest([data.transacoes, data.extratos, data.payments, data.reconciliationLinks, native.banks, native.settlements]),
  closings: digest([data.fechamentosFinanceiros, native.closings]),
  gustavo: digest([data.equipamentos.filter(x=>protectedIds.includes(x.proprietarioId)),
    (data.equipmentUnits || []).filter(x=>protectedIds.includes(x.ownerId)),
    native.equipment.filter(x=>protectedIds.includes(x.owner_id))]),
});
const resolveOwners = data => {
  const owners = data.proprietariosEquip || [];
  if (owners.find(x=>x.id===hy)?.nome !== 'HYGOR MARCELL FREITAS LIMA' ||
      owners.find(x=>x.id===gu)?.nome !== 'GUSTAVO HENRIQUE DO NASCIMENTO FREITAS') throw Error('Cadastro dos proprietários divergiu.');
  const arcd = owners.filter(x=>/^ARCD(?: CONSTRUTECH(?: LTDA?)?)?$/i.test(String(x.nome||'').trim()));
  if (arcd.length > 1) throw Error('Mais de um proprietário ARCD cadastrado.');
  const unknown = data.equipamentos.filter(x=>x.proprietarioId && ![hy,gu,...arcd.map(x=>x.id)].includes(x.proprietarioId));
  if (unknown.length) throw Error('Há equipamentos com vínculo de titularidade fora do plano conferido.');
  return {transferOwnerIds:[hy,...arcd.map(x=>x.id)],protectedOwnerIds:[gu],arcdOwners:arcd.length};
};

async function read(sql, locking = false) {
  if(locking){
    await sql`select pg_advisory_xact_lock(hashtext(${revision}))`;
    const locks = await sql`select key from company_app_data where company_id=${company} and key in (${core},${equipmentKey}) order by key for update`;
    if (locks.length !== 2) throw Error('Linhas da MRC não encontradas para gravar.');
  }
  const rows = await sql`select key,company_id,value,updated_at from company_app_data where company_id=${company} and key like 'arced_ponto_v1%' order by key`;
  const {data,missingArchives} = companySourceView({company_app_data:rows},company);
  const raw = decodeAppData(rows.find(x=>x.key===equipmentKey)?.value);
  if (missingArchives.length || !isDeepStrictEqual(data.equipamentos,raw.equipamentos) ||
      !isDeepStrictEqual(data.equipmentUnits,raw.equipmentUnits)) throw Error('A linha da frota não representa a fonte atual.');
  const titles = await sql`select id,origin_type,obra_id,direction,competence,due_date,created_at,original_amount,status,metadata from financial_titles where company_id=${company} order by id`;
  const settlements = await sql`select id,title_id,bank_transaction_id,amount,settlement_date,status from settlements where company_id=${company} order by id`;
  const banks = await sql`select id,amount,status,metadata from bank_transactions where company_id=${company} order by id`;
  const closings = await sql`select to_jsonb(p) value from accounting_periods p where company_id=${company} order by starts_on,id`;
  const equipment = await sql`select id,owner_id,source_version,source_hash,payload from core_equipment where company_id=${company} and archived_at is null order by id`;
  const [proof] = await sql`select after_snapshot from audit_events where company_id=${company} and aggregate_id=${revision} and action=${auditAction}`;
  return {data,raw,native:{equipment,banks,settlements,closings},events:canonicalDreEvents({titles,settlements,banks}).events,proof:proof?.after_snapshot};
}

function plan(state) {
  const owners = resolveOwners(state.data);
  const p = prepareMrcEquipmentOwnership(state.data,{companyId:company,...owners,at:new Date().toISOString()});
  const dre = checkMrcOwnershipDre(state.data,p.after,state.events);
  if (dre.after.rentalRevenue !== 3868 || dre.after.repasses !== 0) throw Error('A prévia não confirma receita de R$ 3.868 e repasse de R$ 0.');
  if (!counterpartCostsEqual(buildRentalCounterpartCosts(state.data,company),buildRentalCounterpartCosts(p.after,company)))
    throw Error('A correção afetaria os custos de obras da ARCD.');
  return {...p,dre,owners};
}

function verify(state, proof) {
  if (!proof) throw Error('Migração ainda sem registro de aplicação.');
  const next = plan(state);
  if (next.changes.length || !isDeepStrictEqual(unchanged(state.data,state.raw,state.native,next.owners.protectedOwnerIds),proof.preserved))
    throw Error('A releitura não confirma os dados que deveriam permanecer íntegros.');
  for (const change of proof.changes) {
    const native = state.native.equipment.find(x=>x.id===change.id);
    if (change.collection==='equipamentos' &&
        (native?.owner_id!==null || native?.payload?.proprietarioId!=='' || native.source_version!==change.expectedVersion+1))
      throw Error('Cadastro nativo diverge da titularidade aprovada.');
  }
  return {revision, counts:proof.counts, november:next.dre.after, closedSnapshots:next.dre.closedMonths,
    protectedEquipment:state.data.equipamentos.filter(x=>x.proprietarioId===gu).length, verified:true};
}

async function apply(sql) {
  const before=await read(sql,true);
  if (before.proof) return verify(before,before.proof);
  const p=plan(before);
  if (!p.changes.length || p.dre.novemberClosed) throw Error('Não há lote aplicável ou novembro está fechado.');
  const raw={...before.raw,equipamentos:p.after.equipamentos,
    ...(Array.isArray(p.after.equipmentUnits)&&{equipmentUnits:p.after.equipmentUnits})};
  const preserved=unchanged(before.data,before.raw,before.native,p.owners.protectedOwnerIds);
  const projection=new Map(buildEquipmentRegistrySnapshot(p.after).equipment.map(x=>[x.id,x]));
  const equipmentChanges=p.changes.filter(x=>x.collection==='equipamentos');
  for (const change of equipmentChanges) {
    const next=projection.get(change.id);
    if (!next) throw Error('Equipamento ausente na projeção.');
    const update=await sql`update core_equipment set owner_id=null,source_version=${next.sourceVersion},
      source_hash=${next.sourceHash},payload=${sql.json(next.payload)},synced_at=clock_timestamp()
      where company_id=${company} and id=${change.id} and owner_id=${change.previousOwnerId}
      and source_version=${change.expectedVersion} and archived_at is null returning id`;
    if (update.length!==1) throw Error('Versão ou titularidade mudou na projeção nativa.');
  }
  const update=await sql`update company_app_data set value=${sql.json(encodeAppData(raw))},updated_at=clock_timestamp()
    where company_id=${company} and key=${equipmentKey} returning key`;
  if (update.length!==1) throw Error('Linha da frota não atualizada.');
  // Guarda a preimagem dos vínculos para uma eventual migração de reversão versionada.
  const proof={counts:{equipment:equipmentChanges.length,units:p.changes.length-equipmentChanges.length,arcdOwners:p.owners.arcdOwners},
    changes:p.changes,preserved,before:p.dre.before,after:p.dre.after};
  const reread=await read(sql);
  const verified=verify(reread,proof);
  await sql`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,after_snapshot,source)
    values(${company},'equipment_ownership',${revision},${auditAction},${actor},${sql.json(proof)},${'versioned-data-migration/20261202'})`;
  return verified;
}

try {
  const result = action==='--apply'
    ? await db.begin('isolation level repeatable read',async sql=>{
        await sql`set local lock_timeout = '4s'`;
        return apply(sql);
      })
    : await db.begin('isolation level repeatable read read only',async sql=>{
        const current=await read(sql);
        if(action==='--verify' || current.proof) return verify(current,current.proof);
        const p=plan(current);
        return {revision,owners:p.owners.arcdOwners,changes:p.changes.reduce((acc,x)=>({...acc,[x.collection]:(acc[x.collection]||0)+1}),{}),dre:p.dre};
      });
  console.log(JSON.stringify(result,null,2));
} catch(error) {
  console.error(error.code || error.name, error.message.split('\n')[0]);
  process.exitCode=1;
} finally {
  await db.end();
}
