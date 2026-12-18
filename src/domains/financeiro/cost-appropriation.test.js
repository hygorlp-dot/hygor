import {it,expect} from 'vitest';
import {applyOperationalCommand} from '../sync/operational-commands.js';
import {COST_CONTROL_COMMAND,costPlanningFingerprint} from './cost-control.js';
import {buildFinancialLedger,selectDRE,selectCashFlow} from './ledger.js';
import {workStageCosts} from './work-stage-costs.js';
import {costAppropriationTotals,readCostAppropriation} from './cost-appropriation.js';
import {buildRequestedDreProjectionRows} from '../../../server/dre-projection.js';
import {validateOperationalCommandScope} from '../../../server/operational-command-policy.js';

const fixture=()=>({config:{},employees:[],attendance:{},obras:[{id:'a',name:'Obra sintética',startDate:'2026-10-01'}],budgetBaselines:[{obraId:'a',tipo:'controle',ativo:true,budgetId:'b'}],
 orcamentos:[{id:'b',obraId:'a',etapas:[{id:'s',nome:'Estrutura'},{id:'c1',parentId:'s',nome:'Concreto'},{id:'p',nome:'Instalações'},{id:'c2',parentId:'p',nome:'Elétrica'}],itens:[{id:'i1',etapaId:'c1',descricao:'Concreto',quantidade:10,precoUnit:100},{id:'i2',etapaId:'c2',descricao:'Elétrica',quantidade:10,precoUnit:100}]}],
 notasFiscais:[{id:'nf',obraId:'a',status:'aprovada',competencia:'2026-10',emissao:'2026-10-01',valorBruto:400,pagamentos:[{id:'pay',data:'2026-10-02',valor:100}],documentos:[]}],outrasDesp:[{id:'d',obraId:'a',data:'2026-10-02',valor:50}]});
const command=(p={},over={})=>({type:COST_CONTROL_COMMAND.COST_ALLOCATION_SAVED,actorId:'u',actorRole:'financeiro',expectedVersion:0,idempotencyKey:'appropriation-test-00001',now:'2026-10-30T12:00:00Z',payload:{obraId:'a',budgetId:'b',sourceType:'nota_fiscal',sourceId:'nf',sourceSubId:'principal',sourceAmountCents:40000,note:'Conferência sintética por serviço',allocations:[{stageId:'c1',itemId:'i1',amountCents:10000},{stageId:'c2',itemId:'i2',amountCents:20000}],...p},...over});
const report=d=>workStageCosts(d,buildFinancialLedger(d),'a','2026-10-30');
const saved=(data,c=command())=>{const r=applyOperationalCommand(data,c);expect(r.ok,r.reason).toBe(true);return r;};

it('distribui por serviço e mantém saldo explícito, sem mudar DRE, caixa, IDs ou documentos',()=>{
 const d=fixture(),before=buildFinancialLedger(d),r=saved(d),after=buildFinancialLedger(r.data);
 expect(selectDRE(before).events.filter(e=>e.effect==='cost').reduce((s,e)=>s+e.amountCents,0)).toBe(45000);
 expect(selectDRE(after)).toEqual(selectDRE(before));expect(selectCashFlow(after)).toEqual(selectCashFlow(before));expect(after.events).toEqual(before.events);
 expect(r.data.notasFiscais[0].pagamentos).toEqual(d.notasFiscais[0].pagamentos);expect(r.data.notasFiscais[0].documentos).toEqual(d.notasFiscais[0].documentos);expect(r.data.orcamentos).toBe(d.orcamentos);
 const rows=report(r.data);expect(rows.totals.incurred).toBe(45000);expect(rows.rows.find(x=>x.id==='s').incurred).toBe(10000);expect(rows.rows.find(x=>x.id==='p').incurred).toBe(20000);expect(rows.rows.find(x=>x.id==='unassigned').incurred).toBe(15000);
 expect(costAppropriationTotals(rows.budget,rows.rows).map(({stageId,itemId,cents})=>[stageId,itemId,cents])).toEqual([
  ['s','',10000],['c1','',10000],['p','',20000],['c2','',20000],['c1','i1',10000],['c2','i2',20000],
 ]);
 expect(r.summary.unassignedCents).toBe(10000);expect(applyOperationalCommand(r.data,command())).toMatchObject({ok:true,idempotent:true});expect(costPlanningFingerprint(r.data,'a')).not.toBe(costPlanningFingerprint(d,'a'));
 const requests=[{scope:'a',year:2026,month:9,period:'mes'}],baseline=buildRequestedDreProjectionRows(d,requests);expect(baseline).toHaveLength(1);expect(buildRequestedDreProjectionRows(r.data,requests)).toEqual(baseline);
});
it('recusa excesso, centavos inválidos, destino repetido, item movido e orçamento divergente',()=>{
 const d=fixture();for(const p of [{allocations:[{stageId:'c1',itemId:'i1',amountCents:40001}]},{allocations:[{stageId:'c1',itemId:'i1',amountCents:1.2}]},{allocations:[{stageId:'c1',itemId:'i1',amountCents:0}]},{allocations:[{stageId:'c1',itemId:'i1',amountCents:1},{stageId:'c1',itemId:'i1',amountCents:2}]},{allocations:[{stageId:'c2',itemId:'i1',amountCents:100}]},{budgetId:'outro'},{sourceAmountCents:30000}])expect(applyOperationalCommand(d,command(p)).ok).toBe(false);
});
it('recusa conflito de versão, fonte de outra obra e período fechado',()=>{
 const d=fixture();expect(applyOperationalCommand(d,command({}, {expectedVersion:1})).ok).toBe(false);expect(applyOperationalCommand(d,command({obraId:'outra'})).ok).toBe(false);
 d.fechamentosFinanceiros=[{competencia:'2026-10',status:'fechado'}];expect(applyOperationalCommand(d,command())).toMatchObject({ok:false,reason:expect.stringContaining('fechado')});
});
it('conserva o rateio financeiro por obra e admite distribuir apenas o custo da obra escolhida',()=>{
 const d=fixture();d.notasFiscais[0].rateios=[{id:'r1',obraId:'a',valor:200},{id:'r2',obraId:'outra',valor:200}];
 const r=saved(d,command({sourceSubId:'r1',sourceAmountCents:20000,allocations:[{stageId:'c1',itemId:'i1',amountCents:15000}]}));
 expect(r.data.notasFiscais[0].rateios).toEqual(d.notasFiscais[0].rateios);expect(buildFinancialLedger(r.data).events).toEqual(buildFinancialLedger(d).events);expect(report(r.data).totals.incurred).toBe(25000);
});
it('devolve valor de destino removido à pendência sem inventar outro vínculo',()=>{
 const r=saved(fixture()),d=r.data;d.orcamentos[0].itens=d.orcamentos[0].itens.filter(i=>i.id!=='i1');const event=buildFinancialLedger(d).events.find(e=>e.sourceType==='nota_fiscal'&&e.effect==='cost');
 expect(readCostAppropriation(d.notasFiscais[0],event,d.orcamentos[0])).toMatchObject({unassignedCents:20000,parts:[{itemId:'i2',amountCents:20000}]});expect(report(d).totals.incurred).toBe(45000);
});
it('aceita subetapa sem serviço e a retirada explícita de toda a distribuição',()=>{
 const d=fixture(),r=saved(d,command({allocations:[{stageId:'c1',amountCents:40000}]}));expect(report(r.data).rows.find(x=>x.id==='s').incurred).toBe(40000);
 const clear=saved(r.data,command({allocations:[]},{expectedVersion:1,idempotencyKey:'appropriation-clear-00002'}));expect(report(clear.data).rows.find(x=>x.id==='unassigned').incurred).toBe(45000);
});
it('recusa API direta de perfil/obra sem permissão e aceita o papel autorizado',()=>{
 const data=fixture(),c=command();for(const user of [{role:'engenheiro',obraId:'a'},{role:'financeiro',obraId:'outra'}])expect(validateOperationalCommandScope({data,user,command:c}).ok).toBe(false);
 expect(validateOperationalCommandScope({data,user:{role:'financeiro',obraId:'a'},command:c}).ok).toBe(true);
});
it('atende despesa e medição de terceiro, sem duplicar a nota espelhada',()=>{
 const d=fixture();const expense=saved(d,command({sourceType:'outra_despesa',sourceId:'d',sourceSubId:'',sourceAmountCents:5000,allocations:[{stageId:'c1',itemId:'i1',amountCents:3000}]}));expect(report(expense.data).totals.incurred).toBe(45000);
 d.medicoesTerc=[{id:'m',obraId:'a',tercId:'t',status:'aprovada',data:'2026-10-01',total:400}];d.notasFiscais[0].medicaoTercId='m';
 const before=buildFinancialLedger(d),result=saved(d,command({sourceType:'medicao_terceiro',sourceId:'m',sourceSubId:'',sourceAmountCents:40000}));expect(buildFinancialLedger(result.data).events).toEqual(before.events);expect(report(result.data).totals.incurred).toBe(45000);
 expect(applyOperationalCommand(d,command()).ok).toBe(false);
});
