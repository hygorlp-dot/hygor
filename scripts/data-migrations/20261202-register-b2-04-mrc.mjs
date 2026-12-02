import fs from "node:fs";
import {createHash} from "node:crypto";
import {isDeepStrictEqual,parseEnv} from "node:util";
import {pathToFileURL} from "node:url";
import postgres from "postgres";
import {applyProjectCommand,PROJECT_COMMAND} from "../../src/domains/obras/project-commands.js";
import {applyLicensingCommand,LICENSING_COMMAND} from "../../src/domains/licenciamento/commands.js";
import {buildCoreRegistrySnapshot} from "../../server/core-registry-shadow.js";
import {compactProfiles,decodeAppData,encodeAppData} from "../../server/data-codec.js";

const revision="20261202-mrc-b2-04-separate";
const actorId="system:authorized-project-registration";
const id="mrc-obra-b2-04-0277-2026";
const core="arced_ponto_v1";
const profileKey="arced_auth_profiles_v1";
const sameCode=work=>String(work.name||"").toUpperCase().replace(/[^A-Z0-9]/g,"")==="B204";
const byCode=data=>(data.obras||[]).filter(sameCode);
const preservedData=({obras,licencas,...rest})=>rest;
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==="object"?
  Object.fromEntries(Object.keys(x).sort().map(key=>[key,stable(x[key])])):x;
const digest=x=>createHash("sha256").update(JSON.stringify(stable(x))).digest("hex");

export function planRegistration(arcd,mrc,at){
  const old=byCode(arcd);
  if(old.length!==1||!String(old[0].cliente||"").toUpperCase().includes("ISRAEL ANDRADE NEIVA"))
    throw Error("A obra da ARCD não corresponde à origem conferida.");
  if(byCode(mrc).length||(mrc.obras||[]).some(row=>row.id===id)||
     (mrc.licencas||[]).some(row=>row.numeroAprovacao==="0277/2026"||row.obraId===id))throw Error("Já há um cadastro equivalente na MRC.");
  const project={id,name:"B2-04",cliente:"ISRAEL ANDRADE NEIVA",status:"paused",areaM2:377.26,
    address:"Rua Projetada 01, Arú Clube Residencial, quadra B2, lote 04, Universitário, Caruaru–PE",
    condominioNome:"Arú Clube Residencial",quadra:"B2",lote:"04"};
  const created=applyProjectCommand(mrc,{type:PROJECT_COMMAND.PROJECT_SAVED,expectedVersion:0,
    payload:{project},actorId,actorName:"Cadastro de obra autorizado"},at);
  if(!created.ok)throw Error(created.reason);
  const license={id:id+"-licenca",obraId:id,tipo:"simplificada",modoAprovacao:"ja_aprovada",
    numeroAprovacao:"0277/2026",dataAprovacao:"2026-03-11",pre:{},itens:{},
    observacoes:"Análise de projeto 661/2026, URB Caruaru. Residência unifamiliar. Terreno de 400,00 m². Proprietários: Israel Andrade Neiva e Anne Priscilla Lins Nazaré Neiva."};
  const licensed=applyLicensingCommand(created.data,{type:LICENSING_COMMAND.LICENSE_CHECKLIST_SAVED,
    expectedVersion:0,actorId,payload:{license}},at);
  if(!licensed.ok)throw Error(licensed.reason);
  const data=licensed.data;
  if(!isDeepStrictEqual(preservedData(mrc),preservedData(data))||
     !isDeepStrictEqual(mrc.obras||[],data.obras.slice(0,-1))||
     !isDeepStrictEqual(mrc.licencas||[],data.licencas.slice(0,-1)))throw Error("A gravação afetaria cadastros existentes.");
  return {data,project:data.obras.at(-1),license:data.licencas.at(-1)};
}

async function run(action){
  const env=parseEnv(fs.readFileSync(process.env.MRC_MIGRATION_ENV||"C:/dev/repositorio-mrc/.env.local","utf8"));
  const uri=new URL(env.POSTGRES_URL_NON_POOLING);
  if(!uri.username.endsWith("qylubfxunnpbbjnmgsdg")||
     new URL(env.SUPABASE_URL).hostname!=="qylubfxunnpbbjnmgsdg.supabase.co")throw Error("Destino inesperado.");
  const ca=fs.readFileSync(process.env.MRC_MIGRATION_CA||"C:/dev/marcell-local-review/company-isolation-20261118/supabase-prod-ca-2021.crt","utf8");
  const db=postgres(uri.toString(),{max:1,prepare:false,connect_timeout:15,ssl:{ca,rejectUnauthorized:true}});
  try{
    return await db.begin(action==="--apply"?"isolation level repeatable read":"isolation level repeatable read read only",async sql=>{
      if(action==="--apply"){
        await sql`set local lock_timeout = '4s'`;
        await sql`select pg_advisory_xact_lock(hashtext(${revision}))`;
        const locks=await sql`select company_id from company_app_data where key=${core} and company_id in ('arcd','mrc') order by company_id for update`;
        if(locks.length!==2)throw Error("Cadastros de origem e destino indisponíveis.");
        const profile=await sql`select key from company_app_data where key=${profileKey} and company_id='mrc' for update`;
        if(profile.length!==1)throw Error("Índice de obras da MRC indisponível.");
      }
      const read=async()=>{
        const rows=await sql`select company_id,value from company_app_data where key=${core} and company_id in ('arcd','mrc')`;
        const [native]=await sql`select source_hash from core_projects where company_id='mrc' and id=${id} and archived_at is null`;
        const [idx]=await sql`select value from company_app_data where company_id='mrc' and key=${profileKey}`;
        const [audit]=await sql`select after_snapshot from audit_events where company_id='mrc' and aggregate_id=${revision}`;
        return {data:Object.fromEntries(rows.map(row=>[row.company_id,decodeAppData(row.value)])),
          native,index:idx?.value,proof:audit?.after_snapshot};
      };
      const verify=(state,proof)=>{
        if(!proof)throw Error("Cadastro ainda sem registro de aplicação.");
        const {arcd,mrc}=state.data;
        const project=byCode(mrc);
        const license=(mrc.licencas||[]).find(row=>row.obraId===id);
        if(project.length!==1||project[0].id!==id||digest(license)!==proof.license||
            digest(mrc)!==proof.mrcAfter||digest(arcd)!==proof.arcd||state.native?.source_hash!==proof.native||
            !(state.index?.obras||[]).some(row=>row.id===id&&row.name==="B2-04"))throw Error("A releitura do cadastro divergiu.");
        return {company:"mrc",name:project[0].name,status:project[0].status,areaM2:project[0].areaM2,
          permit:license.numeroAprovacao,sourcePreserved:true,verified:true};
      };
      const before=await read();
      if(action==="--verify"||before.proof)return verify(before,before.proof);
      const {arcd,mrc}=before.data;
      if(!arcd||!mrc||before.native)throw Error("Origem ou destino diferente da conferência.");
      const plan=planRegistration(arcd,mrc,new Date().toISOString());
      if(action==="--plan")return {company:"mrc",name:plan.project.name,areaM2:plan.project.areaM2,
        status:plan.project.status,permit:plan.license.numeroAprovacao,original:"arcd"};
      const [row]=buildCoreRegistrySnapshot({obras:[plan.project]}).projects;
      await sql`insert into core_projects(company_id,id,name,code,status,active,source_version,source_hash,payload)
        values('mrc',${row.id},${row.name},${row.code},${row.status},${row.active},${row.sourceVersion},${row.sourceHash},${sql.json(row.payload)})`;
      const coreWrite=await sql`update company_app_data set value=${sql.json(encodeAppData(plan.data))},updated_at=clock_timestamp()
        where company_id='mrc' and key=${core} returning key`;
      const addedIndex=compactProfiles({obras:[plan.project]}).obras[0];
      const profileWrite=await sql`update company_app_data set value=jsonb_set(value,'{obras}',coalesce(value->'obras','[]'::jsonb)||${sql.json([addedIndex])}),
        updated_at=clock_timestamp() where company_id='mrc' and key=${profileKey} returning key`;
      if(coreWrite.length!==1||profileWrite.length!==1)throw Error("A gravação do cadastro na MRC ficou incompleta.");
      const proof={arcd:digest(arcd),mrcAfter:digest(plan.data),license:digest(plan.license),native:row.sourceHash,
        originalProjectId:byCode(arcd)[0].id,newProjectId:id,pdfSha256:"5e5774c64e6efd09e39a3baba4602572035c900293f7b78e2fb355084bffd47d"};
      const result=verify(await read(),proof);
      await sql`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,after_snapshot,source)
        values('mrc','project_registration',${revision},'separate_project_created',${actorId},${sql.json(proof)},'versioned-data-migration/20261202')`;
      return result;
    });
  }finally{await db.end();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const action=process.argv[2];
    if(!["--plan","--apply","--verify"].includes(action))throw Error("Use --plan, --apply ou --verify.");
    console.log(JSON.stringify(await run(action),null,2));
  }catch(error){console.error(error.code||error.name,error.message.split("\n")[0]);process.exitCode=1;}
}
