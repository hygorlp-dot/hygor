import { ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { buscarResumoDiario, consultarCustoAcumuladoObras } from "../../api";
import { Button } from "../../components/ui/button";
import { contar } from "../../design-system/copy.js";
import { FilterBar } from "../../design-system/patterns/FilterBar.jsx";
import { PageHeader } from "../../design-system/patterns/PageHeader.jsx";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { Button as DesignSystemButton } from "../../design-system/primitives/Button.jsx";
import { allowedTabsForUser } from "../../domains/administracao/abas-acesso.js";
import { statusRecebimentoMedicao } from "../../domains/conciliacao/index.js";
import { DashboardDailyOperation } from "../../domains/dashboard/components/DashboardDailyOperation.jsx";
import { DashboardFinancialReading } from "../../domains/dashboard/components/DashboardFinancialReading.jsx";
import { DashboardPriorities } from "../../domains/dashboard/components/DashboardPriorities.jsx";
import { DashboardTasks } from "../../domains/dashboard/components/DashboardTasks.jsx";
import GestaoAVistaObras from "../../domains/dashboard/components/GestaoAVistaObras.jsx";
import { WORK_SCORE_SEARCH_ID } from "../../domains/dashboard/components/GestaoAVistaObras.jsx";
import { dashboardActiveWorks, resumoGestaoAVista, ultimoMesFechado } from "../../domains/dashboard/gestao-a-vista.js";
import { construirFilaOperador, obrasDoDiarioNoDashboard } from "../../domains/dashboard/operator-priorities.js";
import { OPEN_FIELD_REPORT_DAY } from "../../domains/obras/field-report-workflow.js";
import { resolveEmployeeAttendanceObraId } from "../../domains/ponto/permissions";
import { SAVE_QUEUE_STATE } from "../../domains/sync/save-queue";
import { CalendarioEmpresa } from "../painel/CalendarioEmpresa.jsx";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { setWorkContextObra } from "../workflow/work-context.js";
import { useWorkspaceState } from "../workflow/workspace-session.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { fmt, fullMonth, pct1, today } from "../../legacy/format.js";
import { C, TYPO, semanticToneFromLegacyColor } from "../../legacy/palette.js";
import { Badge, Btn, Ic, LoadingState, Sel } from "../../legacy/ui.jsx";
import { sessionContext } from "../../lib/session-context.js";
import { useCountUp } from "../../lib/useCountUp";
import { createExecutiveSummaryEngine } from "../../domains/controladoria/executive-summary.js";
import { calcDREConsolidado, calcDREObra } from "../../domains/financeiro/legacy-calculations.js";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";

// Onda 4 do raio-X: o gráfico do CUB é um chunk lazy próprio.
const LazyCubChart = lazy(() => import("../../components/charts/CubChart.jsx"));

const {
  calcAlertas,
  calcResumoExecutivo,
} = createExecutiveSummaryEngine({
  calcDREObra,
  calcDREConsolidado,
  today,
  colors:C,
});
//
// DASHBOARD - redesenhado
//

const pct0=v=>`${new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0}).format(Number(v)||0)}%`;
function KpiCard({label,value,detail,icon,color=C.blue,onClick,animate=true}){
  const displayValue=useCountUp(animate?value:null);
  const Comp=onClick?"button":"div";
  return <Comp type={onClick?"button":undefined} onClick={onClick} className="dashboard-kpi" data-tone={semanticToneFromLegacyColor(color)} data-interactive={Boolean(onClick)}>
    <div className="dashboard-kpi__head">
      <span className="dashboard-kpi__label">{label}</span>
      <span className="dashboard-kpi__icon"><Ic n={icon} s={13}/></span>
    </div>
    <p className="dashboard-kpi__value">{animate?displayValue:value}</p>
    {detail&&<p className="dashboard-kpi__detail">{detail}</p>}
  </Comp>;
}


function DashboardTechHero({currentUser,ultimaSync,onBuscar,onAtualizar,buscaObras,clima,saveState=SAVE_QUEUE_STATE.IDLE}){
  const agora=new Date(),nome=(currentUser?.nome||"operador").trim().split(/\s+/)[0];
  const saudacao=agora.getHours()<12?"Bom dia":agora.getHours()<18?"Boa tarde":"Boa noite";
  const syncLabel={
    [SAVE_QUEUE_STATE.IDLE]:ultimaSync?`Atualizado às ${ultimaSync.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`:"Atualizado agora",
    [SAVE_QUEUE_STATE.SAVING]:"Salvando alterações",
    [SAVE_QUEUE_STATE.RETRY_SCHEDULED]:"Nova tentativa agendada",
    [SAVE_QUEUE_STATE.OFFLINE]:"Alterações aguardando conexão",
    [SAVE_QUEUE_STATE.CONFLICT]:"Conflito aguardando resolução",
    [SAVE_QUEUE_STATE.FAILED]:"Alterações não sincronizadas",
  }[saveState];
  return <PageHeader className="workspace-header dashboard-tech-hero" title="Visão gerencial"
    description={<>{saudacao}, {nome}. <time dateTime={today()}>{agora.toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long"})}</time></>}
    secondaryActions={<>{buscaObras&&<Button type="button" variant="secondary" onClick={()=>document.getElementById(WORK_SCORE_SEARCH_ID)?.focus()}>Buscar obra no placar</Button>}
    {onBuscar&&<Button variant="outline" size="icon" aria-label="Buscar no sistema" onClick={onBuscar}><Search/></Button>}
    {onAtualizar&&<Button variant="outline" size="icon" aria-label="Atualizar" onClick={onAtualizar}><RefreshCw/></Button>}</>}>
    <div className="dashboard-context"><span role="status">{syncLabel}</span>
      {clima&&<span>Caruaru: {clima.temperatura} °C · vento {clima.vento} km/h</span>}
    </div>
  </PageHeader>;
}

function dashboardHasWorkSearch(data,currentUser,tabs){
  return tabs.some(tab=>["obras","ponto","ponto_geral","rdo"].includes(tab))&&dashboardActiveWorks(data,currentUser?.obraId).length>0;
}

// `registro` (opcional) é uma linha de "Minhas tarefas": usa a obra dele e, quando a tela
// sabe abrir o registro, leva a ação junto.
function abrirPendenciaDashboard(onTab,item,registro=null){
  const obraId=registro?.obraId||item.obraId;
  if(!obraId)return onTab(item.tab,"",registro?.abrir||{});
  setWorkContextObra(obraId);
  return onTab(item.tab,item.tab==="obras"?obraId:"",{scope:{obraId},...(registro?.abrir||{})});
}

function FilaOperador({fila,onTab}){
  const [filtro,setFiltro]=useState("todas");
  const setores=[...new Set(fila.map(x=>x.setor))];
  const setorAtivo=setores.includes(filtro)?filtro:"todas";
  const lista=setorAtivo==="todas"?fila:fila.filter(x=>x.setor===setorAtivo);
  return <section id="dashboard-missoes" tabIndex={-1} className="dashboard-mission-queue" style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:"none"}}>
    <div className="dashboard-actions-header" style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
      <div><h3 style={{...TYPO.h3,marginTop:"var(--arcd-space-half)"}}>Principais pendências</h3></div>
      {setores.length>1&&<div className="dashboard-queue-filters" role="group" aria-label="Filtrar pendências por área">{["todas",...setores].map(setor=><Button key={setor} type="button" variant={setorAtivo===setor?"secondary":"ghost"} size="sm" onClick={()=>setFiltro(setor)} aria-pressed={setorAtivo===setor}>{setor==="todas"?"Todas":setor}</Button>)}</div>}
    </div>
    {!lista.length
      ? <div style={{padding:"var(--arcd-space-6)",textAlign:"center",color:C.green,fontSize:"var(--arcd-type-label)"}}><Ic n="check" color={C.green}/> Nenhuma pendência no seu escopo.</div>
      : <div className="dashboard-mission-rows" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))"}}>{lista.map((m,i)=>{const cor=m.severidade===3?C.red:C.muted;return <button key={m.id} onClick={()=>onTab(m.tab)} style={{"--row-i":i,display:"grid",gridTemplateColumns:"38px minmax(0,1fr) auto",alignItems:"center",gap:"var(--arcd-space-2)",textAlign:"left",border:0,borderRight:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,background:"transparent",padding:"var(--arcd-space-3) var(--arcd-space-4)",cursor:"pointer",color:"var(--arcd-text-primary)"}}><span className="dashboard-mission-icon" style={{width:36,height:36,borderRadius:"var(--arcd-box-radius)",display:"grid",placeItems:"center",background:`${cor}12`,border:`var(--arcd-border-width) solid ${cor}35`,color:cor}}><Ic n={m.icon} s={15} color={C.muted}/></span><span style={{minWidth:0}}><b style={{display:"block",fontSize:"var(--arcd-type-label)",fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{m.titulo}</b><small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{m.detalhe}</small></span><span className="dashboard-mission-count" style={{minWidth:27,height:27,borderRadius:"var(--arcd-box-radius)",display:"grid",placeItems:"center",fontSize:"var(--arcd-type-label)",fontWeight:600,color:cor,background:`${cor}12`}}>{m.quantidade}</span></button>;})}</div>}
    <DashboardTasks queue={lista} onOpen={(item,registro)=>abrirPendenciaDashboard(onTab,item,registro)}/>
  </section>;
}

// Lista de notícias genérica (setor nacional ou regional CBIC/Sinduscon-PE):
// contexto de mercado direto na primeira tela, sem exigir que o operador vá
// buscar em outro lugar.
function NoticiasSetor({carregando,noticias,titulo="Notícias do setor",subtitulo="Construção civil e engenharia"}){
  if(!carregando&&!noticias.length)return null;
  return <section className="dashboard-news" style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:"none"}}>
    <div className="dashboard-news-header" style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
      <Ic n="fileText" s={14} color={C.yellowD}/>
      <h3 style={TYPO.h4}>{titulo}</h3>
      <span style={TYPO.small}>{subtitulo}</span>
    </div>
    {carregando
      ? <div style={{padding:"var(--arcd-space-1) 0"}}>{[0,1,2].map(i=>(
          <div key={i} className="dashboard-news-skeleton" style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",borderTop:i?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none"}}>
            <div style={{height:11,width:`${70-i*12}%`,borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-muted)"}}/>
          </div>
        ))}</div>
      : <div>{noticias.map((n,i)=>(
          <a key={n.link||i} href={n.link} target="_blank" rel="noopener noreferrer"
             className="dashboard-news-row" style={{"--row-i":i,display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-3) var(--arcd-space-4)",borderTop:i?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none",textDecoration:"none",color:"var(--arcd-text-primary)"}}>
            <span style={{minWidth:0,flex:1}}>
              <span style={{display:"block",fontSize:"var(--arcd-type-body)",fontWeight:600,lineHeight:1.4}}>{n.titulo}</span>
              {n.fonte&&<small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{n.fonte}</small>}
            </span>
            <span style={{fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-secondary)",flexShrink:0}}>›</span>
          </a>
        ))}</div>}
  </section>;
}


// O placar só agrega registros autorizados. O custo oficial continua vindo do DRE fechado.
function DashboardWorkOverview({data,currentUser,ultimaSync,hoje,onAbrirObra,tabs}){
  const {navigate}=useWorkflow();
  const veObras=tabs.includes("obras");
  const veCusto=tabs.includes("dre")||tabs.includes("dre_emp");
  const showAttendance=tabs.includes("ponto")||tabs.includes("ponto_geral");
  const showDiaries=tabs.includes("rdo");
  const canPrepare=showDiaries&&["admin","engenheiro","engenheiro_auditor"].includes(currentUser?.role);
  const workId=currentUser?.obraId;
  const works=useMemo(()=>dashboardActiveWorks(data,workId),[data,workId]);
  const diaryWorks=useMemo(()=>obrasDoDiarioNoDashboard(data,currentUser),[data,currentUser]);
  const [custosObras,setCustosObras]=useState({status:"carregando",obras:{},custoAte:""});
  const custoBuscadoEm=useRef({chave:"",em:0});
  useEffect(()=>{
    if(!veObras)return;
    if(!veCusto){setCustosObras({status:"sem-acesso",obras:{},custoAte:""});return;}
    const {ano,mes}=ultimoMesFechado(hoje);
    const chave=`${ano}-${mes}`,agoraMs=Date.now();
    if(custoBuscadoEm.current.chave===chave&&agoraMs-custoBuscadoEm.current.em<5*60*1000)return;
    custoBuscadoEm.current={chave,em:agoraMs};
    let ativo=true,concluida=false;
    consultarCustoAcumuladoObras({year:ano,month:mes}).then(r=>{
      concluida=true;
      if(!ativo)return;
      if(!r?.ok)custoBuscadoEm.current={chave:"",em:0};
      setCustosObras(r?.ok?{status:"ok",obras:r.obras||{},custoAte:r.custoAte||""}:{status:"erro",obras:{},custoAte:""});
    });
    // Resposta descartada no meio do caminho não pode travar a próxima busca.
    return ()=>{ativo=false;if(!concluida)custoBuscadoEm.current={chave:"",em:0};};
  },[veObras,veCusto,hoje,ultimaSync]);
  const gestaoAVista=useMemo(()=>veObras?resumoGestaoAVista(data,{hoje,workId,showAttendance,custoAcumulado:(_,obraId)=>veCusto?custosObras.obras[obraId]??null:null,
    obraDoDia:(employee,date,record)=>resolveEmployeeAttendanceObraId({data,employee,date,record})}):null,[data,hoje,workId,showAttendance,veObras,veCusto,custosObras]);

  if(!veObras&&!showAttendance&&!showDiaries)return null;
  return <GestaoAVistaObras resumo={gestaoAVista} hoje={hoje} onAbrirObra={veObras?onAbrirObra:undefined} custoStatus={veCusto?custosObras.status:"sem-acesso"}
    onAbrirDiario={canPrepare&&navigate?(obraId,date,reportId)=>navigate("rdo",{obraId},{action:OPEN_FIELD_REPORT_DAY,record:{date,reportId}}):undefined}
    data={data} works={works} diaryWorks={diaryWorks} workId={workId} showAttendance={showAttendance} showDiaries={showDiaries}/>;
}

export function DashboardEngenheiro({data,update,showToast,onTab,currentUser,ultimaSync,saveState}){
  const {cols,isDesktop}=useBreakpoint();
  const [obraFiltro,setObraFiltro]=useState("all");
  const ehAuditor=currentUser?.role==="engenheiro_auditor";
  const tabs=allowedTabsForUser(currentUser);
  const conferencias=(data.conferencias||[]).filter(c=>ehAuditor?c.responsavelId===currentUser?.id:(c.pendencias||[]).some(p=>p.responsavelAjusteId===currentUser?.id));
  // A lista de obras não pode nascer das conferências: uma obra nova ou sem
  // vistoria atribuída desaparecia do dashboard do engenheiro. A única trava
  // válida é a restrição explícita definida pelo administrador no usuário.
  const obras=(data.obras||[]).filter(o=>o.status!=="done"&&(!currentUser?.obraId||o.id===currentUser.obraId));
  const abertas=conferencias.flatMap(c=>(c.pendencias||[]).filter(p=>p.status!=="resolvida"&&(ehAuditor?c.responsavelId===currentUser?.id:p.responsavelAjusteId===currentUser?.id)).map(p=>({p,c,obra:(data.obras||[]).find(o=>o.id===c.obraId)}))).filter(x=>obraFiltro==="all"||x.c.obraId===obraFiltro);
  const criticas=abertas.filter(x=>x.p.impacto==="critico").length;
  const aguardandoValidacao=ehAuditor?abertas.filter(x=>x.p.status==="aguardando_validacao").length:0;
  const aguardandoCorrecao=!ehAuditor?abertas.filter(x=>["aberta","em_ajuste"].includes(x.p.status)).length:0;
  const fila=useMemo(()=>construirFilaOperador(data,currentUser,C,today()),[data,currentUser]);
  const abrir=c=>{setWorkContextObra(c.obraId);sessionContext.setItem("arcd_conferencia_obra",c.obraId);onTab("conferencia");};
  // Impacto "alto" usa a cor de erro do tema (decisão do responsável em 23/12/2026, F19).
  const impacto={baixo:{color:C.green},medio:{color:C.orange},alto:{tone:"danger"},critico:{color:C.red}};
  return <div className="anim dashboard-tech-motion" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-4)"}}>
    <DashboardTechHero currentUser={currentUser} ultimaSync={ultimaSync} buscaObras={dashboardHasWorkSearch(data,currentUser,tabs)} saveState={saveState}/>
    <DashboardPriorities queue={fila} onOpen={item=>abrirPendenciaDashboard(onTab,item)}/>
    <DashboardDailyOperation data={data} workId={currentUser?.obraId} diaryWorks={obrasDoDiarioNoDashboard(data,currentUser)} tabs={tabs} onTab={onTab}/>
    <DashboardWorkOverview data={data} currentUser={currentUser} ultimaSync={ultimaSync} hoje={today()} onAbrirObra={obraId=>onTab("obras",obraId)} tabs={tabs}/>
    <FilaOperador fila={fila} onTab={onTab}/>
    <div><p style={{...TYPO.eyebrow,color:C.blue}}>{ehAuditor?"Auditoria de engenharia":"Engenharia de campo"}</p><h2 style={{...TYPO.h2,marginTop:"var(--arcd-space-1)"}}>{ehAuditor?"Vistorias e validações":"Correções e evidências"}</h2><p style={{...TYPO.bodyMuted,marginTop:"var(--arcd-space-1)"}}>{ehAuditor?"Crie vistorias, registre os achados e valide as evidências enviadas pelos engenheiros de campo.":"Acesse apenas as pendências atribuídas a você e envie a foto da correção para validação do auditor."}</p></div>
    <div className="dashboard-kpi-grid" style={{display:"grid",gridTemplateColumns:cols(2,3,4),gap:"var(--arcd-space-2)"}}>{(ehAuditor?[["Pendências auditadas",abertas.length,C.blue,"clipboard"],["Críticas",criticas,C.red,"alert"],["Para sua validação",aguardandoValidacao,C.green,"check"],["Vistorias sob sua responsabilidade",conferencias.length,C.purple,"building"]]:[["Pendências para corrigir",abertas.length,C.blue,"clipboard"],["Críticas",criticas,C.red,"alert"],["Aguardando sua correção",aguardandoCorrecao,C.orange,"camera"]]).map(([l,v,c,i],idx)=><span key={l} style={{"--row-i":idx}}><KpiCard label={l} value={v} icon={i} color={c}/></span>)}</div>
    <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",boxShadow:"none",display:"flex",gap:"var(--arcd-space-2)",alignItems:"end",flexWrap:"wrap",padding:"var(--arcd-space-3)"}}><div style={{minWidth:240,flex:1}}><Sel label="Filtrar conferências por obra" value={obraFiltro} onChange={setObraFiltro} options={[{v:"all",l:"Todas as obras disponíveis"},...obras.map(o=>({v:o.id,l:o.name}))]}/></div><Btn v="ghost" onClick={()=>onTab("obras")}><Ic n="building"/> Abrir todas as obras</Btn>{currentUser?.obraId&&<p style={{width:"100%",fontSize:"var(--arcd-type-caption)",color:C.orange}}>Seu cadastro está restrito a uma obra. O administrador pode liberar “Todas as obras” na Central do Administrador.</p>}</div>
    <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:"none"}}><div style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"flex",justifyContent:"space-between"}}><b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>Pendências sob sua responsabilidade</b><span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{ehAuditor?"Análise e validação técnica":"Somente envio da correção"}</span></div>{!abertas.length?<div style={{padding:"var(--arcd-space-8)",textAlign:"center"}}><Ic n="check" s={24} color={C.green}/><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-2)"}}>Nenhuma pendência aberta neste filtro</p></div>:abertas.map(({p,c,obra},index)=>{const acao=ehAuditor?(p.status==="aguardando_validacao"?"Validar evidência":"Acompanhar vistoria"):(p.status==="aguardando_validacao"?"Aguardando auditor":"Enviar correção");const corAcao=acao==="Validar evidência"?C.green:acao==="Enviar correção"?C.orange:C.blue;return <button key={`${c.id}-${p.id}`} onClick={()=>abrir(c)} style={{width:"100%",border:0,borderTop:index?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none",background:"transparent",padding:"var(--arcd-space-3) var(--arcd-space-4)",display:"grid",gridTemplateColumns:isDesktop?"minmax(170px,.7fr) minmax(260px,1.5fr) 130px 140px 26px":"1fr auto",gap:"var(--arcd-space-3)",alignItems:"center",textAlign:"left",cursor:"pointer"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.blue}}>{obra?.name||"Obra"}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>CONF-{String(c.codigo||0).padStart(3,"0")}</p></div><div style={{minWidth:0}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.descricao}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{p.ajusteNecessario}</p></div><span style={{display:isDesktop?"inline-flex":"none",justifySelf:"start"}}><Badge {...(impacto[p.impacto]||{color:C.orange})}>{p.impacto}</Badge></span><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:corAcao,whiteSpace:"nowrap"}}>{acao}</span><span style={{fontSize:"var(--arcd-type-section-title)",color:"var(--arcd-text-secondary)"}}>›</span></button>;})}</div>
    <CalendarioEmpresa data={data} update={update} showToast={showToast} currentUser={currentUser}/>
  </div>;
}

// Dashboard executivo premium. A tela trabalha por exceção: primeiro mostra
// saúde da empresa, depois o que exige decisão e só então os resumos de apoio.
export function Dashboard({ data, update, showToast, onTab, onAbrirObra, ultimaSync, currentUser, onBuscar, onAtualizar, saveState }) {
  const {navigate:navigateDashboard}=useWorkflow();
  const { cols, isDesktop } = useBreakpoint();
  const [todosIndicadores,setTodosIndicadores]=useWorkspaceState('home','todosIndicadores',false);
  const agora=new Date();
  const [periodo,setPeriodo]=useWorkspaceState('home','periodo',{y:agora.getFullYear(),m:agora.getMonth()});
  const year=periodo.y, month=periodo.m;
  const ym=`${year}-${String(month+1).padStart(2,"0")}`;
  const ehAtual=year===agora.getFullYear()&&month===agora.getMonth();
  const irMes=delta=>setPeriodo(p=>{const d=new Date(p.y,p.m+delta,1);if(d>new Date(agora.getFullYear(),agora.getMonth(),1))return p;return{y:d.getFullYear(),m:d.getMonth()};});
  const exec=useMemo(()=>calcResumoExecutivo(data,year,month),[data,year,month]);
  const alertasBase=useMemo(()=>calcAlertas(data,year,month),[data,year,month]);
  const hoje=today();
  const fimMes=`${ym}-${String(new Date(year,month+1,0).getDate()).padStart(2,"0")}`;
  const abasPermitidas=allowedTabsForUser(currentUser);
  const filaOperador=useMemo(()=>construirFilaOperador(data,currentUser,C,today()),[data,currentUser]);
  // Resumo diário (clima + notícias do setor): carrega uma vez por sessão de
  // dashboard, cacheado 15min no servidor — não precisa refazer a cada render.
  const [resumoDiario,setResumoDiario]=useState({carregando:true,clima:null,noticias:[],noticiasCbicPe:[],cub:null});
  useEffect(()=>{
    let ativo=true;
    buscarResumoDiario().then(r=>{
      if(!ativo)return;
      if(r.ok)setResumoDiario({carregando:false,clima:r.clima||null,noticias:r.noticias||[],noticiasCbicPe:r.noticiasCbicPe||[],cub:r.cub||null});
      else setResumoDiario({carregando:false,clima:null,noticias:[],noticiasCbicPe:[],cub:null});
    });
    return ()=>{ativo=false};
  },[]);

  const comercial=data.comercial||{};
  const leadsAtivos=(comercial.leads||[]).filter(l=>l.status!=="perdido"&&!['perdido','arquivado','transferido'].includes(l.etapa));
  const novosLeads=leadsAtivos.filter(l=>(l.createdAt||"").slice(0,7)===ym).length;
  const propostasAbertas=(comercial.propostas||[]).filter(p=>!["aceita","aceito","rejeitada","rejeitado","cancelada"].includes(p.status)).length;
  const contratosPendentes=(comercial.contratos||[]).filter(k=>["enviado","aguardando","aguardando_assinatura","pendente"].includes(k.status)).length;
  const vendasMes=(comercial.vendas||[]).filter(v=>(v.fechadaEm||"").slice(0,7)===ym).reduce((s,v)=>s+Number(v.valor||0),0);
  const medicoesPendentes=(data.medicoes||[]).filter(m=>statusRecebimentoMedicao(m)!=="recebida"&&m.dataVencimento&&m.dataVencimento<=fimMes).length;
  const pontoPendente=(data.employees||[]).some(e=>e.active!==false)&&data.dailyCheckDate!==hoje;
  const conferenciasCriticas=(data.conferencias||[]).flatMap(c=>(c.pendencias||[]).filter(p=>p.status!=="resolvida"&&p.impacto==="critico").map(p=>({sev:3,texto:`${(data.obras||[]).find(o=>o.id===c.obraId)?.name||"Obra"}: ${p.descricao}`,tab:"conferencia"})));
  const atividadesAtrasadas=(comercial.atividades||[]).filter(a=>a.status!=="concluida"&&a.dataHora&&a.dataHora<new Date().toISOString()).length;
  const prioridades=[
    ...conferenciasCriticas,
    ...(pontoPendente?[{sev:2,texto:"Verificação e distribuição da equipe ainda não concluídas",tab:"ponto"}]:[]),
    ...(medicoesPendentes?[{sev:2,texto:`${medicoesPendentes} medição(ões) aguardando recebimento`,tab:"medicoes"}]:[]),
    ...(atividadesAtrasadas?[{sev:2,texto:`${contar(atividadesAtrasadas,"atividade","atividades")} comercial(is) atrasada(s)`,tab:"com_tarefas"}]:[]),
    ...alertasBase,
  ].filter(a=>abasPermitidas.includes(a.tab)).filter((a,i,arr)=>arr.findIndex(x=>x.texto===a.texto)===i).sort((a,b)=>b.sev-a.sev);

  const Titulo=({children,acao})=><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"var(--arcd-space-2)",marginBottom:"var(--arcd-space-3)"}}><div><h3 style={TYPO.h3}>{children}</h3></div>{acao}</div>;
  const superficie={background:C.card,border:`1px solid ${C.border}`,borderRadius:"var(--arcd-box-radius)",boxShadow:"none"};

  return <div className="anim dashboard-tech-motion dashboard-command-center" style={{position:"relative",display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",paddingBottom:"var(--arcd-space-4)"}}>
    <DashboardTechHero currentUser={currentUser} ultimaSync={ultimaSync} onBuscar={onBuscar} onAtualizar={onAtualizar} buscaObras={dashboardHasWorkSearch(data,currentUser,abasPermitidas)} clima={resumoDiario.clima} saveState={saveState}/>
    <DashboardPriorities queue={filaOperador} onOpen={item=>abrirPendenciaDashboard(onTab,item)}/>
    <DashboardDailyOperation data={data} workId={currentUser?.obraId} diaryWorks={obrasDoDiarioNoDashboard(data,currentUser)} tabs={abasPermitidas} onTab={onTab}/>
    <DashboardWorkOverview data={data} currentUser={currentUser} ultimaSync={ultimaSync} hoje={hoje} onAbrirObra={onAbrirObra} tabs={abasPermitidas}/>
      <div className="dashboard-work-grid__aside"><FilaOperador fila={filaOperador} onTab={onTab}/><details className="workspace-disclosure"><summary>Outras pendências ({prioridades.length})</summary><section id="dashboard-prioridades" style={{position:"relative",zIndex:1,padding:isDesktop?"var(--arcd-space-2)":"var(--arcd-space-1)"}}>
      <Titulo acao={<span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:prioridades.length?C.red:C.green,background:`${prioridades.length?C.red:C.green}0D`,padding:"var(--arcd-space-1) var(--arcd-space-2)",borderRadius:"var(--arcd-radius-pill)"}}>{prioridades.length?`${prioridades.length} para revisar`:"Tudo em ordem"}</span>}>Pendências que exigem atenção</Titulo>
      {!prioridades.length?<div style={{padding:"var(--arcd-space-4) var(--arcd-space-1)",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",color:C.green}}><span style={{width:30,height:30,borderRadius:"var(--arcd-box-radius)",display:"grid",placeItems:"center",background:`${C.green}10`}}><Ic n="check"/></span><div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Nenhuma pendência prioritária</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>A operação está sob controle.</p></div></div>:<div style={{display:"grid",gridTemplateColumns:isDesktop&&prioridades.length>3?"1fr 1fr":"1fr",columnGap:"var(--arcd-space-5)"}}>{prioridades.slice(0,8).map((a,i)=>{const cor=a.sev===3?C.red:a.sev===2?C.orange:C.blue;return <button key={`${a.texto}-${i}`} onClick={()=>onTab(a.tab)} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-3)",width:"100%",textAlign:"left",border:0,borderTop:i>=(isDesktop&&prioridades.length>3?2:1)?"var(--arcd-border-width) solid var(--arcd-border-subtle)":"none",background:"transparent",padding:"var(--arcd-space-3) var(--arcd-space-half)",cursor:"pointer"}}><span style={{width:8,height:8,borderRadius:"var(--arcd-radius-pill)",background:cor,boxShadow:`0 0 0 5px ${cor}0D`,flexShrink:0}}/><span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",lineHeight:1.35,flex:1}}>{a.texto}</span><span style={{fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-secondary)"}}>›</span></button>;})}</div>}
    </section></details>
    </div>

    <FilterBar label="Filtros dos indicadores mensais" align="start">
      <div className="workspace-period" role="group" aria-label="Competência dos indicadores">
        <Button type="button" variant="ghost" size="icon" aria-label="Mês anterior" onClick={()=>irMes(-1)}><ChevronLeft/></Button>
        <span>{fullMonth(month)} {year}</span><Button type="button" variant="ghost" size="icon" aria-label="Próximo mês" onClick={()=>irMes(1)} disabled={ehAtual}><ChevronRight/></Button>
      </div>
      <ScopeNote title="Escopo dos indicadores">Consolidado do seu acesso. A seleção Obra em foco não filtra este painel. No Placar das obras, Hoje e Ontem alteram o ponto e o diário.</ScopeNote>
    </FilterBar>
    <section id="dashboard-indicators" className="dashboard-executive-grid" data-expanded={todosIndicadores}>
      {[
        // Os quatro primeiros são os que pedem decisão; os demais ficam em "Mais indicadores".
        // Cor só quando há desvio (negativo, crítico, pendente); o resto fica neutro.
        {label:"Resultado por competência",value:fmt(exec.dre.lucroBruto),detail:exec.dre.faturamento>0?`Margem sobre o faturamento: ${pct1(exec.dre.margemBruta)}`:"Sem faturamento positivo; margem não se aplica",icon:"chart",color:exec.dre.lucroBruto<0?C.red:exec.dre.lucroBruto>0?C.green:C.muted,tab:"dre_emp"},
        {label:"Movimento líquido de caixa",value:fmt(exec.dre.saldoCaixa),detail:"Entradas menos saídas no mês",icon:"wallet",color:exec.dre.saldoCaixa<0?C.red:C.muted,tab:"dre"},
        // Uma contagem só para "crítico": alertas graves + ações urgentes da Central (a mesma que aparece em vermelho lá).
        {label:"Pendências críticas",value:prioridades.filter(a=>a.sev===3).length+filaOperador.filter(m=>m.severidade===3).length,detail:`${contar(filaOperador.filter(m=>m.severidade===3).length,"urgente","urgentes")} na Central · ${contar(prioridades.length,"alerta","alertas")}`,icon:"alert",color:(prioridades.some(a=>a.sev===3)||filaOperador.some(m=>m.severidade===3))?C.red:prioridades.length?C.orange:C.muted},
        {label:"Compras pendentes",value:exec.comprasPendentes+exec.solicitacoesAbertas,detail:`${exec.solicitacoesAbertas} aguardando análise`,icon:"cart",color:exec.comprasPendentes+exec.solicitacoesAbertas?C.orange:C.muted,tab:"cmp"},
        {label:"Obras ativas",value:exec.obrasAtivas,detail:exec.obrasCriticas?`${contar(exec.obrasCriticas,"crítica","críticas")} no cadastro completo`:"Sem críticas no critério executivo",icon:"building",color:exec.obrasCriticas?C.red:C.muted,tab:"obras"},
        {label:"Entradas de caixa",value:fmt(exec.dre.recebido),detail:`Faturamento por competência: ${fmt(exec.dre.faturamento)}`,icon:"trending",color:C.muted,tab:"dre"},
        {label:"Custos reconhecidos",value:fmt(exec.dre.totalCustos),detail:exec.dre.faturamento>0?`${pct0(exec.dre.totalCustos/exec.dre.faturamento*100)} do faturamento por competência`:"Sem faturamento positivo; percentual não se aplica",icon:"receipt",color:C.muted,tab:"dre_emp"},
        {label:"Leads em andamento",value:exec.leadsAtivos,detail:`${contar(novosLeads,"novo","novos")} no mês`,icon:"funnel",color:C.muted,tab:"com_funil"},
      ].map(k=>{const acessivel=k.tab&&abasPermitidas.includes(k.tab);return k.tab&&!acessivel?null:<span key={k.label}><KpiCard {...k} animate={false} onClick={acessivel?()=>{if(['dre','dre_emp'].includes(k.tab)&&navigateDashboard)navigateDashboard(k.tab,{obraId:'',year,month,period:'mes'});else onTab(k.tab);}:undefined}/></span>;})}
    </section>
    <Button variant="ghost" className="dashboard-indicators-toggle" aria-expanded={todosIndicadores} aria-controls="dashboard-indicators" onClick={()=>setTodosIndicadores(value=>!value)}>{todosIndicadores?"Menos indicadores":"Mais indicadores"} <span aria-hidden="true">{todosIndicadores?"▴":"▾"}</span></Button>
    <DashboardFinancialReading dre={exec.dre} period={`${fullMonth(month)} ${year}`} showCash={abasPermitidas.includes('dre')} showResult={abasPermitidas.includes('dre_emp')}/>
    <details className="workspace-disclosure"><summary>Resumo financeiro e comercial</summary>    <section style={{position:"relative",zIndex:1,display:"grid",gridTemplateColumns:isDesktop?"1fr 1fr":"1fr",gap:"var(--arcd-space-3)"}}>
      <div style={{...superficie,padding:"var(--arcd-space-4)"}}><Titulo acao={<DesignSystemButton variant="link" size="sm" className="dashboard-link-btn" onClick={()=>onTab("dre_emp")}>Detalhes →</DesignSystemButton>}>Resumo financeiro</Titulo><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-3) var(--arcd-space-5)"}}>{[["A receber",exec.dre.aReceber,C.orange],["Fluxo do período",exec.dre.saldoCaixa,(exec.dre.saldoCaixa>0?C.green:exec.dre.saldoCaixa<0?C.red:C.muted)],["Principais saídas",exec.dre.totalCustos,C.red],["Resultado do mês",exec.dre.lucroBruto,(exec.dre.lucroBruto>0?C.green:exec.dre.lucroBruto<0?C.red:C.muted)]].map(([l,v,c])=><div key={l}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{l}</p><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:c,marginTop:"var(--arcd-space-1)",letterSpacing:-.3}}>{fmt(v)}</p></div>)}</div></div>
      <div style={{...superficie,padding:"var(--arcd-space-4)"}}><Titulo acao={<DesignSystemButton variant="link" size="sm" className="dashboard-link-btn" onClick={()=>onTab("com_dash")}>Abrir comercial →</DesignSystemButton>}>Resumo comercial</Titulo><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-3) var(--arcd-space-5)"}}>{[["Novos leads",novosLeads,C.blue],["Propostas abertas",propostasAbertas,C.orange],["Aguardando assinatura",contratosPendentes,C.red],["Vendas no mês",fmt(vendasMes),C.green]].map(([l,v,c])=><div key={l}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{l}</p><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:c,marginTop:"var(--arcd-space-1)",letterSpacing:-.3}}>{v}</p></div>)}</div><div style={{height:5,display:"flex",overflow:"hidden",borderRadius:"var(--arcd-radius-pill)",marginTop:"var(--arcd-space-4)",background:"var(--arcd-surface-muted)"}}>{[["novo",C.blue],["qualificado",C.orange],["proposta",C.purple],["negociacao",C.yellowD]].map(([etapa,cor])=>{const qtd=leadsAtivos.filter(l=>l.etapa===etapa).length;return qtd?<span key={etapa} title={`${etapa}: ${qtd}`} style={{width:`${qtd/Math.max(1,leadsAtivos.length)*100}%`,background:cor}}/>:null;})}</div></div>
    </section></details>

    <section style={{position:"relative",zIndex:1}}><Titulo>Ações rápidas</Titulo><div className="dashboard-quick-actions">{[
      ["Nova compra","cart","cmp"],["Novo lead","user","com_leads"],["Lançar despesa","dollar","dre_emp"],["Abrir ponto","clock","ponto"],["Revisar medições","ruler","medicoes"],["Conferências","check","conferencia"],
    ].filter(([, ,tab])=>abasPermitidas.includes(tab)).map(([label,icon,tab])=><button key={label} onClick={()=>onTab(tab)} className="dashboard-quick-action" style={{minHeight:70,border:`var(--arcd-border-width) solid var(--arcd-border-default)`,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"flex-start",justifyContent:"space-between",textAlign:"left",...TYPO.label}}><span style={{width:28,height:28,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-surface-muted)",display:"grid",placeItems:"center",color:C.blue}}><Ic n={icon} s={13}/></span>{label}</button>)}</div></section>
    <CalendarioEmpresa data={data} update={update} showToast={showToast} currentUser={currentUser}/>
    <details className="workspace-disclosure"><summary>Mercado e índices da construção</summary>
    <section style={{position:"relative",zIndex:1,display:"grid",gridTemplateColumns:isDesktop?"1fr 1fr":"1fr",gap:"var(--arcd-space-3)"}}>
      <NoticiasSetor carregando={resumoDiario.carregando} noticias={resumoDiario.noticias}/>
      <NoticiasSetor carregando={resumoDiario.carregando} noticias={resumoDiario.noticiasCbicPe} titulo="CBIC Pernambuco" subtitulo="Sinduscon-PE e câmara regional"/>
    </section>
    <Suspense fallback={<LoadingState label="índices da construção"/>}>
      <LazyCubChart cub={resumoDiario.cub} carregando={resumoDiario.carregando}/>
    </Suspense>

    </details>
  </div>;
}
