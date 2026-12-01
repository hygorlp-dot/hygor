import {describe,it,expect} from 'vitest';
import {prepareRentalCompanyTransfer,rentalTransferDigest,rentalTransferCostView} from './rental-company-transfer.js';
import {calcEquipCustoObra,calcEquipFaturamentoEmpresa} from '../src/domains/equipamentos/calculations.js';
import {assertCompanyProjectScope} from './company-project-guard.js';

const source=()=>({obras:[{id:'arcd-work',name:'Obra ARCD'}],equipamentos:[{id:'e',nome:'Máquina',ativo:true,tarifas:{dia:100},proprietarioId:'owner'}],
 proprietariosEquip:[{id:'owner',nome:'Dono'}],locacoesEquip:[{id:'r',equipamentoId:'e',obraId:'arcd-work',inicio:'2026-10-01',fim:'2026-10-03',status:'encerrada',quantidade:2,descontoPct:10}],
 manutencoesEquip:[{id:'m',equipamentoId:'e',data:'2026-10-10',custo:200,obraId:'arcd-work'}],
 equipmentUnavailability:[{id:'u',equipmentId:'e',workId:'arcd-work',type:'maintenance',startDate:'2026-10-10',endDate:'',status:'ativa'}],
 rentalChargeItems:[{id:'item',rentalId:'r',workId:'arcd-work'}],rentalInvoices:[{id:'invoice',rentalId:'r',workId:'arcd-work',openAmountCents:5000}],payments:[],transacoes:[],outrasDesp:[],despesasEmpresa:[]});
const target=()=>({obras:[{id:'mrc-work',name:'Obra MRC'}],equipamentos:[],payments:[{id:'keep',amount:50}]});
const prepare=(a=source(),b=target(),extra={})=>prepareRentalCompanyTransfer({source:a,target:b,expectedSourceDigest:rentalTransferDigest(a),expectedTargetDigest:rentalTransferDigest(b),...extra});

describe('preparação offline da transferência integral de locações',()=>{
 it('transfere domínio completo sem copiar obras, caixa nem vínculos operacionais entre empresas',()=>{
  const a=source(),b=target(),before=JSON.stringify({a,b}),p=prepare(a,b);
  expect(JSON.stringify({a,b})).toBe(before);expect(p.before).toEqual({arcd:a,mrc:b});
  expect(p.after.arcd.equipamentos).toEqual([]);expect(p.after.arcd.locacoesEquip).toEqual([]);
  expect(p.after.mrc.equipamentos[0].id).toBe('e');expect(p.after.mrc.equipmentUnavailability[0]).toMatchObject({id:'u',startDate:'2026-10-10',endDate:'',status:'ativa',workId:'rental-site:arcd:arcd-work'});
  expect(p.after.mrc.obras).toEqual(b.obras);expect(p.after.arcd.obras).toEqual(a.obras);expect(p.after.mrc.payments).toEqual(b.payments);
  expect(p.after.mrc.rentalClientSites).toEqual([{id:'rental-site:arcd:arcd-work',sourceCompanyId:'arcd',sourceProjectId:'arcd-work',label:'Obra ARCD'}]);
  expect(()=>assertCompanyProjectScope(p.after.mrc,{'arcd-work':'arcd','mrc-work':'mrc'},'mrc')).not.toThrow();
  expect(p.report).toMatchObject({publishable:false,remoteWrites:0,costFacts:1});
 });
 it('move receita, repasse e manutenção e preserva custo da obra em qualquer recorte sem duplicar contratos',()=>{
  const a=source(),p=prepare(a);
  expect(calcEquipFaturamentoEmpresa(p.after.mrc,'2026-10')).toEqual(calcEquipFaturamentoEmpresa(a,'2026-10'));
  expect(calcEquipFaturamentoEmpresa(p.after.arcd,'2026-10')).toMatchObject({receita:0,manut:0,custoDono:0});
  for(const [start,end] of [['2026-10-01','2026-10-31'],['2026-10-02','2026-10-02']]){
   expect(calcEquipCustoObra(rentalTransferCostView(p.after.arcd),'arcd-work','2026-10',start,end)).toBe(calcEquipCustoObra(a,'arcd-work','2026-10',start,end));
  }
  const transitional={...p.after.arcd,locacoesEquip:a.locacoesEquip.map(r=>({...r,sourceCompanyId:'mrc'})),equipamentos:a.equipamentos};
  expect(calcEquipCustoObra(rentalTransferCostView(transitional),'arcd-work','2026-10')).toBe(540);
  expect(calcEquipCustoObra(p.after.mrc,'mrc-work','2026-10')).toBe(0);
 });
 it('não encerra nem libera automaticamente contrato de estado contraditório',()=>{
  const a=source();a.locacoesEquip[0]={...a.locacoesEquip[0],fim:'',status:'ativa',lifecycleState:'closed'};
  const p=prepare(a);expect(p.after.mrc.locacoesEquip[0]).toMatchObject({fim:'',status:'ativa',lifecycleState:'closed'});
 });
 it('recusa captura alterada, colisão no destino, referência desconhecida e baixa vinculada',()=>{
  expect(()=>prepare(source(),target(),{expectedSourceDigest:'old'})).toThrow(/captura/);
  const b=target();b.equipamentos=[{id:'e'}];expect(()=>prepare(source(),b)).toThrow(/Identidade/);
  const a=source();a.locacoesEquip[0].obraId='unknown';expect(()=>prepare(a)).toThrow(/obra/);
  const paid=source();paid.payments=[{id:'p',rentalInvoiceId:'invoice',amount:50}];expect(()=>prepare(paid)).toThrow(/vínculo financeiro/);
 });
 it('recusa nova aplicação da preparação e permite recuperação integral pelo before',()=>{
  const p=prepare();expect(()=>prepare(p.after.arcd,p.after.mrc)).toThrow();expect(p.before.arcd).toEqual(source());expect(p.before.mrc).toEqual(target());
 });
});
