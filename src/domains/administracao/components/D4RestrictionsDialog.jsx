import {useCallback,useEffect,useRef,useState} from 'react';
import {consultarRestricoesD4,salvarRestricoesD4} from '../../../api.js';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {Dialog} from '../../../design-system/primitives/Dialog.jsx';
import {Select} from '../../../design-system/primitives/Select.jsx';
import {Textarea} from '../../../design-system/primitives/Textarea.jsx';
import {FormSection} from '../../../design-system/patterns/FormSection.jsx';
import {ScopeNote} from '../../../design-system/patterns/ScopeNote.jsx';
import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';
import {useHelpTopic} from '../../../features/help/HelpContext.jsx';
import {activeCompany} from '../../../lib/company-scope.js';
import {D4_ACTION_GROUPS} from '../d4-action-restrictions.js';
import './d4-restrictions.css';

const actions=D4_ACTION_GROUPS.flatMap(group=>group.actions);
const options=[{value:'inherit',label:'Herdar'},{value:'restrict',label:'Restringir'}];
const actionList=ids=>actions.filter(([id])=>ids.includes(id)).map(([,label])=>label).join(', ')||'Nenhuma';
const timeFormat=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});

export default function D4RestrictionsDialog({memberId,companyId,companyLabel,roleLabel,workLabel,pageId,onClose,update}) {
  useHelpTopic(pageId,'config_perfis_acoes',25);
  const [profile,setProfile]=useState(null);
  const [draft,setDraft]=useState([]);
  const [history,setHistory]=useState([]);
  const [reason,setReason]=useState('');
  const [review,setReview]=useState(false);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [conflict,setConflict]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const reviewRef=useRef(null);
  const reviewButton=useRef(null);
  const noticeRef=useRef(null);
  const submission=useRef(false);
  const version=useRef(0);

  const load=useCallback(async()=>{
    if(activeCompany()!==companyId)return;
    const request=++version.current;
    setLoading(true);
    setError('');
    try{
      const response=await consultarRestricoesD4(memberId);
      if(request!==version.current)return;
      if(response.status!==200)throw new Error(response.error||'Não foi possível consultar as restrições.');
      setProfile(response.profile);
      setDraft(response.profile.restrictions);
      setHistory(response.history);
      setReason('');
      setReview(false);
      setConflict(false);
    }catch(failure){
      if(request===version.current)setError(failure.message);
    }finally{
      if(request===version.current)setLoading(false);
    }
  },[memberId,companyId]);
  useEffect(()=>{
    load();
    return ()=>{version.current++;};
  },[load]);
  useEffect(()=>{
    if(review)reviewRef.current?.focus();
  },[review]);
  useEffect(()=>{
    if(notice&&!loading)noticeRef.current?.focus();
  },[notice,loading]);

  const changes=profile?actions.filter(([id])=>draft.includes(id)!==profile.restrictions.includes(id)):[];
  const change=(id,restricted)=>{
    setDraft(current=>restricted?[...current,id]:current.filter(value=>value!==id));
    setNotice('');
  };
  const confirm=async()=>{
    if(submission.current||!profile||!changes.length||!reason.trim()||conflict)return;
    submission.current=true;
    setBusy(true);
    setError('');
    const request=version.current;
    try{
      const ready=await update({__aguardarFila:true});
      if(request!==version.current||activeCompany()!==companyId)return;
      if(!ready?.ok)throw new Error('Conclua o salvamento pendente antes de confirmar as restrições.');
      const response=await salvarRestricoesD4(memberId,profile,draft,reason.trim());
      if(request!==version.current)return;
      if(response.status!==200){
        setConflict(response.status===409);
        throw new Error(response.error||'Não foi possível confirmar as restrições.');
      }
      if(response.data)await update({__adotarServidor:true,data:response.data,updatedAt:response.updatedAt});
      setNotice('Restrições confirmadas.');
      await load();
    }catch(failure){
      if(request===version.current)setError(failure.message);
    }finally{
      submission.current=false;
      setBusy(false);
    }
  };

  return <Dialog open title="Restrições por ação" size="wide" protectEdits={false} onOpenChange={()=>{if(!busy)onClose();}}
    footer={review?<>
      <Button variant="ghost" disabled={busy} onClick={()=>{setReview(false);requestAnimationFrame(()=>reviewButton.current?.focus());}}>Voltar à edição</Button>
      <Button disabled={busy||conflict||!reason.trim()} onClick={confirm}>{busy?'Confirmando…':'Confirmar restrições'}</Button>
    </>:<>
      <Button variant="ghost" disabled={busy} onClick={onClose}>Fechar</Button>
      <Button ref={reviewButton} disabled={loading||conflict||!changes.length} onClick={()=>setReview(true)}>Revisar alterações</Button>
    </>}>
    <div className="d4-restrictions">
      {notice&&<p role="status" tabIndex={-1} ref={noticeRef}>{notice}</p>}
      {error&&<div><p role="alert">{error}</p>{(!profile||conflict||loading===false&&!review)&&
        <Button variant="outline" disabled={loading||busy} onClick={load}>Recarregar configuração</Button>}</div>}
      {loading&&<p role="status">Consultando configuração…</p>}
      {profile&&<>
        <ScopeNote title={profile.name}>{companyLabel} · {roleLabel(profile.role)} · {workLabel(profile.obraId)}</ScopeNote>
        {review?<FormSection>
          <h3 tabIndex={-1} ref={reviewRef}>Conferir alterações</h3>
          <ul>{changes.map(([id,label])=><li key={id}>{label} · {draft.includes(id)?'Restringir':'Herdar'}</li>)}</ul>
          <Textarea label="Motivo da alteração" required value={reason} disabled={busy} maxLength={500} onChange={event=>setReason(event.target.value)}/>
        </FormSection>:<>
          <p>Herdar segue as permissões do perfil, da empresa e da obra. Restringir retira o acesso à ação selecionada.</p>
          {D4_ACTION_GROUPS.map(group=><FormSection key={group.title} title={group.title}>
            <div className="d4-restrictions__actions">
              {group.actions.map(([id,label])=><Select key={id} label={label} options={options}
                value={draft.includes(id)?'restrict':'inherit'} disabled={loading||busy||conflict}
                onChange={event=>change(id,event.target.value==='restrict')}/>)}
            </div>
          </FormSection>)}
          <TaskDisclosure summary="Histórico das restrições">
            {history.length?<ol className="d4-restrictions__history">{history.map(entry=><li key={entry.id}>
              <strong>{entry.actorName}</strong> · <time dateTime={entry.createdAt}>{timeFormat.format(new Date(entry.createdAt))}</time>
              <p>{entry.reason}</p><p>Antes · {actionList(entry.previous)}</p><p>Depois · {actionList(entry.current)}</p>
            </li>)}</ol>:<p>Nenhuma alteração registrada.</p>}
          </TaskDisclosure>
        </>}
      </>}
    </div>
  </Dialog>;
}
