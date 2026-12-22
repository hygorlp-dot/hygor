import { instanciaDaSolicitacao } from "./purchase-approval.js";
import { buildDreCashManagement } from "../conciliacao/cash-allocations.js";
import { decisoesDaCotacao, itensDaCotacao } from "./quote-map.js";
import {active} from "../financeiro/facts.js";
import {participantesDaCotacao} from "./supplier-quote-response.js";

const same=(a,b)=>a!=null&&b!=null&&String(a)!==""&&String(a)===String(b);

// Usa os identificadores salvos na compra. Descrição e código do material não
// distinguem dois itens da mesma solicitação ou do mesmo orçamento.
export function purchaseItemTrace({request,quote,orders}){
  const rows=new Map();
  for(const item of request?.itens||[])rows.set(`request:${item.id}`,{requestItem:item,quotes:[],orders:[]});
  const quoteRows=new Map();
  for(const item of itensDaCotacao(quote)){
    const key=`quote:${item.id}`;
    const row=rows.get(`request:${item.solicitacaoItemId}`)||{quotes:[],orders:[]};
    if(!row.requestItem)rows.set(key,row);
    row.quotes.push(item);
    quoteRows.set(String(item.id),row);
  }
  for(const order of orders)for(const item of order.itens||[]){
    const byRequest=rows.get(`request:${item.solicitacaoItemId}`);
    const byQuote=same(order.cotacaoId,quote?.id)&&quoteRows.get(String(item.cotacaoItemId));
    const conflict=byRequest&&byQuote&&byRequest!==byQuote;
    const row=(conflict?null:byRequest||byQuote)||{quotes:[],orders:[],conflict};
    if(!row.requestItem&&!row.quotes.length)rows.set(`order:${order.id}:${item.id}`,row);
    row.orders.push({order,item});
  }
  return [...rows].map(([id,row])=>({id,...row}));
}
export function fichaDaCompra(data,{pedidoId,cotacaoId,requestId}){
  const order=(data.pedidos||[]).find(p=>same(p.id,pedidoId));
  const quote=(data.cotacoes||[]).find(c=>same(c.id,cotacaoId||order?.cotacaoId)&&(!order||same(c.obraId,order.obraId)));
  const selectedRequest=!pedidoId&&!cotacaoId&&(data.solicitacoesCompra||[]).find(s=>same(s.id,requestId));
  const project=order?.obraId||quote?.obraId||selectedRequest?.obraId;
  const decidedOrderIds=new Set(quote?Object.values(decisoesDaCotacao(quote)).map(item=>String(item.pedidoId||'')).filter(Boolean):[]);
  const orders=(data.pedidos||[]).filter(p=>same(p.obraId,project)&&(quote?
    same(p.cotacaoId,quote.id)||(!p.cotacaoId&&decidedOrderIds.has(String(p.id))):
    (selectedRequest?same(p.solicitacaoId,selectedRequest.id):same(p.id,pedidoId))));
  const request=selectedRequest||(data.solicitacoesCompra||[]).find(s=>same(s.id,quote?.solicitacaoId||order?.solicitacaoId)&&same(s.obraId,project));
  const invoices=(data.notasFiscais||[]).filter(n=>same(n.obraId,project)&&orders.some(p=>same(p.id,n.pedidoId)));
  const invoicePayments=invoices.flatMap(n=>(n.pagamentos||[]).map(pg=>({...pg,origem:`NF ${n.numero}`})));
  const payments=[...orders.flatMap(p=>(p.pagamentos||[]).filter(pg=>!invoicePayments.some(ip=>same(ip.id,pg.id)||same(ip.transacaoId,pg.transacaoId))).map(pg=>({...pg,origem:`Pedido ${p.numero}`}))),...invoicePayments];
  const transactionIds=new Set([order?.transacaoId,...orders.map(p=>p.transacaoId),...payments.map(p=>p.transacaoId)].filter(Boolean).map(String));
  const cash=buildDreCashManagement(data);
  const eventIds=new Set(cash.entries.filter(e=>(e.sourceType==="pedido"&&orders.some(p=>same(p.id,e.sourceId)))||(e.sourceType==="pagamento_nota"&&invoices.some(n=>same(n.id,e.sourceId)))).map(e=>e.id));
  for(const link of cash.allocations)if(link.status==="active"&&eventIds.has(link.eventId))transactionIds.add(String(link.transactionId));
  const transactions=(data.transacoes||[]).filter(t=>transactionIds.has(String(t.id)));
  const documents=[];
  const add=(docs,origin,kind="Anexo",restricted=false)=>{
    for(const doc of (docs||[]).filter(doc=>doc&&typeof doc==="object"))documents.push({...doc,origem:origin,kind,restricted});
  };
  const approval=instanciaDaSolicitacao(data,request);
  const decisions=(data.decisoesAprovacao||[]).filter(d=>same(d.instanciaId,approval?.id));
  add(request?.documentos,"Solicitação");
  for(const decision of decisions)add(decision.anexos,`Aprovação · ${decision.aprovadorNome||"Responsável"}`);
  for(const proposal of participantesDaCotacao(quote))add(proposal.documentos,`Cotação · ${(data.fornecedores||[]).find(f=>same(f.id,proposal.fornecedorId))?.nome||proposal.fornecedorId}`);
  for(const p of orders){
    add(p.documentos,`Pedido ${p.numero}`);
    for(const item of p.itens||[])for(const receipt of (item.recebimentos||[]).filter(r=>r&&active(r))){
      add([...(receipt.documentos||[]),...(receipt.comprovantes||[])],`Recebimento · ${p.numero}`,"Anexo do recebimento");
    }
  }
  for(const invoice of invoices)add(invoice.documentos,`NF ${invoice.numero}`,"Anexo da nota fiscal");
  for(const payment of payments){
    add(payment.documentos,`Pagamento · ${payment.origem}`,"Anexo do pagamento");
    add(payment.comprovantes,`Pagamento · ${payment.origem}`,"Comprovante vinculado ao pagamento",true);
  }
  return {quote,request,approval,decisions,orders,invoices,payments,transactions,documents};
}

export function urlDocumentoCompra(doc){
  try {const url=new URL(doc.url);return url.protocol==="https:"?url.href:"";}catch{return "";}
}
