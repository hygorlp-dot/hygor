import {active} from '../financeiro/facts.js';
import {pedidoDentroDaAlcada} from './purchase-approval.js';
import {custoFinalDaProposta} from './final-cost.js';
import {decisoesDaCotacao,itensDaCotacao} from './quote-map.js';
import {hasValidUnitConversion,referenceQuantityOf} from './unit-conversion.js';

const unit=value=>String(value||'').trim().toUpperCase();
const cents=value=>Math.round(value*100);
const openRequest=request=>active(request)&&['enviada','em_analise'].includes(request.status);

// Uma decisão aberta com cobertura integral pode ser comparada pelo custo final.
// A base da alçada é a cotação inteira, inclusive itens fora desta consulta.
function completeOffers(data,row,actorRole){
 if(!row.quote||Object.keys(decisoesDaCotacao(row.quote)).length)return new Map();
 const offers=new Map();
 for(const proposal of row.quote.propostas||[]){
  const supplierId=proposal.fornecedorId;
  if(!supplierId||offers.has(supplierId))continue;
  const responses=row.quote.respostasFornecedor||[];
  const candidates=row.quote.propostas.filter(item=>active(item)&&item.fornecedorId===supplierId&&
   !responses.some(response=>response.proposalId===item.id&&response.status==='pendente'));
  const candidate=candidates.length===1?candidates[0]:null;
  if(!candidate){offers.set(supplierId,null);continue;}
  const result=custoFinalDaProposta(row.quote,candidate);
  if(!result.complete||!result.coberturaCompleta){offers.set(supplierId,null);continue;}
  offers.set(supplierId,{
   amountCents:cents(result.precosFinais[row.quoteItem.id]*Number(row.quoteItem.qtd)),
   quoteCents:cents(result.total),
   needsReview:!pedidoDentroDaAlcada(data,{total:result.total,request:row.request,actorRole}),
  });
 }
 return offers;
}

export function workPurchaseNegotiations(data,{workIds,today,actorRole}){
 const start=new Date(`${today}T00:00:00Z`);
 if(!Number.isFinite(start.getTime()))return [];
 start.setUTCDate(start.getUTCDate()-10);
 const since=start.toISOString().slice(0,10);
 const selected=new Set(workIds);
 const materials=new Map((data.materiais||[]).filter(active).map(material=>[material.id,material]));
 const groups=new Map();
 for(const request of data.solicitacoesCompra||[]){
  const date=String(request.criadoEm||'').slice(0,10);
  if(!selected.has(request.obraId)||!openRequest(request)||date<since||date>today)continue;
  const orderIds=new Set([request.pedidoId,...(request.pedidoIds||[])].filter(Boolean));
  const linkedOrders=(data.pedidos||[]).filter(order=>active(order)&&order.obraId===request.obraId&&
   (order.solicitacaoId===request.id||orderIds.has(order.id)));
  const quotes=(data.cotacoes||[]).filter(quote=>active(quote)&&quote.status==='aberta'&&quote.solicitacaoId===request.id&&quote.obraId===request.obraId);
  for(const item of request.itens||[]){
   const material=materials.get(item.materialId);
   const referenceUnit=unit(material?.unidade);
   if(!item.id||!referenceUnit||unit(item.unidadeRef)!==referenceUnit||!hasValidUnitConversion(item))continue;
   const quantity=referenceQuantityOf(item);
   if(!Number.isFinite(quantity)||quantity<=0)continue;
   // Um pedido ativo sem identificação por linha exige conferência na origem.
   if(linkedOrders.some(order=>!(order.itens||[]).length||order.itens.some(line=>!line.solicitacaoItemId||line.solicitacaoItemId===item.id)))continue;
   const linked=quotes.flatMap(quote=>itensDaCotacao(quote).filter(line=>line.solicitacaoItemId===item.id).map(quoteItem=>({quote,quoteItem})));
   const match=linked.length===1?linked[0]:null;
   const validMatch=match&&match.quoteItem.materialId===item.materialId&&unit(match.quoteItem.unidadeRef)===referenceUnit&&
    hasValidUnitConversion(match.quoteItem)&&Math.abs(referenceQuantityOf(match.quoteItem)-quantity)<0.000001;
   const legacyMatch=quotes.some(quote=>itensDaCotacao(quote).some(line=>!line.solicitacaoItemId&&line.materialId===item.materialId));
   const row={id:JSON.stringify([request.id,item.id]),request,item,quantity,
    quote:validMatch?match.quote:null,quoteItem:validMatch?match.quoteItem:null,
    needsQuoteReview:!validMatch&&(linked.length>0||legacyMatch)};
   if(!groups.has(material.id))groups.set(material.id,{id:material.id,name:material.descricao||item.descricaoRef,unit:referenceUnit,rows:[]});
   groups.get(material.id).rows.push({...row,offers:completeOffers(data,row,actorRole)});
  }
 }
 return [...groups.values()].flatMap(group=>{
  const workCount=new Set(group.rows.map(row=>row.request.obraId)).size;
  if(workCount<2)return [];
  const suppliers=[...group.rows[0].offers.keys()].flatMap(id=>{
   const rows=group.rows.map(row=>row.offers.get(id));
   if(rows.some(row=>!row))return [];
   return [{id,totalCents:rows.reduce((total,row)=>total+row.amountCents,0)}];
  });
  return [{...group,workCount,suppliers,quantity:group.rows.reduce((total,row)=>total+row.quantity,0)}];
 });
}
