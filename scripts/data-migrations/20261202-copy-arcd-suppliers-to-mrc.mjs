import fs from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual, parseEnv } from "node:util";
import postgres from "postgres";
import { applySupplierCommand, SUPPLIER_COMMAND } from "../../src/domains/compras/supplier-commands.js";
import { buildCoreRegistrySnapshot } from "../../server/core-registry-shadow.js";
import { decodeAppData, encodeAppData } from "../../server/data-codec.js";

const revision = "20261202-mrc-suppliers-from-arcd";
const appliedAction = "supplier_catalog_copied";
const core = "arced_ponto_v1";
const supplierFields = [
  "nome", "nomeFantasia", "cnpj", "cpf", "contato", "telefone", "email", "categorias",
  "razaoSocial", "situacaoCadastral", "dataAbertura", "atividadeCnae", "cep", "endereco",
  "numero", "complemento", "bairro", "cidade", "uf", "obs", "ativo",
];
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === "object"
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key,stable(value[key])])) : value;
const sha = value => createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
const tax = row => String(row.cnpj || row.cpf || row.tax_id || "").replace(/\D/g, "");
const name = row => String(row.nome || row.name || "").trim().normalize("NFD")
  .replace(/\p{Diacritic}/gu, "").replace(/\s+/g, " ").toLowerCase();
const targetId = sourceId => "arcd-supplier-" + sha([revision, sourceId]).slice(0, 20);
const actorId = "system:authorized-supplier-catalog-copy";

export function planSupplierCopy(arcd, mrc, native, at) {
  const source = arcd.fornecedores || [];
  const existing = mrc.fornecedores || [];
  const ids = new Set([...existing, ...native].map(row => row.id));
  const local = new Map(existing.map(row => [row.id, row]));
  const candidateIdentities = [...existing, ...native];
  const originIds = new Set();
  const copied = [], matched = [], review = [];
  let next = mrc;
  for (const origin of source) {
    if (!origin.id || !name(origin) || originIds.has(origin.id)) throw Error("Cadastro de origem sem identidade única.");
    originIds.add(origin.id);
    const id = targetId(origin.id), document = tax(origin);
    if (local.has(id) || (document && candidateIdentities.some(row => tax(row) === document))) {
      matched.push(origin.id);
      continue;
    }
    if (ids.has(id) || candidateIdentities.some(row => name(row) === name(origin) && (!tax(row) || !document))) {
      review.push(origin.id);
      continue;
    }
    const supplier = Object.fromEntries(supplierFields.filter(key => Object.hasOwn(origin,key)).map(key => [key,origin[key]]));
    const result = applySupplierCommand(next,{
      type:SUPPLIER_COMMAND.SUPPLIER_SAVED, expectedVersion:0, actorId, actorName:"Migração de fornecedores",
      payload:{supplier:{...supplier,id}},
    },at);
    if(!result.ok)throw Error(result.reason);
    next = result.data;
    const saved = next.fornecedores.at(-1);
    copied.push({sourceId:origin.id,id});
    ids.add(id);
    candidateIdentities.push(saved);
  }
  return {next,copied,matched,review};
}

const withoutSuppliers = data => {
  const {fornecedores,...rest}=data;
  return rest;
};

async function run(action) {
  const env = parseEnv(fs.readFileSync(process.env.MRC_MIGRATION_ENV || "C:/dev/repositorio-mrc/.env.local","utf8"));
  const uri = new URL(env.POSTGRES_URL_NON_POOLING);
  if (!uri.username.endsWith("qylubfxunnpbbjnmgsdg") ||
      new URL(env.SUPABASE_URL).hostname !== "qylubfxunnpbbjnmgsdg.supabase.co") throw Error("Destino inesperado.");
  const ca=fs.readFileSync(process.env.MRC_MIGRATION_CA || "C:/dev/marcell-local-review/company-isolation-20261118/supabase-prod-ca-2021.crt","utf8");
  const db=postgres(uri.toString(),{max:1,prepare:false,connect_timeout:15,ssl:{ca,rejectUnauthorized:true}});
  try {
    return await db.begin(action==="--apply"?"isolation level repeatable read":"isolation level repeatable read read only", async sql=>{
      if(action==="--apply"){
        await sql`set local lock_timeout = '4s'`;
        await sql`select pg_advisory_xact_lock(hashtext(${revision}))`;
        const locks=await sql`select company_id from company_app_data where company_id in ('arcd','mrc') and key=${core} order by company_id for update`;
        if(locks.length!==2)throw Error("Origem ou destino indisponível para gravação.");
      }
      const read=async()=>{
        const rows=await sql`select company_id,value from company_app_data where company_id in ('arcd','mrc') and key=${core}`;
        const native=await sql`select id,name,tax_id,active,categories,source_hash,archived_at from core_suppliers where company_id='mrc' order by id`;
        const [audit]=await sql`select after_snapshot from audit_events where company_id='mrc' and aggregate_id=${revision} and action=${appliedAction}`;
        return {data:Object.fromEntries(rows.map(row=>[row.company_id,decodeAppData(row.value)])),native,proof:audit?.after_snapshot};
      };
      const verify=({data,native}, proof)=>{
        if (!proof)throw Error("Migração ainda não aplicada.");
        if (sha(data.arcd)!==proof.arcd || sha(withoutSuppliers(data.mrc))!==proof.mrcOther || sha(data.mrc.fornecedores)!==proof.suppliers) {
          throw Error("A releitura encontrou alterações fora da cópia aprovada.");
        }
        for (const {id,sourceHash} of proof.native) {
          if (!native.some(row=>row.id===id&&row.source_hash===sourceHash&&row.archived_at===null)) throw Error("Cadastro nativo da MRC incompleto.");
        }
        return {revision, ...proof.counts, arcdPreserved:true, mrcOtherDataPreserved:true, verified:true};
      };
      const before=await read();
      const {arcd,mrc}=before.data;
      if(!Array.isArray(arcd?.fornecedores)||!mrc)throw Error("Não foi possível localizar o cadastro de origem.");
      if(action==="--verify"||before.proof)return verify(before,before.proof);
      const plan=planSupplierCopy(arcd,mrc,before.native,new Date().toISOString());
      const counts={source:arcd.fornecedores.length, copied:plan.copied.length, existing:plan.matched.length,
        review:plan.review.length, destination:plan.next.fornecedores?.length||0};
      if(action==="--plan")return {revision,...counts};
      if(!plan.copied.length||plan.review.length)throw Error("A cópia exige conferência de identidade ou não possui novos cadastros.");
      if (!isDeepStrictEqual(withoutSuppliers(plan.next),withoutSuppliers(mrc))) throw Error("A cópia afetaria outro cadastro da MRC.");
      const copiedIds = new Set(plan.copied.map(row=>row.id));
      const projected=buildCoreRegistrySnapshot({fornecedores:plan.next.fornecedores.filter(row=>copiedIds.has(row.id))}).suppliers;
      if(projected.length!==copiedIds.size)throw Error("Projeção do cadastro de fornecedores incompleta.");
      for(const row of projected){
        await sql`insert into core_suppliers(company_id,id,name,tax_id,active,categories,source_hash,payload)
          values('mrc',${row.id},${row.name},${row.taxId},${row.active},${sql.json(row.categories)},${row.sourceHash},${sql.json(row.payload)})`;
      }
      const written=await sql`update company_app_data set value=${sql.json(encodeAppData(plan.next))},updated_at=clock_timestamp()
        where company_id='mrc' and key=${core} returning key`;
      if(written.length!==1)throw Error("Cadastro da MRC não atualizado.");
      const proof={counts,arcd:sha(arcd),mrcOther:sha(withoutSuppliers(mrc)),suppliers:sha(plan.next.fornecedores),
        mapping:plan.copied,native:projected.map(({id,sourceHash})=>({id,sourceHash}))};
      const verified=verify(await read(),proof);
      // Mantém a relação de IDs criada para eventual reversão versionada e conferência de vínculos.
      await sql`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,after_snapshot,source)
        values('mrc','supplier_catalog',${revision},${appliedAction},${actorId},${sql.json(proof)},'versioned-data-migration/20261202')`;
      return verified;
    });
  }finally{await db.end();}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const action=process.argv[2];
    if(!["--plan","--apply","--verify"].includes(action))throw Error("Use --plan, --apply ou --verify.");
    console.log(JSON.stringify(await run(action),null,2));
  }catch(error){
    console.error(error.code||error.name,error.message.split("\n")[0]);
    process.exitCode=1;
  }
}
