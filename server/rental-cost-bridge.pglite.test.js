// @vitest-environment node
import {beforeAll,afterAll,it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
import {buildRentalCounterpartCosts,replaceCounterpartCosts,syncRentalCounterpartCosts} from './rental-cost-bridge.js';
import {calcEquipCustoObra,calcEquipFaturamentoEmpresa} from '../src/domains/equipamentos/calculations.js';
import {buildEquipmentRegistrySnapshot} from './equipment-registry-shadow.js';
import {buildRequestedDreProjectionRows} from './dre-projection.js';
import {authorizeSectionChanges} from './section-authorizations.js';
const site={id:'site',label:'Obra cliente',sourceCompanyId:'arcd',sourceProjectId:'work'};
const source=()=>({rentalCompanyTransfer:{status:'active',role:'destination'},rentalClientSites:[site],equipamentos:[{id:'e',nome:'Máquina',tarifas:{dia:100}}],locacoesEquip:[{id:'r',obraId:'site',equipamentoId:'e',inicio:'2026-12-01',fim:'',status:'ativa'}],manutencoesEquip:[]});
const recipient=()=>({obras:[{id:'work',name:'Obra',contractType:'fixed_labor'}],payments:[{id:'keep',amount:50}],equipmentRentalCostFacts:[]});
let db;
const tag=tx=>{
 const sql=async(strings,...values)=>(await tx.query(strings.reduce((q,s,i)=>q+s+(i<values.length?`$${i+1}`:''),''),values)).rows;
 sql.json=JSON.stringify;return sql;
};
beforeAll(async()=>{
 db=new PGlite({extensions:{pgcrypto}});
 await db.exec('create role service_role; create role anon; create role authenticated;');
 await db.exec('create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz default now(),updated_by text,primary key(company_id,key));');
 for(const file of ['20260725_financial_engine.sql','20260725_append_only_audit.sql','007_create_core_registry_projection.up.sql','009_create_equipment_registry_projection.up.sql','025_rental_external_sites.up.sql','025_rental_external_sites.up.sql'])await db.exec(fs.readFileSync(`migrations/${file}`,'utf8'));
},30000);
afterAll(async()=>db?.close());
it('sincroniza término e tarifa na mesma transação, mantendo caixa e demais dados ARCD',async()=>{
 const mrc=source(),arcd=recipient();
 await db.query("insert into company_app_data(company_id,key,value) values('arcd','arced_ponto_v1',$1)",[JSON.stringify(arcd)]);
 await db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:mrc,trusted:mrc}));
 let next=(await db.query("select value from company_app_data where company_id='arcd'")).rows[0].value;
 expect(calcEquipCustoObra(next,'work','2026-12')).toBe(3100);expect(next.payments).toEqual(arcd.payments);
 const changed=structuredClone(mrc);changed.locacoesEquip[0].fim='2026-12-01';changed.equipamentos[0].tarifas.dia=125;
 await db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:changed,trusted:mrc}));
 next=(await db.query("select value from company_app_data where company_id='arcd'")).rows[0].value;
 expect(calcEquipCustoObra(next,'work','2026-12')).toBe(125);expect(next.payments).toEqual(arcd.payments);
 const workDre=buildRequestedDreProjectionRows(next,[{year:2026,month:11,period:'mes',scope:'work'}])[0].payload;
 expect(workDre.equipCost).toBe(125);
 expect(calcEquipFaturamentoEmpresa(next,'2026-12').receita).toBe(0);
});
it('fechamento recém-lido bloqueia mudança e reverte toda a transação',async()=>{
 const mrc=source(),arcd=replaceCounterpartCosts(recipient(),buildRentalCounterpartCosts(mrc,'mrc'),'mrc');
 arcd.fechamentosFinanceiros=[{competencia:'2026-12',status:'fechado',snapshot:{canonicalDre:{payload:{}}}}];
 await db.query("update company_app_data set value=$1 where company_id='arcd'",[JSON.stringify(arcd)]);
 const changed=structuredClone(mrc);changed.locacoesEquip[0].fim='2026-12-01';
 await expect(db.transaction(async tx=>{
  await tx.query("insert into company_app_data(company_id,key,value) values('mrc','test','{}')");
  await syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:changed,trusted:mrc});
 })).rejects.toThrow(/fechado/);
 expect((await db.query("select count(*)::int n from company_app_data where company_id='mrc'")).rows[0].n).toBe(0);
 expect((await db.query("select value from company_app_data where company_id='arcd'")).rows[0].value).toEqual(arcd);
});
it('recusa alteração de destinos pelo cliente, inclusive administrador',async()=>{
 const mrc=source(),changed=structuredClone(mrc);changed.rentalClientSites[0].sourceProjectId='foreign';
 await expect(syncRentalCounterpartCosts({transaction:tag(db),companyId:'mrc',data:changed,trusted:mrc})).rejects.toMatchObject({status:403});
 expect(authorizeSectionChanges({role:'admin'},{rentalClientSites:changed.rentalClientSites},{before:mrc,after:changed})).toMatch(/servidor/);
});
it('persiste contrato de cliente externo e manutenção sem obra sem criar obras fictícias',async()=>{
 const mrc=source();mrc.manutencoesEquip=[{id:'maintenance',equipamentoId:'e',data:'2026-12-01',custo:200}];
 const snapshot=buildEquipmentRegistrySnapshot(mrc);
 await db.query("select equipment_registry_sync_legacy('mrc','test',$1::jsonb)",[JSON.stringify(snapshot)]);
 expect((await db.query("select project_id,external_site_id from core_equipment_allocations where company_id='mrc'")).rows).toEqual([{project_id:null,external_site_id:'site'}]);
 expect((await db.query("select project_id,external_site_id,cost from core_equipment_maintenance_events where company_id='mrc'")).rows[0]).toMatchObject({project_id:null,external_site_id:null});
 expect((await db.query("select count(*)::int n from core_projects where company_id='mrc'")).rows[0].n).toBe(0);
 await expect(db.exec(fs.readFileSync('migrations/025_rental_external_sites.down.sql','utf8'))).rejects.toThrow(/Reverta/);
});
