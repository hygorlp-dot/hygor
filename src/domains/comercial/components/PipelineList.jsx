import {useEffect,useState,useRef} from 'react';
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
import {COM_ETAPAS} from '../legacy-model.js';
import {fmt,fmtDateFull} from '../../../legacy/format.js';
import {SEM_PROXIMA_ACAO,gruposDoPipeline,nomeDaEtapa} from '../commercial-overview.js';
import {useMoverLead} from './PipelineBoard.jsx';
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
 const move=async()=>{if(inFlight.current)return;inFlight.current=true;setMoving(true);setError('');try{await onMove(lead,target);}catch{setError('Não foi possível confirmar a mudança. Confira a conexão e tente de novo.');}finally{inFlight.current=false;setMoving(false);}};
 return <FormSection title={<RecordAction ref={nameRef} onClick={()=>onOpen(lead)}>{lead.nome}</RecordAction>} description={`${nomeDaEtapa(lead.etapa)} · ${fmt(lead.orcamentoEstimado)}`}>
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
export function PipelineList({leads,users,onOpen,onMove,busy=false,viewControl,Board,onStageSummary,now,newLead}){
 const {isMobile}=useBreakpoint();
 const {mover,moved:movido,aviso}=useMoverLead(leads,onMove,busy);
 const [query,setQuery]=useWorkspaceState('com_funil','mobileQuery','');
 const [priority,setPriority]=useWorkspaceState('com_funil','mobilePriority','all');
 const [owner,setOwner]=useWorkspaceState('com_funil','responsavel','');
 const [faseEscolhida,setFase]=useWorkspaceState('com_funil','fase','');
 const fases=gruposDoPipeline(leads,{incluirEncerradas:true}),fase=fases.some(f=>f.id===faseEscolhida)?faseEscolhida:'';
 const doQuadro=pipelineRows(owner?leads.filter(l=>owner==='sem'?!l.responsavelId:l.responsavelId===owner):leads,query,priority),daFase=new Set(fases.find(f=>f.id===fase)?.etapas.flatMap(e=>e.leads)),rows=fase?doQuadro.filter(l=>daFase.has(l)):doQuadro,pagination=useRecordPage('com_funil',rows,JSON.stringify([query,priority,owner,fase]));
 const priorityControl=<><Select label="Fase" value={fase} onChange={e=>setFase(e.target.value)} options={[{value:'',label:'Todas as fases'},...fases.map(f=>({value:f.id,label:f.label}))]}/>
  <Select label="Prioridade" value={priority} onChange={e=>setPriority(e.target.value)} options={priorities}/>
  <Select label="Responsável" value={owner} onChange={e=>setOwner(e.target.value)} options={[{value:'',label:'Todos os responsáveis'},{value:'sem',label:'Sem responsável'},...users.map(u=>({value:u.id,label:u.nome}))]}/></>;
 const active=[fases.find(f=>f.id===fase)?.label,priorities.find(option=>option.value===priority&&option.value!=='all')?.label,owner&&(users.find(u=>u.id===owner)?.nome||'Sem responsável')].filter(Boolean);
 const limpar=<Button variant="secondary" onClick={()=>{setQuery('');setPriority('all');setOwner('');setFase('');}}>Limpar filtros</Button>;
 return <>
  <FilterBar label="Busca e prioridades do Pipeline" layout="grid">
   <Input label="Pesquisar no Pipeline" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome, serviço ou contato"/>
   {!isMobile&&<>{priorityControl}{viewControl}</>}
  </FilterBar>
  {rows.length>0&&(query||active.length>0)&&<div>{limpar}</div>}
  {isMobile&&<TaskDisclosure summary={['Visualização e prioridade',...active].join(' · ')}>
   {viewControl}
   {priorityControl}
  </TaskDisclosure>}
  {!Board&&aviso}
  {!Board&&<RecordListPagination pagination={pagination} label="oportunidades" singular="oportunidade"/>}
  {!rows.length&&(!leads.length?<EmptyState title="Nenhum lead no Pipeline" description="Cadastre o primeiro contato. Ele entra na etapa Novo lead." action={newLead}/>:<EmptyState title="Nenhuma oportunidade com estes filtros" description="Ajuste a prioridade ou limpe a busca para consultar as demais oportunidades." action={limpar}/>)}
  {Board?doQuadro.length>0&&<Board fase={fase} leads={doQuadro} users={users} onOpen={onOpen} onMove={onMove} busy={busy} onStageSummary={onStageSummary} now={now}/>:pagination.rows.map(lead=><LeadRow key={`${lead.id}:${lead.etapa}`} lead={lead} owner={users.find(u=>u.id===lead.responsavelId)?.nome} onOpen={onOpen} onMove={mover} busy={busy} isMobile={isMobile} focusOnMount={movido?.id===lead.id&&movido?.etapa===lead.etapa}/>)}
 </>;
}
