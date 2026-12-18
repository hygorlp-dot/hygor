import {useRef,useState} from 'react';
import {Button} from '../../components/ui/button.jsx';
import {Dialog} from '../../design-system/primitives/Dialog.jsx';
import {Input} from '../../design-system/primitives/Input.jsx';
import {active} from '../../domains/financeiro/facts.js';
import {canRecordPayable} from '../../domains/financeiro/payable-access.js';
import {D4_ACTION,isD4Restricted} from '../../domains/administracao/d4-action-restrictions.js';
import {PAYABLE_PAYMENT_COMMAND} from '../../domains/financeiro/payable-payment-commands.js';
import {fmt,uid} from '../../legacy/format.js';
import {dispatchConfirmedAttempt,UNCONFIRMED_COMMAND} from '../workflow/command-attempt.js';

export default function PaymentReversalDialog({data,user,noteId,paymentId,dispatch,onClose,onSaved}){
 const [reason,setReason]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const attempt=useRef({owner:user.id});
 const note=data.notasFiscais?.find(item=>item.id===noteId);
 const payment=note?.pagamentos?.find(item=>item.id===paymentId);
 const canReverse=Boolean(note&&payment&&active(payment)&&!payment.pedidoPagamentoId&&canRecordPayable(user,'nota',note.obraId,'fin')&&!isD4Restricted(user,D4_ACTION.REVERSE_PAYMENT));
 const isLinked=Boolean(payment?.transacaoId&&data.transacoes?.some(item=>item.id===payment.transacaoId&&item.status==='conciliado'));
 const canSubmit=Boolean(attempt.current.command||canReverse&&!isLinked&&reason.trim());

 async function confirm(event){
  event.preventDefault();
  if(!canSubmit||busy||attempt.current.busy)return;
  setBusy(true);
  setMessage('');
  attempt.current.context={pageId:'fin',obraId:note?.obraId,label:`Estorno · ${note?.numero||noteId}`,valor:payment?.valor};
  try{
   const result=await dispatchConfirmedAttempt(attempt.current,dispatch,()=>({
    type:PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_REVERSED,
    idempotencyKey:`payment-reversal-${uid()}`,
    expectedVersion:Number(note.version||0),actorId:user.id,actorName:user.nome,
    payload:{targetType:'nota',targetId:noteId,paymentId,reason:reason.trim()},
   }));
   if(result?.ok)onSaved();
   else setMessage(attempt.current.command?UNCONFIRMED_COMMAND:result?.reason||result?.error||'O servidor recusou o estorno.');
  }finally{setBusy(false);}
 }

 return <Dialog open title="Estornar pagamento" onOpenChange={()=>{if(!busy)onClose();}}>
  <form className="mrc-command-fields" onSubmit={confirm}>
   <p>Nota {note?.numero||noteId} · {fmt(payment?.valor||0)}</p>
   <p>O estorno reabre o saldo a pagar e mantém o pagamento no histórico da nota.</p>
   {isLinked&&<p role="status">Desfaça a conciliação bancária antes de estornar este pagamento.</p>}
   {!canReverse&&!attempt.current.command&&<p role="status">Pagamento indisponível para estorno. Confira a nota e suas permissões.</p>}
   <Input label="Motivo do estorno" required value={reason} onChange={event=>setReason(event.target.value)} disabled={busy||!canReverse||isLinked||Boolean(attempt.current.command)}/>
   {message&&<p role="alert">{message}</p>}
   <div className="mrc-dialog-actions">
    <Button variant="outline" type="button" disabled={busy} onClick={onClose}>Cancelar</Button>
    <Button variant="destructive" type="submit" disabled={busy||!canSubmit}>{busy?'Estornando pagamento…':'Confirmar estorno'}</Button>
   </div>
  </form>
 </Dialog>;
}
