import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { chamarIA, consultarDreCanonico } from "../../api";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Input as StandardInput } from "../../components/ui/input.jsx";
import { contar } from "../../design-system/copy.js";
import { RecordListPagination } from "../../design-system/data/RecordListPagination.jsx";
import { useRecordPage } from "../../design-system/data/useRecordPage.js";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { Button as DesignSystemButton } from "../../design-system/primitives/Button.jsx";
import { Dialog as DesignSystemDialog } from "../../design-system/primitives/Dialog.jsx";
import { Input as DesignSystemInput } from "../../design-system/primitives/Input.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { Select as DesignSystemSelect } from "../../design-system/primitives/Select.jsx";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { workExpenseCategories } from "../../domains/dre/work-expense-categories.js";
import { PROJECT_EXPENSE_ROLES } from "../../domains/financeiro/expense-commands.js";
import { active as activeFinancialRecord } from "../../domains/financeiro/facts.js";
import { selectFinancialMovements } from "../../domains/financeiro/ledger";
import { calcDREConsolidado, calcDREHistorico, calcDREObra } from "../../domains/financeiro/legacy-calculations.js";
import { CONTRACT_LABELS } from "../../domains/licenciamento/legacy-checklists.js";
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
import { useWorkspaceScroll, useWorkspaceState } from "../workflow/workspace-session.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { XLSX, carregarXLSX } from "../../legacy/files.js";
import { escapeHtml, fmt, fmtDate, fmtDateFull, fullMonth, monthName, pct1, uid } from "../../legacy/format.js";
import { C } from "../../legacy/palette.js";
import { Btn, Ic, Inp, LoadingState, Modal, PageHero, Sel, TabRow } from "../../legacy/ui.jsx";
import { openReportPreview } from "../../reports/report-preview.js";
import { printPaletteCss } from "../../design-system/themes/print-palette.js";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";
import { dreMargin } from "./dre-margin.js";

const LazyDreFaturamentoResultadoChart = lazy(() => import("../../components/charts/DreFaturamentoResultadoChart.jsx"));
const LazyDreDistribuicaoCustosChart = lazy(() => import("../../components/charts/DreDistribuicaoCustosChart.jsx"));
const LazyDreMargemChart = lazy(() => import("../../components/charts/DreMargemChart.jsx"));

//
// DRE GERENCIAL - helpers e componente
//

const categoriasDesp = workExpenseCategories;

// Rotulo de uma categoria por chave (cai na propria chave se nao achar).
const rotuloCategoria = (data, v) =>
  (categoriasDesp(data).find(c => c.v === v)?.l) || v;

function FinanceiroObraPainel({data,showToast,currentUser=null,obraId,dispatchCommand=null}){
  const podeLancarDespesa=Boolean(dispatchCommand)&&PROJECT_EXPENSE_ROLES.includes(currentUser?.role)&&podeAcessarAba(currentUser,"dre")&&(!currentUser?.obraId||currentUser.obraId===obraId);
  const textoFinanceiro=currentUser?.role==="compras"?"Valores conforme os dados disponíveis ao seu perfil.":"Recebimentos, compromissos e pagamentos em uma única visão.";
  const agora=new Date();
  const [aba,setAba]=useState("resumo");
  const [periodo,setPeriodo]=useState(`${agora.getFullYear()}-${String(agora.getMonth()+1).padStart(2,"0")}`);
  const [busca,setBusca]=useState("");
  const [despModal,setDespModal]=useState(false);
  const [expenseCommandPending,setExpenseCommandPending]=useState(false);
  const [despForm,setDespForm]=useState({obraId,competencia:periodo,categoria:"material",descricao:"",valor:""});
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
    if(!podeLancarDespesa||expenseCommandPending)return;
    setExpenseCommandPending(true);
    try {
      const id=uid();
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
        idempotencyKey:`project-expense-create-${id}-${uid()}`,
        expectedVersion:0,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{expense:{...despForm,id,obraId,competencia:despForm.competencia||periodo}},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a despesa.");
      setDespModal(false);setDespForm({obraId,competencia:periodo,categoria:"material",descricao:"",valor:""});showToast("Despesa registrada na obra.");
    } catch (error) {
      showToast(error.message || "Não foi possível registrar a despesa.","error");
    } finally {
      setExpenseCommandPending(false);
    }
  };
  const Metric=({label,value,detail,tone="neutral"})=><div className="mrc-box mrc-box--padded" data-tone={tone==="danger"?"danger":undefined}><span className="mrc-kpi__label">{label}</span><strong className="mrc-kpi__value">{fmt(value)}</strong><small className="mrc-kpi__detail">{detail}</small></div>;
  const Tabela=({lista})=><div className="obra-fin-table-wrap"><table className="arcd-data-table__table obra-fin-table"><thead><tr><th>Movimentação</th><th>Origem</th><th>Data</th><th>Natureza</th><th>Valor</th></tr></thead><tbody>{lista.map(m=><tr key={m.id}><td data-label="Movimentação"><b>{m.descricao}</b><small>{m.documento||m.grupo}</small></td><td data-label="Origem">{m.origem}</td><td data-label="Data">{m.data?fmtDate(m.data):"—"}</td><td data-label="Natureza"><span className={`obra-fin-status ${m.status}`}>{m.tipo==="receita"?"Receita reconhecida":m.tipo==="custo"?"Custo incorrido":m.tipo==="reducao"?"Redução de custo":m.tipo==="entrada"?"Entrada de caixa":"Saída de caixa"}</span></td><td data-label="Valor" className={["custo","saida"].includes(m.tipo)?"despesa":"receita"}>{["custo","saida"].includes(m.tipo)?"− ":"+ "}{fmt(m.valor)}</td></tr>)}</tbody></table>{!lista.length&&<div className="obra-fin-empty">Nenhuma movimentação encontrada neste filtro.</div>}</div>;

  return <div className="obra-financeiro">
    <header className="obra-fin-header"><div><p>CONTROLE FINANCEIRO DA OBRA</p><h2>{obra?.name||"Obra"}</h2><span>{textoFinanceiro}</span></div>{podeLancarDespesa&&<DesignSystemButton onClick={()=>{setDespForm({obraId,competencia:periodo,categoria:"material",descricao:"",valor:""});setDespModal(true);}}><Ic n="plus"/> Nova despesa</DesignSystemButton>}</header>
    <TabRow tabs={[["resumo","Resumo"],["dre","DRE por competência"],["caixa","Entradas e saídas"],["posicoes","Contas em aberto"],["movimentos","Rastreabilidade"],["orcado","Orçado × comprometido"]]} active={aba} onChange={setAba}/>
    <div className="obra-fin-controls"><label><span>Competência</span><StandardInput type="month" value={periodo} onChange={e=>setPeriodo(e.target.value)}/></label>{aba!=="resumo"&&aba!=="orcado"&&<label className="obra-fin-search"><span>Pesquisar</span><StandardInput value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Descrição, fornecedor ou categoria"/></label>}</div>
    {aba==="resumo"&&<><section className="obra-fin-summary">
      <div className="obra-fin-column"><h3>DRE do período</h3><Metric label="Receita reconhecida" value={receitaReconhecida} detail="Regime de competência" tone="positive"/><Metric label="Custos incorridos" value={custoIncorrido} detail="Documentos e apropriações" tone="negative"/><Metric label="Resultado por competência" value={resultadoCompetencia} detail={`Margem: ${dreMargin(dre.faturamento,dre.margemBruta)}`} tone={resultadoCompetencia>=0?"positive":"danger"}/></div>
      <div className="obra-fin-column"><h3>Posições</h3><Metric label="Contas a receber" value={dre.contasReceber} detail="Faturado ainda não recebido"/><Metric label="Contas a pagar" value={dre.contasPagar} detail="Obrigações ainda não liquidadas"/><Metric label="Comprometido" value={dre.comprometido} detail="Pedidos ainda não convertidos em custo"/><Metric label="Pago direto pelo cliente" value={dre.pagoPeloCliente||0} detail="Baixou obrigação sem passar pelo caixa da empresa"/></div>
      <div className="obra-fin-balance"><div><span>Saldo de caixa do período</span><strong className={saldo>=0?"positive":"negative"}>{fmt(saldo)}</strong><small>Entradas efetivas menos saídas efetivas</small></div><div className="obra-fin-balance-bar"><i style={{width:`${entradasCaixa/totalFluxo*100}%`}}/><b style={{width:`${saidasCaixa/totalFluxo*100}%`}}/></div><div className="obra-fin-legend"><span><i/>Entradas {fmt(entradasCaixa)}</span><span><i/>Saídas {fmt(saidasCaixa)}</span></div><div className="obra-fin-projection"><span>{dre.conference?.ok?"Conferência OK":`${contar(dre.conference?.errors?.length||0,"pendência","pendências")} de conferência`}</span><b>{fmt(dre.recebimentosNaoAlocados)} não alocado</b></div></div>
    </section></>}
    {["dre","caixa","movimentos"].includes(aba)&&<Tabela lista={listaAba}/>}
    {aba==="posicoes"&&<section className="obra-fin-summary"><div className="obra-fin-column"><h3>Contas a receber</h3><Metric label="Saldo" value={dre.contasReceber} detail="Medições menos recebimentos vinculados"/><Metric label="Recebimentos não alocados" value={dre.recebimentosNaoAlocados} detail="Entraram no caixa sem baixar documento"/></div><div className="obra-fin-column"><h3>Contas a pagar</h3><Metric label="Saldo" value={dre.contasPagar} detail="NFs e medições de terceiros menos pagamentos"/><Metric label="Pagamentos não alocados" value={dre.pagamentosNaoAlocados} detail="Saíram do caixa sem obrigação reconhecida"/></div><div className="obra-fin-column"><h3>Compromissos</h3><Metric label="Pedidos comprometidos" value={dre.comprometido} detail="Pedido aprovado menos documentos reconhecidos"/></div></section>}
    {aba==="orcado"&&<section className="obra-fin-budget"><div className="obra-fin-budget-kpis"><Metric label="Custo orçado" value={orcado} detail="Orçamento aprovado"/><Metric label="Custo realizado" value={realizadoCustos} detail={`${orcado?(realizadoCustos/orcado*100).toFixed(1):"0,0"}% consumido`} tone={realizadoCustos>orcado?"danger":"negative"}/><Metric label="Saldo do orçamento" value={orcado-realizadoCustos} detail="Disponível para executar" tone={orcado-realizadoCustos>=0?"positive":"danger"}/></div><div className="obra-fin-budget-progress"><div><span>Execução financeira</span><b>{orcado?Math.round(realizadoCustos/orcado*100):0}%</b></div><i><b style={{width:`${Math.min(100,orcado?realizadoCustos/orcado*100:0)}%`}}/></i></div><div className="obra-fin-categories"><h3>Custos realizados por categoria</h3>{categorias.map(([l,v])=><div key={l}><span>{l}</span><i><b style={{width:`${realizadoCustos?v/realizadoCustos*100:0}%`}}/></i><strong>{fmt(v)}</strong></div>)}{!categorias.length&&<em>Sem custos realizados nesta competência.</em>}</div></section>}
    <DesignSystemDialog open={podeLancarDespesa&&despModal} onOpenChange={setDespModal} title="Nova despesa da obra"><div style={{display:"grid",gap:"var(--arcd-space-2)"}}><DesignSystemInput label="Obra" value={obra?.name||""} onChange={()=>{}} disabled/><DesignSystemInput label="Descrição" required value={despForm.descricao} onChange={e=>setDespForm(f=>({...f,descricao:e.target.value}))}/><DesignSystemSelect label="Categoria" value={despForm.categoria} onChange={e=>setDespForm(f=>({...f,categoria:e.target.value}))} options={categoriasDesp(data).map(c=>({value:c.v,label:c.l}))}/><DesignSystemInput label="Competência" type="month" value={despForm.competencia} onChange={e=>setDespForm(f=>({...f,competencia:e.target.value}))}/><DesignSystemInput label="Valor" required inputMode="decimal" value={despForm.valor} onChange={e=>setDespForm(f=>({...f,valor:e.target.value}))}/>
      {despForm.categoria==="material" && ["admin_only","fixed_labor_admin"].includes(obra?.contractType) && (
        <div>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-muted)",textTransform:"uppercase",marginBottom:"var(--arcd-space-1)"}}>Este material entra na taxa de administração?</p>
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
            <DesignSystemButton size="sm" variant={despForm.contaAdmin!==false?"success":"ghost"} onClick={()=>setDespForm(f=>({...f,contaAdmin:true}))} style={{flex:1}}>Sim, entra</DesignSystemButton>
            <DesignSystemButton size="sm" variant={despForm.contaAdmin===false?"danger":"ghost"} onClick={()=>setDespForm(f=>({...f,contaAdmin:false}))} style={{flex:1}}>Não entra</DesignSystemButton>
          </div>
        </div>
      )}
      <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><DesignSystemButton variant="ghost" onClick={()=>setDespModal(false)} style={{flex:1}}>Cancelar</DesignSystemButton><DesignSystemButton disabled={expenseCommandPending} onClick={salvarDespesa} style={{flex:1}}>{expenseCommandPending?"Salvando...":"Salvar despesa"}</DesignSystemButton></div></div></DesignSystemDialog>
  </div>;
}

export function DRE({data,showToast,currentUser=null,obraIdFixo="",dispatchCommand=null,update,reconciliationData=data}){
  return obraIdFixo?<><FinanceiroObraPainel data={data} showToast={showToast} currentUser={currentUser} obraId={obraIdFixo} dispatchCommand={dispatchCommand}/>
    <DreReconciliationManager key={obraIdFixo} data={reconciliationData} update={update} currentUser={currentUser} obraId={obraIdFixo}/>
  </>:<DRELegado data={data} showToast={showToast} currentUser={currentUser} update={update} dispatchCommand={dispatchCommand}/>;
}

function DRELegado({ data, showToast, currentUser=null, obraIdFixo="", dispatchCommand=null, update }) {
  const podeLancarDespesa=Boolean(dispatchCommand)&&PROJECT_EXPENSE_ROLES.includes(currentUser?.role);
  const {isDesktop}=useBreakpoint();
  const dreControls=useRef(null);
  const {intent}=useWorkflow();
  const useSessionState=(key,initial)=>useWorkspaceState("dre",key,initial,obraIdFixo);
  useWorkspaceScroll("dre",obraIdFixo);
  // O DRE escolhe a obra na própria tela: o topo mostra o carimbo como está, sem segui-lo.
  useWorkContextScreen(obraIdFixo?{mode:"locked",obraId:obraIdFixo,allowAll:false}:{mode:"passthrough"});
  const now   = new Date();
  const [year,  setYear]   = useSessionState("year",now.getFullYear());
  const [month, setMonth]  = useSessionState("month",now.getMonth());
  const [periodoDRE,setPeriodoDRE] = useSessionState("periodoDRE","mes");
  const [view,  setView]   = useSessionState("view",obraIdFixo?"obra":"consolidado"); // "consolidado" | "obra" | "historico"
  const [selObra, setSelObra] = useSessionState("selObra",obraIdFixo||data.obras[0]?.id||"");
  useEffect(()=>{
    if(intent?.tabId!=="dre"||intent.action==="resume")return;
    const scope=normalizeWorkflowScope(intent.scope,currentUser);
    if(scope.year!=null)setYear(scope.year);
    if(scope.month!=null)setMonth(scope.month);
    if(intent.linked!==false)setPeriodoDRE(scope.period);
    if(scope.obraId){if(scope.obraId!==selObra||intent.linked!==false)setView("obra");setSelObra(scope.obraId);}
    else if(!obraIdFixo&&intent.linked!==false)setView("consolidado");
  },[intent?.sequence]);
  useRememberWorkflowScope("dre",{obraId:obraIdFixo||(view==="obra"?selObra:""),year,month,period:periodoDRE});
  const [despModal, setDespModal] = useState(false);
  const [expenseCommandPending,setExpenseCommandPending]=useState(false);
  const [despForm,  setDespForm]  = useState({ obraId:"", competencia:"", categoria:"material", descricao:"", valor:"" });
  const [detalheNormal, setDetalheKpi] = useState("");
  const [origemCusto,setOrigemCusto]=useState(null);
  const custoDaOrigem=origemCusto&&view==="obra"&&periodoDRE==="mes"&&origemCusto.obraId===(obraIdFixo||selObra)&&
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

  const obraFinanceiraId = obraIdFixo || selObra;
  const consultaDRE=useMemo(()=>({year,month,period:periodoDRE,obraId:obraFinanceiraId}),[year,month,periodoDRE,obraFinanceiraId,data,tentativaDRE]);
  const respostaAtual=respostaDRE?.consulta===consultaDRE?respostaDRE:null;
  const razaoDRE=respostaAtual||{};
  const carregandoObra=view==="obra"&&Boolean(obraFinanceiraId)&&!respostaAtual;
  const relatorioObra=razaoDRE.obra;
  const razaoObraDisponivel=["canonical_ledger","closed_snapshot"].includes(relatorioObra?.source)
    &&["faturamento","recebido","totalCustos","lucroBruto"].every(campo=>Number.isFinite(relatorioObra.current?.[campo]));
  const exibirAvisoCalculoLocal=view==="obra"&&Boolean(obraFinanceiraId)&&Boolean(respostaAtual)&&!razaoObraDisponivel;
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
  const dreResumo=(obraIdFixo||view==="obra")?dreObra:dre;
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
  const period = `${periodoDRE==="q1"?"1ª quinzena (06–20) · ":periodoDRE==="q2"?"2ª quinzena (21–05) · ":""}${fullMonth(month)} ${year}`;
  const fmt2 = n=>Number(n||0).toFixed(2).replace(".",",");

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
      ...(obraIdFixo||view==="obra"?{obraId:obraFinanceiraId}:{}),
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
  }, [data,periodoDRE,obraIdFixo,view,obraFinanceiraId,dreResumo,custoDaOrigem]);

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
    if(!podeLancarDespesa||expenseCommandPending)return;
    setExpenseCommandPending(true);
    try {
      const id=uid();
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_CREATED,
        idempotencyKey:`project-expense-create-${id}-${uid()}`,
        expectedVersion:0,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{expense:{...despForm,id}},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a despesa.");
      setDespModal(false);
      setDespForm({obraId:"",competencia:"",categoria:"material",descricao:"",valor:""});
      showToast("Despesa registrada.");
    } catch (error) {
      showToast(error.message||"Não foi possível registrar a despesa.","error");
    } finally {
      setExpenseCommandPending(false);
    }
  };

  const delDesp = async id => {
    if(!podeLancarDespesa||expenseCommandPending)return;
    const motivo=window.prompt("Motivo do cancelamento da despesa:");
    if(!String(motivo||"").trim())return;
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
  const DRERow = ({label,value,color=C.text,bold=false,indent=0,pct=null,marginBase=null}) => { const tom=Number(value)<0?C.red:C.text; return (
    <div style={{
      display:"flex",justifyContent:"space-between",alignItems:"center",
      padding:`${bold?"8px":"5px"} 12px 5px ${12+indent*12}px`,
      borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)22`,
      background:bold?"var(--arcd-surface-subtle)":"transparent",
    }}>
      <p style={{fontSize:"var(--arcd-type-body)",color:bold?"var(--arcd-text-primary)":"var(--arcd-text-secondary)",fontWeight:bold?600:400}}>{label}</p>
      <div style={{textAlign:"right",flexShrink:0,fontVariantNumeric:"tabular-nums"}}>
        <p style={{fontSize:bold?"var(--arcd-type-card-title)":"var(--arcd-type-body)",color:tom,fontWeight:600}}>{fmt(value)}</p>
        {(pct!==null||marginBase!==null)&&<p style={{fontSize:"var(--arcd-type-caption)",color:tom,marginTop:1}}>{marginBase===null?pct1(pct):dreMargin(marginBase,pct)}</p>}
      </div>
    </div>
  ); };
  const DRESection = ({title,color=C.yellow}) => (
    <div style={{background:`${color}15`,borderLeft:`var(--arcd-border-width) solid ${color}`,padding:"var(--arcd-space-1) var(--arcd-space-3)",marginTop:"var(--arcd-space-1)"}}>
      <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color,textTransform:"uppercase",letterSpacing:1}}>{title}</p>
    </div>
  );
  const DRESeparator = () => <div style={{height:1,background:`linear-gradient(90deg,transparent,${C.line},transparent)`,margin:"var(--arcd-space-1) 0"}}/>;

  //  DRE de uma obra (card)
  const renderObraDRE = (d, compact=false) => {
    if(!d.obra) return null;
    const lucroCor = (d.lucroBruto>0?C.green:d.lucroBruto<0?C.red:C.muted);
    const caixaCor = d.saldoCaixa>=0?C.blue:C.red;
    return (
      <div key={d.obra.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderLeft:`var(--arcd-border-width) solid ${lucroCor}`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
        {/* Header obra */}
        <div style={{background:`${lucroCor}10`,padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
          <div>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-card-title)"}}>{d.obra.name}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
              {CONTRACT_LABELS[d.obra.contractType]||"Contrato"}
              {d.obra.contractValue>0&&`  ${fmt(d.obra.contractValue)}`}
              {d.pctAvanco>0&&`  ${d.pctAvanco}% executado`}
            </p>
          </div>
          <div style={{textAlign:"right",flexShrink:0}}>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Lucro Bruto</p>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-section-title)",color:lucroCor,letterSpacing:.5}}>{fmt(d.lucroBruto)}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:lucroCor}}>{dreMargin(d.faturamento,d.margemBruta)}</p>
          </div>
        </div>

        {/* DRE */}
        <div style={{padding:"var(--arcd-space-2) 0"}}>
          <DRESection title="Receitas" color={C.green}/>
          <DRERow label="Faturamento emitido" value={d.faturamento} color={C.green} bold/>
          {d.equipReceita>0&&<DRERow label="↳ inclui locação de equip. (líq.)" value={d.equipLucro} color={C.blue} indent={1}/>}
          <DRERow label="Recebido em caixa"   value={d.recebido}    color={C.blue}  indent={1}/>
          <DRERow label="A receber"            value={d.aReceber}    color={d.aReceber>0?C.orange:C.muted} indent={1}/>

          <DRESection title="Custos Diretos" color={C.red}/>
          <DRERow label={`(-) MO própria · ${d.days?.length||0} dias no período`} value={d.moData.laborCost} color={C.orange} indent={1}/>
          <DRERow label="(-) Benefícios VT/VR" value={d.moData.benefitCost} color={C.muted}   indent={1}/>
          <DRERow label="(-) Terceirizados (obra)" value={d.tercCost}          color={C.purple}  indent={1}/>
          {d.tercPago>0&&(
            <div style={{padding:"var(--arcd-space-1) var(--arcd-space-3) var(--arcd-space-1) var(--arcd-space-6)",display:"flex",justifyContent:"space-between",alignItems:"center",opacity:.75}}>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontStyle:"italic"}}>↳ já pago em caixa (referência, não afeta a margem desta obra)</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:C.green,fontWeight:600}}>{fmt(d.tercPago)}</p>
            </div>
          )}
          {d.comprasCost>0&&<DRERow label="(-) Materiais reconhecidos por nota fiscal" value={d.comprasCost} color={C.yellowD} indent={1}/>}
          {Math.abs(d.transferCost||0)>0.004&&<DRERow label={d.transferCost>0?"(-) Material recebido de outra obra":"(+) Material enviado a outra obra"} value={Math.abs(d.transferCost)} color={C.yellowD} indent={1}/>}
          {d.rescTotal>0&&<DRERow label="(-) Rescisões" value={d.rescTotal} color={C.red} indent={1}/>}
          {d.equipCost>0&&<DRERow label="(-) Locação de equipamentos" value={d.equipCost} color={C.blue} indent={1}/>}
          {d.outrasTotal>0&&<DRERow label="(-) Outras despesas" value={d.outrasTotal} color={C.orange} indent={1}/>}
          <DRERow label="Total custos" value={d.totalCustos} color={C.red} bold/>
          {d.tercEmpresaObra>0&&(
            <div style={{padding:"var(--arcd-space-1) var(--arcd-space-3) var(--arcd-space-1) var(--arcd-space-6)",display:"flex",justifyContent:"space-between",alignItems:"center",opacity:.75}}>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontStyle:"italic"}}>Terceirizados pagos pela empresa (referência, não afeta a margem desta obra)</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontWeight:600}}>{fmt(d.tercEmpresaObra)}</p>
            </div>
          )}

          <DRESeparator/>
          <DRERow label="Lucro Bruto" value={d.lucroBruto} color={lucroCor} bold pct={d.margemBruta} marginBase={d.faturamento}/>
          <DRERow label="Saldo de Caixa" value={d.saldoCaixa} color={caixaCor} bold pct={d.margemCaixa} marginBase={d.recebido}/>

          {!compact && d.obra.contractValue>0&&(<>
            <DRESection title="Posição do Contrato (Acumulado)" color={C.blue}/>
            <DRERow label="Contrato total"    value={d.contratoTotal}  color={C.subtle}/>
            <DRERow label="Faturado acumulado" value={d.faturadoAcum} color={C.blue}  pct={d.pctFaturado}/>
            <DRERow label="Recebido acumulado" value={d.recebidoAcum} color={C.green} pct={d.pctRecebido}/>
            <DRERow label="A receber (acum.)"  value={d.aReceberAcum} color={d.aReceberAcum>0?C.orange:C.muted}/>
            <DRERow label="Backlog disponível"  value={d.backlog}      color={d.backlog>0?C.yellow:C.muted}/>
            {/* Barra de progresso do contrato */}
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3) var(--arcd-space-1)"}}>
              <div style={{height:5,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden",marginBottom:"var(--arcd-space-half)"}}>
                <div style={{height:"100%",width:`${Math.min(d.pctFaturado,100)}%`,background:C.blue,borderRadius:"var(--arcd-radius-pill)"}}/>
              </div>
              <div style={{height:3,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}>
                <div style={{height:"100%",width:`${Math.min(d.pctRecebido,100)}%`,background:C.green,borderRadius:"var(--arcd-radius-pill)"}}/>
              </div>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}> Faturado {d.pctFaturado.toFixed(0)}%  <span style={{color:C.green}}></span> Recebido {d.pctRecebido.toFixed(0)}%</p>
            </div>
          </>)}

          {/* Outras despesas detalhadas */}
          {!compact && d.outrasDesp.length>0&&(
            <div style={{padding:"var(--arcd-space-1) var(--arcd-space-3) var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600,marginBottom:"var(--arcd-space-1)"}}>Detalhamento outras despesas</p>
              {d.outrasDesp.map(x=>(
                <div key={x.id} style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",padding:"var(--arcd-space-half) 0"}}>
                  <span>{x.descricao||x.categoria} <span style={{color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-caption)"}}>({fmtDateFull(x.competencia+"-01")})</span></span>
                  <div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                    <span style={{color:C.orange,fontWeight:600}}>{fmt(x.valor)}</span>
                    <button disabled={expenseCommandPending} onClick={()=>delDesp(x.id)} style={{background:"transparent",border:0,color:"var(--arcd-text-secondary)",cursor:"pointer",fontSize:"var(--arcd-type-control)",padding:0}}>x</button>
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

    const dreTableRows = (obj,cashBase) => `
      <tr class="sec"><td colspan="2">RECEITAS</td></tr>
      <tr class="entry"><td>Faturamento emitido (medições)</td><td class="val pos">R$ ${fmt2(obj.faturamento)}</td></tr>
      <tr class="entry sub"><td>&nbsp;&nbsp;Recebido em caixa</td><td class="val">R$ ${fmt2(obj.recebido||0)}</td></tr>
      <tr class="entry sub"><td>&nbsp;&nbsp;A receber</td><td class="val warn">R$ ${fmt2(obj.aReceber||0)}</td></tr>
      ${(obj.equipReceita||0)>0?`<tr class="entry sub"><td>&nbsp;&nbsp;↳ inclui locação de equip. (líq.)</td><td class="val">R$ ${fmt2(obj.equipLucro||0)}</td></tr>`:""}
      <tr class="sec"><td colspan="2">CUSTOS DIRETOS</td></tr>
      <tr class="entry"><td>(-) Mão de obra própria</td><td class="val neg">R$ ${fmt2(obj.laborCost||obj.moData?.laborCost||0)}</td></tr>
      <tr class="entry sub"><td>&nbsp;&nbsp;(-) Benefícios (VT/VR)</td><td class="val">R$ ${fmt2(obj.benefitCost||obj.moData?.benefitCost||0)}</td></tr>
      <tr class="entry"><td>(-) Terceirizados${obj.tercEmpresa!==undefined?" (obras)":""}</td><td class="val neg">R$ ${fmt2(obj.tercCost||0)}</td></tr>
      ${(obj.tercEmpresa||0)>0?`<tr class="entry"><td>(-) Terceirizados (empresa)</td><td class="val neg">R$ ${fmt2(obj.tercEmpresa)}</td></tr>`:""}
      ${(obj.comprasCost||0)>0?`<tr class="entry"><td>(-) Materiais reconhecidos por nota fiscal</td><td class="val neg">R$ ${fmt2(obj.comprasCost)}</td></tr>`:""}
      ${Math.abs(obj.transferCost||0)>0.004?`<tr class="entry"><td>${obj.transferCost>0?"(-) Material recebido de outra obra":"(+) Material enviado a outra obra"}</td><td class="val neg">R$ ${fmt2(Math.abs(obj.transferCost))}</td></tr>`:""}
      ${(obj.tercEmpresaObra||0)>0?`<tr class="entry sub"><td>&nbsp;&nbsp;Terceirizados (empresa, referência)</td><td class="val">R$ ${fmt2(obj.tercEmpresaObra)}</td></tr>`:""}
      ${(obj.rescTotal||0)>0?`<tr class="entry"><td>(-) Rescisões</td><td class="val neg">R$ ${fmt2(obj.rescTotal)}</td></tr>`:""}
      ${(obj.equipCost||0)>0?`<tr class="entry"><td>(-) Locação de equipamentos</td><td class="val neg">R$ ${fmt2(obj.equipCost)}</td></tr>`:""}
      ${(obj.outrasTotal||0)>0?`<tr class="entry"><td>(-) Outras despesas</td><td class="val neg">R$ ${fmt2(obj.outrasTotal)}</td></tr>`:""}
      <tr class="subtotal"><td>Total Custos</td><td class="val neg">R$ ${fmt2(obj.totalCustos||0)}</td></tr>
      <tr class="result ${(obj.lucroBruto||0)>=0?"pos":"neg"}">
        <td><strong>LUCRO BRUTO</strong></td>
        <td class="val"><strong>R$ ${fmt2(obj.lucroBruto||0)} (${dreMargin(obj.faturamento,obj.margemBruta)})</strong></td>
      </tr>
      <tr class="result ${(obj.saldoCaixa||0)>=0?"caixa":"neg"}">
        <td>Saldo de Caixa</td>
        <td class="val">R$ ${fmt2(obj.saldoCaixa||0)} (${dreMargin(cashBase,obj.margemCaixa)})</td>
      </tr>`;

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
  <div class="logo-box">ArcD</div>
  <div class="company">
    <h1>${escapeHtml(data.config.companyName||"ArcD Construtora")}</h1>
    ${data.config.cnpj?`<p>CNPJ: ${escapeHtml(data.config.cnpj)}</p>`:""}
    <p>DRE Gerencial - Demonstrativo de Resultado</p>
  </div>
  <div class="period">${escapeHtml(titulo.split("-").pop())}</div>
</div>

<div class="kpis">
  <div class="kpi green"><p class="kpi-l">Faturamento</p><p class="kpi-v">R$ ${fmt2(resumoPdf.faturamento)}</p></div>
  <div class="kpi blue"><p class="kpi-l">Recebido</p><p class="kpi-v">R$ ${fmt2(resumoPdf.recebido)}</p></div>
  <div class="kpi red"><p class="kpi-l">Total Custos</p><p class="kpi-v">R$ ${fmt2(resumoPdf.totalCustos)}</p></div>
  <div class="kpi ${resumoPdf.lucroBruto>=0?"green":"red"}"><p class="kpi-l">Lucro Bruto</p><p class="kpi-v">R$ ${fmt2(resumoPdf.lucroBruto)}</p></div>
</div>

<h2>${isConsolidado?"DRE Consolidado":"DRE - "+escapeHtml(dreObra.obra?.name||"")}</h2>
<table class="dre-table"><tbody>${dreTableRows(resumoPdf, isConsolidado?resumoPdf.entradasCaixa:resumoPdf.recebido)}</tbody></table>

${isConsolidado&&dre.obras.length>1?`<h2>Detalhamento por Obra</h2>${obrasSect}`:""}

<div class="footer">Gerado por MARCELL · ${new Date().toLocaleString("pt-BR")}</div>
</body></html>`;
    openReportPreview(html);
  };

  //  Excel do DRE
  const exportXLS = async () => {
    await carregarXLSX();
    const wb = XLSX.utils.book_new();
    const dreRows = (obj,cashBase) => [
      ["RECEITAS"],
      ["Faturamento emitido", obj.faturamento],
      ["Recebido em caixa",   obj.recebido||0],
      ["A receber",           obj.aReceber||0],
      ["CUSTOS DIRETOS"],
      ["(-) MO própria",      obj.laborCost||obj.moData?.laborCost||0],
      ["(-) Benefícios",      obj.benefitCost||obj.moData?.benefitCost||0],
      ["(-) Terceirizados",   obj.tercCost||0],
      ...((obj.tercEmpresa||0)>0 ? [["(-) Terceirizados (empresa)", obj.tercEmpresa]] : []),
      ...((obj.comprasCost||0)>0 ? [["(-) Materiais reconhecidos por nota fiscal", obj.comprasCost]] : []),
      ...(Math.abs(obj.transferCost||0)>0.004 ? [[obj.transferCost>0?"(-) Material recebido de outra obra":"(+) Material enviado a outra obra", Math.abs(obj.transferCost)]] : []),
      ...((obj.tercEmpresaObra||0)>0 ? [["Terceirizados (empresa, referência)", obj.tercEmpresaObra]] : []),
      ["(-) Rescisões",       obj.rescTotal||0],
      ["(-) Outras despesas", obj.outrasTotal||0],
      ["Total Custos",        obj.totalCustos||0],
      ["LUCRO BRUTO",         obj.lucroBruto||0],
      ["Margem Bruta %",      dreMargin(obj.faturamento,obj.margemBruta)],
      ["Saldo de Caixa",      obj.saldoCaixa||0],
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
    const histHeader=["Mês","Faturamento","Recebido","Custos","Lucro Bruto","Margem %"];
    const histBody=hist.map(h=>[h.mes,h.faturamento,h.recebido,h.totalCustos,h.lucroBruto,dreMargin(h.faturamento,h.margemBruta)]);
    const wsH=XLSX.utils.aoa_to_sheet([["Histórico 6 meses"],[],histHeader,...histBody]);
    wsH["!cols"]=[14,14,12,12,14,10].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,wsH,"Histórico");

    await XLSX.writeFile(wb,`arcd-dre-${year}-${String(month+1).padStart(2,"0")}.xlsx`);
    showToast("Excel DRE gerado!");
  };

  //  RENDER
  const mudarVisaoDRE = (proximaVisao) => {
    setView(proximaVisao);
    if (proximaVisao === "historico") setPeriodoDRE("mes");
  };
  const dreViews=[
    ["consolidado","Consolidado","Visão geral de todas as obras"],
    ["obra","Por obra","Detalhamento individual"],
    ["historico","Evolução mensal","Comparativo dos últimos meses"],
  ];
  const dreWorkSelector=<Sel label="Obra em análise" value={selObra} onChange={setSelObra} options={data.obras.map(o=>({v:o.id,l:o.name}))}/>;
  const despesasVisiveis=(data.outrasDesp||[]).filter(d=>
    d.competencia===`${year}-${String(month+1).padStart(2,"0")}`&&
    (!(obraIdFixo||view==="obra")||d.obraId===obraFinanceiraId));

  return (
    <div className="anim dre-page" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>

      <PageHero
        eyebrow="Demonstrativo gerencial"
        title="DRE por Obra"
        description="Faturamento, custos, resultado, caixa e posição dos contratos."
      />
      <ScopeNote title="Recorte deste DRE">{obraIdFixo||view==='obra'?`Obra ${data.obras.find(o=>o.id===obraFinanceiraId)?.name||'não disponível'}`:'Consolidado do seu acesso'} · {view==='historico'?`Evolução mensal até ${fullMonth(month)} ${year}`:`${fullMonth(month)} ${year} · ${periodoDRE==='mes'?'mês completo':periodoDRE==='q1'?'1ª quinzena (06–20)':'2ª quinzena (21–05)'}`}.</ScopeNote>

      <section ref={dreControls} className="dre-toolbar" aria-label="Filtros e visualização do DRE">
        {!isDesktop&&!obraIdFixo&&<Sel label="Visão do DRE" value={view} onChange={mudarVisaoDRE} options={dreViews.map(([v,l])=>({v,l}))}/>}
        {!isDesktop&&!obraIdFixo&&view==="obra"&&dreWorkSelector}
        <TaskDisclosure enabled={!isDesktop} summary={`Período de análise · ${period}`}>
        <div className="dre-toolbar-heading">
          <div>
            <p>Período de análise</p>
            <span>Escolha a competência e a mesma régua usada na folha.</span>
          </div>
          <span className="dre-toolbar-period">{period}</span>
        </div>

        <div className="dre-period-controls">
          <Sel label="Ano" value={String(year)} onChange={v=>setYear(Number(v))} options={years}/>
          <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={Array.from({length:12},(_,i)=>({v:String(i),l:fullMonth(i)}))}/>
          <Sel label="Apuração" value={periodoDRE} onChange={setPeriodoDRE} disabled={view==="historico"} options={[
            {v:"mes",l:"Mês completo (01 ao último dia)"},
            {v:"q1",l:"1ª quinzena da folha (06–20)"},
            {v:"q2",l:"2ª quinzena da folha (21–05)"},
          ]}/>
        </div>

        <div className="dre-period-note">
          <Ic n="info" s={14}/>
          <p><b>Base da mão de obra:</b> {periodoDRE==="mes"
            ?"mês civil. Inclui partes de três ciclos de folha; não deve ser comparado diretamente com uma única quinzena."
            :`mesmos dias da Folha de Pagamento: ${fmtDate(dreObra.per0||dre.per0)} a ${fmtDate(dreObra.perF||dre.perF)}.`}</p>
        </div>
        </TaskDisclosure>
        {isDesktop&&!obraIdFixo&&<TabRow equal tabs={dreViews} active={view} onChange={mudarVisaoDRE}/>}
        {isDesktop&&!obraIdFixo&&view==="obra"&&<div className="dre-work-selector">{dreWorkSelector}</div>}
      </section>

      <DreReconciliationManager key={view==="obra"?obraFinanceiraId:"consolidado"} data={data} update={update}
        currentUser={currentUser} obraId={view==="obra"?obraFinanceiraId:""}/>

      {exibirAvisoCalculoLocal&&<Alert variant="warning" role="status">
        <AlertTitle>Cálculo local da obra</AlertTitle>
        <AlertDescription>
          <p>O razão financeiro não retornou os valores desta obra no período. Os valores abaixo foram calculados com os dados disponíveis no app. O PDF será liberado quando o razão retornar o demonstrativo.</p>
          <Btn v="ghost" onClick={()=>setTentativaDRE(tentativa=>tentativa+1)}>Tentar novamente</Btn>
        </AlertDescription>
      </Alert>}
      {carregandoObra?<LoadingState label="o DRE da obra"/>:<>
      {/* KPI cards do recorte atual */}
      <div className="dre-kpi-grid">
        {[
          ["faturamento","Faturamento",  dreResumo.faturamento,  `${period}`],
          ["recebido","Recebido",     dreResumo.recebido,     `a receber: ${fmt(dreResumo.aReceber)}`],
          ["custos","Total de custos", dreResumo.totalCustos,  `MO + terceiros + outros`],
          ["lucro","Lucro bruto",  dreResumo.lucroBruto,   `margem ${dreMargin(dreResumo.faturamento,dreResumo.margemBruta)}`],
        ].map(([k,l,v,s])=>(
          <button type="button" className="dre-kpi-card" key={l} onClick={()=>{setDetalheKpi(k);setFiltroDetalhe({busca:"",categoria:"todos",obra:"todas",ordem:"data_desc"});}}>
            <p>{l}</p>
            <p data-tone={k==="lucro"&&v<0?"danger":undefined}>{fmt(v)}</p>
            <span className="dre-kpi-footer"><span>{s}</span><b>Ver movimentos <span aria-hidden="true">→</span></b></span>
          </button>
        ))}
      </div>

      {/*  VIEW: CONSOLIDADO  */}
      {view==="consolidado"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
          <TaskDisclosure summary="Demonstrativo consolidado completo" defaultOpen={isDesktop}><div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:`${C.green}10`,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
              <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-card-title)",color:C.green,textTransform:"uppercase"}}>DRE Consolidado - {period}</p>
            </div>
            <DRESection title="Receitas" color={C.green}/>
            <DRERow label="Faturamento total" value={dre.faturamento} color={C.green} bold/>
            <DRERow label="Recebido em caixa"  value={dre.recebido}    color={C.blue}  indent={1}/>
            <DRERow label="A receber"           value={dre.aReceber}    color={dre.aReceber>0?C.orange:C.muted} indent={1}/>
            <DRESection title="Custos Diretos" color={C.red}/>
            <DRERow label={`(-) MO própria · ${dre.days?.length||0} dias no período`} value={dre.laborCost} color={C.orange} indent={1}/>
            <DRERow label="(-) Benefícios VT/VR" value={dre.benefitCost}  color={C.muted}  indent={1}/>
            <DRERow label="(-) Terceirizados (obras)" value={dre.tercCost}     color={C.purple} indent={1}/>
            {dre.tercEmpresa>0&&<DRERow label="(-) Terceirizados (empresa)" value={dre.tercEmpresa} color={C.purple} indent={1}/>}
            {dre.comprasCost>0&&<DRERow label="(-) Materiais reconhecidos por nota fiscal" value={dre.comprasCost} color={C.yellowD} indent={1}/>}
            {Math.abs(dre.transferCost||0)>0.004&&<DRERow label={dre.transferCost>0?"(-) Material recebido de outra obra":"(+) Material enviado a outra obra"} value={Math.abs(dre.transferCost)} color={C.yellowD} indent={1}/>}
            {dre.rescTotal>0&&<DRERow label="(-) Rescisões" value={dre.rescTotal} color={C.red} indent={1}/>}
            {dre.outrasTotal>0&&<DRERow label="(-) Outras despesas" value={dre.outrasTotal} color={C.orange} indent={1}/>}
            <DRERow label="Total custos" value={dre.totalCustos} color={C.red} bold/>
            <DRESeparator/>
            <DRERow label="LUCRO BRUTO" value={dre.lucroBruto} color={(dre.lucroBruto>0?C.green:dre.lucroBruto<0?C.red:C.muted)} bold pct={dre.margemBruta} marginBase={dre.faturamento}/>
            <DRERow label="Saldo de Caixa" value={dre.saldoCaixa} color={dre.saldoCaixa>=0?C.blue:C.red} bold pct={dre.margemCaixa} marginBase={dre.entradasCaixa}/>
            <DRESection title="Posição Acumulada (Todas as Obras)" color={C.blue}/>
            <DRERow label="Faturado acumulado" value={dre.faturadoAcum} color={C.blue}/>
            <DRERow label="Recebido acumulado" value={dre.recebidoAcum} color={C.green}/>
            <DRERow label="Backlog disponível"  value={dre.backlog}      color={dre.backlog>0?C.yellow:C.muted}/>
          </div>

          </TaskDisclosure>
          <TaskDisclosure summary="Gráficos do consolidado" defaultOpen={isDesktop}>
          {/* Gráfico: Faturamento vs Lucro 6 meses */}
          <Suspense fallback={<LoadingState label="gráfico"/>}>
            <LazyDreFaturamentoResultadoChart hist={hist}/>
          </Suspense>

          {/* Distribuição de custos */}
          <Suspense fallback={<LoadingState label="gráfico"/>}>
            <LazyDreDistribuicaoCustosChart dre={dre}/>
          </Suspense>

          </TaskDisclosure>
          {/* Por obra compact */}
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:1}}>Resumo por obra</p>
          <Inp label="Pesquisar obra no resumo do DRE" value={dreWorkSearch} onChange={setDreWorkSearch}/>
          <ScopeNote title="Resumo por obra">A busca e a paginação não alteram os totais consolidados nem o relatório exportado.</ScopeNote>
          <RecordListPagination pagination={dreWorksPage} label="obras no DRE"/>
          {dreWorksPage.rows.map(o=>isDesktop?renderObraDRE(o,true):o.obra&&
            <RecordAction key={o.obra.id} className="w-full" onClick={()=>{
              setSelObra(o.obra.id);mudarVisaoDRE("obra");
              requestAnimationFrame(()=>dreControls.current?.querySelector("select")?.focus());
            }}>
              <span className="grid gap-1">
                <strong><span className="sr-only">Abrir DRE de </span>{o.obra.name}</strong>
                <span>Lucro bruto {fmt(o.lucroBruto)} · Margem {dreMargin(o.faturamento,o.margemBruta)}</span>
              </span>
            </RecordAction>)}
        </div>
      )}

      {/*  VIEW: POR OBRA  */}
      {view==="obra"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          {!isDesktop&&<TaskDisclosure summary="Demonstrativo da obra">{renderObraDRE(dreObra,false)}</TaskDisclosure>}
          <TaskDisclosure enabled={!isDesktop} summary="Avaliação do CFO">
          <section className="dre-ai-full-report" style={{marginTop:0}}>
            <header>
              <div><p>Gemini · direção financeira</p><h3>Avaliação do CFO</h3></div>
              <button type="button" onClick={analisarObraComoCFO} disabled={avaliandoCFOObra}><Ic n="brain" s={12}/> {avaliandoCFOObra?"Analisando...":avaliacaoCFOObra?"Atualizar avaliação":"Analisar esta obra"}</button>
            </header>
            <div className="dre-ai-indicators">
              <div><span>Pessoas no período</span><strong>{equipeObra.pessoas}</strong><small>com presença registrada na obra</small></div>
              <div><span>Homem-dias</span><strong>{equipeObra.homemDias.toFixed(1)}</strong><small>presenças integrais e meios dias</small></div>
              <div><span>Custo de mão de obra</span><strong>{fmt(dreObra.moData.laborCost+dreObra.moData.benefitCost)}</strong><small>folha e benefícios no período</small></div>
              <div><span>Histórico analisado</span><strong>6 meses</strong><small>faturamento, caixa, custo e margem</small></div>
            </div>
            {!avaliacaoCFOObra?<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55,marginTop:"var(--arcd-space-2)"}}>O CFO cruza resultado, caixa, custo da equipe, homem-dias e evolução mensal. Quando faltarem avanço físico ou produção executada, ele indicará que não há base para afirmar excesso de pessoal.</p>:<>
              <div className="dre-ai-conclusion" style={{marginTop:"var(--arcd-space-2)"}}><span>Veredicto · {avaliacaoCFOObra.veredicto||"inconclusivo"}</span><p>{avaliacaoCFOObra.avaliacao}</p></div>
              <div className="dre-ai-diagnosis-grid">
                <article><span>Mão de obra · {avaliacaoCFOObra.maoDeObra?.veredicto||"inconclusivo"}</span><p>{avaliacaoCFOObra.maoDeObra?.analise}</p><small>{avaliacaoCFOObra.maoDeObra?.decisao}</small></article>
                <article><span>Evolução mês a mês · {avaliacaoCFOObra.historico?.tendencia||"inconclusiva"}</span><p>{avaliacaoCFOObra.historico?.leitura}</p><small>Melhor: {avaliacaoCFOObra.historico?.melhorMes||"—"} · Pior: {avaliacaoCFOObra.historico?.piorMes||"—"}</small></article>
              </div>
              <p className="dre-ai-report-label">Decisões recomendadas</p>
              <div className="dre-ai-action-plan">{(avaliacaoCFOObra.decisoes||[]).map((x,i)=><article key={`${x.prioridade}-${i}`}><span>{x.prazo}</span><div><strong>{x.prioridade}. {x.acao}</strong><small>{x.impactoEsperado} · Indicador: {x.indicador}</small></div></article>)}</div>
              {avaliacaoCFOObra.conclusao&&<div className="dre-ai-conclusion"><span>Conclusão do CFO</span><p>{avaliacaoCFOObra.conclusao}</p></div>}
              {(avaliacaoCFOObra.dadosFaltantes||[]).length>0&&<><p className="dre-ai-report-label">Dados necessários para uma decisão mais precisa</p><ul>{avaliacaoCFOObra.dadosFaltantes.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
            </>}
          </section>
          </TaskDisclosure>
          {isDesktop&&renderObraDRE(dreObra,false)}
        </div>
      )}

      </>}
      {/*  VIEW: HISTÓRICO  */}
      {view==="historico"&&(
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr",gap:"var(--arcd-space-1)"}}>
              {["Mês","Faturamento","Recebido","Lucro","Margem"].map(h=>(
                <p key={h} style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{h}</p>
              ))}
            </div>
            {hist.map((h,i)=>(
              <div key={i} style={{
                padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:i<hist.length-1?`var(--arcd-border-width) solid var(--arcd-border-subtle)22`:"none",
                display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr",gap:"var(--arcd-space-1)",
                background:h.m===month&&h.y===year?`${C.yellow}0a`:"transparent",
              }}>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:h.m===month&&h.y===year?600:500,color:h.m===month&&h.y===year?C.yellow:"var(--arcd-text-primary)"}}>{h.mes}{h.m===month&&h.y===year?" ":""}</p>
                <p style={{fontSize:"var(--arcd-type-body)",color:C.green,fontWeight:600}}>{fmt(h.faturamento)}</p>
                <p style={{fontSize:"var(--arcd-type-body)",color:C.blue}}>{fmt(h.recebido)}</p>
                <p style={{fontSize:"var(--arcd-type-body)",color:(h.lucroBruto>0?C.green:h.lucroBruto<0?C.red:C.muted),fontWeight:600}}>{fmt(h.lucroBruto)}</p>
                <p style={{fontSize:"var(--arcd-type-body)",color:(h.margemBruta>0?C.green:h.margemBruta<0?C.red:C.muted),fontWeight:600}}>{dreMargin(h.faturamento,h.margemBruta)}</p>
              </div>
            ))}
          </div>
          {/* Gráfico margem */}
          <Suspense fallback={<LoadingState label="gráfico"/>}>
            <LazyDreMargemChart hist={hist}/>
          </Suspense>
        </div>
      )}

      {/* Botão: lançar outras despesas */}
      {podeLancarDespesa&&<button onClick={()=>{setDespForm({obraId:obraFinanceiraId||data.obras[0]?.id||"",competencia:`${year}-${String(month+1).padStart(2,"0")}`,categoria:"material",descricao:"",valor:""});setDespModal(true);}} style={{
        background:`${C.orange}10`,border:`var(--arcd-border-width) dashed ${C.orange}66`,borderRadius:"var(--arcd-box-radius)",
        color:C.orange,padding:"var(--arcd-space-2) var(--arcd-space-3)",cursor:"pointer",fontFamily:"var(--arcd-font-sans)",
        fontWeight:600,fontSize:"var(--arcd-type-control)",letterSpacing:.5,textAlign:"left",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",
      }}>
        <Ic n="plus" color={C.orange}/> Lançar outras despesas (materiais, equipamentos, taxas...)
      </button>}

      {/* Outras despesas do mês */}
      {!carregandoObra&&despesasVisiveis.length>0&&(
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
          <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,background:`${C.orange}10`}}>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-body)",color:C.orange,textTransform:"uppercase"}}>Outras despesas - {period}</p>
          </div>
          {despesasVisiveis.map(d=>(
            <div key={d.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)22`}}>
              <div>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600}}>{d.descricao||d.categoria}</p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{rotuloCategoria(data, d.categoria)}  {data.obras.find(o=>o.id===d.obraId)?.name||"-"}</p>
              </div>
              <div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                <p style={{color:C.orange,fontWeight:600}}>{fmt(d.valor)}</p>
                {podeLancarDespesa&&<Btn size="sm" v="danger" disabled={expenseCommandPending} onClick={()=>delDesp(d.id)}><Ic n="trash"/></Btn>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Exportações */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
        <Btn onClick={gerarPDF} disabled={bloquearPdfObra} v="secondary" full><Ic n="file"/> DRE PDF</Btn>
        <Btn onClick={exportXLS} disabled={carregandoObra} v="success" full><Ic n="download"/> Excel Completo</Btn>
      </div>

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
              {!obraIdFixo&&view!=="obra"&&<Sel label="Obra" value={filtroDetalhe.obra} onChange={v=>setFiltroDetalhe(f=>({...f,obra:v}))}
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
                  <span data-label="Valor" className={x.valorExibido<0?"is-negative":"is-positive"}>{fmt(x.valorExibido)}</span>
                </div>
              )):<div className="dre-detail-empty"><Ic n="search" s={20}/><p>Nenhum movimento encontrado com estes filtros.</p></div>}
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: outras despesas */}
      <DesignSystemDialog open={podeLancarDespesa&&despModal} onOpenChange={setDespModal} title="Lançar Outras Despesas">
        <div style={{display:"grid",gap:"var(--arcd-space-2)"}}>
          {obraIdFixo
            ? <DesignSystemInput label="Obra" value={data.obras.find(o=>o.id===obraIdFixo)?.name||"Obra atual"} onChange={()=>{}} disabled/>
            : <DesignSystemSelect label="Obra" required value={despForm.obraId} onChange={e=>DF("obraId")(e.target.value)} options={[{value:"",label:"Selecione"},...data.obras.map(o=>({value:o.id,label:o.name}))]}/>
          }
          <DesignSystemInput label="Competência (mês/ano)" required type="month" value={despForm.competencia} onChange={e=>DF("competencia")(e.target.value)}/>
          <DesignSystemSelect label="Categoria" required value={despForm.categoria} onChange={e=>DF("categoria")(e.target.value)} options={categoriasDesp(data).map(c=>({value:c.v,label:c.l}))}/>
          <DesignSystemInput label="Descrição" value={despForm.descricao} onChange={e=>DF("descricao")(e.target.value)} placeholder="Ex.: Concreto fck 25 - 20m, Andaime locado..."/>
          <DesignSystemInput label="Valor (R$)" required inputMode="decimal" value={despForm.valor} onChange={e=>DF("valor")(e.target.value)} placeholder="0,00"/>
          {despForm.categoria==="material" && ["admin_only","fixed_labor_admin"].includes(
            (data.obras.find(o=>o.id===(obraIdFixo||despForm.obraId))||{}).contractType
          ) && (
            <div>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-muted)",textTransform:"uppercase",marginBottom:"var(--arcd-space-1)"}}>Este material entra na taxa de administração?</p>
              <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
                <DesignSystemButton size="sm" variant={despForm.contaAdmin!==false?"success":"ghost"} onClick={()=>DF("contaAdmin")(true)} style={{flex:1}}>Sim, entra</DesignSystemButton>
                <DesignSystemButton size="sm" variant={despForm.contaAdmin===false?"danger":"ghost"} onClick={()=>DF("contaAdmin")(false)} style={{flex:1}}>Não entra</DesignSystemButton>
              </div>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:1.4}}>Material comprado direto pelo cliente ou já embutido no contrato, por exemplo, não deve entrar na base do percentual de administração.</p>
            </div>
          )}
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
            <DesignSystemButton variant="ghost" onClick={()=>setDespModal(false)} style={{flex:1}}>Cancelar</DesignSystemButton>
            <DesignSystemButton disabled={expenseCommandPending} onClick={saveDesp} style={{flex:1}}><Ic n="check"/> {expenseCommandPending?"Salvando...":"Lançar"}</DesignSystemButton>
          </div>
        </div>
      </DesignSystemDialog>
    </div>
  );
}
