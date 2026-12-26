import { contar } from "../../../design-system/copy.js";
import {useState} from 'react';
import {Modal} from "../../../legacy/ui.jsx";
import {chamarPontoEletronico} from '../../../api';
import {Button} from '../../../components/ui/button';
import {Alert,AlertDescription} from '../../../components/ui/alert';
import './biometric-sync.css';
import {ATTENDANCE_STATUS_LABEL} from '../../ponto/attendance-status.js';

const dataBr=iso=>iso.split('-').reverse().join('/');

export function SyncBiometricAttendance({days,obraName,dispatchAttendanceCommand,newOperationId,showToast}){
  const [items,setItems]=useState(null),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false);
  const [range,setRange]=useState(null),[error,setError]=useState(''),[done,setDone]=useState(0);
  const ready=(items||[]).filter(i=>i.state==='ready');
  const works=[...new Set((items||[]).map(i=>i.obraId))];
  async function load(){
    if(!days.length)return;
    setItems(atual=>atual||[]);setBusy(true);setError('');setDone(0);
    const next={startsOn:days[0],endsOn:days.at(-1),obraId:'all',laborArea:'all'};setRange(next);
    try{
      const result=await chamarPontoEletronico('attendance-preview-punches',next);
      if(!result.ok)throw new Error(result.error||'Não foi possível consultar as batidas.');
      setItems(result.items||[]);
    }catch(e){setError(e.message);setItems([]);}finally{setBusy(false);}
  }
  async function sync(){
    setSaving(true);setError('');
    try{
      const result=await dispatchAttendanceCommand({action:'attendance-sync-punches',operationId:newOperationId(),...range,
        items:ready.slice(0,500).map(({employeeId,date,sourceSignature,expectedRecord,scheduleSignature})=>({employeeId,date,sourceSignature,expectedRecord,scheduleSignature}))});
      if(!result?.ok)throw new Error(result?.reason||'A sincronização não foi confirmada. Atualize a consulta antes de tentar novamente.');
      const count=result.result?.attendance?.length||ready.slice(0,500).length;
      setDone(count);showToast(`${contar(count,"dia sincronizado","dias sincronizados")}, com proteção contra edição da engenharia.`);
      const refreshed=await chamarPontoEletronico('attendance-preview-punches',range);
      if(!refreshed.ok)throw new Error('O lote foi gravado, mas a consulta não atualizou. Feche e consulte novamente.');
      setItems(refreshed.items||[]);
    }catch(e){setError(e.message);}finally{setSaving(false);}
  }
  const actions=<div className="biometric-sync__actions"><Button type="button" disabled={saving||busy||!ready.length||!!error} onClick={sync}>{saving?'Sincronizando…':`Sincronizar ${contar(Math.min(500,ready.length),"dia","dias")} e proteger`}</Button>
    <Button type="button" variant="outline" disabled={saving||busy} onClick={load}>Atualizar consulta</Button>
    <Button type="button" variant="ghost" disabled={saving} onClick={()=>setItems(null)}>Fechar</Button></div>;
  return <>
    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={load}>Sincronizar batidas do app</Button>
    {items!==null&&<Modal title="Sincronizar batidas biométricas" onClose={()=>{if(!saving)setItems(null);}} wide panelClass="biometric-sync-modal" footer={actions}>
      <div className="biometric-sync">
        <p>{dataBr(range.startsOn)} a {dataBr(range.endsOn)} · {contar(works.length,"obra","obras")} com registros recebidos</p>
        <Alert role="note"><AlertDescription>Batidas biométricas válidas substituirão os registros manuais. A engenharia não poderá alterá-los; ajustes posteriores exigem conferência do RH.</AlertDescription></Alert>
        <p>Inclui as batidas recebidas de todos os funcionários e obras do período, sem considerar os filtros da tela.</p>
        {error&&<p role="alert">{error}</p>}
        {done>0&&<p role="status">{contar(done,"dia gravado","dias gravados")}. Os registros anteriores permanecem na auditoria.</p>}
        {busy&&!items.length?<p role="status">Consultando batidas…</p>
          :<p>{contar(ready.length,"dia","dias")} para sincronizar · {contar(items.filter(i=>i.state==='pending').length,"pendência","pendências")} · {contar(items.filter(i=>i.state==='synced').length,"já sincronizado","já sincronizados")}</p>}
        {!items.length&&!error&&!busy&&<p>Nenhuma batida recebida neste período.</p>}
        <div className="biometric-sync__list">{works.map(obraId=><section key={obraId||'unknown'} aria-label={obraName(obraId)||'Obra não identificada'}>
          <h3>{obraName(obraId)||'Obra não identificada'}</h3>
          <ul>{items.filter(i=>i.obraId===obraId).map(i=><li key={`${i.employeeId}__${i.date}`}>
            <div><strong>{i.name}</strong> · {dataBr(i.date)}</div>
            {i.state==='ready'?<p>{i.previous?`Substituir ${ATTENDANCE_STATUS_LABEL[i.previous.status]||'registro manual'}`:'Novo registro'} → {ATTENDANCE_STATUS_LABEL[i.record.status]} · entrada {i.record.entrada} · intervalo {i.record.intervaloSaida||'—'} / {i.record.intervaloRetorno||'—'} · saída {i.record.saida} · {i.record.workedMinutes} minutos · protegido para engenharia</p>:
              i.state==='synced'?<p>Já sincronizado e protegido</p>:<ul>{i.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul>}
          </li>)}</ul>
        </section>)}</div>
        <p>Pendências exigem conferência no Ponto eletrônico. Fechamentos e pagamentos permanecem preservados.</p>
        {ready.length>500&&<p>Serão processados 500 dias neste lote. Depois, sincronize os restantes.</p>}
      </div>
    </Modal>}
  </>;
}
