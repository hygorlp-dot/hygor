import {UI_TEXT} from '../../design-system/copy.js';
import {canActOnPurchaseQueue,canManagePurchases,canReceivePurchases} from '../../domains/compras/permissions.js';
import {fmt,fmtDateFull} from '../../legacy/format.js';
import PaymentDialog from '../financeiro/PaymentDialog.jsx';
import {HelpButton} from '../help/HelpButton.jsx';
import {useHelpTopic} from '../help/HelpContext.jsx';
import {useEffect,useState} from 'react';
import {attemptStore} from './attempt-store.js';
import {dispatchConfirmedAttempt} from './command-attempt.js';
import {Modal} from '../../legacy/ui.jsx';
import {Button} from '../../components/ui/button.jsx';
import {podeAcessarAba} from '../../domains/administracao/abas-acesso.js';
import {activeCompany} from '../../lib/company-scope.js';
import {PURCHASE_ORDER_COMMAND} from '../../domains/compras/purchase-order-commands.js';
import {PURCHASE_REQUEST_COMMAND} from '../../domains/compras/purchase-request-commands.js';

function pendingRecord(data,item){
 const payload=item.command?.payload||{};
 if(item.context?.companyId!=null&&item.context.companyId!==activeCompany())return null;
 if(item.command?.type===PURCHASE_ORDER_COMMAND.QUOTE_MAP_DECIDED){
  return (data.cotacoes||[]).find(record=>String(record.id)===String(payload.quoteId));
 }
 if(item.command?.type===PURCHASE_REQUEST_COMMAND.PURCHASE_REQUEST_SAVED){
  const request=payload.request;
  if(!data.obras?.some(work=>work.id===request?.obraId))return null;
  return data.solicitacoesCompra?.find(record=>record.id===request.id)||request;
 }
 const collection={nota:'notasFiscais',pedido:'pedidos'}[item.type||payload.targetType||'pedido'];
 return (data[collection]||[]).find(record=>String(record.id)===String(item.id??payload.targetId??payload.pedidoId));
}
export default function PendingOperations({user,data,dispatch}){
 const [items,setItems]=useState([]),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[draft,setDraft]=useState(null);
 const pageId=podeAcessarAba(user,'fin')?'fin':'cmp';useHelpTopic(pageId,`${pageId}_recuperacao`,open?30:-10);
 useEffect(()=>{let active=true;const load=()=>attemptStore.list(user.id).then(rows=>{if(active)setItems(rows);}).catch(()=>{if(active)setMessage('Não foi possível consultar as confirmações locais.');});load();window.addEventListener('marcell-confirmations',load);window.addEventListener('focus',load);return()=>{active=false;window.removeEventListener('marcell-confirmations',load);window.removeEventListener('focus',load);};},[user.id]);
 const retry=async item=>{setBusy(true);try{const result=await dispatchConfirmedAttempt({owner:user.id,command:item.command,context:item.context},dispatch,()=>item.command);setMessage(result?.ok?'Operação confirmada.':result?.reason||'Confirmação indisponível.');}finally{setBusy(false);}};
 const rows=items.filter(item=>item.owner===user.id&&(item.context?.companyId==null||item.context.companyId===activeCompany())&&
  (item.kind!=='draft'||!items.some(p=>p.kind==='pending'&&p.command.payload?.targetId===item.id&&p.command.payload?.targetType===item.type)));
 if(!rows.length&&!message&&!draft)return null;
 return <section className="mrc-pending-operations" aria-label="Confirmações locais"><p>Confirmações: {rows.filter(r=>r.kind==='pending').length} · Rascunhos: {rows.filter(r=>r.kind==='draft').length}</p><Button variant="outline" onClick={()=>setOpen(true)}>Retomar trabalho salvo</Button>
 {open&&<Modal title="Rascunhos e confirmações" onClose={()=>{if(!busy){setOpen(false);setMessage('');}}}><HelpButton pageId={pageId} allowedTabs={[pageId]}/>{rows.map(item=>{
  const c=item.context||{},record=pendingRecord(data,item);
  const request=item.command?.type===PURCHASE_REQUEST_COMMAND.PURCHASE_REQUEST_SAVED;
  const allowed=!!record&&(request
   ?['admin','compras','engenheiro','engenheiro_auditor'].includes(user.role)&&canActOnPurchaseQueue(user,{type:'request',obraId:record.obraId})
   :(item.command?.type==='PEDIDO_RECEBIMENTO_REGISTRADO'?canReceivePurchases:canManagePurchases)(user.role)&&
     user.active!==false&&podeAcessarAba(user,c.pageId||'cmp')&&(!user.obraId||user.obraId===record.obraId));
  return <section key={item.key}><p>{item.kind==='draft'?'Rascunho não enviado':'Confirmação enviada, sem resposta'}</p><h4>{allowed?c.label||'Operação':record?'Operação fora do acesso atual':UI_TEXT.feedback.recordUnavailable}</h4>{allowed&&<p>{(data.obras||[]).find(w=>w.id===record.obraId)?.name||record.obraId} · {fmtDateFull((item.createdAt||'').slice(0,10))}{c.valor!=null?` · ${fmt(c.valor)}`:''}</p>}{item.kind==='draft'?<Button disabled={busy||!allowed} onClick={()=>{setDraft(item);setOpen(false);}}>Reabrir rascunho</Button>:<Button disabled={busy||!allowed} onClick={()=>retry(item)}>Retomar confirmação</Button>}{!allowed&&<p>Confira o registro e as permissões antes de retomar.</p>}</section>;})}{message&&<p role="status">{message}</p>}</Modal>}
 {draft&&<PaymentDialog key={draft.key} data={data} user={user} type={draft.type} id={draft.id} pageId={draft.context?.pageId||pageId} dispatch={dispatch} onClose={()=>setDraft(null)}/> }
 </section>;
}
