import {useId,useState} from 'react';
import {Button} from '../../components/ui/button.jsx';
import {Alert,AlertDescription} from '../../components/ui/alert.jsx';
import {Dialog} from '../../design-system/primitives/Dialog.jsx';
import {Input} from '../../design-system/primitives/Input.jsx';
import {Select} from '../../design-system/primitives/Select.jsx';
import {FormSection} from '../../design-system/patterns/FormSection.jsx';
import {contar,UI_TEXT} from '../../design-system/copy.js';
import {today} from '../../legacy/format.js';
import {consultarExtratoInter,importarExtratoInter} from '../../api.js';
import {useHelpTopic} from '../help/HelpContext.jsx';

export default function InterStatementDialog({accounts,onClose,onImport,beforeImport}){
  useHelpTopic('conc','conc_extrato_inter',1);
  const id=useId(),date=today();
  const [range,setRange]=useState({
    accountId:String(accounts.find(account=>/intermedium|\bbanco inter\b/i.test(`${account.nome} ${account.banco}`))?.id||''),
    start:`${date.slice(0,7)}-01`,end:date,
  });
  const [preview,setPreview]=useState(null);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const field=(key,value)=>{
    setRange(current=>({...current,[key]:value}));
    setPreview(null);
    setError('');
  };
  const canImport=Number(preview?.imported)>0&&!preview?.readOnly;
  async function submit(event){
    event.preventDefault();
    if(pending)return;
    const form=new FormData(event.currentTarget);
    const query={accountId:String(form.get('accountId')),start:String(form.get('start')),end:String(form.get('end'))};
    const confirmedRange=canImport&&Object.entries(query).every(([key,value])=>preview.range[key]===value);
    setRange(query);
    setPending(true);
    setError('');
    try{
      if(!confirmedRange){
        setPreview(null);
        const result=await consultarExtratoInter(query);
        if(result.status!==200){setError(result.error||'Não foi possível consultar o extrato.');return;}
        setPreview({...result,range:query});
      }else{
        if(!await beforeImport()){setError('Conclua o salvamento pendente antes de importar.');return;}
        const result=await importarExtratoInter({...query,fingerprint:preview.fingerprint});
        if(!result.ok){
          setError(result.error||result.reason||'Não foi possível confirmar a importação.');
          if(result.status===409)setPreview(null);
          return;
        }
        await onImport(result);
      }
    }catch{
      setError('A consulta ou a importação não pôde ser concluída. Tente novamente.');
    }finally{
      setPending(false);
    }
  }
  return <Dialog open title="Extrato do Banco Inter" onOpenChange={()=>!pending&&onClose()} protectEdits={false}
    footer={<><Button variant="outline" disabled={pending} onClick={onClose}>{UI_TEXT.actions.cancel}</Button>
      <Button type="submit" form={id} disabled={pending||!range.accountId}>
        {pending?(canImport?'Importando…':'Consultando…'):canImport?'Importar novos movimentos':'Consultar extrato'}
      </Button></>}>
    <form id={id} onSubmit={submit}>
      <FormSection description="Consulte até 31 dias. O servidor confere os movimentos existentes antes de importar.">
        <Select label="Conta bancária" name="accountId" value={range.accountId} onChange={event=>field('accountId',event.target.value)} required disabled={pending}>
          <option value="">Selecione a conta</option>
          {accounts.map(account=><option key={account.id} value={String(account.id)}>{account.nome}</option>)}
        </Select>
        <Input label="Data inicial" name="start" type="date" value={range.start} max={range.end||date} onChange={event=>field('start',event.target.value)} required disabled={pending}/>
        <Input label="Data final" name="end" type="date" value={range.end} min={range.start} max={date} onChange={event=>field('end',event.target.value)} required disabled={pending}/>
      </FormSection>
      {error&&<Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {preview&&<Alert role="status"><AlertDescription>
        {contar(preview.checked,'movimento consultado','movimentos consultados')} · {contar(preview.duplicates,'já registrado','já registrados')} · {contar(preview.imported,'novo','novos')}.
        {preview.readOnly?' A revisão local permite consultar o extrato.':canImport?' Após importar, correspondências seguras são conciliadas automaticamente.':''}
      </AlertDescription></Alert>}
    </form>
  </Dialog>;
}
