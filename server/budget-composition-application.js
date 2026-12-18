import {createHash} from 'node:crypto';
import {podeAcessarAba} from '../src/domains/administracao/abas-acesso.js';
import {orcamentoAprovado} from '../src/domains/orcamentos/budget-approval.js';
import {custoComponentes} from '../src/domains/orcamentos/composition-search.js';

const error=(status,message)=>({kind:'error',status,error:message});
const unit=value=>String(value||'').trim().toUpperCase().replaceAll('³','3').replaceAll('²','2');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

function compositionVersion(composition) {
  if(!composition)return null;
  const {id,codigo,descricao,unidade,itens}=composition;
  if(!id||!codigo||!descricao||!unit(unidade)||!Array.isArray(itens)||!itens.length)return null;
  if(itens.some(row=>!row||!Number.isFinite(Number(row.coeficiente))||!(Number(row.coeficiente)>0)||
    row.precoUnit==null||row.precoUnit===''||!Number.isFinite(Number(row.precoUnit))||Number(row.precoUnit)<0))return null;
  const components=itens.map(({id,fonte,tipoItem,codigo,descricao,unidade,coeficiente,precoUnit,dataBase,uf})=>({
    id,fonte,tipoItem,codigo,descricao,unidade,coeficiente:Number(coeficiente),precoUnit:Number(precoUnit),dataBase,uf,
  }));
  const cost=custoComponentes(components);
  if(!Number.isFinite(cost))return null;
  const snapshot={id,codigo,descricao,unidade,components,precoUnit:cost};
  return {...snapshot,version:digest(snapshot)};
}

export function retainBudgetCompositionHistory(before, after, archivedAt) {
  const previous=before.composicoesEmpresa||[];
  const next=Array.isArray(after.composicoesEmpresa)?after.composicoesEmpresa:[];
  const latestById=new Map(next.map(row=>[row?.id,row]));
  const history=before.budgetCompositionHistory||[];
  const archived=new Set(history.map(row=>JSON.stringify([row.id,row.version])));
  const additions=[];
  for(const row of previous){
    const latest=latestById.get(row?.id);
    if(!latest||row===latest)continue;
    const version=compositionVersion(row);
    if(!version)continue;
    const key=JSON.stringify([version.id,version.version]);
    if(!archived.has(key)&&compositionVersion(latest)?.version!==version.version){
      archived.add(key);
      additions.push({...version,archivedAt});
    }
  }
  if(additions.length||Object.hasOwn(before,'budgetCompositionHistory')){
    return {...after,budgetCompositionHistory:[...additions,...history]};
  }
  return after;
}

function eligibleVersions(data, item) {
  const available=data.composicoesEmpresa||[];
  const activeIds=new Set(available.map(row=>row?.id));
  const latest=available.map(compositionVersion).filter(Boolean);
  const latestById=new Map(latest.map(row=>[row.id,row.version]));
  const historical=(data.budgetCompositionHistory||[])
    .filter(row=>activeIds.has(row.id)&&latestById.get(row.id)!==row.version);
  return [...latest,...historical].filter(row=>unit(row.unidade)===unit(item.unidade));
}

export function previewBudgetComposition(data,actorId,{budgetId,itemId}) {
  const actor=(data.usuarios||[]).find(user=>user.id===actorId);
  if(!['admin','engenheiro','engenheiro_auditor'].includes(actor?.role)||actor.active===false||!podeAcessarAba(actor,'orc')){
    return error(403,'Seu perfil não pode aplicar composições em orçamentos.');
  }
  const budget=(data.orcamentos||[]).find(row=>row.id===budgetId);
  if(!budget)return error(404,'Orçamento não encontrado nesta empresa.');
  if(actor.obraId&&String(actor.obraId)!==String(budget.obraId))return error(403,'O orçamento está fora do seu escopo de obra.');
  const isBaseline=(data.budgetBaselines||[]).some(row=>row.budgetId===budget.id&&row.ativo!==false);
  if(orcamentoAprovado(budget)||budget.lockedAt||isBaseline||String(budget.versionStatus||budget.status||'rascunho')!=='rascunho'){
    return error(409,'Abra um orçamento em rascunho para aplicar uma composição.');
  }
  const item=(budget.itens||[]).find(row=>row.id===itemId&&row.tipo!=='titulo');
  if(!item)return error(404,'Item não encontrado no orçamento.');
  const compositions=eligibleVersions(data,item);
  return {kind:'preview',budget,item,compositions,
    version:digest([budget.id,budget.obraId,budget.versionId||'',budget.versionNumber||1,item.id,item.etapaId||'',
      item.codigo||'',item.descricao||'',item.unidade||'',Number(item.quantidade||0),Number(item.precoUnit||0),
      item.fonte||'',item.composicao||'',item.composicaoPropriaVersao?.version||''])};
}

export function applyBudgetComposition(data,actorId,input,now) {
  const preview=previewBudgetComposition(data,actorId,input);
  if(preview.kind==='error')return preview;
  const {budget,item,compositions,version}=preview;
  const chosen=compositions.find(row=>row.id===input.compositionId&&row.version===input.compositionVersion);
  if(!chosen)return error(409,'A versão da composição está indisponível. Consulte a biblioteca novamente.');
  const next={...item,fonte:'PRÓPRIA',codigo:chosen.codigo,descricao:chosen.descricao,
    precoUnit:chosen.precoUnit,precoRef:chosen.precoUnit,composicao:JSON.stringify(chosen.components),detailUrl:'',codigoNaoEncontrado:false,
    baseData:'',baseUf:'',composicaoPropriaVersao:{id:chosen.id,version:chosen.version}};
  if(Object.keys(next).every(key=>JSON.stringify(next[key])===JSON.stringify(item[key]))){
    return {kind:'unchanged',data};
  }
  if(version!==input.itemVersion)return error(409,'O item foi alterado. Consulte a comparação novamente.');
  return {kind:'save',data:{...data,orcamentos:data.orcamentos.map(row=>row.id===budget.id
    ? {...row,updatedAt:now,itens:row.itens.map(entry=>entry.id===item.id?next:entry)}:row)},
  before:{budgetId:budget.id,itemId:item.id,precoUnit:item.precoUnit},
  after:{budgetId:budget.id,itemId:item.id,compositionId:chosen.id,version:chosen.version,precoUnit:chosen.precoUnit}};
}
