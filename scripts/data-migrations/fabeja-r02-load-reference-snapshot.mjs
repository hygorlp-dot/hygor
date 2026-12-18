import postgres from 'postgres';
import {writeFile} from 'node:fs/promises';
const sql=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require'});
const ids=['0988a487-3678-4dd2-a607-917b97cf8e93','a94158b3-9dd5-4f33-bb9a-a6636c929254'];
const company='arcd';
try{
 const bases=await sql`select id, source, competence, uf, desonerado, file_name from public.budget_reference_bases where company_id=${company} and id in ${sql(ids)}`;
 const out={bases};
 for(const table of ['items','inputs','components']){
 const cols=table==='components'?'base_id,source,composition_code,item_type,item_code,description,unit,coefficient':'base_id,source,code,description,unit,price_not';
 out[table]=await sql.unsafe('select '+cols+' from public.budget_reference_'+table+' where company_id=$1 and base_id=any($2::uuid[])',[company,ids]);
 }
 await writeFile(process.argv[2],JSON.stringify(out));
}finally{await sql.end()}
