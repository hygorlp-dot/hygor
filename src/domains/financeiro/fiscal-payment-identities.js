import {active, toCents} from "./facts.js";

export function invoiceAccessKey(value) {
  const key=String(value??"").replace(/\s/g,"");
  return /^\d{44}$/.test(key)?key:"";
}

export function pixEndToEndId(value) {
  const id=String(value??"").trim();
  return /^[ED]\d{20}[A-Za-z0-9]{11}$/.test(id)?id:"";
}

export const invoiceAccessKeys=invoice=>[invoice?.chave,invoice?.chaveAcesso].map(invoiceAccessKey).filter(Boolean);
export const invoiceIdentityActive=invoice=>invoice&&invoice.deletedAt==null&&invoice.ativo!==false
  &&!["cancelado","cancelada","estornado","estornada","rejeitada","rejeitado"].includes(String(invoice.status||"").trim().toLowerCase());
export const pixIds=record=>[record?.e2eId,record?.endToEndId].map(pixEndToEndId).filter(Boolean);

export function pixRecords(data,id) {
  if(!id)return {payments:[],transactions:[]};
  const transactions=(data.transacoes||[]).filter(row=>active(row)&&!row.importReversal&&pixIds(row).includes(id));
  const transactionIds=new Set(transactions.map(row=>String(row.id)));
  const payments=[];
  for(const owner of [...(data.pedidos||[]),...(data.notasFiscais||[])]){
    for(const payment of owner.pagamentos||[]){
      if(!active(payment)||payment.pedidoPagamentoId)continue;
      if(pixIds(payment).includes(id)||transactionIds.has(String(payment.transacaoId||"")))payments.push({owner,payment});
    }
  }
  return {payments,transactions};
}

export function checkOrderPix(data,orders,id) {
  const {payments,transactions}=pixRecords(data,id);
  const orderIds=new Set(orders.map(order=>String(order.id)));
  const belongsToOrder=({owner})=>orders.some(order=>String(order.obraId)===String(owner.obraId)
    &&(orderIds.has(String(owner.id))||String(order.id)===String(owner.pedidoId)));
  const linked=payments.filter(belongsToOrder);
  const distinct=new Map();
  // A baixa da nota pode ser espelhada no pedido com o mesmo ID.
  for(const entry of linked){
    const key=String(entry.payment.id||entry.payment.transacaoId||"");
    if(!key)continue;
    const previous=distinct.get(key);
    if(!previous||toCents(previous.valor)<toCents(entry.payment.valor))distinct.set(key,entry.payment);
  }
  if(payments.some(entry=>!belongsToOrder(entry))||linked.length&&!distinct.size||distinct.size>1||transactions.length>1)return "review";
  const payment=[...distinct.values()][0];
  const transaction=transactions[0];
  if(!payment)return transaction?"bank_only":"missing";
  if(transaction&&(payment.origem!=="empresa"||toCents(transaction.valor)!==-toCents(payment.valor)
    ||payment.transacaoId&&String(payment.transacaoId)!==String(transaction.id)))return "review";
  return transaction?"matches_bank":"recorded";
}
