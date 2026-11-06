// @vitest-environment node
import fs from "node:fs";
import { randomUUID, createHash } from "node:crypto";
import postgres from "postgres";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { verificarHistoricoMisto } from "./historico.js";
import { registroFiscalDoBanco } from "./auditoria.js";
const url=process.env.PONTO_PG_URL;
const C='historico-sintetico-'+randomUUID(), E=randomUUID(), D1=randomUUID(), D2=randomUUID();
const ator={id:'rh-sintetico',cpf:'52998224725'};
let sql;
const migration = n => fs.readFileSync(new URL('../../../migrations/'+n,import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(v).digest('hex');
function eventos(d,n){let anterior='0'.repeat(64);return Array.from({length:n},(_,i)=>{
 const e={eventId:randomUUID(),deviceId:d,localSequence:i+1,localPreviousHash:anterior,localHash:hash(d+':'+i),tipoRegistro:'ponto',employeeId:'sintetico',cpf:ator.cpf,
 marcadoEm:'2026-11-06T10:00:00.000Z',horaConfiavel:true,metodo:'facial',versaoCaptura:1,offline:true};anterior=e.localHash;return e;
});}
describe.skipIf(!url)('historico fiscal PostgreSQL isolado: concorrencia',()=>{
 beforeAll(async()=>{
  const u=new URL(url);if(!['127.0.0.1','localhost'].includes(u.hostname)||u.pathname!='/k110_isolado')throw Error('BANCO_NAO_ISOLADO');
  sql=postgres(url,{max:8,onnotice:()=>{}});
  await sql.unsafe("do $$ begin if not exists(select 1 from pg_roles where rolname='anon')then create role anon;end if;if not exists(select 1 from pg_roles where rolname='authenticated')then create role authenticated;end if;if not exists(select 1 from pg_roles where rolname='service_role')then create role service_role;end if;end $$;");
  for(const n of ['016_create_ponto_eletronico.up.sql','017_ponto_arp_estabelecimento_nsr.up.sql','023_ponto_historico_fiscal.up.sql'])await sql.unsafe(migration(n));
  await sql`select ponto_fiscal_ativar(${C},${sql.json(ator)}::jsonb,'[]'::jsonb)`;
  await sql`insert into ponto_estabelecimentos(company_id,id,nome,criado_por)values(${C},${E},'EMPRESA SINTETICA','rh')`;
  await sql`insert into ponto_estabelecimento_obras values(${C},'obra',${E},'rh',now())`;
  for(const d of [D1,D2])await sql`insert into ponto_dispositivos(company_id,id,obra_id,nome,token_hash,criado_por)values(${C},${d},'obra','APARELHO',${hash(d)},'rh')`;
 },30000);
 afterAll(async()=>{await sql?.end({timeout:2});});
 it('dois aparelhos e administrativos concorrentes compartilham a cadeia sem lacunas',async()=>{
  const hora={serverTime:'2026-11-06T12:00:00.000Z'};
  const admin=Array.from({length:12},(_,i)=>sql`select * from ponto_fiscal_observar(${C},${E},6,${sql.json({evento:i%2?'07':'08'})}::jsonb,${'concorrente-'+i},${sql.json(ator)}::jsonb)`);
  await Promise.all([...admin,...[D1,D2].map(d=>sql`select * from ponto_arp_registrar(${C},${d},${sql.json(eventos(d,4))}::jsonb,${sql.json(hora)}::jsonb)`)]);
  const registros=await sql`select * from ponto_arp_registros where company_id=${C}`;
  const administrativos=await sql`select * from ponto_fiscal_administrativos where company_id=${C}`;
  const ev=await sql`select * from ponto_eventos where company_id=${C}`;
  expect(registros.length).toBe(8);expect(administrativos.length).toBe(13);
  const top=verificarHistoricoMisto(registros,administrativos,registroFiscalDoBanco,ev,C,E);
  expect(top.ultimoNsr).toBe(21);
  const [contador]=await sql`select * from ponto_arp_contadores where company_id=${C} and estabelecimento_id=${E}`;
  expect(Number(contador.ultimo_nsr)).toBe(top.ultimoNsr);expect(contador.ultimo_hash_fiscal).toBe(top.ultimoHash);
 });
 it('dezesseis retries simultaneos geram um unico administrativo',async()=>{
  const chamadas=await Promise.all(Array.from({length:16},()=>sql`select * from ponto_fiscal_observar(${C},${E},6,'{"evento":"07"}'::jsonb,'retry-unico',${sql.json(ator)}::jsonb)`));
  expect(new Set(chamadas.map(r=>r[0].event_id)).size).toBe(1);
  const [count]=await sql`select count(*)::int n from ponto_fiscal_administrativos where company_id=${C} and chave='retry-unico'`;
  expect(count.n).toBe(1);
 });
 it('cadastros concorrentes iguais nao duplicam inclusoes',async()=>{
  const lista=[{id:'sintetico',cpf:ator.cpf,name:'PESSOA SINTETICA',obra:'obra'}];
  await Promise.all(Array.from({length:8},()=>sql`select ponto_fiscal_sincronizar_cadastro(${C},${sql.json(ator)}::jsonb,${sql.json(lista)}::jsonb)`));
  const [count]=await sql`select count(*)::int n from ponto_fiscal_administrativos where company_id=${C} and tipo=5`;
  expect(count.n).toBe(1);
 });
 it('ajuste concorrente e ingresso com revisao preservam batidas e geram um unico ajuste',async()=>{
  const antes=await sql`select * from ponto_arp_registros where company_id=${C} order by nsr`;
  const pedido=randomUUID(),medicao={medicao:{servidor:'a.st1.ntp.br',atrasoNtpMs:20,incertezaMs:30,estrato:1}};
  const ajustar=()=>sql`select * from ponto_operacao_ajustar_relogio(${C},${pedido},'prova-sintetica',2000,1793977200000,${sql.json(medicao)}::jsonb,${sql.json(ator)}::jsonb,${sql.json([E])}::jsonb)`;
  const ingresso=async()=>{
   for(let i=0;i<5;i++){
    const [r]=await sql`select revisao from ponto_operacao_relogios where company_id=${C}`;
    try{return await sql`select * from ponto_arp_registrar_operacional(${C},${D1},${sql.json(eventos(D1,5).slice(4))}::jsonb,${sql.json({serverTime:'2026-11-06T15:00:02Z',revisaoRelogio:Number(r?.revisao||0)})}::jsonb)`;}
    catch(e){if(!e.message.includes('REVISAO_RELOGIO_DESATUALIZADA'))throw e;}
   }throw Error('CONFLITO_NAO_RESOLVIDO');
  };
  await Promise.all([...Array.from({length:8},ajustar),ingresso()]);
  expect((await sql`select * from ponto_operacao_ajustes where company_id=${C}`).length).toBe(1);
  const registros=await sql`select * from ponto_arp_registros where company_id=${C} order by nsr`;
  expect(registros.slice(0,antes.length)).toEqual(antes);
  const admins=await sql`select * from ponto_fiscal_administrativos where company_id=${C}`;
  expect(admins.filter(r=>r.tipo===4).length).toBe(1);
  const ev=await sql`select * from ponto_eventos where company_id=${C}`;
  expect(verificarHistoricoMisto(registros,admins,registroFiscalDoBanco,ev,C,E).ultimoNsr).toBe(registros.length+admins.length);
 });
 it('oito retries de uma prova de disponibilidade consomem somente um NSR',async()=>{
  const desafio=randomUUID(),p={desafio,sequencia:1,verificadoEm:new Date().toISOString(),disponivel:false,componentes:[{nome:'arp',disponivel:false}]};
  const r=await Promise.all(Array.from({length:8},()=>sql`select * from ponto_operacao_registrar_prova(${C},'monitor-sintetico',${E},${sql.json(p)}::jsonb,'hash-sintetico',${sql.json(ator)}::jsonb)`));
  expect(new Set(r.map(x=>x[0].event_id)).size).toBe(1);
  expect((await sql`select * from ponto_operacao_provas where company_id=${C}`).length).toBe(1);
 });

});
