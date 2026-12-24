// @vitest-environment node
import {beforeAll,afterAll,it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
import {buildRentalCounterpartCosts,replaceCounterpartCosts,syncRentalCounterpartCosts} from './rental-cost-bridge.js';
import {calcEquipCustoObra,calcEquipFaturamentoEmpresa} from '../src/domains/equipamentos/calculations.js';
import {buildRequestedDreProjectionRows} from './dre-projection.js';
import {authorizeSectionChanges} from './section-authorizations.js';
const site={id:'site',label:'Obra cliente',sourceCompanyId:'arcd',sourceProjectId:'work'};
const source=()=>({rentalCompanyTransfer:{status:'active',role:'destination'},rentalClientSites:[site],equipamentos:[{id:'e',nome:'Máquina',tarifas:{dia:100}}],locacoesEquip:[{id:'r',obraId:'site',equipamentoId:'e',inicio:'2026-12-01',fim:'',status:'ativa'}],manutencoesEquip:[]});
// Baixa confirmada da fatura de dezembro (receita de locação pelo recebido,
// decisão do responsável em 24/12/2026).
const withReceipt=(data,workId='site')=>({...data,
 rentalInvoices:[{id:'fat-r',rentalId:'r',workId,competence:'2026-12',status:'paid',netAmountCents:310000}],
 rentalInvoiceReceipts:[{id:'baixa-r',invoiceId:'fat-r',rentalId:'r',workId,transactionId:'pix-r',status:'confirmed',amountCents:310000,paymentDate:'2026-12-28'}],
 transacoes:[{id:'pix-r',valor:3100,status:'conciliado'}]});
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
 for(const file of ['20260725_financial_engine.sql','20260725_append_only_audit.sql'])await db.exec(fs.readFileSync(`migrations/${file}`,'utf8'));
},30000);
afterAll(async()=>db?.close());
it('sincroniza término e tarifa na mesma transação, mantendo caixa e demais dados ARCD',async()=>{
 const mrc=source(),arcd=recipient();
 await db.query("insert into company_app_data(company_id,key,value) values('arcd','arced_ponto_v1',$1)",[JSON.stringify(arcd)]);
 await db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:mrc,trusted:mrc}));
 let next=(await db.query("select value from company_app_data where company_id='arcd'")).rows[0].value;
 expect(calcEquipCustoObra(next,'work','2026-12')).toBe(3100);expect(next.payments).toEqual(arcd.payments);
 // custo na obra da ARCD; receita na MRC só pelo recebido; sem custo do mesmo fato na MRC
 const empresa=data=>buildRequestedDreProjectionRows(data,[{year:2026,month:11,period:'mes',scope:'empresa'}])[0].payload;
 expect(empresa(mrc)).toMatchObject({faturamento:0,equipReceita:0,equipReceitaCompetencia:3100,totalCustos:0,lucroBruto:0});
 expect(empresa(withReceipt(mrc))).toMatchObject({faturamento:3100,equipReceita:3100,totalCustos:0,lucroBruto:3100});
 expect(buildRequestedDreProjectionRows(next,[{year:2026,month:11,period:'mes',scope:'empresa'}])[0].payload).toMatchObject({faturamento:0,totalCustos:3100});
 const changed=structuredClone(mrc);changed.locacoesEquip[0].fim='2026-12-01';changed.equipamentos[0].tarifas.dia=125;
 await db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:changed,trusted:mrc}));
 next=(await db.query("select value from company_app_data where company_id='arcd'")).rows[0].value;
 expect(calcEquipCustoObra(next,'work','2026-12')).toBe(125);expect(next.payments).toEqual(arcd.payments);
 const workDre=buildRequestedDreProjectionRows(next,[{year:2026,month:11,period:'mes',scope:'work'}])[0].payload;
 expect(workDre.equipCost).toBe(125);
 expect(calcEquipFaturamentoEmpresa(next,'2026-12').receita).toBe(0);
});
it('cliente externo da locadora: só receita na MRC, sem custo de obra nem projeção para a ARCD',()=>{
 const mrc={...source(),rentalExternalClients:[{id:'rental-client:c1',label:'Construtora Alfa',active:true}]};
 mrc.locacoesEquip=[{...mrc.locacoesEquip[0],obraId:'rental-client:c1'}];
 expect(buildRentalCounterpartCosts(mrc,'mrc')).toEqual([]);
 const empresa=data=>buildRequestedDreProjectionRows(data,[{year:2026,month:11,period:'mes',scope:'empresa'}])[0].payload;
 // Receita pelo recebido: sem baixa fica só a referência; com baixa de 3.100 entra.
 expect(empresa(mrc)).toMatchObject({faturamento:0,equipReceitaCompetencia:3100,totalCustos:0});
 expect(empresa(withReceipt(mrc,'rental-client:c1'))).toMatchObject({faturamento:3100,equipReceita:3100,totalCustos:0});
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
 expect(authorizeSectionChanges({role:'admin'},{rentalClientWorks:[{id:'rental-site:arcd:forjada'}]},{before:mrc,after:{...mrc,rentalClientWorks:[{id:'rental-site:arcd:forjada'}]}})).toMatch(/somente leitura/);
});
it('lança custo em obra ativa da ARCD escolhida depois da transferência e recusa obra inativa',async()=>{
 const arcd={obras:[{id:'work',name:'Obra',status:'active'},{id:'nova',name:'Obra nova',status:'active'},{id:'parada',name:'Pausada',status:'paused'}],equipmentRentalCostFacts:[]};
 await db.query("update company_app_data set value=$1 where company_id='arcd'",[JSON.stringify(arcd)]);
 const mrc=source();mrc.locacoesEquip.push({id:'r2',obraId:'rental-site:arcd:nova',equipamentoId:'e',inicio:'2026-12-10',fim:'2026-12-11',status:'ativa'});
 await db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:mrc,trusted:mrc}));
 const next=(await db.query("select value from company_app_data where company_id='arcd'")).rows[0].value;
 expect(calcEquipCustoObra(next,'nova','2026-12')).toBe(200);
 expect(next.equipmentRentalCostFacts.find(f=>f.sourceRentalId==='r2')).toMatchObject({targetCompanyId:'arcd',obraId:'nova'});
 const inactive=structuredClone(mrc);inactive.locacoesEquip.push({id:'r3',obraId:'rental-site:arcd:parada',equipamentoId:'e',inicio:'2026-12-10',fim:'',status:'ativa'});
 await expect(db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:inactive,trusted:mrc}))).rejects.toMatchObject({code:'COUNTERPART_WORK_INACTIVE'});
 const missing=structuredClone(mrc);missing.locacoesEquip.push({id:'r4',obraId:'rental-site:arcd:inexistente',equipamentoId:'e',inicio:'2026-12-10',fim:'',status:'ativa'});
 await expect(db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:missing,trusted:mrc}))).rejects.toMatchObject({code:'COUNTERPART_WORK_MISSING'});
 expect((await db.query("select value from company_app_data where company_id='arcd'")).rows[0].value).toEqual(next);
});
it('mantém o custo dos contratos transferidos com obraId vazio e local em rentalSiteReferences',async()=>{
 const arcd={obras:[{id:'work',name:'Obra',status:'done'},{id:'parada',name:'Pausada',status:'paused'}],equipmentRentalCostFacts:[]};
 const transferred=source();
 transferred.locacoesEquip=[{id:'r',obraId:'',rentalSiteReferences:{obraId:'site'},equipamentoId:'e',inicio:'2026-12-01',fim:'',status:'ativa'}];
 arcd.equipmentRentalCostFacts=buildRentalCounterpartCosts(transferred,'mrc');
 expect(arcd.equipmentRentalCostFacts).toHaveLength(1);
 await db.query("update company_app_data set value=$1 where company_id='arcd'",[JSON.stringify(arcd)]);
 // Gravar qualquer outra coisa na MRC não pode apagar o custo da obra (mesmo já concluída).
 await db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:transferred,trusted:transferred}));
 const next=(await db.query("select value from company_app_data where company_id='arcd'")).rows[0].value;
 expect(calcEquipCustoObra(next,'work','2026-12')).toBe(3100);
 // Mudar o contrato para obra pausada é recusado.
 const moved=structuredClone(transferred);moved.locacoesEquip[0].rentalSiteReferences={obraId:'rental-site:arcd:parada'};
 await expect(db.transaction(tx=>syncRentalCounterpartCosts({transaction:tag(tx),companyId:'mrc',data:moved,trusted:transferred}))).rejects.toMatchObject({code:'COUNTERPART_WORK_INACTIVE'});
});
