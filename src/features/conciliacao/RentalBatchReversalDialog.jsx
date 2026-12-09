import {useRef,useState} from 'react';
import {Button} from '../../components/ui/button.jsx';
import {Dialog} from '../../design-system/primitives/Dialog.jsx';
import {Textarea} from '../../design-system/primitives/Textarea.jsx';
import {contar} from '../../design-system/copy.js';
import {fmt} from '../../legacy/format.js';

export default function RentalBatchReversalDialog({movement,busy,triggerRef,onClose,onSave}){
  const [reason,setReason]=useState('');
  const [attempted,setAttempted]=useState(false);
  const attempt=useRef(null);
  const count=Array.isArray(movement.vinculo.invoiceIds)?movement.vinculo.invoiceIds.length:0;
  async function confirm(){
    if(busy||!reason.trim()||!count)return;
    attempt.current??={type:'REVERSE_RECONCILIATION',idempotencyKey:crypto.randomUUID(),
      payload:{transactionId:movement.id,reason:reason.trim(),expectedBatchVersion:Number(movement.version||0)}};
    setAttempted(true);
    if(await onSave(attempt.current))onClose();
  }
  return <Dialog open title="Estornar recebimento de locação" triggerRef={triggerRef} onOpenChange={open=>{if(!open&&!busy)onClose();}}
    footer={<><Button variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
      <Button variant="destructive" disabled={busy||!reason.trim()||!count} onClick={confirm}>Confirmar estorno</Button></>}>
    <div className="mrc-dialog-fields">
      <p><strong>{movement.descricao||'Pix recebido'} · {fmt(movement.valor)}</strong></p>
      <p>O estorno reabre {contar(count,'fatura','faturas')} em A receber e retira {fmt(movement.valor)} da receita de locação no DRE. O Pix volta para Revisar.</p>
      <Textarea label="Motivo do estorno" required maxLength={500} value={reason} disabled={busy||attempted}
        onChange={event=>setReason(event.target.value)}/>
      {attempted&&!busy&&<p role="status">Confira o aviso do servidor. Você pode repetir a mesma solicitação ou cancelar para revisar o movimento.</p>}
    </div>
  </Dialog>;
}
