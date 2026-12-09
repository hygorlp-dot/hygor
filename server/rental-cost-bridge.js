import {decodeAppData,encodeAppData} from './data-codec.js';
import {calcEquipCustoObra,tarifasDaLocacao} from '../src/domains/equipamentos/calculations.js';
import {clientWorksFrom,parseRentalSiteId} from '../src/domains/equipamentos/company-rental-links.js';
import {rentalWorkId} from '../src/domains/equipamentos/rental-invoices.js';

const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])):value;
const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
export const counterpartCostsEqual=(a=[],b=[])=>same([...a].sort((x,y)=>`${x.sourceCompanyId}:${x.sourceRentalId}`.localeCompare(`${y.sourceCompanyId}:${y.sourceRentalId}`)),[...b].sort((x,y)=>`${x.sourceCompanyId}:${x.sourceRentalId}`.localeCompare(`${y.sourceCompanyId}:${y.sourceRentalId}`)));

export function buildRentalCounterpartCosts(data,sourceCompanyId){
 const sites=new Map((data.rentalClientSites||[]).map(site=>[String(site.id),site]));
 const equipment=new Map((data.equipamentos||[]).map(row=>[String(row.id),row]));
 const facts=[];
 for(const rental of data.locacoesEquip||[]){
  // Local gravado na transferência (obraId vazio + rentalSiteReferences) ou obra
  // ativa do cliente escolhida depois. A obra é conferida em replaceCounterpartCosts, sob trava.
  const workId=rentalWorkId(rental);
  const site=sites.get(workId)||parseRentalSiteId(workId);
  if(!site?.sourceCompanyId||!site.sourceProjectId)continue;
  const item=equipment.get(String(rental.equipamentoId));if(!item)throw Error('Equipamento ausente na projeção de custo.');
  const prices=rental.commercialSnapshot||rental;
  facts.push({id:`rental-cost:${sourceCompanyId}:${rental.id}`,sourceCompanyId,sourceRentalId:rental.id,
   equipmentName:item.nome||item.name||'Equipamento',
   targetCompanyId:site.sourceCompanyId,obraId:site.sourceProjectId,sourceVersion:Number(rental.version||0),
   inicio:rental.inicio,fim:rental.fim||'',status:rental.status,quantidade:rental.quantidade,
   tarifas:structuredClone(tarifasDaLocacao(rental,item)),descontoPct:prices.descontoPct??rental.descontoPct,
   descontoValor:prices.descontoValor??rental.descontoValor});
 }
 return facts;
}

export function replaceCounterpartCosts(before,facts,sourceCompanyId){
 const works=new Set((before.obras||[]).map(work=>String(work.id)));
 if(facts.some(fact=>!works.has(String(fact.obraId))))throw Object.assign(Error('A obra escolhida não existe mais na ARCD. Atualize a tela e escolha outra obra.'),{status:409,code:'COUNTERPART_WORK_MISSING'});
 // Contrato novo ou que muda de obra só para obra ativa; o já projetado segue a obra mesmo pausada ou concluída.
 const known=new Set((before.equipmentRentalCostFacts||[]).filter(f=>f.sourceCompanyId===sourceCompanyId).map(f=>`${f.sourceRentalId}:${f.obraId}`));
 const activeWorks=new Set(clientWorksFrom('arcd',before.obras).map(site=>site.sourceProjectId));
 if(facts.some(fact=>!known.has(`${fact.sourceRentalId}:${fact.obraId}`)&&!activeWorks.has(String(fact.obraId))))throw Object.assign(Error('A obra escolhida não está ativa na ARCD.'),{status:409,code:'COUNTERPART_WORK_INACTIVE'});
 const after={...before,equipmentRentalCostFacts:[...(before.equipmentRentalCostFacts||[]).filter(f=>f.sourceCompanyId!==sourceCompanyId),...facts]};
 const months=new Set();
 for(const closing of before.fechamentosFinanceiros||[]){
  if(closing.status!=='fechado')continue;
  if(/^\d{4}-\d{2}$/.test(closing.competencia||''))months.add(closing.competencia);
  else if(closing.dataInicio&&closing.dataFim){
   const cursor=new Date(`${closing.dataInicio.slice(0,7)}-01T12:00:00Z`),end=closing.dataFim.slice(0,7);
   for(let i=0;i<120&&Number.isFinite(cursor.getTime())&&cursor.toISOString().slice(0,7)<=end;i++,cursor.setUTCMonth(cursor.getUTCMonth()+1))months.add(cursor.toISOString().slice(0,7));
  }
 }
 for(const ym of months){
  for(const work of works)if(Math.round(calcEquipCustoObra(before,work,ym)*100)!==Math.round(calcEquipCustoObra(after,work,ym)*100)){
   throw Object.assign(Error(`O custo da obra na empresa recebedora está fechado em ${ym}. Reabra o período antes de alterar a locação.`),{status:409,code:'COUNTERPART_PERIOD_CLOSED'});
  }
 }
 return after;
}

// Lock MRC(core/equipamentos) -> ARCD(core). O recebedor nunca trava a MRC;
// fechamento e demais gravações da ARCD já serializam pela própria core.
export async function syncRentalCounterpartCosts({transaction,companyId,data,trusted,actor}){
 if(trusted?.rentalCompanyTransfer?.status==='active'&&!same(trusted.rentalCompanyTransfer,data?.rentalCompanyTransfer))throw Object.assign(Error('O vínculo entre empresas só pode ser alterado por migração autorizada.'),{status:403,code:'RENTAL_LINK_PROTECTED'});
 if(companyId!=='mrc'||data?.rentalCompanyTransfer?.status!=='active')return;
 if(trusted?.rentalCompanyTransfer?.status!=='active'||!same(trusted.rentalClientSites||[],data.rentalClientSites||[])||!same(trusted.rentalCompanyTransfer,data.rentalCompanyTransfer))throw Object.assign(Error('O vínculo entre empresas só pode ser alterado por migração autorizada.'),{status:403,code:'RENTAL_LINK_PROTECTED'});
 const facts=buildRentalCounterpartCosts(data,companyId);
 if(facts.some(f=>f.targetCompanyId!=='arcd'))throw Error('Empresa recebedora de locações não autorizada.');
 const [row]=await transaction`select value from company_app_data where company_id='arcd' and key='arced_ponto_v1' for update`;
 if(!row)throw Error('Base recebedora de custos ausente.');
 const before=decodeAppData(row.value),after=replaceCounterpartCosts(before,facts,companyId);
 if(counterpartCostsEqual(before.equipmentRentalCostFacts||[],after.equipmentRentalCostFacts||[]))return;
 await transaction`update company_app_data set value=${transaction.json(encodeAppData(after))}::jsonb,updated_at=clock_timestamp() where company_id='arcd' and key='arced_ponto_v1'`;
 await transaction`insert into audit_events(company_id,aggregate_type,aggregate_id,action,actor_id,before_snapshot,after_snapshot,source)
 values('arcd','rental_counterpart_costs','mrc','rental_counterpart_costs_synced',${String(actor?.id||'system:rental-bridge')},${transaction.json({equipmentRentalCostFacts:before.equipmentRentalCostFacts||[]})}::jsonb,${transaction.json({equipmentRentalCostFacts:after.equipmentRentalCostFacts})}::jsonb,'rental-company-bridge')`;
}
