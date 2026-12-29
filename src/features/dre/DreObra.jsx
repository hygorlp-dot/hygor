import { Fragment, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { chamarIA, consultarDreCanonico } from "../../api";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Input as StandardInput } from "../../components/ui/input.jsx";
import { pedirMotivo } from "../../design-system/confirmacao.js";
import { contar } from "../../design-system/copy.js";
import { RecordListPagination } from "../../design-system/data/RecordListPagination.jsx";
import { useRecordPage } from "../../design-system/data/useRecordPage.js";
import { WorkScopeNote, companyScope } from "../../design-system/patterns/WorkScopeNote.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { Button as DesignSystemButton } from "../../design-system/primitives/Button.jsx";
import { Dialog as DesignSystemDialog } from "../../design-system/primitives/Dialog.jsx";
import { Input as DesignSystemInput } from "../../design-system/primitives/Input.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { Select as DesignSystemSelect } from "../../design-system/primitives/Select.jsx";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { expenseAmount } from "../../domains/dre/mutations.js";
import { workExpenseCategories } from "../../domains/dre/work-expense-categories.js";
import { PROJECT_EXPENSE_ROLES } from "../../domains/financeiro/expense-commands.js";
import { active as activeFinancialRecord } from "../../domains/financeiro/facts.js";
import { selectFinancialMovements } from "../../domains/financeiro/ledger";
import { calcDREConsolidado, calcDREHistorico, calcDREObra } from "../../domains/financeiro/legacy-calculations.js";
import { dreCostGroups, dreCostLines, dreReferenceLines, dreRevenueLines } from "../../domains/dre/statement-lines.js";
import { orcamentoDaObra } from "../../domains/planejamento/legacy-engine.js";
import { attStatus } from "../../domains/ponto/attendance-engine";
import { resolveEmployeeAttendanceObraId } from "../../domains/ponto/permissions";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import DreReconciliationManager from "../financeiro/DreReconciliationManager.jsx";
import { jsonDaRespostaIA } from "../financeiro/LegacyDocumentTools.jsx";
import WorkDreCostEvidence from "../financeiro/WorkDreCostEvidence.jsx";
import { useRememberWorkflowScope, useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useWorkContextScreen } from "../workflow/work-context.js";
import { normalizeWorkflowScope } from "../workflow/workflow-model.js";
import { useWorkspaceScroll, useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { XLSX, carregarXLSX } from "../../legacy/files.js";
import { escapeHtml, fmt, fmtDate, fmtDateFull, fullMonth, monthName, pct1, uid } from "../../legacy/format.js";
import { C } from "../../legacy/palette.js";
import { Btn, Ic, Inp, LoadingState, Modal, PageHero, Sel, TabRow } from "../../legacy/ui.jsx";
import { openReportPreview } from "../../reports/report-preview.js";
import { printPaletteCss } from "../../design-system/themes/print-palette.js";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";
import { composicaoCustos, rotuloContrato } from "./dre-labels.js";
import { dreMargin, textoMargem } from "./dre-margin.js";
import { chaveDaTentativa } from "../../lib/tentativa.js";

const LazyDreFaturamentoResultadoChart = lazy(() => import("../../components/charts/DreFaturamentoResultadoChart.jsx"));
const LazyDreMargemChart = lazy(() => import("../../components/charts/DreMargemChart.jsx"));

//
// DRE GERENCIAL - helpers e componente
//

const categoriasDesp = workExpenseCategories;

// Rotulo de uma categoria por chave (cai na propria chave se nao achar).
const rotuloCategoria = (data, v) =>
  (categoriasDesp(data).find(c => c.v === v)?.l) || v;

// Conferência dos campos antes de enviar: o aviso aparece no campo e o foco vai para o primeiro.
const errosDaDespesa = form => ({
  ...(!form.obraId && { obraId:"Escolha a obra." }),
  ...(!String(form.descricao||"").trim() && { descricao:"Informe a descrição." }),
  ...(!form.competencia && { competencia:"Informe o mês da despesa." }),
  ...(!(expenseAmount(form.valor)>0) && { valor:"Informe um valor, como 480,50." }),
});
const recusarDespesa = (form,setErros) => {
  const erros=errosDaDespesa(form),recusada=Object.keys(erros).length>0;
  setErros(erros);
  if(recusada)requestAnimationFrame(()=>/** @type {HTMLElement|null} */(document.querySelector('[role="dialog"] [aria-invalid="true"]'))?.focus());
  return recusada;
};

const EntraNaTaxa = ({valor,onChange}) => <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
  {[[true,"Sim, entra"],[false,"Não entra"]].map(([v,l])=><DesignSystemButton key={l} size="sm" aria-pressed={valor===v} variant={valor===v?"secondary":"quiet"} onClick={()=>onChange(v)} style={{flex:1}}>{l}</DesignSystemButton>)}
</div>;

// Cada grupo com nome, valor e percentual lidos na tela, sem depender de cor nem de passar o mouse.
// Grupo negativo (material enviado a outra obra) aparece na lista e fica sem barra.
function DistribuicaoCustos({dre}){
  const total=Number(dre.totalCustos||0);
  const grupos=dreCostGroups(dre).filter(g=>Math.abs(g.value)>0.004).sort((a,b)=>b.value-a.value);
  return <div className="obra-fin-categories"><h3>Distribuição de custos</h3>
    {grupos.map(g=>{const pct=total>0?g.value/total*100:0;return <div key={g.id}><span>{g.id==="mao_obra"?"Mão de obra própria":g.name}</span><i><b style={{width:`${Math.min(100,Math.max(0,pct))}%`}}/></i><strong>{fmt(g.value)}{total>0&&` · ${pct1(pct)}`}</strong></div>;})}
    {!grupos.length&&<em>Nenhum custo lançado no período.</em>}
  </div>;
}

function FinanceiroObraPainel({data,showToast,currentUser=null,obraId,dispatchCommand=null}){
  const podeLancarDespesa=Boolean(dispatchCommand)&&PROJECT_EXPENSE_ROLES.includes(currentUser?.role)&&podeAcessarAba(currentUser,"dre")&&(!currentUser?.obraId||currentUser.obraId===obraId);
  const textoFinanceiro=currentUser?.role==="compras"?"Valores conforme os dados disponíveis ao seu perfil.":"Recebimentos, compromissos e pagamentos em uma única visão.";
  const agora=new Date();
  const [aba,setAba]=useState("resumo");
  const [periodo,setPeriodo]=useState(`${agora.getFullYear()}-${String(agora.getMonth()+1).padStart(2,"0")}`);
  const [busca,setBusca]=useState("");
  const [despModal,setDespModal]=useState(false);
  const [expenseCommandPending,setExpenseCommandPending]=useState(false);
  const [tentados,setErros]=useState({});
  const [despForm,setDespForm]=useState({obraId,competencia:periodo,categoria:"material",descricao:"",valor:""});
  const tentativa=useRef(null);
  // O aviso some assim que o campo fica certo, sem esperar outra tentativa de salvar.
  const erros=Object.fromEntries(Object.entries(tentados).filter(([campo])=>errosDaDespesa({...despForm,obraId,competencia:despForm.competencia||periodo})[campo]));
  const obra=(data.obras||[]).find(o=>o.id===obraId);
  const [ano,mes]=periodo.split("-").map(Number);
  const dre=useMemo(()=>calcDREObra(data,obraId,ano,mes-1),[data,obraId,ano,mes]);
  const movimentos=useMemo(()=>selectFinancialMovements(dre.ledger,{
    obraId,startDate:`${periodo}-01`,endDate:dre.perF,competence:periodo,
  }).filter(item=>["revenue","revenue_reversal","cost","cost_reversal","cash_in","cash_out"].includes(item.natureza))
    .map(item=>({
      ...item,grupo:rotuloCategoria(data,item.categoria),pessoa:"",
      tipo:["revenue","revenue_reversal"].includes(item.natureza)?"receita":
        // Redução de custo (ex.: material enviado a outra obra, E1.1) é crédito, não custo.
        item.natureza==="cost_reversal"?"reducao":
        item.natureza==="cost"?"custo":
        item.natureza==="cash_in"?"entrada":"saida",
      status:"realizado",origem:item.origem,valor:item.valor,
    })).sort((a,b)=>String(b.data||"").localeCompare(String(a.data||""))),
    [dre.ledger,dre.perF,obraId,periodo,data]);
  const receitaReconhecida=dre.faturamento;
  const custoIncorrido=dre.totalCustos;
  const resultadoCompetencia=dre.lucroBruto;
  const entradasCaixa=dre.entradasCaixa;
  const saidasCaixa=dre.saidasCaixa;
  const saldo=dre.saldoCaixa;
  const totalFluxo=Math.max(1,entradasCaixa+saidasCaixa);
  const orc=orcamentoDaObra(data,obraId);
  const orcado=(orc?.itens||[]).filter(i=>i.tipo!=="titulo").reduce((s,i)=>s+Number(i.quantidade||0)*Number(i.precoUnit||0),0);
  const realizadoCustos=Number(dre.totalCustos||0);
  const categorias=Object.entries(movimentos.filter(m=>m.tipo==="custo").reduce((acc,m)=>({...acc,[m.grupo]:(acc[m.grupo]||0)+m.valor}),{})).sort((a,b)=>b[1]-a[1]);
  const termo=busca.toLowerCase().trim();
  const filtrar=(lista,tipo="")=>lista.filter(m=>(!tipo||m.tipo===tipo)&&(!termo||`${m.descricao} ${m.pessoa} ${m.grupo}`.toLowerCase().includes(termo)));
  const listaAba=aba==="dre"?filtrar(movimentos).filter(m=>["receita","custo"].includes(m.tipo))
    :aba==="caixa"?filtrar(movimentos).filter(m=>["entrada","saida"].includes(m.tipo))
    :filtrar(movimentos);
  const salvarDespesa=async()=>{
    if(!podeLancarDespesa||expenseCommandPending||recusarDespesa({...despForm,obraId,competencia:despForm.competencia||periodo},setErros))return;
    const expense={...despForm,obraId,competencia:despForm.competencia||periodo};
    const idempotencyKey=chaveDaTentativa(tentativa,`project-expense-create-${expense.id}`,expense);
    setExpenseCommandPending(true);
    try {
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
        idempotencyKey,
        expectedVersion:0,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{expense},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a despesa.");
      setDespModal(false);showToast("Despesa registrada na obra.");
    } catch (error) {
      showToast(error.message || "Não foi possível registrar a despesa.","error");
    } finally {
      setExpenseCommandPending(false);
    }
  };
  const Metric=({label,value,detail,tone="neutral"})=><div className="mrc-box mrc-box--padded" data-tone={tone==="danger"?"danger":undefined}><span className="mrc-kpi__label">{label}</span><strong className="mrc-kpi__value">{fmt(value)}</strong><small className="mrc-kpi__detail">{detail}</small></div>;
  const Tabela=({lista})=><div className="obra-fin-table-wrap"><table className="arcd-data-table__table obra-fin-table"><thead><tr><th>Movimentação</th><th>Origem</th><th>Data</th><th>Natureza</th><th>Valor</th></tr></thead><tbody>{lista.map(m=><tr key={m.id}><td data-label="Movimentação"><b>{m.descricao}</b><small>{m.documento||m.grupo}</small></td><td data-label="Origem">{m.origem}</td><td data-label="Data">{m.data?fmtDate(m.data):"—"}</td><td data-label="Natureza"><span className={`obra-fin-status ${m.status}`}>{m.tipo==="receita"?"Receita reconhecida":m.tipo==="custo"?"Custo incorrido":m.tipo==="reducao"?"Redução de custo":m.tipo==="entrada"?"Entrada de caixa":"Saída de caixa"}</span></td><td data-label="Valor" className={["custo","saida"].includes(m.tipo)?"despesa":"receita"}>{["custo","saida"].includes(m.tipo)?"− ":"+ "}{fmt(m.valor)}</td></tr>)}</tbody></table>{!lista.length&&<div className="obra-fin-empty">Nenhuma movimentação encontrada neste filtro.</div>}</div>;

  return <div className="obra-financeiro">
    <header className="obra-fin-header"><div><p>Controle financeiro da obra</p><h2>{obra?.name||"Obra"}</h2><span>{textoFinanceiro}</span></div>{podeLancarDespesa&&<DesignSystemButton onClick={()=>{setErros({});tentativa.current=null;setDespForm({id:uid(),obraId,competencia:periodo,categoria:"material",descricao:"",valor:""});setDespModal(true);}}><Ic n="plus"/> Nova despesa</DesignSystemButton>}</header>
    <TabRow tabs={[["resumo","Resumo"],["dre","DRE por competência"],["caixa","Entradas e saídas"],["posicoes","Contas em aberto"],["movimentos","Rastreabilidade"],["orcado","Orçado × comprometido"]]} active={aba} onChange={setAba}/>
    <div className="obra-fin-controls"><label><span>Competência</span><StandardInput type="month" value={periodo} onChange={e=>setPeriodo(e.target.value)}/></label>{aba!=="resumo"&&aba!=="orcado"&&<label className="obra-fin-search"><span>Pesquisar</span><StandardInput value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Descrição, fornecedor ou categoria"/></label>}</div>
    {aba==="resumo"&&<><section className="obra-fin-summary">
      <div className="obra-fin-column"><h3>DRE do período</h3><Metric label="Receita reconhecida" value={receitaReconhecida} detail="Regime de competência" tone="positive"/><Metric label="Custos incorridos" value={custoIncorrido} detail="Documentos e apropriações" tone="negative"/><Metric label="Resultado por competência" value={resultadoCompetencia} detail={`Margem: ${dreMargin(dre.faturamento,dre.margemBruta)}`} tone={resultadoCompetencia>=0?"positive":"danger"}/></div>
      <div className="obra-fin-column"><h3>Posições</h3><Metric label="Contas a receber" value={dre.contasReceber} detail="Faturado ainda não recebido"/><Metric label="Contas a pagar" value={dre.contasPagar} detail="Obrigações ainda não liquidadas"/><Metric label="Comprometido" value={dre.comprometido} detail="Pedidos ainda não convertidos em custo"/><Metric label="Pago direto pelo cliente" value={dre.pagoPeloCliente||0} detail="Baixou obrigação sem passar pelo caixa da empresa"/></div>
      <div className="obra-fin-balance"><div><span>Saldo de caixa do período</span><strong className={saldo>=0?"positive":"negative"}>{fmt(saldo)}</strong><small>Entradas efetivas menos saídas efetivas</small></div><div className="obra-fin-balance-bar"><i style={{width:`${entradasCaixa/totalFluxo*100}%`}}/><b style={{width:`${saidasCaixa/totalFluxo*100}%`}}/></div><div className="obra-fin-legend"><span><i/>Entradas {fmt(entradasCaixa)}</span><span><i/>Saídas {fmt(saidasCaixa)}</span></div><div className="obra-fin-projection"><span>{dre.conference?.ok?"Conferência OK":`${contar(dre.conference?.errors?.length||0,"pendência","pendências")} de conferência`}</span><b>{fmt(dre.recebimentosNaoAlocados)} não alocado</b></div></div>
    </section></>}
    {["dre","caixa","movimentos"].includes(aba)&&<Tabela lista={listaAba}/>}
    {aba==="posicoes"&&<section className="obra-fin-summary"><div className="obra-fin-column"><h3>Contas a receber</h3><Metric label="Saldo" value={dre.contasReceber} detail="Medições menos recebimentos vinculados"/><Metric label="Recebimentos não alocados" value={dre.recebimentosNaoAlocados} detail="Entraram no caixa sem baixar documento"/></div><div className="obra-fin-column"><h3>Contas a pagar</h3><Metric label="Saldo" value={dre.contasPagar} detail="NFs e medições de terceiros menos pagamentos"/><Metric label="Pagamentos não alocados" value={dre.pagamentosNaoAlocados} detail="Saíram do caixa sem obrigação reconhecida"/></div><div className="obra-fin-column"><h3>Compromissos</h3><Metric label="Pedidos comprometidos" value={dre.comprometido} detail="Pedido aprovado menos documentos reconhecidos"/></div></section>}
    {aba==="orcado"&&<section className="obra-fin-budget"><div className="obra-fin-budget-kpis"><Metric label="Custo orçado" value={orcado} detail="Orçamento aprovado"/><Metric label="Custo realizado" value={realizadoCustos} detail={`${pct1(orcado?realizadoCustos/orcado*100:0)} consumido`} tone={realizadoCustos>orcado?"danger":"negative"}/><Metric label="Saldo do orçamento" value={orcado-realizadoCustos} detail="Disponível para executar" tone={orcado-realizadoCustos>=0?"positive":"danger"}/></div><div className="obra-fin-budget-progress"><div><span>Execução financeira</span><b>{orcado?Math.round(realizadoCustos/orcado*100):0}%</b></div><i><b style={{width:`${Math.min(100,orcado?realizadoCustos/orcado*100:0)}%`}}/></i></div><div className="obra-fin-categories"><h3>Custos realizados por categoria</h3>{categorias.map(([l,v])=><div key={l}><span>{l}</span><i><b style={{width:`${realizadoCustos?v/realizadoCustos*100:0}%`}}/></i><strong>{fmt(v)}</strong></div>)}{!categorias.length&&<em>Sem custos realizados nesta competência.</em>}</div></section>}
    <DesignSystemDialog open={podeLancarDespesa&&despModal} onOpenChange={setDespModal} title="Nova despesa da obra"><div style={{display:"grid",gap:"var(--arcd-space-2)"}}><DesignSystemInput label="Obra" value={obra?.name||""} onChange={()=>{}} disabled/><DesignSystemInput label="Descrição" required error={erros.descricao} value={despForm.descricao} onChange={e=>setDespForm(f=>({...f,descricao:e.target.value}))}/><DesignSystemSelect label="Categoria" value={despForm.categoria} onChange={e=>setDespForm(f=>({...f,categoria:e.target.value}))} options={categoriasDesp(data).map(c=>({value:c.v,label:c.l}))}/><DesignSystemInput label="Competência" type="month" value={despForm.competencia} onChange={e=>setDespForm(f=>({...f,competencia:e.target.value}))}/><DesignSystemInput label="Valor" required error={erros.valor} inputMode="decimal" value={despForm.valor} onChange={e=>setDespForm(f=>({...f,valor:e.target.value}))}/>
      {despForm.categoria==="material" && ["admin_only","fixed_labor_admin"].includes(obra?.contractType) && (
        <div>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-muted)",marginBottom:"var(--arcd-space-1)"}}>Este material entra na taxa de administração?</p>
          <EntraNaTaxa valor={despForm.contaAdmin!==false} onChange={v=>setDespForm(f=>({...f,contaAdmin:v}))}/>
        </div>
      )}
      <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><DesignSystemButton variant="ghost" onClick={()=>setDespModal(false)} style={{flex:1}}>Cancelar</DesignSystemButton><DesignSystemButton loading={expenseCommandPending} loadingLabel="Salvando…" onClick={salvarDespesa} style={{flex:1}}>Salvar despesa</DesignSystemButton></div></div></DesignSystemDialog>
  </div>;
}

export function DRE({data,showToast,currentUser=null,obraIdFixo="",dispatchCommand=null,update,reconciliationData=data}){
  return obraIdFixo?<><FinanceiroObraPainel data={data} showToast={showToast} currentUser={currentUser} obraId={obraIdFixo} dispatchCommand={dispatchCommand}/>
    <DreReconciliationManager key={obraIdFixo} data={reconciliationData} update={update} currentUser={currentUser} obraId={obraIdFixo}/>
  </>:<DRELegado data={data} showToast={showToast} currentUser={currentUser} update={update} dispatchCommand={dispatchCommand}/>;
}

function DRELegado({ data, showToast, currentUser=null, dispatchCommand=null, update }) {
  const podeLancarDespesa=Boolean(dispatchCommand)&&PROJECT_EXPENSE_ROLES.includes(currentUser?.role);
  const {isDesktop}=useBreakpoint();
  const dreControls=useRef(null);
  const {intent,navigate}=useWorkflow();
  const useSessionState=(key,initial)=>useWorkspaceState("dre",key,initial);
  useWorkspaceScroll("dre");
  const now   = new Date();
  const [year,  setYear]   = useSessionState("year",now.getFullYear());
  const [month, setMonth]  = useSessionState("month",now.getMonth());
  const [periodoDRE,setPeriodoDRE] = useSessionState("periodoDRE","mes");
  const [view,  setView]   = useSessionState("view","consolidado"); // "consolidado" | "obra" | "historico"
  const [selObra, setSelObra] = useSessionState("selObra",data.obras[0]?.id||"");
  // Consolidado e evolução são da empresa; em "Por obra" a obra vem de Obra em análise
  // e o topo mostra só o nome dela.
  useWorkContextScreen(view==="obra"&&selObra?{mode:"locked",obraId:selObra,allowAll:false}:{mode:"company"});
  useEffect(()=>{
    if(intent?.tabId!=="dre"||intent.action==="resume")return;
    const scope=normalizeWorkflowScope(intent.scope,currentUser);
    if(scope.year!=null)setYear(scope.year);
    if(scope.month!=null)setMonth(scope.month);
    if(intent.linked!==false)setPeriodoDRE(scope.period);
    if(scope.obraId){if(scope.obraId!==selObra||intent.linked!==false)setView("obra");setSelObra(scope.obraId);}
    else if(intent.linked!==false)setView("consolidado");
  },[intent?.sequence]);
  useRememberWorkflowScope("dre",{obraId:view==="obra"?selObra:"",year,month,period:periodoDRE});
  const [despModal, setDespModal] = useState(false);
  const [expenseCommandPending,setExpenseCommandPending]=useState(false);
  const [tentados,setErros]=useState({});
  const [despForm,  setDespForm]  = useState({ obraId:"", competencia:"", categoria:"material", descricao:"", valor:"" });
  const tentativa=useRef(null);
  // O aviso some assim que o campo fica certo, sem esperar outra tentativa de salvar.
  const erros=Object.fromEntries(Object.entries(tentados).filter(([campo])=>errosDaDespesa(despForm)[campo]));
  const [detalheNormal, setDetalheKpi] = useState("");
  const [origemCusto,setOrigemCusto]=useState(null);
  const custoDaOrigem=origemCusto&&view==="obra"&&periodoDRE==="mes"&&origemCusto.obraId===selObra&&
    origemCusto.year===year&&origemCusto.month===month?origemCusto:null;
  const detalheKpi=custoDaOrigem?"custos":detalheNormal;
  useEffect(()=>{
    if(intent?.tabId!=="dre"||!podeAcessarAba(currentUser,"dre"))return;
    const scope=normalizeWorkflowScope(intent.scope,currentUser);
    if(intent.action==="review-purchase-dre"){
      const ids=new Set((data.notasFiscais||[]).filter(note=>activeFinancialRecord(note)&&
        intent.record?.invoiceIds?.includes(String(note.id))).map(note=>String(note.id)));
      if(ids.size)setOrigemCusto({...scope,ids,type:"nota_fiscal"});
    }
    if(intent.action==="review-service-dre"&&scope.obraId&&intent.record?.measurementId&&podeAcessarAba(currentUser,"terc")){
      const id=String(intent.record.measurementId);
      const measurement=(data.medicoesTerc||[]).find(item=>String(item.id)===id&&item.obraId===scope.obraId);
      if(measurement)setOrigemCusto({...scope,ids:new Set([id]),type:"medicao_terceiro"});
    }
  },[intent?.sequence]);
  const [filtroDetalhe, setFiltroDetalhe] = useSessionState("filtroDetalhe",{ busca:"", categoria:"todos", obra:"todas", ordem:"data_desc" });
  const [avaliacaoCFOObra,setAvaliacaoCFOObra]=useState(null);
  const [avaliandoCFOObra,setAvaliandoCFOObra]=useState(false);
  const [respostaDRE,setRespostaDRE]=useState(null);
  const [tentativaDRE,setTentativaDRE]=useState(0);
  const pedidoCFO=useRef(0);
  const DF = k => v => setDespForm(f=>({...f,[k]:v}));

  const obraFinanceiraId = selObra;
  const consultaDRE=useMemo(()=>({year,month,period:periodoDRE,obraId:obraFinanceiraId}),[year,month,periodoDRE,obraFinanceiraId,data,tentativaDRE]);
  const respostaAtual=respostaDRE?.consulta===consultaDRE?respostaDRE:null;
  const razaoDRE=respostaAtual||{};
  const carregandoObra=view==="obra"&&Boolean(obraFinanceiraId)&&!respostaAtual;
  const relatorioObra=razaoDRE.obra;
  const razaoObraDisponivel=["canonical_ledger","closed_snapshot"].includes(relatorioObra?.source)
    &&["faturamento","recebido","totalCustos","lucroBruto"].every(campo=>Number.isFinite(relatorioObra.current?.[campo]));
  const exibirAvisoCalculoLocal=view==="obra"&&Boolean(obraFinanceiraId)&&Boolean(respostaAtual)&&!razaoObraDisponivel;
  // O consolidado calculado aqui também se identifica: sem o servidor, não é o demonstrativo do razão.
  const consolidadoLocal=view!=="obra"&&Boolean(respostaAtual)&&!(razaoDRE.consolidado?.source==="canonical_ledger"&&razaoDRE.consolidado.current);
  const bloquearPdfObra=view==="obra"&&!razaoObraDisponivel;
  const dreLegado = useMemo(()=>calcDREConsolidado(data,year,month,periodoDRE), [data,year,month,periodoDRE]);
  const dreObraLegado = useMemo(()=>calcDREObra(data,obraFinanceiraId,year,month,periodoDRE), [data,obraFinanceiraId,year,month,periodoDRE]);
  useEffect(()=>{
    let ativo=true;
    Promise.allSettled([
      consultarDreCanonico({...consultaDRE,obraId:""}),
      consultaDRE.obraId?consultarDreCanonico(consultaDRE):Promise.resolve(null),
    ]).then(([consolidado,obra])=>{
      if(!ativo)return;
      setRespostaDRE({
        consulta:consultaDRE,
        consolidado:consolidado.value?.status===200?consolidado.value:null,
        obra:obra.value?.status===200?obra.value:null,
      });
    });
    return()=>{ativo=false;};
  },[consultaDRE]);
  // FIN-002 já provou a igualdade em produção. A fonte visual do DRE passa a
  // ser o evento canônico; o cálculo legado fica somente como complemento de
  // detalhes que ainda não possuem projeção própria, não como indicador.
  const aplicarRazao=(legado,relatorio)=>relatorio?.source==="canonical_ledger"&&relatorio.current
    ? {...legado,...relatorio.current,fonteFinanceira:"razao_canonico"} : legado;
  const dre = useMemo(()=>aplicarRazao(dreLegado,razaoDRE.consolidado),[dreLegado,razaoDRE.consolidado]);
  const [dreWorkSearch,setDreWorkSearch]=useSessionState('workSearch','');
  const dreWorksPage=useRecordPage('dre',dre.obras.filter(o=>String(o.obra?.name||'').toLocaleLowerCase('pt-BR').includes(dreWorkSearch.trim().toLocaleLowerCase('pt-BR'))),JSON.stringify([year,month,periodoDRE,dreWorkSearch]));
  const dreObra = useMemo(()=>razaoObraDisponivel
    ? {...dreObraLegado,...relatorioObra.current,fonteFinanceira:"razao_canonico"}
    : dreObraLegado,[dreObraLegado,relatorioObra,razaoObraDisponivel]);
  // A visão selecionada é a única fonte dos cards, do período e do extrato.
  // Antes, apenas o demonstrativo inferior mudava para a obra; os KPIs
  // permaneciam presos ao consolidado.
  const dreResumo=view==="obra"?dreObra:dre;
  const hist  = useMemo(()=>calcDREHistorico(data,year,month,6).map((linha,index)=>
    razaoDRE.consolidado?.source==="canonical_ledger"&&razaoDRE.consolidado.history?.[index]
      ? {...linha,...razaoDRE.consolidado.history[index],fonteFinanceira:"razao_canonico"} : linha
  ), [data,year,month,razaoDRE.consolidado]);
  const histObra=useMemo(()=>Array.from({length:6},(_,i)=>{
    const d=new Date(year,month-5+i,1);
    const base=calcDREObra(data,obraFinanceiraId,d.getFullYear(),d.getMonth(),"mes");
    const linha=razaoDRE.obra?.source==="canonical_ledger"&&razaoDRE.obra.history?.[i]
      ? {...base,...razaoDRE.obra.history[i]} : base;
    return {mes:`${monthName(d.getMonth())}/${String(d.getFullYear()).slice(2)}`,faturamento:linha.faturamento,
      recebido:linha.recebido,custos:linha.totalCustos,maoDeObra:linha.moData.laborCost+linha.moData.benefitCost,
      lucro:linha.lucroBruto,margem:linha.margemBruta};
  }),[data,obraFinanceiraId,year,month,razaoDRE.obra]);
  const equipeObra=useMemo(()=>{
    const ids=new Set();
    (data.employees||[]).forEach(emp=>(dreObra.days||[]).forEach(dia=>{
      const reg=data.attendance?.[emp.id]?.[dia];
      const obraDia=resolveEmployeeAttendanceObraId({data,employee:emp,date:dia,record:reg});
      if(obraDia===obraFinanceiraId&&["P","M"].includes(attStatus(data,emp.id,dia)))ids.add(emp.id);
    }));
    const homemDias=(data.employees||[]).reduce((s,emp)=>s+(dreObra.days||[]).reduce((sd,dia)=>{
      const reg=data.attendance?.[emp.id]?.[dia],obraDia=resolveEmployeeAttendanceObraId({data,employee:emp,date:dia,record:reg});
      if(obraDia!==obraFinanceiraId)return sd;
      const st=attStatus(data,emp.id,dia);return sd+(st==="P"?1:st==="M"?0.5:0);
    },0),0);
    return {pessoas:ids.size,homemDias};
  },[data,dreObra.days,obraFinanceiraId]);

  const years = Array.from({length:4},(_,i)=>now.getFullYear()-2+i).map(y=>({v:String(y),l:String(y)}));
  const mudarMes=passo=>{const d=new Date(year,month+passo,1);setYear(d.getFullYear());setMonth(d.getMonth());};
  const period = `${periodoDRE==="q1"?"1ª quinzena (06–20) · ":periodoDRE==="q2"?"2ª quinzena (21–05) · ":""}${fullMonth(month)} ${year}`;

  useEffect(()=>{
    setAvaliacaoCFOObra(null);
    setAvaliandoCFOObra(false);
    return()=>{pedidoCFO.current+=1;};
  },[consultaDRE]);
  useEffect(()=>{setDetalheKpi("");},[consultaDRE,view]);

  const analisarObraComoCFO=async()=>{
    const pedido=++pedidoCFO.current;
    setAvaliandoCFOObra(true);
    try{
      const obra=dreObra.obra||{};
      const contexto={modulo:"dre",escopo:"obra",periodo:period,obra:{id:obra.id,nome:obra.name,status:obra.status,
        contrato:Number(obra.contractValue||0),receitaReconhecida:dreObra.faturamento,entradasCaixa:dreObra.entradasCaixa,
        recebimentosDeClientes:dreObra.recebido,contasReceber:dreObra.contasReceber,
        custosIncorridos:dreObra.totalCustos,saidasCaixa:dreObra.saidasCaixa,contasPagar:dreObra.contasPagar,
        comprometido:dreObra.comprometido,recebimentosNaoAlocados:dreObra.recebimentosNaoAlocados,
        pagamentosNaoAlocados:dreObra.pagamentosNaoAlocados,lucro:dreObra.lucroBruto,margem:dreObra.margemBruta,
        saldoCaixa:dreObra.saldoCaixa,maoDeObra:dreObra.moData.laborCost,beneficios:dreObra.moData.benefitCost,
        terceiros:dreObra.tercCost,outrasDespesas:dreObra.outrasTotal,equipamentos:dreObra.equipCost,
        equipe:equipeObra,backlog:dreObra.backlog,pctFaturado:dreObra.pctFaturado,pctRecebido:dreObra.pctRecebido},
        historicoMensal:histObra};
      const prompt=`Você é o CFO da empresa e deve emitir uma Avaliação do CFO sobre uma única obra. Retorne SOMENTE JSON válido:
{"veredicto":"saudavel|atencao|critico","avaliacao":"4 a 6 frases com o diagnóstico executivo","maoDeObra":{"veredicto":"adequada|revisar|inconclusivo","analise":"avalie custo, pessoas e homem-dias sem inventar produtividade física","evidencias":["números recebidos"],"decisao":"ação objetiva"},"historico":{"leitura":"evolução mês a mês","melhorMes":"mês e motivo numérico","piorMes":"mês e motivo numérico","tendencia":"melhora|estavel|piora|inconclusiva"},"decisoes":[{"prioridade":1,"acao":"decisão","impactoEsperado":"efeito financeiro sem inventar valor","prazo":"Hoje|7 dias|30 dias","indicador":"métrica"}],"riscos":["com evidência"],"dadosFaltantes":["o que impede conclusão"],"conclusao":"veredicto final direto"}.
Regras: diferencie faturamento de recebimento; não conclua excesso de pessoas apenas pelo número do efetivo; use custo de MO, homem-dias, faturamento, margem e histórico. Se não houver produção física ou planejamento, declare que a produtividade é inconclusiva e recomende qual dado acompanhar.`;
      const resposta=await chamarIA({modulo:"dre",prompt,contexto});
      if(pedido!==pedidoCFO.current)return;
      if(!resposta.ok)throw new Error(resposta.error||"O Gemini não respondeu.");
      setAvaliacaoCFOObra({...jsonDaRespostaIA(resposta.reply||resposta.answer),geradoEm:new Date().toISOString()});
      showToast("Avaliação do CFO gerada para a obra.");
    }catch(error){if(pedido===pedidoCFO.current)showToast(error.message||"Não foi possível gerar a avaliação do CFO.","error");}
    finally{if(pedido===pedidoCFO.current)setAvaliandoCFOObra(false);}
  };

  const movimentosDRE = useMemo(() => {
    const porId=new Map((data.obras||[]).map(obra=>[obra.id,obra.name]));
    const filters={
      ...(view==="obra"?{obraId:obraFinanceiraId}:{}),
      startDate:dreResumo.per0,endDate:dreResumo.perF,
      ...(periodoDRE==="mes"?{competence:dreResumo.ym}:{}),
    };
    return selectFinancialMovements(dreResumo.ledger,filters)
      .filter(item=>["revenue","cost","cash_in"].includes(item.natureza)||custoDaOrigem&&item.natureza==="cost_reversal")
      .map(item=>({
        ...item,obra:porId.get(item.obraId)||"Empresa",
        categoria:rotuloCategoria(data,item.categoria),
        natureza:item.natureza==="revenue"?"faturamento":item.natureza==="cash_in"?"recebido":"custo",
        valor:item.natureza==="cost_reversal"?-item.valor:item.valor,
      }));
  }, [data,periodoDRE,view,obraFinanceiraId,dreResumo,custoDaOrigem]);

  const movimentosDetalhe = useMemo(() => {
    const permitidos = detalheKpi==="faturamento" ? ["faturamento"]
      : detalheKpi==="recebido" ? ["recebido"]
      : detalheKpi==="custos" ? ["custo"] : ["faturamento","custo"];
    const busca=filtroDetalhe.busca.trim().toLocaleLowerCase("pt-BR");
    const fator = detalheKpi==="lucro" ? (x=>x.natureza==="custo"?-1:1) : (()=>1);
    return movimentosDRE.filter(x=>
      permitidos.includes(x.natureza) && (custoDaOrigem
      ? x.origem===custoDaOrigem.type&&custoDaOrigem.ids.has(String(x.sourceId))
      : (filtroDetalhe.categoria==="todos"||x.categoria===filtroDetalhe.categoria) &&
      (filtroDetalhe.obra==="todas"||x.obraId===filtroDetalhe.obra) &&
      (!busca||`${x.descricao} ${x.obra} ${x.documento}`.toLocaleLowerCase("pt-BR").includes(busca)))
    ).map(x=>({...x,valorExibido:x.valor*fator(x)})).sort((a,b)=>{
      if(filtroDetalhe.ordem==="valor_desc") return Math.abs(b.valorExibido)-Math.abs(a.valorExibido);
      if(filtroDetalhe.ordem==="valor_asc") return Math.abs(a.valorExibido)-Math.abs(b.valorExibido);
      return filtroDetalhe.ordem==="data_asc" ? a.data.localeCompare(b.data) : b.data.localeCompare(a.data);
    });
  },[movimentosDRE,detalheKpi,filtroDetalhe,custoDaOrigem]);

  const saveDesp = async() => {
    if(!podeLancarDespesa||expenseCommandPending||recusarDespesa(despForm,setErros))return;
    const idempotencyKey=chaveDaTentativa(tentativa,`project-expense-create-${despForm.id}`,despForm);
    setExpenseCommandPending(true);
    try {
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
        idempotencyKey,
        expectedVersion:0,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{expense:despForm},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a despesa.");
      setDespModal(false);
      showToast("Despesa registrada.");
    } catch (error) {
      showToast(error.message||"Não foi possível registrar a despesa.","error");
    } finally {
      setExpenseCommandPending(false);
    }
  };

  const delDesp = async despesa => {
    const {id}=despesa;
    if(!podeLancarDespesa||expenseCommandPending)return;
    const motivo=await pedirMotivo({
      title:"Cancelar esta despesa?",
      description:`${despesa.descricao||rotuloCategoria(data,despesa.categoria)} · ${fmt(despesa.valor)} · ${data.obras.find(o=>o.id===despesa.obraId)?.name||"sem obra"}\nEla sai do DRE e continua guardada no histórico com o motivo.`,
      confirmLabel:"Cancelar despesa",
    });
    if(!motivo)return;
    setExpenseCommandPending(true);
    try {
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.outrasDesp||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CANCELLED,
          idempotencyKey:`project-expense-cancel-${id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{expenseId:id,reason:motivo},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o cancelamento.");
      showToast("Despesa cancelada e preservada para auditoria.");
    } catch (error) {
      showToast(error.message || "Não foi possível cancelar a despesa.", "error");
    } finally {
      setExpenseCommandPending(false);
    }
  };

  //  Linha DRE reutilizável
  // Valores em coluna única: o recuo da direita é fixo (antes era indent*12 e ficava zero nas linhas de total).
  // Cor só para desvio: negativo em vermelho; o resto neutro. A cor da categoria não pinta mais o número.
  const DRERow = ({label,value,bold=false,indent=0,pct=null,marginBase=null}) => { const tom=Number(value)<0?C.red:C.text; return (
    <div style={{
      display:"flex",justifyContent:"space-between",alignItems:"center",
      padding:`${bold?"8px":"5px"} 12px 5px ${12+indent*12}px`,
      borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,
      background:bold?"var(--arcd-surface-subtle)":"transparent",
    }}>
      <p style={{fontSize:"var(--arcd-type-body)",color:bold?"var(--arcd-text-primary)":"var(--arcd-text-secondary)",fontWeight:bold?600:400}}>{label}</p>
      <div style={{textAlign:"right",flexShrink:0,fontVariantNumeric:"tabular-nums"}}>
        <p style={{fontSize:bold?"var(--arcd-type-card-title)":"var(--arcd-type-body)",color:tom,fontWeight:600}}>{fmt(value)}</p>
        {(pct!==null||marginBase!==null)&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>{marginBase===null?pct1(pct):marginBase>0?textoMargem(marginBase,pct):"Margem —"}</p>}
      </div>
    </div>
  ); };
  const DRESection = ({title}) => (
    <div style={{background:"var(--arcd-surface-muted)",padding:"var(--arcd-space-1) var(--arcd-space-3)",marginTop:"var(--arcd-space-1)"}}>
      <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>{title}</p>
    </div>
  );
  // Linha de referência: informa a origem do desembolso e não entra na soma.
  const DREReferenceRow = ({label,value}) => (
    <div style={{padding:"var(--arcd-space-1) var(--arcd-space-3) var(--arcd-space-1) var(--arcd-space-6)",display:"flex",justifyContent:"space-between",alignItems:"center",opacity:.75}}>
      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontStyle:"italic"}}>{label}</p>
      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontWeight:600}}>{fmt(value)}</p>
    </div>
  );
  const DRESeparator = () => <div style={{height:1,background:`linear-gradient(90deg,transparent,${C.line},transparent)`,margin:"var(--arcd-space-1) 0"}}/>;

  const acoesDespesa = despesa => podeLancarDespesa&&<RecordMore label={`Mais ações da despesa ${despesa.descricao||rotuloCategoria(data,despesa.categoria)}`}>
    <DesignSystemButton variant="destructive" disabled={expenseCommandPending} onClick={()=>delDesp(despesa)}>Cancelar despesa</DesignSystemButton>
  </RecordMore>;

  //  DRE de uma obra (card)
  const renderObraDRE = d => {
    if(!d.obra) return null;
    return (
      <div key={d.obra.id} className="mrc-box">
        {/* Header obra */}
        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
          <div>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-card-title)"}}>{d.obra.name}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
              <span data-dre-contract>{rotuloContrato(d.obra.contractType)}</span>
              {d.obra.contractValue>0&&` · ${fmt(d.obra.contractValue)}`}
              {d.pctAvanco>0&&` · ${d.pctAvanco}% executado`}
            </p>
            <p data-dre-cost-composition style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{composicaoCustos(d)}</p>
          </div>
          <div style={{textAlign:"right",flexShrink:0}}>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600}}>Lucro bruto</p>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-section-title)",color:d.lucroBruto<0?C.red:C.text}}>{fmt(d.lucroBruto)}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{textoMargem(d.faturamento,d.margemBruta)}</p>
          </div>
        </div>

        {/* DRE */}
        <div style={{padding:"var(--arcd-space-2) 0"}}>
          <DRESection title="Receitas"/>
          <DRERow label="Faturamento emitido" value={d.faturamento} bold/>
          <DRESection title="Custos diretos"/>
          {dreCostLines(d).map(linha=><Fragment key={linha.key}>
            <DRERow label={linha.key==="laborCost"?`${linha.label} · ${d.days?.length||0} dias no período`:linha.label} value={linha.display} indent={1}/>
            {linha.key==="tercCost"&&d.tercPago>0&&<DREReferenceRow label="↳ já pago em caixa (referência, não afeta a margem desta obra)" value={d.tercPago}/>}
          </Fragment>)}
          <DRERow label="Total de custos" value={d.totalCustos} bold/>
          {dreReferenceLines(d).map(linha=><DREReferenceRow key={linha.key} label={linha.label} value={linha.value}/>)}

          <DRESeparator/>
          <DRERow label="Lucro bruto" value={d.lucroBruto} bold pct={d.margemBruta} marginBase={d.faturamento}/>
          <DRESection title="Caixa do período"/>
          <DRERow label="Recebido em caixa" value={d.recebido}/>
          <DRERow label="A receber (saldo até a data)" value={d.aReceber}/>
          <DRERow label="Saldo de caixa" value={d.saldoCaixa} bold pct={d.margemCaixa} marginBase={d.recebido}/>

          {d.obra.contractValue>0&&(<>
            <DRESection title="Posição do contrato (acumulado)"/>
            <DRERow label="Contrato total"    value={d.contratoTotal}/>
            <DRERow label="Faturado acumulado" value={d.faturadoAcum}  pct={d.pctFaturado}/>
            <DRERow label="Recebido acumulado" value={d.recebidoAcum} pct={d.pctRecebido}/>
            <DRERow label="A receber (acum.)"  value={d.aReceberAcum}/>
            <DRERow label="Saldo do contrato a faturar"  value={d.backlog}/>
            {/* Barra de progresso do contrato */}
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3) var(--arcd-space-1)"}}>
              <div style={{height:5,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden",marginBottom:"var(--arcd-space-half)"}}>
                <div style={{height:"100%",width:`${Math.min(d.pctFaturado,100)}%`,background:C.blue,borderRadius:"var(--arcd-radius-pill)"}}/>
              </div>
              <div style={{height:3,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}>
                <div style={{height:"100%",width:`${Math.min(d.pctRecebido,100)}%`,background:C.green,borderRadius:"var(--arcd-radius-pill)"}}/>
              </div>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Faturado {Math.round(d.pctFaturado)}% · Recebido {Math.round(d.pctRecebido)}%</p>
            </div>
          </>)}

          {/* Outras despesas detalhadas */}
          {d.outrasDesp.length>0&&(
            <div style={{padding:"var(--arcd-space-1) var(--arcd-space-3) var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600,marginBottom:"var(--arcd-space-1)"}}>Detalhe das outras despesas</p>
              {d.outrasDesp.map(x=>(
                <div key={x.id} style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",padding:"var(--arcd-space-half) 0"}}>
                  <span>{x.descricao||x.categoria} <span style={{color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-caption)"}}>({fmtDateFull(x.competencia+"-01")})</span></span>
                  <div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                    <span style={{fontWeight:600}}>{fmt(x.valor)}</span>
                    {acoesDespesa(x)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  //  PDF do DRE
  const gerarPDF = () => {
    if(bloquearPdfObra)return;
    const isConsolidado = view==="consolidado"||view==="historico";
    const resumoPdf = isConsolidado ? dre : dreObra;
    const titulo = isConsolidado ? `DRE Consolidado - ${period}` : `DRE ${dreObra.obra?.name||""} - ${period}`;

    const dreTableRows = (obj,cashBase) => {
      const receitas=dreRevenueLines(obj);
      const composicao=receitas.length>1||receitas[0]?.key!=="faturamento";
      return `
      <tr class="sec"><td colspan="2">RECEITAS</td></tr>
      <tr class="entry"><td>${composicao?"Faturamento total":"Faturamento emitido (medições)"}</td><td class="val pos">${fmt(obj.faturamento)}</td></tr>
      ${composicao?receitas.map(linha=>`<tr class="entry sub"><td>&nbsp;&nbsp;${escapeHtml(linha.label)}</td><td class="val">${fmt(linha.value)}</td></tr>`).join(""):""}
      <tr class="entry sub"><td>&nbsp;&nbsp;Recebido em caixa</td><td class="val">${fmt(obj.recebido||0)}</td></tr>
      <tr class="entry sub"><td>&nbsp;&nbsp;A receber</td><td class="val warn">${fmt(obj.aReceber||0)}</td></tr>
      <tr class="sec"><td colspan="2">Custos diretos</td></tr>
      ${dreCostLines(obj).map(linha=>`<tr class="entry"><td>${escapeHtml(linha.label)}</td><td class="val neg">${fmt(linha.display)}</td></tr>`).join("")}
      ${dreReferenceLines(obj).map(linha=>`<tr class="entry sub"><td>&nbsp;&nbsp;${escapeHtml(linha.label)}</td><td class="val">${fmt(linha.value)}</td></tr>`).join("")}
      <tr class="subtotal"><td>Total de custos</td><td class="val neg">${fmt(obj.totalCustos||0)}</td></tr>
      <tr class="result ${(obj.lucroBruto||0)>=0?"pos":"neg"}">
        <td><strong>Lucro bruto</strong></td>
        <td class="val"><strong>${fmt(obj.lucroBruto||0)} (${dreMargin(obj.faturamento,obj.margemBruta)})</strong></td>
      </tr>
      <tr class="result ${(obj.saldoCaixa||0)>=0?"caixa":"neg"}">
        <td>Saldo de caixa</td>
        <td class="val">${fmt(obj.saldoCaixa||0)} (${dreMargin(cashBase,obj.margemCaixa)})</td>
      </tr>`;
    };

    const obrasSect = isConsolidado ? dre.obras.map(o=>`
      <h3 style="font-size:13px;margin:18px 0 6px;border-bottom:1px solid var(--arcd-print-border-default);padding-bottom:4px">${escapeHtml(o.obra?.name||"")}</h3>
      <table class="dre-table"><tbody>${dreTableRows(o, o.recebido)}</tbody></table>`).join("") : "";

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>${escapeHtml(titulo)}</title>
<style>
${printPaletteCss()}
*{box-sizing:border-box;margin:0;padding:0}
body{color:var(--arcd-print-text-primary);background:var(--arcd-print-surface);padding:28px;font-size:11px}
.print-btn{position:fixed;top:10px;right:10px;background:var(--mrc-navy);color:var(--mrc-gold);border:none;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer}
.page-header{display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:3px solid var(--arcd-print-text-primary);margin-bottom:20px}
.logo-box{background:var(--mrc-navy);color:var(--mrc-gold);padding:10px 16px;font-size:18px;font-weight:900;letter-spacing:2px;flex-shrink:0}
.company h1{font-size:16px;font-weight:900}.company p{font-size:10px;color:var(--arcd-print-text-secondary);margin-top:2px}
.period{font-size:18px;font-weight:900;text-align:right;flex:1}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0;page-break-inside:avoid}
.kpi{border:1px solid var(--arcd-print-border-default);padding:10px 12px;border-top:3px solid var(--arcd-print-text-secondary)}
.kpi.green{border-top-color:var(--arcd-print-success-text)}.kpi.blue{border-top-color:var(--arcd-print-info-text)}.kpi.red{border-top-color:var(--arcd-print-danger-text)}
.kpi-l{font-size:9px;font-weight:700;text-transform:uppercase;color:var(--arcd-print-text-secondary);letter-spacing:.5px}
.kpi-v{font-size:16px;font-weight:900;margin-top:4px}
.dre-table{width:100%;border-collapse:collapse;margin:10px 0}
.dre-table td{padding:5px 8px;border-bottom:1px solid var(--arcd-print-border-subtle);font-size:11px}
.dre-table td.val{text-align:right;font-weight:700;min-width:120px}
.dre-table .pos{color:var(--arcd-print-success-text)}.dre-table .neg{color:var(--arcd-print-danger-text)}.dre-table .warn{color:var(--arcd-print-warning-text)}.dre-table .caixa{color:var(--arcd-print-info-text)}
.dre-table .sec td{background:var(--arcd-print-surface-muted);font-weight:700;font-size:9px;text-transform:uppercase;letter-spacing:.7px;color:var(--arcd-print-text-secondary);padding:4px 8px}
.dre-table .sub td{color:var(--arcd-print-text-secondary);font-style:italic}
.dre-table .subtotal td{font-weight:900;background:color-mix(in srgb,var(--arcd-print-danger-text) 6%,var(--arcd-print-surface));border-top:2px solid color-mix(in srgb,var(--arcd-print-danger-text) 40%,var(--arcd-print-surface))}
.dre-table .result td{font-size:13px;font-weight:900;border-top:2px solid var(--arcd-print-text-primary)}
.dre-table .result.pos td{color:var(--arcd-print-success-text)}.dre-table .result.neg td{color:var(--arcd-print-danger-text)}.dre-table .result.caixa td{color:var(--arcd-print-info-text)}
h2{font-size:14px;font-weight:900;margin:20px 0 8px;text-transform:uppercase;letter-spacing:.8px;border-bottom:1.5px solid var(--arcd-print-text-primary);padding-bottom:5px}
h3{font-size:12px;font-weight:900;color:var(--arcd-print-info-text)}
.footer{margin-top:28px;text-align:center;font-size:9px;color:var(--arcd-print-text-secondary);border-top:1px solid var(--arcd-print-border-subtle);padding-top:8px}
@media print{.print-btn{display:none!important}}
</style></head>
<body>
<button class="print-btn" onclick="window.print()"> Imprimir / PDF</button>
<div class="page-header">
  <div class="logo-box">MARCELL</div>
  <div class="company">
    <h1>${escapeHtml(data.config.companyName||"MARCELL")}</h1>
    ${data.config.cnpj?`<p>CNPJ: ${escapeHtml(data.config.cnpj)}</p>`:""}
    <p>DRE Gerencial - Demonstrativo de Resultado</p>
  </div>
  <div class="period">${escapeHtml(titulo.split("-").pop())}</div>
</div>

<div class="kpis">
  <div class="kpi green"><p class="kpi-l">Faturamento</p><p class="kpi-v">${fmt(resumoPdf.faturamento)}</p></div>
  <div class="kpi blue"><p class="kpi-l">Recebido</p><p class="kpi-v">${fmt(resumoPdf.recebido)}</p></div>
  <div class="kpi red"><p class="kpi-l">Total de custos</p><p class="kpi-v">${fmt(resumoPdf.totalCustos)}</p></div>
  <div class="kpi ${resumoPdf.lucroBruto>=0?"green":"red"}"><p class="kpi-l">Lucro bruto</p><p class="kpi-v">${fmt(resumoPdf.lucroBruto)}</p></div>
</div>

<h2>${isConsolidado?"DRE consolidado":"DRE · "+escapeHtml(dreObra.obra?.name||"")}</h2>
<table class="dre-table"><tbody>${dreTableRows(resumoPdf, isConsolidado?resumoPdf.entradasCaixa:resumoPdf.recebido)}</tbody></table>

${isConsolidado&&dre.obras.length>1?`<h2>Detalhamento por Obra</h2>${obrasSect}`:""}

<div class="footer">Gerado por MARCELL · ${new Date().toLocaleString("pt-BR")}</div>
</body></html>`;
    openReportPreview(html);
  };

  //  Excel do DRE
  const [gerandoXLS,setGerandoXLS]=useState(false);
  const exportXLS = async () => {
    if(gerandoXLS)return;
    setGerandoXLS(true);
    try{
    await carregarXLSX();
    const wb = XLSX.utils.book_new();
    const dreRows = (obj,cashBase) => [
      ["RECEITAS"],
      ["Faturamento total",   obj.faturamento],
      ...dreRevenueLines(obj).filter(linha=>linha.key!=="faturamento").map(linha=>[`  ${linha.label}`, linha.value]),
      ["Recebido em caixa",   obj.recebido||0],
      ["A receber",           obj.aReceber||0],
      ["CUSTOS DIRETOS"],
      ...dreCostLines(obj).map(linha=>[linha.label, linha.display]),
      ["Total Custos",        obj.totalCustos||0],
      ...dreReferenceLines(obj).map(linha=>[linha.label, linha.value]),
      ["Lucro bruto",         obj.lucroBruto||0],
      ["Margem Bruta %",      dreMargin(obj.faturamento,obj.margemBruta)],
      ["Saldo de caixa",      obj.saldoCaixa||0],
      ["Margem de Caixa %",   dreMargin(cashBase,obj.margemCaixa)],
    ];
    const ws1=XLSX.utils.aoa_to_sheet([[`DRE Consolidado - ${period}`],[],["Linha","Valor"],...dreRows(dre,dre.entradasCaixa)]);
    ws1["!cols"]=[30,14].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,ws1,"DRE Consolidado");

    // Uma aba por obra
    dre.obras.forEach(o=>{
      if(!o.obra) return;
      const ws=XLSX.utils.aoa_to_sheet([[`DRE - ${o.obra.name} - ${period}`],[],["Linha","Valor"],...dreRows(o,o.recebido)]);
      ws["!cols"]=[30,14].map(w=>({wch:w}));
      XLSX.utils.book_append_sheet(wb,ws,(o.obra.name||"Obra").slice(0,30));
    });

    // Histórico
    const histHeader=["Mês","Faturamento","Recebido","Custos","Lucro bruto","Margem %"];
    const histBody=hist.map(h=>[h.mes,h.faturamento,h.recebido,h.totalCustos,h.lucroBruto,dreMargin(h.faturamento,h.margemBruta)]);
    const wsH=XLSX.utils.aoa_to_sheet([["Histórico 6 meses"],[],histHeader,...histBody]);
    wsH["!cols"]=[14,14,12,12,14,10].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,wsH,"Histórico");

    await XLSX.writeFile(wb,`arcd-dre-${year}-${String(month+1).padStart(2,"0")}.xlsx`);
    showToast("Excel do DRE gerado.");
    }catch{showToast("Não foi possível gerar o Excel do DRE. Tente de novo.","error");}
    finally{setGerandoXLS(false);}
  };

  //  RENDER
  const mudarVisaoDRE = (proximaVisao) => {
    setView(proximaVisao);
    if (proximaVisao === "historico") setPeriodoDRE("mes");
  };
  const dreViews=[
    {v:"consolidado",l:"Consolidado"},
    {v:"obra",l:"Por obra"},
    {v:"historico",l:"Evolução mensal"},
  ];
  const dreWorkSelector=<Sel label="Obra em análise" value={selObra} onChange={setSelObra} options={data.obras.map(o=>({v:o.id,l:o.name}))}/>;
  const filtrandoDetalhe=!custoDaOrigem&&Boolean(filtroDetalhe.busca.trim()||filtroDetalhe.categoria!=="todos"||filtroDetalhe.obra!=="todas");
  const despesasVisiveis=(data.outrasDesp||[]).filter(d=>
    d.competencia===`${year}-${String(month+1).padStart(2,"0")}`&&
    (view!=="obra"||d.obraId===obraFinanceiraId));

  return (
    <div className="anim dre-page" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>

      <PageHero
        eyebrow="Demonstrativo gerencial"
        title="DRE obras"
        actions={<>
          <Btn onClick={gerarPDF} disabled={bloquearPdfObra} disabledReason="O PDF espera o DRE desta obra carregar." v="secondary"><Ic n="file"/> DRE PDF</Btn>
          <Btn onClick={exportXLS} disabled={carregandoObra} loading={gerandoXLS&&"Gerando…"} v="secondary"><Ic n="download"/> Excel completo</Btn>
          {podeLancarDespesa&&<Btn disabled={carregandoObra} onClick={()=>{setErros({});tentativa.current=null;setDespForm({id:uid(),obraId:(view==="obra"&&obraFinanceiraId)||(data.obras.length===1?data.obras[0].id:""),competencia:`${year}-${String(month+1).padStart(2,"0")}`,categoria:"material",descricao:"",valor:""});setDespModal(true);}}><Ic n="plus"/> Lançar despesa</Btn>}
        </>}
      />
      <WorkScopeNote id="dre-escopo" {...(view==='obra'?{kind:'obra',name:data.obras.find(o=>o.id===obraFinanceiraId)?.name||'não disponível',source:'local'}:{...companyScope(currentUser,data.obras),source:'empresa'})} period={view==='historico'?`Evolução mensal até ${fullMonth(month)} ${year}`:`${fullMonth(month)} ${year} · ${periodoDRE==='mes'?'mês completo':periodoDRE==='q1'?'1ª quinzena (06–20)':'2ª quinzena (21–05)'}`}/>

      <section ref={dreControls} className="dre-toolbar" aria-label="Filtros e visualização do DRE">
        {!isDesktop&&<Sel label="Visão do DRE" value={view} onChange={mudarVisaoDRE} options={dreViews}/>}
        {!isDesktop&&view==="obra"&&dreWorkSelector}
        <TaskDisclosure enabled={!isDesktop} summary={`Período de análise · ${period}`}>
        <div className="dre-period-controls">
          <Sel label="Ano" value={String(year)} onChange={v=>setYear(Number(v))} options={years}/>
          <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={Array.from({length:12},(_,i)=>({v:String(i),l:fullMonth(i)}))}/>
          <Sel label="Apuração" value={periodoDRE} onChange={setPeriodoDRE} disabled={view==="historico"} options={[
            {v:"mes",l:"Mês completo (01 ao último dia)"},
            {v:"q1",l:"1ª quinzena da folha (06–20)"},
            {v:"q2",l:"2ª quinzena da folha (21–05)"},
          ]}/>
          <Btn v="quiet" size="sm" disabled={month===0&&String(year)===years[0].v} onClick={()=>mudarMes(-1)}><Ic n="chevL"/> Mês anterior</Btn>
          <Btn v="quiet" size="sm" disabled={month===11&&String(year)===years.at(-1).v} onClick={()=>mudarMes(1)}>Próximo mês <Ic n="chevR"/></Btn>
        </div>

        <div className="dre-period-note">
          <p><b>Base da mão de obra:</b> {periodoDRE==="mes"
            ?"mês civil. Para comparar com a folha, escolha a mesma quinzena dela em Apuração."
            :`mesmos dias da Folha de Pagamento: ${fmtDate(dreObra.per0||dre.per0)} a ${fmtDate(dreObra.perF||dre.perF)}.`}</p>
        </div>
        </TaskDisclosure>
        {isDesktop&&<TabRow tabs={dreViews} active={view} onChange={mudarVisaoDRE}/>}
        {isDesktop&&view==="obra"&&<div className="dre-work-selector">{dreWorkSelector}</div>}
      </section>

      {(razaoDRE.obra||razaoDRE.consolidado)?.companyClosed&&<Alert role="status">
        <AlertTitle>Mês fechado</AlertTitle>
        <AlertDescription>
          <p>Esta tela recalcula os números com o cadastro de hoje. O valor oficial do fechamento está no DRE da empresa.</p>
          {navigate&&podeAcessarAba(currentUser,"dre_emp")&&<Btn v="quiet" onClick={()=>navigate("dre_emp",{year,month})}>Abrir DRE da empresa</Btn>}
        </AlertDescription>
      </Alert>}
      {exibirAvisoCalculoLocal&&<Alert variant="warning" role="status">
        <AlertTitle>Cálculo local da obra</AlertTitle>
        <AlertDescription>
          <p>O servidor não devolveu os valores desta obra no período. Os números abaixo foram calculados nesta tela com os lançamentos carregados. O PDF é liberado quando o servidor devolver o demonstrativo.</p>
          <Btn v="ghost" onClick={()=>setTentativaDRE(tentativa=>tentativa+1)}>Tentar de novo</Btn>
        </AlertDescription>
      </Alert>}
      {consolidadoLocal&&<Alert variant="warning" role="status">
        <AlertTitle>Cálculo local do consolidado</AlertTitle>
        <AlertDescription>
          <p>Os números abaixo foram calculados nesta tela com os lançamentos carregados, sem o demonstrativo do servidor. O DRE PDF sai com estes mesmos números.{currentUser?.obraId&&" O servidor só entrega o consolidado a quem acessa todas as obras; o demonstrativo da sua fica em Por obra."}</p>
          {currentUser?.obraId?<Btn v="quiet" onClick={()=>mudarVisaoDRE("obra")}>Ver por obra</Btn>
            :<Btn v="quiet" onClick={()=>setTentativaDRE(tentativa=>tentativa+1)}>Tentar de novo</Btn>}
        </AlertDescription>
      </Alert>}
      {carregandoObra?<LoadingState label="o DRE da obra"/>:<>
      {/* KPI cards do recorte atual */}
      <div className="dre-kpi-grid" aria-describedby="dre-escopo">
        {[
          ["faturamento","Faturamento",  dreResumo.faturamento,  `${period}`],
          ["recebido","Recebido",     dreResumo.recebido,     `A receber: ${fmt(dreResumo.aReceber)}`],
          ["custos","Total de custos", dreResumo.totalCustos,  composicaoCustos(dreResumo)],
          ["lucro","Lucro bruto",  dreResumo.lucroBruto,   textoMargem(dreResumo.faturamento,dreResumo.margemBruta)],
        ].map(([k,l,v,s])=>(
          <button type="button" className="dre-kpi-card" key={l} onClick={()=>{setDetalheKpi(k);setFiltroDetalhe({busca:"",categoria:"todos",obra:"todas",ordem:"data_desc"});}}>
            <p>{l}</p>
            <p data-tone={k==="lucro"&&v<0?"danger":undefined}>{fmt(v)}</p>
            <span className="dre-kpi-footer"><span style={{flexBasis:"100%"}}>{s}</span><b>Ver movimentos <span aria-hidden="true">→</span></b></span>
          </button>
        ))}
      </div>

      {/*  VIEW: CONSOLIDADO  */}
      {view==="consolidado"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
          <TaskDisclosure summary="Demonstrativo consolidado completo" defaultOpen={isDesktop}><div className="mrc-box">
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
              <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-card-title)"}}>DRE consolidado · {period}</p>
            </div>
            <DRESection title="Receitas"/>
            <DRERow label="Faturamento total" value={dre.faturamento} bold/>
            {dreRevenueLines(dre).map(linha=><DRERow key={linha.key} label={linha.label} value={linha.value} indent={1}/>)}
            <DRESection title="Custos diretos"/>
            {dreCostLines(dre).map(linha=><DRERow key={linha.key} label={linha.key==="laborCost"?`${linha.label} · ${dre.days?.length||0} dias no período`:linha.label} value={linha.display} indent={1}/>)}
            <DRERow label="Total de custos" value={dre.totalCustos} bold/>
            {dreReferenceLines(dre).map(linha=><DREReferenceRow key={linha.key} label={linha.label} value={linha.value}/>)}
            <DRESeparator/>
            <DRERow label="Lucro bruto" value={dre.lucroBruto} bold pct={dre.margemBruta} marginBase={dre.faturamento}/>
            <DRESection title="Caixa do período"/>
            <DRERow label="Recebido em caixa" value={dre.recebido}/>
            <DRERow label="A receber (saldo até a data)" value={dre.aReceber}/>
            <DRERow label="Saldo de caixa" value={dre.saldoCaixa} bold pct={dre.margemCaixa} marginBase={dre.entradasCaixa}/>
            <DRESection title="Posição acumulada (todas as obras)"/>
            <DRERow label="Faturado acumulado" value={dre.faturadoAcum}/>
            <DRERow label="Recebido acumulado" value={dre.recebidoAcum}/>
            <DRERow label="Saldo do contrato a faturar"  value={dre.backlog}/>
          </div>

          </TaskDisclosure>
          <TaskDisclosure summary="Gráficos do consolidado">
          {/* Gráfico: Faturamento vs Lucro 6 meses */}
          {hist.some(h=>h.faturamento||h.recebido||h.lucroBruto)?<Suspense fallback={<LoadingState label="gráfico"/>}>
            <LazyDreFaturamentoResultadoChart hist={hist}/>
          </Suspense>:<p className="mrc-box mrc-box--padded">Nenhum faturamento, recebimento ou custo nos últimos seis meses.</p>}

          {/* Distribuição de custos */}
          <DistribuicaoCustos dre={dre}/>

          </TaskDisclosure>
          {/* Uma linha por obra */}
          <h2 style={{fontSize:"var(--arcd-type-section-title)"}}>Resumo por obra</h2>
          {/* Com poucas obras a lista cabe na tela: a busca só aparece quando ajuda. */}
          {(data.obras.length>8||dreWorkSearch)&&<Inp label="Pesquisar obra no resumo do DRE" description="A busca não altera os totais nem o relatório." value={dreWorkSearch} onChange={setDreWorkSearch}/>}
          {(dreWorksPage.pageCount>1||dreWorkSearch)&&<RecordListPagination pagination={dreWorksPage} label="obras no DRE" singular="obra no DRE"/>}
          {dreWorksPage.rows.map(o=>o.obra&&
            <div key={o.obra.id} className="mrc-box mrc-box--padded"><RecordAction className="w-full" onClick={()=>{
              setSelObra(o.obra.id);mudarVisaoDRE("obra");
              requestAnimationFrame(()=>dreControls.current?.querySelector("select")?.focus());
            }}>
              <span style={{display:"flex",flexWrap:"wrap",justifyContent:"space-between",gap:"var(--arcd-space-2)",width:"100%",textAlign:"start"}}>
                <strong><span className="sr-only">Abrir DRE de </span>{o.obra.name}</strong>
                <span>Lucro bruto <strong style={{color:o.lucroBruto<0?C.red:undefined}}>{fmt(o.lucroBruto)}</strong> · {o.faturamento>0?textoMargem(o.faturamento,o.margemBruta):"Margem —"} <span aria-hidden="true">→</span></span>
              </span>
            </RecordAction></div>)}
        </div>
      )}

      {/*  VIEW: POR OBRA  */}
      {view==="obra"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          {!isDesktop&&<TaskDisclosure summary="Demonstrativo da obra">{renderObraDRE(dreObra)}</TaskDisclosure>}
          <TaskDisclosure enabled={!isDesktop} summary="Análise financeira automática">
          <section className="dre-ai-full-report" style={{marginTop:0}}>
            <header>
              <div><p>Inteligência artificial, sem revisão humana</p><h3>Análise financeira automática</h3></div>
              <button type="button" onClick={analisarObraComoCFO} disabled={avaliandoCFOObra}><Ic n="brain" s={12}/> {avaliandoCFOObra?"Analisando…":avaliacaoCFOObra?"Atualizar avaliação":"Analisar esta obra"}</button>
            </header>
            <div className="dre-ai-indicators">
              <div><span>Pessoas no período</span><strong>{equipeObra.pessoas}</strong><small>com presença registrada na obra</small></div>
              <div><span>Homem-dias</span><strong>{equipeObra.homemDias.toLocaleString("pt-BR")}</strong><small>presenças integrais e meios dias</small></div>
              <div><span>Custo de mão de obra</span><strong>{fmt(dreObra.moData.laborCost+dreObra.moData.benefitCost)}</strong><small>folha e benefícios no período</small></div>
              <div><span>Histórico analisado</span><strong>6 meses</strong><small>faturamento, caixa, custo e margem</small></div>
            </div>
            {!avaliacaoCFOObra?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55,marginTop:"var(--arcd-space-2)"}}>A análise cruza resultado, caixa, custo da equipe, homem-dias e evolução mensal. Quando faltarem avanço físico ou produção executada, ela indicará que não há base para afirmar excesso de pessoal.</p>:<>
              <div className="dre-ai-conclusion" style={{marginTop:"var(--arcd-space-2)"}}><span>Conclusão · {avaliacaoCFOObra.veredicto||"faltam dados"}</span><p>{avaliacaoCFOObra.avaliacao}</p></div>
              <div className="dre-ai-diagnosis-grid">
                <article><span>Mão de obra · {avaliacaoCFOObra.maoDeObra?.veredicto||"faltam dados"}</span><p>{avaliacaoCFOObra.maoDeObra?.analise}</p><small>{avaliacaoCFOObra.maoDeObra?.decisao}</small></article>
                <article><span>Evolução mês a mês · {avaliacaoCFOObra.historico?.tendencia||"faltam dados"}</span><p>{avaliacaoCFOObra.historico?.leitura}</p><small>Melhor: {avaliacaoCFOObra.historico?.melhorMes||"—"} · Pior: {avaliacaoCFOObra.historico?.piorMes||"—"}</small></article>
              </div>
              <p className="dre-ai-report-label">Decisões recomendadas</p>
              <div className="dre-ai-action-plan">{(avaliacaoCFOObra.decisoes||[]).map((x,i)=><article key={`${x.prioridade}-${i}`}><span>{x.prazo}</span><div><strong>{x.prioridade}. {x.acao}</strong><small>{x.impactoEsperado} · Indicador: {x.indicador}</small></div></article>)}</div>
              {avaliacaoCFOObra.conclusao&&<div className="dre-ai-conclusion"><span>Conclusão</span><p>{avaliacaoCFOObra.conclusao}</p></div>}
              {(avaliacaoCFOObra.dadosFaltantes||[]).length>0&&<><p className="dre-ai-report-label">Dados necessários para uma decisão mais precisa</p><ul>{avaliacaoCFOObra.dadosFaltantes.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
            </>}
          </section>
          </TaskDisclosure>
          {isDesktop&&renderObraDRE(dreObra)}
        </div>
      )}

      </>}
      {/*  VIEW: HISTÓRICO  */}
      {view==="historico"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <div className="scroll-x mrc-box" role="region" aria-label="Evolução mensal" tabIndex={0}>
            <table className="arcd-data-table__table">
              <thead><tr>{["Mês","Faturamento","Recebido","Lucro","Margem"].map((h,i)=><th key={h} scope="col" data-align={i?"right":undefined}>{h}</th>)}</tr></thead>
              <tbody>{hist.map(h=><tr key={h.mes} aria-current={h.m===month&&h.y===year?"date":undefined}>
                <th scope="row">{h.mes}</th>
                <td data-align="right">{fmt(h.faturamento)}</td>
                <td data-align="right">{fmt(h.recebido)}</td>
                <td data-align="right" style={{color:h.lucroBruto<0?C.red:undefined}}>{fmt(h.lucroBruto)}</td>
                <td data-align="right" style={{color:h.faturamento>0&&h.margemBruta<0?C.red:undefined}}>{dreMargin(h.faturamento,h.margemBruta)}</td>
              </tr>)}</tbody>
            </table>
          </div>
          {/* Gráfico margem */}
          <Suspense fallback={<LoadingState label="gráfico"/>}>
            <LazyDreMargemChart hist={hist}/>
          </Suspense>
        </div>
      )}

      {/* Outras despesas do mês */}
      {!carregandoObra&&(podeLancarDespesa||despesasVisiveis.length>0)&&(
        <div className="mrc-box" style={{overflow:"visible"}}>
          <div className="mrc-box__header"><h2>Outras despesas · {period}</h2></div>
          {!despesasVisiveis.length&&<p style={{padding:"var(--arcd-space-3)",color:"var(--arcd-text-secondary)"}}>Nenhuma despesa lançada neste período.</p>}
          <TaskDisclosure enabled={despesasVisiveis.length>3} summary={`Ver ${contar(despesasVisiveis.length,"despesa","despesas")}`}>
          {despesasVisiveis.map(d=>(
            <div key={d.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
              <div>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600}}>{d.descricao||d.categoria}</p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{rotuloCategoria(data, d.categoria)} · {data.obras.find(o=>o.id===d.obraId)?.name||"-"}</p>
              </div>
              <div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                <p style={{fontWeight:600}}>{fmt(d.valor)}</p>
                {acoesDespesa(d)}
              </div>
            </div>
          ))}
          </TaskDisclosure>
        </div>
      )}

      {detalheKpi&&!carregandoObra&&(
        <Modal title={custoDaOrigem?(custoDaOrigem.type==="medicao_terceiro"?"Custo da medição no DRE":"Custos da compra no DRE"):{
          faturamento:"Detalhamento do faturamento",recebido:"Recebimentos do período",
          custos:"Pagamentos e custos do período",lucro:"Composição do lucro bruto",
        }[detalheKpi]} onClose={()=>{setDetalheKpi("");setOrigemCusto(null);}} wide>
          <div className="dre-detail">
            <div className="dre-detail-context">
              <div>
                <p>{period}</p>
                <span>{view==="obra" ? dreObra.obra?.name : "Todas as obras"} · movimentos da base carregada</span>
              </div>
              <strong>{fmt(movimentosDetalhe.reduce((s,x)=>s+x.valorExibido,0))}</strong>
            </div>
            {detalheKpi==="custos"&&view==="obra"&&periodoDRE==="mes"&&obraFinanceiraId&&<WorkDreCostEvidence
              key={JSON.stringify([obraFinanceiraId,year,month,custoDaOrigem?.type,[...(custoDaOrigem?.ids||[])]])}
              obraId={obraFinanceiraId} year={year} month={month} origin={custoDaOrigem}/>}
            {custoDaOrigem?<p>{custoDaOrigem.type==="medicao_terceiro"?"Medição de origem, na obra e competência selecionadas.":"Notas vinculadas à compra, na obra e competência selecionadas."}</p>:<div className="dre-detail-filters">
              <label className="dre-detail-search">
                <span>Buscar</span>
                <StandardInput value={filtroDetalhe.busca} onChange={e=>setFiltroDetalhe(f=>({...f,busca:e.target.value}))} placeholder="Descrição, obra ou documento"/>
              </label>
              <Sel label="Categoria" value={filtroDetalhe.categoria} onChange={v=>setFiltroDetalhe(f=>({...f,categoria:v}))}
                options={[{v:"todos",l:"Todas"},...Array.from(new Set(movimentosDRE.map(x=>x.categoria))).sort().map(x=>({v:x,l:x}))]}/>
              {view!=="obra"&&<Sel label="Obra" value={filtroDetalhe.obra} onChange={v=>setFiltroDetalhe(f=>({...f,obra:v}))}
                options={[{v:"todas",l:"Todas as obras"},...data.obras.map(o=>({v:o.id,l:o.name}))]}/>}
              <Sel label="Ordenar" value={filtroDetalhe.ordem} onChange={v=>setFiltroDetalhe(f=>({...f,ordem:v}))} options={[
                {v:"data_desc",l:"Mais recentes"},{v:"data_asc",l:"Mais antigos"},
                {v:"valor_desc",l:"Maior valor"},{v:"valor_asc",l:"Menor valor"},
              ]}/>
            </div>}
            <div className="dre-detail-list" role="table" aria-label="Movimentos financeiros">
              <div className="dre-detail-row dre-detail-head arcd-sticky-table-header" role="row">
                <span>Data</span><span>Movimento</span><span>Obra</span><span>Categoria</span><span>Valor</span>
              </div>
              {movimentosDetalhe.length ? movimentosDetalhe.map(x=>(
                <div className="dre-detail-row" role="row" key={x.id}>
                  <span data-label="Data">{fmtDate(x.data)}</span>
                  <span data-label="Movimento"><b>{x.descricao}</b>{x.documento&&<small>{x.documento}</small>}</span>
                  <span data-label="Obra">{x.obra}</span>
                  <span data-label="Categoria"><em>{x.categoria}</em></span>
                  <span data-label="Valor" className={x.valorExibido<0?"is-negative":undefined}>{fmt(x.valorExibido)}</span>
                </div>
              )):<div className="dre-detail-empty"><Ic n="search" s={20}/><p>{filtrandoDetalhe?"Nenhum movimento encontrado com estes filtros.":"Nenhum movimento neste período."}</p>{filtrandoDetalhe&&<Btn v="quiet" size="sm" onClick={()=>setFiltroDetalhe(f=>({...f,busca:"",categoria:"todos",obra:"todas"}))}>Limpar filtros</Btn>}</div>}
            </div>
          </div>
        </Modal>
      )}

      <DreReconciliationManager key={view==="obra"?obraFinanceiraId:"consolidado"} data={data} update={update}
        currentUser={currentUser} obraId={view==="obra"?obraFinanceiraId:""}/>

      {/* Modal: outras despesas */}
      <DesignSystemDialog open={podeLancarDespesa&&despModal} onOpenChange={setDespModal} title="Lançar outras despesas">
        <div style={{display:"grid",gap:"var(--arcd-space-2)"}}>
          <DesignSystemSelect label="Obra" required error={erros.obraId} value={despForm.obraId} onChange={e=>DF("obraId")(e.target.value)} options={[{value:"",label:"Selecione"},...data.obras.map(o=>({value:o.id,label:o.name}))]}/>
          <DesignSystemInput label="Competência (mês/ano)" required error={erros.competencia} type="month" value={despForm.competencia} onChange={e=>DF("competencia")(e.target.value)}/>
          <DesignSystemSelect label="Categoria" required value={despForm.categoria} onChange={e=>DF("categoria")(e.target.value)} options={categoriasDesp(data).map(c=>({value:c.v,label:c.l}))}/>
          <DesignSystemInput label="Descrição" required error={erros.descricao} value={despForm.descricao} onChange={e=>DF("descricao")(e.target.value)} placeholder="Ex.: Concreto fck 25 - 20m, Andaime locado..."/>
          <DesignSystemInput label="Valor" prefix="R$" required error={erros.valor} inputMode="decimal" value={despForm.valor} onChange={e=>DF("valor")(e.target.value)} placeholder="0,00"/>
          {despForm.categoria==="material" && ["admin_only","fixed_labor_admin"].includes(
            (data.obras.find(o=>o.id===despForm.obraId)||{}).contractType
          ) && (
            <div>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-muted)",marginBottom:"var(--arcd-space-1)"}}>Este material entra na taxa de administração?</p>
              <EntraNaTaxa valor={despForm.contaAdmin!==false} onChange={DF("contaAdmin")}/>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:1.4}}>Material comprado direto pelo cliente ou já embutido no contrato, por exemplo, não deve entrar na base do percentual de administração.</p>
            </div>
          )}
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
            <DesignSystemButton variant="ghost" onClick={()=>setDespModal(false)} style={{flex:1}}>Cancelar</DesignSystemButton>
            <DesignSystemButton loading={expenseCommandPending} loadingLabel="Salvando…" onClick={saveDesp} style={{flex:1}}><Ic n="check"/> Lançar</DesignSystemButton>
          </div>
        </div>
      </DesignSystemDialog>
    </div>
  );
}
