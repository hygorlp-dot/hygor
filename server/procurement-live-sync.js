import { currentCompany } from "./company-context.js";
import { buildPurchaseRequestLiveRow } from "./purchase-request-live-write.js";
import { buildQuotationLiveRow } from "./purchase-quote-order-live-write.js";
import { corePurchaseOrdersApplyArgs } from "./procurement-registry-shadow.js";

export function createProcurementLiveSync(db) {
  // As projeções são sincronizadas depois da gravação principal. Falhas
  // nessas escritas são registradas sem desfazer o comando já persistido.
  // Cópia desligada por padrão desde 18/12/2026 (decisão do responsável): a FK
  // de purchase_requests aponta para core_projects, que só um script manual
  // atualiza (parado desde 31/10 na ARCD), e toda obra nova falhava. A gravação
  // principal não depende desta tabela; só a tela administrativa a lê. Religar
  // com PURCHASE_REQUESTS_LIVE_SYNC=1 quando core_projects for mantida em dia.
  const sincronizarSolicitacaoCompraAoVivo=async({companyId,requestId,mergedData,actor})=>{
    if(process.env.PURCHASE_REQUESTS_LIVE_SYNC!=="1")return;
    if(!requestId)return;
    const record=(mergedData?.solicitacoesCompra||[]).find(item=>String(item?.id)===String(requestId));
    if(!record)return;
    try{
      const { error }=await db
        .from("purchase_requests")
        .upsert(buildPurchaseRequestLiveRow(companyId,record),{onConflict:"company_id,id"});
      if(error)throw error;
    }catch(err){
      console.error(`Falha ao sincronizar solicitação de compra ${requestId} em purchase_requests (ator=${actor?.id||"desconhecido"}):`,err.message);
    }
  };

  // Mesma causa da cópia das solicitações: core_quotations tem FK para
  // core_projects (migration 014). Desligada por padrão; religar com
  // QUOTATIONS_LIVE_SYNC=1 quando core_projects for mantida em dia.
  const sincronizarCotacaoAoVivo=async({companyId,quoteId,mergedData,actor})=>{
    if(process.env.QUOTATIONS_LIVE_SYNC!=="1")return;
    if(!quoteId)return;
    const record=(mergedData?.cotacoes||[]).find(item=>String(item?.id)===String(quoteId));
    if(!record)return;
    try{
      const { error }=await db
        .from("core_quotations")
        .upsert(buildQuotationLiveRow(companyId,record),{onConflict:"company_id,id"});
      if(error)throw error;
    }catch(err){
      console.error(`Falha ao sincronizar cotação ${quoteId} em core_quotations (ator=${actor?.id||"desconhecido"}):`,err.message);
    }
  };

  // Mesma função do lote (migration 026): pedidos e pagamentos juntos, com a
  // posição do array inteiro. Um split e uma RPC por salvamento; `complete`
  // envia a lista inteira (arquiva os ausentes e corrige posições).
  const sincronizarPedidosAoVivo=async({companyId,orderIds=[],mergedData,actor,complete=false})=>{
    const pedidos=mergedData?.pedidos;
    if(!Array.isArray(pedidos))return;
    const ids=[...new Set(orderIds.map(id=>String(id??"").trim()).filter(Boolean))];
    if(!complete&&!ids.length)return;
    try{
      const { error }=await db.rpc("core_purchase_orders_apply",
        corePurchaseOrdersApplyArgs(companyId,pedidos,complete?{}:{ids}));
      if(error)throw error;
    }catch(err){
      console.error(`Falha ao sincronizar pedidos ${complete?"(lista completa)":ids.join(",")} em core_purchase_orders (ator=${actor?.id||"desconhecido"}):`,err.message);
    }
  };

  const sincronizarPedidoAoVivo=({companyId,orderId,mergedData,actor})=>
    sincronizarPedidosAoVivo({companyId,orderIds:[orderId],mergedData,actor});

  const sincronizarComprasAlteradas=async(before,after,actor)=>{
    const key=record=>String(record?.id??"").trim();
    if(Array.isArray(after?.pedidos)){
      const previous=new Map((before?.pedidos||[]).map((record,index)=>[key(record),{record,index}]));
      const afterKeys=new Set(after.pedidos.map(key));
      // Pedido removido ou fora da posição anterior: a escrita parcial não
      // arquiva nem reposiciona, então vai a lista inteira. Lista nova vazia
      // com pedidos antes fica para o lote (não arquiva tudo por engano).
      const removed=[...previous.keys()].some(id=>!afterKeys.has(id));
      const moved=after.pedidos.some((record,index)=>previous.has(key(record))&&previous.get(key(record)).index!==index);
      const complete=(removed||moved)&&after.pedidos.length>0;
      const changed=after.pedidos
        .filter(record=>JSON.stringify(previous.get(key(record))?.record)!==JSON.stringify(record))
        .map(key);
      await sincronizarPedidosAoVivo({companyId:currentCompany(),orderIds:changed,mergedData:after,actor,complete});
    }
    for(const [section,sync,idKey] of [
      ["solicitacoesCompra",sincronizarSolicitacaoCompraAoVivo,"requestId"],
      ["cotacoes",sincronizarCotacaoAoVivo,"quoteId"],
    ]){
      const previous=new Map((before?.[section]||[]).map(record=>[record.id,record]));
      for(const record of after?.[section]||[]){
        if(JSON.stringify(previous.get(record.id))===JSON.stringify(record))continue;
        await sync({companyId:currentCompany(),[idKey]:record.id,mergedData:after,actor});
      }
    }
  };

  const sincronizarPedidosConciliacao=async(data,receipt,actor)=>{
    await sincronizarPedidosAoVivo({companyId:currentCompany(),orderIds:receipt.purchaseOrderIds||[],mergedData:data,actor});
  };

  return {
    sincronizarSolicitacaoCompraAoVivo,
    sincronizarCotacaoAoVivo,
    sincronizarPedidoAoVivo,
    sincronizarPedidosAoVivo,
    sincronizarComprasAlteradas,
    sincronizarPedidosConciliacao,
  };
}
