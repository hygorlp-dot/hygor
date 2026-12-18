import {useState} from 'react';
import {Button} from '../../components/ui/button.jsx';
import {Input} from '../../design-system/primitives/Input.jsx';
import {isUnpaidExpense} from '../../domains/financeiro/operating-positions.js';
import {isFinancialDate} from '../../domains/financeiro/dates.js';
import {companyStorageKey} from '../../lib/company-scope.js';

const shortDate=date=>date.split('-').reverse().join('/');
const money=cents=>(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

export function whatsappCollectionLink(item, companyName){
  const customer=item.record?.billingCustomer||item.record?.customer;
  const raw=customer?.whatsapp||customer?.phone||customer?.telefone||item.record?.clienteTelefone;
  let phone=String(raw||'').replace(/\D/g,'');
  if(/^\d{10,11}$/.test(phone))phone='55'+phone;
  if(!/^55\d{10,11}$/.test(phone))phone='';
  const reference=item.rentalInvoices?'locações de equipamentos de '+item.obra:item.documentNumber?'documento '+item.documentNumber:item.description;
  const message='Olá! Aqui é do Financeiro'+(companyName?' da '+companyName:'')+
    '. Poderia confirmar a previsão de pagamento de '+reference+'? Saldo em aberto: '+money(item.amountCents)+
    (item.dueDate&&!item.differentDueDates?'. Vencimento: '+shortDate(item.dueDate):'')+'. Obrigado!';
  return 'https://wa.me/'+phone+'?text='+encodeURIComponent(message);
}

function readReminders(key){
  if(!key)return {};
  try{return JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{return {};}
}

export function useFinanceReminders(userId){
  const key=userId?companyStorageKey('lembretes-financeiros:'+userId):'';
  const [saved,setSaved]=useState(null);
  const reminders=saved?.key===key?saved.reminders:readReminders(key);
  const write=(id,date)=>{
    if(!key)return false;
    try{
      const next=readReminders(key);
      if(date)next[id]=date;
      else delete next[id];
      localStorage.setItem(key,JSON.stringify(next));
      setSaved({key,reminders:next});
      return true;
    }catch{return false;}
  };
  return {reminders,write,enabled:Boolean(key)};
}

export function FinanceRecordTools({item,today,reminders,onSaveDue,onReconcile,companyName}){
  const [action,setAction]=useState(null);
  const [date,setDate]=useState('');
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const reminder=reminders.reminders[item.id];
  const choose=(kind,start)=>{setAction(kind);setDate(start);setError('');};
  async function save(event){
    event.preventDefault();
    if(pending||!isFinancialDate(date))return;
    setError('');
    if(action==='reminder'){
      if(date<today||!reminders.write(item.id,date)){setError('Não foi possível salvar o lembrete neste navegador. Confira a data e o armazenamento.');return;}
      setAction(null);
      return;
    }
    setPending(true);
    try{await onSaveDue(item,date);setAction(null);}
    catch(error){setError(error.message||'O vencimento não foi confirmado.');}
    finally{setPending(false);}
  }
  return <section aria-label="Ações de acompanhamento financeiro">
    {item.metadata?.provisional&&<p>Estimativa da folha em aberto. O título definitivo entra após o fechamento da quinzena.</p>}
    <div className="mrc-record-panel__actions">
      {onSaveDue&&item.sourceType==='outra_despesa'&&item.record&&isUnpaidExpense(item.record)&&<Button variant="outline" onClick={()=>choose('due',item.dueDate)}>{item.dueDate?'Editar vencimento':'Informar vencimento'}</Button>}
      {onReconcile&&item.sourceType==='fatura_locacao'&&<Button variant="outline" onClick={()=>onReconcile(item)}>Conferir na Conciliação</Button>}
      {item.direction==='A receber'&&<Button asChild variant="outline"><a href={whatsappCollectionLink(item,companyName)} target="_blank" rel="noopener noreferrer">Cobrar pelo WhatsApp</a></Button>}
      {reminders.enabled&&<Button variant="outline" onClick={()=>choose('reminder',reminder||today)}>{reminder?'Editar lembrete':'Criar lembrete'}</Button>}
    </div>
    {item.direction==='A receber'&&<p>O WhatsApp abre com uma sugestão de texto. Confira o destinatário e envie por lá.</p>}
    {reminder&&<p role="status">Lembrete em {shortDate(reminder)} · neste navegador.</p>}
    {action&&<form onSubmit={save}>
      <Input type="date" required min={action==='reminder'?today:undefined} label={action==='reminder'?'Data do lembrete':'Vencimento previsto'} value={date} onChange={event=>setDate(event.target.value)} />
      <p>{action==='reminder'?'O lembrete aparece na fila deste usuário neste navegador.':'O vencimento atualiza a previsão desta despesa.'}</p>
      {error&&<p role="alert">{error}</p>}
      <div className="mrc-record-panel__actions">
        <Button type="submit" disabled={pending||!isFinancialDate(date)}>{action==='reminder'?'Salvar lembrete':'Salvar vencimento'}</Button>
        <Button type="button" variant="outline" disabled={pending} onClick={()=>setAction(null)}>Cancelar</Button>
        {action==='reminder'&&reminder&&<Button type="button" variant="ghost" onClick={()=>{if(reminders.write(item.id,''))setAction(null);else setError('Não foi possível remover o lembrete.');}}>Remover lembrete</Button>}
      </div>
    </form>}
  </section>;
}
