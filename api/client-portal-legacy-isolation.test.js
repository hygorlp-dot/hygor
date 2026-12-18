// @vitest-environment node
import {beforeAll,afterAll,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {portalFixture} from '../server/client-portal.fixture.js';
import {companyFileReference} from '../src/domains/arquivos/company-file-reference.js';
const state=vi.hoisted(()=>({rows:[],writes:0,signed:[]}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({from(table){
 if(table!=='company_app_data')throw new Error('Tabela fora da auditoria legada.');
 const filters=[],q={select(){return q;},eq(k,v){filters.push(row=>row[k]===v);return q;},in(k,values){filters.push(row=>values.includes(row[k]));return q;},like(k,pattern){const prefix=pattern.replace(/%$/,'');filters.push(row=>String(row[k]).startsWith(prefix));return q;},order(){return q;},range(){return q;},maybeSingle:async()=>({data:state.rows.filter(row=>filters.every(fn=>fn(row)))[0]||null,error:null}),then(resolve,reject){return Promise.resolve({data:state.rows.filter(row=>filters.every(fn=>fn(row))),error:null}).then(resolve,reject);}};
 for(const method of ['update','insert','upsert','delete'])q[method]=()=>{state.writes++;throw new Error('Gravação local não esperada.');};return q;
 },storage:{from(bucket){return {async createSignedUrl(name,ttl){
   state.signed.push({bucket,name,ttl});
   return {data:{signedUrl:'https://files.example.test/foto-assinada'},error:null};
 }};}},rpc(){state.writes++;throw new Error('RPC não permitida na auditoria legada.');}})}));
let handler;
beforeAll(async()=>{
 vi.stubEnv('SUPABASE_URL','https://audit.invalid');vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','audit-local-only');vi.stubEnv('COMPANY_ID','arcd');
 if(process.env.B204_AUDIT_SNAPSHOT)state.rows=JSON.parse(readFileSync(process.env.B204_AUDIT_SNAPSHOT,'utf8')).sourceRows.map(row=>({...row,company_id:'arcd'}));
 else{const data=portalFixture();data.obras[0].portalCliente.token='token-local-b204';data.obras.push({id:'foreign',name:'Outra obra',portalCliente:{ativo:true,token:'token-local-foreign'}});state.rows=[{key:'arced_ponto_v1',company_id:'arcd',value:data,updated_at:'2026-11-15T12:00:00Z'}];}
 ({default:handler}=await import('./data.js'));
},30000);
afterAll(()=>vi.unstubAllEnvs());
const call=async body=>{const res={code:200,body:null,headers:{},status(code){this.code=code;return this;},setHeader(key,value){this.headers[key]=value;},json(body){this.body=body;return this;}};await handler({method:'POST',headers:{},body:{action:'client-portal',...body}},res);return res;};
// O portal antigo de link público foi aposentado em 15/12/2026: ele publicava
// dados vivos (cotações, compras, caixa) sem a revisão do portal novo.
it('o link antigo não devolve mais nenhum dado, nem com o token certo da obra',async()=>{
 const data=portalFixture(),obra=data.obras[0];
 Object.assign(obra.portalCliente,{ativo:true,token:'tok-ficticio',publicarCotacoes:true,publicarCompras:true,publicarCaixaObra:true});
 const original=state.rows;
 state.rows=[{key:'arced_ponto_v1',company_id:'arcd',value:data,updated_at:'2026-11-15T12:00:00Z'}];
 state.signed=[];
 try {
  const res=await call({obraId:obra.id,token:obra.portalCliente.token});
  // Sem a ação própria, o pedido cai na autenticação comum e é recusado.
  expect(res.code).toBe(401);
  expect(res.body?.portal).toBeUndefined();
  expect(state.signed).toEqual([]);
 } finally {
  state.rows=original;
 }
},30000);
