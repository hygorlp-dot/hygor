import { useState } from "react";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { Button as StandardButton } from "../../components/ui/button.jsx";
import { Badge, Btn, Ic, Inp, PageHero, Sel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { uid } from "../../legacy/format.js";
import { contar } from "../../design-system/copy.js";
import { EmptyState } from "../../design-system/patterns/FeedbackState.jsx";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import { orcamentoDaObra } from "../../domains/planejamento/legacy-engine.js";

const criteriosQualidade=(tipo,nome="")=>{
  const n=String(nome).toUpperCase();
  if(tipo==="fvm")return [
    ["Identificação, fabricante, lote e validade","Conferência documental"],["Quantidade e unidade recebidas","Contagem/medição"],["Integridade, embalagem e ausência de avarias","Inspeção visual"],["Dimensões e características especificadas","Medição/amostragem"],["Certificado, laudo, PSQ/SBAC ou relatório de ensaio aplicável","Análise documental"],["Condições de transporte e armazenamento","Inspeção visual"],["Rastreabilidade com pedido, nota fiscal e local de uso","Conferência documental"],
  ];
  const base=[["Projeto e revisão liberados para execução","Conferência documental"],["Materiais liberados por FVM e disponíveis","Rastreabilidade"],["Equipe orientada e procedimento executivo disponível","Entrevista/registro"],["Locação, alinhamento, nível, prumo e dimensões","Medição"],["Interfaces com serviços anteriores e posteriores","Inspeção visual"],["Acabamento, limpeza e proteção do serviço","Inspeção visual"],["Registros de ensaios e controle tecnológico aplicáveis","Análise documental"]];
  if(/FUNDA|ESTRUT|CONCRE|ARMA/.test(n))base.push(["Armadura, cobrimento, formas, embutidos e concreto conforme projeto","Inspeção antes/durante concretagem"],["Rastreabilidade do concreto, corpos de prova e cura","Registro/ensaio"]);
  if(/IMPERM/.test(n))base.push(["Preparação da base, caimentos, ralos, rodapés e arremates","Medição/visual"],["Teste de estanqueidade registrado antes da proteção","Ensaio"]);
  if(/ALVEN|VEDA/.test(n))base.push(["Amarração, juntas, vergas, contravergas e encunhamento","Medição/visual"]);
  if(/EL[EÉ]TR|HIDR|SANIT|G[AÁ]S|CLIM/.test(n))base.push(["Traçado, diâmetros/seções, suportes, identificação e interferências","Medição/visual"],["Ensaios funcionais, pressão, estanqueidade ou continuidade aplicáveis","Ensaio"]);
  if(/REVEST|PISO|PINT|FORRO/.test(n))base.push(["Base preparada, planeza, espessura, paginação, juntas e tonalidade","Medição/visual"]);
  if(/ESQUAD|VIDRO/.test(n))base.push(["Vãos, fixações, vedação, ferragens e funcionamento","Medição/teste funcional"]);
  return base;
};

export function SegurancaObra({data,showToast,currentUser,obraIdFixo="",dispatchCommand=null}){
  const atividades=(data.scheduleActivities||[]).filter(item=>String(item.obraId||obraIdFixo)===String(obraIdFixo));
  const aprs=(data.jobRiskAnalyses||[]).filter(item=>item.obraId===obraIdFixo);
  const permits=(data.workPermits||[]).filter(item=>item.obraId===obraIdFixo);
  const dataHoje=new Date().toISOString().slice(0,10);
  const [apr,setApr]=useState({activityId:"",riscos:"",controles:""});
  const [pt,setPt]=useState({activityId:"",validFrom:dataHoje,validUntil:dataHoje});
  const enviar=async (factory,fallback)=>{
    if(!dispatchCommand){showToast?.("Esta operação exige conexão com o servidor.","error");return null;}
    const result=await dispatchCommand(factory);
    if(!result?.ok)showToast?.(result?.reason||fallback,"error");
    return result;
  };
  const salvarApr=async status=>{
    if(!apr.activityId){showToast?.("Selecione a atividade da APR.","error");return;}
    const riscos=apr.riscos.split("\n").map(item=>item.trim()).filter(Boolean),controles=apr.controles.split("\n").map(item=>item.trim()).filter(Boolean);
    const result=await enviar(()=>({type:OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED,idempotencyKey:`apr-${uid()}`,expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{analysis:{id:uid(),obraId:obraIdFixo,activityId:apr.activityId,status,risks:riscos,controls:controles}}}),"Não foi possível salvar a APR.");
    if(result?.ok){setApr({activityId:"",riscos:"",controles:""});showToast?.(status==="aprovada"?"APR aprovada.":"APR salva como rascunho.");}
  };
  const liberarPt=async()=>{
    if(!pt.activityId){showToast?.("Selecione a atividade da permissão.","error");return;}
    const result=await enviar(()=>({type:OPERATIONAL_COMMAND.SAFETY_WORK_PERMIT_SAVED,idempotencyKey:`pt-${uid()}`,expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{permit:{id:uid(),obraId:obraIdFixo,activityId:pt.activityId,status:"liberada",validFrom:pt.validFrom,validUntil:pt.validUntil}}}),"Não foi possível liberar a permissão.");
    if(result?.ok){setPt({activityId:"",validFrom:dataHoje,validUntil:dataHoje});showToast?.("Permissão de trabalho liberada.");}
  };
  const atividadeNome=id=>(atividades.find(item=>item.id===id)?.nome||atividades.find(item=>item.id===id)?.descricao||id||"Atividade não identificada");
  const activityOptions=[{v:"",l:"Selecione"},...atividades.map(item=>({v:item.id,l:item.nome||item.descricao||item.id}))];
  return <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}><PageHero eyebrow="Engenharia de campo" title="Segurança operacional" description="APR e Permissão de Trabalho que liberam atividades críticas de forma auditável."/><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:"var(--arcd-space-2)"}}><div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Nova APR</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>A aprovação exige risco e controle definidos.</p><div style={{marginTop:"var(--arcd-space-2)",display:"grid",gap:"var(--arcd-space-2)"}}><Sel label="Atividade" value={apr.activityId} onChange={value=>setApr(form=>({...form,activityId:value}))} options={activityOptions}/><Inp label="Riscos (um por linha)" multiline value={apr.riscos} onChange={value=>setApr(form=>({...form,riscos:value}))} placeholder="Queda de altura"/><Inp label="Controles (um por linha)" multiline value={apr.controles} onChange={value=>setApr(form=>({...form,controles:value}))} placeholder="Linha de vida inspecionada"/><div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="ghost" full onClick={()=>salvarApr("rascunho")}>Salvar rascunho</Btn><Btn full onClick={()=>salvarApr("aprovada")}>Aprovar APR</Btn></div></div></div><div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Permissão de trabalho</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Só é liberada quando houver APR aprovada para a atividade.</p><div style={{marginTop:"var(--arcd-space-2)",display:"grid",gap:"var(--arcd-space-2)"}}><Sel label="Atividade" value={pt.activityId} onChange={value=>setPt(form=>({...form,activityId:value}))} options={activityOptions}/><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Inp label="Início" type="date" value={pt.validFrom} onChange={value=>setPt(form=>({...form,validFrom:value}))}/><Inp label="Fim" type="date" value={pt.validUntil} onChange={value=>setPt(form=>({...form,validUntil:value}))}/></div><Btn full onClick={liberarPt}>Liberar permissão</Btn></div></div></div><div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}><div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Liberadores de atividades críticas</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>O avanço físico será bloqueado até APR aprovada e PT liberada.</p></div><Badge color={C.green}>{contar(permits.filter(item=>item.status==="liberada").length,"PT liberada","PTs liberadas")}</Badge></div>{[...new Set([...aprs.map(item=>item.activityId),...permits.map(item=>item.activityId)])].map(activityId=>{const aprAtiva=aprs.find(item=>item.activityId===activityId&&item.status==="aprovada"),ptAtiva=permits.find(item=>item.activityId===activityId&&item.status==="liberada");const liberada=aprAtiva&&ptAtiva;return <div key={activityId} style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"center"}}><div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{atividadeNome(activityId)}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>APR {aprAtiva?"aprovada":"pendente"} · PT {ptAtiva?`${ptAtiva.validFrom} a ${ptAtiva.validUntil}`:"pendente"}</p></div><Badge color={liberada?C.green:C.orange}>{liberada?"LIBERADA":"PENDENTE"}</Badge></div>;})}{!aprs.length&&!permits.length&&<p style={{padding:"var(--arcd-space-4)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Ainda não há APR ou permissão registradas nesta obra.</p>}</div></div>;
}

export function Qualidade({data,showToast,currentUser,obraIdFixo="",dispatchCommand=null}){
  const obra=(data.obras||[]).find(item=>item.id===obraIdFixo);
  const orc=orcamentoDaObra(data,obraIdFixo);
  const regs=(data.qualidadeRegistros||[]).filter(item=>item.obraId===obraIdFixo);
  const usuarios=(data.usuarios||[]).filter(item=>item.active!==false);
  const [aberto,setAberto]=useState("");
  const [gerando,setGerando]=useState(false);
  const [rascunhos,setRascunhos]=useState({});
  const rascunho=id=>rascunhos[id]||{};
  const editarRascunho=(id,patch)=>setRascunhos(atual=>({...atual,[id]:{...(atual[id]||{}),...patch}}));
  const limparRascunho=id=>setRascunhos(atual=>{const proximo={...atual};delete proximo[id];return proximo;});
  const executar=async(factory,erro)=>{
    if(!dispatchCommand){showToast("A operação de qualidade exige conexão com o servidor.","error");return null;}
    const result=await dispatchCommand(factory);
    if(!result?.ok)showToast(result?.reason||erro,"error");
    return result;
  };
  const gerarPlano=async()=>{
    if(!orc){showToast("Vincule um orçamento à obra antes de gerar o plano da qualidade.","error");return;}
    setGerando(true);
    try{
      const existentes=new Set(regs.map(item=>`${item.tipo}|${item.etapaId||item.materialId||item.itemOrcamentoId||""}`));
      const responsavel=usuarios.find(item=>item.id===obra?.engineerId)||currentUser;
      const novos=[];
      const montar=(tipo,chave,titulo,extra={})=>({id:uid(),obraId:obraIdFixo,tipo,codigo:`${tipo.toUpperCase()}-${String(regs.length+novos.length+1).padStart(4,"0")}`,titulo,...extra,responsavelId:responsavel?.id||"",responsavel:responsavel?.nome||"",inspetorId:"",inspetor:"",local:"",lote:"",fornecedor:"",notaFiscal:"",normaProjeto:"Validar projeto, memorial, procedimento e normas aplicáveis",itens:criteriosQualidade(tipo,titulo).map(([criterio,metodo])=>({id:uid(),criterio,metodo,tolerancia:"Conforme projeto, memorial, procedimento e norma aplicável",status:"pendente",observacao:"",responsavelId:"",responsavel:"",verificadoEm:""})),evidencias:[],naoConformidade:null});
      (orc.etapas||[]).filter(item=>!item.parentId).forEach(item=>{if(!existentes.has(`fvs|${item.id}`))novos.push(montar("fvs",item.id,item.nome,{etapaId:item.id}));});
      const materialIds=new Set((data.pedidos||[]).filter(item=>item.obraId===obraIdFixo&&item.status!=="cancelado").flatMap(item=>(item.itens||[]).map(linha=>linha.materialId).filter(Boolean)));
      materialIds.forEach(id=>{const material=(data.materiais||[]).find(item=>item.id===id);if(material&&!existentes.has(`fvm|${id}`))novos.push(montar("fvm",id,material.descricao,{materialId:id}));});
      if(!novos.length){showToast("O plano de qualidade já está atualizado.");return;}
      const result=await executar(()=>({type:OPERATIONAL_COMMAND.QUALITY_PLAN_GENERATED,idempotencyKey:`plano-qualidade-${obraIdFixo}-${uid()}`,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{records:novos}}),"Não foi possível gerar o plano de qualidade.");
      if(result?.ok)showToast(`${contar(novos.length,"ficha enviada","fichas enviadas")} para o plano de qualidade.`);
    }finally{setGerando(false);}
  };
  const inspecionar=(ficha,item,result)=>executar(atual=>{const vigente=(atual.qualidadeRegistros||[]).find(registro=>registro.id===ficha.id);return {type:OPERATIONAL_COMMAND.QUALITY_ITEM_INSPECTED,idempotencyKey:`inspecao-qualidade-${ficha.id}-${item.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:ficha.id,itemId:item.id,result}};},"Não foi possível registrar a inspeção.");
  const salvarDetalhes=async ficha=>{
    const draft=rascunho(ficha.id);const patch={};
    if(draft.normaProjeto!==undefined)patch.normaProjeto=draft.normaProjeto;
    if(draft.responsavelId!==undefined)patch.responsavelId=draft.responsavelId;
    if(!Object.keys(patch).length)return;
    const result=await executar(atual=>{const vigente=(atual.qualidadeRegistros||[]).find(registro=>registro.id===ficha.id);return {type:OPERATIONAL_COMMAND.QUALITY_RECORD_DETAILS_UPDATED,idempotencyKey:`ficha-qualidade-${ficha.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:ficha.id,patch}};},"Não foi possível atualizar a ficha.");
    if(result?.ok){limparRascunho(ficha.id);showToast("Ficha de qualidade atualizada.");}
  };
  const resolverNC=async ficha=>{
    const draft=rascunho(ficha.id);const correctiveAction=String(draft.acao||"").trim();const effectiveness=String(draft.eficacia||"").trim();
    if(!correctiveAction||!effectiveness){showToast("Registre a ação corretiva e a verificação de eficácia.","error");return;}
    const result=await executar(atual=>{const vigente=(atual.qualidadeRegistros||[]).find(registro=>registro.id===ficha.id);return {type:OPERATIONAL_COMMAND.QUALITY_NONCONFORMITY_RESOLVED,idempotencyKey:`nc-qualidade-${ficha.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:ficha.id,correctiveAction,effectiveness}};},"Não foi possível encerrar a não conformidade.");
    if(result?.ok){limparRascunho(ficha.id);showToast("Não conformidade encerrada após reinspeção.");}
  };
  const liberar=async ficha=>{
    const result=await executar(atual=>{const vigente=(atual.qualidadeRegistros||[]).find(registro=>registro.id===ficha.id);return {type:OPERATIONAL_COMMAND.QUALITY_RECORD_RELEASED,idempotencyKey:`liberar-qualidade-${ficha.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:ficha.id}};},"Não foi possível liberar a ficha.");
    if(result?.ok)showToast("Ficha liberada para medição.");
  };
  const naoConformes=regs.filter(item=>item.status==="reprovada").length;
  return <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-box-gap)"}}>
    <PageHero
      headingLevel={2}
      title="Qualidade · FVS e FVM"
      description="Confira os critérios de serviço e material antes de liberar a ficha."
      actions={<Btn onClick={gerarPlano} disabled={gerando||!orc}><Ic n="plus"/> {gerando?"Gerando…":"Gerar/atualizar plano"}</Btn>}
      stats={[
        {label:"FVS",value:regs.filter(item=>item.tipo==="fvs").length},
        {label:"FVM",value:regs.filter(item=>item.tipo==="fvm").length},
        {label:"Liberadas",value:regs.filter(item=>item.status==="aprovada").length},
        {label:"Não conformes",value:naoConformes,color:naoConformes?C.red:undefined},
      ]}
    />
    {orc
      ? <ScopeNote title="Orçamento de controle para gerar fichas">V{orc.versionNumber||1} · {orc.nome||orc.codigo||"Orçamento sem nome"}</ScopeNote>
      : <Alert variant="warning" role="status"><AlertDescription>Para gerar o plano, confirme a versão de controle em Obras → Orçamento. As fichas já existentes continuam disponíveis.</AlertDescription></Alert>}
    {regs.map(ficha=>{const open=aberto===ficha.id;const feitos=(ficha.itens||[]).filter(item=>item.status!=="pendente").length;const draft=rascunho(ficha.id);return <div key={ficha.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid ${ficha.status==="reprovada"?"var(--arcd-danger-text)":"var(--arcd-border-default)"}`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}><StandardButton variant="secondary" aria-expanded={open} onClick={()=>setAberto(open?"":ficha.id)} className="w-full justify-between text-left"><div><b style={{fontSize:"var(--arcd-type-label)",color:ficha.tipo==="fvs"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{ficha.codigo} · {ficha.tipo.toUpperCase()}</b><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{ficha.titulo}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Responsável: {ficha.responsavel||"Não definido"} · {feitos}/{(ficha.itens||[]).length} critérios</p></div><Badge color={ficha.status==="aprovada"?C.green:ficha.status==="reprovada"?C.red:C.orange}>{ficha.status}</Badge></StandardButton>{open&&<div style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",padding:"var(--arcd-space-2)"}}><Sel label="Responsável pela execução/correção" value={draft.responsavelId??ficha.responsavelId} onChange={value=>editarRascunho(ficha.id,{responsavelId:value})} options={[{v:"",l:"Selecione"},...usuarios.map(user=>({v:user.id,l:user.nome}))]}/><Inp label="Referência técnica (projeto, memorial, procedimento, norma)" value={draft.normaProjeto??ficha.normaProjeto} onChange={value=>editarRascunho(ficha.id,{normaProjeto:value})}/><Btn size="sm" v="ghost" style={{marginTop:"var(--arcd-space-2)"}} onClick={()=>salvarDetalhes(ficha)}>Salvar referência</Btn><div style={{marginTop:"var(--arcd-space-2)"}}>{(ficha.itens||[]).map(item=><div key={item.id} style={{padding:"var(--arcd-space-2) var(--arcd-space-0)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{item.criterio}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{item.metodo} · {item.tolerancia}</p><div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-1)",flexWrap:"wrap"}}>{[["conforme","Conforme"],["nao_conforme","Não conforme"],["nao_aplicavel","N/A"]].map(([status,label])=><StandardButton variant={status==="nao_conforme"?"destructive":"secondary"} key={status} onClick={()=>inspecionar(ficha,item,status)} disabled={ficha.status==="aprovada"}>{label}</StandardButton>)}</div>{item.verificadoEm&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{item.responsavel} · {new Date(item.verificadoEm).toLocaleString("pt-BR")}</p>}</div>)}</div>{ficha.naoConformidade&&ficha.naoConformidade.status!=="encerrada"&&<div style={{background:"color-mix(in srgb, var(--arcd-danger-text) 3%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-danger-text) 33%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-danger-text)"}}>Não conformidade</p><Inp label="Ação corretiva" value={draft.acao??""} onChange={value=>editarRascunho(ficha.id,{acao:value})} multiline/><Inp label="Verificação de eficácia" value={draft.eficacia??""} onChange={value=>editarRascunho(ficha.id,{eficacia:value})} multiline/><Btn size="sm" v="success" onClick={()=>resolverNC(ficha)}>Encerrar NC após reinspeção</Btn></div>}<Btn full style={{marginTop:"var(--arcd-space-2)"}} onClick={()=>liberar(ficha)} disabled={ficha.status==="aprovada"}>Liberar ficha</Btn></div>}</div>;})}{!regs.length&&<EmptyState title="Nenhuma ficha de qualidade" description={orc?"Gere o plano para criar fichas de serviço por etapa e fichas de material a partir dos pedidos da obra.":undefined}/>}</div>;
}
