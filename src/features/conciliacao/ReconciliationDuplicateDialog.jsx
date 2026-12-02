import {useRef,useState} from 'react';
import {Alert,AlertDescription} from '../../components/ui/alert.jsx';
import {Button} from '../../components/ui/button.jsx';
import {Checkbox} from '../../design-system/primitives/Checkbox.jsx';
import {Dialog} from '../../design-system/primitives/Dialog.jsx';
import {Input} from '../../design-system/primitives/Input.jsx';
import {Select} from '../../design-system/primitives/Select.jsx';
import {extrairContraparteDescricaoPix} from '../../domains/conciliacao/calculations.js';
import {financialDateLabel} from '../../domains/financeiro/dates.js';
import {fmt} from '../../legacy/format.js';
import {useHelpTopic} from '../help/HelpContext.jsx';

const evidenceLabels={
  payment:'Identificador bancário em comum',
  counterparty:'Beneficiário, valor e data compatíveis',
  amount_date:'Valor e data compatíveis',
};
const referenceEnding=value=>String(value||'').trim().slice(-4);

function ExpenseEvidence({expense}){
  const [year,month]=String(expense.competencia||'').split('-');
  return <>
    <p className="break-words">{expense.descricao}</p>
    {expense.fornecedor&&<p className="break-words">{expense.fornecedor}</p>}
    <p>{fmt(expense.valor)} · {financialDateLabel(expense.dataPagamento||expense.data)}</p>
    {month&&year&&<p>Competência {month}/{year}</p>}
  </>;
}

export default function ReconciliationDuplicateDialog({transaction,review,impact,restriction,onClose,onSave}){
  useHelpTopic('conc','conc_revisar_duplicidade',1);
  const {generated,candidates,closed}=review;
  const bankParty=transaction.contraparteNome||extrairContraparteDescricaoPix(transaction.descricao);
  const bankReference=referenceEnding(transaction.endToEndId||transaction.documentoReferencia||transaction.fitid);
  const [targetId,setTargetId]=useState(()=>candidates.length===1?String(candidates[0].expense.id):'');
  const [verified,setVerified]=useState(false);
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const saving=useRef(false);
  const selected=candidates.find(item=>String(item.expense.id)===targetId);
  const periodClosed=closed||selected?.closed;
  const pendingIssue=!generated&&selected?.linkError;
  const canReview=!restriction&&!periodClosed&&!pendingIssue;
  const canSave=canReview&&selected&&verified&&(!generated||reason.trim());
  const save=async()=>{
    if(saving.current||!canSave)return;
    saving.current=true;
    setBusy(true);
    setFailed(false);
    try{
      if(await onSave({transactionId:transaction.id,targetId,generatedId:generated?.id,reason:reason.trim()}))onClose(true);
      else setFailed(true);
    }catch{
      setFailed(true);
    }finally{
      saving.current=false;
      setBusy(false);
    }
  };
  const close=()=>{if(!saving.current)onClose();};
  return <Dialog open onOpenChange={open=>{if(!open)close();}} title={generated?'Revisar duplicidade':'Conferir pagamentos existentes'}
    footer={<><Button variant="outline" disabled={busy} onClick={close}>{canReview?'Cancelar':'Fechar'}</Button>
      {canReview&&<Button disabled={busy||!canSave} onClick={save}>
        {busy?'Confirmando…':generated?'Corrigir duplicidade':'Confirmar vínculo'}
      </Button>}</>}>
    <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        <section aria-label="Movimento bancário" className="min-w-0">
          <h3 className="font-semibold">Movimento bancário</h3>
          <p className="break-words">{transaction.descricao}</p>
          {bankParty&&bankParty!==transaction.descricao&&<p className="break-words">{bankParty}</p>}
          <p>{fmt(Math.abs(Number(transaction.valor)))} · {financialDateLabel(transaction.data)}</p>
          <p>{bankReference?`Referência bancária termina em ${bankReference}`:'Referência bancária indisponível'}</p>
        </section>
        <section aria-label="Pagamento existente" className="flex min-w-0 flex-col gap-2">
          <h3 className="font-semibold">Pagamento existente</h3>
          {candidates.length>1&&<Select label="Selecione o pagamento original" value={targetId} onChange={event=>{
            setTargetId(event.target.value);
            setVerified(false);
          }}>
            <option value="">Selecione um lançamento</option>
            {candidates.map(({expense})=><option key={expense.id} value={expense.id}>{expense.descricao} · {expense.fornecedor||financialDateLabel(expense.dataPagamento||expense.data)}</option>)}
          </Select>}
          {selected&&<div>
            <ExpenseEvidence expense={selected.expense}/>
            <p>{selected.expense.documento?`Referência do lançamento termina em ${referenceEnding(selected.expense.documento)}`:'Referência do lançamento indisponível'}</p>
            <p>{evidenceLabels[selected.identity]}</p>
          </div>}
          {!candidates.length&&<p>O pagamento deixou de estar disponível. Feche a revisão e atualize a lista.</p>}
        </section>
      </div>
      {generated&&<section aria-label="Despesa gerada pelo extrato">
        <h3 className="font-semibold">Despesa gerada pelo extrato</h3>
        <ExpenseEvidence expense={generated}/>
      </section>}
      {generated&&impact&&<section aria-label="Impacto da correção">
        <h3 className="font-semibold">Impacto da correção</h3>
        <dl className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
          <div><dt>Despesas no DRE</dt><dd>{impact.dreCents?fmt(-impact.dreCents/100):'Sem alteração'}</dd></div>
          <div><dt>Saídas no caixa do ERP</dt><dd>{impact.cashCents?fmt(-impact.cashCents/100):'Sem alteração'}</dd></div>
          <div><dt>Débito bancário</dt><dd>{fmt(Math.abs(Number(transaction.valor)))} mantido</dd></div>
        </dl>
      </section>}
      {periodClosed&&<Alert variant="warning"><AlertDescription>A competência está fechada. Solicite a reabertura autorizada para continuar.</AlertDescription></Alert>}
      {!periodClosed&&pendingIssue&&<Alert variant="warning"><AlertDescription>{pendingIssue}</AlertDescription></Alert>}
      {!periodClosed&&restriction&&<p>{restriction}</p>}
      {canReview&&<>
        <Checkbox checked={verified} disabled={!selected} onChange={event=>setVerified(event.target.checked)}
          label="Conferi o beneficiário e o comprovante. Os registros representam o mesmo pagamento."/>
        {generated&&<Input label="Motivo da correção" value={reason} onChange={event=>setReason(event.target.value)} maxLength={500} required/>}
      </>}
      {failed&&<p role="alert">A confirmação falhou. Confira o aviso do servidor e os dados antes de tentar novamente.</p>}
    </fieldset>
  </Dialog>;
}
