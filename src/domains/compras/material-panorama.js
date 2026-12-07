import {active,statusOf} from "../financeiro/facts.js";
import {buildBudgetMaterialDemand} from "../suprimentos/calculations.js";
import {faltaDoItem} from "./receipt.js";
import {itensDaCotacao} from "./quote-map.js";
import {pedidoVivo} from "./purchase-position.js";
import {conversionFactorOf} from "./unit-conversion.js";

const unit=value=>String(value||"").trim().toUpperCase().replace(/^UND$/,"UN");
const amount=value=>Number.isFinite(Number(value))?Number(value):0;
const live=record=>active(record)&&!["arquivada","arquivado"].includes(statusOf(record));
const origin=(kind,record,itemId,quantity)=>({kind,id:record.id,itemId,label:record.numero||record.nome||record.id,quantity});
export const panoramaSourceLabels={budget:"Orçamento",request:"Solicitação",quote:"Cotação",order:"Pedido"};

export function filterMaterialPanorama(model,query){
  const term=String(query||"").trim().toLocaleLowerCase("pt-BR");
  return term?{...model,rows:model.rows.filter(row=>[row.name,row.codigo].some(value=>String(value).toLocaleLowerCase("pt-BR").includes(term)))}:model;
}

export function materialPanorama(data,workId,budget=null) {
  const materials=new Map((data.materiais||[]).map(item=>[String(item.id),item]));
  const rows=new Map();
  const work=record=>String(record.obraId||"")===String(workId);
  const rowFor=(item,sourceId)=>{
    const materialId=String(item.materialId||"");
    const material=materials.get(materialId);
    const reference=unit(item.unidadeRef);
    const ordered=unit(item.unidadeCompra)||reference;
    const factor=reference&&ordered?conversionFactorOf({unidadeRef:reference,unidadeCompra:ordered,fatorConversao:item.fatorConversao}):ordered?1:0;
    const basis=factor&&reference?reference:ordered;
    const id=JSON.stringify([materialId||sourceId,basis]);
    if(!rows.has(id))rows.set(id,{
      id,materialId,codigo:material?.codigo||item.codigoRef||"",name:material?.descricao||item.descricaoRef||"Insumo sem identificação",
      unidade:basis||"Não informada",orcado:null,solicitado:0,cotado:0,comprometido:0,recebido:0,aReceber:0,review:false,sources:[],
    });
    const row=rows.get(id);
    row.review ||= !material||!basis||(!factor&&Boolean(reference));
    return {row,factor:factor||1};
  };

  let pendingBudget=0;
  if(budget&&(!budget.obraId||work(budget))){
    const items=new Map((budget.itens||[]).map(item=>[item.id,item]));
    for(const input of buildBudgetMaterialDemand({budget,materials:[...materials.values()]})){
      if(input.vinculo!=="confirmado"||!unit(input.unidade)){pendingBudget++;continue;}
      const {row}=rowFor({materialId:input.materialId,unidadeRef:input.unidade},input.codigo);
      const quantity=amount(input.quantidade);
      row.orcado=(row.orcado||0)+quantity;
      row.sources.push({...origin('budget',budget,null,quantity),versionId:budget.versionId||budget.id,
        items:input.itemOrcamentoIds.map(id=>({id,label:items.get(id)?.descricao||items.get(id)?.codigo||id}))});
    }
  }
  const requests=new Map((data.solicitacoesCompra||[]).filter(request=>work(request)&&live(request)).map(request=>[String(request.id),request]));
  for(const [requestId,request] of requests){
    for(const [index,item] of (request.itens||[]).entries()){
      const {row,factor}=rowFor(item,`request:${requestId}:${item.id||index}`);
      const quantity=amount(item.quantidade??item.qtd)*factor;
      row.solicitado+=quantity;
      row.sources.push(origin('request',request,item.id||index,quantity));
    }
  }
  const quoteQuantities=new Map();
  for(const quote of (data.cotacoes||[]).filter(quote=>work(quote)&&live(quote))){
    const request=requests.get(String(quote.solicitacaoId));
    for(const [index,item] of itensDaCotacao(quote).entries()){
      const source=request?.itens?.find(line=>item.solicitacaoItemId&&String(line.id)===String(item.solicitacaoItemId)
        &&String(line.materialId||"")===String(item.materialId||""));
      const sourceId=source?`request:${request.id}:${source.id}`:`quote:${quote.id}:${item.id||index}`;
      const {row,factor}=rowFor(item,sourceId);
      const scope=JSON.stringify([row.id,sourceId]);
      const quantity=Math.max(0,amount(item.qtd??item.quantidade)*factor);
      if(!quoteQuantities.has(scope)||quantity>quoteQuantities.get(scope).source.quantity){
        quoteQuantities.set(scope,{row,source:origin('quote',quote,item.id||index,quantity)});
      }
    }
  }
  for(const {row,source} of quoteQuantities.values()){
    row.cotado+=source.quantity;
    row.sources.push(source);
  }
  for(const order of (data.pedidos||[]).filter(order=>work(order)&&pedidoVivo(order)&&live(order))){
    for(const [index,item] of (order.itens||[]).entries()){
      const {row,factor}=rowFor(item,`order:${order.id}:${item.id||index}`);
      const quantity=amount(item.qtd)*factor,received=amount(item.qtdRecebida)*factor,open=amount(faltaDoItem(item))*factor;
      const price=Number(item.precoUnit);
      row.comprometido+=quantity;
      row.recebido+=received;
      row.aReceber+=open;
      row.sources.push({...origin('order',order,item.id||index,quantity),received,open,
        unitPrice:item.precoUnit!=null&&item.precoUnit!==''&&Number.isFinite(price)&&price>=0?price/factor:null});
    }
  }
  return {rows:[...rows.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")||a.unidade.localeCompare(b.unidade)),pendingBudget};
}
