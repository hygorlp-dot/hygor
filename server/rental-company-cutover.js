import {prepareRentalCompanyTransfer,rentalTransferDigest} from './rental-company-transfer.js';
import {buildRentalCounterpartCosts} from './rental-cost-bridge.js';
import {calcEquipCustoObra,calcEquipFaturamentoEmpresa} from '../src/domains/equipamentos/calculations.js';
import {validateClosedCompanyDreMutation} from './closed-dre-mutation-guard.js';
import {assertCompanyProjectScope} from './company-project-guard.js';
import {decodeAppData,encodeAppData} from './data-codec.js';
import {DOMAIN_FIELDS} from './domain-row-routing.js';

export const RENTAL_CUTOVER_ID='rental-company-mrc-20261201-v1';
export function rentalCompanyCutoverRows(rows,plan){
 const core='arced_ponto_v1',equip=core+'__equipamentos';
 const fields=DOMAIN_FIELDS.equipamentos.filter(k=>k!=='operationalCommandReceipts');
 return rows.filter(row=>[core,equip].includes(row.key)).map(row=>{
  const value={...decodeAppData(row.value)},after=plan.after[row.company_id];
  if(row.key===core){for(const field of fields)delete value[field];if(row.company_id==='arcd')value.equipmentRentalCostFacts=after.equipmentRentalCostFacts;}
  else for(const field of fields){if(Object.hasOwn(after,field))value[field]=after[field];else delete value[field];}
  return {...row,value:encodeAppData(value)};
 });
}
export function planActiveRentalCompanyCutover(source,target){
 const plan=prepareRentalCompanyTransfer({source,target,expectedSourceDigest:rentalTransferDigest(source),expectedTargetDigest:rentalTransferDigest(target)});
 plan.after.arcd.rentalCompanyTransfer={...plan.after.arcd.rentalCompanyTransfer,id:RENTAL_CUTOVER_ID,status:'active',role:'source'};
 plan.after.mrc.rentalCompanyTransfer={...plan.after.mrc.rentalCompanyTransfer,id:RENTAL_CUTOVER_ID,status:'active',role:'destination'};
 const facts=buildRentalCounterpartCosts(plan.after.mrc,'mrc');
 plan.after.arcd.equipmentRentalCostFacts=[...(source.equipmentRentalCostFacts||[]).filter(f=>f.sourceCompanyId!=='mrc'),...facts];
 const projectCompanies=Object.fromEntries([...(source.obras||[]).map(w=>[w.id,'arcd']),...(target.obras||[]).map(w=>[w.id,'mrc'])]);
 for(const company of ['arcd','mrc'])assertCompanyProjectScope(plan.after[company],projectCompanies,company);
 for(const [before,after]of [[source,plan.after.arcd],[target,plan.after.mrc]])if(!validateClosedCompanyDreMutation({before,after}).ok)throw Error('A transferência alteraria competência fechada. Reabra o período antes de aplicar.');
 const years=new Set([new Date().getFullYear()]);
 for(const row of [...(source.locacoesEquip||[]),...(source.manutencoesEquip||[])])for(const value of [row.inicio,row.fim,row.data])if(/^20\d{2}-/.test(value||''))years.add(Number(value.slice(0,4)));
 let workChecks=0;
 const monthly=[];
 for(const year of years)for(let month=1;month<=12;month++){
  const ym=`${year}-${String(month).padStart(2,'0')}`,end=`${ym}-${String(new Date(year,month,0).getDate()).padStart(2,'0')}`;
  const before=calcEquipFaturamentoEmpresa(source,ym),after=calcEquipFaturamentoEmpresa(plan.after.mrc,ym),priorTarget=calcEquipFaturamentoEmpresa(target,ym);
  for(const key of ['receita','receitaBruta','descontos','custoDono','manut','lucro'])if(Math.abs(after[key]-before[key]-priorTarget[key])>0.005)throw Error(`A contribuição da locadora divergiu em ${ym}.`);
  for(const work of source.obras||[])for(const [start,finish]of [[`${ym}-01`,end],[`${ym}-06`,`${ym}-20`],[`${ym}-21`,`${month===12?year+1:year}-${String(month===12?1:month+1).padStart(2,'0')}-05`]]){
   workChecks++;
   if(Math.abs(calcEquipCustoObra(source,work.id,ym,start,finish)-calcEquipCustoObra(plan.after.arcd,work.id,ym,start,finish))>0.005)throw Error(`O custo da obra divergiu em ${ym}.`);
  }
  if(before.receita||before.manut)monthly.push({ym,before,after});
 }
 return {...plan,report:{...plan.report,id:RENTAL_CUTOVER_ID,publishable:true,blockers:[],workChecks,monthly,sourceDigest:rentalTransferDigest(source),targetDigest:rentalTransferDigest(target)}};
}
