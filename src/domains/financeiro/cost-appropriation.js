import {buildFinancialLedger} from './ledger.js';
import {budgetHierarchyError} from '../orcamentos/hierarchy.js';

export const COST_APPROPRIATION_SOURCES={nota_fiscal:'notasFiscais',outra_despesa:'outrasDesp',medicao_terceiro:'medicoesTerc'};

// Destinos são identidades do orçamento de controle, nunca descrição/código.
export function costAppropriationTargets(budget){
 if(!budget||budgetHierarchyError(budget))return [];
 const stages=new Map(budget.etapas.map(s=>[s.id,s]));
 const path=id=>{const names=[];let stage=stages.get(id);while(stage){names.unshift(stage.nome||'Etapa');stage=stages.get(stage.parentId);}return names.join(' / ');};
 return [...budget.etapas.map(s=>({key:JSON.stringify(['stage',s.id]),stageId:s.id,itemId:'',label:path(s.id)})),
  ...budget.itens.filter(i=>i.tipo!=='titulo').map(i=>({key:JSON.stringify(['item',i.id]),stageId:i.etapaId,itemId:i.id,label:`${path(i.etapaId)} / ${i.codigo?i.codigo+' · ':''}${i.descricao||i.nome||'Serviço'}`}))];
}

export function costAppropriationTotals(budget, rows){
 const stages=new Map((budget?.etapas||[]).map(stage=>[stage.id,stage]));
 const totals=new Map();
 const add=(key,value)=>totals.set(key,(totals.get(key)||0)+value);
 for(const row of rows){
  for(const event of row.entries.incurred){
   const part=event.appropriation;
   if(part?.itemId)add(JSON.stringify(['item',part.itemId]),event.amountCents);
   let stage=stages.get(part?.stageId||event.appropriationStageId);
   const visited=new Set();
   while(stage&&!visited.has(stage.id)){
    visited.add(stage.id);
    add(JSON.stringify(['stage',stage.id]),event.amountCents);
    stage=stages.get(stage.parentId);
   }
  }
 }
 return costAppropriationTargets(budget).filter(target=>totals.has(target.key))
  .map(target=>({...target,cents:totals.get(target.key)}));
}

export function readCostAppropriation(record,event,budget){
 const saved=record?.costAppropriations?.[event.id];
 if(!saved)return null;
 const whole=message=>({parts:[],unassignedCents:event.amountCents,issues:[message],saved});
 if(saved.budgetId!==budget?.id||saved.obraId!==event.obraId)return whole('O orçamento de controle mudou. Reconfira a distribuição.');
 if(saved.sourceAmountCents!==event.amountCents)return whole('O valor da origem mudou. Reconfira a distribuição.');
 if(!Array.isArray(saved.entries)||saved.entries.length>100)return whole('Distribuição inválida. Reconfira a origem.');
 const total=saved.entries.reduce((n,e)=>n+(Number.isSafeInteger(e.amountCents)&&e.amountCents>0?e.amountCents:NaN),0);
 if(!Number.isSafeInteger(total)||total>event.amountCents)return whole('A distribuição excede ou diverge do valor de origem.');
 const targets=costAppropriationTargets(budget),seen=new Set(),parts=[],issues=[];
 for(const entry of saved.entries){
  const target=targets.find(t=>t.stageId===entry.stageId&&t.itemId===(entry.itemId||''));
  const key=JSON.stringify([entry.stageId,entry.itemId||'']);
  if(!target||seen.has(key)){issues.push('Destino removido, movido ou ambíguo. O valor permanece sem apropriação.');continue;}
  seen.add(key);parts.push({...entry,label:target.label});
 }
 return {parts,unassignedCents:event.amountCents-parts.reduce((n,e)=>n+e.amountCents,0),issues,saved};
}

export function costAppropriationSource(data,payload){
 const key=COST_APPROPRIATION_SOURCES[payload.sourceType];
 const records=(data[key]||[]).filter(r=>String(r.id)===String(payload.sourceId));
 if(!key||records.length!==1)return {error:'A origem não é única ou não está disponível.'};
 const record=records[0];
 const events=buildFinancialLedger(data).events.filter(e=>e.effect==='cost'&&e.sourceType===payload.sourceType&&String(e.sourceId)===String(record.id)&&e.obraId===payload.obraId&&String(e.sourceSubId||'')===String(payload.sourceSubId||''));
 if(events.length!==1||!Number.isSafeInteger(events[0].amountCents)||events[0].amountCents<=0)return {error:'Não há um custo reconhecido único para esta origem e obra.'};
 return {key,record,event:events[0]};
}

export function detailedAppropriationPatch(data,command,budget,audit){
 const p=command.payload,source=costAppropriationSource(data,p);
 if(source.error)return {error:source.error};
 const {record,event}=source;
 if(command.expectedVersion==null||Number(command.expectedVersion)!==Number(record.version||0))return {error:'O lançamento foi alterado por outra pessoa. Atualize a conferência.'};
 if(p.sourceAmountCents!==event.amountCents)return {error:'O valor da origem mudou. Atualize a conferência.'};
 if(!Array.isArray(p.allocations)||p.allocations.length>100)return {error:'Informe até 100 destinos nesta distribuição.'};
 const targets=costAppropriationTargets(budget),seen=new Set(),entries=[];
 if(!targets.length)return {error:'A hierarquia do orçamento está inválida. Confira etapas e serviços.'};
 let total=0;
 for(const row of p.allocations){
  if(!row||!Number.isSafeInteger(row.amountCents)||row.amountCents<=0)return {error:'Informe valores positivos em centavos para os destinos.'};
  const target=targets.find(t=>t.stageId===row.stageId&&t.itemId===(row.itemId||''));
  if(!target||seen.has(target.key))return {error:'Escolha destinos atuais e sem repetição do orçamento de controle.'};
  seen.add(target.key);total+=row.amountCents;
  if(!Number.isSafeInteger(total)||total>event.amountCents)return {error:'A soma dos destinos não pode superar o custo de origem.'};
  entries.push({stageId:target.stageId,itemId:target.itemId,amountCents:row.amountCents});
 }
 const saved={budgetId:budget.id,obraId:p.obraId,sourceSubId:event.sourceSubId||'',sourceAmountCents:event.amountCents,entries,...audit};
 return {...source,saved,patch:{costAppropriations:{...record.costAppropriations,[event.id]:saved}},unassignedCents:event.amountCents-total};
}
