import fs from "node:fs";
import {isDeepStrictEqual,parseEnv} from "node:util";
import postgres from "postgres";
import {buildCoreRegistrySnapshot} from "../../server/core-registry-shadow.js";
import {decodeAppData,encodeAppData} from "../../server/data-codec.js";

const mode=process.argv[2];
if(!["--plan","--apply","--verify"].includes(mode))throw Error("Use --plan, --apply ou --verify.");
const revision="20261202-mrc-b2-04-activate";
const id="mrc-obra-b2-04-0277-2026";
const key="arced_ponto_v1";
const actor="system:authorized-project-activation";
const env=parseEnv(fs.readFileSync(process.env.MRC_MIGRATION_ENV||"C:/dev/repositorio-mrc/.env.local","utf8"));
const uri=new URL(env.POSTGRES_URL_NON_POOLING);
if(!uri.username.endsWith("qylubfxunnpbbjnmgsdg")||
   new URL(env.SUPABASE_URL).hostname!=="qylubfxunnpbbjnmgsdg.supabase.co")throw Error("Destino inesperado.");
const ca=fs.readFileSync(process.env.MRC_MIGRATION_CA||"C:/dev/marcell-local-review/company-isolation-20261118/supabase-prod-ca-2021.crt","utf8");
const db=postgres(uri.toString(),{max:1,prepare:false,connect_timeout:15,ssl:{ca,rejectUnauthorized:true}});

try{
  const result=await db.begin(mode==="--apply"?"isolation level repeatable read":"isolation level repeatable read read only",async sql=>{
    if(mode==="--apply"){
      await sql`set local lock_timeout = '4s'`;
      const locks=await sql`select key from company_app_data where key=${key} and company_id='mrc' for update`;
      if(locks.length!==1)throw Error("Cadastro da MRC indisponível.");
    }
    const read=async()=>{
      const [record]=await sql`select value from company_app_data where key=${key} and company_id='mrc'`;
      const [native]=await sql`select status,source_version,source_hash from core_projects where company_id='mrc' and id=${id} and archived_at is null`;
      const data=decodeAppData(record?.value);
      const project=(data.obras||[]).find(item=>item.id===id);
      if(!project||project.name!=="B2-04"||!native||project.status!==native.status||
          Number(project.version)!==native.source_version)throw Error("Cadastro da obra de teste inconsistente.");
      return {data,project,native};
    };
    const before=await read();
    const summary=status=>({company:"mrc",name:"B2-04",status});
    if(mode==="--verify"){
      if(before.project.status!=="active")throw Error("A obra ainda não consta como ativa.");
      return {...summary("active"),verified:true};
    }
    if(before.project.status==="active")return {...summary("active"),alreadyActive:true};
    if(before.project.status!=="paused")throw Error("A obra não está no status pausada esperado.");
    if(mode==="--plan")return {...summary("paused"),plannedStatus:"active"};
    const next={...before.project,status:"active",version:before.project.version+1,
      updatedAt:new Date().toISOString(),updatedById:actor,updatedBy:"Ativação para teste"};
    const data={...before.data,obras:before.data.obras.map(item=>item.id===id?next:item)};
    const [native]=buildCoreRegistrySnapshot({obras:[next]}).projects;
    const projected=await sql`update core_projects set status=${native.status},active=${native.active},source_version=${native.sourceVersion},
        source_hash=${native.sourceHash},payload=${sql.json(native.payload)},synced_at=clock_timestamp()
      where company_id='mrc' and id=${id} and status='paused' and source_version=${before.native.source_version} returning id`;
    const written=await sql`update company_app_data set value=${sql.json(encodeAppData(data))},updated_at=clock_timestamp()
      where company_id='mrc' and key=${key} returning key`;
    if(projected.length!==1||written.length!==1)throw Error("A ativação não foi confirmada no registro.");
    const after=await read();
    if(!isDeepStrictEqual(after.data,data)||after.native.source_hash!==native.sourceHash)throw Error("A releitura divergiu da alteração de status.");
    await sql`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,before_snapshot,after_snapshot,source)
      values('mrc','project',${id},'project_activated_for_test',${actor},
        ${sql.json({status:before.project.status,version:before.project.version})},${sql.json({status:next.status,version:next.version,revision})},
        'versioned-data-migration/20261202')`;
    return {...summary("active"),verified:true};
  });
  console.log(JSON.stringify(result,null,2));
}catch(error){
  console.error(error.code||error.name,error.message.split("\n")[0]);
  process.exitCode=1;
}finally{await db.end();}
