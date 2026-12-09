import {useRef,useState} from 'react';
import {Button} from '../../components/ui/button.jsx';
import {DialogSurface} from '../../design-system/primitives/Dialog.jsx';
import {Input} from '../../design-system/primitives/Input.jsx';
import {Select} from '../../design-system/primitives/Select.jsx';
import {financialDateLabel,isFinancialDate} from '../../domains/financeiro/dates.js';
import {monthlyDueDate,receivableKinds} from '../../domains/financeiro/company-receivables.js';
import {companyStorageKey} from '../../lib/company-scope.js';
import {executarComandoConciliacao} from '../../api.js';

const formatMoney = cents => (cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

export default function CompanyReceivableDialog({user,today,update,onClose,onSaved}) {
  const key=companyStorageKey('pending-receivable:'+user.id);
  const [retry,setRetry]=useState(()=>{
    try {return JSON.parse(sessionStorage.getItem(key));} catch {return null;}
  });
  const initial=retry?.payload;
  const [kind,setKind]=useState(initial?.kind||'rateio_sala');
  const [payer,setPayer]=useState(initial?.payer||'');
  const [description,setDescription]=useState(initial?.description||'');
  const [amount,setAmount]=useState(initial?(initial.amountCents/100).toFixed(2).replace('.',','):'');
  const [due,setDue]=useState(initial?.dueDate||today);
  const [monthly,setMonthly]=useState(initial?.occurrences>1);
  const [count,setCount]=useState(String(initial?.occurrences||3));
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const busy=useRef(false);
  const occurrences=monthly?Number(count):1;
  const cents=/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(amount.trim())
    ? Math.round(Number(amount.trim().replaceAll('.','').replace(',','.'))*100) : 0;
  const validSeries=Number.isInteger(occurrences)&&occurrences>=(monthly?2:1)&&occurrences<=120&&isFinancialDate(due);
  function remember(command){
    setRetry(command);
    try {if(command)sessionStorage.setItem(key,JSON.stringify(command));else sessionStorage.removeItem(key);}catch {/* Retentativas nesta tela conservam a chave em memória. */}
  }
  async function submit(event){
    event.preventDefault();
    if(busy.current)return;
    if(!payer.trim()||!validSeries||!Number.isSafeInteger(cents*occurrences)||cents<=0||(kind==='servico'&&!description.trim())){
      setError('Confira o pagador, o valor em reais, o vencimento e os dados do serviço ou da repetição.');return;
    }
    busy.current=true;setSaving(true);setError('');
    try{
      const ready=await update({__aguardarFila:true});
      if(!ready?.ok)throw new Error('Conclua o salvamento pendente antes de cadastrar.');
      const command=retry||{type:'CREATE_COMPANY_RECEIVABLE',idempotencyKey:crypto.randomUUID(),payload:{kind,payer:payer.trim(),description:description.trim(),amountCents:cents,dueDate:due,occurrences}};
      remember(command);
      const response=await executarComandoConciliacao(command);
      if(!response?.ok){
        if([400,403,409,422].includes(response?.status))remember(null);
        throw new Error(response?.error||'Resposta não confirmada. Tente novamente para consultar o mesmo cadastro.');
      }
      if(response.sections)await update({__adotarServidorPatch:true,sections:response.sections,updatedAt:response.updatedAt});
      else await update({__adotarServidor:true,data:response.data,updatedAt:response.updatedAt});
      remember(null);onSaved();
    }catch(problem){setError(problem.message||'Confira o cadastro e tente novamente.');}
    finally{busy.current=false;setSaving(false);}
  }
  return <DialogSurface open title="Novo valor a receber" onOpenChange={()=>{if(!busy.current)onClose();}} footer={<>
    <Button variant="outline" onClick={onClose} disabled={saving}>Fechar</Button>
    <Button form="company-receivable" type="submit" disabled={saving}>{saving?'Confirmando…':retry?'Conferir cadastro':'Confirmar cadastro'}</Button>
  </>}>
    <form id="company-receivable" onSubmit={submit} className="grid gap-3">
      <fieldset className="grid gap-3" disabled={saving||!!retry}>
        <Select label="Tipo de recebimento" value={kind} onChange={e=>setKind(e.target.value)} options={Object.entries(receivableKinds).map(([value,label])=>({value,label}))}/>
        <Input label="Quem vai pagar" required maxLength={120} value={payer} onChange={e=>setPayer(e.target.value)}/>
        <Input label="Descrição" required={kind==='servico'} maxLength={160} value={description} onChange={e=>setDescription(e.target.value)} placeholder={kind==='servico'?'Ex.: Projeto de arquitetura':''}/>
        <Input label="Valor por vencimento (R$)" placeholder="0,00" inputMode="decimal" required value={amount} onChange={e=>setAmount(e.target.value)}/>
        <Input label="Primeiro vencimento" type="date" required value={due} onChange={e=>setDue(e.target.value)}/>
        <Select label="Repetição" value={monthly?'monthly':'once'} onChange={e=>setMonthly(e.target.value==='monthly')} options={[{value:'once',label:'Uma vez'},{value:'monthly',label:'Mensal'}]}/>
        {monthly&&<Input label="Quantidade de meses" required type="number" min="2" max="120" value={count} onChange={e=>setCount(e.target.value)}/>}
      </fieldset>
      {monthly&&validSeries&&cents>0&&<p>{occurrences} cobranças de {formatMoney(cents)}. Último vencimento em {financialDateLabel(monthlyDueDate(due,occurrences-1))}.</p>}
      <p>{kind==='servico'?'Use para um serviço ainda sem medição ou cobrança cadastrada. O Pix conciliado reconhece a parcela recebida como receita de serviços.':'O valor entra na previsão. O recebimento movimenta o caixa sem compor a receita do DRE.'}</p>
      {retry&&!saving&&<p role="status">Confira o envio anterior para recuperar a confirmação do servidor.</p>}
      {error&&<p role="alert">{error}</p>}
    </form>
  </DialogSurface>;
}
