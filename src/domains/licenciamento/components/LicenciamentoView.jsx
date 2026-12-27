import { contar, UI_TEXT } from "../../../design-system/copy.js";
import {openReportPreview} from '../../../reports/report-preview.js';
import {FilePicker} from '../../../design-system/patterns/FilePicker.jsx';
import {Badge} from "../../../design-system/primitives/Badge.jsx";
import {EmptyState} from '../../../design-system/patterns/FeedbackState.jsx';
import {Button as StandardButton} from '../../../components/ui/button.jsx';
import {Alert, AlertDescription} from '../../../components/ui/alert.jsx';
import {FilterBar} from '../../../design-system/patterns/FilterBar.jsx';
import {TaskDisclosure} from "../../../design-system/patterns/TaskDisclosure.jsx";
import {ChoiceControl} from '../../../design-system/primitives/ChoiceControl.jsx';
import {SelectControl} from '../../../design-system/primitives/Select.jsx';
// ===================================================================
// LicenciamentoView — tela de Licenciamento e liberação de obra,
// extraída de src/LegacyApp.jsx em 2026-08-26 (Onda 7 do raio-X). Mesmo
// padrão já usado para Diário de Obra/Estoque/Compras/Orçamento/
// Terceirizados/Equipamentos/RH: mesmo corpo, mesma lógica, verbatim.
// O catálogo de licenças (LICENCAS, LIC_STATUS etc.) veio junto - seu
// único consumidor era esta tela. LIC_SIMPLIFICADA_PRE/DOCS e
// CONDOMINIOS_PADRAO ficaram em LegacyApp.jsx porque também alimentam a
// criação padrão de uma obra nova, fora do escopo desta tela.
// ===================================================================

import { useEffect, useMemo, useRef, useState } from "react";
import { confirmar } from "../../../design-system/confirmacao.js";
import { useEnvioUnico } from "../../../hooks/useEnvioUnico.js";
import { useSyncedWorkObra } from "../../../features/workflow/work-context.js";
import { useWorkspaceState } from "../../../navigation/workspace-session.jsx";
import "./licenciamento.css";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { enviarArquivoOneDriveEmPartes } from "../../../api";
import {Btn, Ic, Inp, Modal, PageHero, Sel} from "../../../legacy/ui.jsx";
import {LICENCAS, LIC_STATUS, LIC_TERRAS_ALPHA_VERIFICACAO, licStatusInfo, licencaPorId, preRequisitosOk, progressoChecklist} from "../legacy-checklists.js";
import {escapeHtml, fmtDate, today, uid} from "../../../legacy/format.js";
import {chaveDaTentativa} from "../../../lib/tentativa.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { LICENSING_UPLOAD_MAX_BYTES, LICENSING_UPLOAD_MAX_MB } from "../../../onedrive-upload-policy.js";
const CAIXA={background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"};
const SECOES={className:"licensing-box",style:{...CAIXA,paddingBlock:0}};
const ROTULO={display:"grid",gap:"var(--arcd-space-half)",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"};
// Mesma janela de 30 dias do aviso no painel. Só lê a data que já está no checklist.
const avisoValidade=validade=>{
  if(!validade)return "";
  const dias=Math.round((Date.parse(`${validade}T12:00:00Z`)-Date.parse(`${today()}T12:00:00Z`))/86400000);
  return dias<0?`Vencida em ${fmtDate(validade)}`:!dias?"Vence hoje":dias<=30?`Vence em ${contar(dias,"dia","dias")}`:"";
};
const pct0=v=>`${Math.round(Number(v)||0).toLocaleString("pt-BR")}%`;

// Grava ao sair do campo, não a cada tecla. Se a tela ou a obra mudar antes disso,
// a última edição é gravada ao desmontar; se a gravação falhar, o texto continua aqui.
function CampoAoSair({value,onSave,...props}){
  const [texto,setTexto]=useState(null);
  const [falhou,setFalhou]=useState(false);
  const campo=useRef({texto:null,enviado:null});
  Object.assign(campo.current,{salvo:value||"",onSave});
  const digitar=v=>{campo.current.texto=v;setTexto(v);};
  const gravar=async()=>{
    const c=campo.current,novo=c.texto;
    if(novo===null||novo===c.enviado)return;
    if(novo===c.salvo&&c.enviado===null){digitar(null);setFalhou(false);return;}
    c.enviado=novo;
    let ok=false;
    try{ok=await c.onSave(novo);}finally{if(c.enviado===novo)c.enviado=null;}
    setFalhou(!ok);
    if(ok&&c.texto===novo)digitar(null);
  };
  useEffect(()=>{
    const avisar=e=>{if(campo.current.texto!==null)e.preventDefault();};
    window.addEventListener("beforeunload",avisar);
    return()=>{window.removeEventListener("beforeunload",avisar);gravar();};
  },[]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div onBlur={gravar}><Inp {...props} value={texto??value} onChange={digitar} error={falhou?"Não foi salvo. Entre no campo e saia dele para tentar de novo.":""}/></div>;
}

export default function Licenciamento({ data, showToast, obraIdFixo="", currentUser=null, dispatchCommand=null }) {
  const { formGrid, isMobile } = useBreakpoint();
  const [obraSel,setObraSel]=useState(obraIdFixo);
  const [itemModal,setItemModal]=useState(null);
  const [responsavelLote,setResponsavelLote]=useState("");
  const [gravandoLote,setGravandoLote]=useState(false);
  const [filtro,setFiltro]=useWorkspaceState("licenca","filtro","todos",obraIdFixo);
  const [busca,setBusca]=useWorkspaceState("licenca","busca","",obraIdFixo);
  const [avisoSalvo,setAviso]=useState(null);
  const [salvoAs,setSalvoAs]=useState("");
  const [gravandoItem,gravarItem]=useEnvioUnico();
  const [anexandoId,setAnexandoId]=useState("");
  const [gestaoCondo,setGestaoCondo]=useState(false);
  const condoVazio={id:"",nome:"",cidade:"",uf:"PE",cep:"",endereco:"",contato:"",telefone:"",email:"",checklistTipo:"generico",atendimento:"",observacoes:"",ativo:true};
  const [condForm,setCondForm]=useState(condoVazio),[condErro,setCondErro]=useState("");
  // O id do condomínio novo vale até salvar ou limpar: repetir depois de uma resposta perdida reenvia o mesmo id e a mesma chave.
  // Se esse id já está em Cadastrados e os campos mudaram, é outro condomínio e ganha id novo (não sobrescreve o gravado).
  const tentativa=useRef(null),novoCondo=useRef(null);
  const limparCondo=()=>{novoCondo.current=null;setCondForm(condoVazio);};
  const condominios=(data.condominios||[]).filter(x=>x.ativo!==false);
  const obrasAtivas=(data.obras||[]).filter(o=>o.status!=="done");
  const obraId=obraIdFixo||obraSel||obrasAtivas[0]?.id||(data.obras||[])[0]?.id||"";
  // Trocar de obra encerra o aviso: Desfazer nunca grava em outra obra.
  const aviso=avisoSalvo?.obraId===obraId?avisoSalvo:null;
  useSyncedWorkObra(obraId,setObraSel,{allowedIds:(data.obras||[]).map(o=>o.id),fixed:obraIdFixo});
  const obra=(data.obras||[]).find(o=>o.id===obraId);
  const condominio=condominios.find(x=>x.id===obra?.condominioId);
  const tipoSugerido=condominio?.checklistTipo==="terras_alpha_caruaru"?"terras_alpha_caruaru":"simplificada";
  const check=(data.licencas||[]).find(l=>l.obraId===obraId)||{id:"",obraId,tipo:tipoSugerido,pre:{},itens:{},verificacao:{},modoAprovacao:"nova",protocolo:"",dataProtocolo:"",dataEmissao:"",validade:"",numeroAprovacao:"",dataAprovacao:"",observacoes:""};
  const lic=licencaPorId(check.tipo);
  const prog=progressoChecklist(check,lic.docs);
  const validade=avisoValidade(check.validade);
  const pre=preRequisitosOk(check,lic.pre);
  // No computador os blocos já preenchidos abrem recolhidos; marcar um item não os fecha na mão de quem usa.
  const abrirProtocolo=useMemo(()=>prog.pronto||!!check.protocolo,[obraId]),abrirCondicoes=useMemo(()=>!pre.ok,[obraId,check.tipo]);
  const grupos=[...new Set(lic.docs.map(d=>d.grupo||"Outros"))];
  const verificacoes=check.tipo==="terras_alpha_caruaru"?LIC_TERRAS_ALPHA_VERIFICACAO:[];
  const verificado=id=>!!check.verificacao?.[id]?.ok,verificadas=verificacoes.filter(v=>verificado(v.id)).length;
  // Etapa atual: a seguinte à última que já tem registro. Só leitura, nada é gravado.
  const etapas=[["Documentação",prog.pronto],...(verificacoes.length?[["Aprovação do condomínio",verificado("condominio_aprovado")],["Prefeitura",verificado("prefeitura_aprovada")],["Liberação",verificado("liberacao_emitida")]]:[["Protocolo",!!check.protocolo],["Emissão",!!check.dataEmissao]])];
  const etapaAtual=etapas.reduce((n,[,feita],i)=>feita?i+1:n,0);
  const usuariosAtivos=(data.usuarios||[]).filter(u=>u.active!==false&&u.ativo!==false);
  const editar=d=>setItemModal({docId:d.id,nome:d.nome,...check.itens?.[d.id]});

  // `obra` leva campos da obra que o servidor aplica junto com o checklist
  // (workspace do OneDrive, obraCondominioId) - a tela não regrava `obras`.
  // `mudanca` pode ser função do checklist vigente: duas gravações seguidas não se desfazem.
  const salvar=async(mudanca,obra={})=>{
    if(!dispatchCommand){showToast?.("O checklist de licenciamento exige conexão com o servidor.","error");return false;}
    const result=await dispatchCommand(atual=>{
      const vigente=(atual.licencas||[]).find(l=>l.obraId===obraId),base=vigente||check;
      return {
        type:OPERATIONAL_COMMAND.LICENSE_CHECKLIST_SAVED,
        idempotencyKey:`licenca-${obraId}-${uid()}`,
        expectedVersion:Number(vigente?.version||0),
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{license:{...base,...(typeof mudanca==="function"?mudanca(base):mudanca),id:vigente?.id||check.id||uid(),obraId},...obra},
      };
    });
    if(!result?.ok){showToast?.(result?.reason||"Não foi possível salvar o checklist de licenciamento.","error");return false;}
    setSalvoAs(new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}));
    return true;
  };
  const setItem=(docId,campos,obra={})=>salvar(base=>{const item=base.itens?.[docId]||{};return {itens:{...base.itens,[docId]:{...item,...(typeof campos==="function"?campos(item):campos)}}};},obra);
  // O resultado aparece na linha do documento: falha com nova tentativa, situação trocada com Desfazer.
  // O botão só aparece enquanto o documento está como o aviso o deixou: não passa por cima de mudança posterior.
  const retrato=({status="pendente",data="",responsavelId=""}={})=>JSON.stringify([status,data,responsavelId]);
  const gravarNaLinha=async(id,campos,anterior)=>{
    setAviso(null);
    const antes=check.itens?.[id];
    const ok=await setItem(id,campos);
    if(!ok)setAviso({obraId,id,texto:"Não foi salvo.",acao:"Tentar de novo",campos,anterior,retrato:retrato(antes)});
    else if(anterior)setAviso({obraId,id,texto:"Situação alterada.",acao:"Desfazer",campos:anterior,retrato:retrato({...antes,...campos})});
  };
  const definirStatus=(docId,status)=>{const {status:antes="pendente",data=""}=check.itens?.[docId]||{};gravarNaLinha(docId,{status,data:["entregue","aprovado"].includes(status)?today():""},{status:antes,data});};
  const semResponsavel=lic.docs.filter(d=>{const est=check.itens?.[d.id]||{};return est.status!=="na"&&!est.responsavelId;});
  const termo=busca.trim().toLocaleLowerCase("pt-BR"),filtrando=filtro!=="todos"||!!termo;
  // O documento com aviso continua à vista mesmo que a nova situação o tire do filtro.
  const docsVisiveis=g=>lic.docs.filter(d=>(d.grupo||"Outros")===g&&d.nome.toLocaleLowerCase("pt-BR").includes(termo)&&(filtro==="todos"||d.id===aviso?.id||(filtro==="pendentes"?(check.itens?.[d.id]?.status||"pendente")==="pendente":semResponsavel.includes(d))));
  // Só troca quem ainda está como a pessoa viu: Aplicar e Desfazer não passam por cima de mudança posterior.
  const trocarResponsavel=async(docs,de,para)=>{let trocados=[];const ok=await salvar(base=>{const itens={...base.itens};trocados=docs.filter(d=>(itens[d.id]?.responsavelId||"")===de);trocados.forEach(d=>{itens[d.id]={...itens[d.id],responsavelId:para};});return {itens};});return ok&&trocados;};
  // A escolha só é limpa depois que a gravação confirma; se falhar, fica para tentar de novo.
  const aplicarResponsavelLote=async()=>{if(!responsavelLote||!semResponsavel.length||gravandoLote)return;setGravandoLote(true);setAviso(null);try{const trocados=await trocarResponsavel(semResponsavel,"",responsavelLote);if(trocados){setAviso({obraId,lote:trocados,para:responsavelLote});setResponsavelLote("");}}finally{setGravandoLote(false);}};

  // A lista troca, mas nada é apagado: as marcações ficam guardadas no checklist da obra.
  const confirmarTroca=tipo=>tipo===check.tipo||!Object.keys(check.itens||{}).length||confirmar({title:`Trocar o procedimento para ${licencaPorId(tipo).nome}?`,description:"A lista de documentos muda. O que já foi preenchido na lista atual continua guardado e volta se você retornar a ela.",confirmLabel:"Trocar procedimento"});
  const vincularCondominio=async id=>{
    const condo=condominios.find(x=>x.id===id);
    const tipo=condo?.checklistTipo==="terras_alpha_caruaru"?"terras_alpha_caruaru":"simplificada";
    if(!await confirmarTroca(tipo))return;
    if(!await salvar({tipo},{obraCondominioId:id||""}))return;
    showToast?.(condo?`${condo.nome} vinculado à obra.`:"Obra marcada como fora de condomínio.");
  };

  const salvarCondominio=()=>gravarItem("condominio",async()=>{
    if(!condForm.nome.trim()){setCondErro("Informe o nome do condomínio.");requestAnimationFrame(()=>document.querySelector('[role="dialog"] [aria-invalid="true"]')?.focus());return;}
    if(!dispatchCommand){showToast?.("O cadastro de condomínio exige conexão com o servidor.","error");return;}
    const campos=JSON.stringify(condForm),guardado=novoCondo.current;
    if(guardado&&guardado.campos!==campos&&(data.condominios||[]).some(x=>x.id===guardado.id))novoCondo.current=null;
    const id=condForm.id||(novoCondo.current||={id:uid(),campos}).id;
    const result=await dispatchCommand(atual=>{
      const vigente=(atual.condominios||[]).find(x=>x.id===id);
      return {
        type:OPERATIONAL_COMMAND.CONDOMINIUM_SAVED,
        idempotencyKey:chaveDaTentativa(tentativa,`condominio-${id}`,condForm),
        expectedVersion:Number(vigente?.version||0),
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{condominium:{...vigente,...condForm,id,nome:condForm.nome.trim()}},
      };
    });
    if(!result?.ok){showToast?.(result?.reason||"Não foi possível salvar o condomínio.","error");return;}
    limparCondo();showToast?.("Condomínio salvo.");
  });

  // `enviado`: o arquivo já está no OneDrive e só falta registrar; repetir não envia outra cópia.
  const anexarDocumento=async(doc,file,grupo,enviado=null)=>{
    if(!file||!obra)return;
    if(file.size>LICENSING_UPLOAD_MAX_BYTES){setAviso({obraId,id:doc.id,texto:`${file.name} não foi anexado: o limite é ${LICENSING_UPLOAD_MAX_MB} MB.`});return;}
    setAviso(null);setAnexandoId(doc.id);
    try{
      if(!enviado){
      const resp=await enviarArquivoOneDriveEmPartes({file,obraName:obra.name,driveId:obra.oneDriveDriveId,folderId:obra.oneDriveFolderId,folders:obra.oneDriveFolders,category:"licenciamento",subfolder:`${lic.orgao}/${grupo}`});
      if(!resp.ok&&!resp.url)throw new Error(resp.error||"Falha no envio ao OneDrive.");
      enviado={workspace:resp.workspace,anexo:{id:resp.item?.id||uid(),nome:resp.item?.name||file.name,url:resp.url||resp.item?.webUrl||"",path:resp.path||"",tipo:file.type,tamanho:file.size,enviadoEm:new Date().toISOString()}};
      }
      const {anexo,workspace}=enviado;
      const salvo=await setItem(doc.id,item=>({documentos:[...(item.documentos||[]).filter(a=>a.id!==anexo.id),anexo],status:!item.status||item.status==="pendente"?"em_andamento":item.status}),workspace?{workspace}:{});
      if(!salvo)throw new Error("O arquivo foi enviado, mas não ficou registrado neste documento.");
      showToast?.("Documento anexado à etapa e salvo no OneDrive.");
    }catch(e){setAviso({obraId,id:doc.id,texto:e.message||"Não foi possível anexar o documento.",acao:"Tentar de novo",repetir:()=>anexarDocumento(doc,file,grupo,enviado)});}finally{setAnexandoId("");}
  };

  const removerAnexo=async(docId,anexo)=>{
    if(!await confirmar({title:`Remover ${anexo.nome||"o anexo"} do dossiê?`,description:"O arquivo continua guardado no OneDrive.",confirmLabel:"Remover do dossiê",tone:"danger"}))return;
    const semAnexo=item=>({documentos:(item.documentos||[]).filter(a=>a.id!==anexo.id)});
    if(await setItem(docId,semAnexo))setItemModal(m=>m&&m.docId===docId?{...m,...semAnexo(m)}:m);
  };
  // Os anexos ficam de fora: são gravados na hora de anexar ou remover.
  const salvarItem=async()=>{const {docId,nome:_nome,documentos:_documentos,falha:_falha,...est}=itemModal;if(await setItem(docId,est)){setItemModal(null);showToast?.("Etapa atualizada.");}else setItemModal(m=>m&&{...m,falha:true});};

  const gerarDossie=()=>{
    const link=a=>{try{return new URL(a.url,window.location.origin).href;}catch{return a.url||"";}};
    const blocos=grupos.map(g=>`<section><h2>${escapeHtml(g)}</h2>${lic.docs.filter(d=>(d.grupo||"Outros")===g).map(d=>{const est=check.itens?.[d.id]||{},si=licStatusInfo(est.status||"pendente"),docs=est.documentos||[];return `<article><div><b>${escapeHtml(d.nome)}</b><small>${escapeHtml(si.l)}${est.data?` · ${escapeHtml(fmtDate(est.data))}`:""}${est.obs?` · ${escapeHtml(est.obs)}`:""}</small></div><div class="links">${docs.length?docs.map((a,i)=>`<a href="${escapeHtml(link(a))}" target="_blank">${i+1}. ${escapeHtml(a.nome||"Documento")}</a>`).join(""):"<span>Sem anexo</span>"}</div></article>`;}).join("")}</section>`).join("");
    const verificacaoHtml=verificacoes.length?`<section><h2>Verificação e liberação</h2>${verificacoes.map(v=>`<article><div><b>${check.verificacao?.[v.id]?.ok?"✓":"○"} ${escapeHtml(v.nome)}</b><small>${check.verificacao?.[v.id]?.data?escapeHtml(fmtDate(check.verificacao[v.id].data)):""}</small></div></article>`).join("")}</section>`:"";
    const html=`<!doctype html><html><head><meta charset="utf-8"><title>Dossiê de licenciamento · ${escapeHtml(obra.name)}</title><style>:root{--ouro:#d4af37;--grafite:#121212;--areia:#f5f3ee;--cinza:#bfbfbf}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:var(--grafite);margin:0;background:#fff}header{padding:30px 36px;background:var(--grafite);color:#fff;border-bottom:6px solid var(--ouro)}header p{margin:5px 0;color:#ddd}main{padding:26px 36px}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:22px}.summary div{border:1px solid #ddd;padding:10px}.summary small,article small{display:block;color:#666;margin-top:4px}h1{margin:0;font-size:24px}h2{font-size:14px;text-transform:uppercase;letter-spacing:.8px;border-bottom:2px solid var(--ouro);padding-bottom:6px;margin-top:22px}article{display:grid;grid-template-columns:minmax(0,1fr) 38%;gap:18px;padding:10px 6px;border-bottom:1px solid #e6e2d9;font-size:11px}.links{display:flex;flex-direction:column;gap:3px}.links a{color:#0d47a1;text-decoration:none}.links span{color:#999}.print{position:fixed;right:16px;top:16px;border:0;background:var(--ouro);color:#111;padding:10px 14px;font-weight:bold;cursor:pointer}@media print{.print{display:none}article{break-inside:avoid}}@media(max-width:700px){.summary{grid-template-columns:1fr 1fr}article{grid-template-columns:1fr}}</style></head><body><button class="print" onclick="print()">Imprimir / salvar PDF</button><header><h1>Dossiê de licenciamento</h1><p>${escapeHtml(data.config?.companyName||"MARCELL")} · ${escapeHtml(obra.name)}</p><p>${escapeHtml(condominio?.nome||"Sem condomínio informado")}${obra.quadra||obra.lote?` · Quadra ${escapeHtml(obra.quadra||"-")} · Lote ${escapeHtml(obra.lote||"-")}`:""}</p></header><main><div class="summary"><div><b>${pct0(prog.pct)}</b><small>documentação</small></div><div><b>${prog.concluidos}/${prog.aplicaveis}</b><small>itens concluídos</small></div><div><b>${verificadas}/${verificacoes.length||"-"}</b><small>verificações</small></div><div><b>${escapeHtml(check.protocolo||"-")}</b><small>protocolo</small></div></div><p style="font-size:11px;color:#666">Gerado em ${escapeHtml(new Date().toLocaleString("pt-BR"))}. Os links abaixo dão acesso às evidências arquivadas no OneDrive conforme as permissões do usuário.</p>${blocos}${verificacaoHtml}</main></body></html>`;
    openReportPreview(html);
  };

  if(!obra)return <EmptyState title={UI_TEXT.feedback.workUnavailable} description="Cadastre uma obra para montar o checklist de licenciamento."/>;

  const obraControl=obraIdFixo?<Inp label="Obra" value={obra.name} onChange={()=>{}} disabled/>:(data.obras||[]).some(o=>o.status==="done")&&<Sel label="Obra" value={obraId} onChange={setObraSel} options={(data.obras||[]).map(o=>({v:o.id,l:o.name}))}/>;

  // Procedimento sem as condições de entrada: no computador o aviso fica junto do resumo; no celular entra
  // no bloco Condomínio e procedimento, cujo resumo mostra a contagem, para a lista de documentos continuar à vista.
  const avisoCondicoes=!pre.ok&&pre.total>0?`${lic.id==="simplificada"?"Rito simplificado":lic.nome} exige as ${contar(pre.total,"condição","condições")} · ${contar(pre.marcados,"confirmada","confirmadas")}`:"";
  const alertaCondicoes=avisoCondicoes&&<Alert variant="warning" role="status" aria-label="Condições de entrada pendentes"><AlertDescription><p><b>{avisoCondicoes}</b></p><p>Confira antes de protocolar.</p></AlertDescription></Alert>;
  const proximo=lic.docs.find(d=>(check.itens?.[d.id]?.status||"pendente")==="pendente");
  const rotulo={fontSize:"var(--arcd-type-label)",lineHeight:"var(--arcd-line-height-normal)"},apoio={...rotulo,color:"var(--arcd-text-secondary)"};
  const linha={display:"flex",alignItems:"flex-start",gap:"var(--arcd-space-2)",cursor:"pointer"},duas={display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"};
  const lista={display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"};
  return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero
      headingLevel={obraIdFixo?2:1}
      title="Licenciamento da obra"
      description={etapas.map(([nome],i)=><span key={nome} aria-current={i===etapaAtual?"step":undefined}>{i>0&&" → "}{i===etapaAtual?<b>{nome} (etapa atual)</b>:nome}</span>)}
      actions={<><Btn v="secondary" title="Relatório com a situação e os anexos de cada documento" onClick={gerarDossie}><Ic n="fileText"/> Gerar dossiê</Btn>{proximo&&<Btn onClick={()=>editar(proximo)}>{prog.concluidos?"Continuar no próximo pendente":"Começar pelo primeiro documento"}</Btn>}</>}
    />

    {obraControl}
    <div role="group" aria-label="Situação dos documentos" style={{...CAIXA,padding:"var(--arcd-box-padding)"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:"var(--arcd-space-1)"}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{prog.concluidos} de {prog.aplicaveis} documentos</p><b style={{fontSize:"var(--arcd-type-card-title)",color:prog.pronto?"var(--arcd-success-text)":"var(--arcd-text-primary)"}}>{pct0(prog.pct)} concluído</b></div>{validade&&<p><Badge tone={validade.startsWith("Vencida")?"danger":"warning"}>Licença: {validade.toLowerCase()}</Badge></p>}{salvoAs&&<p role="status">Salvo às {salvoAs}</p>}<div style={{height:8,background:"var(--arcd-border-default)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}><div style={{height:"100%",width:`${prog.pct}%`,background:"var(--arcd-text-secondary)"}}/></div><div style={{...apoio,display:"flex",gap:"var(--arcd-space-3)",marginTop:"var(--arcd-space-2)"}}><span>Pendentes <b>{prog.pendentes}</b></span><span>Aprovados <b>{prog.aprovados}</b></span><span>Anexos <b>{Object.values(check.itens||{}).reduce((s,x)=>s+(x.documentos?.length||0),0)}</b></span></div></div>

    {!isMobile&&alertaCondicoes}
    <div {...SECOES}>
      <TaskDisclosure key={obraId} summary={`Condomínio e procedimento · ${condominio?.nome||"sem condomínio informado"} · ${lic.nome}${isMobile&&avisoCondicoes?` · ${pre.marcados}/${pre.total} condições`:""}`}>
        {isMobile&&alertaCondicoes}
        <div style={duas}>
          <Sel label="Condomínio da obra" value={obra.condominioId||""} onChange={vincularCondominio} options={[{v:"",l:"Fora de condomínio / ainda não informado"},...condominios.map(c=>({v:c.id,l:`${c.nome}${c.cidade?` · ${c.cidade}/${c.uf}`:""}`}))]}/>
          <div style={{alignSelf:"end"}}><Btn v="secondary" onClick={()=>setGestaoCondo(true)}><Ic n="building"/> Cadastrar ou editar condomínios</Btn></div>
          <Sel label="Procedimento aplicável" value={check.tipo} onChange={async v=>{if(await confirmarTroca(v))salvar({tipo:v});}} options={LICENCAS.map(l=>({v:l.id,l:l.nome}))}/>
          <Sel label="Situação inicial" value={check.modoAprovacao||"nova"} onChange={v=>salvar({modoAprovacao:v})} options={[{v:"nova",l:"Novo processo"},{v:"ja_aprovada",l:"Obra já aprovada"}]}/>
          {check.modoAprovacao==="ja_aprovada"&&<><CampoAoSair key={`n${obraId}`} label="Nº da aprovação / licença" value={check.numeroAprovacao} onSave={v=>salvar({numeroAprovacao:v})}/><CampoAoSair key={`d${obraId}`} label="Data da aprovação" type="date" value={check.dataAprovacao} onSave={v=>salvar({dataAprovacao:v})}/></>}
        </div>
        {condominio&&<p style={apoio}>{condominio.endereco||`${condominio.cidade}/${condominio.uf}`} · {condominio.atendimento||"Atendimento não informado."}{condominio.email&&<> · <a href={`mailto:${condominio.email}`} style={{color:"var(--arcd-action-primary)"}}>{condominio.email}</a></>}</p>}
        <p style={apoio}>{lic.orgao}. {lic.finalidade} Prazo: <b>{lic.prazo}</b></p>
      </TaskDisclosure>
      <TaskDisclosure key={`pre-${obraId}`} defaultOpen={!isMobile&&abrirCondicoes} summary={`Condições de entrada · ${pre.marcados} de ${pre.total}`}>
        <div style={lista}>{lic.pre.map(p=>{const marcado=!!check.pre?.[p.id];return <label key={p.id} style={linha}><ChoiceControl type="checkbox" checked={marcado} onChange={()=>salvar(base=>({pre:{...base.pre,[p.id]:!marcado}}))}/><span style={marcado?rotulo:apoio}>{p.texto}</span></label>;})}</div>
      </TaskDisclosure>
    </div>

    <FilterBar layout="grid" label="Filtros dos documentos">
      <Inp label="Buscar documento" value={busca} onChange={v=>{setAviso(null);setBusca(v);}} placeholder="Nome do documento"/>
      <Sel label="Mostrar documentos" value={filtro} onChange={v=>{setAviso(null);setFiltro(v);}} options={[{v:"todos",l:"Todos"},{v:"pendentes",l:"Pendentes"},{v:"sem_responsavel",l:"Sem responsável"}]}/>
    </FilterBar>
    {aviso?.lote&&<p role="status" style={rotulo}>Responsável definido em {contar(aviso.lote.length,"documento","documentos")}. <StandardButton variant="secondary" size="sm" onClick={async()=>{if(await trocarResponsavel(aviso.lote,aviso.para,""))setAviso(null);}}>Desfazer</StandardButton></p>}
    {!grupos.some(g=>docsVisiveis(g).length)?<EmptyState title="Nenhum documento neste filtro" action={<Btn v="secondary" onClick={()=>{setFiltro("todos");setBusca("");}}>Limpar filtros</Btn>}/>:<div {...SECOES}>
    {semResponsavel.length>1&&(data.usuarios||[]).length>0&&<TaskDisclosure summary={`Falta responsável em ${contar(semResponsavel.length,"documento","documentos")} · Definir`}>
      <div role="group" aria-label="Responsável em lote" style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-2)"}}><div><SelectControl aria-label="Responsável dos documentos sem responsável" disabled={gravandoLote} value={responsavelLote} onChange={e=>setResponsavelLote(e.target.value)}><option value="">Escolha o responsável</option>{usuariosAtivos.map(u=><option key={u.id} value={u.id}>{u.nome}</option>)}</SelectControl></div><Btn v="secondary" disabled={!responsavelLote} disabledReason="Escolha a pessoa primeiro" loading={gravandoLote?"Aplicando…":false} onClick={aplicarResponsavelLote}>Aplicar aos sem responsável</Btn></div>
    </TaskDisclosure>}
    {grupos.map((g,indice)=>{
      const docsGrupo=lic.docs.filter(doc=>(doc.grupo||"Outros")===g),visiveis=docsVisiveis(g);
      if(!visiveis.length)return null;
      const progresso=progressoChecklist(check,docsGrupo);
      return <TaskDisclosure key={`${obraId}-${g}-${filtrando}`} defaultOpen={filtrando||(!isMobile&&!indice)} summary={`${g} · ${progresso.concluidos} de ${contar(progresso.aplicaveis,"documento","documentos")}`}>
        <div>{visiveis.map((d,i)=>{const est=check.itens?.[d.id]||{},si=licStatusInfo(est.status||"pendente"),na=est.status==="na",docs=est.documentos||[];return <div key={d.id} style={{paddingBlock:"var(--arcd-space-2)",borderTop:i?"var(--arcd-border-width) solid var(--arcd-border-default)":"none",opacity:na?.55:1}}><div style={{display:"grid",gridTemplateColumns:isMobile?"minmax(0,1fr)":"minmax(0,1fr) auto",gap:"var(--arcd-space-2)",alignItems:"start"}}><div style={{minWidth:0}}><p style={{...rotulo,fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",textDecoration:na?"line-through":"none"}}>{d.nome}</p>{d.cond&&<p style={apoio}>{d.cond}</p>}{d.obs&&<p style={apoio}>{d.obs}</p>}<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,12rem),1fr))",alignItems:"end",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-1)"}}><label style={ROTULO}>Situação<SelectControl aria-label={`Situação de ${d.nome}`} value={si.v} onChange={e=>definirStatus(d.id,e.target.value)}>{LIC_STATUS.map(o=><option key={o.v} value={o.v}>{o.l}</option>)}</SelectControl></label>{!na&&<label style={ROTULO}>Responsável<SelectControl aria-label={`Responsável por ${d.nome}`} value={est.responsavelId||""} onChange={e=>gravarNaLinha(d.id,{responsavelId:e.target.value})} data-tone={est.responsavelId?undefined:"warning"}><option value="">Sem responsável</option>{usuariosAtivos.map(u=><option key={u.id} value={u.id}>{u.nome}</option>)}</SelectControl></label>}{docs.slice(0,2).map(a=><a key={a.id} href={a.url} target="_blank" rel="noreferrer" style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-action-primary)",textDecoration:"none"}}><Ic n="file" s={10}/> {a.nome}</a>)}{docs.length>2&&<StandardButton variant="secondary" onClick={()=>editar(d)}>+{contar(docs.length-2,"arquivo","arquivos")}</StandardButton>}</div>{aviso?.id===d.id&&<p role={aviso.acao==="Desfazer"?"status":"alert"} style={{...rotulo,marginTop:"var(--arcd-space-1)"}}>{aviso.texto} {(aviso.repetir||retrato(est)===aviso.retrato)&&<StandardButton variant="secondary" size="sm" onClick={aviso.repetir||(()=>gravarNaLinha(d.id,aviso.campos,aviso.anterior))}>{aviso.acao}</StandardButton>}</p>}</div><div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"center"}}><FilePicker buttonLabel="Anexar documento" disabled={anexandoId===d.id} onChange={e=>{anexarDocumento(d,e.target.files?.[0],g);e.target.value="";}}></FilePicker><StandardButton variant="secondary" size="sm" title={`Editar exigência: ${d.nome}`} aria-label={`Editar exigência: ${d.nome}`} onClick={()=>editar(d)}><Ic n="edit"/> Editar</StandardButton></div></div></div>;})}</div>
      </TaskDisclosure>;
    })}
    </div>}

    <div {...SECOES}>
      {verificacoes.length>0&&<TaskDisclosure summary={`Verificação e liberação · ${verificadas} de ${verificacoes.length}`}>
        <p style={apoio}>A entrega é presencial. Depois da aprovação do condomínio, protocole na Prefeitura. Com a licença municipal, devolva a licença e as vias aprovadas à Associação, que emite a liberação da obra.</p>
        <div style={lista}>{verificacoes.map(v=>{const est=check.verificacao?.[v.id]||{};return <label key={v.id} style={linha}><ChoiceControl type="checkbox" checked={!!est.ok} onChange={e=>{const ok=e.target.checked;salvar(base=>({verificacao:{...base.verificacao,[v.id]:{...est,ok,data:ok?today():""}}}));}}/><span style={{...(est.ok?rotulo:apoio),flex:1}}>{v.nome}</span>{est.data&&<span style={apoio}>{fmtDate(est.data)}</span>}</label>;})}</div>
      </TaskDisclosure>}
      <TaskDisclosure key={`p${obraId}`} defaultOpen={!isMobile&&abrirProtocolo} summary={`Protocolo e emissão${check.protocolo?` · nº ${check.protocolo}`:""}${validade?` · ${validade}`:""}`}>
        <div key={obraId} style={duas}><CampoAoSair label="Nº do protocolo" value={check.protocolo} onSave={v=>salvar({protocolo:v})}/><CampoAoSair label="Data do protocolo" type="date" value={check.dataProtocolo} onSave={v=>salvar({dataProtocolo:v})}/><CampoAoSair label="Data de emissão" type="date" value={check.dataEmissao} onSave={v=>salvar({dataEmissao:v})}/><CampoAoSair label="Validade" type="date" value={check.validade} onSave={v=>salvar({validade:v})} description={check.validade&&check.validade<check.dataEmissao?"Atenção: a validade é anterior à data de emissão.":undefined}/><div style={{gridColumn:"1/-1"}}><CampoAoSair label="Observações e exigências" value={check.observacoes} onSave={v=>salvar({observacoes:v})} multiline placeholder="Pendências, contatos, exigências e próximos passos..."/></div></div>
      </TaskDisclosure>
    </div>

    {itemModal&&<Modal title={itemModal.nome} onClose={()=>setItemModal(null)}><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}><Sel label="Situação" value={itemModal.status||"pendente"} onChange={v=>setItemModal(f=>({...f,status:v}))} options={LIC_STATUS.map(s=>({v:s.v,l:s.l}))}/><Inp label="Data" type="date" value={itemModal.data||""} onChange={v=>setItemModal(f=>({...f,data:v}))}/><Sel label="Responsável" value={itemModal.responsavelId||""} onChange={v=>setItemModal(f=>({...f,responsavelId:v}))} options={[{v:"",l:"Sem responsável definido"},...usuariosAtivos.map(u=>({v:u.id,l:u.nome}))]}/><Inp label="Observações" value={itemModal.obs||""} onChange={v=>setItemModal(f=>({...f,obs:v}))} multiline placeholder="Onde está, o que falta, número do documento..."/><div><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-1)"}}>Documentos desta etapa</p>{(itemModal.documentos||[]).map(a=><div key={a.id} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",marginBottom:"var(--arcd-space-1)"}}><Ic n="file"/><a href={a.url} target="_blank" rel="noreferrer" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",flex:1}}>{a.nome}</a><StandardButton variant="secondary" onClick={()=>removerAnexo(itemModal.docId,a)} aria-label={`Remover ${a.nome||"anexo"} do dossiê`} title="Remover do dossiê"><Ic n="trash" s={13}/></StandardButton></div>)}{!(itemModal.documentos||[]).length&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum arquivo anexado.</p>}</div>{itemModal.falha&&<p role="alert" style={{color:"var(--arcd-danger-text)"}}>Não foi salvo. O que você preencheu continua aqui; use Salvar de novo.</p>}<div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="secondary" onClick={()=>setItemModal(null)} full>Cancelar</Btn><Btn loading={gravandoItem?"Salvando…":false} onClick={()=>gravarItem("item",salvarItem)} full><Ic n="check"/> Salvar</Btn></div></div></Modal>}

    {gestaoCondo&&<Modal title="Cadastro de condomínios" onClose={()=>{setGestaoCondo(false);limparCondo();setCondErro("");}} wide><div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>Cadastrados</p>{(data.condominios||[]).map(c=><StandardButton variant="secondary" key={c.id} onClick={()=>{setCondForm({...condoVazio,...c});setCondErro("");}} className="justify-start text-left"><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{c.nome}</b><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{c.cidade}/{c.uf} · {c.checklistTipo==="terras_alpha_caruaru"?"Checklist Terras Alpha":"Checklist municipal"}</p></StandardButton>)}</div><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}><Inp label="Nome *" value={condForm.nome} onChange={v=>{setCondForm(f=>({...f,nome:v}));setCondErro("");}} error={condErro}/><div style={{display:"grid",gridTemplateColumns:"1fr 80px",gap:"var(--arcd-space-2)"}}><Inp label="Cidade" value={condForm.cidade} onChange={v=>setCondForm(f=>({...f,cidade:v}))}/><Inp label="UF" value={condForm.uf} onChange={v=>setCondForm(f=>({...f,uf:v}))}/></div><Inp label="CEP" value={condForm.cep} onChange={v=>setCondForm(f=>({...f,cep:v}))}/><Inp label="Endereço de entrega" value={condForm.endereco} onChange={v=>setCondForm(f=>({...f,endereco:v}))}/><Inp label="Setor / contato" value={condForm.contato} onChange={v=>setCondForm(f=>({...f,contato:v}))}/><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Inp label="Telefone" value={condForm.telefone} onChange={v=>setCondForm(f=>({...f,telefone:v}))}/><Inp label="E-mail" value={condForm.email} onChange={v=>setCondForm(f=>({...f,email:v}))}/></div><Sel label="Modelo de exigências" value={condForm.checklistTipo} onChange={v=>setCondForm(f=>({...f,checklistTipo:v}))} options={[{v:"generico",l:"Licenciamento municipal padrão"},{v:"terras_alpha_caruaru",l:"Terras Alpha Caruaru"}]}/><Inp label="Horários e protocolo" value={condForm.atendimento} onChange={v=>setCondForm(f=>({...f,atendimento:v}))} multiline/><Inp label="Observações" value={condForm.observacoes} onChange={v=>setCondForm(f=>({...f,observacoes:v}))} multiline/><div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="secondary" onClick={()=>{limparCondo();setCondErro("");}} full>Novo / limpar</Btn><Btn loading={gravandoItem?"Salvando…":false} onClick={salvarCondominio} full>Salvar condomínio</Btn></div></div></div></Modal>}
  </div>;
}
