import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { gunzipSync } from "node:zlib";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import postgres from "postgres";
import { companySourceView } from "../../server/company-source-view.js";
import { decodeAppData, encodeAppData } from "../../server/data-codec.js";
import { createBackupBundle, verifyBackupBundle } from "../../server/backup.js";
import { planNovemberRentalRelease, NOVEMBER_RELEASE_ID } from "../../server/rental-november-release.js";
import { buildLegacyFinancialFacts } from "../../server/financial-shadow.js";
import { rentalOperationalView } from "../../src/domains/equipamentos/rental-archive.js";

const [mode, dir, recovery, deployedSha] = process.argv.slice(2);
if (!["--plan", "--apply", "--verify", "--rollback"].includes(mode) || !dir || !recovery) throw Error("Informe modo, diretório e backup com restauração validada.");
const root = path.resolve(import.meta.dirname, "../..");
const env = parseEnv(fs.readFileSync("C:/dev/repositorio-mrc/.env.local", "utf8"));
const uri = new URL(env.POSTGRES_URL_NON_POOLING);
if (!uri.username.endsWith("qylubfxunnpbbjnmgsdg") || new URL(env.SUPABASE_URL).hostname !== "qylubfxunnpbbjnmgsdg.supabase.co") throw Error("Destino inesperado.");
const ca = fs.readFileSync("C:/dev/marcell-local-review/company-isolation-20261118/supabase-prod-ca-2021.crt", "utf8");
const sql = postgres(uri.toString(), { max: 1, prepare: false, ssl: { ca, rejectUnauthorized: true }, connect_timeout: 15 });
const core = "arced_ponto_v1", equip = core + "__equipamentos";
const keys = [["mrc", core], ["mrc", equip], ["arcd", core]];
const name = (company, key) => company + "/" + key;
const pick = (data, fields) => Object.fromEntries(fields.map(field => [field, data[field]]));
const digest = value => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
const readFile = file => JSON.parse(fs.readFileSync(path.join(dir,file),"utf8"));
const save = (file, value) => fs.writeFileSync(path.join(dir,file), JSON.stringify(value,null,2), { flag:"wx", mode:0o600 });

function recoveryKey() {
  const proof = JSON.parse(fs.readFileSync(path.join(recovery,"restore-verification.json"),"utf8"));
  if (!proof.passed || !proof.allTablesMatch || !proof.storage?.allDecryptedHashesMatch ||
    Date.now() - Date.parse(proof.at) > 86400000) throw Error("A restauração integral não está validada para esta aplicação.");
  const wrapped = fs.readFileSync(path.join(recovery,"backup-key.dpapi"));
  const command = "Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); $e=[Text.Encoding]::UTF8.GetBytes('MARCELL integral backup 20261119'); $p=[Security.Cryptography.ProtectedData]::Unprotect($b,$e,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($p))";
  const result = spawnSync("powershell.exe", ["-NoProfile","-NonInteractive","-Command",command], { input:wrapped.toString("base64"), encoding:"utf8", windowsHide:true });
  if (result.status !== 0) throw Error("Não foi possível abrir a chave local.");
  return Buffer.from(result.stdout.trim(),"base64");
}

async function read(tx, lock = false) {
  if (lock) for (const [company,key] of keys) {
    if ((await tx`select 1 from company_app_data where company_id=${company} and key=${key} for update`).length !== 1) throw Error("Linha operacional ausente.");
  }
  const rows = await tx`select company_id,key,value,updated_at from company_app_data where company_id in ('mrc','arcd') and key<>'onedrive_auth_v1' and left(key,16)<>'arced_presence__'`;
  const views = Object.fromEntries(["mrc","arcd"].map(company => {
    const view = companySourceView({company_app_data:rows}, company);
    if (view.missingArchives.length) throw Error("Fonte financeira incompleta.");
    return [company,view.data];
  }));
  const images = Object.fromEntries(keys.map(([company,key]) => {
    const row = rows.find(item => item.company_id===company && item.key===key);
    if (!row) throw Error("Linha necessária ausente.");
    return [name(company,key),row.value];
  }));
  return { views, images };
}

function unpack(key) {
  const manifest=readFile("before-manifest.json"), body=fs.readFileSync(path.join(dir,"before.encrypted"));
  verifyBackupBundle({body,key,manifest,expectedCompanyId:NOVEMBER_RELEASE_ID});
  const offset=Buffer.byteLength("ARCD-BACKUP-1\n");
  const decipher=crypto.createDecipheriv("aes-256-gcm",key,body.subarray(offset,offset+12));
  decipher.setAuthTag(body.subarray(offset+12,offset+28));
  return Object.fromEntries(JSON.parse(gunzipSync(Buffer.concat([decipher.update(body.subarray(offset+28)),decipher.final()]))).records.map(row=>[row.key,row.value]));
}

const hashes = images => Object.fromEntries(Object.entries(images).map(([key,value]) => [key,digest(value)]));

async function nativeTarget(tx, paymentId) {
  const [title]=await tx`select id,original_amount,status,version,metadata from financial_titles where company_id='mrc' and origin_type='recebimento_avulso' and origin_id=${paymentId}`;
  const [event]=await tx`select id,payload from financial_events where company_id='mrc' and source_type='recebimento_avulso' and source_id=${paymentId} and event_type='revenue_recognized'`;
  const [link]=await tx`select canonical_id,record_hash from legacy_record_links where company_id='mrc' and legacy_type='recebimento_avulso' and legacy_id=${paymentId}`;
  const [journal]=await tx`select count(*)::int n from journal_entries where company_id='mrc' and event_id=${event?.id||null}`;
  return {title:title||null,event:event||null,link:link||null,journalCount:journal.n};
}

async function assertPeriodOpen(tx) {
  const [{ closed }] = await tx`select exists(select 1 from accounting_periods
    where company_id='mrc' and status='closed'
      and starts_on <= date '2026-12-01' and ends_on >= date '2026-11-01') as closed`;
  if (closed) throw Error("A baixa alcança um período contábil encerrado na MRC.");
}

async function assertBankAvailable(tx, creditId, lock = false) {
  const bankRows = lock
    ? await tx`select id from bank_transactions where company_id='mrc' and metadata->>'legacyId'=${creditId} for update`
    : await tx`select id from bank_transactions where company_id='mrc' and metadata->>'legacyId'=${creditId}`;
  if (creditId === "mt7l9lt5xrta" || bankRows.length > 1) throw Error("O movimento nativo exige conferência.");
  if (!bankRows.length) return;
  const [{ managed }] = await tx`select exists(
    select 1 from financial_dre_allocations where company_id='mrc' and bank_transaction_id=${bankRows[0].id} and status='active'
    union all
    select 1 from reconciliation_links l join settlements s on s.id=l.settlement_id
    where l.company_id='mrc' and l.bank_transaction_id=${bankRows[0].id} and l.status='active'
      and coalesce(s.metadata->>'legacyId','')=''
  ) as managed`;
  if (managed) throw Error("Movimento já gerido pelo DRE ou pela API financeira.");
}

function assertNativeBefore(native) {
  if(!native.title||native.title.metadata?.category!=="billed"||Number(native.title.original_amount)!==2368||
    !native.event||native.event.payload?.active!==true||Number(native.event.payload.amount)!==2368||
    native.event.payload.titleId!==native.title.id||native.link?.canonical_id!==native.title.id||native.journalCount) {
    throw Error("O registro nativo da receita exige conferência adicional.");
  }
}

async function reconcileNative(tx, plan, native) {
  assertNativeBefore(native);
  const fact=buildLegacyFinancialFacts(plan.mrc,{includeDreSnapshots:false}).facts.find(row=>
    row.legacyType==="recebimento_avulso"&&row.legacyId===plan.paymentId);
  if(!fact||fact.category!=="received"||Number(fact.recognizedAmount)!==0)throw Error("A classificação desejada não corresponde ao razão.");
  const metadata={...native.title.metadata,...fact.metadata,category:fact.category};
  await tx`update financial_titles set metadata=${tx.json(metadata)}::jsonb,version=version+1 where company_id='mrc' and id=${native.title.id}`;
  await tx`update financial_events set payload=payload||'{"active":false}'::jsonb where company_id='mrc' and id=${native.event.id}`;
  await tx`update legacy_record_links set record_hash=md5(${tx.json(fact)}::jsonb::text) where company_id='mrc' and legacy_type='recebimento_avulso' and legacy_id=${plan.paymentId}`;
  const after=await nativeTarget(tx,plan.paymentId);
  if(after.title?.metadata?.category!=="received"||after.event?.payload?.active!==false||
    after.title.original_amount!==native.title.original_amount||after.title.status!==native.title.status)throw Error("O título e a receita nativa não foram preservados corretamente.");
  return after;
}

async function restoreNative(tx,paymentId,native) {
  await tx`update financial_titles set metadata=${tx.json(native.title.metadata)}::jsonb,version=${native.title.version} where company_id='mrc' and id=${native.title.id}`;
  await tx`update financial_events set payload=${tx.json(native.event.payload)}::jsonb where company_id='mrc' and id=${native.event.id}`;
  await tx`update legacy_record_links set record_hash=${native.link.record_hash} where company_id='mrc' and legacy_type='recebimento_avulso' and legacy_id=${paymentId}`;
  if(!isDeepStrictEqual(await nativeTarget(tx,paymentId),native))throw Error("O retorno nativo divergiu.");
}

function slices(before, plan) {
  const patch = [
    pick(plan.mrc,["payments","transacoes","historicoConc","rentalArchivedIds"]),
    pick(plan.mrc,["rentalChargeItems","rentalInvoices","rentalInvoiceReceipts"]),
    pick(plan.arcd,["rentalHistoryConsultation"]),
  ];
  return Object.fromEntries(keys.map(([company,key],index) => {
    const id=name(company,key);
    return [id,encodeAppData({...decodeAppData(before.images[id]),...patch[index]})];
  }));
}

async function write(tx, images) {
  for (const [company,key] of keys) {
    await tx`update company_app_data set value=${tx.json(images[name(company,key)])}::jsonb,updated_at=clock_timestamp(),updated_by=null where company_id=${company} and key=${key}`;
  }
}

function verifyApplied(snapshot, plan) {
  const { arcd,mrc }=snapshot.views;
  const invoices=(mrc.rentalInvoices||[]).filter(invoice=>plan.invoiceIds.includes(invoice.id));
  const payment=(mrc.payments||[]).find(row=>row.id===plan.paymentId);
  const credit=(mrc.transacoes||[]).find(row=>row.id===plan.creditId);
  if (!isDeepStrictEqual(pick(arcd,["rentalHistoryConsultation"]),pick(plan.arcd,["rentalHistoryConsultation"])) ||
    mrc.rentalArchivedIds.length!==198 || rentalOperationalView(mrc).locacoesEquip.length!==36 ||
    invoices.length!==6 || invoices.some(row=>row.status!=="paid"||row.openAmountCents!==0) ||
    payment?.efeitoDRE!=="vinculado" || credit?.vinculo?.tipo!=="rentalInvoiceBatch" ||
    credit.vinculo.invoiceIds.length!==6) throw Error("A leitura após gravação divergiu do plano.");
  for (const [company,after] of [["arcd",arcd],["mrc",mrc]]) {
    if (!isDeepStrictEqual(after,plan[company])) throw Error("Houve alteração de outros dados na empresa " + company);
  }
}

try {
  if (mode==="--plan") {
    const now=new Date().toISOString();
    const before=await sql.begin("read only",tx=>read(tx));
    const plan=planNovemberRentalRelease(before.views.arcd,before.views.mrc,now);
    const native=await sql.begin("read only",async tx=>{
      await assertPeriodOpen(tx);
      await assertBankAvailable(tx,plan.creditId);
      return nativeTarget(tx,plan.paymentId);
    });
    assertNativeBefore(native);
    const key=recoveryKey();
    try {
      fs.mkdirSync(dir);
      const bundle=createBackupBundle({ companyId:NOVEMBER_RELEASE_ID,key,
        rows:Object.entries({...before.images,"native/p108":{paymentId:plan.paymentId,native}}).map(([key,value])=>({key,value})) });
      fs.writeFileSync(path.join(dir,"before.encrypted"),bundle.body,{flag:"wx",mode:0o600});
      save("before-manifest.json",bundle.manifest);
      if (!isDeepStrictEqual(unpack(key),{...before.images,"native/p108":{paymentId:plan.paymentId,native}})) throw Error("A recuperação não reproduz as linhas.");
      save("plan.json",{...plan.report,now,hashes:hashes(before.images),nativeHash:digest(native)});
    } finally { key.fill(0); }
    console.log(JSON.stringify({...plan.report,nativeSourceVerified:true,remoteWrites:0}));
  } else if (mode==="--apply") {
    const sha=spawnSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8",windowsHide:true}).stdout?.trim();
    if (!/^[0-9a-f]{40}$/.test(deployedSha||"") || sha!==deployedSha) throw Error("O SHA implantado precisa coincidir com o código desta aplicação.");
    const planFile=readFile("plan.json"), key=recoveryKey();
    let original;try{ original=unpack(key); }finally{ key.fill(0); }
    const {"native/p108":nativeOriginal,...originalImages}=original;
    const result=await sql.begin(async tx=>{
      const before=await read(tx,true);
      if (!isDeepStrictEqual(hashes(before.images),planFile.hashes) || !isDeepStrictEqual(before.images,originalImages)) throw Error("A base mudou desde a leitura. Gere novo plano.");
      const plan=planNovemberRentalRelease(before.views.arcd,before.views.mrc,planFile.now);
      const native=await nativeTarget(tx,plan.paymentId);
      if (digest(native)!==planFile.nativeHash||!isDeepStrictEqual(native,nativeOriginal.native)) throw Error("A origem financeira nativa mudou. Gere novo plano.");
      await assertPeriodOpen(tx);
      await assertBankAvailable(tx,plan.creditId,true);
      const nativeAfter=await reconcileNative(tx,plan,native);
      await write(tx,slices(before,plan));
      const applied=await read(tx);
      verifyApplied(applied,plan);
      await tx`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,after_snapshot,source)
        values('mrc','rental_release',${NOVEMBER_RELEASE_ID},'joint_rental_settlement','system:authorized-rental-release',${tx.json(plan.report)}::jsonb,'versioned-data-migration/20261201')`;
      await tx`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,after_snapshot,source)
        values('arcd','rental_release',${NOVEMBER_RELEASE_ID},'rental_archive_consultation','system:authorized-rental-release',${tx.json({archived:198})}::jsonb,'versioned-data-migration/20261201')`;
      return {...plan.report,afterHashes:hashes(applied.images),nativeAfterHash:digest(nativeAfter),deployedSha};
    });
    save("applied.json",result); console.log(JSON.stringify(result));
  } else if (mode==="--verify") {
    const proof=readFile("applied.json");
    const current=await sql.begin("read only",async tx=>{
      const snapshot=await read(tx);
      const payment=snapshot.views.mrc.payments.find(row=>row.rentalBatchInvoiceIds?.length===6&&Number(row.amount)===2368);
      if(!payment||digest(await nativeTarget(tx,payment.id))!==proof.nativeAfterHash)throw Error("O lançamento nativo divergiu após a aplicação.");
      return snapshot;
    });
    if (!isDeepStrictEqual(hashes(current.images),proof.afterHashes)) throw Error("Alguma linha mudou depois do corte. Compare os registros atuais.");
    console.log(JSON.stringify({passed:true,release:NOVEMBER_RELEASE_ID,archived:current.views.arcd.rentalHistoryConsultation.length,
      operational:rentalOperationalView(current.views.mrc).locacoesEquip.length,paidInvoices:proof.paidInvoices,clientBalanceDebit:proof.clientBalanceDebit}));
  } else {
    const proof=readFile("applied.json"),key=recoveryKey();
    let original;try{ original=unpack(key); }finally{ key.fill(0); }
    const {"native/p108":nativeOriginal,...originalImages}=original;
    await sql.begin(async tx=>{
      const current=await read(tx,true);
      if (!isDeepStrictEqual(hashes(current.images),proof.afterHashes)) throw Error("Há gravações posteriores. O retorno foi bloqueado.");
      if(digest(await nativeTarget(tx,nativeOriginal.paymentId))!==proof.nativeAfterHash)throw Error("Houve gravação posterior no financeiro nativo.");
      await restoreNative(tx,nativeOriginal.paymentId,nativeOriginal.native);
      await write(tx,originalImages);
      const restored=await read(tx);
      if (!isDeepStrictEqual(restored.images,originalImages)) throw Error("O retorno não reproduziu a cópia anterior.");
      for (const company of ["mrc","arcd"]) await tx`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,source)
        values(${company},'rental_release',${NOVEMBER_RELEASE_ID},'rental_release_rolled_back','system:authorized-recovery','versioned-data-migration/20261201')`;
    });
    save("rollback.json",{passed:true,at:new Date().toISOString()});
  }
} catch(error) {
  console.error(JSON.stringify({passed:false,code:error.code||"RENTAL_RELEASE",error:error.message?.replace(/\bpostgres(?:ql)?:\/\/\S+/gi,"[conexão omitida]")}));
  process.exitCode=1;
} finally { await sql.end({timeout:2}); }
