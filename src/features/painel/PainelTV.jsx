import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";
import { Maximize, Minimize } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Btn, Ic, LoadingState } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { today } from "../../legacy/format.js";
import { UI_TEXT, contar } from "../../design-system/copy.js";
import { WorkScopeNote, companyScope } from "../../design-system/patterns/WorkScopeNote.jsx";
import { DISTANCE_VIEW_COLORS } from "../../design-system/themes/themeRegistry.js";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { DesktopTVWork } from "../../domains/dashboard/components/DesktopTVWork.jsx";
import { openConferenceFindings } from "../../domains/qualidade/conference-workflow.js";
import { desvioTarefaAuto } from "../../domains/planejamento/legacy-engine.js";
import { dashboardActiveWorks, emOperacao, membroDaEquipe, SITUACOES } from "../../domains/dashboard/gestao-a-vista.js";
import { usePendenciasPainel, usePlacarObras } from "../dashboard/painel-dados.js";
import { resolveHistoricalEmployeeObraId } from "../../domains/ponto/permissions.js";

const EquipeObrasTV = lazy(() => import("../../domains/ponto-eletronico/components/EquipeObrasTV.jsx"));

// Painel corporativo para monitor/TV. É deliberadamente somente leitura:
// sintetiza progresso, qualidade, campo e suprimentos sem permitir que um
// clique acidental em uma tela compartilhada altere a operação.
export function PainelTV({data,ultimaSync,onAtualizar,allowedTabs=[],currentUser=null}){
  const tvColors={...C,...DISTANCE_VIEW_COLORS};
  // Transparências do Modo TV saem dos tokens --arcd-tv-* e do dourado da marca (F19).
  const tvMix=(token,percent)=>`color-mix(in srgb, var(${token}) ${percent}%, transparent)`;
  const [visao,setVisao]=useWorkspaceState("tv","visao","panorama");
  const podeVerEquipe=allowedTabs.includes("equipe_obras");
  const visaoAtual=podeVerEquipe?visao:"panorama";
  const raizRef=useRef(null);
  const {isDesktop}=useBreakpoint();
  const [pagina,setPagina]=useState(0);
  const [agora,setAgora]=useState(()=>new Date());
  const [telaCheia,setTelaCheia]=useState(false);
  const [falhaTela,setFalhaTela]=useState(false);
  const [cicloImagem,setCicloImagem]=useState(0);
  const [rotacaoPausada,setRotacaoPausada]=useState(()=>Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const telaCheiaLabel=telaCheia?"Sair da tela cheia":"Abrir em tela cheia";
  const dia=today();
  // Mesmas obras, pendências e situação do Dashboard (VG-3): as duas telas leem as mesmas funções.
  const obras=useMemo(()=>dashboardActiveWorks(data,currentUser?.obraId),[data,currentUser?.obraId]);
  const pendenciasPainel=usePendenciasPainel(data,currentUser);
  const placar=usePlacarObras({data,currentUser,tabs:allowedTabs,hoje:dia,ultimaSync});
  const situacaoPorObra=useMemo(()=>new Map((placar.resumo?.linhas||[]).map(l=>[String(l.id),l])),[placar.resumo]);
  const linhas=useMemo(()=>obras.map(obra=>{
    const plano=(data.planos||[]).find(p=>p.obraId===obra.id);
    const tarefas=plano?.tarefas||[];
    const executivas=tarefas.filter(t=>!t.titulo);
    const progresso=executivas.length?Math.round(executivas.reduce((s,t)=>s+Number(t.progresso||0),0)/executivas.length):0;
    const tarefasComDatas=executivas.filter(t=>t.inicio&&t.fim);
    const planejado=tarefasComDatas.length?Math.round(tarefasComDatas.reduce((s,t)=>s+Number(desvioTarefaAuto(t,dia).pctPrevisto||0),0)/tarefasComDatas.length):null;
    const atrasadas=tarefas.filter(t=>t.fim&&t.fim<dia&&Number(t.progresso||0)<100);
    // "Pessoas na equipe" segue a regra do Placar (membroDaEquipe). A cobrança do diário e a
    // severidade continuam com todos os lotados hoje, inclusive MEI e admissão futura.
    const lotacao=(employee,date)=>resolveHistoricalEmployeeObraId({employee,date,transferEvents:data.changeLog||[],obras:data.obras||[]});
    const lotados=(data.employees||[]).filter(e=>e.active!==false&&lotacao({...e,lastObra:""},dia)===String(obra.id));
    const equipe=lotados.filter(e=>membroDaEquipe(e,obra.id,dia,lotacao));
    const diarioHoje=(data.rdos||[]).find(r=>r.obraId===obra.id&&r.data===dia&&r.status==="concluido");
    const pendencias=(data.conferencias||[]).filter(c=>c.obraId===obra.id&&c.status!=="cancelada")
      .flatMap(openConferenceFindings);
    const qualidade=(data.qualidadeRegistros||[]).filter(q=>q.obraId===obra.id&&!["aprovada","liberada_concessao"].includes(q.status));
    const compras=(data.solicitacoesCompra||[]).filter(s=>s.obraId===obra.id&&!["atendida","cancelada","concluida"].includes(s.status));
    const necessidades=[];
    if(!obra.engineerId&&!obra.engineer)necessidades.push("Definir engenheiro responsável");
    if(lotados.length&&!diarioHoje)necessidades.push("Diário de hoje pendente");
    if(atrasadas.length)necessidades.push(contar(atrasadas.length,"atividade atrasada","atividades atrasadas"));
    if(pendencias.length)necessidades.push(contar(pendencias.length,"inconformidade aberta","inconformidades abertas"));
    if(qualidade.length)necessidades.push(contar(qualidade.length,"ficha de qualidade em inspeção","fichas de qualidade em inspeção"));
    if(compras.length)necessidades.push(`${contar(compras.length,"solicitação","solicitações")} de compra`);
    const criticas=pendencias.filter(p=>p.impacto==="critico").length;
    const prazo=obra.contractEnd?Math.ceil((new Date(`${obra.contractEnd}T12:00:00`)-new Date(`${dia}T12:00:00`))/86400000):null;
    const linhaPlacar=situacaoPorObra.get(String(obra.id));
    const situacao=linhaPlacar?.situacao||null;
    const severidadeLocal=criticas||prazo!==null&&prazo<0?3:atrasadas.length||pendencias.length||!diarioHoje&&lotados.length?2:necessidades.length?1:0;
    // Com o Placar disponível, a situação da obra é a dele; sem acesso, vale a leitura local.
    const severidade=situacao==="critico"?3:situacao==="atencao"?2:situacao==="ok"?Math.min(severidadeLocal,1):severidadeLocal;
    const fotosRdo=(data.rdos||[]).filter(r=>r.obraId===obra.id&&(r.fotos||[]).length)
      .sort((a,b)=>String(b.data||"").localeCompare(String(a.data||"")))
      .flatMap(r=>(r.fotos||[]).map((foto,indice)=>({url:foto.url||"",tipo:"rdo",legenda:foto.legenda||`Foto ${indice+1}`,data:r.data||"",codigo:r.codigo||""})))
      .filter(f=>f.url).slice(0,16);
    const imagens=[...(obra.capaUrl?[{url:obra.capaUrl,tipo:"capa",legenda:"Imagem da obra",data:"",codigo:""}]:[]),...fotosRdo]
      .filter((foto,indice,lista)=>lista.findIndex(x=>x.url===foto.url)===indice);
    return {obra,pausada:!emOperacao(obra),progresso,planejado,temPlanejamento:planejado!==null,desvioFisico:planejado===null?null:progresso-planejado,equipe:equipe.length,lotados:lotados.length,diarioHoje:!!diarioHoje,atrasadas:atrasadas.length,pendencias:pendencias.length,criticas,qualidade:qualidade.length,compras:compras.length,necessidades,prazo,severidade,imagens,situacao,situacaoRotulo:situacao?SITUACOES[situacao]:"",motivo:linhaPlacar?.motivo||""};
  }).sort((a,b)=>b.severidade-a.severidade||b.pendencias-a.pendencias||String(a.obra.name||"").localeCompare(String(b.obra.name||""))),[obras,data.planos,data.employees,data.changeLog,data.obras,data.rdos,data.conferencias,data.qualidadeRegistros,data.solicitacoesCompra,dia,situacaoPorObra]);
  const porPagina=isDesktop?4:2,totalPaginas=Math.max(1,Math.ceil(linhas.length/porPagina));
  const visiveis=linhas.slice(pagina*porPagina,pagina*porPagina+porPagina);
  const temRotacao=totalPaginas>1||linhas.some(l=>l.imagens.length>1);
  // A tela busca dados a cada 90 s: três buscas sem resposta já são dado velho.
  const minutosParado=ultimaSync?Math.floor((agora-ultimaSync)/60000):0;
  const linhasPlanejadas=linhas.filter(o=>o.temPlanejamento);
  const progressoGeral=linhasPlanejadas.length?Math.round(linhasPlanejadas.reduce((s,o)=>s+o.progresso,0)/linhasPlanejadas.length):0;
  const planejadoGeral=linhasPlanejadas.length?Math.round(linhasPlanejadas.reduce((s,o)=>s+o.planejado,0)/linhasPlanejadas.length):0;
  const contagem=placar.resumo?.contagem;
  const emOperacaoTotal=linhas.filter(l=>emOperacao(l.obra)).length,pausadasTotal=linhas.length-emOperacaoTotal;
  const obrasAtencao=contagem?contagem.atencao+contagem.critico:linhas.filter(o=>o.severidade>=2).length;
  const obrasCriticas=contagem?contagem.critico:linhas.filter(o=>o.severidade===3).length;

  useEffect(()=>{const t=window.setInterval(()=>setAgora(new Date()),1000);return()=>window.clearInterval(t);},[]);
  const rotacaoAtiva=visaoAtual==="panorama"&&!rotacaoPausada;
  useEffect(()=>{if(!rotacaoAtiva||totalPaginas<2)return;const t=window.setInterval(()=>setPagina(p=>(p+1)%totalPaginas),12000);return()=>window.clearInterval(t);},[rotacaoAtiva,totalPaginas]);
  useEffect(()=>{if(!rotacaoAtiva)return;const t=window.setInterval(()=>setCicloImagem(c=>c+1),7800);return()=>window.clearInterval(t);},[rotacaoAtiva]);
  useEffect(()=>setPagina(p=>Math.min(p,totalPaginas-1)),[totalPaginas]);
  // Teclado ou controle da TV: setas trocam a página e espaço pausa, fora de botões e campos.
  useEffect(()=>{
    if(visaoAtual!=="panorama"||!temRotacao)return;
    const aoTeclar=event=>{
      if(event.ctrlKey||event.altKey||event.metaKey||event.target.closest?.("button,a,input,select,textarea,[role=tab],[role=dialog]"))return;
      const passo={ArrowRight:1,ArrowLeft:-1}[event.key];
      if(passo)setPagina(p=>(p+passo+totalPaginas)%totalPaginas);
      else if(event.key===" "){event.preventDefault();setRotacaoPausada(value=>!value);}
    };
    window.addEventListener("keydown",aoTeclar);
    return()=>window.removeEventListener("keydown",aoTeclar);
  },[visaoAtual,temRotacao,totalPaginas]);
  useEffect(()=>{if(!onAtualizar)return undefined;const t=window.setInterval(()=>onAtualizar(),90000);return()=>window.clearInterval(t);},[onAtualizar]);
  useEffect(()=>{const fn=()=>setTelaCheia(document.fullscreenElement===raizRef.current);document.addEventListener("fullscreenchange",fn);return()=>document.removeEventListener("fullscreenchange",fn);},[]);
  const alternarTelaCheia=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await raizRef.current.requestFullscreen();setFalhaTela(false);}catch{setFalhaTela(true);}};

  const resumo=[
    {rotulo:"Obras em operação",valor:emOperacaoTotal,detalhe:pausadasTotal?`carteira ativa · ${contar(pausadasTotal,"pausada fora da conta","pausadas fora da conta")}`:"carteira ativa"},
    {rotulo:"Avanço executado",valor:linhasPlanejadas.length?`${progressoGeral}%`:"—",detalhe:linhasPlanejadas.length?`${linhasPlanejadas.length<linhas.length?`${linhasPlanejadas.length} de ${contar(linhas.length,"obra","obras")} com cronograma · `:""}previsto ${planejadoGeral}% · ${progressoGeral===planejadoGeral?"no previsto":`${contar(Math.abs(progressoGeral-planejadoGeral),"ponto","pontos")} ${progressoGeral>planejadoGeral?"acima":"abaixo"}`}`:"sem cronograma",tom:linhasPlanejadas.length>0&&progressoGeral<planejadoGeral?"warning":undefined},
    {rotulo:"Pendências de hoje",valor:pendenciasPainel.total,detalhe:pendenciasPainel.total?contar(pendenciasPainel.criticas,"crítica","críticas"):"nada pendente no seu acesso",tomDetalhe:pendenciasPainel.criticas?"critical":undefined},
    {rotulo:"Obras em atenção",valor:obrasAtencao,detalhe:obrasCriticas?contar(obrasCriticas,"crítica","críticas"):"critério do Placar das obras",tom:obrasAtencao?"warning":undefined,tomDetalhe:obrasCriticas?"critical":undefined},
  ];

  return <div ref={raizRef} className="anim arcd-tv" data-fullscreen={telaCheia||undefined} style={{background:`radial-gradient(circle at 78% 8%,${tvMix("--mrc-gold",13)},transparent 26%),linear-gradient(142deg,var(--arcd-tv-canvas),var(--arcd-tv-panel) 62%,var(--arcd-tv-canvas))`,color:tvColors.surface}}>
    <header className="arcd-tv-header">
      <div><h1>{visao==="equipe"&&podeVerEquipe?"Equipe nas obras":"Panorama executivo das obras"}</h1><p className="arcd-tv-subtitle">{visao==="equipe"&&podeVerEquipe?"Equipe por obra e registros recebidos do ponto":"Avanço, campo, qualidade, compras e prazos de cada obra"}</p>
        <WorkScopeNote id="tv-escopo" {...(currentUser?.obraId?companyScope(currentUser,data.obras):{kind:"recorte",name:UI_TEXT.workScope.activeWorks})}/></div>
      <div className="arcd-tv-clock"><div><p className="arcd-tv-clock__time">{agora.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</p><p className="arcd-tv-clock__date">{agora.toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"short"})}</p></div><Btn v="secondary" size="sm" onClick={alternarTelaCheia} ariaLabel={telaCheiaLabel}>{telaCheia?<Minimize size={16} aria-hidden="true"/>:<Maximize size={16} aria-hidden="true"/>} {telaCheia?"Sair da tela cheia":"Tela cheia"}</Btn></div>
    </header>

    <Tabs className="arcd-tv-content" value={visaoAtual} onValueChange={setVisao}><TabsList className="arcd-tv-visoes" aria-label="Visão do Modo TV"><TabsTrigger value="panorama">Panorama executivo</TabsTrigger>{podeVerEquipe&&<TabsTrigger value="equipe">Equipe nas obras</TabsTrigger>}</TabsList>
    <TabsContent value="panorama" className="arcd-tv-panel-content" hidden={visaoAtual!=="panorama"}>
    {temRotacao&&<div className="arcd-tv-pagination" role="group" aria-label="Navegação do panorama">
      {/* Estado visível antes do botão: o rótulo "Retomar rotação" sozinho não dizia que estava pausada. */}
      <span className="arcd-tv-rotation-state" role="status" data-paused={rotacaoPausada||undefined}>{rotacaoPausada?"Rotação pausada":totalPaginas>1?"Rotação ligada · troca de página a cada 12 s":"Rotação ligada"}</span>
      <Btn v="secondary" size="sm" onClick={()=>setRotacaoPausada(value=>!value)}>{rotacaoPausada?"Retomar rotação":"Pausar rotação"}</Btn>
      {isDesktop&&<span>Espaço pausa{totalPaginas>1&&" · setas trocam a página"}</span>}
      {totalPaginas>1&&<>
        <Btn v="secondary" size="sm" iconOnly ariaLabel="Página anterior" onClick={()=>setPagina(p=>(p-1+totalPaginas)%totalPaginas)}><Ic n="chevL"/></Btn>
        <span>Página {Math.min(pagina+1,totalPaginas)} de {totalPaginas}</span>
        <Btn v="secondary" size="sm" iconOnly ariaLabel="Próxima página" onClick={()=>setPagina(p=>(p+1)%totalPaginas)}><Ic n="chevR"/></Btn>
      </>}
    </div>}
    <section aria-label="Resumo do panorama" aria-describedby="tv-escopo" className="arcd-tv-summary">{resumo.map(k=><div key={k.rotulo} data-tone={k.tom}><p>{k.rotulo}</p><p data-testid={`tv-${k.rotulo}`}>{k.valor}</p><p data-tone={k.tomDetalhe}>{k.detalhe}</p></div>)}</section>

    <section className="arcd-tv-grid">
      {visiveis.map((item,cardIndex)=>{const indiceImagem=item.imagens.length?(cicloImagem+cardIndex)%item.imagens.length:0;return <DesktopTVWork key={item.obra.id} item={item} photo={item.imagens[indiceImagem]}/>;})}
      {!visiveis.length&&<div className="arcd-tv-empty">Nenhuma obra ativa para exibir. Cadastre ou reative uma obra em Obras e ela aparece aqui.</div>}
    </section>

    <footer className="arcd-tv-footer">
      <span role="status" data-tone={minutosParado>=5?"warning":undefined}>{minutosParado>=5&&`Sem atualizar há ${contar(minutosParado,"minuto","minutos")}: confira a internet desta tela. `}{falhaTela&&"Este navegador não abriu a tela cheia; tente a tecla F11. "}</span>
      Última sincronização · {ultimaSync?ultimaSync.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"aguardando"}. O avanço é a média simples das atividades do cronograma e pode diferir do Placar das obras.
    </footer>
    </TabsContent>
    {podeVerEquipe&&<TabsContent value="equipe" className="arcd-tv-panel-content"><Suspense fallback={<LoadingState label="equipe"/>}><EquipeObrasTV /></Suspense></TabsContent>}
    </Tabs>
  </div>;
}
