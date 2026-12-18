// Uso offline: node ...mjs --prepare-only captura.json diretorio-privado
// Não aceita modo de aplicação nem carrega configuração de banco.
import fs from 'node:fs';
import path from 'node:path';
import {prepareRentalCompanyTransfer,rentalTransferDigest,rentalTransferCostView} from '../../server/rental-company-transfer.js';
import {calcEquipCustoObra,calcEquipFaturamentoEmpresa} from '../../src/domains/equipamentos/calculations.js';
import {availabilityOnDate} from '../../src/domains/equipamentos/availability.js';
import {assertCompanyProjectScope} from '../../server/company-project-guard.js';

const [mode,input,directory]=process.argv.slice(2);
if(mode!=='--prepare-only'||!input||!directory)throw Error('Informe --prepare-only, captura local e diretório privado. Nenhuma aplicação é permitida.');
const data=JSON.parse(fs.readFileSync(path.resolve(input),'utf8'));
const plan=prepareRentalCompanyTransfer({source:data.arcd,target:data.mrc,expectedSourceDigest:rentalTransferDigest(data.arcd),expectedTargetDigest:rentalTransferDigest(data.mrc)});
const years=new Set([2026]);
for(const row of [...(data.arcd.locacoesEquip||[]),...(data.arcd.manutencoesEquip||[])])for(const value of [row.inicio,row.fim,row.data])if(/^20\d{2}-/.test(value||''))years.add(Number(value.slice(0,4)));
const errors=[],monthly=[];let workChecks=0;
for(const year of years)for(let month=1;month<=12;month++){
 const ym=`${year}-${String(month).padStart(2,'0')}`,end=`${ym}-${String(new Date(year,month,0).getDate()).padStart(2,'0')}`;
 const before=calcEquipFaturamentoEmpresa(data.arcd,ym),after=calcEquipFaturamentoEmpresa(plan.after.mrc,ym),priorTarget=calcEquipFaturamentoEmpresa(data.mrc,ym);
 for(const key of Object.keys(before))if(Math.abs(Number(after[key])-Number(before[key])-Number(priorTarget[key]))>0.005)errors.push(`Resultado da locadora divergiu em ${ym}/${key}.`);
 for(const work of data.arcd.obras||[])for(const [start,finish] of [[`${ym}-01`,end],[`${ym}-06`,`${ym}-20`],[`${ym}-21`,`${month===12?year+1:year}-${String(month===12?1:month+1).padStart(2,'0')}-05`]]){
  workChecks++;if(Math.abs(calcEquipCustoObra(data.arcd,work.id,ym,start,finish)-calcEquipCustoObra(rentalTransferCostView(plan.after.arcd),work.id,ym,start,finish))>0.005)errors.push(`Custo da obra divergiu em ${ym}.`);
 }
 if(before.receita||before.manut||priorTarget.receita)monthly.push({ym,sourceBefore:before,sourceAfter:calcEquipFaturamentoEmpresa(plan.after.arcd,ym),destinationAfter:after});
}
const projectCompanies=Object.fromEntries(Object.entries(data).flatMap(([company,d])=>(d.obras||[]).map(w=>[w.id,company])));
assertCompanyProjectScope(plan.after.mrc,projectCompanies,'mrc');
let capacityChecks=0;
for(const equipment of data.arcd.equipamentos){
 const next=plan.after.mrc.equipamentos.find(e=>e.id===equipment.id);
 const before=availabilityOnDate(data.arcd,equipment,'2026-12-01'),after=availabilityOnDate(plan.after.mrc,next,'2026-12-01');
 capacityChecks++;for(const key of ['total','livre'])if(before[key]!==after[key])errors.push('Disponibilidade alterada na transferência.');
}
if(errors.length)throw Error(errors.join('\n'));
const report={...plan.report,validated:true,workChecks,capacityChecks,monthly,limits:'Conferência do domínio de equipamentos e sua contribuição ao DRE. Não é validação integral dos demais domínios nem aplicação no ERP.'};
fs.mkdirSync(path.resolve(directory),{recursive:true});
for(const [filename,value] of Object.entries({'transfer-prepared.json':plan.after,'rollback.json':plan.before,'transfer-report.json':report}))fs.writeFileSync(path.join(path.resolve(directory),filename),JSON.stringify(value,null,2),{flag:'wx',mode:0o600});
console.log(JSON.stringify({counts:report.counts,workChecks,capacityChecks,validated:true,publishable:false,remoteWrites:0,output:path.resolve(directory)}));
