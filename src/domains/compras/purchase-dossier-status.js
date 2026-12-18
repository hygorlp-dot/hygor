import {documentEvidenceInfo} from '../financeiro/document-evidence.js';
import {active} from '../financeiro/facts.js';
import {faltaDoItem} from './receipt.js';
import {purchaseWorkflow} from './workflow-advisories.js';

const stockReceiptKey=(orderId,itemId,receiptId)=>JSON.stringify([orderId,itemId,receiptId].map(String));

export function purchaseStockReceipts(movements,orders){
 const byOrder=new Map(orders.map(order=>[String(order.id),order]));
 const entries=new Map();
 for(const movement of movements||[]){
  if(!movement?.receiptId||!movement.pedidoItemId||movement.tipo!=='entrada'||!active(movement))continue;
  const order=byOrder.get(String(movement.pedidoId));
  if(!order?.obraId||String(order.obraId)!==String(movement.obraId))continue;
  const key=stockReceiptKey(order.id,movement.pedidoItemId,movement.receiptId);
  entries.set(key,entries.has(key)?null:movement);
 }
 return (order,item,receipt)=>{
  const movement=receipt.id&&entries.get(stockReceiptKey(order.id,item.id,receipt.id));
  if(movement&&item.materialId&&String(item.materialId)===String(movement.materialId)&&
   Number.isFinite(Number(movement.qtd))&&Number(movement.qtd)>0&&String(movement.unidadeRef??'').trim())return movement;
  return null;
 };
}

export function purchaseOrderEvidence(data, order, payments) {
 const items=order.itens||[];
 const receipts=items.flatMap(item=>(item.recebimentos||[]).filter(receipt=>receipt&&active(receipt)));
 const deliveryDocuments=receipts.flatMap(receipt=>[...(receipt.documentos||[]),...(receipt.comprovantes||[])]);
 const stages=purchaseWorkflow(data,order).stages;
 return {
  pendingItems:items.filter(item=>faltaDoItem(item)>1e-6).length,
  deliveryProof:deliveryDocuments.some(doc=>doc&&documentEvidenceInfo(doc,data.config?.oneDriveFolder?.driveId).resolvable),
  deliveryStatus:stages.find(stage=>stage.id==='recebimento')?.status,
  fiscalStatus:stages.find(stage=>stage.id==='documento')?.status,
  payments:payments.filter(row=>String(row.order.id)===String(order.id)),
 };
}
export function purchaseDossierPending(f){
 const orders=f.orders.filter(p=>!["cancelado","rascunho"].includes(p.status)&&!p.deletedAt);
 const pending=[];
 const review=(f.quote?.respostasFornecedor||[]).filter(r=>r.status==="pendente").length;
 if(review)pending.push({key:"origin",label:`${review} resposta(s) de fornecedor para revisar`});
 if(f.approval&&!['aprovada','aprovado'].includes(f.approval.status))pending.push({key:"origin",label:`Conferir aprovação: ${f.approval.status||"sem situação"}`});
 const deliveries=orders.filter(p=>(p.itens||[]).some(i=>Number(i.qtd)>Number(i.qtdRecebida||0)));
 if(deliveries.length)pending.push({key:"orders",label:`${deliveries.length} pedido(s) com itens a receber`});
 const missingInvoices=orders.filter(p=>!f.invoices.some(n=>String(n.pedidoId)===String(p.id)&&!n.deletedAt&&n.ativo!==false&&!['cancelada','cancelado','estornada','estornado'].includes(n.status)));
 if(missingInvoices.length)pending.push({key:"invoices",label:`${missingInvoices.length} pedido(s) sem nota fiscal vinculada`});
 const invalid=f.documents.filter(d=>!documentEvidenceInfo(d,f.driveId).resolvable).length;
 if(invalid)pending.push({key:"documents",label:`${invalid} anexo(s) com endereço inválido`});
 return {pending,orders:orders.length,deliveries:deliveries.length,missingInvoices:missingInvoices.length};
}
