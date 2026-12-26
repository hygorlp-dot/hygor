import {useEffect,useState,useRef} from 'react';
import {Alert} from '../../../components/ui/alert.jsx';
import {useWorkspaceState} from '../../../navigation/workspace-session.jsx';
import {useRecordPage} from '../../../design-system/data/useRecordPage.js';
import {RecordListPagination} from '../../../design-system/data/RecordListPagination.jsx';
import {Input} from '../../../design-system/primitives/Input.jsx';
import {Select} from '../../../design-system/primitives/Select.jsx';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {RecordAction} from '../../../design-system/primitives/RecordAction.jsx';
import {FormSection} from '../../../design-system/patterns/FormSection.jsx';
import {FilterBar} from '../../../design-system/patterns/FilterBar.jsx';
import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';
import {EmptyState} from '../../../design-system/patterns/FeedbackState.jsx';
import {useBreakpoint} from '../../../hooks/useBreakpoint.js';
import {COM_ETAPAS,comEtapaLabel} from '../legacy-model.js';
import {fmt,fmtDateFull} from '../../../legacy/format.js';
import {SEM_PROXIMA_ACAO} from '../commercial-overview.js';
import './commercial.css';

const priorities=[
 {value:'all',label:'Todas as oportunidades'},
 {value:'overdue',label:'Atividade vencida'},
 {value:'missing',label:'Sem data para próxima ação'},
];

export function pipelineRows(leads,query='',priority='all',now=Date.now()){
 const normalized=String(query).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
 const overdue=l=>!!l.proximaAtividadeEm&&Date.parse(l.proximaAtividadeEm)<now;
 return leads.filter(l=>[l.nome,l.telefone,l.email,l.servico].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').includes(normalized))
  .filter(l=>priority==='all'||(priority==='overdue'?overdue(l):!l.proximaAtividadeEm))
  .slice().sort((a,b)=>Number(overdue(b))-Number(overdue(a))||String(a.etapaDesde||'').localeCompare(String(b.etapaDesde||''))||a.nome.localeCompare(b.nome));
}
function LeadRow({lead,owner,onOpen,onMove,busy,isMobile,focusOnMount}){
 const nameRef=useRef(null);
 useEffect(()=>{if(focusOnMount)nameRef.current?.focus();},[focusOnMount]);
 const atrasada=!!lead.proximaAtividadeEm&&Date.parse(lead.proximaAtividadeEm)<Date.now();
 const [target,setTarget]=useState(COM_ETAPAS.some(([id])=>id===lead.etapa)?lead.etapa:'');
 const [moving,setMoving]=useState(false),[error,setError]=useState(''),inFlight=useRef(false);
 const move=async()=>{if(inFlight.current)return;inFlight.current=true;setMoving(true);setError('');try{await onMove(lead,target);}catch{setError('Não foi possível confirmar a mudança. Confira a conexão e tente novamente.');}finally{inFlight.current=false;setMoving(false);}};
 return <FormSection title={<RecordAction ref={nameRef} onClick={()=>onOpen(lead)}>{lead.nome}</RecordAction>} description={`${COM_ETAPAS.some(([id])=>id===lead.etapa)?comEtapaLabel(lead.etapa):'Etapa não reconhecida'} · ${fmt(lead.orcamentoEstimado)}`}>
  <p>Responsável: {owner||'Não informado'}</p>
  <p className="pipeline-list__next" data-tone={atrasada?'danger':undefined}>{lead.proximaAtividade||lead.proximaAtividadeEm?`${atrasada?'Atrasada':'Próxima ação'}: ${lead.proximaAtividade||'sem descrição'} · ${lead.proximaAtividadeEm?fmtDateFull(lead.proximaAtividadeEm.slice(0,10)):'sem data'}`:SEM_PROXIMA_ACAO}</p>
  <TaskDisclosure enabled={isMobile} summary="Mover etapa">
   <Select label={`Mover etapa de ${lead.nome}`} value={target} disabled={busy||moving} onChange={e=>setTarget(e.target.value)} options={[...(target?[]:[{value:'',label:'Escolha uma etapa'}]),...COM_ETAPAS.map(([value,label])=>({value,label}))]}/>
   {error&&<p role="alert">{error}</p>}
   <Button variant="secondary" disabled={busy||moving||!target||target===lead.etapa} onClick={move}>{moving?'Confirmando mudança…':'Mover'}</Button>
  </TaskDisclosure>
 </FormSection>;
}
/** Lista do Pipeline. Com `Board`, a mesma busca e a mesma prioridade alimentam o quadro. */
export function PipelineList({leads,users,onOpen,onMove,busy=false,viewControl,Board,onStageSummary,now}){
 const {isMobile}=useBreakpoint();
 const [movido,setMovido]=useState(null);
 const mover=async(lead,etapa)=>{const ok=await onMove(lead,etapa);if(ok)setMovido({id:lead.id,etapa,texto:`${lead.nome} movido para ${comEtapaLabel(etapa)}.`});return ok;};
 const [query,setQuery]=useWorkspaceState('com_funil','mobileQuery','');
 const [priority,setPriority]=useWorkspaceState('com_funil','mobilePriority','all');
 const rows=pipelineRows(leads,query,priority),pagination=useRecordPage('com_funil',rows,JSON.stringify([query,priority]));
 const priorityControl=<Select label="Prioridade no Pipeline" value={priority} onChange={e=>setPriority(e.target.value)} options={priorities}/>;
 const activePriority=priorities.find(option=>option.value===priority&&option.value!=='all');
 return <>
  <FilterBar label="Busca e prioridades do Pipeline" layout="grid">
   <Input label="Pesquisar no Pipeline" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome, serviço, telefone ou e-mail"/>
   {!isMobile&&<>{priorityControl}{viewControl}</>}
  </FilterBar>
  {isMobile&&<TaskDisclosure summary={activePriority?`Visualização e prioridade · ${activePriority.label}`:'Visualização e prioridade'}>
   {viewControl}
   {priorityControl}
  </TaskDisclosure>}
  {!Board&&<div role="status" className={movido?undefined:'sr-only'}>{movido&&<Alert role="none">{movido.texto}</Alert>}</div>}
  {!Board&&<RecordListPagination pagination={pagination} label="oportunidades" singular="oportunidade"/>}
  {!rows.length&&(!leads.length?<EmptyState title="Nenhum lead no Pipeline" description="Use Novo lead para cadastrar o primeiro contato. Ele entra na etapa Novo lead."/>:<EmptyState title="Nenhuma oportunidade com estes filtros" description="Ajuste a prioridade ou limpe a busca para consultar as demais oportunidades." action={<Button variant="secondary" onClick={()=>{setQuery('');setPriority('all');}}>Limpar filtros do Pipeline</Button>}/>)}
  {Board?rows.length>0&&<Board leads={rows} users={users} onOpen={onOpen} onMove={onMove} busy={busy} onStageSummary={onStageSummary} now={now}/>:pagination.rows.map(lead=><LeadRow key={`${lead.id}:${lead.etapa}`} lead={lead} owner={users.find(u=>u.id===lead.responsavelId)?.nome} onOpen={onOpen} onMove={mover} busy={busy} isMobile={isMobile} focusOnMount={movido?.id===lead.id&&movido?.etapa===lead.etapa}/>)}
 </>;
}
