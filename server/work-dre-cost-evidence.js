import {buildFinancialLedger} from '../src/domains/financeiro/ledger.js';
import {closedCompanyDreFor} from './financial-closing-read.js';
import {buildStageCostAttributionReadiness} from '../src/domains/controladoria/stage-cost-attribution.js';
import {getActiveBudgetBaseline} from '../src/domains/orcamentos/calculations.js';
import {isApprovedThirdPartyMeasurement} from '../src/domains/terceirizados/obra-measurements.js';

const costSources=new Set(['nota_fiscal','medicao_terceiro']);
const costEffects=new Set(['cost','cost_reversal']);
const key=row=>JSON.stringify([row.sourceType,String(row.sourceId),row.id]);

export function buildWorkDreCostEvidence(data,{obraId,year,month,sourceType,sourceIds=[],canReadServices=false},canonicalEvents=[]){
 const competence=`${year}-${String(month+1).padStart(2,'0')}`;
 const ids=new Set(sourceIds.map(String));
 const allows=(type,id)=>costSources.has(type)&&(type!=='medicao_terceiro'||canReadServices)&&
  (!sourceType||sourceType===type&&ids.has(String(id)));
 const accepts=row=>row?.obraId===obraId&&row.competence===competence&&costEffects.has(row.effect)&&allows(row.sourceType,row.sourceId);
 const closing=(data.fechamentosFinanceiros||[]).find(row=>row.status==='fechado'&&row.competencia===competence);
 const frozen=closedCompanyDreFor(data,year,month);
 const memorial=frozen?.payload?.memorial;
 // These are the original classifications for these two sources. Residual
 // also contains balancing adjustments, so only actual reversals belong here.
 const saved=memorial?[...(memorial.outrasDiretas||[]).filter(row=>row.sourceType==='nota_fiscal'),
  ...(memorial.tercTotal||[]).filter(row=>row.sourceType==='medicao_terceiro'),
  ...(memorial.costResidual||[]).filter(row=>row.effect==='cost_reversal')].filter(accepts):null;
 const ledger=buildFinancialLedger(data,{supplementalEvents:canonicalEvents});
 const live=ledger.events.filter(accepts);
 const budget=getActiveBudgetBaseline({...data,orcamentos:(data.orcamentos||[]).filter(row=>row.obraId===obraId)},obraId,'controle').budget;
 const stageNames=new Map((budget?.etapas||[]).filter(stage=>stage.id).map(stage=>[String(stage.id),stage.nome||stage.descricao||String(stage.id)]));
 const needsServiceStages=budget&&live.some(row=>row.sourceType==='medicao_terceiro');
 const stageReadiness=needsServiceStages?buildStageCostAttributionReadiness({...data,orcamentos:[budget]},obraId):null;
 const invoices=new Map((data.notasFiscais||[]).map(row=>[String(row.id),row]));
 const measurements=new Map((data.medicoesTerc||[]).filter(row=>row.obraId===obraId).map(row=>[String(row.id),row]));
 const orderIds=new Set((data.pedidos||[]).filter(row=>row.obraId===obraId).map(row=>String(row.id)));
 const contractIds=new Set((data.terceirizados||[]).filter(row=>row.obraId===obraId).map(row=>String(row.id)));
 const noteIds=new Set(live.filter(row=>row.sourceType==='nota_fiscal').map(row=>String(row.sourceId)));
 const issues=ledger.issues.flatMap(issue=>{
  const id=String(issue.sourceId);
  if(issue.sourceType!=='nota_fiscal'||!allows('nota_fiscal',id)||issue.competence!==competence)return [];
  const note=invoices.get(id);
  if(issue.code==='NF_WITHOUT_VALID_ALLOCATION'&&!note?.obraId&&orderIds.has(String(note?.pedidoId)))return [{
   id:`${id}:${issue.code}`,label:`NF ${note.numero||id}`,reason:'Obra pendente na nota vinculada a um pedido desta obra.',
  }];
  if(!noteIds.has(id)||!['NF_ALLOCATION_MISMATCH','INVALID_THIRD_PARTY_INVOICE_LINK','THIRD_PARTY_INVOICE_MISMATCH'].includes(issue.code))return [];
  return [{id:`${id}:${issue.code}`,label:`NF ${note?.numero||id}`,reason:issue.description}];
 });
 for(const measurement of data.medicoesTerc||[]){
  const period=measurement.competencia||String(measurement.data||measurement.dataMedicao||'').slice(0,7);
  if(!measurement.obraId&&period===competence&&contractIds.has(String(measurement.tercId))&&
   allows('medicao_terceiro',measurement.id)&&isApprovedThirdPartyMeasurement(measurement)){
   issues.push({id:`measurement:${measurement.id}`,label:`Medição ${measurement.numero||measurement.id}`,reason:'Obra pendente na medição vinculada a um contrato desta obra.'});
  }
 }
 const stageFor=event=>{
  if(!budget)return {label:'Sem orçamento de controle nesta obra',pending:true};
  if(event.sourceType==='nota_fiscal'){
   const invoice=invoices.get(String(event.sourceId));
   const allocation=(invoice?.rateios||[]).find(row=>row.id&&String(row.id)===String(event.sourceSubId)&&row.obraId===obraId);
   const name=stageNames.get(String(allocation?.etapaId||''));
   return name?{label:name,pending:false}:{label:'Rateio por etapa a conferir',pending:true};
  }
  const measurement=measurements.get(String(event.sourceId));
  const allocatedBase=(measurement?.itens||[]).reduce((sum,item)=>sum+Math.round(Number(item.valor||0)*100),0);
  const pending=stageReadiness?.unallocated.some(item=>item.contractStageId!==undefined&&String(item.sourceId)===String(event.sourceId));
  const confirmed=allocatedBase>0&&allocatedBase===event.amountCents&&!pending;
  return {label:confirmed?'Vínculos às etapas conferidos':'Vínculos às etapas a conferir',pending:!confirmed};
 };
 const currentByKey=new Map(live.map(row=>[key(row),row]));
 const savedByKey=new Map((saved||[]).map(row=>[key(row),row]));
 const rows=[...new Set([...savedByKey.keys(),...currentByKey.keys()])].map(id=>{
  const current=currentByKey.get(id),previous=savedByKey.get(id),origin=previous||current;
  return {id,sourceType:origin.sourceType,sourceId:origin.sourceId,description:origin.description,date:origin.date,
   closedCents:previous?.amountCents??null,currentCents:current?current.amountCents*(current.effect==='cost_reversal'?-1:1):null,
   stage:current?stageFor(current):null};
 });
 return {competence,obraId,closedAt:frozen?.closedAt||closing?.fechadoEm||'',isClosed:Boolean(closing),hasFrozenEvidence:saved!==null,
  rows,issues,closedCents:saved!==null?rows.reduce((sum,row)=>sum+(row.closedCents??0),0):null,
  currentCents:rows.reduce((sum,row)=>sum+(row.currentCents??0),0)};
}
