import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { chamarIA, consultarDreEmpresaCanonico } from "../../api";
import { Button } from "../../components/ui/button";
import { pedirMotivo } from "../../design-system/confirmacao.js";
import { contar } from "../../design-system/copy.js";
import { FilterBar } from "../../design-system/patterns/FilterBar.jsx";
import { EmptyState, ErrorState } from "../../design-system/patterns/FeedbackState.jsx";
import { WorkScopeNote, companyScope } from "../../design-system/patterns/WorkScopeNote.jsx";
import { useWorkContextScreen } from "../workflow/work-context.js";
import { Termo } from "../../design-system/patterns/Termo.jsx";
import { Checkbox } from "../../design-system/primitives/Checkbox.jsx";
import { Input as DesignSystemInput } from "../../design-system/primitives/Input.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { Select as DesignSystemSelect } from "../../design-system/primitives/Select.jsx";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { expenseAmount } from "../../domains/dre/mutations.js";
import { companyDreHistory } from "../../domains/dre/company-dre-history.js";
import { COMPANY_COST_CENTERS, COMPANY_EXPENSE_CATEGORIES, COMPANY_EXPENSE_GROUPS, COMPANY_PAYMENT_METHODS, companyCostCenterLabel, companyExpenseCategory, companyExpenseCategoryOptions, companyExpenseGroup, emptyCompanyExpenseGroupTotals } from "../../domains/dre/expense-taxonomy";
import { previewCompanyRecurrences } from "../../domains/financeiro/recurrence-preview.js";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import AnnualDre from "../financeiro/AnnualDre.jsx";
import DreBankPosition from "../financeiro/DreBankPosition.jsx";
import FinancialPreview from "../financeiro/FinancialPreview.jsx";
import { jsonDaRespostaIA } from "../financeiro/LegacyDocumentTools.jsx";
import MonthlyDreMemorial from "../financeiro/MonthlyDreMemorial.jsx";
import { useRememberWorkflowScope, useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useWorkspaceScroll, useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { escapeHtml, fmt, fmtDate, fullMonth, pct1, today, uid } from "../../legacy/format.js";
import { C } from "../../legacy/palette.js";
import { Btn, Ic, Inp, LoadingState, Modal, PageHero, Sel, TabRow } from "../../legacy/ui.jsx";
import { openReportPreview } from "../../reports/report-preview.js";
import { printPaletteCss } from "../../design-system/themes/print-palette.js";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";
import { dreMargin } from "./dre-margin.js";
import { chaveDaTentativa } from "../../lib/tentativa.js";

const LazyDreEmpresaHistoricoChart = lazy(() => import("../../components/charts/DreEmpresaHistoricoChart.jsx"));

//
// DRE DA EMPRESA - Demonstrativo de Resultado do Exercício Gerencial
//

export const CATS_DESP = COMPANY_EXPENSE_CATEGORIES.map(category => ({
  v:category.id, l:category.label, grupo:category.group,
}));
const GRUPOS_DESP = COMPANY_EXPENSE_GROUPS.map(group => ({
  v:group.id, l:group.label, shortLabel:group.shortLabel,
}));
const emptyCompanyExpenseForm = competencia => ({
  competencia, categoria:"aluguel", descricao:"", valor:"", recorrente:false,
  fornecedor:"", documento:"", centroCusto:"escritorio", vencimento:"",
  formaPagamento:"", cartao:"", parcelas:"1", pago:false, dataPagamento:"",
  observacao:"",
});

export function DREEmpresa(props) {
  const [annual,setAnnual]=useWorkspaceState("dre_emp","annual",false);
  const {navigate,intent}=useWorkflow();
  const user=props.currentUser;
  // O DRE empresa não segue a Obra em foco: o topo diz "Empresa · todas as obras".
  useWorkContextScreen({mode:"company"});
  useEffect(()=>{
    if(intent?.tabId==="dre_emp"&&intent.action==="review-company-purchase-expenses"&&
      ["admin","financeiro"].includes(user?.role)&&!user.obraId&&podeAcessarAba(user,"dre_emp"))setAnnual(false);
  },[intent?.sequence]);
  const openBank=["admin","financeiro"].includes(user?.role)&&!user?.obraId&&podeAcessarAba(user,"conc")
    ? id=>navigate("conc",{},{action:"review-financial-origin",record:{transactionIds:[id],label:"Memorial do DRE"}})
    : undefined;
  const visao=<div className="annual-dre__view-switch" aria-label="Visão do DRE"><button type="button" aria-pressed={!annual} onClick={()=>setAnnual(false)}>DRE mensal e lançamentos</button><button type="button" aria-pressed={annual} onClick={()=>setAnnual(true)}>DRE anual ajustável</button></div>;
  // O título vem antes da escolha entre mensal e anual, como nas outras telas.
  return annual?<><PageHero eyebrow="Controladoria · Resultado da empresa" title="DRE empresa"/>{visao}<AnnualDre update={props.update} onOpenWork={props.onOpenWork} onOpenBank={openBank}/></>:<DREEmpresaMensal {...props} onOpenBank={openBank} visao={visao}/>;
}

const ROTULOS_DIAGNOSTICO={resultado:"Resultado",caixa:"Caixa",custos:"Custos",maoDeObra:"Mão de obra",tendencia:"Tendência"};

function DREEmpresaMensal({ data, showToast, currentUser=null, dispatchCommand=null, onOpenWork, onOpenBank, visao }) {
  const {intent,navigate}=useWorkflow();
  const useSessionState=(key,initial)=>useWorkspaceState("dre_emp",key,initial);
  useWorkspaceScroll("dre_emp");
  const { cols, isMobile, formGrid } = useBreakpoint();
  const now = new Date();
  const [year,  setYear]   = useSessionState("year",now.getFullYear());
  const [month, setMonth]  = useSessionState("month",now.getMonth());
  const [bankAccount,setBankAccount]=useSessionState("bankAccount","");
  const [abaDRE, setAbaDRE] = useSessionState("abaDRE","inteligencia");
  const seeBankPosition=['admin','financeiro'].includes(currentUser?.role)&&!currentUser?.obraId&&podeAcessarAba(currentUser,'conc');
  useEffect(()=>{
    if(intent?.tabId!=="dre_emp"||intent.action==="resume")return;
    if(intent.scope.year!=null)setYear(intent.scope.year);
    if(intent.scope.month!=null)setMonth(intent.scope.month);
    if(intent.action==="review-company-purchase-expenses"&&["admin","financeiro"].includes(currentUser?.role)&&
      !currentUser.obraId&&podeAcessarAba(currentUser,"dre_emp"))setAbaDRE("despesas");
  },[intent?.sequence]);
  useRememberWorkflowScope("dre_emp",{obraId:"",year,month,period:"mes"});
  const [memorialDetail,setMemorialDetail]=useState(null);
  const [analiseConsultada, setAnaliseIA] = useState(null);
  const [analisandoIA, setAnalisandoIA] = useState(false);
  const [despModal, setDespModal] = useState(false);
  const [expenseCommandPending,setExpenseCommandPending]=useState(false);
  const [editDesp,  setEditDesp]  = useState(null);
  const [despForm,  setDespForm]  = useState(emptyCompanyExpenseForm(""));
  const tentativa=useRef(null);
  const [recurrencePreview,setRecurrencePreview]=useState(null);
  const [expenseGroupFilter,setExpenseGroupFilter]=useSessionState("expenseGroupFilter","all");
  const [expenseCenterFilter,setExpenseCenterFilter]=useSessionState("expenseCenterFilter","all");
  const [expenseSearch,setExpenseSearch]=useSessionState("expenseSearch","");
  const [erros,setErros]=useState({});
  const [novaConsulta,setNovaConsulta]=useState(0);
  const consulta=useMemo(()=>({year,month,includeBankAudit:seeBankPosition}),[data,year,month,novaConsulta,seeBankPosition]);
  const [respostaRazao,setRespostaRazao]=useState(null);
  // Horário da última leitura válida de cada mês nesta sessão, mostrado quando a consulta seguinte falha (VG-5).
  const [ultimasLeituras,setUltimasLeituras]=useState({});
  const leiturasValidas=useRef(new Set());
  const respostaAtual=respostaRazao?.consulta===consulta?respostaRazao:null;
  const razaoEmpresa=respostaAtual?.report||null;
  const razaoCarregando=!respostaAtual;
  const analiseIA=analiseConsultada?.consulta===consulta?analiseConsultada.resultado:null;
  const DF = k => v => setDespForm(f=>({...f,[k]:v}));

  const ym      = `${year}-${String(month+1).padStart(2,"0")}`;
  const openNewCompanyExpense=()=>{
    setErros({});tentativa.current=null;
    setDespForm({...emptyCompanyExpenseForm(ym),id:uid()});
    setEditDesp(null);
    setDespModal(true);
  };
  const openEditCompanyExpense=expense=>{
    setErros({});tentativa.current=null;
    const persisted=(data.despesasEmpresa||[]).find(item=>item.id===expense.id)||{};
    setDespForm({
      ...emptyCompanyExpenseForm(expense.competencia||ym),
      ...persisted,...expense,
      valor:String(expense.valor??persisted.valor??""),
      parcelas:String(expense.parcelas??persisted.parcelas??1),
      recorrente:expense.recorrente===true||persisted.recorrente===true,
      pago:expense.pago===true||persisted.pago===true,id:expense.id,
    });
    setEditDesp(expense.id);
    setDespModal(true);
  };
  // A tela empresarial é leitora do snapshot canônico. Não há fallback para
  // filtros/reduções locais: se a projeção ainda não estiver disponível, a UI
  // mostra estado vazio e deixa explícita a pendência de sincronização.
  const dreVazio=useMemo(()=>({
    ym,faturamentoObras:0,receitaLocacoes:0,faturamentoTotal:0,recebidoObras:0,descontoLocacoes:0,deducoesTributarias:0,deducaoISS:0,deducaoPIS:0,deducaoCOFINS:0,totalDeducoes:0,receitaLiquida:0,
    laborTotal:0,benefTotal:0,tercTotal:0,rescTotal:0,outrasDiretas:0,repasseEquipamentosTerceiros:0,manutencaoLocacoes:0,custoLocacoes:0,totalCSP:0,lucroBruto:0,margemBruta:0,
    despPorCat:Object.fromEntries(CATS_DESP.map(item=>[item.v,0])),despPorGrupo:emptyCompanyExpenseGroupTotals(),
    totalDespPessoal:0,totalDespOcupacao:0,totalDespAdministrativo:0,totalDespComercial:0,totalDespFinanceiro:0,
    totalDespAdmin:0,totalDespFiscal:0,totalDespOutros:0,totalDespOp:0,
    ebitda:0,margemEbitda:0,resultFinanceiro:0,lair:0,provisaoIR:0,provisaoCSLL:0,totalImpostoLucro:0,lucroLiquido:0,margemLiquida:0,
    despEmp:[],porObra:[],entradasCaixa:0,saidasCaixa:0,saldoCaixa:0,contasReceber:0,contasPagar:0,comprometido:0,
    recebimentosNaoAlocados:0,pagamentosNaoAlocados:0,
  }),[ym]);
  useEffect(()=>{
    let ativo=true;
    setMemorialDetail(null);
    consultarDreEmpresaCanonico(consulta).then(report=>{
      if(!ativo)return;
      const chave=`${consulta.year}-${consulta.month}`;
      const valido=report?.status===200&&["canonical_ledger","closed_snapshot"].includes(report.source)
        &&["faturamentoTotal","receitaLiquida","ebitda","lucroLiquido"].every(field=>Number.isFinite(report.current?.[field]));
      if(valido){leiturasValidas.current.add(chave);setUltimasLeituras(lidas=>({...lidas,[chave]:new Date()}));}
      // Causa só quando se sabe. Vazio neutro apenas para 200 sem demonstrativo (current ausente) num mês
      // que nunca teve leitura válida nesta sessão. Demonstrativo com valor não numérico, origem inesperada
      // ou sumiço depois de uma leitura boa é erro do servidor; 4xx é recusa; sem status é servidor.
      const status=Number(report?.status);
      const semDemonstrativo=status===200&&report?.current==null&&!leiturasValidas.current.has(chave);
      const causa=status>=400&&status<500?"recusado":semDemonstrativo?"sem_demonstrativo":"servidor";
      setRespostaRazao(valido?{consulta,report}:{consulta,erro:report?.error||"",causa});
    }).catch(()=>{
      if(ativo)setRespostaRazao({consulta,erro:"",causa:"rede"});
    });
    return()=>{ativo=false;};
  },[consulta]);
  const dre = useMemo(()=>["canonical_ledger","closed_snapshot"].includes(razaoEmpresa?.source)&&razaoEmpresa.current
    ? {...dreVazio,...razaoEmpresa.current,fonteFinanceira:"razao_canonico"}
    : {...dreVazio,fonteFinanceira:"sincronizacao_pendente"},[dreVazio,razaoEmpresa]);
  const expenseGroupTotals=useMemo(()=>GRUPOS_DESP.reduce((totals,group)=>({
    ...totals,
    [group.v]:Number(dre.despPorGrupo?.[group.v] ?? CATS_DESP
      .filter(category=>category.grupo===group.v)
      .reduce((sum,category)=>sum+Number(dre.despPorCat?.[category.v]||0),0)),
  }),emptyCompanyExpenseGroupTotals()),[dre.despPorCat,dre.despPorGrupo]);
  const visibleCompanyExpenses=useMemo(()=>{
    const query=expenseSearch.trim().toLowerCase();
    return (dre.despEmp||[]).filter(expense=>{
      const group=companyExpenseGroup(expense.categoria).id;
      if(expenseGroupFilter!=="all"&&group!==expenseGroupFilter)return false;
      if(expenseCenterFilter!=="all"&&expense.centroCusto!==expenseCenterFilter)return false;
      if(!query)return true;
      return [
        expense.descricao,expense.fornecedor,expense.documento,expense.cartao,
        companyExpenseCategory(expense.categoria).label,companyExpenseGroup(expense.categoria).label,companyCostCenterLabel(expense.centroCusto),
      ].join(" ").toLowerCase().includes(query);
    });
  },[dre.despEmp,expenseGroupFilter,expenseCenterFilter,expenseSearch]);
  const expenseControl=useMemo(()=>{
    const todayIso=today();
    return (dre.despEmp||[]).reduce((summary,expense)=>{
      if(expense.pago===true){summary.paid+=Number(expense.valor||0);return summary;}
      summary.open+=Number(expense.valor||0);
      if(expense.vencimento&&expense.vencimento<todayIso)summary.overdue+=Number(expense.valor||0);
      return summary;
    },{paid:0,open:0,overdue:0});
  },[dre.despEmp]);
  const period  = `${fullMonth(month)} ${year}`;
  const years   = Array.from({length:4},(_,i)=>now.getFullYear()-2+i).map(y=>({v:String(y),l:String(y)}));
  const mudarMes=passo=>{const d=new Date(year,month+passo,1);setYear(d.getFullYear());setMonth(d.getMonth());};
  const fmt2    = n => Number(n||0).toFixed(2).replace(".",",");

  const currentMonth = today().slice(0,7);
  const historico = useMemo(() => companyDreHistory({
    year, month, report:razaoEmpresa, currentMonth,
  }), [year,month,razaoEmpresa,currentMonth]);

  const diagnosticoGerencial = useMemo(() => {
    const alertas = [];
    const acoesObra = dre.porObra.map(o => {
      const custoMO=o.laborCost+o.benefitCost;
      const semReceita=o.receita<=0&&o.despesa>0;
      const margem=o.margemPct;
      let nivel="saudavel", titulo="Margem preservada", acao="Manter acompanhamento semanal de custos e faturamento.";
      if(semReceita){nivel="critico";titulo="Custo sem faturamento no período";acao="Confirmar competência da medição e programar faturamento do serviço executado.";}
      else if(o.resultado<0){nivel="critico";titulo="Obra operando com resultado negativo";acao="Revisar imediatamente medição, efetivo alocado, terceiros e despesas não previstas.";}
      else if(margem!=null&&margem<15){nivel="atencao";titulo="Margem abaixo da faixa de segurança";acao="Negociar medição adicional e limitar custos até recuperar margem acima de 15%.";}
      else if(o.terc>o.despesa*.45&&o.despesa>0){nivel="atencao";titulo="Terceirização concentra os custos";acao="Conferir medições dos terceiros e comparar execução contratada versus entregue.";}
      else if(custoMO>o.despesa*.7&&o.despesa>0){nivel="atencao";titulo="Mão de obra concentra os custos";acao="Revisar produtividade, lotação diária e aderência do efetivo ao cronograma.";}
      return {...o,nivel,titulo,acao,custoMO};
    }).sort((a,b)=>({critico:0,atencao:1,saudavel:2}[a.nivel]-{critico:0,atencao:1,saudavel:2}[b.nivel]||a.resultado-b.resultado));
    const conversao=dre.faturamentoObras>0?dre.recebidoObras/dre.faturamentoObras*100:0;
    const pesoCSP=dre.receitaLiquida>0?dre.totalCSP/dre.receitaLiquida*100:0;
    const pesoOp=dre.receitaLiquida>0?dre.totalDespOp/dre.receitaLiquida*100:0;
    if(conversao<70&&dre.faturamentoObras>0)alertas.push({nivel:"critico",titulo:"Caixa abaixo do faturamento",texto:`Apenas ${Math.round(conversao)}% do faturado entrou em caixa.`,acao:"Priorizar cobrança das medições vencidas e confirmar datas de recebimento."});
    if(dre.receitaLiquida>0&&dre.margemEbitda<10)alertas.push({nivel:dre.ebitda<0?"critico":"atencao",titulo:"Resultado operacional pressionado",texto:`Margem EBITDA de ${dreMargin(dre.receitaLiquida,dre.margemEbitda)}.`,acao:"Atacar primeiro custos das obras negativas e despesas administrativas recorrentes."});
    if(pesoCSP>75)alertas.push({nivel:"atencao",titulo:"Custos diretos elevados",texto:`O CSP consome ${Math.round(pesoCSP)}% da receita líquida.`,acao:"Revisar produtividade de mão de obra, terceiros e despesas diretas por obra."});
    if(pesoOp>15)alertas.push({nivel:"atencao",titulo:"Estrutura administrativa pesada",texto:`Despesas operacionais representam ${Math.round(pesoOp)}% da receita líquida.`,acao:"Revisar contratos recorrentes e separar despesas que pertencem às obras."});
    const criticos=acoesObra.filter(o=>o.nivel==="critico").length;
    const atencao=acoesObra.filter(o=>o.nivel==="atencao").length;
    const score=Math.max(0,Math.min(100,100-criticos*18-atencao*8-(dre.ebitda<0?20:0)-(conversao<70?12:0)));
    return {alertas,acoesObra,conversao,pesoCSP,pesoOp,score,criticos,atencao};
  },[dre]);

  const executarAnaliseIA = async () => {
    setAnalisandoIA(true);
    try{
      const contexto={
        modulo:"dre",periodo:ym,
        empresa:{
          faturamento:dre.receitaLocacoes,recebido:null,receitaLiquida:dre.receitaLiquida,
          deducoes:{iss:dre.deducaoISS,pis:dre.deducaoPIS,cofins:dre.deducaoCOFINS,total:dre.totalDeducoes},
          custosDiretos:{repassesEManutencao:dre.custoLocacoes,total:dre.totalCSP},
          lucroBruto:dre.lucroBruto,margemBruta:dre.margemBruta,
          despesasOperacionais:{
            pessoal:expenseGroupTotals.pessoal,ocupacao:expenseGroupTotals.ocupacao,
            administrativas:expenseGroupTotals.administrativo,comercialViagens:expenseGroupTotals.comercial,
            financeiras:expenseGroupTotals.financeiro,fiscais:expenseGroupTotals.fiscal,
            outras:expenseGroupTotals.outros,total:dre.totalDespOp,porCategoria:dre.despPorCat,
          },
          ebitda:dre.ebitda,margemEbitda:dre.margemEbitda,lucroLiquido:dre.lucroLiquido,margemLiquida:dre.margemLiquida,
        },
        obras:[],
        tendencia:historico.map(h=>({mes:h.mes,receitaLocacoes:h.receitaLocacoes,custosDiretos:h.totalCSP,despesasOperacionais:h.totalDespOp,ebitda:h.ebitda,lucroLiquido:h.lucroLiquido})),
      };
      const prompt=`Você é o CFO da operação de locação de equipamentos. Produza uma Avaliação completa somente sobre o DRE das locações fornecido e retorne SOMENTE JSON válido:
{"veredicto":"saudavel|atencao|critico","resumoExecutivo":"4 a 6 frases objetivas com decisão central","diagnosticoEmpresa":{"resultado":"faturamento, lucro bruto, EBITDA e lucro líquido","caixa":"faturamento versus recebimento e risco","custos":"composição e concentração","maoDeObra":"custo, pessoas e homem-dias","tendencia":"comparação dos seis meses"},"indicadores":[{"nome":"indicador","valor":"valor fornecido ou percentual calculável","leitura":"interpretação curta"}],"prioridades":[{"nivel":"critico|atencao|oportunidade","titulo":"curto","evidencia":"com números fornecidos","causaProvavel":"hipótese identificada","acao":"decisão objetiva","impactoEsperado":"efeito, sem inventar valor","prazo":"Hoje|7 dias|30 dias","indicador":"como medir"}],"obras":[{"obraId":"ID existente","veredicto":"saudavel|atencao|critico","diagnostico":"resultado e margem","caixa":"situação observável","custos":"principal concentração","maoDeObra":"se está adequada, precisa revisão ou é inconclusiva","historico":"leitura mês a mês","riscos":["curto"],"acoes":["específica"],"impacto":"alto|medio|baixo"}],"plano30Dias":[{"ordem":1,"prazo":"Hoje|7 dias|15 dias|30 dias","acao":"verificável","responsavelSugerido":"função","indicador":"como medir conclusão"}],"oportunidades":["sustentada pelos dados"],"inconsistenciasDados":["ausência ou limitação"],"conclusao":"veredicto final em 2 a 4 frases"}.
Regras: não inclua faturamento, folha, compras ou custos de execução das obras. Não invente números, datas, clientes, recebimentos ou causas. Analise receita de locações, repasses, manutenção, despesas operacionais e evolução mensal. Faça no máximo 7 prioridades e 10 ações.`;
      const resposta=await chamarIA({modulo:"dre",prompt,contexto});
      if(!resposta.ok)throw new Error(resposta.error||"A IA não respondeu.");
      const estruturada=jsonDaRespostaIA(resposta.reply||resposta.answer);
      setAnaliseIA({consulta,resultado:{...estruturada,geradoEm:new Date().toISOString()}});
      showToast("Análise automática gerada.");
    }catch(error){showToast(error.message||"Não foi possível gerar o parecer.","error");}
    finally{setAnalisandoIA(false);}
  };

  const copiarParecer = async () => {
    const linhas=[
      `ANÁLISE FINANCEIRA · ${period}`,
      analiseIA?.resumoExecutivo||analiseIA?.resumo||`Saúde financeira ${diagnosticoGerencial.score}/100.`,
      analiseIA?.diagnosticoEmpresa?.resultado&&`\nRESULTADO\n${analiseIA.diagnosticoEmpresa.resultado}`,
      analiseIA?.diagnosticoEmpresa?.caixa&&`\nCAIXA\n${analiseIA.diagnosticoEmpresa.caixa}`,
      analiseIA?.diagnosticoEmpresa?.custos&&`\nCUSTOS\n${analiseIA.diagnosticoEmpresa.custos}`,
      ...((analiseIA?.prioridades||diagnosticoGerencial.alertas).map(x=>`• ${x.titulo}: ${x.evidencia||x.texto||""} Ação: ${x.acao}`)),
      ...((analiseIA?.obras||diagnosticoGerencial.acoesObra.filter(o=>o.nivel!=="saudavel")).map(x=>`• ${x.nome||data.obras.find(o=>o.id===x.obraId)?.name||"Obra"}: ${x.diagnostico||x.titulo}. ${x.acao}`)),
      ...(analiseIA?.plano30Dias||[]).map(x=>`${x.ordem}. [${x.prazo}] ${x.acao} · ${x.responsavelSugerido} · Indicador: ${x.indicador}`),
      analiseIA?.conclusao&&`\nCONCLUSÃO\n${analiseIA.conclusao}`,
    ].filter(Boolean).join("\n");
    try{await navigator.clipboard.writeText(linhas);showToast("Parecer copiado.");}
    catch{showToast("Não foi possível copiar o parecer.","error");}
  };

  const imprimirRelatorioIA = () => {
    if(!analiseIA){showToast("Gere a análise automática primeiro.","warn");return;}
    const lista=(itens=[])=>`<ul>${itens.map(x=>`<li>${escapeHtml(typeof x==="string"?x:x.acao||x.titulo||"")}</li>`).join("")}</ul>`;
    const obras=(analiseIA.obras||[]).map(o=>`<section class="obra">
      <h3>${escapeHtml(data.obras.find(x=>x.id===o.obraId)?.name||"Obra")}</h3>
      <p>${escapeHtml(o.diagnostico||"")}</p>
      <p><b>Caixa:</b> ${escapeHtml(o.caixa||"Não conclusivo")}</p>
      <p><b>Custos:</b> ${escapeHtml(o.custos||"Não conclusivo")}</p>
      ${lista(o.riscos)}${lista(o.acoes)}
    </section>`).join("");
    const html=`<!doctype html><html><head><meta charset="utf-8"><title>Relatório gerencial DRE · ${escapeHtml(period)}</title><style>
${printPaletteCss()}*{box-sizing:border-box}body{color:var(--arcd-print-text-primary);background:var(--arcd-print-surface);margin:0;padding:28px;font-size:11px}.toolbar{position:fixed;right:14px;top:12px}.toolbar button{padding:9px 14px;border:0;background:var(--mrc-gold);color:var(--mrc-navy);font-weight:700}.head{border-bottom:3px solid var(--mrc-gold);padding-bottom:14px;margin-bottom:18px}.head small{color:var(--arcd-print-text-secondary);font-weight:700}.head h1{margin:4px 0}.head p{color:var(--arcd-print-text-secondary)}.summary{font-size:13px;line-height:1.55;background:var(--arcd-print-surface-subtle);padding:13px;border-left:3px solid var(--mrc-gold)}.grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:15px 0}.box,.obra{border:1px solid var(--arcd-print-border-default);padding:11px;break-inside:avoid}.box h2,.obra h3{font-size:12px;margin:0 0 6px}.box p,.obra p{line-height:1.45;margin:4px 0}h2.sec{font-size:14px;margin:20px 0 8px;border-bottom:1px solid var(--arcd-print-border-default);padding-bottom:5px}ul{padding-left:17px;margin:6px 0;line-height:1.45}.plan{width:100%;border-collapse:collapse}.plan th,.plan td{border-bottom:1px solid var(--arcd-print-border-default);padding:7px;text-align:left}.plan th{background:var(--arcd-print-surface-muted);font-size:9px}.foot{margin-top:20px;color:var(--arcd-print-text-secondary);font-size:9px;border-top:1px solid var(--arcd-print-border-subtle);padding-top:8px}@media print{.toolbar{display:none}@page{size:A4;margin:10mm}body{padding:0}}</style></head><body>
<div class="toolbar"><button onclick="window.print()">Imprimir / salvar PDF</button></div>
<header class="head"><small>MARCELL · DIREÇÃO FINANCEIRA</small><h1>Análise financeira automática</h1><p>${escapeHtml(period)} · Gerada por IA · Veredicto: ${escapeHtml(analiseIA.veredicto||"inconclusivo")} · ${escapeHtml(new Date(analiseIA.geradoEm).toLocaleString("pt-BR"))}</p></header>
<p class="summary">${escapeHtml(analiseIA.resumoExecutivo||analiseIA.resumo||"")}</p>
<div class="grid">${Object.entries(analiseIA.diagnosticoEmpresa||{}).map(([k,v])=>`<div class="box"><h2>${escapeHtml(ROTULOS_DIAGNOSTICO[k]||k)}</h2><p>${escapeHtml(v)}</p></div>`).join("")}</div>
<h2 class="sec">Prioridades</h2>${(analiseIA.prioridades||[]).map((x,i)=>`<div class="box"><h2>${i+1}. ${escapeHtml(x.titulo||"")}</h2><p>${escapeHtml(x.evidencia||"")}</p><p><b>Ação:</b> ${escapeHtml(x.acao||"")} · ${escapeHtml(x.prazo||"")}</p></div>`).join("")}
<h2 class="sec">Análise por obra</h2><div class="grid">${obras}</div>
<h2 class="sec">Plano de 30 dias</h2><table class="plan"><thead><tr><th>PRAZO</th><th>AÇÃO</th><th>RESPONSÁVEL</th><th>INDICADOR</th></tr></thead><tbody>${(analiseIA.plano30Dias||[]).map(x=>`<tr><td>${escapeHtml(x.prazo||"")}</td><td>${escapeHtml(x.acao||"")}</td><td>${escapeHtml(x.responsavelSugerido||"")}</td><td>${escapeHtml(x.indicador||"")}</td></tr>`).join("")}</tbody></table>
<h2 class="sec">Oportunidades</h2>${lista(analiseIA.oportunidades)}
<h2 class="sec">Limitações e dados a conferir</h2>${lista(analiseIA.inconsistenciasDados)}
<h2 class="sec">Conclusão</h2><p>${escapeHtml(analiseIA.conclusao||"")}</p>
<p class="foot">Relatório gerencial baseado nos dados disponíveis no MARCELL. Não substitui validação contábil, fiscal ou documental.</p></body></html>`;
    openReportPreview(html);
  };

  // A cópia só é enviada depois da revisão das obrigações selecionadas.
  const replicarRecorrentes = () => {
    const fromCompetence=month===0?`${year-1}-12`:`${year}-${String(month).padStart(2,"0")}`;
    const plan=previewCompanyRecurrences(data,{fromCompetence,toCompetence:ym});
    setRecurrencePreview({...plan,fromCompetence,toCompetence:ym,selected:plan.rows.filter(row=>row.eligible).map(row=>row.source.id)});
  };
  const confirmarRecorrentes = async() => {
    if(!dispatchCommand||expenseCommandPending||!recurrencePreview?.selected.length)return;
    setExpenseCommandPending(true);
    try{
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.COMPANY_RECURRING_EXPENSES_REPLICATED,
        idempotencyKey:`company-expenses-replicate-${recurrencePreview.toCompetence}-${uid()}`,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{fromCompetence:recurrencePreview.fromCompetence,toCompetence:recurrencePreview.toCompetence,
          sourceIds:recurrencePreview.selected,previewFingerprint:recurrencePreview.fingerprint,
          ids:recurrencePreview.selected.map(()=>uid())},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a cópia.");
      setRecurrencePreview(null);
      showToast(`${contar(result.copied||0,"despesa recorrente copiada","despesas recorrentes copiadas")}.`);
    }catch(error){setRecurrencePreview(current=>({...current,error:error.message}));}
    finally{setExpenseCommandPending(false);}
  };

  const saveDesp = async() => {
    if(!dispatchCommand||expenseCommandPending)return;
    // As mesmas exigências do comando, ditas no campo antes de enviar.
    const faltas={
      ...(!despForm.competencia&&{competencia:"Informe o mês da despesa."}),
      ...(!despForm.descricao.trim()&&{descricao:"Informe a descrição."}),
      ...(!(expenseAmount(despForm.valor)>0)&&{valor:"Informe um valor, como 480,50."}),
      ...(despForm.pago&&!despForm.dataPagamento&&{dataPagamento:"Informe a data em que a despesa foi paga."}),
    };
    setErros(faltas);
    if(Object.keys(faltas).length){requestAnimationFrame(()=>document.querySelector('[role="dialog"] [aria-invalid="true"]')?.focus());return;}
    const {id}=despForm,idempotencyKey=chaveDaTentativa(tentativa,`company-expense-save-${id}`,despForm);
    setExpenseCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.despesasEmpresa||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.COMPANY_EXPENSE_SAVED,
          idempotencyKey,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{expense:despForm},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a despesa.");
      setDespModal(false);setEditDesp(null);
      showToast(editDesp?"Despesa atualizada.":"Despesa registrada.");
    }catch(error){
      showToast(error.message||"Não foi possível registrar a despesa.","error");
    }finally{
      setExpenseCommandPending(false);
    }
  };

  const delDesp = async despesa => {
    const {id}=despesa;
    if(!dispatchCommand||expenseCommandPending)return;
    const motivo=await pedirMotivo({
      title:"Cancelar esta despesa?",
      description:`${despesa.descricao||companyExpenseCategory(despesa.categoria).label} · ${fmt(despesa.valor)}${despesa.fornecedor?` · ${despesa.fornecedor}`:""}\nEla sai do DRE e continua guardada no histórico com o motivo.`,
      confirmLabel:"Cancelar despesa",
    });
    if(!motivo)return;
    setExpenseCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.despesasEmpresa||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.COMPANY_EXPENSE_CANCELLED,
          idempotencyKey:`company-expense-cancel-${id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{expenseId:id,reason:motivo},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o cancelamento.");
      showToast("Despesa cancelada e preservada para auditoria.");
    }catch(error){
      showToast(error.message||"Não foi possível cancelar a despesa.","error");
    }finally{
      setExpenseCommandPending(false);
    }
  };

  //  PDF gerencial
  const gerarPDF = () => {
    const d=dre;
    const row=(label,value,cls="entry")=>
      `<tr class="${cls}"><td>${label}</td><td class="val ${value<0?'neg':value>0?'pos':''}">${value<0?'(R$ '+fmt2(-value)+')':'R$ '+fmt2(value)}</td></tr>`;
    const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>DRE - ${period}</title>
<style>
${printPaletteCss()}
*{box-sizing:border-box;margin:0;padding:0}
body{color:var(--arcd-print-text-primary);background:var(--arcd-print-surface);padding:30px;font-size:11px}
.btn-print{position:fixed;top:10px;right:10px;background:var(--mrc-gold);color:var(--mrc-navy);border:none;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer}
.ph{display:flex;align-items:center;gap:14px;padding-bottom:14px;border-bottom:3px solid var(--arcd-print-text-primary);margin-bottom:20px}
.logo{background:var(--mrc-navy);color:var(--mrc-gold);padding:10px 16px;font-size:18px;font-weight:900;letter-spacing:2px}
.company h1{font-size:16px;font-weight:900}.company p{font-size:10px;color:var(--arcd-print-text-secondary);margin-top:2px}
.period{font-size:18px;font-weight:900;text-align:right;flex:1}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}
.kpi{border:1px solid var(--arcd-print-border-default);padding:10px 12px}
.kpi.gold{border-top:3px solid var(--mrc-gold)}.kpi.green{border-top:3px solid var(--arcd-print-success-text)}.kpi.red{border-top:3px solid var(--arcd-print-danger-text)}.kpi.blue{border-top:3px solid var(--arcd-print-info-text)}
.kpi-l{font-size:9px;font-weight:700;text-transform:uppercase;color:var(--arcd-print-text-secondary)}.kpi-v{font-size:16px;font-weight:900;margin-top:4px}
table{width:100%;border-collapse:collapse;margin:4px 0}
td{padding:5px 8px;border-bottom:1px solid var(--arcd-print-border-subtle);font-size:11px}
td.val{text-align:right;font-weight:700;min-width:110px}
.pos{color:var(--arcd-print-success-text)}.neg{color:var(--arcd-print-danger-text)}
.sec td{background:var(--mrc-sand);font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--arcd-print-text-primary);padding:5px 8px;border-bottom:1px solid var(--arcd-print-border-subtle)}
.sub td{padding-left:18px;color:var(--arcd-print-text-secondary);font-style:italic}
.subtot td{font-weight:900;background:var(--mrc-sand);border-top:2px solid var(--arcd-print-border-default)}
.result td{font-size:13px;font-weight:900;border-top:2px solid var(--arcd-print-text-primary)}
.result.liq td{border-top-width:3px}
.footer{margin-top:28px;text-align:center;font-size:9px;color:var(--arcd-print-text-secondary);border-top:1px solid var(--arcd-print-border-subtle);padding-top:8px}
@media print{.btn-print{display:none}}
</style></head>
<body>
<button class="btn-print" onclick="window.print()"> Imprimir / PDF</button>
<div class="ph">
  <div class="logo">MARCELL</div>
  <div class="company">
    <h1>${escapeHtml(data.config.companyName||"MARCELL")}</h1>
    ${data.config.cnpj?`<p>CNPJ: ${escapeHtml(data.config.cnpj)}</p>`:""}
    <p>Demonstrativo de Resultado do Exercício - DRE Gerencial</p>
  </div>
  <div class="period">${period}</div>
</div>
<div class="kpis">
  <div class="kpi gold"><p class="kpi-l">Faturamento bruto</p><p class="kpi-v">R$ ${fmt2(d.faturamentoTotal)}</p></div>
  <div class="kpi blue"><p class="kpi-l">Lucro bruto</p><p class="kpi-v ${d.lucroBruto<0?'neg':'pos'}">R$ ${fmt2(d.lucroBruto)}</p></div>
  <div class="kpi green"><p class="kpi-l">EBITDA</p><p class="kpi-v ${d.ebitda<0?'neg':'pos'}">R$ ${fmt2(d.ebitda)}</p></div>
  <div class="kpi ${d.lucroLiquido>=0?'green':'red'}"><p class="kpi-l">Lucro líquido</p><p class="kpi-v ${d.lucroLiquido<0?'neg':'pos'}">R$ ${fmt2(d.lucroLiquido)}</p></div>
</div>
<table><tbody>
  <tr class="sec"><td>Receita bruta da empresa</td><td class="val">R$ ${fmt2(d.faturamentoTotal)}</td></tr>
  ${row("Faturamento de obras (medições emitidas)",d.faturamentoObras,"sub")}
  ${row(d.rentalRevenueBasis?"Receitas de locação após recebimento":"Locação de equipamentos da empresa",d.receitaLocacoes,"sub")}
  ${d.receitaCorporativa>0?row("Outras receitas reconhecidas",d.receitaCorporativa,"sub"):""}
  <tr class="sec"><td>(-) Deduções da receita</td><td class="val neg">(R$ ${fmt2(d.totalDeducoes)})</td></tr>
  ${d.descontoLocacoes>0?row("(-) Descontos comerciais das locações",-d.descontoLocacoes,"sub"):""}
  ${d.deducaoISS>0?row("(-) ISS "+data.config.aliquotaISS+"%",-d.deducaoISS,"sub"):""}
  ${d.deducaoPIS>0?row("(-) PIS "+data.config.aliquotaPIS+"%",-d.deducaoPIS,"sub"):""}
  ${d.deducaoCOFINS>0?row("(-) COFINS "+data.config.aliquotaCOFINS+"%",-d.deducaoCOFINS,"sub"):""}
  <tr class="subtot"><td>= Receita líquida de serviços</td><td class="val ${d.receitaLiquida<0?'neg':'pos'}">R$ ${fmt2(d.receitaLiquida)}</td></tr>

  <tr class="sec"><td>(-) Custo dos serviços prestados (CSP)</td><td class="val neg">(R$ ${fmt2(d.totalCSP)})</td></tr>
  ${row("(-) Mão de obra direta (folha)",-d.laborTotal,"sub")}
  ${d.benefTotal>0?row("(-) Encargos e benefícios (VT/VR)",-d.benefTotal,"sub"):""}
  ${d.tercTotal>0?row("(-) Terceirizados",-d.tercTotal,"sub"):""}
  ${d.rescTotal>0?row("(-) Rescisões no período",-d.rescTotal,"sub"):""}
  ${d.outrasDiretas>0?row("(-) Outras despesas diretas de obra",-d.outrasDiretas,"sub"):""}
  ${d.repasseEquipamentosTerceiros>0?row("(-) Repasse dos equipamentos de terceiros",-d.repasseEquipamentosTerceiros,"sub"):""}
  ${d.manutencaoLocacoes>0?row("(-) Manutenção das locações paga pela empresa",-d.manutencaoLocacoes,"sub"):""}
  <tr class="result"><td>= Lucro bruto</td><td class="val ${d.lucroBruto<0?'neg':'pos'}">R$ ${fmt2(d.lucroBruto)} (${dreMargin(d.receitaLiquida,d.margemBruta)})</td></tr>

  <tr class="sec"><td>(-) Despesas operacionais</td><td class="val neg">(R$ ${fmt2(d.totalDespOp)})</td></tr>
  ${GRUPOS_DESP.filter(group=>expenseGroupTotals[group.v]>0).map(group=>`
    <tr class="sub"><td>${escapeHtml(group.l)}</td><td class="val neg">(R$ ${fmt2(expenseGroupTotals[group.v])})</td></tr>
    ${CATS_DESP.filter(category=>category.grupo===group.v&&Number(d.despPorCat?.[category.v]||0)>0)
      .map(category=>row("(-) "+category.l,-d.despPorCat[category.v],"sub")).join("")}
  `).join("")}
  <tr class="result"><td>= EBITDA (resultado operacional)</td><td class="val ${d.ebitda<0?'neg':'pos'}">R$ ${fmt2(d.ebitda)} (${dreMargin(d.receitaLiquida,d.margemEbitda)})</td></tr>

  <tr class="sec"><td>(+/-) Resultado financeiro</td><td class="val">-</td></tr>
  <tr class="subtot"><td>= LAIR (lucro antes do IR)</td><td class="val ${d.lair<0?'neg':'pos'}">R$ ${fmt2(d.lair)}</td></tr>

  ${d.totalImpostoLucro>0?`<tr class="sec"><td>(-) Provisão para IR + CSLL</td><td class="val neg">(R$ ${fmt2(d.totalImpostoLucro)})</td></tr>`:""}
  ${d.provisaoIR>0?row("(-) IR "+data.config.aliquotaIR+"%",-d.provisaoIR,"sub"):""}
  ${d.provisaoCSLL>0?row("(-) CSLL "+data.config.aliquotaCSLL+"%",-d.provisaoCSLL,"sub"):""}

  <tr class="result liq"><td>= Lucro ou prejuízo líquido</td><td class="val ${d.lucroLiquido<0?'neg':'pos'}">R$ ${fmt2(d.lucroLiquido)} (${dreMargin(d.receitaLiquida,d.margemLiquida)})</td></tr>
</tbody></table>
<div class="footer">Gerado por MARCELL Ponto PRO · ${new Date().toLocaleString("pt-BR")} - uso gerencial, não substitui o balanço contábil oficial</div>
</body></html>`;
    openReportPreview(html);
  };

  //  Linha DRE reutilizável
  const DRow = ({label,value,color,bold=false,indent=0,pct=null,noBorder=false,sources})=>{
    const c = color||(value>=0?C.text:C.red);
    return (
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:`${bold?"8px":"5px"} 0 5px ${indent*14}px`,borderBottom:noBorder?"none":`var(--arcd-border-width) solid var(--arcd-border-subtle)`,background:bold?`${c}05`:"transparent"}}>
        <p style={{fontSize:"var(--arcd-type-body)",color:bold?c:"var(--arcd-text-secondary)",fontWeight:bold?600:400}}>{label}</p>
        <div style={{textAlign:"right",flexShrink:0}}>
          <p style={{fontSize:bold?"var(--arcd-type-card-title)":"var(--arcd-type-body)",color:c,fontWeight:600}}>{sources?<Button variant="ghost" className="dre-monthly-memorial-trigger" disabled={!razaoEmpresa?.current} aria-label={`Consultar memorial: ${label}`} onClick={()=>setMemorialDetail({row:{label,sources},month:dre,period,value})}>{fmt(value)}</Button>:fmt(value)}</p>
          {pct!==null&&<p style={{fontSize:"var(--arcd-type-caption)",color:c,marginTop:1}}>{pct1(pct)}</p>}
        </div>
      </div>
    );
  };
  const DSec=({title,color=C.yellow,value=null})=>(
    <div style={{background:color==="separator"?"var(--arcd-border-subtle)":"var(--arcd-surface-card)",borderLeft:`var(--arcd-border-width) solid ${color==="separator"?C.line:color}`,padding:"var(--arcd-space-1) var(--arcd-space-2)",marginTop:"var(--arcd-space-2)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:color==="separator"?"var(--arcd-text-secondary)":color,}}>{title}</p>
      {value!==null&&<p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:value<0?C.red:C.text}}>{fmt(value)}</p>}
    </div>
  );
  // Resultado positivo é o normal: só o negativo ganha cor.
  const DResult=({label,value,pct,size=1})=>(
    <div style={{background:"var(--arcd-surface-subtle)",border:`var(--arcd-border-width) solid ${value<0?C.red:"var(--arcd-border-default)"}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",marginTop:"var(--arcd-space-1)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <p style={{fontSize:size>1?"var(--arcd-type-card-title)":"var(--arcd-type-body)",fontWeight:600}}>{label}</p>
      <div style={{textAlign:"right"}}>
        <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:value<0?C.red:C.text}}>{fmt(value)}</p>
        {pct!==undefined&&<p style={{fontSize:"var(--arcd-type-label)",color:value<0?C.red:C.muted}}>{dreMargin(dre.receitaLiquida,pct)}</p>}
      </div>
    </div>
  );

  return (
    <div className="anim dre-company" data-view={abaDRE} style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      {razaoEmpresa&&memorialDetail&&<MonthlyDreMemorial detail={memorialDetail} bankTraces={onOpenBank?razaoEmpresa.bankTraces:undefined} onClose={()=>setMemorialDetail(null)} onOpenWork={onOpenWork} onOpenBank={onOpenBank}/>}

      <PageHero
        eyebrow="Controladoria · Resultado da empresa"
        title="DRE empresa"
        actions={razaoEmpresa&&<>
          <Btn v="ghost" size="sm" onClick={copiarParecer}><Ic n="copy" s={13}/> Copiar parecer</Btn>
          {analiseIA&&<Btn v="ghost" size="sm" onClick={imprimirRelatorioIA}><Ic n="file" s={13}/> PDF da análise</Btn>}
          <Btn size="sm" onClick={gerarPDF}><Ic n="file" s={13}/> Exportar PDF</Btn>
        </>}
      />

      {visao}

      <WorkScopeNote id="dre-emp-escopo" {...companyScope(currentUser?.obraId&&(data.obras||[]).find(o=>o.id===currentUser.obraId)?.name)} source="empresa" extra={<><Termo dica="Demonstração do Resultado: receitas menos custos e despesas do período.">DRE</Termo> com obras e locações separadas.</>}/>

      <div className="dre-company-toolbar" style={{flexDirection:"column",alignItems:"stretch"}}>
        <div className="dre-company-period" style={{gridTemplateColumns:isMobile?"1fr 1fr":"repeat(4,max-content)",alignItems:"end"}}>
          <Sel label="Ano" value={String(year)} onChange={v=>setYear(Number(v))} options={years}/>
          <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={Array.from({length:12},(_,i)=>({v:String(i),l:fullMonth(i)}))}/>
          <Btn v="quiet" size="sm" disabled={month===0&&String(year)===years[0].v} onClick={()=>mudarMes(-1)}><Ic n="chevL"/> Mês anterior</Btn>
          <Btn v="quiet" size="sm" disabled={month===11&&String(year)===years.at(-1).v} onClick={()=>mudarMes(1)}>Próximo mês <Ic n="chevR"/></Btn>
        </div>
        <TabRow tabs={[
          { v:"inteligencia", l:"Visão gerencial", icon:"brain" },
          { v:"demonstrativo", l:"Demonstrativo", icon:"receipt" },
          { v:"obras", l:"Análise por obra", icon:"building" },
          { v:"despesas", l:"Despesas operacionais", icon:"wallet" },
        ]} active={abaDRE} onChange={setAbaDRE}/>
      </div>

      {razaoCarregando?<LoadingState label="o DRE mensal"/>:respostaAtual.causa==="sem_demonstrativo"?<EmptyState headingLevel={2}
          title={ym>currentMonth?`Sem demonstrativo em ${period}`:`O servidor não devolveu o demonstrativo de ${period}`}
          description={ym>currentMonth?"Este mês ainda não começou, por isso não tem demonstrativo.":<>Este demonstrativo só mostra números do servidor, que respondeu sem demonstrativo para este mês.
            {" "}A DRE obras e o Dashboard podem mostrar valores deste mês: eles usam uma estimativa feita na tela com os lançamentos.
            {" "}O que fazer: use Tentar de novo. Se continuar sem resultado, confira na Conciliação se os movimentos do mês têm obra e categoria.</>}
          action={<span className="dre-company-error-actions">{ym>currentMonth
            ?<Button variant="secondary" onClick={()=>{setYear(now.getFullYear());setMonth(now.getMonth());}}>Ir para o mês atual</Button>
            :<><Button variant="secondary" onClick={()=>setNovaConsulta(n=>n+1)}>Tentar de novo</Button>
              {podeAcessarAba(currentUser,"conc")&&navigate&&<Button variant="quiet" onClick={()=>navigate("conc",{year,month})}>Abrir Conciliação</Button>}
              <Button variant="quiet" onClick={()=>mudarMes(-1)}>Ver o mês anterior</Button></>}</span>}/>
        :!razaoEmpresa?<ErrorState headingLevel={2}
        title={`Não foi possível montar o DRE de ${period}`}
        description={<>{({
          rede:"O servidor não respondeu. Confira a internet e use Tentar de novo.",
          servidor:"O servidor respondeu com erro ao montar o demonstrativo. Use Tentar de novo em alguns minutos; se continuar, avise o administrador.",
          recusado:"O servidor recusou a consulta deste demonstrativo. Confira o período e o seu acesso; se o motivo abaixo não ajudar, avise o administrador.",
        })[respostaAtual.causa]||"Use Tentar de novo."}
          {" "}Os números do Dashboard e dos relatórios não mudam por causa deste aviso.
          {respostaAtual.erro?<><br/>Motivo informado pelo servidor: {respostaAtual.erro}</>:null}
          <br/>{ultimasLeituras[`${year}-${month}`]?`Última leitura deste mês com sucesso: hoje às ${ultimasLeituras[`${year}-${month}`].toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}.`:"Nenhuma leitura deste mês deu certo nesta sessão."}</>}
        action={<span className="dre-company-error-actions">
          <Button variant="secondary" onClick={()=>setNovaConsulta(n=>n+1)}>Tentar de novo</Button>
          {podeAcessarAba(currentUser,"conc")&&navigate&&<Button variant="quiet" onClick={()=>navigate("conc",{year,month})}>Abrir Conciliação</Button>}
        </span>}/>:<>
      {/* KPI bar */}
      <div className="dre-company-kpis mrc-kpi-strip mrc-kpi-strip--summary" aria-describedby="dre-emp-escopo">
        {[
          ["Faturamento",dre.faturamentoTotal,`Obras ${fmt(dre.faturamentoObras)} · locações ${fmt(dre.receitaLocacoes)}`],
          ["Receita líquida",dre.receitaLiquida,`${pct1(dre.totalDeducoes/Math.max(dre.faturamentoTotal,1)*100)} em deduções`],
          [<Termo key="ebitda" dica="Resultado da operação antes de juros e impostos sobre o lucro.">EBITDA</Termo>,dre.ebitda,`Margem ${dreMargin(dre.receitaLiquida,dre.margemEbitda)}`],
          ["Lucro líquido",dre.lucroLiquido,`Margem ${dreMargin(dre.receitaLiquida,dre.margemLiquida)}`],
        ].map(([l,v,s],i)=>(
          <div className="mrc-kpi-strip__item" key={i} data-negative={v<0} data-tone={v<0?"danger":undefined}>
            <span className="mrc-kpi__label">{l}</span>
            <strong className="mrc-kpi__value">{fmt(v)}</strong>
            <span className="mrc-kpi__detail">{s}</span>
          </div>
        ))}
      </div>

      <section className="dre-company-panel dre-company-intelligence">
        <div className="dre-ai-command">
          <div className="dre-ai-score">
            <span><Termo dica="Começa em 100 e perde 18 por obra crítica, 8 por obra em atenção, 20 se o EBITDA for negativo e 12 se menos de 70% do faturado das obras foi recebido ou se não houve faturamento de obras.">Saúde financeira</Termo></span>
            <strong>{diagnosticoGerencial.score}</strong>
            <small>de 100 · {contar(diagnosticoGerencial.criticos,"crítica","críticas")}, {diagnosticoGerencial.atencao} atenção</small>
          </div>
          <div className="dre-ai-summary">
            <p>Leitura automática · {period}</p>
            <h2>{analiseIA?.resumoExecutivo||analiseIA?.resumo||(
              dre.ebitda<0?"A empresa está consumindo caixa na operação."
              :diagnosticoGerencial.criticos?"Há obras que exigem correção financeira imediata."
              :dre.receitaLiquida<=0?"Sem receita líquida positiva para avaliar a margem."
              :dre.margemEbitda<10?"A operação é positiva, mas a margem está pressionada."
              :"A operação está positiva; preserve margem e acelere recebimentos."
            )}</h2>
            <span>Conversão em caixa {Math.round(diagnosticoGerencial.conversao)}% · <Termo dica="Custo dos serviços prestados: mão de obra, terceiros e gastos diretos das obras.">CSP</Termo> {Math.round(diagnosticoGerencial.pesoCSP)}% da receita líquida · estrutura {Math.round(diagnosticoGerencial.pesoOp)}%</span>
          </div>
          <button type="button" onClick={executarAnaliseIA} disabled={analisandoIA}>
            <Ic n="brain" s={15}/>{analisandoIA?"Analisando…":analiseIA?"Atualizar análise automática (IA)":"Gerar análise automática (IA)"}
          </button>
        </div>

        <div className="dre-ai-priorities">
          <div className="dre-ai-section-head"><div><p>Ordem de ação</p><h3>O que fazer agora</h3></div><span>{contar((analiseIA?.prioridades||diagnosticoGerencial.alertas).length,"recomendação","recomendações")}</span></div>
          <div className="dre-ai-priority-list">
            {(analiseIA?.prioridades||diagnosticoGerencial.alertas).length
              ? (analiseIA?.prioridades||diagnosticoGerencial.alertas).map((x,i)=><article key={`${x.titulo}-${i}`} data-level={x.nivel}>
                  <span>{String(i+1).padStart(2,"0")}</span>
                  <div><p>{x.titulo}</p><small>{x.evidencia||x.texto}</small></div>
                  <strong>{x.acao}</strong>
                </article>)
              : <div className="dre-ai-empty"><Ic n="check" s={17}/><p>Nenhum risco estrutural detectado neste período. Mantenha cobrança e custos sob acompanhamento.</p></div>}
          </div>
        </div>

        <div className="dre-ai-section-head"><div><p>Decisão por contrato</p><h3>Orientações por obra</h3></div><span>Ordenadas por impacto</span></div>
        <div className="dre-ai-work-grid">
          {(analiseIA?.obras?.length ? analiseIA.obras.map(x=>({
            ...x,name:data.obras.find(o=>o.id===x.obraId)?.name||"Obra",nivel:x.impacto==="alto"?"critico":x.impacto==="medio"?"atencao":"saudavel",
            titulo:x.diagnostico,acao:(x.acoes||[])[0]||x.acao||"Revisar no fechamento gerencial.",
            resultado:dre.porObra.find(o=>o.id===x.obraId)?.resultado||0,margemPct:dre.porObra.find(o=>o.id===x.obraId)?.margemPct,
          })) : diagnosticoGerencial.acoesObra).map(o=><article key={o.id||o.obraId} data-level={o.nivel}>
            <header><div><span>{{critico:"Crítico",atencao:"Atenção",saudavel:"Saudável"}[o.nivel]||o.nivel}</span><h4>{o.name}</h4></div><strong>{fmt(o.resultado)}</strong></header>
            <p>{o.titulo||o.diagnostico}</p>
            <small>{o.acao}</small>
            <footer><span>Margem {dreMargin(o.receita,o.margemPct)}</span><span>Verificar no fechamento</span></footer>
          </article>)}
        </div>
        {analiseIA&&<section className="dre-ai-full-report">
          <header>
            <div><p>Inteligência artificial, sem revisão humana</p><h3>Análise financeira automática</h3></div>
            <button type="button" onClick={imprimirRelatorioIA}><Ic n="file" s={12}/> Imprimir / PDF</button>
          </header>
          <div className="dre-ai-diagnosis-grid">
            {Object.entries(analiseIA.diagnosticoEmpresa||{}).map(([chave,texto])=><article key={chave}>
              <span>{ROTULOS_DIAGNOSTICO[chave]||chave}</span><p>{texto}</p>
            </article>)}
          </div>
          {(analiseIA.indicadores||[]).length>0&&<div className="dre-ai-indicators">
            {analiseIA.indicadores.map((x,i)=><div key={`${x.nome}-${i}`}><span>{x.nome}</span><strong>{x.valor}</strong><small>{x.leitura}</small></div>)}
          </div>}
          <div className="dre-ai-report-columns">
            <div>
              <p className="dre-ai-report-label">Plano de 30 dias</p>
              <div className="dre-ai-action-plan">
                {(analiseIA.plano30Dias||[]).map((x,i)=><article key={`${x.ordem}-${i}`}>
                  <span>{x.prazo}</span><div><strong>{x.acao}</strong><small>{x.responsavelSugerido} · Indicador: {x.indicador}</small></div>
                </article>)}
              </div>
            </div>
            <div>
              <p className="dre-ai-report-label">Oportunidades</p>
              <ul>{(analiseIA.oportunidades||[]).map((x,i)=><li key={i}>{x}</li>)}</ul>
              <p className="dre-ai-report-label">Dados a conferir</p>
              <ul>{(analiseIA.inconsistenciasDados||analiseIA.perguntas||[]).map((x,i)=><li key={i}>{x}</li>)}</ul>
            </div>
          </div>
          {analiseIA.conclusao&&<div className="dre-ai-conclusion"><span>Veredicto · {analiseIA.veredicto||"inconclusivo"}</span><p>{analiseIA.conclusao}</p></div>}
        </section>}
        {analiseIA?.geradoEm&&<p className="dre-ai-disclaimer">Relatório gerado por IA em {new Date(analiseIA.geradoEm).toLocaleString("pt-BR")}. Confirme competência, contrato e documentos antes de decidir.</p>}
      </section>

      {/* DRE estruturado */}
      <div className="dre-company-panel dre-company-statement" style={{background:"var(--arcd-surface-page)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:`0 1px 4px ${C.shadow}`}}>
        <div style={{background:"var(--arcd-surface-card)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`}}>
          <p style={{fontWeight:600,fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",}}>DRE · {period}</p>
        </div>
        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p className="annual-dre__note">Clique nos valores dos lançamentos para consultar obras, datas e notas fiscais. O sinal (-) marca o que é subtraído; VT/VR são vale-transporte e vale-refeição.</p>

          <DSec title="Receita bruta da empresa" color={C.text} value={dre.faturamentoTotal}/>
          <DRow label="Faturamento de obras (medições emitidas)" sources={["faturamentoObras"]} value={dre.faturamentoObras} indent={1}/>
          <DRow label={dre.rentalRevenueBasis?"Receitas de locação após recebimento":"Locação de equipamentos da empresa"} sources={["receitaLocacoes"]} value={dre.receitaLocacoes} indent={1}/>
          {dre.receitaCorporativa>0&&<DRow label="Outras receitas reconhecidas" sources={["receitaCorporativa"]} value={dre.receitaCorporativa} indent={1}/>}
          <DRow label="Recebido em caixa (referência)" value={dre.recebidoObras} color={C.muted} indent={1}/>

          <DSec title="(-) Deduções da receita" color={C.red} value={-dre.totalDeducoes}/>
          {dre.descontoLocacoes>0&&<DRow label="(-) Descontos comerciais das locações" sources={["descontoLocacoes"]} value={-dre.descontoLocacoes} indent={1}/>}
          {dre.deducaoISS>0    && <DRow label={`(-) ISS ${data.config.aliquotaISS}%`}     sources={["deducaoISS"]} value={-dre.deducaoISS}    indent={1}/>}
          {dre.deducaoPIS>0    && <DRow label={`(-) PIS ${data.config.aliquotaPIS}%`}     sources={["deducaoPIS"]} value={-dre.deducaoPIS}    indent={1}/>}
          {dre.deducaoCOFINS>0 && <DRow label={`(-) COFINS ${data.config.aliquotaCOFINS}%`} sources={["deducaoCOFINS"]} value={-dre.deducaoCOFINS} indent={1}/>}
          {dre.totalDeducoes===0&&<DRow label="Configure as alíquotas em Ajustes → DRE" value={0} color={C.muted} indent={1}/>}
          <DResult label="= Receita líquida de serviços" value={dre.receitaLiquida}/>

          <DSec title="(-) Custo dos serviços prestados (CSP)" color={C.red} value={-dre.totalCSP}/>
          <DRow label="(-) Mão de obra direta (folha)" sources={["laborTotal"]} value={-dre.laborTotal} indent={1}/>
          {dre.benefTotal>0     && <DRow label="(-) Encargos e benefícios (VT/VR)" sources={["benefTotal"]} value={-dre.benefTotal} indent={1}/>}
          {dre.tercTotal>0      && <DRow label="(-) Terceirizados pagos" sources={["tercTotal"]} value={-dre.tercTotal} indent={1}/>}
          {dre.rescTotal>0      && <DRow label="(-) Rescisões" sources={["rescTotal"]} value={-dre.rescTotal} indent={1}/>}
          {dre.outrasDiretas>0  && <DRow label="(-) Outras despesas diretas de obra" sources={["outrasDiretas"]} value={-dre.outrasDiretas} indent={1}/>}
          {dre.repasseEquipamentosTerceiros>0&&<DRow label="(-) Repasse dos equipamentos de terceiros" sources={["repasseEquipamentosTerceiros"]} value={-dre.repasseEquipamentosTerceiros} indent={1}/>}
          {dre.manutencaoLocacoes>0&&<DRow label="(-) Manutenção das locações paga pela empresa" sources={["manutencaoLocacoes"]} value={-dre.manutencaoLocacoes} indent={1}/>}
          <DResult label="= Lucro bruto" value={dre.lucroBruto} pct={dre.margemBruta} size={1}/>

          <DSec title="(-) Despesas operacionais" color={C.orange} value={-dre.totalDespOp}/>
          {GRUPOS_DESP.filter(group=>expenseGroupTotals[group.v]>0).map(group=><div key={group.v}>
            <DRow sources={CATS_DESP.filter(category=>category.grupo===group.v).map(category=>`category:${category.v}`)} label={`(-) ${group.l}`} value={-expenseGroupTotals[group.v]} color={C.text} indent={1}/>
            {CATS_DESP.filter(category=>category.grupo===group.v&&Number(dre.despPorCat?.[category.v]||0)>0).map(category=>(
              <DRow sources={[`category:${category.v}`]} key={category.v} label={category.l} value={-dre.despPorCat[category.v]} color={C.muted} indent={2}/>
            ))}
          </div>)}
          {dre.totalDespOp===0&&<DRow label="Nenhuma despesa lançada neste mês" value={0} color={C.muted} indent={1}/>}
          <DResult label="= EBITDA (resultado operacional)" value={dre.ebitda} pct={dre.margemEbitda} size={1}/>

          <DSec title="(+/-) Resultado financeiro" color={C.blue}/>
          <p className="annual-dre__note">Tarifas, juros e taxas já estão nas despesas operacionais. Receitas financeiras não são apuradas aqui.</p>
          <DResult label="= Lucro antes do imposto de renda (LAIR)" value={dre.lair}/>

          {dre.totalImpostoLucro>0&&(<>
            <DSec title="(-) Provisão IR + CSLL" color={C.red} value={-dre.totalImpostoLucro}/>
            {dre.provisaoIR>0   && <DRow label={`(-) IR ${data.config.aliquotaIR}%`}   sources={["provisaoIR"]} value={-dre.provisaoIR}   indent={1}/>}
            {dre.provisaoCSLL>0 && <DRow label={`(-) CSLL ${data.config.aliquotaCSLL}%`} sources={["provisaoCSLL"]} value={-dre.provisaoCSLL} indent={1}/>}
          </>)}

          <DResult label="= Lucro ou prejuízo líquido" value={dre.lucroLiquido} pct={dre.margemLiquida} size={2}/>
        </div>
      </div>

      {/* Gráfico histórico */}
      <div className="dre-company-panel dre-company-trend">
        <Suspense fallback={<LoadingState label="gráfico"/>}>
          <LazyDreEmpresaHistoricoChart historico={historico}/>
        </Suspense>
      </div>

      {/* Receitas e despesas POR OBRA - analise gerencial */}
      {dre.porObra.length > 0 && (
        <div className="dre-company-panel dre-company-works" style={{background:"var(--arcd-surface-page)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:`0 1px 4px ${C.shadow}`}}>
          <div style={{background:"var(--arcd-surface-card)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`}}>
            <p style={{fontWeight:600,fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",}}>Receitas e despesas por obra · {period}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Quem contribui e quem reduz o resultado no mês. Ordenado pelo resultado.</p>
          </div>
          <div style={{overflowX:"auto"}}>
            <table className="arcd-data-table__table" style={{width:"100%",borderCollapse:"collapse",minWidth:520}}>
              <thead>
                <tr style={{background:"var(--arcd-surface-card)",color:"var(--arcd-text-secondary)",textAlign:"right"}}>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"left",fontWeight:600}}>Obra</th>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontWeight:600}}>Receita</th>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontWeight:600}}>Despesa</th>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontWeight:600}}>Resultado</th>
                  <th style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",fontWeight:600}}>Margem</th>
                </tr>
              </thead>
              <tbody>
                {dre.porObra.map(o => (
                  <tr key={o.id} style={{borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",color:"var(--arcd-text-primary)",fontWeight:600}}>{o.name}</td>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:"var(--arcd-text-primary)"}}>{fmt(o.receita)}</td>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:"var(--arcd-text-primary)"}}>
                      <details><summary aria-label={`Composição da despesa de ${o.name}: ${fmt(o.despesa)}`} style={{cursor:"pointer"}}>{fmt(o.despesa)}</summary>
                        <small>Mão de obra {fmt(o.laborCost)}<br/>Benefícios {fmt(o.benefitCost)}<br/>Terceirizados {fmt(o.terc)}<br/>Outras {fmt(o.outras)}</small></details>
                    </td>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",fontWeight:600,color:o.resultado<0?C.red:C.text}}>{fmt(o.resultado)}</td>
                    <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:o.margemPct==null?"var(--arcd-text-secondary)":o.margemPct<0?C.red:C.text}}>
                      {o.margemPct==null?"—":pct1(o.margemPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{borderTop:`2px solid var(--arcd-border-default)`,background:"var(--arcd-surface-card)",fontWeight:600}}>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",color:"var(--arcd-text-primary)"}}>Total</td>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right"}}>{fmt(dre.porObra.reduce((s,o)=>s+o.receita,0))}</td>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right"}}>{fmt(dre.porObra.reduce((s,o)=>s+o.despesa,0))}</td>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"right",color:dre.porObra.reduce((s,o)=>s+o.resultado,0)<0?C.red:C.text}}>{fmt(dre.porObra.reduce((s,o)=>s+o.resultado,0))}</td>
                  <td style={{padding:"var(--arcd-space-2) var(--arcd-space-3)"}}></td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",padding:"var(--arcd-space-2) var(--arcd-space-3)",lineHeight:1.5}}>
            Despesa por obra é a soma de mão de obra, benefícios, terceiros e outras despesas diretas do mês.
            Abra o valor da despesa para ver a composição.
          </p>
        </div>
      )}

      {/* Gestão de despesas operacionais */}
      <div className="dre-company-panel dre-company-expenses" style={{background:"var(--arcd-surface-page)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",boxShadow:C.shHair}}>
        <div style={{background:"var(--arcd-surface-card)",borderStartStartRadius:"var(--arcd-box-radius)",borderStartEndRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`,display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-3)",flexWrap:"wrap"}}>
          <div>
            <p style={{fontWeight:600,fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)"}}>Central de despesas operacionais</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Competência, pagamento e classificação do DRE em uma única página · {period}</p>
          </div>
          <div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1)"}}>
            <Btn size="sm" v="ghost" disabled={expenseCommandPending} onClick={replicarRecorrentes}><Ic n="copy"/> Replicar do mês anterior</Btn>
            <Btn size="sm" onClick={openNewCompanyExpense}>
              <Ic n="plus"/> Nova despesa
            </Btn>
          </div>
        </div>

        <div className="mrc-kpi-strip mrc-kpi-strip--summary" style={{margin:"var(--arcd-space-3)"}}>
          {[["Despesas do mês",dre.totalDespOp],["Pagas",expenseControl.paid],["Em aberto",expenseControl.open],["Vencidas",expenseControl.overdue]].map(([label,value])=>
            <div key={label} className="mrc-kpi-strip__item" data-tone={label==="Vencidas"&&value?"danger":undefined}><span className="mrc-kpi__label">{label}</span><strong className="mrc-kpi__value">{fmt(value)}</strong></div>)}
        </div>

        <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`,background:"var(--arcd-surface-card)"}}>
          {GRUPOS_DESP.map(group=><button key={group.v} type="button" aria-pressed={expenseGroupFilter===group.v} onClick={()=>setExpenseGroupFilter(current=>current===group.v?"all":group.v)}
            style={{textAlign:"left",padding:"var(--arcd-space-2) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",cursor:"pointer",border:`var(--arcd-border-width) solid var(--arcd-${expenseGroupFilter===group.v?"text-primary":"border-default"})`,background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)"}}>
            <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>{group.shortLabel}</span>
            <strong style={{display:"block",fontSize:"var(--arcd-type-body)",marginTop:"var(--arcd-space-half)"}}>{fmt(expenseGroupTotals[group.v])}</strong>
          </button>)}
        </div>

        <FilterBar layout="grid" label="Filtros de despesas operacionais">
          <DesignSystemInput type="search" label="Buscar despesa" value={expenseSearch} onChange={event=>setExpenseSearch(event.target.value)} placeholder="Descrição, fornecedor, documento ou cartão"/>
          <DesignSystemSelect label="Grupo da despesa" value={expenseGroupFilter} onChange={event=>setExpenseGroupFilter(event.target.value)} options={[
            {value:"all",label:"Todas as divisões do DRE"},
            ...GRUPOS_DESP.map(group=>({value:group.v,label:group.l})),
          ]}/>
          <DesignSystemSelect label="Centro de custo da consulta" value={expenseCenterFilter} onChange={event=>setExpenseCenterFilter(event.target.value)}
            options={[{value:"all",label:"Todos os centros"},...COMPANY_COST_CENTERS.map(center=>({value:center.id,label:center.label}))]}/>
        </FilterBar>

        {dre.despEmp.length===0 && (
          <div style={{padding:"var(--arcd-space-5) var(--arcd-space-3)",textAlign:"center"}}>
            <p style={{color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-body)",marginBottom:"var(--arcd-space-2)"}}>Nenhuma despesa operacional lançada em {period}.</p>
            <Btn size="sm" v="ghost" disabled={expenseCommandPending} onClick={replicarRecorrentes}> Replicar despesas do mês anterior</Btn>
          </div>
        )}

        {dre.despEmp.length>0&&visibleCompanyExpenses.length===0&&<div style={{padding:"var(--arcd-space-4)",textAlign:"center",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>Nenhuma despesa corresponde aos filtros. <Button variant="link" size="sm" onClick={()=>{setExpenseGroupFilter("all");setExpenseCenterFilter("all");setExpenseSearch("");}}>Limpar filtros</Button></div>}

        {visibleCompanyExpenses.map(d=>{
          const category=companyExpenseCategory(d.categoria);
          const group=companyExpenseGroup(d.categoria);
          const payment=COMPANY_PAYMENT_METHODS.find(item=>item.id===d.formaPagamento)?.label||"Forma não informada";
          const overdue=d.pago!==true&&d.vencimento&&d.vencimento<today();
          return <div key={d.id} style={{display:"grid",gridTemplateColumns:isMobile?"minmax(0,1fr) minmax(0,1fr)":"minmax(0,1.6fr) minmax(0,.8fr) minmax(0,.65fr) auto",alignItems:"center",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,gap:"var(--arcd-space-2)"}}>
            <div style={{minWidth:0,gridColumn:isMobile?"1/-1":undefined}}>
              <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{d.descricao||category.label}</p>
                {d.recorrente&&<span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,background:`${C.blue}12`,color:C.blue,padding:"var(--arcd-space-half) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)"}}>Recorrente</span>}
                <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,background:d.pago?"var(--arcd-surface-muted)":`${overdue?C.red:C.orange}12`,color:d.pago?C.muted:overdue?C.red:C.orange,padding:"var(--arcd-space-half) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)"}}>{d.pago?"Paga":overdue?"Vencida":"Em aberto"}</span>
              </div>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{group.shortLabel} · {category.label}{d.fornecedor?` · ${d.fornecedor}`:""}</p>
              <p>{companyCostCenterLabel(d.centroCusto)}</p>
            </div>
            <div style={{minWidth:0}}>
              <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>Pagamento</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{payment}{d.cartao?` · ${d.cartao}`:""}</p>
              <p style={{fontSize:"var(--arcd-type-caption)",color:overdue?C.red:"var(--arcd-text-secondary)",marginTop:1}}>{d.pago&&d.dataPagamento?`Pago em ${fmtDate(d.dataPagamento)}`:d.vencimento?`Vence em ${fmtDate(d.vencimento)}`:"Sem vencimento"}</p>
            </div>
            <div>
              <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>Valor</p>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,marginTop:"var(--arcd-space-half)"}}>{fmt(d.valor)}</p>
              {Number(d.parcelas||1)>1&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{d.parcelas} parcelas</p>}
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"center",justifyContent:"flex-end",gridColumn:isMobile?"1/-1":undefined}}>
              {d.native?<span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Gerido pelo título de origem</span>:<><Btn size="sm" v="ghost" title="Editar" ariaLabel={`Editar ${d.descricao||category.label}`} onClick={()=>openEditCompanyExpense(d)}><Ic n="edit"/></Btn>
              <RecordMore label={`Mais ações da despesa ${d.descricao||category.label}`}><Btn size="sm" v="danger" disabled={expenseCommandPending} onClick={()=>delDesp(d)}>Cancelar despesa</Btn></RecordMore></>}
            </div>
          </div>;
        })}

        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-card)",borderEndStartRadius:"var(--arcd-box-radius)",borderEndEndRadius:"var(--arcd-box-radius)",display:"flex",justifyContent:"space-between"}}>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Total despesas operacionais</p>
          <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600}}>{fmt(dre.totalDespOp)}</p>
        </div>
      </div>

      {/* Modal despesa */}
      {recurrencePreview&&<Modal title="Prévia de despesas recorrentes" wide onClose={()=>!expenseCommandPending&&setRecurrencePreview(null)}>
        <FinancialPreview description={`Origem: ${recurrencePreview.fromCompetence} · Destino: ${recurrencePreview.toCompetence}. Novas obrigações em aberto, sem copiar pagamentos ou documentos do mês anterior.`}
          columns={["Copiar","Despesa / fornecedor","Vencimento previsto","Valor","Conferência"]}
          rows={recurrencePreview.rows.map(row=>({id:row.source.id,cells:[<input type="checkbox" aria-label={`Copiar ${row.source.descricao}`} disabled={!row.eligible||expenseCommandPending} checked={recurrencePreview.selected.includes(row.source.id)} onChange={event=>setRecurrencePreview(current=>({...current,selected:event.target.checked?[...current.selected,row.source.id]:current.selected.filter(id=>id!==row.source.id)}))}/>,`${row.source.descricao} · ${row.source.fornecedor||"Sem fornecedor"}`,row.dueDate?row.dueDate.split("-").reverse().join("/"):"Sem vencimento",fmt(row.source.valor),row.issue||(row.duplicate?(row.existingId?"Já existe no destino — ignorada":"Repetida nesta prévia — ignorada"):"Nova obrigação")] }))}
          error={recurrencePreview.error} pending={expenseCommandPending} disabled={!recurrencePreview.selected.length}
          onCancel={()=>setRecurrencePreview(null)} onConfirm={confirmarRecorrentes} confirmLabel={`Confirmar ${contar(recurrencePreview.selected.length,"recorrência","recorrências")}`}>
          <p>{contar(recurrencePreview.selected.length,"selecionada","selecionadas")} · Total: {fmt(recurrencePreview.rows.filter(row=>recurrencePreview.selected.includes(row.source.id)).reduce((total,row)=>total+Number(row.source.valor),0))}</p>
          <Btn v="ghost" disabled={expenseCommandPending} onClick={replicarRecorrentes}>Atualizar prévia</Btn>
        </FinancialPreview>
      </Modal>}
      {despModal&&(
        <Modal title={editDesp?"Editar despesa":"Nova despesa operacional"} onClose={()=>{setDespModal(false);setEditDesp(null);}} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(),gap:"var(--arcd-space-3)"}}>
            <DesignSystemInput label="Competência (mês/ano) *" error={erros.competencia} type="month" value={despForm.competencia} onChange={e=>DF("competencia")(e.target.value)}/>
            <Sel label="Categoria *" value={despForm.categoria} onChange={DF("categoria")}
              options={companyExpenseCategoryOptions()}/>
            <div style={{gridColumn:"1/-1"}}><Inp label="Descrição *" error={erros.descricao} value={despForm.descricao} onChange={DF("descricao")} placeholder="Ex.: Internet do escritório, passagem Recife–São Paulo..."/></div>
            <Inp label="Valor (R$) *" error={erros.valor} inputMode="decimal" value={despForm.valor} onChange={DF("valor")} placeholder="0,00"/>
            <Inp label="Fornecedor / favorecido" value={despForm.fornecedor} onChange={DF("fornecedor")} placeholder="Nome ou razão social"/>
            <Sel label="Centro de custo" value={despForm.centroCusto} onChange={DF("centroCusto")} options={COMPANY_COST_CENTERS.map(center=>({v:center.id,l:center.label}))}/>
            <Inp label="Documento / NF / fatura" value={despForm.documento} onChange={DF("documento")} placeholder="Número ou referência"/>
            <Inp label="Vencimento" type="date" value={despForm.vencimento} onChange={DF("vencimento")}/>
            <Sel label="Forma de pagamento" value={despForm.formaPagamento} onChange={DF("formaPagamento")}
              options={COMPANY_PAYMENT_METHODS.map(method=>({v:method.id,l:method.label}))}/>
            {["cartao_credito","cartao_debito"].includes(despForm.formaPagamento)&&
              <Inp label="Cartão utilizado" value={despForm.cartao} onChange={DF("cartao")} placeholder="Ex.: Visa final 1234"/>}
            <Inp label="Quantidade de parcelas" type="number" min="1" max="120" value={despForm.parcelas} onChange={DF("parcelas")}/>
            <div style={{gridColumn:"1/-1"}}><Inp label="Observações" value={despForm.observacao} onChange={DF("observacao")} placeholder="Informações complementares para conferência"/></div>

            <Checkbox label={<span>Despesa recorrente<br/><small>No mês que vem, entra em Replicar do mês anterior.</small></span>} checked={despForm.recorrente===true} onChange={event=>DF("recorrente")(event.target.checked)}/>
            <Checkbox label={<span>Despesa já paga<br/><small>Se não estiver paga, permanece como conta a pagar.</small></span>} checked={despForm.pago===true} onChange={event=>DF("pago")(event.target.checked)}/>
            {despForm.pago&&<Inp label="Data do pagamento *" error={erros.dataPagamento} type="date" value={despForm.dataPagamento} onChange={DF("dataPagamento")}/>}

            <div style={{display:"flex",gap:"var(--arcd-space-2)",gridColumn:"1/-1"}}>
              <Btn v="ghost" disabled={expenseCommandPending} onClick={()=>{setDespModal(false);setEditDesp(null);}} full>Cancelar</Btn>
              <Btn loading={expenseCommandPending&&"Salvando…"} onClick={saveDesp} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}
      </>}
      {seeBankPosition&&<DreBankPosition data={data} year={year} month={month} today={today()} selectedAccount={bankAccount} onAccountChange={setBankAccount}
        onReconcile={record=>navigate?.('conc',{year,month},{action:'review-financial-origin',record:record||{label:'Saldo em conta'}})}/>}
    </div>
  );
}
