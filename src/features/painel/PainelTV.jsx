import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";
import { Maximize, Minimize } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Btn, Ic, LoadingState } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { fmtDate, today } from "../../legacy/format.js";
import { contar } from "../../design-system/copy.js";
import { DISTANCE_VIEW_COLORS } from "../../design-system/themes/themeRegistry.js";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { ARCD_LOGO } from "../../reports/legacy-standard.js";
import { DesktopTVWork } from "../../domains/dashboard/components/DesktopTVWork.jsx";
import { openConferenceFindings } from "../../domains/qualidade/conference-workflow.js";
import { desvioTarefaAuto } from "../../domains/planejamento/legacy-engine.js";

const EquipeObrasTV = lazy(() => import("../../domains/ponto-eletronico/components/EquipeObrasTV.jsx"));

// Painel corporativo para monitor/TV. É deliberadamente somente leitura:
// sintetiza progresso, qualidade, campo e suprimentos sem permitir que um
// clique acidental em uma tela compartilhada altere a operação.
export function PainelTV({data,ultimaSync,onAtualizar,allowedTabs=[]}){
  const tvColors={...C,...DISTANCE_VIEW_COLORS};
  // Transparências do Modo TV saem dos tokens --arcd-tv-* e do dourado da marca (F19).
  const tvMix=(token,percent)=>`color-mix(in srgb, var(${token}) ${percent}%, transparent)`;
  const [visao,setVisao]=useState("panorama");
  const podeVerEquipe=allowedTabs.includes("equipe_obras");
  const visaoAtual=podeVerEquipe?visao:"panorama";
  const raizRef=useRef(null);
  const {isDesktop}=useBreakpoint();
  const [pagina,setPagina]=useState(0);
  const [agora,setAgora]=useState(()=>new Date());
  const [telaCheia,setTelaCheia]=useState(false);
  const [cicloImagem,setCicloImagem]=useState(0);
  const [rotacaoPausada,setRotacaoPausada]=useState(()=>Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const telaCheiaLabel=telaCheia?"Sair da tela cheia":"Abrir em tela cheia";
  const dia=today();
  const obras=useMemo(()=>(data.obras||[]).filter(o=>o.status!=="done"),[data.obras]);
  const linhas=useMemo(()=>obras.map(obra=>{
    const plano=(data.planos||[]).find(p=>p.obraId===obra.id);
    const tarefas=plano?.tarefas||[];
    const executivas=tarefas.filter(t=>!t.titulo);
    const progresso=executivas.length?Math.round(executivas.reduce((s,t)=>s+Number(t.progresso||0),0)/executivas.length):0;
    const tarefasComDatas=executivas.filter(t=>t.inicio&&t.fim);
    const planejado=tarefasComDatas.length?Math.round(tarefasComDatas.reduce((s,t)=>s+Number(desvioTarefaAuto(t,dia).pctPrevisto||0),0)/tarefasComDatas.length):null;
    const atrasadas=tarefas.filter(t=>t.fim&&t.fim<dia&&Number(t.progresso||0)<100);
    const equipe=(data.employees||[]).filter(e=>e.active!==false&&e.obra===obra.id);
    const diarioHoje=(data.rdos||[]).find(r=>r.obraId===obra.id&&r.data===dia&&r.status==="concluido");
    const pendencias=(data.conferencias||[]).filter(c=>c.obraId===obra.id&&c.status!=="cancelada")
      .flatMap(openConferenceFindings);
    const qualidade=(data.qualidadeRegistros||[]).filter(q=>q.obraId===obra.id&&!["aprovada","liberada_concessao"].includes(q.status));
    const compras=(data.solicitacoesCompra||[]).filter(s=>s.obraId===obra.id&&!["atendida","cancelada","concluida"].includes(s.status));
    const necessidades=[];
    if(!obra.engineerId&&!obra.engineer)necessidades.push("Definir engenheiro responsável");
    if(equipe.length&&!diarioHoje)necessidades.push("RDO de hoje pendente");
    if(atrasadas.length)necessidades.push(`${contar(atrasadas.length,"atividade atrasada","atividades atrasadas")}`);
    if(pendencias.length)necessidades.push(`${contar(pendencias.length,"inconformidade aberta","inconformidades abertas")}`);
    if(qualidade.length)necessidades.push(`${qualidade.length} FVS/FVM em inspeção`);
    if(compras.length)necessidades.push(`${contar(compras.length,"solicitação","solicitações")} de compra`);
    const criticas=pendencias.filter(p=>p.impacto==="critico").length;
    const prazo=obra.contractEnd?Math.ceil((new Date(`${obra.contractEnd}T12:00:00`)-new Date(`${dia}T12:00:00`))/86400000):null;
    const severidade=criticas||prazo!==null&&prazo<0?3:atrasadas.length||pendencias.length||!diarioHoje&&equipe.length?2:necessidades.length?1:0;
    const fotosRdo=(data.rdos||[]).filter(r=>r.obraId===obra.id&&(r.fotos||[]).length)
      .sort((a,b)=>String(b.data||"").localeCompare(String(a.data||"")))
      .flatMap(r=>(r.fotos||[]).map((foto,indice)=>({url:foto.url||"",tipo:"rdo",legenda:foto.legenda||`Foto ${indice+1}`,data:r.data||"",codigo:r.codigo||""})))
      .filter(f=>f.url).slice(0,16);
    const imagens=[...(obra.capaUrl?[{url:obra.capaUrl,tipo:"capa",legenda:"Imagem da obra",data:"",codigo:""}]:[]),...fotosRdo]
      .filter((foto,indice,lista)=>lista.findIndex(x=>x.url===foto.url)===indice);
    return {obra,progresso,planejado,temPlanejamento:planejado!==null,desvioFisico:planejado===null?null:progresso-planejado,equipe:equipe.length,diarioHoje:!!diarioHoje,atrasadas:atrasadas.length,pendencias:pendencias.length,criticas,qualidade:qualidade.length,compras:compras.length,necessidades,prazo,severidade,imagens};
  }).sort((a,b)=>b.severidade-a.severidade||b.pendencias-a.pendencias||a.obra.name.localeCompare(b.obra.name)),[obras,data.planos,data.employees,data.rdos,data.conferencias,data.qualidadeRegistros,data.solicitacoesCompra,dia]);
  const porPagina=isDesktop?4:2,totalPaginas=Math.max(1,Math.ceil(linhas.length/porPagina));
  const visiveis=linhas.slice(pagina*porPagina,pagina*porPagina+porPagina);
  const linhasPlanejadas=linhas.filter(o=>o.temPlanejamento);
  const progressoGeral=linhasPlanejadas.length?Math.round(linhasPlanejadas.reduce((s,o)=>s+o.progresso,0)/linhasPlanejadas.length):0;
  const planejadoGeral=linhasPlanejadas.length?Math.round(linhasPlanejadas.reduce((s,o)=>s+o.planejado,0)/linhasPlanejadas.length):0;
  const necessidadesTotal=linhas.reduce((s,o)=>s+o.necessidades.length,0);
  const pendenciasTotal=linhas.reduce((s,o)=>s+o.pendencias,0);
  const obrasAtencao=linhas.filter(o=>o.severidade>=2).length;
  const imagem=data.config?.companyImageUrl||data.config?.logoUrl||ARCD_LOGO;

  useEffect(()=>{const t=window.setInterval(()=>setAgora(new Date()),1000);return()=>window.clearInterval(t);},[]);
  const rotacaoAtiva=visaoAtual==="panorama"&&!rotacaoPausada;
  useEffect(()=>{if(!rotacaoAtiva||totalPaginas<2)return;const t=window.setInterval(()=>setPagina(p=>(p+1)%totalPaginas),12000);return()=>window.clearInterval(t);},[rotacaoAtiva,totalPaginas]);
  useEffect(()=>{if(!rotacaoAtiva)return;const t=window.setInterval(()=>setCicloImagem(c=>c+1),7800);return()=>window.clearInterval(t);},[rotacaoAtiva]);
  useEffect(()=>setPagina(p=>Math.min(p,totalPaginas-1)),[totalPaginas]);
  useEffect(()=>{if(!onAtualizar)return undefined;const t=window.setInterval(()=>onAtualizar(),90000);return()=>window.clearInterval(t);},[onAtualizar]);
  useEffect(()=>{const fn=()=>setTelaCheia(document.fullscreenElement===raizRef.current);document.addEventListener("fullscreenchange",fn);return()=>document.removeEventListener("fullscreenchange",fn);},[]);
  const alternarTelaCheia=async()=>{if(document.fullscreenElement)await document.exitFullscreen?.();else await raizRef.current?.requestFullscreen?.();};

  return <div ref={raizRef} className="anim arcd-tv" style={{minHeight:telaCheia?"100vh":"calc(100vh - 126px)",background:`radial-gradient(circle at 78% 8%,${tvMix("--mrc-gold",13)},transparent 26%),linear-gradient(142deg,var(--arcd-tv-canvas),var(--arcd-tv-panel) 62%,var(--arcd-tv-canvas))`,color:tvColors.surface,borderRadius:telaCheia?0:"var(--arcd-box-radius)",overflow:"hidden",padding:"clamp(16px,2vw,28px)",position:"relative",display:"flex",flexDirection:"column",gap:"clamp(10px,1.3vw,17px)",boxShadow:`0 18px 60px ${tvMix("--arcd-tv-canvas",20)}`}}>
    {!isDesktop&&<img src={imagem} alt="" aria-hidden="true" style={{position:"absolute",right:"3%",top:"5%",width:"min(30vw,420px)",height:"min(30vw,420px)",objectFit:"contain",opacity:.035,pointerEvents:"none"}}/>}
    <header className="arcd-tv-header" style={{position:"relative",zIndex:1,display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:18}}>
      <div>{!isDesktop&&<div style={{display:"flex",alignItems:"center",gap:9}}><span style={{width:8,height:8,borderRadius:"var(--arcd-radius-pill)",background:tvColors.green,boxShadow:`0 0 18px ${tvColors.green}`}}/><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,letterSpacing:2,textTransform:"uppercase",color:tvColors.yellow}}>MARCELL · Centro de operações</span></div>}<h1 style={{fontFamily:"var(--arcd-font-sans)",fontSize:"var(--arcd-type-distance-title)",fontWeight:600,letterSpacing:-1.2,lineHeight:1,marginTop:9}}>{visao==="equipe"&&podeVerEquipe?"Equipe nas Obras":"Panorama executivo das obras"}</h1>{!isDesktop&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-tv-secondary)",marginTop:7}}>{visao==="equipe"&&podeVerEquipe?"Equipe por obra e registros recebidos do ponto":"Visão contínua de avanço, campo, qualidade, suprimentos e prazos"}</p>}</div>
      <div style={{display:"flex",alignItems:"center",gap:10}}><div style={{textAlign:"right"}}><p style={{fontFamily:"var(--arcd-font-sans)",fontSize:"var(--arcd-type-distance-title)",fontWeight:600,color:tvColors.yellow,lineHeight:1}}>{agora.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",marginTop:5}}>{agora.toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"short"})}</p></div><button type="button" onClick={alternarTelaCheia} aria-label={telaCheiaLabel} title={telaCheiaLabel} style={{width:40,height:40,borderRadius:"var(--arcd-box-radius)",border:`1px solid ${tvColors.yellow}44`,background:tvMix("--mrc-gold",8),color:tvColors.yellow,cursor:"pointer"}}>{telaCheia?<Minimize size={16} aria-hidden="true"/>:<Maximize size={16} aria-hidden="true"/>}</button></div>
    </header>

    <Tabs className="arcd-tv-content" value={visaoAtual} onValueChange={setVisao} style={{display:"flex",flexDirection:"column",gap:16,flex:1,minHeight:0}}><TabsList className="arcd-tv-visoes" aria-label="Visão do Modo TV"><TabsTrigger value="panorama">Panorama executivo</TabsTrigger>{podeVerEquipe&&<TabsTrigger value="equipe">Equipe nas Obras</TabsTrigger>}</TabsList>
    <TabsContent value="panorama" style={{display:visaoAtual==="panorama"?"flex":"none",flexDirection:"column",gap:16,flex:1,minHeight:0}}>
    <div className="arcd-tv-pagination" role="group" aria-label="Navegação do panorama" style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:"var(--arcd-space-2)"}}>
      <Btn v="ghost" size="sm" onClick={()=>setRotacaoPausada(value=>!value)}>{rotacaoPausada?"Retomar rotação":"Pausar rotação"}</Btn>
      {totalPaginas>1&&<>
        <Btn v="ghost" size="sm" iconOnly ariaLabel="Página anterior" onClick={()=>setPagina(p=>(p-1+totalPaginas)%totalPaginas)}><Ic n="chevL"/></Btn>
        <span>Página {Math.min(pagina+1,totalPaginas)} de {totalPaginas}</span>
        <Btn v="ghost" size="sm" iconOnly ariaLabel="Próxima página" onClick={()=>setPagina(p=>(p+1)%totalPaginas)}><Ic n="chevR"/></Btn>
      </>}
    </div>
    <section aria-label="Resumo do panorama" className="arcd-tv-summary" style={{position:"relative",zIndex:1,display:"grid",gridTemplateColumns:isDesktop?"repeat(4,minmax(0,1fr))":"repeat(2,minmax(0,1fr))",gap:"clamp(7px,1vw,11px)"}}>{[
      ["Obras em operação",linhas.length,"carteira ativa",tvColors.yellow],
      ["Planejado × executado",linhasPlanejadas.length?`${planejadoGeral}% · ${progressoGeral}%`:"—",linhasPlanejadas.length?`${progressoGeral-planejadoGeral>=0?"+":""}${progressoGeral-planejadoGeral} p.p.`:"sem cronograma",linhasPlanejadas.length&&progressoGeral>=planejadoGeral?tvColors.green:tvColors.yellow,linhasPlanejadas.length>0&&progressoGeral<planejadoGeral?"warning":undefined],
      ["Pendências técnicas",pendenciasTotal,"conferências",pendenciasTotal?tvColors.red:tvColors.green,pendenciasTotal?"critical":undefined],
      ["Obras em atenção",obrasAtencao,necessidadesTotal?`${necessidadesTotal} ações mapeadas`:"operação regular",obrasAtencao?tvColors.yellow:tvColors.green,obrasAtencao?"warning":undefined],
    ].map(([l,v,s,c,tom])=><div key={l} data-tone={tom} style={{background:tvMix("--arcd-tv-text",5.5),border:`1px solid ${tvMix("--arcd-tv-text",12)}`,borderRadius:"var(--arcd-box-radius)",padding:"clamp(9px,1vw,13px)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,textTransform:"uppercase",letterSpacing:.7,color:"var(--arcd-tv-secondary)"}}>{l}</p><p style={{fontFamily:"var(--arcd-font-sans)",fontSize:"var(--arcd-type-distance-title)",fontWeight:600,color:c,lineHeight:1,marginTop:5}}>{v}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",marginTop:4}}>{s}</p></div>)}</section>

    <section className="arcd-tv-grid" aria-live="polite" style={{position:"relative",zIndex:1,display:"grid",gridTemplateColumns:isDesktop?"repeat(2,minmax(0,1fr))":"minmax(0,1fr)",gap:"clamp(8px,1vw,13px)",flex:1,minHeight:0}}>
      {visiveis.map((item,cardIndex)=>{const cor=item.severidade===3?tvColors.red:item.severidade===2?tvColors.yellow:item.severidade===1?tvColors.cinza:tvColors.green;const indiceImagem=item.imagens.length?(cicloImagem+cardIndex)%item.imagens.length:0;const foto=item.imagens[indiceImagem];if(isDesktop)return <DesktopTVWork key={item.obra.id} item={item} photo={foto}/>;return <article className="arcd-tv-work" key={item.obra.id} style={{position:"relative",overflow:"hidden",border:`1px solid ${cor}66`,borderRadius:"var(--arcd-box-radius)",background:"linear-gradient(145deg,var(--arcd-tv-panel),var(--arcd-tv-canvas))",display:"flex",flexDirection:"column",minHeight:0,boxShadow:`inset 0 0 38px ${tvMix("--arcd-tv-canvas",40)}`}}>
        {foto&&<img key={`${item.obra.id}-${foto.url}-${cicloImagem}`} className="arcd-tv-photo" src={foto.url} alt="" aria-hidden="true" loading="eager" onError={e=>{e.currentTarget.style.display="none";}} style={{position:"absolute",inset:"-2%",width:"104%",height:"104%",objectFit:"cover",objectPosition:"center",filter:"saturate(.9) contrast(1.06) brightness(.94)",pointerEvents:"none"}}/>}
        <div aria-hidden="true" style={{position:"absolute",inset:0,zIndex:1,background:"color-mix(in srgb, var(--arcd-tv-canvas) 85%, transparent)"}}/>
        <div aria-hidden="true" style={{position:"absolute",inset:0,zIndex:1,opacity:.1,backgroundImage:`linear-gradient(${tvColors.yellow}55 1px,transparent 1px),linear-gradient(90deg,${tvColors.yellow}55 1px,transparent 1px)`,backgroundSize:"34px 34px",maskImage:"linear-gradient(90deg,transparent 20%,var(--arcd-tv-canvas) 100%)"}}/>
        {!foto&&<div aria-hidden="true" style={{position:"absolute",inset:0,zIndex:1,opacity:.2,backgroundImage:`linear-gradient(${tvColors.yellow}40 1px,transparent 1px),linear-gradient(90deg,${tvColors.yellow}40 1px,transparent 1px)`,backgroundSize:"30px 30px"}}/>}
        <span style={{position:"absolute",zIndex:3,left:0,top:0,bottom:0,width:3,background:cor,boxShadow:`0 0 18px ${cor}`}}/>
        <div className="arcd-tv-work-content" style={{position:"relative",zIndex:2,padding:"clamp(11px,1.15vw,16px)",display:"flex",flexDirection:"column",flex:1,minHeight:0}}>
          <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"flex-start"}}><div style={{minWidth:0}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,letterSpacing:1,textTransform:"uppercase",color:item.severidade===1?"var(--arcd-tv-secondary)":cor,textShadow:`0 1px 10px ${tvMix("--arcd-tv-canvas",80)}`}}>{item.severidade>=3?"Atenção crítica":item.severidade===2?"Ação necessária":item.severidade===1?"Monitoramento":"Operação regular"}</p><h2 style={{fontFamily:"var(--arcd-font-sans)",fontSize:"clamp(17px,1.5vw,25px)",fontWeight:600,color:"var(--arcd-tv-text)",marginTop:4,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textShadow:"0 2px 14px var(--arcd-tv-canvas)"}}>{item.obra.name}</h2><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",marginTop:3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textShadow:"0 1px 8px var(--arcd-tv-canvas)"}}>Eng. {item.obra.engineer||"não definido"} · {contar(item.equipe,"pessoa","pessoas")} em campo</p>{foto&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",marginTop:4,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{foto.tipo==="rdo"?`RDO-${String(foto.codigo||0).padStart(3,"0")} · ${fmtDate(foto.data)} · ${foto.legenda}`:"Imagem cadastrada da obra"} · {indiceImagem+1}/{item.imagens.length}</p>}</div><div style={{textAlign:"right",flexShrink:0,padding:"5px 8px",borderRadius:"var(--arcd-box-radius)",background:tvMix("--arcd-tv-canvas",52),border:`1px solid ${tvMix("--arcd-tv-text",9)}`,backdropFilter:"blur(8px)"}}><strong style={{fontSize:"var(--arcd-type-distance-title)",fontWeight:600,color:tvColors.yellow,textShadow:`0 0 16px ${tvColors.yellow}55`}}>{item.progresso}%</strong><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",textTransform:"uppercase"}}>avanço</p></div></div>
          <div style={{marginTop:10,padding:"7px 9px",borderRadius:"var(--arcd-box-radius)",background:tvMix("--arcd-tv-canvas",58),border:`1px solid ${tvMix("--arcd-tv-text",11)}`,backdropFilter:"blur(8px)",boxShadow:`0 7px 22px ${tvMix("--arcd-tv-canvas",20)}`}}><div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",marginBottom:5}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,letterSpacing:1,color:"var(--arcd-tv-secondary)",textTransform:"uppercase"}}>Curva física · hoje</p><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:item.temPlanejamento&&item.desvioFisico>=0?tvColors.green:tvColors.yellow}}>{item.temPlanejamento?`${item.desvioFisico>=0?"+":""}${item.desvioFisico} p.p.`:"sem cronograma"}</span></div>{[["Planejado",item.planejado,tvColors.cinza],["Executado",item.progresso,item.temPlanejamento&&item.progresso>=item.planejado?tvColors.green:tvColors.yellow]].map(([label,valor,cor])=>{const disponivel=valor!==null;return <div key={label} style={{display:"grid",gridTemplateColumns:"54px minmax(0,1fr) 30px",gap:6,alignItems:"center",marginTop:4}}><span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)"}}>{label}</span><div style={{height:4,borderRadius:"var(--arcd-radius-pill)",background:tvMix("--arcd-tv-text",14),overflow:"hidden"}}><i style={{display:"block",height:"100%",width:`${disponivel?Math.max(0,Math.min(100,valor)):0}%`,background:cor,boxShadow:disponivel?`0 0 10px ${cor}`:"none"}}/></div><b style={{fontSize:"var(--arcd-type-caption)",color:label==="Planejado"?"var(--arcd-tv-secondary)":cor,textAlign:"right"}}>{disponivel?`${valor}%`:"—"}</b></div>})}</div>
          <div className="arcd-tv-work-stats" tabIndex={0} role="region" aria-label={`Indicadores de ${item.obra?.name||item.name||"obra"}`} style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:5,marginTop:9}}>{[["RDO",item.diarioHoje?"OK":"Pendente",item.diarioHoje?tvColors.green:tvColors.yellow],["Atrasos",item.atrasadas,item.atrasadas?tvColors.red:tvColors.green],["Qualidade",item.qualidade,item.qualidade?tvColors.yellow:tvColors.green],["Compras",item.compras,item.compras?tvColors.yellow:tvColors.green]].map(([l,v,c])=><div key={l} style={{padding:"6px 7px",borderRadius:"var(--arcd-radius-control)",background:tvMix("--arcd-tv-canvas",62),border:`1px solid ${tvMix("--arcd-tv-text",11)}`,backdropFilter:"blur(8px)",minWidth:0}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-tv-secondary)",textTransform:"uppercase",fontWeight:600}}>{l}</p><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:c,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textShadow:"0 1px 7px var(--arcd-tv-canvas)"}}>{v}</p></div>)}</div>
          <div style={{marginTop:"auto",paddingTop:10,display:"flex",gap:6,alignItems:"center",minWidth:0}}><span style={{width:6,height:6,borderRadius:"var(--arcd-radius-pill)",background:cor,boxShadow:`0 0 10px ${cor}`,flexShrink:0}}/><p style={{fontSize:"var(--arcd-type-caption)",color:item.necessidades.length?"var(--arcd-tv-text)":tvColors.green,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textShadow:"0 1px 8px var(--arcd-tv-canvas)"}}>{item.necessidades[0]||"Sem necessidade operacional crítica"}{item.necessidades.length>1?` · +${item.necessidades.length-1}`:""}</p>{item.prazo!==null&&<span style={{marginLeft:"auto",padding:"3px 6px",borderRadius:"var(--arcd-radius-control)",background:tvMix("--arcd-tv-canvas",55),fontSize:"var(--arcd-type-caption)",color:item.prazo<0?tvColors.red:"var(--arcd-tv-secondary)",whiteSpace:"nowrap"}}>{item.prazo<0?`${Math.abs(item.prazo)}d vencido`:`${item.prazo}d restantes`}</span>}</div>
        </div>
      </article>;})}
      {!visiveis.length&&<div className="arcd-tv-empty" style={{gridColumn:"1/-1",display:"grid",placeItems:"center",border:`1px dashed ${tvMix("--arcd-tv-text",15)}`,borderRadius:"var(--arcd-box-radius)",color:"var(--arcd-tv-secondary)"}}>Nenhuma obra ativa para exibir.</div>}
    </section>

    <footer className="arcd-tv-footer">Última sincronização · {ultimaSync?ultimaSync.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"aguardando"}</footer>
    </TabsContent>
    {podeVerEquipe&&<TabsContent value="equipe" style={{flex:1}}><Suspense fallback={<LoadingState label="equipe"/>}><EquipeObrasTV /></Suspense></TabsContent>}
    </Tabs>
  </div>;
}
