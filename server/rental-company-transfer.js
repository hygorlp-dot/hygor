// Planejador offline: não abre conexão nem grava no ERP.
import {createHash} from 'node:crypto';
import {DOMAIN_FIELDS} from './domain-row-routing.js';
import {tarifasDaLocacao} from '../src/domains/equipamentos/calculations.js';

export const rentalTransferDigest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const projectFields=new Set(['obraId','workId','work_id','obraAtualId','projectId','project_id','obraOrigemId','obraDestinoId','origemObraId','destinoObraId','fromWorkId','toWorkId','deObraId','paraObraId']);
const sections=DOMAIN_FIELDS.equipamentos.filter(key=>key!=='operationalCommandReceipts');
const references=new Set(['equipamentoId','equipmentId','equipment_id','locacaoId','rentalId','rentalInvoiceId','rentalReceiptId']);
const financialSections=['payments','outrasDesp','despesasEmpresa','transacoes','reconciliationLinks'];

// Vista de conferência apenas: nunca persistir como locações operacionais.
// A integração viva entre empresas ainda precisa de implementação própria.
export function rentalTransferCostView(data){
 const local=data.locacoesEquip||[],facts=data.equipmentRentalCostFacts||[],seen=new Set();
 const rows=facts.filter(fact=>{
  const key=`${fact.sourceCompanyId}:${fact.sourceRentalId}`;
  if(seen.has(key))throw Error('Projeção de custo duplicada.');seen.add(key);
  return !local.some(row=>row.id===fact.sourceRentalId&&row.sourceCompanyId===fact.sourceCompanyId);
 });
 return {...data,equipmentRentalCostFacts:[],locacoesEquip:[...local,...rows]};
}

export function prepareRentalCompanyTransfer({source,target,expectedSourceDigest,expectedTargetDigest}){
 if(rentalTransferDigest(source)!==expectedSourceDigest||rentalTransferDigest(target)!==expectedTargetDigest)throw Error('A captura mudou. Gere nova conferência antes da transferência.');
 if(!Array.isArray(source?.equipamentos)||!source.equipamentos.length)throw Error('Não há equipamentos na origem.');
 if(source.rentalCompanyTransfer||target.rentalCompanyTransfer)throw Error('Já existe preparação de transferência nesta captura.');
 const movedIds=new Set(sections.flatMap(k=>Array.isArray(source[k])?source[k].map(r=>String(r.id||'')).filter(Boolean):[]));
 for(const key of financialSections){
  const visit=node=>{if(!node||typeof node!=='object')return;for(const [field,value] of Object.entries(node)){
   if(references.has(field)&&movedIds.has(String(value)))throw Error(`Há vínculo financeiro em ${key}; a baixa precisa ser reconciliada antes da transferência.`);
   if(value&&typeof value==='object')visit(value);
  }};visit(source[key]);
 }
 const equipmentIds=new Set(source.equipamentos.map(e=>String(e.id)));
 if(equipmentIds.size!==source.equipamentos.length)throw Error('Há identidade de equipamento duplicada na origem.');
 const owners=new Set((source.proprietariosEquip||[]).map(e=>String(e.id)));
 for(const e of source.equipamentos)if(e.proprietarioId&&!owners.has(String(e.proprietarioId)))throw Error('Proprietário ausente na origem.');
 for(const key of ['locacoesEquip','manutencoesEquip','equipmentUnavailability'])for(const record of source[key]||[]){
  const id=record.equipamentoId||record.equipmentId;if(id&&!equipmentIds.has(String(id)))throw Error(`Equipamento ausente em ${key}.`);
 }
 const rentals=new Set((source.locacoesEquip||[]).map(r=>String(r.id)));
 for(const record of [...(source.rentalChargeItems||[]),...(source.rentalInvoices||[])])if(record.rentalId&&!rentals.has(String(record.rentalId)))throw Error('Locação ausente na cobrança.');
 const before={arcd:structuredClone(source),mrc:structuredClone(target)},arcd=structuredClone(source),mrc=structuredClone(target);
 const sourceProjects=new Map((source.obras||[]).map(w=>[String(w.id),w])),ownTargetProjects=new Set((target.obras||[]).map(w=>String(w.id)));
 const sites=new Map();
 function remap(node){
  if(Array.isArray(node))return node.map(remap);
  if(!node||typeof node!=='object')return node;
  const result={};for(const [key,value] of Object.entries(node)){
   if(projectFields.has(key)&&typeof value==='string'&&value&&!ownTargetProjects.has(value)){
    const project=sourceProjects.get(value);if(!project)throw Error('Há referência de obra sem identidade exata na origem.');
    const siteId=`rental-site:arcd:${value}`;
    sites.set(siteId,{id:siteId,sourceCompanyId:'arcd',sourceProjectId:value,label:project.name||project.nome||value,...(project.address||project.endereco?{address:project.address||project.endereco}:{})});
    result[key]=siteId;result.rentalSiteReferences={...(result.rentalSiteReferences||{}),[key]:siteId};
   }else result[key]=remap(value);
  }return result;
 }
 for(const key of sections){
  if(!(key in source))continue;
  if(Array.isArray(source[key])){
   const existing=mrc[key]||[];if(!Array.isArray(existing))throw Error(`Formato divergente no destino: ${key}.`);
   const ids=new Set(existing.map(r=>String(r.id||'')));
   if(source[key].some(r=>r.id&&ids.has(String(r.id))))throw Error(`Identidade já existente na MRC: ${key}.`);
   mrc[key]=[...existing,...remap(source[key])];arcd[key]=[];
  }else{
   if(target[key]!=null&&JSON.stringify(target[key])!==JSON.stringify(source[key]))throw Error(`Metadados conflitantes no destino: ${key}.`);
   mrc[key]=remap(source[key]);delete arcd[key];
  }
 }
 if((target.rentalClientSites||[]).some(site=>sites.has(site.id)))throw Error('Local de cliente já existe no destino.');
 mrc.rentalClientSites=[...(target.rentalClientSites||[]),...sites.values()];
 const facts=(source.locacoesEquip||[]).map(rental=>{
  const equipment=source.equipamentos.find(e=>e.id===rental.equipamentoId);
  const pricing=rental.commercialSnapshot||rental;
  return {id:`rental-cost:mrc:${rental.id}`,sourceCompanyId:'mrc',sourceRentalId:rental.id,obraId:rental.obraId,
   inicio:rental.inicio,fim:rental.fim||'',status:rental.status,quantidade:rental.quantidade,
   tarifas:structuredClone(tarifasDaLocacao(rental,equipment)),descontoPct:pricing.descontoPct??rental.descontoPct,
   descontoValor:pricing.descontoValor??rental.descontoValor};
 });
 const prior=arcd.equipmentRentalCostFacts||[];if(prior.some(p=>facts.some(f=>f.id===p.id)))throw Error('A projeção do custo já foi preparada.');
 arcd.equipmentRentalCostFacts=[...prior,...facts];
 const metadata={version:1,sourceCompanyId:'arcd',destinationCompanyId:'mrc',sourceDigest:expectedSourceDigest,targetDigest:expectedTargetDigest,status:'local-preparation'};
 arcd.rentalCompanyTransfer=metadata;mrc.rentalCompanyTransfer=metadata;
 return {before,after:{arcd,mrc},report:{...metadata,counts:Object.fromEntries(sections.filter(k=>Array.isArray(source[k])).map(k=>[k,source[k].length])),costFacts:facts.length,clientSites:sites.size,
  remoteWrites:0,publishable:false,blockers:[
   'Projeção local congelada: implementar sincronização autorizada e revisão do custo por sourceCompanyId + sourceRentalId em alterações futuras de contrato, com proteção de fechamentos nos dois lados.',
   'O motor do ERP ainda não consome essa projeção interempresas; integrar cliente/servidor, persistência, permissões e versão do DRE antes de aplicar.',
   'Locais de clientes externos precisam de suporte no ERP, permissões e persistência; não são obras da MRC.',
   'Projeções nativas de alocações/manutenções exigem obra própria: adaptar e testar antes de aplicar.',
   'Conferir arquivos, projeções financeiras, fechamentos e idempotência com captura integral atual antes de publicar.',
  ]}};
}
