import {TaskDisclosure} from "../../../design-system/patterns/TaskDisclosure.jsx";
import {RecordListPagination} from "../../../design-system/data/RecordListPagination.jsx";
import {useRecordPage} from "../../../design-system/data/useRecordPage.js";
import { contar } from "../../../design-system/copy.js";
import { FlowTabs, useWorkflow } from "../../../features/workflow/WorkflowNavigation.jsx";
import { EmptyState } from "../../../design-system/patterns/FeedbackState.jsx";
// ===================================================================
// CentralAdministradorView — orquestrador da Central do Administrador,
// extraído de LegacyApp.jsx
//
// Extraído verbatim de src/LegacyApp.jsx em 2026-08-16, mesmo padrão dos
// módulos anteriores. GestaoUsuarios e GestaoAprovacoes continuam em
// LegacyApp.jsx (exportados) porque GestaoUsuarios também é usado pela
// tela Config, fora deste cluster - não são exclusivos daqui. Mesma
// camada de dados, sem nova migration/RLS. Ver
// docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md, item #6.
// ===================================================================

import { useEffect, useMemo, useState } from "react";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { Btn, Ic, Inp, PageHero, Sel } from "../../../legacy/ui.jsx";
import { C } from "../../../legacy/palette.js";
import { GestaoAprovacoes, GestaoUsuarios, ROLES } from "../LegacySettings.jsx";
import { fmtDateFull, today } from "../../../legacy/format.js";
import { chamarIA, verificarStatusIA } from "../../../api";
import { useWorkspaceState } from "../../../navigation/workspace-session.jsx";
import BasesPrecoAdmin from "./BasesPrecoAdmin";
import NucleoRelacionalAdmin from "./NucleoRelacionalAdmin";
import FinanceiroCanonicoAdmin from "./FinanceiroCanonicoAdmin";
import ClientPortalAccess from "./ClientPortalAccess.jsx";

// Nome legível do tipo gravado no histórico; código sem nome próprio aparece como "Outra alteração".
const TIPO_EVENTO={created:"Cadastro de funcionário",transfer:"Transferência de obra",dismissal_scheduled:"Desligamento agendado",dismissal:"Desligamento",employee_archived:"Funcionário arquivado",reactivation:"Readmissão",promotion:"Mudança de função",salary_change:"Mudança de salário",remuneration_change:"Mudança de remuneração",reposicao_estoque:"Reposição de estoque",purchase_quote_deleted:"Cotação cancelada"};
const tipoEvento=tipo=>TIPO_EVENTO[tipo]||`Outra alteração${tipo?` (${String(tipo).replaceAll("_"," ").toLowerCase()})`:""}`;
const diasAtras=dias=>new Date(Date.now()-dias*86400000).toISOString().slice(0,10);

const secaoDoAtalho=intent=>intent?.tabId==="admin_central"&&{"open-users":"usuarios","open-approvals":"aprovacoes"}[intent.action];

export default function CentralAdministrador({data,update,showToast,currentUser}){
  const {cols,isDesktop}=useBreakpoint();
  const {intent}=useWorkflow();
  // "Cadastrar engenheiro" (Comunicação) e o atalho de Ajustes abrem direto a área de usuários.
  const [secao,setSecao]=useWorkspaceState("admin_central","secao",()=>secaoDoAtalho(intent)||"auditoria");
  useEffect(()=>{const alvo=secaoDoAtalho(intent);if(alvo)setSecao(alvo);},[intent?.sequence]);
  const [usuario,setUsuario]=useWorkspaceState("admin_central","usuario","todos");
  const [obra,setObra]=useWorkspaceState("admin_central","obra","todas");
  const [tipo,setTipo]=useWorkspaceState("admin_central","tipo","todos");
  const [inicio,setInicio]=useWorkspaceState("admin_central","inicio","");
  const [fim,setFim]=useWorkspaceState("admin_central","fim","");
  const [busca,setBusca]=useWorkspaceState("admin_central","busca","");
  const [resumoIA,setResumoIA]=useState(null);
  const [analisando,setAnalisando]=useState(false);
  const [iaConfigurada,setIaConfigurada]=useState(null);
  useEffect(()=>{let ativo=true;verificarStatusIA().then(r=>{if(ativo)setIaConfigurada(Boolean(r?.ok&&r.configured));}).catch(()=>{if(ativo)setIaConfigurada(false);});return()=>{ativo=false;};},[]);
  const usuariosPorId=useMemo(()=>new Map((data.usuarios||[]).map(u=>[u.id,u])),[data.usuarios]);
  const obrasPorId=useMemo(()=>new Map((data.obras||[]).map(o=>[o.id,o])),[data.obras]);
  const eventos=useMemo(()=>[...(data.changeLog||[])].map((e,i)=>{
    const at=e.at||`${e.date||""}T00:00:00`;
    const operadorId=e.operadorId||e.userId||"";
    return {...e,_id:e.id||`log-${i}`,_at:at,_dia:String(at).slice(0,10),_operadorId:operadorId,_operador:e.operador||usuariosPorId.get(operadorId)?.nome||"Registro antigo, sem autor",_obra:e.obraId?obrasPorId.get(e.obraId)?.name||"Obra removida":""};
  }).sort((a,b)=>String(b._at).localeCompare(String(a._at))),[data.changeLog,usuariosPorId,obrasPorId]);
  const filtrados=useMemo(()=>eventos.filter(e=>{
    if(usuario!=="todos"&&e._operadorId!==usuario)return false;
    if(obra!=="todas"&&e.obraId!==obra)return false;
    if(tipo!=="todos"&&e.type!==tipo)return false;
    if(inicio&&e._dia<inicio)return false;if(fim&&e._dia>fim)return false;
    const q=busca.trim().toLocaleLowerCase("pt-BR");return !q||`${e.message||""} ${e._operador} ${e._obra} ${tipoEvento(e.type)}`.toLocaleLowerCase("pt-BR").includes(q);
  }),[eventos,usuario,obra,tipo,inicio,fim,busca]);
  const auditPage=useRecordPage('admin_central',filtrados,JSON.stringify([usuario,obra,tipo,inicio,fim,busca]),'audit');
  const activeFilters=[usuario!=="todos",obra!=="todas",tipo!=="todos",inicio,fim].filter(Boolean).length;
  const filtroAtivo=activeFilters>0||Boolean(busca.trim());
  const limparFiltros=()=>{setUsuario("todos");setObra("todas");setTipo("todos");setInicio("");setFim("");setBusca("");};
  const motivoResumoIndisponivel=!filtrados.length?"Não há alterações para resumir ou exportar.":iaConfigurada===false?"A IA generativa não está configurada. Configure em Administração › Integração de IA.":"";
  const erroPeriodo=inicio&&fim&&inicio>fim?"A data final vem antes da inicial.":"";
  const tipos=useMemo(()=>[...new Set(eventos.map(e=>e.type).filter(Boolean))].sort(),[eventos]);
  const hojeIso=today();
  const ultimos7=diasAtras(7);
  const metricas=useMemo(()=>({hoje:eventos.filter(e=>e._dia===hojeIso).length,semana:eventos.filter(e=>e._dia>=ultimos7).length,usuarios:new Set(eventos.filter(e=>e._dia>=ultimos7).map(e=>e._operadorId).filter(Boolean)).size,exclusoes:eventos.filter(e=>e._dia>=ultimos7&&/remove|exclu|cancel|delete/i.test(`${e.type} ${e.message}`)).length}),[eventos,hojeIso,ultimos7]);
  const gerarResumo=async()=>{
    setAnalisando(true);
    const amostra=filtrados.slice(0,120).map(e=>({quando:e._at,usuario:e._operador,obra:e._obra||"Geral",tipo:e.type||"alteracao",acao:e.message||"Alteração sem descrição"}));
    const contagem={};amostra.forEach(e=>{contagem[e.usuario]=(contagem[e.usuario]||0)+1;});
    const destrutivas=filtrados.filter(e=>/remove|exclu|cancel|delete/i.test(`${e.type} ${e.message}`)).length;
    const fallback=[`Resumo executivo de ${contar(filtrados.length,"alteração","alterações")} no período filtrado.`,`Usuários mais ativos: ${Object.entries(contagem).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([n,q])=>`${n} (${q})`).join(", ")||"sem autoria identificada"}.`,`Foram identificadas ${contar(destrutivas,"ação de exclusão ou cancelamento","ações de exclusão ou cancelamento")}.`,`Recomendação: revisar alterações sensíveis, registros sem autoria e eventos de obras críticas antes do fechamento operacional.`].join("\n");
    try{const json=await chamarIA({modulo:"administracao",question:"Produza um resumo executivo curto da auditoria: principais mudanças, usuários mais ativos, riscos, exclusões/cancelamentos, anomalias e ações que o administrador deve revisar. Não invente fatos.",context:{total:filtrados.length,eventos:amostra}});setResumoIA(json.ok&&json?.answer?{texto:json.answer}:{texto:fallback,local:true});}catch{setResumoIA({texto:fallback,local:true});}finally{setAnalisando(false);}
  };
  const exportar=()=>{const linhas=[["Data/hora","Usuário","Perfil","Obra","Tipo","Alteração"],...filtrados.map(e=>[e._at,e._operador,ROLES.find(r=>r.v===usuariosPorId.get(e._operadorId)?.role)?.l||"",e._obra,tipoEvento(e.type),e.message||""])];const csv=linhas.map(l=>l.map(v=>`"${String(v||"").replaceAll('"','""')}"`).join(";")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download=`auditoria-arcd-${today()}.csv`;a.click();URL.revokeObjectURL(a.href);showToast("Auditoria exportada.");};
  const copiarResumo=()=>navigator.clipboard.writeText(resumoIA.texto).then(()=>showToast("Resumo copiado.")).catch(()=>showToast("Não foi possível copiar o resumo.","error"));
  if(currentUser?.role!=="admin")return <div style={{padding:"var(--arcd-space-8)",textAlign:"center",color:C.red}}>Acesso exclusivo da administração.</div>;
  const indicadores=(<dl className="mrc-kpi-strip mrc-kpi-strip--summary" aria-label="Indicadores da auditoria" style={{display:"grid",gridTemplateColumns:cols(2,4,4)}}>{[["Alterações hoje",metricas.hoje],["Últimos 7 dias",metricas.semana],["Usuários com alterações",metricas.usuarios],["Exclusões e cancelamentos",metricas.exclusoes,metricas.exclusoes?"warning":undefined]].map(([l,v,tone])=><div key={l} className="mrc-kpi-strip__item" data-tone={tone}><dt className="mrc-kpi__label">{l}</dt><dd className="mrc-kpi__value">{v}</dd></div>)}</dl>);
  const recolhidos=isDesktop?activeFilters-!!inicio-!!fim:activeFilters;
  const grade={display:"grid",gridTemplateColumns:cols(1,3,3),gap:"var(--arcd-space-2)"};
  const quem=(
        <div style={grade}>
          <Sel label="Usuário" value={usuario} onChange={setUsuario} options={[{v:"todos",l:"Todos os usuários"},...(data.usuarios||[]).map(u=>({v:u.id,l:u.nome}))]}/>
          <Sel label="Obra" value={obra} onChange={setObra} options={[{v:"todas",l:"Todas as obras"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
          <Sel label="Tipo de evento" value={tipo} onChange={setTipo} options={[{v:"todos",l:"Todos os tipos"},...tipos.map(t=>({v:t,l:tipoEvento(t)}))]}/>
        </div>
  );
  const periodo=(
        <div style={grade}>
          <Inp label="Desde" type="date" value={inicio} onChange={setInicio}/>
          <Inp label="Até" type="date" value={fim} onChange={setFim} error={erroPeriodo}/>
          <div className="flex flex-wrap items-end gap-2" role="group" aria-label="Período rápido">
            {[["Hoje",0],["7 dias",7],["30 dias",30]].map(([rotulo,dias])=><Btn key={rotulo} size="sm" v="secondary" onClick={()=>{setInicio(dias?diasAtras(dias):hojeIso);setFim(hojeIso);}}>{rotulo}</Btn>)}
          </div>
        </div>
  );
  return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero
      title="Central do administrador"
      description="Consulte usuários, acessos de clientes, aprovações e auditoria."
    />
    <FlowTabs label="Áreas da administração" active={secao} onChange={setSecao} steps={[
      {id:"auditoria",label:"Histórico de alterações",description:"Consulte quem alterou cada registro e quando."},
      {id:"usuarios",label:"Usuários e permissões",description:"Confira o perfil e o escopo do usuário antes de conceder acesso."},
      {id:"clientes",label:"Acessos de clientes",description:"Cadastre login, senha e vínculo à obra para o portal do cliente."},
      {id:"aprovacoes",label:"Aprovações",description:"Defina quem aprova cada processo e a partir de que valor."},
    ]} tools={[{id:"bases",label:"Bases de preço"},{id:"nucleo",label:"Base de dados"},{id:"financeiro",label:"Cálculo financeiro"}]} toolsLabel="Ferramentas técnicas"/>
    {secao==="usuarios"?<GestaoUsuarios data={data} update={update} showToast={showToast} currentUser={currentUser} pageId="admin_central"/>
    :secao==="clientes"?<ClientPortalAccess data={data} currentUser={currentUser}/>
    :secao==="aprovacoes"?<GestaoAprovacoes data={data} update={update} showToast={showToast} currentUser={currentUser}/>
    :secao==="bases"?<BasesPrecoAdmin currentUser={currentUser} data={data} update={update}/>
    :secao==="nucleo"?<NucleoRelacionalAdmin currentUser={currentUser}/>
    :secao==="financeiro"?<FinanceiroCanonicoAdmin currentUser={currentUser}/>
    :<>
      {eventos.length>0&&<><Inp label="Pesquisar" value={busca} onChange={setBusca} placeholder="Ação, usuário ou obra"/>
      {isDesktop&&periodo}
      <TaskDisclosure summary={(isDesktop?"Mais filtros":"Filtros")+(recolhidos?` (${recolhidos})`:"")}>{!isDesktop&&periodo}{quem}</TaskDisclosure>
      {filtroAtivo&&filtrados.length>0&&<div className="flex flex-wrap items-center gap-2"><span role="status">{contar(filtrados.length,"alteração encontrada","alterações encontradas")}</span><Btn size="sm" v="quiet" onClick={limparFiltros}>Limpar filtros</Btn></div>}
      <TaskDisclosure summary="Indicadores e ferramentas da auditoria" defaultOpen={isDesktop}>
        {indicadores}
        <div className="flex flex-wrap gap-2">
          <Btn v="secondary" onClick={gerarResumo} disabled={Boolean(motivoResumoIndisponivel)} disabledReason={motivoResumoIndisponivel} loading={analisando&&"Analisando…"}><Ic n="ia"/> Gerar resumo por IA</Btn>
          <Btn v="secondary" onClick={exportar} disabled={!filtrados.length} disabledReason={motivoResumoIndisponivel}><Ic n="download"/> Exportar auditoria</Btn>
        </div>
        {motivoResumoIndisponivel&&<p className="arcd-body-muted">{motivoResumoIndisponivel}</p>}
      </TaskDisclosure></>}
      {filtrados.length>0&&<RecordListPagination pagination={auditPage} label="alterações"/>}
      {resumoIA&&<div className="mrc-box mrc-box--padded"><div className="flex flex-wrap items-center gap-2"><h2 className="arcd-heading-card" style={{marginInlineEnd:"auto"}}>{resumoIA.local?"Resumo automático (a IA não respondeu)":"Resumo executivo por IA"}</h2>{resumoIA.local&&<Btn size="sm" v="secondary" onClick={gerarResumo} loading={analisando&&"Analisando…"}>Tentar com IA</Btn>}<Btn size="sm" v="secondary" onClick={copiarResumo}>Copiar</Btn></div><div style={{whiteSpace:"pre-wrap",fontSize:"var(--arcd-type-label)",lineHeight:1.65,color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-2)"}}>{resumoIA.texto}</div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>Resumo de apoio gerencial. Confirme decisões sensíveis nos registros detalhados abaixo.</p></div>}
      {!filtrados.length?(filtroAtivo
        ?<EmptyState title="Nenhuma alteração com estes filtros" description="Mude ou limpe os filtros para ver as demais alterações registradas." action={<Btn v="secondary" onClick={limparFiltros}>Limpar filtros</Btn>}/>
        :<EmptyState title="Nenhuma alteração registrada" description="As alterações feitas pelos usuários aparecem aqui assim que forem salvas."/>)
      :<div className="mrc-box">{auditPage.rows.map((e,i)=>{const u=usuariosPorId.get(e._operadorId);const destrutivo=/remove|exclu|cancel|delete/i.test(`${e.type} ${e.message}`);return <div key={e._id} style={{display:"grid",gridTemplateColumns:isDesktop?"38px minmax(0,1fr) auto":"minmax(0,1fr)",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-3) var(--arcd-space-3)",borderTop:i?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none",alignItems:"start"}}>{isDesktop&&<span style={{width:32,height:32,borderRadius:"var(--arcd-radius-pill)",display:"grid",placeItems:"center",background:`${destrutivo?C.red:C.blue}12`,color:destrutivo?C.red:C.blue,fontSize:"var(--arcd-type-caption)",fontWeight:600}}>{e._operador.split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase()}</span>}<div style={{minWidth:0}}><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",lineHeight:1.45}}>{e.message||"Alteração sem descrição"}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}><b style={{color:"var(--arcd-text-primary)"}}>{e._operador}</b>{u?.role?` · ${ROLES.find(r=>r.v===u.role)?.l||u.role}`:""}{e._obra?` · ${e._obra}`:""} · {tipoEvento(e.type)}</p></div><div style={{textAlign:isDesktop?"right":"left",whiteSpace:"nowrap"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600}}>{e._dia?fmtDateFull(e._dia):"-"}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{e._at?new Date(e._at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):""}</p></div></div>})}</div>}
    </>}
  </div>;
}
