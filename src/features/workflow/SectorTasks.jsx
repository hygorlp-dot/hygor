import {useEffect,useRef} from 'react';
import {Input} from '../../design-system/primitives/Input.jsx';
import {RecordListPagination} from '../../design-system/data/RecordListPagination.jsx';
import {useRecordPage} from '../../design-system/data/useRecordPage.js';
import {conferenceTasks} from './sector-tasks.js';
import {useWorkspaceState} from '../../navigation/workspace-session.jsx';
import {useWorkflow} from './WorkflowNavigation.jsx';
import {Select} from '../../design-system/primitives/Select.jsx';
import {Button} from '../../design-system/primitives/Button.jsx';
import {FilterBar} from '../../design-system/patterns/FilterBar.jsx';
import {FormSection} from '../../design-system/patterns/FormSection.jsx';
import {EmptyState} from '../../design-system/patterns/FeedbackState.jsx';
import {TaskDisclosure} from '../../design-system/patterns/TaskDisclosure.jsx';
import {useBreakpoint} from '../../hooks/useBreakpoint.js';
import {fmtDateFull} from '../../legacy/format.js';

export function SectorTasks({data,user}){
 const {isMobile}=useBreakpoint();
 const {navigate}=useWorkflow(),[status,setStatus]=useWorkspaceState('chat','taskStatus','open');
 const [search,setSearch]=useWorkspaceState('chat','taskSearch','');
 const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const query=fold(search.trim());
 const tasks=conferenceTasks(data,user).filter(task=>
  (status==='all'||(status==='closed'?task.terminal:!task.terminal))&&
  fold([task.code,task.work,task.owner,task.reviewer,task.title].join(' ')).includes(query));
 const pageSize=isMobile?6:12;
 // "Mostrar tarefas em aberto" some junto com o vazio: o foco vai para a lista, não para o body.
 const listaRef=useRef(null),focarLista=useRef(false);
 useEffect(()=>{if(focarLista.current){focarLista.current=false;listaRef.current?.focus();}},[status,search]);
 const page=useRecordPage('chat',tasks,JSON.stringify([status,query,pageSize]),'conferenceTasks',pageSize);
 return <FormSection title="Tarefas de conferência" description="Pendências das vistorias de todas as obras do seu acesso. Obra em foco não filtra este quadro.">
  <FilterBar label="Filtros das tarefas">
  <Select label="Situação das tarefas" value={status} onChange={e=>setStatus(e.target.value)} options={[{value:'open',label:'Em aberto'},{value:'closed',label:'Resolvidas ou canceladas'},{value:'all',label:'Todas'}]}/>
  <Input label="Buscar tarefas" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Obra ou responsável"/>
  </FilterBar>
  <div ref={listaRef} tabIndex={-1} role="region" aria-label="Lista de tarefas de conferência" className="sector-tasks__lista">
  {tasks.length>0&&<RecordListPagination pagination={page} label="tarefas de conferência"/>}
  {/* Um vazio só (VG-6). Com os filtros no padrão, não manda ajustar filtro. */}
  {!tasks.length&&(status==='open'&&!query
   ?<EmptyState inset headingLevel={3} title="Nenhuma tarefa de conferência em aberto" description="Quando uma vistoria registrar uma pendência, ela aparece aqui com o responsável e o prazo."/>
   :<EmptyState inset headingLevel={3} title="Nenhuma tarefa com esta situação ou busca" description="Volte a situação para Em aberto ou apague a busca para ver as tarefas pendentes."
     action={<Button variant="secondary" onClick={()=>{focarLista.current=true;setStatus('open');setSearch('');}}>Mostrar tarefas em aberto</Button>}/>)}
  {page.rows.map(t=><div key={`${t.conferenceId}:${t.findingId}`} className="mrc-box mrc-box--padded">
   <h3>{t.title}</h3>
   <p>{t.code} · {t.work} · <strong>{({aberta:'Aberta',em_ajuste:'Correção solicitada',aguardando_validacao:'Aguardando validação',resolvida:'Conforme',cancelada:'Cancelada'})[t.status]||t.status}</strong></p>
   <p>Responsável pelo ajuste: <strong>{t.owner}</strong> · Prazo: {t.deadline?fmtDateFull(t.deadline.slice(0,10)):'Não definido'}</p>
   <TaskDisclosure summary="Próxima ação e validação">
   <p>Validação: {t.reviewer}</p>
   <p>Próxima ação: {t.terminal?'Consultar o encerramento e o histórico na vistoria.':t.status==='aguardando_validacao'?'O vistoriador confere a evidência e registra Conforme ou Não conforme.':'O responsável envia a evidência da correção na pendência.'}</p>
   {t.status==='resolvida'&&<p>Conclusão: {t.resolvedAt?fmtDateFull(t.resolvedAt.slice(0,10)):'Data não informada'}{t.resolvedBy?` · ${t.resolvedBy}`:''}</p>}
   </TaskDisclosure>
   {navigate&&<Button variant="secondary" onClick={()=>navigate('conferencia',{obraId:t.workId},{record:{type:'conferenceFinding',id:t.findingId,conferenceId:t.conferenceId}})}>Abrir pendência · {t.code}</Button>}
  </div>)}
  </div>
 </FormSection>;
}
