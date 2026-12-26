import {WorkspaceFilters} from '../../design-system/patterns/WorkspaceNavigation.jsx';
import {Input} from '../../design-system/primitives/Input.jsx';
import {financialSearchText} from '../../domains/financeiro/search.js';
import {financialDateLabel} from '../../domains/financeiro/dates.js';
import {FinanceRecordTools,useFinanceReminders} from './FinanceRecordTools.jsx';
import FinancialColumnsHelp from './FinancialColumnsHelp.jsx';
import {useTableColumns,tableColumnsKey} from '../../design-system/data/useTableColumns.js';
import {DataTableColumnMenu} from '../../design-system/data/DataTableColumnMenu.jsx';
import {contar} from '../../design-system/copy.js';
import {EmptyState} from '../../design-system/patterns/FeedbackState.jsx';
import {RecordListPagination} from '../../design-system/data/RecordListPagination.jsx';
import {useRecordPage} from '../../design-system/data/useRecordPage.js';
import {WorkspaceCommandBar} from '../../design-system/patterns/WorkspaceCommandBar.jsx';
import {Alert,AlertDescription} from '../../components/ui/alert.jsx';
import {UNALLOCATED_ORDER_PAYMENT} from '../../domains/financeiro/workspace.js';
import {RecordPanel} from '../workflow/RecordPanel.jsx';
import {useWorkspaceState,useQueuePosition} from '../../navigation/workspace-session.jsx';
import {RecordAction} from '../../design-system/primitives/RecordAction.jsx';
import {WorkQueueBoard} from '../../design-system/patterns/WorkQueueBoard.jsx';
import {Suspense,useState} from 'react';
import {lazyWithCssRetry} from '../../lib/lazy-with-css-retry.js';
import {isUnpaidExpense} from '../../domains/financeiro/operating-positions.js';
import {canUseCompanyReceivables} from '../../domains/financeiro/company-receivables.js';
import {Button} from '../../components/ui/button.jsx';
import {Select} from '../../design-system/primitives/Select.jsx';
import './financial-overview.css';
const tableFields=[{key:'record',header:'Registro / obra',hideable:false},{key:'date',header:'Vencimento'},{key:'amount',header:'Saldo em aberto'},{key:'actions',header:'Próxima ação',hideable:false}];
const money=v=>(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
/** "2026-10-Q2" (chave da quinzena) vira texto só na tela. */
const titulo=item=>String(item.description||'').replace(/(\d{4})-(\d\d)-Q([12])/,'$3ª quinzena de $2/$1');
const CompanyReceivableDialog=lazyWithCssRetry(()=>import('./CompanyReceivableDialog.jsx'));
const duePeriods=[
  {value:'all',label:'Todos os períodos'}, {value:'day',label:'Hoje'},
  {value:'week',label:'Esta semana'}, {value:'month',label:'Este mês'},
  {value:'quarter',label:'Este trimestre'}, {value:'semester',label:'Este semestre'},
  {value:'year',label:'Este ano'},
];
const ALL_WORKS='Todas as obras';
/** Título do vazio com o recorte real da tela (uma obra ou todas): não diz "esta obra" quando o filtro é Todas as obras. */
const EMPTY_BY_QUEUE={all:'Nenhum título em aberto',overdue:'Nenhum título vencido',payToday:'Nenhum título para hoje',receiveToday:'Nenhum título para hoje',nextWeek:'Nenhum título para os próximos 7 dias',later:'Nenhum título com vencimento depois dos próximos 7 dias',undated:'Nenhum título sem vencimento'};
export const todayEmptyTitle=({id,label,work,filtered})=>filtered?'Nenhum título para os filtros selecionados.':`${EMPTY_BY_QUEUE[id]||`Nenhum título em ${String(label).toLocaleLowerCase('pt-BR')}`} · ${work}.`;
/** O que fazer a seguir, conforme o motivo do vazio. */
export const todayEmptyHint=({needle,dueRange,work,allWorks=work===ALL_WORKS,direction})=>needle?'Revise a busca ou limpe o campo para ver todos os registros.'
  :dueRange?'Escolha outro período de vencimento ou consulte todos os períodos.'
  :allWorks?(direction==='A receber'?'Nenhuma obra tem valor a receber em aberto. Medições faturadas e valores a receber cadastrados aparecem aqui.':'Nenhuma obra tem conta a pagar em aberto. Notas fiscais, pedidos e folha lançados aparecem aqui.')
  :`Consulte outra fila ou escolha ${ALL_WORKS} em Obra em foco, no topo da tela.`;
export default function FinanceToday({queues,today,work,allWorks,scope=work,scopeId,scopeControl,onOpen,onAllocate,resolveAction,onAction,active:controlledActive,onActiveChange,preferences={},onPreferencesChange,user,config,unified=false,onSaveDue,onReconcile,update,onReceivableSaved,duePeriod='all',dueRange,onDuePeriodChange,emptyAction}){
  const [creating,setCreating]=useState(false);
  const columns=useTableColumns(tableFields,tableColumnsKey(user,config,'fin-today'));
  const [localActive,setLocalActive]=useState('all');
  const active=controlledActive??localActive;
  const setActive=onActiveChange??setLocalActive;
  const [localPreferences,setLocalPreferences]=useState({direction:'A pagar',layout:'table'});
  const prefs={...localPreferences,...preferences};
  const change=patch=>{if(patch.direction&&['payToday','receiveToday'].includes(active))setActive(patch.direction==='A pagar'?'payToday':'receiveToday');const next={...prefs,...patch};setLocalPreferences(next);onPreferencesChange?.(next);};
  const [queries,setQueries]=useWorkspaceState('fin','todayQueries',{});
  const [ordem,setOrdem]=useState({key:'date',dir:1});
  const query=queries[prefs.direction]||'';
  const needle=financialSearchText(query).trim();
  const matches=item=>!needle||financialSearchText([titulo(item),item.obra,item.counterparty,item.documentNumber,...(item.rentalInvoices||[]).map(invoice=>invoice.documentNumber)].join(' ')).includes(needle);
  const opposite=prefs.direction==='A pagar'?'receiveToday':'payToday';
  const scoped=queues.filter(q=>q.id!==opposite).map(q=>{const items=q.items.filter(item=>!item.direction||item.direction===prefs.direction);return {...q,label:['payToday','receiveToday'].includes(q.id)?'Hoje':q.label,items,amountCents:items.reduce((sum,item)=>sum+item.amountCents,0)};});
  const ordered=['overdue',prefs.direction==='A pagar'?'payToday':'receiveToday','nextWeek','later','undated'].map(id=>scoped.find(q=>q.id===id)).filter(Boolean);
  const allItems=ordered.flatMap(q=>q.items).sort((a,b)=>String(a.dueDate||'9999').localeCompare(String(b.dueDate||'9999')));
  const visible=[{id:'all',label:dueRange?'Todos no período':'Todos os prazos',items:allItems,amountCents:allItems.reduce((sum,item)=>sum+item.amountCents,0)},...ordered.filter(q=>!dueRange||q.id!=='undated')].map(group=>{
    if(!needle)return group;
    const items=group.items.filter(matches);
    return {...group,items,amountCents:items.reduce((sum,item)=>sum+item.amountCents,0)};
  });
  const queue=visible.find(q=>q.id===active)||visible[0];
  const linhas=[...queue.items].sort((a,b)=>ordem.dir*(ordem.key==='amount'?a.amountCents-b.amountCents:String(a.dueDate||'9999').localeCompare(String(b.dueDate||'9999'))));
  const pagina=useRecordPage('fin',linhas,JSON.stringify([prefs.direction,queue.id,needle,dueRange,ordem]),`hoje:${scope}`);
  const overdue=visible.find(q=>q.id==='overdue');
  const provisional=queue.items.filter(item=>item.metadata?.provisional).reduce((sum,item)=>sum+item.amountCents,0);
  const reminders=useFinanceReminders(user?.id);
  const remindersDue=allItems.filter(item=>reminders.reminders[item.id]&&reminders.reminders[item.id]<=today);
  const queueRef=useQueuePosition("fin",scope);
  const [selection,setSelection]=useWorkspaceState('fin','quickRecord',null,scope);
  const selected=allItems.find(item=>String(item.id)===selection);
  const identity=item=><div><RecordAction aria-label={`Consultar ${titulo(item)}${item.rentalInvoices?' · '+item.obra:''}`} onClick={()=>setSelection(String(item.id))}>{titulo(item)}</RecordAction><p>{item.obra}{item.rentalInvoices?` · ${contar(item.rentalInvoices.length,'fatura','faturas')}`:item.counterparty?` · ${item.counterparty}`:''}</p></div>;
  const late=item=>Boolean(item.dueDate&&item.dueDate<today);
  const date=item=><time dateTime={item.dueDate||undefined} data-late={late(item)||undefined}>{item.dueDate?item.dueDate.split('-').reverse().join('/'):'Sem vencimento'}{item.differentDueDates&&<span> · primeiro vencimento</span>}{late(item)&&<span className="finance-today__late"> · vencido</span>}</time>;
  const actions=item=>{
    if(item.sourceType==='company_receivable')return onReconcile?<Button variant="secondary" onClick={()=>onReconcile(item)}>Conferir na Conciliação</Button>:<p>Aguardar recebimento.</p>;
    if(item.rentalInvoices)return <Button variant="secondary" onClick={()=>setSelection(String(item.id))}>Ver cobrança</Button>;
    const action=onAction&&resolveAction?.(item);return <div className="finance-today__actions">{action?<><Button variant="secondary" onClick={()=>onAction(item)}>{action.label}</Button><p>{action.reason}</p></>:<Button variant="secondary" onClick={()=>setSelection(String(item.id))}>{!item.dueDate&&onSaveDue&&item.sourceType==='outra_despesa'&&item.record&&isUnpaidExpense(item.record)?'Informar vencimento':'Ver ficha'}</Button>}</div>;};
  const renderItem=item=><div className="finance-today__row">{identity(item)}{date(item)}<strong>{money(item.amountCents)}</strong>{actions(item)}</div>;
  const period=onDuePeriodChange&&<Select label="Período de vencimento" value={duePeriod} onChange={event=>onDuePeriodChange(event.target.value)} options={duePeriods}/>;
  const presentation=<>
    <Select label="Visualização" value={prefs.layout} onChange={event=>change({layout:event.target.value})} options={[{value:'table',label:'Tabela'},{value:'kanban',label:'Kanban'}]}/>
    {prefs.layout==='table'&&<DataTableColumnMenu help={<FinancialColumnsHelp/>} columns={tableFields} visible={columns.visible} onChange={columns.toggle} onReset={columns.reset} sessionOnly={columns.sessionOnly}/>}
  </>;
  return <section ref={queueRef} data-unified={unified||undefined} className="finance-today mrc-command-workspace" aria-labelledby="finance-today-title">
    <WorkspaceCommandBar label="Comandos do Financeiro" scope={scopeControl} actions={update&&prefs.direction==='A receber'&&canUseCompanyReceivables(user,'fin')&&<Button onClick={()=>setCreating(true)}>Novo valor a receber</Button>}>
      {!unified&&<Select label="Movimentação" value={prefs.direction} onChange={event=>change({direction:event.target.value})} options={['A pagar','A receber'].map(value=>({value,label:value}))}/>}
      {!unified&&period}
      {unified&&<Input type="search" label="Buscar compromisso" value={query} onChange={event=>setQueries({...queries,[prefs.direction]:event.target.value})} placeholder="Obra, fornecedor ou documento" />}
      {unified?<WorkspaceFilters activeCount={Number(duePeriod!=='all')}>{period}{presentation}</WorkspaceFilters>:presentation}
    <div className="finance-today__mobile"><Select label="Fila de vencimentos" value={queue.id} onChange={event=>setActive(event.target.value)}
      options={visible.map(q=>({value:q.id,label:`${q.label} (${q.items.length}) · ${money(q.amountCents)}`}))}/></div>
    </WorkspaceCommandBar>
    {creating&&<Suspense fallback={<p role="status">Abrindo cadastro…</p>}><CompanyReceivableDialog user={user} today={today} update={update} onClose={()=>setCreating(false)} onSaved={()=>{setCreating(false);setActive('all');setQueries({...queries,'A receber':''});onReceivableSaved?.();}}/></Suspense>}
    {remindersDue.length>0&&<details className="workspace-disclosure"><summary>Lembretes para conferir</summary><ul>{remindersDue.map(item=><li key={item.id}><RecordAction onClick={()=>setSelection(String(item.id))}>{titulo(item)} · {item.obra}</RecordAction></li>)}</ul></details>}
    {overdue?.items.length>0&&!['all','overdue'].includes(queue.id)&&<div className="finance-today__attention" role="status"><p><strong>{contar(overdue.items.length,"título vencido","títulos vencidos")} · {money(overdue.amountCents)}</strong> para conferir neste recorte.</p><Button variant="secondary" onClick={()=>setActive('overdue')}>Conferir vencidos</Button></div>}
    <div className="finance-today__filters" role="group" aria-label="Filtrar fila de hoje" aria-describedby={scopeId}>{visible.filter(q=>q.items.length||q.id===active||!['nextWeek','later','undated'].includes(q.id)).map(q=><Button key={q.id} variant={active===q.id?'default':'outline'} aria-pressed={active===q.id} data-tone={q.id==='overdue'&&q.items.length?'danger':undefined} data-empty={q.items.length?undefined:true} onClick={()=>setActive(q.id)}>
      <span>{q.label} · {q.items.length}</span><strong>{money(q.amountCents)}</strong>
    </Button>)}</div>
    <div className="finance-today__results"><h2 id="finance-today-title">{queue.label}</h2><strong className="finance-today__total">{money(queue.amountCents)}</strong><p>{dueRange&&<>Vencimento{dueRange.start===dueRange.end?' em ':' de '}{financialDateLabel(dueRange.start)}{dueRange.start!==dueRange.end&&` a ${financialDateLabel(dueRange.end)}`}. </>}{contar(queue.items.length,"título","títulos")} · saldo em aberto em {financialDateLabel(today).slice(0,5)} · {work}.{provisional>0&&` Inclui ${money(provisional)} de folha provisória.`}</p></div>
    {prefs.layout==='kanban'?<>
      <p className="mrc-queue-note">Quadro por vencimento. Use a ação do registro para continuar.</p>
      <WorkQueueBoard label="Compromissos por vencimento" groups={visible.filter(q=>q.id!=='all').filter(q=>queue.id==='all'||q.id===queue.id).map(q=>({...q,summary:money(q.amountCents)}))} itemKey={item=>String(item.id)} renderItem={renderItem}/>
    </>:queue.items.length>0&&<div className="finance-today__table-scroll" role="region" aria-label="Compromissos da tabela" tabIndex={0}><table className="arcd-data-table__table finance-today__table" data-column-layout="queue"><caption className="sr-only">{prefs.direction} · {queue.label} · {work}</caption><colgroup>{tableFields.filter(c=>columns.visible.includes(c.key)).map(c=><col key={c.key} data-column={c.key}/>)}</colgroup><thead><tr>{tableFields.filter(c=>columns.visible.includes(c.key)).map(c=><th key={c.key} scope="col" data-align={c.key==='amount'?'end':undefined} aria-sort={ordem.key===c.key?ordem.dir>0?'ascending':'descending':undefined}>{['date','amount'].includes(c.key)?<Button type="button" variant="quiet" size="sm" className="arcd-data-table__sort" onClick={()=>setOrdem({key:c.key,dir:ordem.key===c.key?-ordem.dir:c.key==='amount'?-1:1})}>{c.header}{ordem.key===c.key&&<span aria-hidden="true">{ordem.dir>0?'↑':'↓'}</span>}</Button>:c.header}</th>)}</tr></thead><tbody>{pagina.rows.map(item=><tr key={item.id} data-record={String(item.id)}>{columns.visible.includes('record')&&<td data-label="Registro / obra">{identity(item)}</td>}{columns.visible.includes('date')&&<td data-label="Vencimento">{date(item)}</td>}{columns.visible.includes('amount')&&<td data-label="Saldo em aberto" data-align="end"><strong>{money(item.amountCents)}</strong></td>}{columns.visible.includes('actions')&&<td data-label="Próxima ação">{actions(item)}</td>}</tr>)}</tbody></table></div>}
    {prefs.layout!=='kanban'&&pagina.pageCount>1&&<RecordListPagination pagination={pagina} label="títulos"/>}
    {selection&&<RecordPanel key={`${scope}:${selection}`} recordKey={selection} title={selected?'Ficha financeira':'Título indisponível'} pageId="fin" onClose={()=>setSelection(null)}>
      {selected?<>
        <h4>{titulo(selected)}</h4>
        <dl className="mrc-record-panel__facts">{[['Obra',selected.obra],['Cliente / fornecedor',selected.counterparty||'Não informado'],['Movimentação',selected.direction],['Vencimento',date(selected)],...(selected.metadata?.valorOriginal!=null?[['Valor original',money(Math.round(selected.metadata.valorOriginal*100))],['Liquidado',money(Math.round(selected.metadata.liquidado*100))]]:[]),['Saldo em aberto',money(selected.amountCents)],['Documento',selected.documentNumber||'Não informado']].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {selected.metadata?.pagamentoPedidoNaoAlocado&&<Alert variant="warning" role="status"><AlertDescription>{UNALLOCATED_ORDER_PAYMENT}</AlertDescription></Alert>}
        {selected.metadata?.vencimentoInvalido&&<p role="status">O vencimento de origem é inválido. Confira a data no registro; este título está em Sem vencimento.</p>}
        {selected.metadata?.pagamentoPedidoNaoAlocado&&resolveAction?.(selected)?.kind==='invoice'&&onAllocate&&<Button onClick={()=>onAllocate(selected)}>Alocar adiantamento</Button>}
        <FinanceRecordTools key={selected.id} item={selected} today={today} reminders={reminders} onSaveDue={onSaveDue} onReconcile={onReconcile} companyName={config?.companyName}/>
        {selected.rentalInvoices?<section>
          <h4>Faturas da cobrança</h4>
          <ul>{selected.rentalInvoices.map(invoice=><li key={invoice.id}>
            <strong>{invoice.documentNumber||invoice.description}</strong> · {money(invoice.amountCents)} · {date(invoice)}
            {resolveAction?.(invoice)&&<Button variant="quiet" onClick={()=>onAction?.(invoice)}>Conferir fatura na Conciliação</Button>}
          </li>)}</ul>
        </section>:<section><h4>Próxima ação</h4>{selected.sourceType==='company_receivable'||(onAction&&resolveAction?.(selected))?actions(selected):<p>{['admin','financeiro'].includes(user?.role)?'Este título é tratado no registro de origem. Use Consultar detalhamento para localizá-lo.':'Só a administração e o financeiro tratam este título. Peça a uma dessas pessoas ou consulte o detalhamento.'}</p>}</section>}
        <div className="mrc-record-panel__actions"><Button variant="secondary" onClick={()=>onOpen({title:selected.description,items:selected.rentalInvoices||[selected],context:`Posição em ${financialDateLabel(today)} · ${selected.direction}`})}>Consultar detalhamento</Button><Button variant="secondary" onClick={()=>setSelection(null)}>Voltar à fila</Button></div>
      </>:<p role="status">O título saiu deste recorte ou não está mais disponível. Volte à fila para conferir os saldos atuais.</p>}
    </RecordPanel>}
    {prefs.layout!=='kanban'&&!queue.items.length&&<div role="status"><EmptyState title={todayEmptyTitle({id:queue.id,label:queue.label,work,filtered:Boolean(needle||dueRange)})} description={todayEmptyHint({needle,dueRange,work,allWorks,direction:prefs.direction})}
      action={needle?<Button variant="secondary" onClick={()=>setQueries({...queries,[prefs.direction]:''})}>Limpar busca</Button>:!dueRange&&emptyAction}/></div>}
  </section>;
}
