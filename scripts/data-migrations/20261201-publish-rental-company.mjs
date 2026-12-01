// Ferramenta de release versionada. Credenciais nunca são impressas.
// --plan DIR | --schema BACKUP_DIR | --apply DIR BACKUP_DIR DEPLOYED_SHA | --verify DIR
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {parseEnv} from 'node:util';
import {spawnSync} from 'node:child_process';
import postgres from 'postgres';
import {companySourceView} from '../../server/company-source-view.js';
import {planActiveRentalCompanyCutover,RENTAL_CUTOVER_ID,rentalCompanyCutoverRows} from '../../server/rental-company-cutover.js';
import {rentalTransferDigest} from '../../server/rental-company-transfer.js';
import {buildEquipmentRegistrySnapshot,compareEquipmentRegistrySnapshot} from '../../server/equipment-registry-shadow.js';
import {buildRentalCounterpartCosts,counterpartCostsEqual} from '../../server/rental-cost-bridge.js';
import {createBackupBundle,verifyBackupBundle} from '../../server/backup.js';

const [mode,output,backupDir,deployedSha]=process.argv.slice(2);
if(!['--plan','--schema','--apply','--verify','--rollback'].includes(mode)||!output)throw Error('Modo ou diretório ausente.');
const root=path.resolve(import.meta.dirname,'../..');
const env={...parseEnv(fs.existsSync('C:/dev/repositorio-mrc/.env')?fs.readFileSync('C:/dev/repositorio-mrc/.env','utf8'):''),...parseEnv(fs.readFileSync('C:/dev/repositorio-mrc/.env.local','utf8'))};
const uri=new URL(env.POSTGRES_URL_NON_POOLING);
if(!uri.username.endsWith('qylubfxunnpbbjnmgsdg')||new URL(env.SUPABASE_URL).hostname!=='qylubfxunnpbbjnmgsdg.supabase.co')throw Error('Destino de banco inesperado.');
const ca=fs.readFileSync('C:/dev/marcell-local-review/company-isolation-20261118/supabase-prod-ca-2021.crt','utf8');
const db=postgres(uri.toString(),{max:1,prepare:false,ssl:{ca,rejectUnauthorized:true},connect_timeout:20,onnotice:()=>{}});
const core='arced_ponto_v1',equip=core+'__equipamentos';
const writeJson=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2),{flag:'wx',mode:0o600});

function requireRecovery(dir){
 const proof=JSON.parse(fs.readFileSync(path.join(dir,'restore-verification.json'),'utf8'));
 if(!proof.passed||!proof.allTablesMatch||!proof.rolesRestored||!proof.storage?.allDecryptedHashesMatch)throw Error('Backup integral sem prova de recuperação.');
 if(Date.now()-Date.parse(proof.at)>24*60*60*1000)throw Error('Atualize o backup e seu teste de recuperação.');
}
function recoveryKey(dir){
 const wrapped=fs.readFileSync(path.join(dir,'backup-key.dpapi'));
 const script="Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); $e=[Text.Encoding]::UTF8.GetBytes('MARCELL integral backup 20261119'); $p=[Security.Cryptography.ProtectedData]::Unprotect($b,$e,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($p))";
 const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{input:wrapped.toString('base64'),encoding:'utf8',windowsHide:true});
 if(r.status!==0)throw Error('Não foi possível abrir a chave local de recuperação.');
 return Buffer.from(r.stdout.trim(),'base64');
}
async function read(sql,locked=false){
 if(locked)for(const company of ['mrc','arcd'])for(const key of [core,equip]){
  const rows=await sql`select key from company_app_data where company_id=${company} and key=${key} for update`;
  if(rows.length!==1)throw Error('Uma linha necessária ao corte está ausente.');
 }
 const rows=await sql`select company_id,key,value,updated_at from company_app_data where company_id in ('arcd','mrc') and key<>'onedrive_auth_v1'`;
 const views=Object.fromEntries(['arcd','mrc'].map(company=>{
  const view=companySourceView({company_app_data:rows},company);if(view.missingArchives.length)throw Error('Fonte de arquivo financeiro incompleta.');return [company,view.data];
 }));
 return {rows,views};
}
async function nativeSnapshot(sql,company,data){
 const snapshot=buildEquipmentRegistrySnapshot(data);
 await sql`select equipment_registry_sync_legacy(${company},'system:rental-company-transfer',${sql.json(snapshot)}::jsonb)`;
 const canonical={};
 for(const [key,table]of Object.entries({equipment:'core_equipment',owners:'core_equipment_owners',allocations:'core_equipment_allocations',maintenanceEvents:'core_equipment_maintenance_events',externalSites:'equipment_rental_client_sites'})){
  canonical[key]=await sql.unsafe(`select * from public.${table} where company_id=$1`,[company]);
 }
 if(compareEquipmentRegistrySnapshot(snapshot,canonical).length)throw Error('A projeção nativa divergiu do domínio transferido.');
}
async function verify(sql){
 const s=await read(sql);
 if(s.views.mrc.rentalCompanyTransfer?.id!==RENTAL_CUTOVER_ID||s.views.arcd.rentalCompanyTransfer?.role!=='source')throw Error('Corte ainda não aplicado.');
 if((s.views.arcd.equipamentos||[]).length||(s.views.arcd.locacoesEquip||[]).length)throw Error('Há frota operacional remanescente na ARCD.');
 const expected=buildRentalCounterpartCosts(s.views.mrc,'mrc');
 if(!counterpartCostsEqual(expected,(s.views.arcd.equipmentRentalCostFacts||[]).filter(f=>f.sourceCompanyId==='mrc')))throw Error('Custo da empresa recebedora está desatualizado.');
 return {passed:true,id:RENTAL_CUTOVER_ID,equipment:s.views.mrc.equipamentos.length,rentals:s.views.mrc.locacoesEquip.length,maintenance:s.views.mrc.manutencoesEquip.length,clientSites:s.views.mrc.rentalClientSites.length,costFacts:expected.length,rowDigests:s.rows.filter(row=>[core,equip].includes(row.key)).map(row=>({company:row.company_id,key:row.key,digest:rentalTransferDigest(row.value)}))};
}
try{
 if(mode==='--schema'){
  requireRecovery(output);
  await db.begin(async sql=>{
   await sql.unsafe(fs.readFileSync(path.join(root,'migrations/025_rental_external_sites.up.sql'),'utf8'));
   await sql.unsafe(fs.readFileSync(path.join(root,'migrations/019_fechar_acesso_publico.up.sql'),'utf8'));
  });
  console.log(JSON.stringify({schemaApplied:true,dataTransferred:false}));
 }else if(mode==='--plan'){
  const snapshot=await db.begin('read only',sql=>read(sql));
  const plan=planActiveRentalCompanyCutover(snapshot.views.arcd,snapshot.views.mrc);
  fs.mkdirSync(output,{recursive:false});
  const backupPath=process.env.RENTAL_RECOVERY_DIR||env.RENTAL_RECOVERY_DIR;
  if(!backupPath)throw Error('Informe RENTAL_RECOVERY_DIR para criptografar o plano e a recuperação.');
  const key=recoveryKey(backupPath);
  try{
   const images=snapshot.rows.filter(row=>[core,equip].includes(row.key));
   const bundle=createBackupBundle({companyId:'rental-cutover',rows:images.map(row=>({key:`${row.company_id}/${row.key}`,value:row})),key});
   verifyBackupBundle({body:bundle.body,key,manifest:bundle.manifest,expectedCompanyId:'rental-cutover'});
   fs.writeFileSync(path.join(output,'before.encrypted'),bundle.body,{flag:'wx',mode:0o600});writeJson(path.join(output,'before-manifest.json'),bundle.manifest);
   writeJson(path.join(output,'plan.json'),{...plan.report,createdAt:new Date().toISOString(),expectedRows:images.map(row=>({company:row.company_id,key:row.key,digest:rentalTransferDigest(row.value)}))});
  }finally{key.fill(0);}
  console.log(JSON.stringify({planned:true,counts:plan.report.counts,workChecks:plan.report.workChecks,encryptedRecovery:true}));
 }else if(mode==='--apply'){
  requireRecovery(backupDir);
  const sha=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).stdout.trim();
  if(!/^[0-9a-f]{40}$/.test(deployedSha||'')||sha!==deployedSha)throw Error('O commit implantado deve coincidir com o código desta migração.');
  const approved=JSON.parse(fs.readFileSync(path.join(output,'plan.json'),'utf8'));
  const result=await db.begin(async sql=>{
   const current=await read(sql,true);
   for(const expected of approved.expectedRows){const row=current.rows.find(r=>r.company_id===expected.company&&r.key===expected.key);if(!row||rentalTransferDigest(row.value)!==expected.digest)throw Error('A base mudou desde a preparação. Gere novo plano.');}
   const plan=planActiveRentalCompanyCutover(current.views.arcd,current.views.mrc);
   for(const row of rentalCompanyCutoverRows(current.rows,plan))await sql`update company_app_data set value=${sql.json(row.value)}::jsonb,updated_at=clock_timestamp() where company_id=${row.company_id} and key=${row.key}`;
   for(const company of ['mrc','arcd'])await nativeSnapshot(sql,company,plan.after[company]);
   await sql`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,after_snapshot,source) values('mrc','rental_company_transfer',${RENTAL_CUTOVER_ID},'rental_company_transfer_applied','system:authorized-release',${sql.json({releaseSha:sha,counts:plan.report.counts,workChecks:plan.report.workChecks})}::jsonb,'versioned-data-migration/20261201')`;
   return verify(sql);
  });
  writeJson(path.join(output,'application-proof.json'),{...result,at:new Date().toISOString(),deployedSha});console.log(JSON.stringify(result));
 }else if(mode==='--verify'){
  console.log(JSON.stringify(await db.begin('read only',verify)));
 }else{
  requireRecovery(backupDir);
  const proof=JSON.parse(fs.readFileSync(path.join(output,'application-proof.json'),'utf8'));
  const key=recoveryKey(backupDir);let rows;
  try{
   const body=fs.readFileSync(path.join(output,'before.encrypted')),manifest=JSON.parse(fs.readFileSync(path.join(output,'before-manifest.json'),'utf8'));
   verifyBackupBundle({body,key,manifest,expectedCompanyId:'rental-cutover'});
   const offset=Buffer.byteLength('ARCD-BACKUP-1\n'),decipher=crypto.createDecipheriv('aes-256-gcm',key,body.subarray(offset,offset+12));
   decipher.setAuthTag(body.subarray(offset+12,offset+28));
   rows=JSON.parse(gunzipSync(Buffer.concat([decipher.update(body.subarray(offset+28)),decipher.final()])).toString('utf8')).records.map(record=>record.value);
  }finally{key.fill(0);}
  await db.begin(async sql=>{
   const current=await read(sql,true);
   for(const expected of proof.rowDigests){const row=current.rows.find(r=>r.company_id===expected.company&&r.key===expected.key);if(!row||rentalTransferDigest(row.value)!==expected.digest)throw Error('Há gravações posteriores ao corte. O rollback automático foi bloqueado.');}
   for(const row of rows)await sql`update company_app_data set value=${sql.json(row.value)}::jsonb,updated_at=clock_timestamp() where company_id=${row.company_id} and key=${row.key}`;
   const previous=await read(sql);
   for(const company of ['mrc','arcd'])await nativeSnapshot(sql,company,previous.views[company]);
   await sql`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,source) values('mrc','rental_company_transfer',${RENTAL_CUTOVER_ID},'rental_company_transfer_rolled_back','system:authorized-recovery','versioned-data-migration/20261201')`;
  });
  writeJson(path.join(output,'rollback-proof.json'),{at:new Date().toISOString(),passed:true});console.log(JSON.stringify({rollbackCompleted:true}));
 }
}catch(error){console.error(JSON.stringify({passed:false,code:error.code||'RENTAL_CUTOVER_FAILED',message:error.message?.includes(uri.password)?'Falha de conexão (credencial omitida).':error.message}));process.exitCode=1;}
finally{await db.end({timeout:2});}
