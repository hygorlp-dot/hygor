import {RecordMore} from '../../../design-system/primitives/RecordMore.jsx';
import {Button} from '../../../components/ui/button.jsx';
import {Input} from '../../../design-system/primitives/Input.jsx';
import {Select} from '../../../design-system/primitives/Select.jsx';
import {Badge} from '../../../design-system/primitives/Badge.jsx';
import {EmptyState} from '../../../design-system/patterns/FeedbackState.jsx';
import {WorkspaceCommandBar} from '../../../design-system/patterns/WorkspaceCommandBar.jsx';
import {WorkspaceFilters} from '../../../design-system/patterns/WorkspaceNavigation.jsx';
import {useWorkspaceState} from '../../../navigation/workspace-session.jsx';
import {RecordAction} from '../../../design-system/primitives/RecordAction.jsx';
import {RecordListPagination} from '../../../design-system/data/RecordListPagination.jsx';
import {RecordPanel} from '../../../features/workflow/RecordPanel.jsx';
import {useHelpTopic} from '../../../features/help/HelpContext.jsx';
import {contar} from '../../../design-system/copy.js';
import {fmt,fmtDateFull} from '../../../legacy/format.js';
import {WORKER_TRAINING_TYPES} from '../../seguranca/constants.js';
import {isAdvanceActive} from '../advance-commands.js';
import {EMPLOYEE_STATUS_LABELS} from '../employee-directory.js';
import {needsInitialEmployeeLink} from '../employee-commands.js';
import {employeeBankReceipts} from '../employee-bank-receipts.js';
import './employee-directory.css';
import '../../../design-system/data/styles.css';

const money=row=>row.amount===null?'Não informada':`${fmt(row.amount)} / ${row.unit}`;
const options=(values)=>values.map(([value,label])=>({value,label}));
const date=value=>value?fmtDateFull(value):'Não informada';
const PENDENCIAS={attention:'A conferir',documents:'Validade vencida',expiring:'Validade a vencer em 30 dias',no_dates:'Sem validade cadastrada',unassigned:'Sem lotação',advances:'Com adiantamento em aberto',no_pix:'Sem chave PIX'};
// Dependem de dados que só RH e administrador recebem.
const PENDENCIAS_RH=['advances','no_pix'];
const statusTone=status=>status==='desligamento_agendado'?'warning':'neutral';
const privateDocument=value=>String(value||'').replace(/\D/g,'').length===11?`***.***.***-${String(value).replace(/\D/g,'').slice(-2)}`:'Não informado';

function Documentation({row}){
  const {documentation}=row;
  return documentation.expired.length?<Badge tone="warning">{contar(documentation.expired.length,'validade vencida','validades vencidas')}</Badge>
    :documentation.expiring?.length?<Badge tone="warning">{contar(documentation.expiring.length,'validade a vencer','validades a vencer')}</Badge>
    :<span className="employee-directory__secondary">{documentation.recorded?'ASO e NR: nada vencido':'ASO e NR sem validade informada'}</span>;
}

export function EmployeeDirectory({directory,pagination,works,filters,onFilter,onClear,canManage,workLocked,pendingAction,onOpen,onDismiss,onDetails,onCreate=undefined,selectedId,headingLevel=2,sort=['name',1],onSort=undefined,scope=undefined}){
  const [filtersExpanded,setFiltersExpanded]=useWorkspaceState('equipe','filtersExpanded',false,workLocked);
  const activeFilters=Number(filters.status!=='ativo')+Number(filters.work!==(workLocked||'all'))+Number(filters.mode!=='all')+Number(filters.pending!=='all');
  const filterSummary=[filters.status==='todos'?'Todas as situações':EMPLOYEE_STATUS_LABELS[filters.status],
    filters.work!==(workLocked||'all')&&(works.find(work=>work.id===filters.work)?.name||({'__administrativo__':'Administrativo','__sem_obra__':'Sem lotação'}[filters.work])),
    filters.mode!=='all'&&({daily:'Diária',clt:'CLT mensal',mei:'Contrato MEI'}[filters.mode]),
    filters.pending!=='all'&&PENDENCIAS[filters.pending],
  ].filter(Boolean).join(' · ');
  const Heading=`h${headingLevel}`;
  const ordenavel=(key,label)=><th aria-sort={sort[0]!==key?undefined:sort[1]>0?'ascending':'descending'}><Button variant="quiet" className="arcd-data-table__sort" onClick={()=>onSort?.([key,sort[0]===key?-sort[1]:1])}>{label}{sort[0]===key&&<span aria-hidden="true">{sort[1]>0?'↑':'↓'}</span>}</Button></th>;
  // Sem nada a conferir, o indicador leva a quem está sem validade, que é o que o detalhe conta.
  const soSemValidade=!directory.attention&&directory.undated>0;
  const stats=[
    {label:'Todas as situações',value:directory.total,detail:'Com a busca, a lotação e o regime',selected:filters.status==='todos'&&filters.pending==='all',action:()=>{onFilter('status','todos');onFilter('pending','all');}},
    {label:'Ativos',value:directory.counts.ativo,detail:'Sem saída agendada',selected:filters.status==='ativo'&&filters.pending==='all',action:()=>{onFilter('status','ativo');onFilter('pending','all');}},
    {label:'A conferir',value:directory.attention,detail:directory.undated?`${contar(directory.undated,'ativo','ativos')} sem validade cadastrada`:'Cadastro, lotação ou validade',tone:directory.attention?'warning':'neutral',selected:filters.pending===(soSemValidade?'no_dates':'attention'),action:()=>{onFilter('status',soSemValidade?'ativo':'todos');onFilter('pending',soSemValidade?'no_dates':'attention');}},
    workLocked?{label:'Saídas agendadas',value:directory.counts.desligamento_agendado,detail:'Último dia informado',action:()=>onFilter('status','desligamento_agendado')}
      :{label:'Sem lotação',value:directory.unassigned,detail:'Pessoal de obra ativo',selected:filters.work==='__sem_obra__',tone:directory.unassigned?'warning':'neutral',action:()=>{onFilter('work','__sem_obra__');onFilter('status','ativo');onFilter('pending','all');}},
  ];
  return <>
    {scope}
    <div className="mrc-kpi-strip mrc-kpi-strip--summary" role="group" aria-label="Visão geral da equipe" aria-describedby={scope?.props.id}>
      {stats.map(item=><Button key={item.label} variant="quiet" className="mrc-kpi__action" data-tone={item.tone} onClick={item.action} aria-pressed={Boolean(item.selected)}><span className="mrc-kpi__label">{item.label}</span><strong className="mrc-kpi__value">{item.value}</strong><span className="mrc-kpi__detail">{item.detail}</span></Button>)}
    </div>
    <WorkspaceCommandBar label="Pesquisar e filtrar equipe">
      <Input type="search" label="Pesquisar na equipe" value={filters.search} onChange={event=>onFilter('search',event.target.value)} placeholder="Nome, função ou CPF"/>
      <WorkspaceFilters mobileOnly activeCount={activeFilters} summary={filterSummary} expanded={filtersExpanded} onExpandedChange={setFiltersExpanded}>
      <Select label="Situação da equipe" value={filters.status} onChange={event=>onFilter('status',event.target.value)} options={options([['ativo',`Ativos · ${directory.counts.ativo}`],['desligamento_agendado',`Saídas agendadas · ${directory.counts.desligamento_agendado}`],['desligado',`Desligados · ${directory.counts.desligado}`],['arquivado',`Arquivados · ${directory.counts.arquivado}`],['todos','Todas as situações']])}/>
      {!workLocked&&<Select label="Filtrar por lotação" value={filters.work} onChange={event=>onFilter('work',event.target.value)} options={options([['all','Todas as lotações'],['__administrativo__','Administrativo'],['__sem_obra__','Sem lotação'],...works.map(work=>[work.id,work.name])])}/>}
      <Select label="Regime da equipe" value={filters.mode} onChange={event=>onFilter('mode',event.target.value)} options={options([['all','Todos os regimes'],['daily','Diária'],['clt','CLT mensal'],['mei','Contrato MEI']])}/>
      <Select label="Pendências da equipe" value={filters.pending} onChange={event=>onFilter('pending',event.target.value)} options={options([['all','Todas'],...Object.entries(PENDENCIAS).filter(([key])=>canManage||!PENDENCIAS_RH.includes(key))])}/>
      </WorkspaceFilters>
    </WorkspaceCommandBar>
    <section className="employee-directory" aria-label="Lista de funcionários">
      <header className="employee-directory__heading"><div><Heading>Funcionários</Heading><p>Os totais acima seguem a busca, a lotação e o regime. A lista segue também a situação e as pendências.</p></div>
        {(filters.search||filters.work!==(workLocked||'all')||filters.status!=='ativo'||filters.pending!=='all'||filters.mode!=='all')&&<Button variant="quiet" onClick={onClear}>Limpar filtros</Button>}
      </header>
      {!pagination.count?<EmptyState inset headingLevel={headingLevel} title={directory.all.length?'Nenhum funcionário neste recorte':'Nenhum funcionário cadastrado'} description={directory.all.length?'Revise busca, situação, lotação, regime e pendências.':canManage?'Comece pelo primeiro cadastro.':'Peça o cadastro ao RH ou ao administrador.'}
        action={directory.all.length?<Button variant="secondary" onClick={onClear}>Limpar filtros</Button>:canManage&&onCreate?<Button variant="secondary" onClick={onCreate}>Cadastrar funcionário</Button>:null}/>
      :<div className="employee-directory__table"><table className="arcd-data-table__table"><caption className="sr-only">Equipe por funcionário, regime, remuneração, lotação, admissão, pendências e situação</caption><thead><tr>{ordenavel('name','Funcionário / função')}<th>Regime / remuneração</th>{ordenavel('work','Lotação')}{ordenavel('start','Admissão')}<th>Pendências</th><th>Situação</th><th data-align="end">Ações</th></tr></thead><tbody>{pagination.rows.map(row=>{
        const employee=row.employee;
        return <tr key={employee.id} className="employee-directory__row">
          <th scope="row"><div className="employee-directory__identity"><span className="employee-directory__initials" aria-hidden="true">{employee.name.split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('')}</span><div><RecordAction onClick={()=>onOpen(employee)} aria-label={`Abrir ficha de ${employee.name}`} title={employee.name}>{employee.name}</RecordAction><p className="employee-directory__secondary" title={employee.role}>{employee.role||'Função não informada'}</p></div></div></th>
          <td data-label="Regime / remuneração"><span>{row.modeLabel}</span><small className="employee-directory__secondary">{canManage?money(row):'Remuneração restrita ao RH'}</small></td>
          <td data-label="Lotação"><span>{row.workLabel}</span><small className="employee-directory__secondary">{row.area==='central'?'Administrativo':'Pessoal de obra'}</small></td>
          <td data-label="Admissão"><span>{date(employee.startDate)}</span></td>
          <td data-label="Pendências"><Documentation row={row}/>{row.incomplete.length>0&&<small className="employee-directory__warning">Cadastro a conferir</small>}{row.unassigned&&<small className="employee-directory__warning">Sem lotação</small>}</td>
          <td data-label="Situação">{row.lifecycle==='ativo'?<span>{EMPLOYEE_STATUS_LABELS.ativo}</span>:<Badge tone={statusTone(row.lifecycle)}>{EMPLOYEE_STATUS_LABELS[row.lifecycle]}</Badge>}{employee.endDate&&<small className="employee-directory__secondary">Saída: {date(employee.endDate)}</small>}</td>
          <td data-label="Ações"><div className="employee-directory__actions">
            <Button variant="secondary" aria-label={`Consultar ${employee.name}`} aria-expanded={selectedId===employee.id} aria-controls={selectedId===employee.id?'employee-directory-detail':undefined} onClick={()=>onDetails(employee.id)}>Consultar</Button>
            {canManage&&row.lifecycle==='desligamento_agendado'&&<Button variant="secondary" disabled={Boolean(pendingAction)} onClick={()=>onDismiss(employee.id)}>Rever saída</Button>}
            {canManage&&row.lifecycle==='desligado'&&<Button variant="secondary" onClick={()=>onOpen(employee)}>{needsInitialEmployeeLink(employee)?'Registrar admissão':'Ver saída'}</Button>}
            {canManage&&row.lifecycle==='ativo'&&<RecordMore label={`Mais ações de ${employee.name}`}><Button variant="destructive" disabled={Boolean(pendingAction)} onClick={()=>onDismiss(employee.id)}>Desligar</Button></RecordMore>}
          </div></td>
        </tr>;
      })}</tbody></table></div>}
      {pagination.count>0&&<div className="employee-directory__pagination"><RecordListPagination pagination={pagination} label="funcionários"/></div>}
    </section>
  </>;
}

function BankReceipts({data,employeeId,onBank}){
  const [openMonths,setOpenMonths]=useWorkspaceState('equipe','receiptMonths',{},employeeId);
  const report=employeeBankReceipts(data,employeeId);
  return <section className="employee-directory-detail__section" aria-label="Recebido pela conciliação">
    <h4>Recebido pela conciliação</h4>
    {data.employeeBankReceiptLimitedIds?.includes(String(employeeId))&&<p className="employee-directory__warning">Histórico parcial pelo acesso à obra. Títulos de outras obras, sem rateio comprovado ou com rateio entre obras ficam fora deste subtotal. Solicite a conferência completa ao RH sem restrição de obra.</p>}
    <p className="employee-directory__secondary">Por mês do movimento bancário. Somente pagamentos vinculados e conciliados; não representa remuneração devida ou custo no DRE.</p>
    {!report.months.length&&<p>Nenhum pagamento conciliado identificado. Isso não confirma ausência de pagamento.</p>}
    {report.months.map(month=><details className="employee-directory-detail__receipt" key={month.month} open={Boolean(openMonths[month.month])} onToggle={event=>{const open=event.currentTarget.open;setOpenMonths(previous=>previous[month.month]===open?previous:{...previous,[month.month]:open});}}>
      <summary><span>{month.month.split('-').reverse().join('/')}<small>{contar(month.payments.length,'pagamento vinculado','pagamentos vinculados')}</small></span><strong>{fmt(month.amountCents/100)}</strong></summary>
      {month.payments.map(payment=><div className="employee-directory-detail__payment" key={payment.id}><dl className="mrc-record-panel__facts">
        <div><dt>Data bancária</dt><dd>{date(payment.date)}</dd></div><div><dt>Valor recebido</dt><dd>{fmt(payment.amountCents/100)}</dd></div>
        <div><dt>Origem do pagamento</dt><dd>{payment.source} · {payment.sourceId}</dd></div><div><dt>Movimento bancário</dt><dd>{payment.transactionId}</dd></div>
        {payment.competence&&<div><dt>Competência da folha</dt><dd>{payment.competence.split('-').reverse().join('/')}</dd></div>}
      </dl>{onBank&&<Button variant="secondary" onClick={()=>onBank(payment)} aria-label={`Ver lançamento de ${date(payment.date)} · ${fmt(payment.amountCents/100)} na Conciliação`}>Ver na Conciliação</Button>}</div>)}
    </details>)}
    {report.months.length>0&&!onBank&&<p className="employee-directory__secondary">Seu acesso não permite abrir a Conciliação. Use as referências acima para solicitar a conferência ao Financeiro.</p>}
    {report.unconfirmed>0&&<p className="employee-directory__warning">{contar(report.unconfirmed,'registro a conferir','registros a conferir')}: com valor total ou parcial sem conciliação bancária confirmada, ou com dados divergentes. Confira a origem na Conciliação com o Financeiro.</p>}
    {report.reversed>0&&<p className="employee-directory__warning">{contar(report.reversed,'pagamento com devolução vinculada','pagamentos com devolução vinculada')}. Esses pagamentos ficam fora do total até conferência na Conciliação, inclusive quando a devolução for parcial.</p>}
    <p className="employee-directory__secondary">Adiantamentos sem pagamento bancário vinculado e sugestões por nome ou chave Pix não entram. Abra cada mês para conferir as referências de origem.</p>
  </section>;
}

export function EmployeeDirectoryDetails({row,data,advances,canManage,pendingAction,onBank,onClose,onOpen,onPdf,onDismiss,onArchive,onReactivate,onUnlink,onAdvance,onCancelAdvance}){
  useHelpTopic('equipe','equipe_ficha',20);
  if(!row)return <RecordPanel title="Funcionário indisponível" pageId="equipe" onClose={onClose}><p>O cadastro não está disponível no recorte atual. Feche a consulta e confira o acesso e a empresa.</p></RecordPanel>;
  const {employee}=row;
  const initialAdmission=needsInitialEmployeeLink(employee);
  const activeAdvances=advances.filter(isAdvanceActive);
  return <RecordPanel title={`Funcionário · ${employee.name}`} pageId="equipe" recordKey={employee.id} positionKey={`equipe:${employee.id}`} openerLabel={`Consultar ${employee.name}`} onClose={onClose}>
    <section id="employee-directory-detail" className="employee-directory-detail" aria-label="Resumo do funcionário">
      <div className="employee-directory-detail__heading"><div><h3>{employee.name}</h3><p>{employee.role||'Função não informada'}</p></div><Badge tone={statusTone(row.lifecycle)}>{EMPLOYEE_STATUS_LABELS[row.lifecycle]}</Badge></div>
      <div className="mrc-record-panel__actions">{canManage&&<Button variant="secondary" onClick={()=>onOpen(employee)}>{initialAdmission?'Registrar admissão':'Editar cadastro'}</Button>}<Button variant="secondary" onClick={()=>onPdf(employee)}>Ficha em PDF</Button><Button variant="secondary" onClick={onClose}>Voltar à equipe</Button></div>
      <dl className="mrc-record-panel__facts"><div><dt>Lotação</dt><dd>{row.workLabel}</dd></div><div><dt>Grupo de consulta</dt><dd>{row.area==='central'?'Administrativo':'Pessoal de obra'}</dd></div><div><dt>Admissão</dt><dd>{date(employee.startDate)}</dd></div><div><dt>Regime vigente</dt><dd>{row.modeLabel}</dd></div>{canManage&&<><div><dt>Remuneração cadastrada</dt><dd>{money(row)}</dd></div><div><dt>Contato</dt><dd>{employee.phone||'Não informado'}</dd></div><div><dt>CPF (protegido)</dt><dd>{privateDocument(employee.cpf)}</dd></div><div><dt>Chave Pix</dt><dd>{employee.pixKey?'Cadastrada · consulte a ficha':'Não informada'}</dd></div></>}</dl>
      {canManage&&<BankReceipts data={data} employeeId={employee.id} onBank={onBank}/>}
      {employee.endDate&&<section className="employee-directory-detail__section"><h4>Vínculo e desligamento</h4><p>Último dia trabalhado: <strong>{date(employee.endDate)}</strong></p><p>{employee.terminationReason||'Motivo não informado'}</p>{employee.terminationNotes&&<p>{employee.terminationNotes}</p>}{employee.terminationRegisteredBy&&<p>Registrado por {employee.terminationRegisteredBy}</p>}</section>}
      <section className="employee-directory-detail__section"><h4>Documentação e cadastro</h4><Documentation row={row}/>{row.issues.length>0&&<ul>{row.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}<p className="employee-directory__secondary">A consulta confere as validades cadastradas; não certifica documentação completa.</p>
        <dl className="mrc-record-panel__facts"><div><dt>Exame ocupacional (ASO)</dt><dd>{date(employee.examExpiresAt)}</dd></div>{WORKER_TRAINING_TYPES.filter(item=>employee.trainings?.[item.key]?.expiresAt).map(item=><div key={item.key}><dt>{item.label}</dt><dd>{date(employee.trainings[item.key].expiresAt)}</dd></div>)}</dl>
      </section>
      {canManage&&<section className="employee-directory-detail__section"><div className="employee-directory-detail__heading"><h4>Adiantamentos cadastrados</h4><Button variant="secondary" onClick={()=>onAdvance(employee.id)}>Registrar adiantamento</Button></div><p>{advances.length?`${contar(activeAdvances.length,'registro ativo','registros ativos')} · ${fmt(activeAdvances.reduce((sum,item)=>sum+Number(item.amount||0),0))} registrado`:'Nenhum adiantamento cadastrado.'}</p><p className="employee-directory__secondary">Valores originais dos registros. Descontos e quitações devem ser conferidos na folha.</p>{advances.map(advance=><div key={advance.id} className="employee-directory-detail__advance"><div><strong>{advance.description}</strong><p>{date(advance.date)} · {contar(advance.installmentCount||1,'parcela','parcelas')}{!isAdvanceActive(advance)?' · cancelado':''}</p>{isAdvanceActive(advance)&&(advance.installments||[]).map(item=><p key={item.id||item.number}>{item.number}ª parcela · {fmt(item.amount)} · {date(item.dueDate)}</p>)}</div><div><strong>{fmt(advance.amount)}</strong>{isAdvanceActive(advance)&&<Button variant="quiet" onClick={()=>onCancelAdvance(advance)}>Cancelar adiantamento</Button>}</div></div>)}</section>}
      {canManage&&<div className="employee-directory-detail__management"><div className="mrc-record-panel__actions">{row.lifecycle==='desligamento_agendado'&&<Button variant="secondary" onClick={()=>onDismiss(employee.id)}>Rever saída</Button>}{!initialAdmission&&['desligado','desligamento_agendado'].includes(row.lifecycle)&&<Button variant="secondary" disabled={Boolean(pendingAction)} onClick={()=>onReactivate(employee)}>Reativar</Button>}</div><RecordMore label="Outras ações do cadastro">{employee.obra&&row.lifecycle==='ativo'&&<Button variant="quiet" onClick={()=>onUnlink(employee)}>Desvincular da obra</Button>}{row.lifecycle==='ativo'&&<Button variant="destructive" disabled={Boolean(pendingAction)} onClick={()=>onDismiss(employee.id)}>Desligar</Button>}{row.lifecycle!=='arquivado'&&<Button variant="destructive" onClick={()=>onArchive(employee)}>Arquivar cadastro</Button>}</RecordMore></div>}
    </section>
  </RecordPanel>;
}
