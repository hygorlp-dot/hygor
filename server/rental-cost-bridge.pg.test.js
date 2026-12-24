// @vitest-environment node
import {beforeAll,afterAll,it,expect,describe} from 'vitest';
import postgres from 'postgres';
import fs from 'node:fs';
import {syncRentalCounterpartCosts,buildRentalCounterpartCosts} from './rental-cost-bridge.js';
import {calcEquipCustoObra} from '../src/domains/equipamentos/calculations.js';
const uri=process.env.RENTAL_TEST_PG_URL;
if(uri){const url=new URL(uri);if(!['127.0.0.1','localhost'].includes(url.hostname)||url.pathname!=='/rental_test')throw Error('Teste exige PostgreSQL sintético local.');}
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const source=()=>({rentalCompanyTransfer:{status:'active',role:'destination'},rentalClientSites:[{id:'site',label:'Cliente',sourceCompanyId:'arcd',sourceProjectId:'work'}],equipamentos:[{id:'e',nome:'Máquina',tarifas:{dia:100}}],locacoesEquip:[{id:'r',equipamentoId:'e',obraId:'site',inicio:'2026-12-01',fim:'',status:'ativa'}]});
describe.runIf(!!uri)('ponte de custos: concorrência PostgreSQL real',()=>{
 let db;
 beforeAll(async()=>{
  db=postgres(uri,{max:5,prepare:false,onnotice:()=>{}});
  await db.unsafe(`do $$ declare r text; begin foreach r in array array['service_role','anon','authenticated'] loop if not exists (select 1 from pg_roles where rolname=r) then execute format('create role %I',r); end if; end loop; end $$; create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz default now(),updated_by text,primary key(company_id,key));`);
  for(const name of ['20260725_financial_engine.sql','20260725_append_only_audit.sql'])await db.unsafe(fs.readFileSync(`migrations/${name}`,'utf8'));
 },30000);
 afterAll(async()=>db?.end({timeout:2}));
 const reset=async()=>{
  const mrc=source(),arcd={obras:[{id:'work',name:'Obra'}],equipmentRentalCostFacts:buildRentalCounterpartCosts(mrc,'mrc')};
  for(const [company,key,value]of [['arcd','arced_ponto_v1',arcd],['mrc','arced_ponto_v1',{}],['mrc','arced_ponto_v1__equipamentos',mrc]])await db`insert into company_app_data(company_id,key,value) values(${company},${key},${db.json(value)}::jsonb) on conflict(company_id,key) do update set value=excluded.value`;
  return {mrc,arcd};
 };
 const locked=async tx=>{
  await tx`set local lock_timeout='10s'`;
  await tx`select key from company_app_data where company_id='mrc' and key='arced_ponto_v1' for update`;
  await tx`select key from company_app_data where company_id='mrc' and key='arced_ponto_v1__equipamentos' for update`;
 };
 const expectBlocked=async pid=>{
  for(let i=0;i<80;i++){
   const [row]=await db`select cardinality(pg_blocking_pids(${pid}::int))::int n`;if(row.n>0)return;
   await new Promise(r=>setTimeout(r,25));
  }throw Error('Não observou espera real pelo lock.');
 };
 it('fechamento vence: alteração MRC aguarda, lê fechamento novo e reverte ambos os lados',async()=>{
  const {mrc,arcd}=await reset(),closingHeld=deferred(),releaseClosing=deferred(),mrcStarted=deferred();let pid;
  const close=db.begin(async tx=>{
   await tx`select key from company_app_data where company_id='arcd' and key='arced_ponto_v1' for update`;
   await tx`update company_app_data set value=${tx.json({...arcd,fechamentosFinanceiros:[{status:'fechado',competencia:'2026-12'}]})}::jsonb where company_id='arcd'`;
   closingHeld.resolve();await releaseClosing.promise;
  });
  await closingHeld.promise;
  const changed=structuredClone(mrc);changed.locacoesEquip[0].fim='2026-12-01';
  const writer=db.begin(async tx=>{
   await locked(tx);const [row]=await tx`select pg_backend_pid() pid`;pid=row.pid;
   await tx`update company_app_data set value=${tx.json(changed)}::jsonb where company_id='mrc' and key='arced_ponto_v1__equipamentos'`;
   mrcStarted.resolve();await syncRentalCounterpartCosts({transaction:tx,companyId:'mrc',data:changed,trusted:mrc});
  });
  const rejected=expect(writer).rejects.toMatchObject({code:'COUNTERPART_PERIOD_CLOSED'});
  try{await mrcStarted.promise;await expectBlocked(pid);}finally{releaseClosing.resolve();}
  await close;await rejected;
  const [saved]=await db`select value from company_app_data where company_id='mrc' and key='arced_ponto_v1__equipamentos'`;
  expect(saved.value).toEqual(mrc);
 },30000);
 it('locação vence: fechamento aguarda e utiliza o custo já atualizado',async()=>{
  const {mrc}=await reset(),costHeld=deferred(),releaseCost=deferred(),closeStarted=deferred();let pid;
  const changed=structuredClone(mrc);changed.locacoesEquip[0].fim='2026-12-01';
  const writer=db.begin(async tx=>{
   await locked(tx);await tx`update company_app_data set value=${tx.json(changed)}::jsonb where company_id='mrc' and key='arced_ponto_v1__equipamentos'`;
   await syncRentalCounterpartCosts({transaction:tx,companyId:'mrc',data:changed,trusted:mrc});costHeld.resolve();await releaseCost.promise;
  });
  await costHeld.promise;
  const close=db.begin(async tx=>{
   const [row]=await tx`select pg_backend_pid() pid`;pid=row.pid;closeStarted.resolve();
   const [lockedRow]=await tx`select value from company_app_data where company_id='arcd' and key='arced_ponto_v1' for update`;
   const amount=calcEquipCustoObra(lockedRow.value,'work','2026-12');expect(amount).toBe(100);
   await tx`update company_app_data set value=${tx.json({...lockedRow.value,fechamentosFinanceiros:[{status:'fechado',competencia:'2026-12',testedEquipmentCost:amount}]})}::jsonb where company_id='arcd'`;
  });
  try{await closeStarted.promise;await expectBlocked(pid);}finally{releaseCost.resolve();}
  await writer;await close;
  const [row]=await db`select value from company_app_data where company_id='arcd'`;
  expect(row.value.fechamentosFinanceiros[0].testedEquipmentCost).toBe(100);
 },30000);
});
