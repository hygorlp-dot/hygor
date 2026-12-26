import {contar} from '../../../design-system/copy.js';
import {WorkspaceCommandBar} from '../../../design-system/patterns/WorkspaceCommandBar.jsx';
import {isFinancialDate} from '../../financeiro/dates.js';
import {RecordPanel} from '../../../features/workflow/RecordPanel.jsx';
import {useWorkspaceState,useQueuePosition} from '../../../navigation/workspace-session.jsx';
import {WorkQueueBoard} from '../../../design-system/patterns/WorkQueueBoard.jsx';
import {RecordAction} from '../../../design-system/primitives/RecordAction.jsx';
import { ArrowRight, ClipboardList } from "lucide-react";
import { EmptyState } from "../../../design-system/patterns/FeedbackState.jsx";
import { Button } from "../../../design-system/primitives/Button";
import { Input } from "../../../design-system/primitives/Input";
import { Select } from "../../../design-system/primitives/Select";
import { WorkspaceNavigation, WorkspaceFilters } from "../../../design-system/patterns/WorkspaceNavigation.jsx";
import { matchesPurchaseSearch } from "../workspace";
import { AGRUPAMENTOS_FILA, agruparFilaCompras, linhaAtrasada, resumoDaFila } from "../queue-groups";
import "./purchase-workspace.css";

export const PURCHASE_AREAS = [
  ["fila", "Fila de trabalho"], ["solicitacoes", "Solicitar"], ["cotacoes", "Cotar"],
  ["aprovacoes", "Aprovações"], ["pedidos", "Pedidos"], ["recebimentos", "Receber"],
];
export const PURCHASE_AREA_LABELS = { fila:"Fila de trabalho", aprovacoes:"Aprovações", recebimentos:"Recebimentos" };

export function PurchaseNavigation({ area, onNavigate, counts, financeCount, orderCount, otherAreas }) {
  return <WorkspaceNavigation className="purchase-navigation" label="Fluxo de compras" active={area} onChange={onNavigate}
    items={[...PURCHASE_AREAS,["financeiro","Pagamentos"]].map(([id,label]) => ({id,label,count:id === "financeiro" ? financeCount : id === "pedidos" ? orderCount : id === "fila" ? Object.values(counts).reduce((a,b) => a+b,0) : counts[id] || 0}))}
    toolsLabel="Consultas e cadastros" toolsClassName="purchase-tools" tools={[["historico_compras","Histórico de compras"],["precos","Preços por material"],...otherAreas].map(([id,label]) => ({id,label}))}/>;
}

// Vazio sem filtro: diz o que falta e por onde começa (a ação fica no próprio vazio, na fila).
const EMPTY_TITLE = {fila:"Nenhuma compra em andamento", aprovacoes:"Nenhuma aprovação aguardando", recebimentos:"Nenhuma entrega aguardando"};
const EMPTY_TEXT = {fila:"Toda compra começa por uma solicitação de material; depois passa por cotação, aprovação, pedido e recebimento.",
  aprovacoes:"Solicitações e cotações que exigem alçada aparecem aqui.", recebimentos:"Pedidos enviados ao fornecedor aparecem aqui até a chegada na obra."};
const stageLabels = {solicitacoes:"Solicitação", cotacoes:"Cotação", aprovacoes:"Aprovação", pedidos:"Pedido", recebimentos:"Recebimento"};
const money = value => new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"}).format(value);
const dateLabel = value => isFinancialDate(value) ? new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR") : value ? "Data inválida: confira o registro" : "Data não informada";

// `supplierName(id)` dá o nome do fornecedor; `supplierChargeLink(grupo)` devolve
// o link de cobrança das entregas atrasadas do grupo (ou null, sem telefone).
export function PurchaseWorkspace({ model, area, filters, onFiltersChange, onOpen, scope, scopeKey=scope, afterMetrics = null, scopeControl,commandActions,
  supplierName = id => id, supplierChargeLink = () => null, exportButton = null, emptyAction = null, layout='table', onLayoutChange, onMove, canAct=()=>true }) {
  const [page, setPage] = useWorkspaceState("cmp","queuePage",0,scopeKey);
  const queueRef=useQueuePosition("cmp",scopeKey);
  const [selection,setSelection]=useWorkspaceState("cmp","quickRecord",null,scopeKey);
  const selected=model.rows.find(row=>`${row.type}:${row.id}`===selection);
  const inspect=row=>setSelection(`${row.type}:${row.id}`);
  const openSelectedAction = () => {
    const origin = selection;
    onOpen(selected, {
      openOverlay(action) {
        setSelection(null);
        requestAnimationFrame(() => requestAnimationFrame(action));
      },
      onCancel: () => setSelection(origin),
    });
  };
  const patch = next => { setPage(0); onFiltersChange({...filters, ...next}); };
  const source = model.rows.filter(row => area === "fila" || row.stage === area);
  // Sem escolha de coluna, vale a prioridade por prazo que já vem do modelo.
  const [sort,setSort]=useWorkspaceState("cmp","queueSort","");
  const ordenavel = layout==="table" && !filters.group, ordem = ordenavel ? sort : "";
  const desc = ordem.startsWith("-") ? -1 : 1;
  const rows = source.filter(row => (area !== "fila" || !filters.stage || row.stage === filters.stage) &&
    (filters.risk !== "overdue" || row.deadline.tone === "danger") &&
    (filters.risk !== "attention" || ["danger", "warning"].includes(row.deadline.tone)) &&
    (filters.risk !== "soon" || row.deadline.tone === "warning") &&
    matchesPurchaseSearch(filters.query, row.searchText, row.code, row.obra, row.title, row.responsible, row.detail, stageLabels[row.stage]))
    .sort((a,b) => ordem.endsWith("prazo") ? Number(!a.date)-Number(!b.date) || String(a.date||"").localeCompare(String(b.date||""))*desc
      : ordem ? a.code.localeCompare(b.code,"pt-BR",{numeric:true})*desc : 0);
  const cabecalho = (coluna,rotulo) => <th scope="col" aria-sort={!ordem.endsWith(coluna)?undefined:desc>0?"ascending":"descending"}>{ordenavel
    ? <Button variant="quiet" className="arcd-data-table__sort" onClick={()=>{setPage(0);setSort(ordem===coluna?`-${coluna}`:ordem===`-${coluna}`?"":coluna);}}>{rotulo}{ordem.endsWith(coluna)&&(desc>0?" ↑":" ↓")}</Button> : rotulo}</th>;
  const currentPage = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1));
  const filtered = Boolean(filters.query || (area === "fila" && filters.stage) || filters.risk);
  // Limpar filtros não desfaz o agrupamento: é um modo de ver, não um filtro.
  const clear = () => {setPage(0); onFiltersChange({query:"", stage:"", risk:"", group:filters.group || ""});};
  const otherFilters = Boolean((area === "fila" && filters.stage) || filters.risk);
  const clearSearch = () => patch({query:""});
  const groups = agruparFilaCompras(rows, filters.group, supplierName);
  const totals = resumoDaFila(source);
  const moneyHint = value => value > 0 ? ` · ${money(value)}` : "";
  const valorOu = (value,count,vazio="Nenhum em andamento") => value > 0 ? money(value) : count ? `${contar(count,"registro","registros")} ainda sem preço` : vazio;
  const renderRow = row => <tr key={`${row.type}-${row.id}`} data-record={`${row.type}:${row.id}`}>
          <td data-label="Registro / obra"><RecordAction aria-label={`Consultar ${row.code}`} onClick={()=>inspect(row)}>{row.code}</RecordAction><span>{row.obra}</span><small>{stageLabels[row.stage]}</small></td>
          <td data-label="Material e situação"><strong className="purchase-row-title">{row.title}</strong><span>{row.detail}</span>{row.total != null && <small className="purchase-money">{money(row.total)}</small>}</td>
          <td data-label="Prazo"><span className="purchase-deadline" data-tone={row.deadline.tone}>{row.deadline.label}</span>{row.deadline.label!=="Sem prazo"&&<small>{dateLabel(row.date)}</small>}</td>
          <td data-label="Contato / solicitante"><span>{row.responsible}</span></td>
          <td data-label="Próxima ação">{canAct(row)?<Button variant="secondary" size="sm" onClick={() => onOpen(row)} aria-label={`${row.action} · ${row.code}`}>{row.action}<ArrowRight size={14} aria-hidden="true"/></Button>:<p>Seu perfil permite somente consultar esta etapa.</p>}</td>
        </tr>;
  return <section ref={queueRef} className="purchase-workspace mrc-command-workspace" aria-label={PURCHASE_AREA_LABELS[area]}>
    {area !== "fila" && <div className="purchase-queue-intro"><div>
      <h3>{area === "aprovacoes" ? "Decisões antes da compra" : "O que precisa chegar à obra"}</h3>
      <p className="purchase-scope">{scope}</p><p>{area === "aprovacoes" ? "Consulte o bloqueio e os aprovadores. Somente pessoas elegíveis podem registrar uma decisão."
        : "Confira a chegada real dos materiais. Recebimento e pagamento são acompanhados separadamente."}</p></div><ClipboardList size={26} aria-hidden="true"/></div>}
      <WorkspaceCommandBar label="Comandos de Compras" scope={scopeControl} actions={commandActions}>
        <Input label="Buscar na fila" type="search" name="purchase-search" autoComplete="off" value={filters.query} onChange={event => patch({query:event.target.value})} placeholder="Código, material ou obra…"/>
        <WorkspaceFilters activeCount={[filters.stage,filters.risk,filters.group].filter(Boolean).length}>
        {area === "fila" && <Select label="Etapa do fluxo" value={filters.stage} onChange={event => patch({stage:event.target.value})}
          options={[{value:"",label:"Todas as etapas"},...Object.entries(stageLabels).map(([value,label]) => ({value,label}))]}/>}
        <Select label="Prazo" value={filters.risk} onChange={event => patch({risk:event.target.value})}
          options={[{value:"",label:"Todos os prazos"},{value:"overdue",label:"Prazo vencido"},{value:"soon",label:"Hoje e próximos 3 dias"},{value:"attention",label:"Vencidos e próximos 3 dias"}]}/>
        <Select label="Agrupar por" disabled={layout==='kanban'} value={filters.group || ""} onChange={event => patch({group:event.target.value})}
          options={[{value:"",label:"Sem agrupamento"},...Object.entries(AGRUPAMENTOS_FILA).map(([value,label]) => ({value,label}))]}/>
        {onLayoutChange&&<Select label="Visualização" value={layout} onChange={event=>onLayoutChange(event.target.value)} options={[{value:'table',label:'Tabela'},{value:'kanban',label:'Kanban'}]}/>}
        </WorkspaceFilters>
      </WorkspaceCommandBar>
    {area === "fila" && <div className="purchase-queue-metrics" aria-label="Prioridades da fila">
      <RecordAction type="button" aria-pressed={!filters.risk && !filters.stage} onClick={() => patch({risk:"",stage:""})}><span>Em andamento</span><strong>{source.length}</strong><small>{valorOu(totals.valor,source.length)}</small></RecordAction>
      <RecordAction type="button" data-tone={model.overdue>0?"danger":undefined} aria-pressed={filters.risk === "overdue"} onClick={() => patch({risk:"overdue",stage:""})}><span>Prazo vencido</span><strong>{model.overdue}</strong><small>{valorOu(totals.valorAtrasado,model.overdue,"Nenhum vencido")}</small></RecordAction>
      <RecordAction type="button" title="Vence hoje ou nos próximos 3 dias" data-tone={model.attention>0?"warning":undefined} aria-pressed={filters.risk === "soon"} onClick={() => patch({risk:"soon",stage:""})}><span>Vence em até 3 dias</span><strong>{model.attention}</strong><small>{valorOu(resumoDaFila(source.filter(row => row.deadline.tone === "warning")).valor,model.attention,"Nenhum a vencer")}</small></RecordAction>
    </div>}
    <div className="purchase-queue-panel">

      <div className="purchase-order-count-row">
        <p className="purchase-result-count" role="status">{contar(rows.length,"registro","registros")}{filtered ? ` de ${source.length}${moneyHint(resumoDaFila(rows).valor)}` : ""} · {groups.length && layout==='table' ? `${contar(groups.length,"grupo","grupos")}, mais atrasados primeiro` : ordem ? "ordem da coluna escolhida" : "prioridades por prazo"}</p>
        <span className="purchase-clear-actions">
          {exportButton?.(rows)}
          {filters.query && <Button variant="quiet" size="sm" onClick={clearSearch}>Limpar busca</Button>}
          {otherFilters && <Button variant="quiet" size="sm" onClick={clear}>Limpar filtros</Button>}
        </span>
      </div>
      {rows.length ? layout==='kanban'?<>
        <p className="mrc-queue-note">Arrastar prepara uma revisão. Use a ação do cartão para continuar.</p>
        <WorkQueueBoard label="Fila de compras por etapa" groups={Object.entries(stageLabels).filter(([id])=>area==='fila'? !filters.stage||id===filters.stage:id===area).map(([id,label])=>({id,label,items:rows.filter(row=>row.stage===id)}))} itemKey={row=>`${row.type}:${row.id}`} onMove={onMove} renderItem={row=><>
          <RecordAction aria-label={`Consultar ${row.code}`} onClick={()=>inspect(row)}>{row.code} · {row.obra}</RecordAction><strong className="purchase-row-title">{row.title}</strong><p>{row.detail}</p>
          <span className="purchase-deadline" data-tone={row.deadline.tone}>{row.deadline.label}</span>{row.deadline.label!=="Sem prazo"&&<small>{dateLabel(row.date)}</small>}<p>{row.responsible}</p>
          {row.total!=null&&<strong>{money(row.total)}</strong>}{canAct(row)?<Button variant="secondary" size="sm" onClick={()=>onOpen(row)} aria-label={`${row.action} · ${row.code}`}>{row.action}<ArrowRight size={14} aria-hidden="true"/></Button>:<p>Seu perfil permite somente consultar esta etapa.</p>}
        </>}/>
      </>:<div className="purchase-table-scroll" tabIndex={0} role="region" aria-label="Registros da fila de compras"><table className="arcd-data-table__table purchase-queue-table">
        <caption className="purchase-sr-only">Compras em andamento com obra, prazo e próxima ação</caption>
        <thead><tr>{cabecalho("registro","Registro / obra")}<th scope="col">Material e situação</th>{cabecalho("prazo","Prazo")}<th scope="col">Contato / solicitante</th><th scope="col">Próxima ação</th></tr></thead>
        {groups.length ? groups.map(group => {
          const charge = group.atrasados > 0 && filters.group === "fornecedor" ? supplierChargeLink(group) : null;
          return <tbody key={group.chave} className="purchase-group" data-group={group.rotulo}>
            <tr className="purchase-group-row"><th colSpan={5} scope="rowgroup"><div>
              <span><b>{group.rotulo}</b> · {contar(group.quantidade,"registro","registros")}{moneyHint(group.valor)}
                {group.atrasados > 0 && <span className="purchase-group-late"> · {contar(group.atrasados,"atrasado","atrasados")}{moneyHint(group.valorAtrasado)}</span>}</span>
              {charge && <a className="purchase-group-charge" href={charge} target="_blank" rel="noreferrer">
                Cobrar {group.linhas.filter(linhaAtrasada).length === 1 ? "a entrega atrasada" : `as ${group.linhas.filter(linhaAtrasada).length} entregas atrasadas`}</a>}
            </div></th></tr>
            {group.linhas.map(renderRow)}
          </tbody>;
        }) : <tbody>{rows.slice(currentPage * 20, currentPage * 20 + 20).map(renderRow)}</tbody>}
      </table></div> : <EmptyState inset headingLevel={3} title={filtered ? (filters.query && !otherFilters ? `Nada encontrado para “${filters.query.trim()}”` : "Nenhum resultado para estes filtros") : EMPTY_TITLE[area]}
        description={filtered ? "Procure pelo código (SC-0002 ou SC0002), pelo título, por um material, fornecedor ou obra. Também é possível alterar o prazo ou limpar os filtros." : `${EMPTY_TEXT[area]}${scope ? ` Recorte: ${scope}.` : ""}`}
        action={filtered ? (filters.query && !otherFilters ? <Button variant="secondary" onClick={clearSearch}>Limpar busca</Button> : <Button variant="secondary" onClick={clear}>Mostrar todos os registros</Button>) : area === "fila" ? emptyAction : null}/>}
      {layout!=='kanban' && !groups.length && rows.length > 20 && <div className="purchase-pagination"><Button variant="secondary" size="sm" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>Anterior</Button><span>Página {currentPage + 1} de {Math.ceil(rows.length / 20)}</span><Button variant="secondary" size="sm" disabled={(currentPage + 1) * 20 >= rows.length} onClick={() => setPage(currentPage + 1)}>Próxima</Button></div>}
    </div>
    {selection&&<RecordPanel key={`${scopeKey}:${selection}`} recordKey={selection} positionKey={`cmp:${scopeKey}:${selection}`} title={selected?`Compra · ${selected.code}`:'Compra indisponível'} pageId="cmp" onClose={()=>setSelection(null)}>
      {selected?<>
        <h4>{selected.title}</h4><p>{selected.detail}</p>
        <dl className="mrc-record-panel__facts">{[['Registro',selected.code],['Obra',selected.obra],['Etapa',stageLabels[selected.stage]],['Prazo',`${selected.deadline.label} · ${dateLabel(selected.date)}`],['Responsável / contato',selected.responsible],['Valor do pedido',selected.total==null?'Não informado':money(selected.total)],...(selected.type==='order'?[['Pago',money(selected.paid)],['Saldo a pagar',money(selected.balance)]]:[])].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {selected.advances>0&&<p role="status">{contar(selected.advances,"adiantamento registrado","adiantamentos registrados")}. Confira o histórico antes de registrar outro pagamento. A chegada da nota não quita nem paga novamente o pedido.</p>}
        <section><h4>Próxima ação</h4><p>Entrega e pagamento são acompanhados separadamente. Confira os dados antes de confirmar a operação.</p></section>
        <div className="mrc-record-panel__actions">{canAct(selected)?<Button aria-label={selected.action} onClick={openSelectedAction}>{selected.action}</Button>:<p>Seu perfil permite somente consultar esta etapa.</p>}<Button variant="secondary" onClick={()=>setSelection(null)}>Voltar à fila</Button></div>
      </>:<p role="status">O registro saiu desta fila ou não está disponível para a obra selecionada. Volte à fila para consultar os registros atuais.</p>}
    </RecordPanel>}
    {area === "fila" && afterMetrics && <details className="workspace-disclosure"><summary>Comparar compras por obra</summary>{afterMetrics}</details>}
  </section>;
}
