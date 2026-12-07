import {useRef,useState} from 'react';
import {Dialog} from '../../design-system/primitives/Dialog.jsx';
import {Checkbox} from '../../design-system/primitives/Checkbox.jsx';
import {Button} from '../../components/ui/button.jsx';
import {Sel} from '../../legacy/ui.jsx';
import {useHelpTopic} from '../help/HelpContext.jsx';
import {existingRentalCredit,suggestRentalCollections} from '../../domains/conciliacao/rental-collection.js';

export default function RentalCollectionDialog({data,transaction={},fmt,onSave,onClose}){
  useHelpTopic('conc','conc_receitas_locacao',1);
  const key=useRef(`rec_${crypto.randomUUID().replaceAll('-','')}`);
  const running=useRef(false);
  const [selection,setSelection]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const payment=existingRentalCredit(data,transaction);
  const pending=transaction.status==='pendente';
  const groups=payment||pending?suggestRentalCollections(data,transaction):[];
  const selected=groups.find(group=>group.key===selection);
  const submit=async()=>{
    if(running.current||!selected||!confirmed)return;
    running.current=true;setBusy(true);setError('');
    try{
      if(await onSave({transactionId:transaction.id,groupKey:selected.key,invoices:selected.invoices,
        ...(pending?{expectedStatus:'pendente'}:{paymentId:payment.id,paymentVersion:Number(payment.version||0)}),confirmed:true},key.current))onClose();
      else setError('A baixa não foi confirmada. Confira o aviso e atualize a Conciliação antes de escolher outra cobrança.');
    }finally{running.current=false;setBusy(false);}
  };
  return <Dialog open title="Vincular cobrança recebida" onOpenChange={open=>{if(!open&&!busy)onClose();}}
    footer={<><Button variant="outline" disabled={busy} onClick={onClose}>Fechar</Button><Button disabled={busy||!selected||!confirmed} onClick={submit}>Confirmar baixa</Button></>}>
    <div className="grid gap-3">
      <p><strong>{fmt(transaction.valor)}</strong> · {transaction.descricao||'Crédito conciliado'}</p>
      {groups.length>0?<Sel label="Cobrança sugerida" value={selection} disabled={busy||Boolean(error)}
        onChange={value=>{setSelection(value);setConfirmed(false);}}
        options={[{v:'',l:'Escolha a obra e a competência'},...groups.map(group=>({v:group.key,l:`${group.label} · ${group.competence} · ${fmt(group.cents/100)}`}))]}/>
        :<p>Nenhuma cobrança aberta tem o mesmo valor integral deste crédito.</p>}
      {selected&&<>
        <ul className="grid gap-1">{selected.invoices.map(row=><li key={row.id}>{row.number} · {fmt(row.cents/100)}</li>)}</ul>
        <Checkbox label="Confirmei pelo pagador ou comprovante que este Pix corresponde a estas faturas."
          checked={confirmed} disabled={busy} onChange={event=>setConfirmed(event.target.checked)}/>
      </>}
      {error&&<p role="alert">{error}</p>}
    </div>
  </Dialog>;
}
