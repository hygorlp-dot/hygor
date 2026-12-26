import {openReportPreview} from '../../../reports/report-preview.js';
import {CompanyAssetImage} from '../../../components/CompanyAsset.jsx';
import {assetAuthorizationKey,resolveCompanyAssetUrl} from '../../../api.js';
import {contar,UI_TEXT} from '../../../design-system/copy.js';
import {dailyProductionReportLines} from '../production-report.js';
import {DailyProductionFields} from './DailyProductionFields.jsx';
import {attendanceDivergences,carryOverEquipment,dailyWorkforce,productionBudget,suggestedBudgetItem,validateProduction} from '../../diario-obra/production.js';
import {FilePicker} from '../../../design-system/patterns/FilePicker.jsx';
import {EmptyState} from '../../../design-system/patterns/FeedbackState.jsx';
import {FormSection} from '../../../design-system/patterns/FormSection.jsx';
import {ScopeNote} from '../../../design-system/patterns/ScopeNote.jsx';
import {Textarea} from '../../../design-system/primitives/Textarea.jsx';
import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';
import {Alert,AlertDescription} from '../../../components/ui/alert.jsx';
import {Button as StandardButton} from '../../../components/ui/button.jsx';
import {TextareaControl} from '../../../design-system/primitives/Textarea.jsx';
import {SelectControl} from '../../../design-system/primitives/Select.jsx';
import {RecordAction} from '../../../design-system/primitives/RecordAction.jsx';
import {RecordMore} from '../../../design-system/primitives/RecordMore.jsx';
import {useRecordPage} from '../../../design-system/data/useRecordPage.js';
import {RecordListPagination} from '../../../design-system/data/RecordListPagination.jsx';
import {confirmar,pedirMotivo} from '../../../design-system/confirmacao.js';
import {Input as StandardInput} from '../../../components/ui/input.jsx';
import {ChoiceControl} from '../../../design-system/primitives/ChoiceControl.jsx';
import { sessionContext } from "../../../lib/session-context.js";
import { setWorkContextObra, useSyncedWorkObra, useWorkContextObra, workContextObraId } from "../../../features/workflow/work-context.js";
import { useWorkflow } from "../../../features/workflow/WorkflowNavigation.jsx";
// ===================================================================
// DiarioObraView — tela do Diário de Obra (RDO), extraída de
// src/LegacyApp.jsx em 2026-08-26 (Onda 7 do raio-X). Mesmo padrão já
// usado para Compras/Orçamento/Terceirizados/Equipamentos/RH: mesmo
// corpo, mesma lógica, verbatim. A lógica de escrita (comandos,
// CAS) já tinha saído do update() direto na Onda 1 - esta rodada só
// move a UI para fora do monólito, sem mudar comportamento.
// Inclui ModalServicoRDO (único consumidor era esta tela).
// ===================================================================

import { useEffect, useMemo, useRef, useState } from "react";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { useEnvioUnico } from "../../../hooks/useEnvioUnico.js";
import { chamarIA, enviarArquivoOneDrive } from "../../../api";
import { Badge, Bloco, Btn, Ic, Inp, Modal, PageHero, Sel } from "../../../legacy/ui.jsx";
import { C } from "../../../legacy/palette.js";
import { comprimirImagem } from "../../../legacy/files.js";
import { escapeHtml, fmt, fmtDateFull as fmtDate, obraContextoSalvo, today, uid } from "../../../legacy/format.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { fieldReportCompletion, fieldReportDayTarget, fieldReportIsReadOnly, findFieldReportForDay } from "../field-report-workflow.js";
import { reviewableFieldReportSuggestion } from "../field-report-suggestion.js";
import { aplicarRollup, montarTarefas, orcamentoDaObra } from "../../planejamento/legacy-engine";
import { thirdPartySpecialty as specInfo } from "../../terceirizados/catalog";

const CLIMA_OPC = [
  { v: "bom",          l: "Bom",          c: C.green  },
  { v: "nublado",      l: "Nublado",      c: C.muted  },
  { v: "chuva",        l: "Chuva",        c: C.blue   },
  { v: "impraticavel", l: "Impraticável", c: C.red    },
];

export default function DiarioObra({ data, showToast, currentUser, obraIdFixo="", dispatchCommand=null }) {
  const { cols, isDesktop } = useBreakpoint();
  const { intent } = useWorkflow();

  const obras = useMemo(() => (data.obras || []).filter(o => o.status !== "done"), [data.obras]);
  const [atalho] = useState(()=>obraIdFixo?null:fieldReportDayTarget(intent,obras,currentUser?.obraId));
  const [obraId, setObraId] = useState(()=>atalho?.obraId||obraIdFixo||(obras.some(o=>o.id===obraContextoSalvo())?obraContextoSalvo():(obras[0]?.id||"")));
  const [dataRDO, setDataRDO] = useState(()=>atalho?.date||today());
  const [relatorioId,setRelatorioId]=useState(atalho?.reportId||"");
  const [modoRdo, setModoRdo] = useState(atalho?"editor":"lista");
  const [buscaRdo, setBuscaRdo] = useState("");
  const [filtroObraRdo, setFiltroObraRdo] = useState(atalho?.obraId||"all");
  const [filtroStatusRdo, setFiltroStatusRdo] = useState("all");
  const [filtroClimaRdo, setFiltroClimaRdo] = useState("all");
  const [inicioRdo, setInicioRdo] = useState("");
  const [fimRdo, setFimRdo] = useState("");
  const [fotoPreviewRdo, setFotoPreviewRdo] = useState(null);
  const [buscaEquipeRdo,setBuscaEquipeRdo]=useState("");
  const [buscaEquipRdo,setBuscaEquipRdo]=useState("");
  const [salvamentoRdo,setSalvamentoRdo]=useState({status:"idle",at:"",message:""});
  const ultimoSalvamentoFalhoRdoRef=useRef(null);
  const [camposRdoLocais,setCamposRdoLocais]=useState({});
  const camposRdoLocaisRef=useRef({});
  const timersCamposRdoRef=useRef(new Map());

  const engenheirosTodos=useMemo(()=>(data.usuarios||[]).filter(u=>u.active!==false&&u.role==="engenheiro"),[data.usuarios]);
  const engenheiroLogado=["engenheiro","engenheiro_auditor"].includes(currentUser?.role)?currentUser:null;
  const obraSelecionada=useMemo(()=>(data.obras||[]).find(o=>o.id===obraId),[data.obras,obraId]);
  const engenheiroDaObra=useMemo(()=>engenheirosTodos.find(u=>u.id===obraSelecionada?.engineerId)
    || engenheirosTodos.find(u=>u.obraId===obraId)
    || engenheirosTodos.find(u=>!u.obraId&&obraSelecionada?.engineer&&u.nome===obraSelecionada?.engineer)
    || (engenheirosTodos.length===1?engenheirosTodos[0]:null),
    [engenheirosTodos,obraSelecionada,obraId]);
  const responsavelAutomatico=engenheiroLogado||engenheiroDaObra||currentUser||null;

  const orc   = useMemo(() => orcamentoDaObra(data, obraId), [data.orcamentos, data.budgetBaselines, obraId]);
  const plano = useMemo(() =>
    (data.planos || []).find(p => p.obraId === obraId)
    || { tarefas: [], marcos: [] }, [data.planos, obraId]);
  const tarefas = useMemo(() =>
    aplicarRollup(montarTarefas(plano, orc), orc).filter(t => !t.titulo),
    [plano, orc]);

  // RDO do dia/obra selecionado (ou um novo em branco).
  const rdoExistente = useMemo(() => findFieldReportForDay(data.rdos||[],obraId,dataRDO,relatorioId), [data.rdos, obraId, dataRDO, relatorioId]);
  const proximoCodigoRdo = useMemo(() => Math.max(0, ...(data.rdos||[]).map(x=>Number(x.codigo||0)))+1, [data.rdos]);
  const rdo = rdoExistente || {
    id: "", obraId, data: dataRDO,
    codigo: proximoCodigoRdo,productionVersion:1,
    status:"preparacao", descricao:"", pendencias:"", comentarios:"", anexos:[],
    transcricaoVoz:"",audios:[],revisaoEngenheiro:{aprovado:false,engenheiroId:"",engenheiro:"",revisadoEm:"",observacao:""},
    clima: { manha: "", tarde: "", noite: "" },
    servicos: [], efetivo: [], presencas: [], terceirizados: [], equipamentos: [],
    ocorrencias: "", fotos: [], responsavel:responsavelAutomatico?.nome||"",responsavelId:responsavelAutomatico?.id||"",
    registradoPor:currentUser?.nome||"",registradoPorId:currentUser?.id||"",
  };

  const [subindo, setSubindo] = useState(false);
  const [falhaFoto,setFalhaFoto]=useState("");
  const envioFotoRef=useRef(null);
  const escopoFoto=JSON.stringify([assetAuthorizationKey(),obraId,dataRDO,relatorioId]);
  const escopoFotoRef=useRef(escopoFoto);
  escopoFotoRef.current=escopoFoto;
  useEffect(()=>{
    setFalhaFoto("");setSubindo(false);
    return ()=>{envioFotoRef.current=null;};
  },[escopoFoto]);
  const [subindoAnexo, setSubindoAnexo] = useState(false);
  const [refletindo, setRefletindo] = useState(false);
  const [propostaRdo,setPropostaRdo]=useState(null);
  const [respostaProposta,setRespostaProposta]=useState(null);
  const propostaEmCurso=useRef(false);
  const [gravandoVoz,setGravandoVoz]=useState(false);
  const [enviandoAudio,setEnviandoAudio]=useState(false);
  const mediaRecorderRdoRef=useRef(null);
  const recognitionRdoRef=useRef(null);
  const audioChunksRdoRef=useRef([]);
  const [servicoModal, setServicoModal] = useState(null);
  const atividadesPrevistas=tarefas.filter(task=>task.inicio&&task.fim&&task.inicio<=dataRDO&&task.fim>=dataRDO);
  const filaSalvamentoRdoRef=useRef(Promise.resolve({ok:true}));
  useEffect(()=>{const id=sessionContext.getItem("arcd_rdo_obra");if(!atalho&&id&&(data.obras||[]).some(o=>o.id===id)){setObraId(id);setFiltroObraRdo(id);}sessionContext.removeItem("arcd_rdo_obra");},[data.obras,atalho]);

  // ---- Persistencia do RDO ----
  const executarSalvarRDO = async (mut,envioFoto) => {
    if(envioFoto&&envioFotoRef.current!==envioFoto)return {ok:false};
    if(fieldReportIsReadOnly(rdo)){
      showToast?.("Este diário está encerrado e disponível somente para consulta.","error");
      return {ok:false,reason:"read_only"};
    }
    if(!dispatchCommand){
      const message="O diário de obra exige conexão com o servidor para ser salvo com segurança.";
      setSalvamentoRdo({status:"error",at:"",message});
      showToast?.(message,"error");
      return {ok:false,reason:message};
    }
    setSalvamentoRdo({status:"saving",at:"",message:"Salvando alterações..."});
    ultimoSalvamentoFalhoRdoRef.current=envioFoto?null:mut;
    const idempotencyKey=envioFoto?`rdo-foto-${envioFoto.id}`:`rdo-${uid()}-${Date.now()}`;
    const result=await dispatchCommand(atual=>{
      if(envioFoto&&envioFotoRef.current!==envioFoto)return null;
      const existente=findFieldReportForDay(atual.rdos||[],obraId,dataRDO,relatorioId);
      const base=existente
        ? {...existente,responsavel:existente.responsavel||responsavelAutomatico?.nome||"",responsavelId:existente.responsavelId||responsavelAutomatico?.id||"",registradoPor:existente.registradoPor||currentUser?.nome||"",registradoPorId:existente.registradoPorId||currentUser?.id||""}
        : {...rdo,id:uid(),criadoEm:new Date().toISOString(),atualizadoEm:new Date().toISOString()};
      const report=mut(base);
      return {type:OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,idempotencyKey,expectedVersion:Number(existente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{report}};
    });
    if(!result?.ok){const message=result?.reason||"Não foi possível registrar o diário.";setSalvamentoRdo({status:"error",at:"",message});showToast?.(message,"error");return result;}
    ultimoSalvamentoFalhoRdoRef.current=null;
    setSalvamentoRdo({status:"saved",at:new Date().toISOString(),message:"Alterações confirmadas pelo servidor."});
    return result;
  };
  const salvarRDO=(mut,envioFoto)=>{const operacao=filaSalvamentoRdoRef.current.catch(()=>({ok:false})).then(()=>executarSalvarRDO(mut,envioFoto));filaSalvamentoRdoRef.current=operacao;return operacao;};

  const setClima = (periodo, valor) => salvarRDO(r => {
    r.clima = { ...r.clima, [periodo]: valor };
    return r;
  });
  const aplicarClimaTodos=valor=>salvarRDO(r=>({...r,clima:{manha:valor,tarde:valor,noite:valor},atualizadoEm:new Date().toISOString()}));

  const setCampoRdo = (campo, valor) => salvarRDO(r => ({...r,[campo]:valor,atualizadoEm:new Date().toISOString()}));
  const valorCampoRdo=(campo,original=rdo[campo])=>Object.prototype.hasOwnProperty.call(camposRdoLocais,campo)?camposRdoLocais[campo]:(original||"");
  const salvarCampoRdoPendente=async(campo,valor)=>{
    timersCamposRdoRef.current.delete(campo);
    const [tipo]=campo.split(":"),alvo=campo.slice(tipo.length+1);
    const result=await (tipo==="legenda"?setLegenda(alvo,valor):tipo==="horas"?setEquipHoras(alvo,valor):setCampoRdo(campo,valor));
    if(result?.ok&&camposRdoLocaisRef.current[campo]===valor){
      const next={...camposRdoLocaisRef.current};
      delete next[campo];
      camposRdoLocaisRef.current=next;setCamposRdoLocais(next);
    }
    return result;
  };
  const editarCampoRdo=(campo,valor)=>{const next={...camposRdoLocaisRef.current,[campo]:valor};camposRdoLocaisRef.current=next;setCamposRdoLocais(next);setSalvamentoRdo({status:"local",at:"",message:"Alterações locais aguardando sincronização."});const antigo=timersCamposRdoRef.current.get(campo);if(antigo)window.clearTimeout(antigo);timersCamposRdoRef.current.set(campo,window.setTimeout(()=>salvarCampoRdoPendente(campo,valor),650));};
  const confirmarCampoRdo=campo=>{const timer=timersCamposRdoRef.current.get(campo);if(!timer)return;window.clearTimeout(timer);salvarCampoRdoPendente(campo,camposRdoLocaisRef.current[campo]);};
  const sincronizarCamposRdo=async()=>{const entries=Object.entries(camposRdoLocaisRef.current);if(!entries.length)return {ok:true};entries.forEach(([campo])=>{const timer=timersCamposRdoRef.current.get(campo);if(timer)window.clearTimeout(timer);});const results=await Promise.all(entries.map(([campo,valor])=>salvarCampoRdoPendente(campo,valor)));return {ok:results.every(result=>result?.ok)};};
  // Sair da tela grava a última edição e encerra a gravação de voz em curso.
  const aoSairRef=useRef(null);
  const gravarCamposPendentes=()=>[...timersCamposRdoRef.current.keys()].forEach(confirmarCampoRdo);
  aoSairRef.current=()=>{gravarCamposPendentes();if(mediaRecorderRdoRef.current)pararVoz();};
  useEffect(()=>()=>aoSairRef.current(),[]);
  useEffect(()=>{timersCamposRdoRef.current.forEach(timer=>window.clearTimeout(timer));timersCamposRdoRef.current.clear();camposRdoLocaisRef.current={};setCamposRdoLocais({});
    // A repetição de uma falha vale só para o diário em que ela ocorreu.
    if(ultimoSalvamentoFalhoRdoRef.current){ultimoSalvamentoFalhoRdoRef.current=null;setSalvamentoRdo({status:"idle",at:"",message:""});}},[obraId,dataRDO,relatorioId]);
  const trocarContextoRdo=async(tipo,valor)=>{const result=await sincronizarCamposRdo();const pending=await filaSalvamentoRdoRef.current;if(!result.ok||!pending?.ok){showToast?.("A troca foi bloqueada porque há alterações que ainda não foram salvas.","error");return false;}setRelatorioId("");if(tipo==="obra")setObraId(valor);else setDataRDO(valor);return true;};

  // Carimbo de contexto: na lista, o filtro de obra segue o carimbo (vazio é
  // "Todas"). No editor, a obra aberta vai para o carimbo, e a troca vinda do
  // carimbo passa pela mesma trava de alterações não salvas do seletor; se a
  // trava barrar, o carimbo volta para a obra aberta.
  useSyncedWorkObra(filtroObraRdo,setFiltroObraRdo,{allowedIds:(data.obras||[]).map(o=>o.id),allValue:"all",fixed:obraIdFixo||(modoRdo==="lista"?"":"editor")});
  const carimboObra=useWorkContextObra();
  const editorNoCarimbo=modoRdo==="editor"&&!obraIdFixo;
  useEffect(()=>{if(editorNoCarimbo&&obras.some(o=>o.id===obraId))setWorkContextObra(obraId);},[editorNoCarimbo,obraId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{
    const destino=workContextObraId();
    if(!editorNoCarimbo||!destino||destino===obraId||!obras.some(o=>o.id===destino))return;
    trocarContextoRdo("obra",destino).then(ok=>{if(!ok)setWorkContextObra(obraId);});
  },[carimboObra]); // eslint-disable-line react-hooks/exhaustive-deps
  const abrirRdo = item => { gravarCamposPendentes(); setRelatorioId(item.id); setObraId(item.obraId); setDataRDO(item.data); setModoRdo("editor"); };
  const novoRdo = () => abrirRdo({id:"",obraId:filtroObraRdo!=="all"?filtroObraRdo:(obraId||obras[0]?.id||""),data:today()});
  const concluirRdo = async () => {
    if(!["engenheiro","engenheiro_auditor"].includes(currentUser?.role)){showToast?.("Somente um engenheiro pode revisar e concluir o diário.","error");return;}
    const reportEfetivo={...rdo,...camposRdoLocaisRef.current};
    const productionErrors=validateProduction(data,reportEfetivo);if(productionErrors.length){showToast?.(productionErrors.join(" "),"error");return;}
    const completion=fieldReportCompletion(reportEfetivo);
    if(!completion.complete){const first=completion.pending[0];document.getElementById(`rdo-etapa-${first.id}`)?.scrollIntoView({behavior:"smooth",block:"start"});showToast?.(`Antes de concluir: ${completion.pending.map(item=>item.label).join(", ")}.`,"error");return;}
    const synchronized=await sincronizarCamposRdo();if(!synchronized.ok){showToast?.("Confirme as alterações pendentes antes de concluir.","error");return;}
    const result=await salvarRDO(r=>({...r,status:"concluido",concluidoEm:new Date().toISOString(),atualizadoEm:new Date().toISOString()}));
    if(result?.ok)showToast?.("RDO concluído e bloqueado para edição.");
  };
  const nomeRdo=item=>`RDO-${String(item.codigo||0).padStart(3,"0")} de ${fmtDate(item.data)}`;
  const menuCancelar=(item,depois,antes)=><RecordMore label={`Mais ações do ${nomeRdo(item)}`}>{antes}{item.status!=="cancelado"&&<Btn size="sm" v="destructive" onClick={async()=>{if(await excluirRdo(item))depois?.();}}><Ic n="x"/> Cancelar RDO</Btn>}</RecordMore>;
  const reabrirRdo=async()=>{
    if(currentUser?.role!=="admin"||!rdo.id||!dispatchCommand)return;
    const motivo=await pedirMotivo({title:`Reabrir o ${nomeRdo(rdo)}?`,description:"O diário volta para edição e a revisão técnica atual perde a validade. Escreva pelo menos 8 caracteres.",reasonLabel:"Justificativa administrativa",confirmLabel:"Reabrir RDO",tone:"primary"});
    if(motivo.length<8){if(motivo)showToast?.("Informe uma justificativa com pelo menos 8 caracteres.","error");return;}
    setSalvamentoRdo({status:"saving",at:"",message:"Reabrindo diário..."});
    const result=await dispatchCommand(atual=>{const vigente=(atual.rdos||[]).find(item=>item.id===rdo.id);return {type:OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED,idempotencyKey:`rdo-reabertura-${rdo.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",actorRole:currentUser?.role||"",payload:{reportId:rdo.id,reason:motivo}};});
    if(!result?.ok){setSalvamentoRdo({status:"error",at:"",message:result?.reason||"Não foi possível reabrir o diário."});showToast?.(result?.reason||"Não foi possível reabrir o diário.","error");return;}
    setSalvamentoRdo({status:"saved",at:new Date().toISOString(),message:"Diário reaberto para correção."});showToast?.("RDO reaberto. A revisão técnica anterior foi invalidada.");
  };
  const excluirRdo = async item => {
    const motivo=await pedirMotivo({title:`Cancelar o ${nomeRdo(item)}?`,description:`${obraPorIdRdo.get(item.obraId)?.name||"Obra removida"}. O diário fica bloqueado para edição e continua no histórico com o motivo.`,reasonLabel:"Motivo do cancelamento",confirmLabel:"Cancelar RDO",cancelLabel:"Manter RDO"});
    if(!motivo)return false;
    if(!dispatchCommand){showToast?.("Cancelar o diário de obra exige conexão com o servidor.","error");return false;}
    const result=await dispatchCommand(atual=>{
      const vigente=(atual.rdos||[]).find(x=>x.id===item.id);
      return {type:OPERATIONAL_COMMAND.FIELD_REPORT_CANCELLED,idempotencyKey:`rdo-cancelamento-${item.id}-${uid()}`,
        expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{reportId:item.id,reason:motivo}};
    });
    if(!result?.ok){showToast?.(result?.reason||"Não foi possível cancelar o diário.","error");return false;}
    showToast?.("Diário cancelado e preservado no histórico."); return true;
  };
  const [duplicando,enviarCopia]=useEnvioUnico();
  const duplicarRdo = async item => {
    const codigo=Math.max(0,...(data.rdos||[]).map(x=>Number(x.codigo||0)))+1;
    let novaData=today(); while((data.rdos||[]).some(x=>x.obraId===item.obraId&&x.data===novaData)){const d=new Date(`${novaData}T12:00:00`);d.setDate(d.getDate()+1);novaData=d.toISOString().slice(0,10);}
    const {operationalHistory:ignoredHistory,motivoCancelamento:ignoredCancelReason,canceladoEm:ignoredCancelledAt,canceladoPor:ignoredCancelledBy,canceladoPorId:ignoredCancelledById,reabertoEm:ignoredReopenedAt,reabertoPor:ignoredReopenedBy,reabertoPorId:ignoredReopenedById,motivoReabertura:ignoredReopenReason,...conteudo}=item;
    const copia={...conteudo,productionVersion:1,servicos:[],presencas:[],efetivo:[],terceirizados:[],equipamentos:carryOverEquipment(item),id:uid(),codigo,status:"preparacao",data:novaData,fotos:[],anexos:[],revisaoEngenheiro:{aprovado:false,engenheiroId:"",engenheiro:"",revisadoEm:"",observacao:""},responsavel:responsavelAutomatico?.nome||"",responsavelId:responsavelAutomatico?.id||"",registradoPor:currentUser?.nome||"",registradoPorId:currentUser?.id||"",criadoEm:new Date().toISOString(),atualizadoEm:new Date().toISOString(),concluidoEm:""};
    const result=await dispatchCommand({type:OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,idempotencyKey:`rdo-duplicar-${copia.id}-${uid()}`,expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{report:copia}});
    if(!result?.ok){showToast?.(result?.reason||"Não foi possível duplicar o diário.","error");return;}
    abrirRdo(copia);showToast?.("Novo rascunho criado com os equipamentos do diário copiado, sem horas. Lance serviços e presenças do dia.");
  };

  const imprimirRdo = async item => {
    const authorization=assetAuthorizationKey();
    const resolvedPhotos=await Promise.all((item.fotos||[]).map(async photo=>({...photo,access:await resolveCompanyAssetUrl(photo.url)})));
    if(authorization!==assetAuthorizationKey())return;
    if(resolvedPhotos.some(photo=>!photo.access.ok)){showToast?.('Não foi possível abrir uma foto do diário. Confira seu acesso e tente novamente.','error');return;}
    const obra=(data.obras||[]).find(o=>o.id===item.obraId);
    const equipe=(item.presencas||[]).map(p=>`${(data.employees||[]).find(e=>e.id===p.empId)?.name||"Funcionário não localizado"}: ${p.status||"não informado"}`);
    const fotos=resolvedPhotos.map(f=>`<figure><img src="${escapeHtml(f.access.url)}"><figcaption>${escapeHtml(f.legenda||"")}</figcaption></figure>`).join("");
    const clima=Object.entries(item.clima||{}).map(([p,v])=>`${p}: ${CLIMA_OPC.find(x=>x.v===v)?.l||v}`).join(" · ");
    const status=item.status==="concluido"?"Concluído":item.status==="cancelado"?"Cancelado":"Rascunho / não concluído";
    const rodapeRascunho=fieldReportIsReadOnly(item)?"":`@page{@bottom-left{content:"${status}";font:700 8pt "Nimbus Sans",Arial,sans-serif}}`;
    const lista=(itens,vazio="Nenhum registro")=>itens.length?`<ul>${itens.map(valor=>`<li>${escapeHtml(valor)}</li>`).join("")}</ul>`:`<p>${vazio}</p>`;
    const servicos=(item.servicos||[]).map(s=>`${s.descricao||tarefas.find(t=>t.id===s.tarefaId)?.nome||"Serviço"} · ${dailyProductionReportLines(data,item,s).join(" · ")}${s.obs?` — ${s.obs}`:""}`);
    const terceiros=(item.terceirizados||[]).map(t=>`${(data.terceirizados||[]).find(x=>x.id===t.tercId)?.name||"Terceirizado não localizado"}: ${t.status||"não informado"}`);
    const equipamentos=(item.equipamentos||[]).map(e=>`${(data.equipamentos||[]).find(x=>x.id===e.equipId)?.nome||e.nome||"Equipamento"}: ${Number(e.horas||0)} h`);
    const anexos=[...(item.anexos||[]).map(a=>a.nome||"Documento anexado"),...(item.audios||[]).map(a=>a.nome||"Áudio do diário")];
    const historico=(item.operationalHistory||[]).map(e=>`${e.type||"evento"} — ${e.at?new Date(e.at).toLocaleString("pt-BR"):"sem data"} — ${e.by||"autoria não informada"}${e.reason?` — ${e.reason}`:""}`);
    const html=`<!doctype html><html><head><meta charset="utf-8"><title>RDO ${item.codigo}</title><style>body{font-family:"Nimbus Sans",Arial,sans-serif;margin:32px;color:#222;line-height:1.45}.marca{padding:10px;border:2px solid #a2191f;color:#a2191f;text-align:center;font-weight:700;text-transform:uppercase}header{border-bottom:3px solid #d4a91e;padding-bottom:12px}h1{font-size:22px}h2{font-size:14px;margin-top:20px;border-bottom:1px solid #ddd;padding-bottom:5px}.meta{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;font-size:12px}.box{white-space:pre-wrap;background:#f6f6f6;padding:10px}.ia{white-space:pre-wrap;background:#f3f7ff;border:1px solid #1565c0;padding:12px}li,p{font-size:12px}figure{display:inline-block;width:30%;margin:1%;vertical-align:top}img{width:100%;height:150px;object-fit:cover}figcaption{font-size:10px}@media print{button{display:none}}${rodapeRascunho}</style></head><body><button onclick="print()">Imprimir / salvar PDF</button>${item.status!=="concluido"?`<div class="marca">${escapeHtml(status)}</div>`:""}<header><h1>${escapeHtml(data.config.companyName||"MARCELL OBRAS")} · RDO ${item.codigo}</h1><b>${escapeHtml(obra?.name||"")}</b><p>${escapeHtml(obra?.address||"")}</p></header><div class="meta"><p><b>Data:</b> ${fmtDate(item.data)}</p><p><b>Status:</b> ${escapeHtml(status)}</p><p><b>Clima:</b> ${escapeHtml(clima||"Não informado")}</p><p><b>Responsável:</b> ${escapeHtml(item.responsavel||"-")}</p><p><b>Registrado por:</b> ${escapeHtml(item.registradoPor||"-")}</p><p><b>Versão:</b> ${Number(item.version||0)}</p></div><h2>Descrição e atividades</h2><div class="box">${escapeHtml(item.descricao||item.transcricaoVoz||"Não informado")}</div><h2>Serviços executados</h2>${lista(servicos)}<h2>Efetivo e presenças</h2>${lista(equipe)}<h2>Terceirizados</h2>${lista(terceiros)}<h2>Equipamentos</h2>${lista(equipamentos)}<h2>Ocorrências</h2><div class="box">${escapeHtml(item.ocorrencias||"Nenhuma ocorrência registrada")}</div><h2>Pendências e comentários</h2><div class="box">${escapeHtml([item.pendencias,item.comentarios].filter(Boolean).join("\n")||"Nenhum registro")}</div><h2>Revisão técnica</h2><p>${item.revisaoEngenheiro?.aprovado?`Aprovado por ${escapeHtml(item.revisaoEngenheiro.engenheiro||"engenheiro não identificado")} em ${escapeHtml(item.revisaoEngenheiro.revisadoEm?new Date(item.revisaoEngenheiro.revisadoEm).toLocaleString("pt-BR"):"data não informada")}`:"Não aprovada"}</p>${item.status==="cancelado"?`<h2>Cancelamento</h2><p>${escapeHtml(item.motivoCancelamento||"Motivo não informado")}</p>`:""}<h2>Anexos e áudios</h2>${lista(anexos)}<h2>Histórico auditável</h2>${lista(historico)}${fotos?`<h2>Registro fotográfico</h2>${fotos}`:""}${item.reflexaoIA?.texto?`<h2>Reflexão técnica por IA</h2><div class="ia">${escapeHtml(item.reflexaoIA.texto)}</div>`:""}</body></html>`;
    openReportPreview(html);
  };

  const rdosFiltrados=useMemo(()=>[...(data.rdos||[])].filter(item=>{
    const obra=(data.obras||[]).find(o=>o.id===item.obraId); const q=buscaRdo.toLocaleLowerCase("pt-BR");
    const climas=Object.values(item.clima||{});
    return (filtroObraRdo==="all"||item.obraId===filtroObraRdo)&&(filtroStatusRdo==="all"||item.status===filtroStatusRdo)&&(filtroClimaRdo==="all"||climas.includes(filtroClimaRdo))&&(!inicioRdo||item.data>=inicioRdo)&&(!fimRdo||item.data<=fimRdo)&&(!q||String(item.codigo||"").includes(q)||String(item.descricao||item.ocorrencias||item.pendencias||"").toLocaleLowerCase("pt-BR").includes(q)||String(obra?.name||"").toLocaleLowerCase("pt-BR").includes(q));
  }).sort((a,b)=>(b.data||"").localeCompare(a.data||"")||Number(b.codigo||0)-Number(a.codigo||0)),[data.rdos,data.obras,buscaRdo,filtroObraRdo,filtroStatusRdo,filtroClimaRdo,inicioRdo,fimRdo]);
  const paginaRdos=useRecordPage("rdo",rdosFiltrados,JSON.stringify([buscaRdo,filtroObraRdo,filtroStatusRdo,filtroClimaRdo,inicioRdo,fimRdo]));


  // ---- Equipamentos na obra (do cadastro de Equipamentos) ----
  // Mostra os equipamentos disponíveis + os que já estão nesta obra. Marcar
  // inclui/remove o equipamento no diário do dia; dá pra registrar as horas.
  const equipamentosDaObra = useMemo(() => (data.equipamentos || [])
    .filter(e => e.ativo !== false && (e.obraAtualId === obraId || e.status !== "inativo")),
    [data.equipamentos, obraId]);
  // Map obraId->obra, montado uma vez, para a lista de RDOs nao fazer
  // .find() em data.obras por card renderizado.
  const obraPorIdRdo = useMemo(() => new Map((data.obras||[]).map(o => [o.id, o])), [data.obras]);
  // Idem para funcionarios/terceirizados no editor de servicos executados.
  const employeePorId = useMemo(() => new Map((data.employees||[]).map(e => [e.id, e])), [data.employees]);
  const tercPorId = useMemo(() => new Map((data.terceirizados||[]).map(t => [t.id, t])), [data.terceirizados]);
  const equipNoRdo = (equipId) => (rdo.equipamentos || []).find(x => x.equipId === equipId);
  const toggleEquip = (equipId) => salvarRDO(r => {
    const existe = (r.equipamentos || []).some(x => x.equipId === equipId);
    r.equipamentos = existe
      ? (r.equipamentos || []).filter(x => x.equipId !== equipId)
      : [...(r.equipamentos || []), { equipId, nome: "", quantidade: 1, horas: 0 }];
    return r;
  });
  const setEquipHoras = (equipId, horas) => salvarRDO(r => {
    r.equipamentos = (r.equipamentos || []).map(x => x.equipId === equipId ? { ...x, horas: Number(horas || 0) } : x);
    return r;
  });

  // Servico executado: grava no RDO. O timestamp torna esta medicao editavel
  // em qualquer tela: a ultima alteracao realizada e a que prevalece.
  const upsertServico = (s) => salvarRDO(r => {
    const atualizadoEm = new Date().toISOString();
    const servico = { ...s, atualizadoEm };
    const existe = (r.servicos || []).some(x => x.tarefaId === s.tarefaId);
    r.servicos = existe
      ? r.servicos.map(x => x.tarefaId === s.tarefaId ? { ...x, ...servico } : x)
      : [...(r.servicos || []), servico];
    r.productionVersion=1;
    r.revisaoEngenheiro={aprovado:false,engenheiroId:"",engenheiro:"",revisadoEm:"",observacao:""};
    r.atualizadoEm = atualizadoEm;
    return r;
  });
  // Remover grava na hora e oferece Desfazer no mesmo lugar (o arquivo continua no OneDrive).
  const [removido,setRemovido]=useState(null);
  const removerDoRdo=async(lista,item)=>{
    const chave=x=>x.tarefaId||x.id||x.url;
    let indice=0;
    const result=await salvarRDO(r=>{const itens=r[lista]||[];indice=itens.findIndex(x=>chave(x)===chave(item));return {...r,[lista]:itens.filter(x=>chave(x)!==chave(item))};});
    if(result?.ok)setRemovido({lista,escopo:escopoFoto,desfazer:()=>salvarRDO(r=>{const itens=r[lista]||[];return itens.some(x=>chave(x)===chave(item))?r:{...r,[lista]:[...itens.slice(0,Math.max(0,indice)),item,...itens.slice(Math.max(0,indice))]};})});
  };
  const avisoRemovido=(lista,texto)=>removido?.lista===lista&&removido.escopo===escopoFoto&&!fieldReportIsReadOnly(rdo)&&<div className="rdo-save-state" role="status"><p>{texto}</p><StandardButton variant="secondary" onClick={async()=>{if((await removido.desfazer())?.ok)setRemovido(null);}}>Desfazer</StandardButton></div>;

  // ---- Presencas (ponto direto no diario) ----
  const pontoDoDia=dailyWorkforce(data,obraId,dataRDO);
  const empregadosObra = (data.employees || [])
    .filter(e => pontoDoDia.some(row=>row.employeeId===e.id)||e.active !== false && (e.obra === obraId || !e.obra));
  const presencaDe = (empId) =>
    (rdo.presencas || []).find(p => p.empId === empId)?.status || ({P:"presente",M:"meio",F:"falta"}[pontoDoDia.find(row=>row.employeeId===empId)?.status]||"");
  const setPresencaRdo = (empId,status) => salvarRDO(r => {
    r.presencas = (r.presencas || []).filter(p => p.empId !== empId);
    if(status)r.presencas.push({empId,status});
    return r;
  });
  const divergenciasPonto=attendanceDivergences(rdo,pontoDoDia);
  const marcarTodosPresentesRdo=()=>salvarRDO(r=>({...r,presencas:empregadosObra.map(emp=>({empId:emp.id,status:"presente"})),atualizadoEm:new Date().toISOString()}));

  // ---- Terceirizados na obra (contratos ativos desta obra) ----
  const terceirizadosObra = (data.terceirizados || [])
    .filter(t => t.obraId === obraId && t.situacao !== "concluido");
  const statusTerc = (tercId) =>
    (rdo.terceirizados || []).find(t => t.tercId === tercId)?.status || "";
  // Mesmo ciclo do ponto próprio: presente → meio → falta → (limpa).
  const setStatusTercRdo = (tercId,status) => salvarRDO(r => {
    const etapaAtual = (r.terceirizados || []).find(t => t.tercId === tercId)?.etapaId || "";
    r.terceirizados = (r.terceirizados || []).filter(t => t.tercId !== tercId);
    if(status)r.terceirizados.push({tercId,status,etapaId:etapaAtual});
    return r;
  });
  // Etapa em que o terceirizado trabalhou hoje (usa as etapas do contrato dele).
  const setEtapaTerc = (tercId, etapaId) => salvarRDO(r => {
    const atual = (r.terceirizados || []).find(t => t.tercId === tercId);
    r.terceirizados = (r.terceirizados || []).filter(t => t.tercId !== tercId);
    r.terceirizados.push({ tercId, status: atual?.status || "presente", etapaId });
    return r;
  });

  // ---- Voz e áudio ----
  // O reconhecimento ocorre no próprio navegador durante a gravação. O áudio
  // original é enviado ao OneDrive para manter a evidência junto ao RDO.
  const destinoDiario=()=>({obraName:obraSelecionada?.name||"Obra",driveId:obraSelecionada?.oneDriveDriveId,folderId:obraSelecionada?.oneDriveFolderId,folders:obraSelecionada?.oneDriveFolders,category:"diario",date:dataRDO});
  const blobParaDataUrl=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
  // Se o envio ou o salvamento falhar, a gravação fica na tela para tentar de novo ou
  // baixar. O envio guarda a obra e a data de origem, mesmo que a tela mude de diário.
  const [audiosFalhos,setAudiosFalhos]=useState([]);
  const enviarAudioRdo=async envio=>{
    setEnviandoAudio(true);setAudiosFalhos(lista=>lista.filter(x=>x!==envio));
    try{
      if(!envio.audio){
        const resp=await enviarArquivoOneDrive({...envio.destino,dataUrl:await blobParaDataUrl(envio.blob),fileName:envio.nome});
        if(!resp.ok&&!resp.url)throw new Error(resp.error||"Não foi possível enviar o áudio.");
        envio.audio={id:resp.item?.id||uid(),nome:resp.item?.name||envio.nome,url:resp.item?.webUrl||resp.url,path:resp.path||"",criadoEm:new Date().toISOString()};
      }
      const result=await envio.salvar(r=>(r.audios||[]).some(a=>a.id===envio.audio.id)?r:{...r,audios:[...(r.audios||[]),envio.audio],atualizadoEm:new Date().toISOString()});
      if(!result?.ok)throw new Error("O áudio foi enviado, mas o diário não confirmou o salvamento.");
      showToast?.("Áudio e transcrição adicionados ao diário.");
    }catch(err){envio.erro=err.message||"Falha ao enviar o áudio.";envio.link||=URL.createObjectURL(envio.blob);setAudiosFalhos(lista=>[...lista,envio]);showToast?.(envio.erro,"error");}finally{setEnviandoAudio(false);}
  };
  const novoAudio=(blob,nome)=>{const destino=destinoDiario();return enviarAudioRdo({blob,nome,destino,salvar:salvarRDO,origem:`${destino.obraName}, ${fmtDate(dataRDO)}`});};
  const iniciarVoz=async()=>{
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){showToast?.("Este navegador não permite gravar áudio.","error");return;}
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      const recorder=new MediaRecorder(stream);audioChunksRdoRef.current=[];
      recorder.ondataavailable=e=>{if(e.data?.size)audioChunksRdoRef.current.push(e.data);};
      recorder.onstop=()=>{const tipo=recorder.mimeType||"audio/webm";const blob=new Blob(audioChunksRdoRef.current,{type:tipo});stream.getTracks().forEach(t=>t.stop());if(blob.size)novoAudio(blob,`relato-${Date.now()}.${tipo.includes("mp4")?"m4a":"webm"}`);};
      const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
      if(SpeechRecognition){const recognition=new SpeechRecognition();recognition.lang="pt-BR";recognition.continuous=true;recognition.interimResults=false;recognition.onresult=evento=>{let texto="";for(let i=evento.resultIndex;i<evento.results.length;i++)if(evento.results[i].isFinal)texto+=`${evento.results[i][0].transcript} `;if(texto.trim())salvarRDO(r=>({...r,transcricaoVoz:`${r.transcricaoVoz||""}${r.transcricaoVoz?" ":""}${texto.trim()}`,atualizadoEm:new Date().toISOString()}));};try{recognition.start();recognitionRdoRef.current=recognition;}catch{}}
      recorder.start();mediaRecorderRdoRef.current=recorder;setGravandoVoz(true);
    }catch{showToast?.("Autorize o microfone para registrar o relato.","error");}
  };
  const pararVoz=()=>{try{recognitionRdoRef.current?.stop();}catch{}try{if(mediaRecorderRdoRef.current?.state!=="inactive")mediaRecorderRdoRef.current?.stop();}catch{}recognitionRdoRef.current=null;mediaRecorderRdoRef.current=null;setGravandoVoz(false);};
  const escolherAudioRdo=async e=>{const file=e.target.files?.[0];e.target.value="";if(file)await novoAudio(file,file.name||`relato-${Date.now()}.webm`);};

  // ---- Foto ----
  const enviarFoto = async envio => {
    if(!envio||envio.enviando||envio.escopo!==escopoFotoRef.current)return;
    envio.enviando=true;
    const vigente=()=>envioFotoRef.current===envio&&envio.escopo===escopoFotoRef.current;
    setSubindo(true);
    setFalhaFoto("");
    try {
      if(!envio.foto){
        try{envio.dataUrl ||= await comprimirImagem(envio.arquivo);}
        catch(error){
          // Imagem que o aparelho não lê (HEIC, arquivo grande): repetir o envio não resolve.
          if(vigente()){envioFotoRef.current=null;setSubindo(false);setFalhaFoto(error?.message||"Não foi possível ler esta foto. Escolha outra imagem.");}
          return;
        }
        if(!vigente())return;
        const resp=await enviarArquivoOneDrive({...envio.destino,dataUrl:envio.dataUrl,fileName:`foto-${envio.id}.jpg`});
        if(!resp.ok||!resp.url)throw new Error("envio");
        envio.foto={url:resp.url,legenda:"",path:resp.path||resp.item?.id||""};
      }
      if(!vigente())return;
      const result=await salvarRDO(r=>{
        const fotos=r.fotos||[];
        return fotos.some(f=>f.url===envio.foto.url||(envio.foto.path&&f.path===envio.foto.path))
          ?r:{...r,fotos:[...fotos,envio.foto]};
      },envio);
      if(!vigente())return;
      if(!result?.ok||result.offlineQueued)throw new Error("salvamento");
      envioFotoRef.current=null;
      setSubindo(false);
      showToast?.("Foto adicionada ao diário");
    } catch {
      if(vigente())setFalhaFoto(envio.foto?"A foto foi enviada, mas o diário ainda não confirmou o salvamento.":"Não foi possível enviar a foto. Você pode tentar de novo.");
    } finally {
      envio.enviando=false;
      if(vigente())setSubindo(false);
    }
  };
  const estiloSeletorFoto={ height: 100, borderRadius: "var(--arcd-radius-control)", border: "2px dashed var(--arcd-border-default)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: subindo ? "wait" : "pointer", color: "var(--arcd-text-secondary)", background: "var(--arcd-surface-muted)" };
  const escolherFoto = e => {
    const arquivo=e.target.files?.[0];
    e.target.value="";
    if(!arquivo||envioFotoRef.current?.enviando)return;
    const envio={arquivo,id:`${uid()}-${Date.now()}`,escopo:escopoFoto,destino:destinoDiario()};
    envioFotoRef.current=envio;
    void enviarFoto(envio);
  };
  const escolherAnexoRdo = async e => {
    const file=e.target.files?.[0]; if(!file)return; setSubindoAnexo(true);
    try{const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});const resp=await enviarArquivoOneDrive({...destinoDiario(),dataUrl,fileName:file.name});if(!resp.ok)throw new Error(resp.error||"Falha no envio.");if((await salvarRDO(r=>({...r,anexos:[...(r.anexos||[]),{id:resp.item.id,nome:resp.item.name,url:resp.item.webUrl,tipo:file.type,tamanho:file.size}]})))?.ok)showToast?.("Anexo salvo no diário.");}catch(err){showToast?.(err.message||"Falha ao enviar anexo.","error");}finally{setSubindoAnexo(false);e.target.value="";}
  };
  const setLegenda = (url, legenda) => salvarRDO(r => {
    r.fotos = (r.fotos || []).map(f => f.url === url ? { ...f, legenda } : f);
    return r;
  });

  const escopoProposta=JSON.stringify([escopoFoto,rdo.id]);
  const propostaAtual=propostaRdo?.escopo===escopoProposta?propostaRdo:null;
  let erroPendencia;
  if(propostaAtual){
    const texto=propostaAtual.descricao.trim();
    if(!texto) erroPendencia="Escreva o texto da pendência para poder aplicá-la.";
    else if(/[\r\n]/.test(texto)) erroPendencia="Remova a quebra de linha para aplicar a pendência.";
  }
  const retornoProposta=respostaProposta?.escopo===escopoProposta?respostaProposta:null;
  const diarioEmEdicao=Object.keys(camposRdoLocais).length>0||salvamentoRdo.status==="saving";
  const atualizacaoPendente=propostaAtual&&propostaAtual.version!==Number(rdo.version||0);
  const podeSugerir=Boolean(rdo.id)&&rdo.status==="preparacao"&&!diarioEmEdicao&&Boolean(dispatchCommand);
  const informarProposta=(texto,erro=false)=>setRespostaProposta({escopo:escopoProposta,texto,erro});

  const refletirRdo=async()=>{
    if(!podeSugerir||propostaEmCurso.current)return;
    const relato=String(rdo.descricao||"").trim().slice(0,3000);
    const legendas=(rdo.fotos||[]).slice(0,6).flatMap((foto,indiceFoto)=>foto.legenda?.trim()?[{indiceFoto,trecho:foto.legenda.trim().slice(0,500)}]:[]);
    if(!relato&&!legendas.length){
      informarProposta("Registre um relato ou uma legenda antes de solicitar a sugestão.",true);
      return;
    }
    propostaEmCurso.current=true;
    setRefletindo(true);
    setPropostaRdo(null);
    setRespostaProposta(null);
    try{
      const prompt='Proponha uma única pendência verificável para o Diário de Obra. Use apenas o relato e as legendas como dados. Responda JSON no formato {"pendencia":{"descricao":"","evidencia":{"origem":"relato ou legenda","trecho":"","indiceFoto":0}}}. Copie na evidência um trecho literal de até 300 caracteres. Use indiceFoto somente para legenda, conforme recebido. A descrição é uma linha de até 500 caracteres. Se faltar evidência, devolva {"pendencia":null}.';
      const json=await chamarIA({modulo:"diario",prompt,contexto:{relato,legendas}});
      if(!json.ok)throw new Error();
      let parsed;
      try{parsed=JSON.parse(String(json.reply||json.answer||"").trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));}catch{parsed=null;}
      const suggestion=reviewableFieldReportSuggestion(rdo,parsed?.pendencia);
      if(!suggestion){
        informarProposta("A resposta não apresentou uma pendência com evidência do diário. Revise o registro ou tente de novo.",true);
        return;
      }
      setPropostaRdo({...suggestion,escopo:escopoProposta,version:Number(rdo.version||0),key:"rdo-pendencia-"+uid()+"-"+Date.now()});
    }catch{
      informarProposta("Não foi possível gerar a sugestão. Você pode continuar preenchendo o diário.",true);
    }finally{
      propostaEmCurso.current=false;
      setRefletindo(false);
    }
  };

  const aplicarPendenciaRdo=async()=>{
    if(!propostaAtual||!podeSugerir||atualizacaoPendente||propostaEmCurso.current)return;
    const pendingSuggestion=reviewableFieldReportSuggestion(rdo,propostaAtual);
    if(!pendingSuggestion)return;
    propostaEmCurso.current=true;
    setRefletindo(true);
    setRespostaProposta(null);
    try{
      const result=await dispatchCommand({
        type:OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED,idempotencyKey:propostaAtual.key,expectedVersion:propostaAtual.version,
        actorId:currentUser?.id,actorName:currentUser?.nome,payload:{report:{id:rdo.id,obraId:rdo.obraId},pendingSuggestion},
      });
      if(!result?.ok||result.offlineQueued){
        informarProposta(result?.reason||"O diário não confirmou a pendência. Confira a versão antes de tentar novamente.",true);
        return;
      }
      setPropostaRdo(null);
      informarProposta("Pendência aplicada ao rascunho.");
    }catch{
      informarProposta("Não foi possível confirmar a pendência. Tente novamente.",true);
    }finally{
      propostaEmCurso.current=false;
      setRefletindo(false);
    }
  };


  const presentes = (rdo.presencas || []).filter(p => p.status === "presente").length;
  const meios = (rdo.presencas || []).filter(p => p.status === "meio").length;
  const completionRdo=fieldReportCompletion({...rdo,...camposRdoLocais});
  const requisitosAntesRevisaoOk=completionRdo.checks.filter(item=>item.id!=="revisao").every(item=>item.complete);
  const somenteLeituraRdo=fieldReportIsReadOnly(rdo);
  const salvarNovamenteRdo=()=>ultimoSalvamentoFalhoRdoRef.current&&salvarRDO(ultimoSalvamentoFalhoRdoRef.current);
  const irParaEtapa=id=>document.getElementById(`rdo-etapa-${id}`)?.scrollIntoView({behavior:"smooth",block:"start"});
  const voltarHistoricoRdo=async()=>{const result=await sincronizarCamposRdo();if(result.ok&&ultimoSalvamentoFalhoRdoRef.current&&salvamentoRdo.status==="error"&&!await confirmar({title:"Sair sem salvar a última alteração?",description:"Ela não foi confirmada pelo servidor. Use Tentar novamente antes de sair para não perdê-la.",confirmLabel:"Sair sem salvar",tone:"danger"}))return;if(result.ok)setModoRdo("lista");else showToast?.("Há alterações que ainda não foram confirmadas. Tente novamente antes de sair.","error");};

  if (!obras.length) {
    return <EmptyState title={UI_TEXT.feedback.workUnavailable} description="Cadastre uma obra para abrir o diário."/>;
  }

  if (modoRdo === "lista") {
    const activeFilters=[inicioRdo,fimRdo,filtroObraRdo!=="all",filtroStatusRdo!=="all",filtroClimaRdo!=="all"].filter(Boolean).length;
    const limpar=<Btn v="secondary" onClick={()=>{setInicioRdo("");setFimRdo("");setFiltroObraRdo("all");setFiltroStatusRdo("all");setFiltroClimaRdo("all");setBuscaRdo("");}}>Limpar filtros</Btn>;
    const search=<Inp value={buscaRdo} onChange={setBuscaRdo} label="Pesquisar" placeholder="Código, obra ou descrição"/>;
    return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
      <PageHero
        eyebrow="Engenharia de campo"
        title="Diário de obra"
        description={contar((data.rdos||[]).length,"relatório registrado","relatórios registrados")}
        actions={<Btn onClick={novoRdo}><Ic n="plus"/> Novo relatório</Btn>}
      />
      {!isDesktop&&search}
      <TaskDisclosure enabled={!isDesktop} summary={activeFilters?`Filtros · ${contar(activeFilters,"ativo","ativos")}`:"Filtros"}>
      <div style={{display:"grid",gridTemplateColumns:cols(1,2,4),gap:"var(--arcd-space-2)",background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2)"}}>
        {isDesktop&&search}
        <Inp value={inicioRdo} onChange={setInicioRdo} type="date" label="Data inicial"/>
        <Inp value={fimRdo} onChange={setFimRdo} type="date" label="Data final"/>
        <Sel value={filtroObraRdo} onChange={setFiltroObraRdo} label="Obra" options={[{v:"all",l:"Todas"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
        <Sel value={filtroStatusRdo} onChange={setFiltroStatusRdo} label="Status" options={[{v:"all",l:"Todos"},{v:"preparacao",l:"Em preparação"},{v:"concluido",l:"Concluído"},{v:"cancelado",l:"Cancelado"}]}/>
        <Sel value={filtroClimaRdo} onChange={setFiltroClimaRdo} label="Clima" options={[{v:"all",l:"Todos"},...CLIMA_OPC.map(o=>({v:o.v,l:o.l}))]}/>
      </div>
      </TaskDisclosure>
      {(activeFilters>0||buscaRdo)&&rdosFiltrados.length>0&&<div>{limpar}</div>}
      {paginaRdos.pageCount>1&&<RecordListPagination pagination={paginaRdos} label="relatórios" singular={/** @type {any} */ ("relatório")}/>}
      <div style={{display:"grid",gridTemplateColumns:cols(1,2,3),gap:"var(--arcd-space-2)"}}>
        {paginaRdos.rows.map(item=>{const obra=obraPorIdRdo.get(item.obraId);const statusLabel=item.status==="concluido"?"Concluído":item.status==="cancelado"?"Cancelado":"Em preparação";const statusColor=item.status==="concluido"?C.muted:item.status==="cancelado"?C.red:C.orange;return <article key={item.id} className="rdo-history-card" data-status={item.status||"preparacao"}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}><div><b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>RDO-{String(item.codigo||0).padStart(3,"0")} · {fmtDate(item.data)}</b><p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{obra?.name||"Obra removida"}</p></div><Badge color={statusColor}>{statusLabel}</Badge></div>
          <p className="brk" style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-2)",lineHeight:"var(--arcd-line-height-normal)"}}>{[item.descricao,item.ocorrencias,item.pendencias].filter(Boolean).join(" · ")||item.responsavel||"Sem descrição informada."}</p>
          {item.status==="cancelado"&&<p className="rdo-cancel-reason"><b>Motivo do cancelamento:</b> {item.motivoCancelamento||"Não informado"}</p>}
          {(item.fotos||[]).length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>{item.fotos.slice(0,4).map((foto,i)=><StandardButton variant="secondary" key={foto.url} onClick={()=>setFotoPreviewRdo({foto,item,index:i})} title="Ver foto" className="rdo-history-photo"><CompanyAssetImage src={foto.url} alt={foto.legenda||`Foto ${i+1}`} style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>{i===3&&item.fotos.length>4&&<span style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",background:"var(--arcd-surface-overlay)",color:"var(--arcd-text-inverse)",fontWeight:"var(--arcd-font-weight-semibold)"}}>+{item.fotos.length-4}</span>}</StandardButton>)}</div>}
          {<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>{[[...new Set(Object.values(item.clima||{}).filter(Boolean))].map(v=>CLIMA_OPC.find(o=>o.v===v)?.l||v).join(" e "),item.servicos?.length&&contar(item.servicos.length,"serviço","serviços"),item.fotos?.length&&contar(item.fotos.length,'foto','fotos'),item.anexos?.length&&contar(item.anexos.length,'documento','documentos')].filter(Boolean).join(' · ')}</p>}
          <div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}><Btn size="sm" v="secondary" onClick={()=>abrirRdo(item)}><Ic n={fieldReportIsReadOnly(item)?"eye":"edit"}/> {fieldReportIsReadOnly(item)?"Consultar":"Abrir e editar"}</Btn><Btn size="sm" v="secondary" onClick={()=>imprimirRdo(item)}><Ic n="fileText"/> PDF</Btn>{menuCancelar(item,undefined,<Btn size="sm" v="secondary" loading={duplicando===item.id} onClick={()=>enviarCopia(item.id,()=>duplicarRdo(item))}><Ic n="copy"/> Duplicar</Btn>)}</div>
        </article>})}
        {!rdosFiltrados.length&&(()=>{const total=(data.rdos||[]).length;const soObra=!inicioRdo&&!fimRdo&&filtroStatusRdo==="all"&&filtroClimaRdo==="all"&&!buscaRdo;
          if(!total)return <div className="rdo-empty"><strong>Nenhum diário registrado ainda</strong><p>O diário registra o dia na obra: equipe, clima, serviços e fotos. Use Novo relatório para começar.</p></div>;
          if(soObra&&filtroObraRdo!=="all")return <div className="rdo-empty"><strong>Nenhum diário desta obra ainda</strong><p>Use Novo relatório para registrar o primeiro dia desta obra.</p><Btn v="secondary" onClick={()=>setFiltroObraRdo("all")}>Ver diários de todas as obras</Btn></div>;
          return <div className="rdo-empty"><strong>Nenhum diário encontrado</strong><p>Ajuste os filtros ou limpe a pesquisa para ver outros registros.</p>{limpar}</div>;})()}
      </div>
      {fotoPreviewRdo&&<Modal title={`RDO-${String(fotoPreviewRdo.item.codigo||0).padStart(3,"0")} · Foto ${fotoPreviewRdo.index+1}`} onClose={()=>setFotoPreviewRdo(null)} wide><CompanyAssetImage src={fotoPreviewRdo.foto.url} alt={fotoPreviewRdo.foto.legenda||"Foto do diário"} style={{display:"block",width:"100%",maxHeight:"70vh",objectFit:"contain",background:"var(--arcd-surface-inverse)",borderRadius:"var(--arcd-radius-control)"}}/>{fotoPreviewRdo.foto.legenda&&<p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-2)"}}>{fotoPreviewRdo.foto.legenda}</p>}<Btn full v="secondary" onClick={()=>setFotoPreviewRdo(null)} style={{marginTop:"var(--arcd-space-2)"}}>Fechar</Btn></Modal>}
    </div>;
  }

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>

      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
        <StandardButton variant="secondary" onClick={voltarHistoricoRdo}>← Histórico dos diários</StandardButton>
        <div style={{display:"flex",gap:"var(--arcd-space-1)"}}>
          {rdo.id&&<Btn size="sm" v="secondary" onClick={()=>imprimirRdo(rdo)}><Ic n="fileText"/> PDF</Btn>}
          {rdo.status==="concluido"&&currentUser?.role==="admin"&&<Btn size="sm" v="secondary" onClick={reabrirRdo}><Ic n="edit"/> Reabrir como administrador</Btn>}
          {!somenteLeituraRdo&&<Btn size="sm" v="primary" aria-label="Concluir relatório" onClick={concluirRdo} disabled={!completionRdo.complete} title={!completionRdo.complete?`Pendente: ${completionRdo.pending.map(item=>item.label).join(", ")}`:"Concluir e bloquear o RDO"}><Ic n="check"/> Concluir relatório</Btn>}
          {rdo.id&&!somenteLeituraRdo&&menuCancelar(rdo,()=>setModoRdo("lista"))}
        </div>
      </div>
      <div className="rdo-document-status" data-status={rdo.status||"preparacao"}>
        <div><b>RDO-{String(rdo.codigo||0).padStart(3,"0")}</b><p>{somenteLeituraRdo?rdo.status==="cancelado"?"Documento cancelado e preservado no histórico.":"Documento concluído e bloqueado para edição.":`${contar(completionRdo.pending.length,'requisito pendente','requisitos pendentes')} para concluir.`}</p></div><Badge color={rdo.status==="concluido"?C.green:rdo.status==="cancelado"?C.red:C.orange}>{rdo.status==="concluido"?"Concluído":rdo.status==="cancelado"?"Cancelado":"Em preparação"}</Badge>
      </div>
      <div className="rdo-save-state" data-state={salvamentoRdo.status} role={salvamentoRdo.status==="error"?"alert":"status"} aria-live="polite"><span>{salvamentoRdo.status==="local"?"Alterações locais":salvamentoRdo.status==="saving"?"Sincronizando":salvamentoRdo.status==="error"?"Falha ao salvar":salvamentoRdo.status==="saved"?`Salvo às ${new Date(salvamentoRdo.at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`:"Pronto para registrar"}</span><p>{salvamentoRdo.message||"As alterações serão confirmadas pelo servidor."}</p>{salvamentoRdo.status==="error"&&ultimoSalvamentoFalhoRdoRef.current&&<StandardButton variant="secondary" onClick={salvarNovamenteRdo}>Tentar novamente</StandardButton>}</div>

      <nav className="rdo-stepper" aria-label="Etapas obrigatórias do Diário de Obra">{completionRdo.checks.map((check,index)=><StandardButton variant="secondary" type="button" key={check.id} data-complete={check.complete} aria-label={`${check.label}: ${check.complete?"concluída":"pendente"}`} onClick={()=>irParaEtapa(check.id)}><span>{check.complete?"✓":index+1}</span><b>{check.label}</b><small>{check.complete?"Concluída":"Pendente"}</small></StandardButton>)}</nav>

      <fieldset className="rdo-editor-fields" disabled={somenteLeituraRdo}>

      {/* Seletor de obra + data */}
      <div id="rdo-etapa-contexto" className="rdo-section-anchor" style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap", alignItems: "flex-end" }}>
        <div style={{ flex: 2, minWidth: 160 }}>
          {obraIdFixo
            ? <Inp label="Obra" value={(data.obras||[]).find(o=>o.id===obraIdFixo)?.name||"Obra atual"} onChange={()=>{}} disabled/>
            : <Sel label="Obra" value={obraId} onChange={valor=>trocarContextoRdo("obra",valor)}
                 options={obras.map(o => ({ v: o.id, l: o.name }))} />}
        </div>
        <div style={{ flex: 1, minWidth: 130 }}>
          <Inp label="Data" type="date" value={dataRDO} onChange={valor=>trocarContextoRdo("data",valor)} />
        </div>
      </div>

      <Bloco id="rdo-etapa-relato" titulo="Descrição detalhada e atividades planejadas">
        <label className="rdo-field-label" htmlFor="rdo-descricao">Relato do dia <span>obrigatório</span></label><TextareaControl id="rdo-descricao" value={valorCampoRdo("descricao")} onChange={e=>editarCampoRdo("descricao",e.target.value)} onBlur={()=>confirmarCampoRdo("descricao")} placeholder="Objetivo da visita, serviços planejados, verificações, decisões e evolução observada..." rows={5} className="rdo-textarea"/>
      </Bloco>

      <Bloco titulo="Relato por voz · opcional" acao={<div style={{display:"flex",gap:"var(--arcd-space-1)"}}><Btn size="sm" v={gravandoVoz?"danger":"info"} onClick={gravandoVoz?pararVoz:iniciarVoz} disabled={enviandoAudio}><Ic n={gravandoVoz?"stop":"mic"}/> {gravandoVoz?"Parar e salvar":"Gravar relato"}</Btn><FilePicker buttonLabel="Selecionar áudio" accept="audio/*" disabled={enviandoAudio} onChange={escolherAudioRdo} className="rdo-file-action"></FilePicker></div>}>
        {gravandoVoz&&<div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",color:"var(--arcd-danger-text)",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",marginBottom:"var(--arcd-space-2)"}}><span style={{width:9,height:9,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-danger-text)",boxShadow:"0 0 0 5px color-mix(in srgb, var(--arcd-danger-text) 9%, transparent)"}}/>Gravando e transcrevendo em português...</div>}
        <label className="rdo-field-label" htmlFor="rdo-transcricao">Transcrição revisável</label><TextareaControl id="rdo-transcricao" value={valorCampoRdo("transcricaoVoz")} onChange={e=>editarCampoRdo("transcricaoVoz",e.target.value)} onBlur={()=>confirmarCampoRdo("transcricaoVoz")} placeholder="A transcrição aparece aqui. Você também pode revisar ou complementar o relato antes da análise." rows={4} className="rdo-textarea"/>
        {(rdo.audios||[]).length>0&&<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>{rdo.audios.map(a=><div key={a.id||a.url} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2)",background:"var(--arcd-surface-muted)",borderRadius:"var(--arcd-radius-control)"}}><a href={a.url} target="_blank" rel="noreferrer" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>▶ {a.nome}</a><StandardButton variant="secondary" aria-label={`Remover áudio ${a.nome}`} onClick={()=>removerDoRdo("audios",a)}>×</StandardButton></div>)}</div>}
        {enviandoAudio&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",marginTop:"var(--arcd-space-2)"}}>Enviando áudio para a pasta do diário no OneDrive...</p>}
        {audiosFalhos.map(envio=><div key={envio.link} className="rdo-save-state" data-state="error"><p role="alert">{envio.erro} Gravação de {envio.origem}.</p><StandardButton variant="secondary" disabled={enviandoAudio} onClick={()=>enviarAudioRdo(envio)}>Tentar enviar áudio novamente</StandardButton><a href={envio.link} download={envio.nome}>Baixar áudio</a></div>)}
        {avisoRemovido("audios","Áudio removido do diário.")}
      </Bloco>

      {!rdoExistente && (
        <div style={{ background: "color-mix(in srgb, var(--arcd-action-primary) 7%, transparent)", border: "var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 27%, transparent)",
                      borderRadius: "var(--arcd-radius-control)", padding: "var(--arcd-space-2) var(--arcd-space-3)" }}>
          <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-muted)" }}>
            Novo diário para {fmtDate(dataRDO)}. Confirme o clima, registre o relato e ao menos um serviço. O indicador acima mostra quando cada alteração chegar ao servidor.
          </p>
        </div>
      )}

      {/* CLIMA */}
      <Bloco id="rdo-etapa-clima" titulo="Clima do dia · manhã e tarde obrigatórias" acao={<SelectControl aria-label="Aplicar o mesmo clima aos três períodos" defaultValue="" onChange={e=>{if(e.target.value){aplicarClimaTodos(e.target.value);e.target.value="";}}} className="rdo-apply-all"><option value="">Aplicar a todos...</option>{CLIMA_OPC.map(o=><option key={o.v} value={o.v}>{o.l}</option>)}</SelectControl>}>
        <div style={{marginBottom:"var(--arcd-space-2)",padding:"var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
          <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>Responsável pelo registro · automático</p>
          <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{rdo.responsavel||responsavelAutomatico?.nome||"Nenhum usuário identificado"}</p>
          {currentUser?.nome&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Lançado por {rdo.registradoPor||currentUser.nome}</p>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "var(--arcd-space-2)" }}>
          {[["manha", "Manhã"], ["tarde", "Tarde"], ["noite", "Noite (opcional)"]].map(([p, lbl]) => (
            <div key={p}>
              <label htmlFor={`rdo-clima-${p}`} className="rdo-field-label">{lbl}</label>
              <SelectControl id={`rdo-clima-${p}`} value={rdo.clima?.[p]||""} onChange={e => setClima(p, e.target.value)}>
                <option value="">Não informado</option>
                {CLIMA_OPC.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
              </SelectControl>
            </div>
          ))}
        </div>
      </Bloco>

      {/* SERVICOS EXECUTADOS */}
      <Bloco id="rdo-etapa-execucao" titulo="Serviços executados · obrigatório"
             acao={<Btn v="secondary" size="sm" onClick={() => setServicoModal({ novo: true })}>+ Serviço</Btn>}>
        {avisoRemovido("servicos","Serviço removido do diário.")}
        {atividadesPrevistas.length>0&&<div><p>Atividades previstas no planejamento para este dia — confirme o que foi realmente executado:</p>{atividadesPrevistas.filter(task=>!(rdo.servicos||[]).some(service=>service.tarefaId===task.id)).map(task=><StandardButton key={task.id} variant="secondary" onClick={()=>setServicoModal({novo:true,tarefaId:task.id})}>Levantar {task.nome}</StandardButton>)}</div>}
        <p>O engenheiro levanta as atividades diariamente. Produção, equipe e horários alimentam as previsões após conclusão e revisão técnica.</p>
        <p>Ponto do dia: {contar(pontoDoDia.filter(row=>['P','M'].includes(row.status)).length,'pessoa','pessoas')} com presença; {pontoDoDia.filter(row=>row.hours!==null).reduce((total,row)=>total+row.hours,0).toLocaleString('pt-BR')} horas com horários completos. Presenças já registradas aparecem na equipe sem digitação repetida.</p>
        {(rdo.servicos || []).length === 0 ? (
          <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)", lineHeight: "var(--arcd-line-height-normal)" }}>
            Indique quais serviços foram executados hoje. O progresso lançado aqui
            alimenta a medição de evolução da obra automaticamente.
          </p>
        ) : (
          (rdo.servicos || []).map(s => {
            const tarefa = tarefas.find(t => t.id === s.tarefaId);
            return (
              <div key={s.tarefaId} className="rdo-service-entry"><RecordAction type="button" onClick={() => setServicoModal({ servico: s })} layout="row" className="rdo-service-row">
                <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--arcd-space-2)" }}>
                  <span className="brk" style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>
                    {tarefa?.nome || s.descricao || "Serviço"}
                  </span>
                  <span style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-action-primary)", flexShrink: 0 }}>{s.progressoAte}%</span>
                </div>
                <div style={{ marginTop: "var(--arcd-space-1)", height: 5, background: "var(--arcd-border-default)", borderRadius: "var(--arcd-radius-pill)", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${s.progressoAte}%`, background: "var(--arcd-action-primary)", borderRadius: "var(--arcd-radius-pill)" }} />
                </div>
                {s.obs && <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-1)" }}>{s.obs}</p>}
                {((s.equipe || []).length > 0 || (s.tercIds || []).length > 0) && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--arcd-space-1)", marginTop: "var(--arcd-space-1)" }}>
                    {(s.equipe || []).map(id => {
                      const emp = employeePorId.get(id);
                      return emp ? <span key={id} style={{ fontSize:"var(--arcd-type-caption)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-action-primary)", background: "color-mix(in srgb, var(--arcd-action-primary) 8%, transparent)", borderRadius: "var(--arcd-radius-control)", padding: "var(--arcd-space-half) var(--arcd-space-1)" }}>{emp.name.split(" ")[0]}</span> : null;
                    })}
                    {(s.tercIds || []).map(id => {
                      const terc = tercPorId.get(id);
                      return terc ? <span key={id} style={{ fontSize:"var(--arcd-type-caption)", fontWeight:"var(--arcd-font-weight-semibold)", color: specInfo(terc.specialty).color, background: `${specInfo(terc.specialty).color}14`, borderRadius: "var(--arcd-radius-control)", padding: "var(--arcd-space-half) var(--arcd-space-1)" }}>{terc.name.split(" ")[0]} ⚙</span> : null;
                    })}
                  </div>
                )}
              </RecordAction>
              <ul aria-label={`Levantamento registrado de ${tarefa?.nome||s.descricao||"serviço"}`}>{dailyProductionReportLines(data,rdo,s).map((line,index)=><li key={index}>{line}</li>)}</ul>
              </div>
            );
          })
        )}
      </Bloco>

      {/* EFETIVO / PONTO */}
      <Bloco titulo={`Efetivo e presenças${presentes ? ` (${presentes} presentes${meios ? ` + ${meios} meio período` : ""})` : ""}`} acao={empregadosObra.length?<Btn size="sm" v="secondary" onClick={marcarTodosPresentesRdo}>Marcar todos presentes</Btn>:null}>
        <p className="rdo-help">Escolha um estado explícito para cada pessoa. A presença já lançada no ponto aparece como sugestão; o diário não altera o ponto nem a folha.</p>
        {divergenciasPonto.length>0&&<Alert variant="warning" role="status"><AlertDescription>{contar(divergenciasPonto.length,"presença diferente do ponto","presenças diferentes do ponto")}: {divergenciasPonto.map(d=>`${d.name} (diário: ${d.diario}; ponto: ${d.ponto})`).join(" · ")}. Corrija o ponto em Ponto por obra ou ajuste o diário.</AlertDescription></Alert>}
        {empregadosObra.length>8&&<StandardInput className="rdo-list-search" value={buscaEquipeRdo} onChange={e=>setBuscaEquipeRdo(e.target.value)} placeholder="Pesquisar funcionário..." aria-label="Pesquisar funcionário no efetivo"/>}
        {empregadosObra.length === 0 ? (
          <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)" }}>Nenhum funcionário lotado nesta obra.</p>
        ) : (
          <div className="rdo-attendance-list">
            {empregadosObra.filter(emp=>!buscaEquipeRdo||emp.name.toLocaleLowerCase("pt-BR").includes(buscaEquipeRdo.toLocaleLowerCase("pt-BR"))).map(emp => {
              const st = presencaDe(emp.id);
              return (
                <div key={emp.id} className="rdo-attendance-row"><strong>{emp.name}</strong><div role="group" aria-label={`Presença de ${emp.name}`}>{[["presente","Presente"],["meio","Meio período"],["falta","Falta"],["","Limpar"]].map(([value,label])=><StandardButton variant="secondary" type="button" key={label} data-state={value||"clear"} aria-pressed={st===value} onClick={()=>setPresencaRdo(emp.id,value)}>{label}</StandardButton>)}</div></div>
              );
            })}
          </div>
        )}
      </Bloco>

      {/* TERCEIRIZADOS NA OBRA */}
      <Bloco titulo={(() => {
        const pres = (rdo.terceirizados || []).filter(t => t.status === "presente").length;
        return `Terceirizados${pres ? ` (${pres} trabalhando)` : ""}`;
      })()}>
        <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginBottom: "var(--arcd-space-2)", lineHeight: "var(--arcd-line-height-normal)" }}>
          Escolha o estado de cada contrato e, quando houver trabalho, selecione a etapa executada.
        </p>
        {terceirizadosObra.length === 0 ? (
          <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)" }}>
            Nenhum terceirizado ativo nesta obra. Cadastre em Terceirizados.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)" }}>
            {terceirizadosObra.map(terc => {
              const st = statusTerc(terc.id);
              const cor = st === "presente" ? C.green : st === "meio" ? C.yellow : st === "falta" ? C.red : C.border;
              const info = specInfo(terc.specialty);
              const etapaSel = (rdo.terceirizados || []).find(t => t.tercId === terc.id)?.etapaId || "";
              return (
                <div key={terc.id} style={{ border: `1.5px solid ${st ? cor : "var(--arcd-border-default)"}`,
                     background: st ? `${cor}0E` : "transparent", borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-2)" }}>
                  <div className="rdo-third-party-head"><div><strong>{terc.name}</strong><span>{info.l}</span></div><div role="group" aria-label={`Presença de ${terc.name}`}>{[["presente","Trabalhou"],["meio","Meio período"],["falta","Faltou"],["","Limpar"]].map(([value,label])=><StandardButton variant="secondary" type="button" key={label} aria-pressed={st===value} onClick={()=>setStatusTercRdo(terc.id,value)}>{label}</StandardButton>)}</div></div>
                  {/* Etapa do contrato - só quando presente/meio e o contrato tem etapas */}
                  {(st === "presente" || st === "meio") && (terc.etapas || []).length > 0 && (
                    <SelectControl value={etapaSel} onChange={e => setEtapaTerc(terc.id, e.target.value)}
                      className="mt-[var(--arcd-space-2)]">
                      <option value="">Etapa do contrato (opcional)...</option>
                      {terc.etapas.map(et => <option key={et.id} value={et.id}>{et.nome}</option>)}
                    </SelectControl>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Bloco>

      {/* EQUIPAMENTOS NA OBRA */}
      <Bloco titulo={(() => {
        const n = (rdo.equipamentos || []).filter(x => x.equipId).length;
        return `Equipamentos${n ? ` (${n} no diário)` : ""}`;
      })()}>
        <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginBottom: "var(--arcd-space-2)", lineHeight: "var(--arcd-line-height-normal)" }}>
          Toque para registrar quais equipamentos estiveram na obra hoje. Se quiser, informe as horas trabalhadas.
        </p>
        {equipamentosDaObra.length>8&&<StandardInput className="rdo-list-search" value={buscaEquipRdo} onChange={e=>setBuscaEquipRdo(e.target.value)} placeholder="Pesquisar equipamento..." aria-label="Pesquisar equipamento"/>}
        {equipamentosDaObra.length === 0 ? (
          <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)" }}>
            Nenhum equipamento cadastrado. Cadastre em Equipamentos.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-1)" }}>
            {equipamentosDaObra.filter(eq=>!buscaEquipRdo||String(eq.nome||"").toLocaleLowerCase("pt-BR").includes(buscaEquipRdo.toLocaleLowerCase("pt-BR"))).map(eq => {
              const noRdo = equipNoRdo(eq.id);
              const ativo = !!noRdo;
              return (
                <div key={eq.id} style={{ border: `1.5px solid ${ativo ? "var(--arcd-action-primary)" : "var(--arcd-border-default)"}`,
                     background: ativo ? "color-mix(in srgb, var(--arcd-action-primary) 5%, transparent)" : "transparent", borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-2)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)" }}>
                    <StandardButton variant="secondary" onClick={() => toggleEquip(eq.id)} aria-pressed={ativo} aria-label={`${ativo?"Remover":"Adicionar"} ${eq.nome} ${ativo?"do":"ao"} diário`} className="min-w-0 flex-1 justify-start text-left">
                      <span style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: ativo ? "var(--arcd-action-primary)" : "var(--arcd-text-primary)" }}>{eq.nome}</span>
                      {eq.categoria && <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginLeft: "var(--arcd-space-1)" }}>{eq.categoria}</span>}
                      <span className="rdo-equipment-state">{ativo?"No diário":"Não utilizado"}</span>{!eq.proprietarioId
                        ? <span style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-success-text)", marginLeft: "var(--arcd-space-1)", fontWeight:"var(--arcd-font-weight-semibold)" }}>PRÓPRIO</span>
                        : <span style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-action-primary)", marginLeft: "var(--arcd-space-1)", fontWeight:"var(--arcd-font-weight-semibold)" }}>TERCEIRO</span>}
                    </StandardButton>
                    <span style={{ width: 11, height: 11, borderRadius: "var(--arcd-radius-pill)", background: ativo ? "var(--arcd-action-primary)" : "var(--arcd-border-default)", flexShrink: 0 }} />
                  </div>
                  {ativo && (
                    <div style={{ display: "flex", alignItems: "center", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-2)" }}>
                      <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Horas trabalhadas:</span>
                      <StandardInput type="number" aria-label={`Horas trabalhadas de ${eq.nome}`} value={valorCampoRdo(`horas:${eq.id}`,noRdo.horas)} onChange={e => editarCampoRdo(`horas:${eq.id}`, e.target.value)} onBlur={() => confirmarCampoRdo(`horas:${eq.id}`)}
                        placeholder="0" style={{ width: 80, padding: "var(--arcd-space-1) var(--arcd-space-2)", borderRadius: "var(--arcd-radius-control)",
                          border: "var(--arcd-border-width) solid var(--arcd-border-default)", background: "var(--arcd-surface-card)", color: "var(--arcd-text-primary)", fontSize:"var(--arcd-type-control)" }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Bloco>

      {/* OCORRENCIAS */}
      <Bloco titulo="Ocorrências e observações · opcional">
        <label className="rdo-field-label" htmlFor="rdo-ocorrencias">Fatos relevantes, impedimentos e decisões</label><TextareaControl id="rdo-ocorrencias" value={valorCampoRdo("ocorrencias")} onChange={e=>editarCampoRdo("ocorrencias",e.target.value)} onBlur={()=>confirmarCampoRdo("ocorrencias")}
                  placeholder="Atrasos, impedimentos, visitas, acidentes, decisões tomadas..."
                  rows={3} style={{ width: "100%", padding: "var(--arcd-space-2) var(--arcd-space-3)", borderRadius: "var(--arcd-radius-control)",
                           border: "var(--arcd-border-width) solid var(--arcd-border-default)", background: "var(--arcd-surface-card)", color: "var(--arcd-text-primary)",
                           fontSize: "var(--arcd-type-control)", fontFamily: "var(--arcd-font-sans)", resize: "vertical" }} />
      </Bloco>

      <Bloco titulo="Pendências e providências · opcional">
        <label className="rdo-field-label" htmlFor="rdo-pendencias">Pendência, responsável, prazo e impacto</label><TextareaControl id="rdo-pendencias" value={valorCampoRdo("pendencias")} onChange={e=>editarCampoRdo("pendencias",e.target.value)} onBlur={()=>confirmarCampoRdo("pendencias")} placeholder="Pendência, responsável pela solução, prazo combinado e impacto..." rows={3} className="rdo-textarea"/>
      </Bloco>

      <Bloco titulo="Comentários e notas complementares · opcional">
        <label className="rdo-field-label" htmlFor="rdo-comentarios">Comentários do cliente, fiscalização ou equipe</label><TextareaControl id="rdo-comentarios" value={valorCampoRdo("comentarios")} onChange={e=>editarCampoRdo("comentarios",e.target.value)} onBlur={()=>confirmarCampoRdo("comentarios")} placeholder="Comentários do cliente, fiscalização, projetistas ou equipe..." rows={3} className="rdo-textarea"/>
      </Bloco>

      <Bloco titulo={`Documentos e anexos${(rdo.anexos||[]).length?` (${rdo.anexos.length})`:""}`}>
        {(rdo.anexos||[]).map(a=><div key={a.id||a.url} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><a href={a.url} target="_blank" rel="noreferrer" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{a.nome} ↗</a><StandardButton variant="secondary" aria-label={`Remover documento ${a.nome}`} onClick={()=>removerDoRdo("anexos",a)}>×</StandardButton></div>)}
        {avisoRemovido("anexos","Documento removido do diário.")}
        <FilePicker buttonLabel="Selecionar anexo" onChange={escolherAnexoRdo} disabled={subindoAnexo} style={{display:"inline-flex",alignItems:"center",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) dashed var(--arcd-action-primary)",borderRadius:"var(--arcd-radius-control)",color:"var(--arcd-action-primary)",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",cursor:subindoAnexo?"wait":"pointer"}}></FilePicker>
      </Bloco>

      {/* FOTOS */}
      <Bloco titulo={`Fotos${(rdo.fotos || []).length ? ` (${rdo.fotos.length})` : ""}`}>
        <div style={{ display: "grid", gridTemplateColumns: cols(1, 3, 4), gap: "var(--arcd-space-2)" }}>
          {(rdo.fotos || []).map(f => (
            <div key={f.url} style={{ position: "relative", borderRadius: "var(--arcd-radius-control)", overflow: "hidden",
                                      border: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
              <CompanyAssetImage src={f.url} alt={f.legenda || "Foto"} style={{ width: "100%", height: 100,
                   objectFit: "cover", display: "block" }} />
              <StandardButton variant="secondary" onClick={() => removerDoRdo("fotos",f)} aria-label={`Remover foto ${f.legenda||"sem legenda"}`} className="rdo-photo-remove">×</StandardButton>
              <div className="rdo-photo-caption">
                <TextareaControl className="arcd-textarea-autosize" rows={3} value={valorCampoRdo(`legenda:${f.url}`,f.legenda)}
                  onChange={e=>editarCampoRdo(`legenda:${f.url}`,e.target.value)} onBlur={()=>confirmarCampoRdo(`legenda:${f.url}`)}
                  aria-label="Legenda da foto" placeholder="Legenda" />
              </div>
            </div>
          ))}
          {/* Câmera direta e galeria: capture faz o celular abrir só a câmera. */}
          <FilePicker buttonLabel="Usar câmera" accept="image/*" onChange={escolherFoto} disabled={subindo} inputProps={{"capture":"environment"}} style={estiloSeletorFoto}/>
          <FilePicker buttonLabel="Escolher da galeria" accept="image/*" onChange={escolherFoto} disabled={subindo} style={estiloSeletorFoto}/>
        </div>
        {avisoRemovido("fotos","Foto removida do diário.")}
        {subindo&&<p role="status">Enviando e salvando a foto…</p>}
        {falhaFoto&&<div className="rdo-save-state" data-state="error">
          <p role="alert">{falhaFoto}</p>
          {envioFotoRef.current&&<StandardButton variant="secondary" type="button" onClick={()=>enviarFoto(envioFotoRef.current)}>Tentar enviar foto novamente</StandardButton>}
        </div>}
      </Bloco>

      <Bloco titulo="Reflexão técnica por IA · opcional">
        {rdo.reflexaoIA?.texto&&<ScopeNote title="Reflexão anterior">{rdo.reflexaoIA.texto}</ScopeNote>}
        <FormSection title="Sugestão de pendência">
          {!propostaAtual&&<p>Revise uma pendência com base no relato ou nas legendas deste diário.</p>}
          {!propostaAtual&&<StandardButton variant="secondary" type="button" disabled={!podeSugerir||refletindo}
            onClick={refletirRdo}>{refletindo?"Buscando sugestão…":"Sugerir pendência"}</StandardButton>}
          {propostaAtual&&<>
            <ScopeNote title={propostaAtual.evidencia.origem==="relato"?"Evidência no relato":"Evidência na legenda da foto "+(propostaAtual.evidencia.indiceFoto+1)}>{propostaAtual.evidencia.trecho}</ScopeNote>
            <Textarea label="Pendência sugerida" rows={3} maxLength={500} disabled={refletindo}
              description="Escreva uma única pendência, sem pressionar Enter."
              error={erroPendencia}
              value={propostaAtual.descricao} onChange={event=>{const descricao=event.target.value;setPropostaRdo(proposta=>({...proposta,descricao}));}}/>
            {atualizacaoPendente&&<p role="status">O diário mudou. Rejeite a proposta e solicite outra com a versão atual.</p>}
            <div className="arcd-page-header__actions">
              <StandardButton variant="secondary" type="button" disabled={refletindo} onClick={()=>{
                setPropostaRdo(null);informarProposta("Sugestão rejeitada.");
              }}>Rejeitar sugestão</StandardButton>
              <StandardButton type="button" disabled={!podeSugerir||refletindo||atualizacaoPendente||!reviewableFieldReportSuggestion(rdo,propostaAtual)}
                onClick={aplicarPendenciaRdo}>{refletindo?"Aplicando…":"Aplicar pendência ao rascunho"}</StandardButton>
            </div>
          </>}
          {retornoProposta&&<p role={retornoProposta.erro?"alert":"status"}>{retornoProposta.texto}</p>}
        </FormSection>
      </Bloco>

      <Bloco id="rdo-etapa-revisao" titulo="Revisão obrigatória do engenheiro">
        <div style={{padding:"var(--arcd-space-3)",border:`var(--arcd-border-width) solid ${rdo.revisaoEngenheiro?.aprovado?"var(--arcd-success-text)":"var(--arcd-warning-text)"}55`,borderRadius:"var(--arcd-box-radius)",background:rdo.revisaoEngenheiro?.aprovado?"color-mix(in srgb, var(--arcd-success-text) 4%, transparent)":"color-mix(in srgb, var(--arcd-warning-text) 4%, transparent)"}}><label style={{display:"flex",alignItems:"flex-start",gap:"var(--arcd-space-2)",cursor:["engenheiro","engenheiro_auditor"].includes(currentUser?.role)&&requisitosAntesRevisaoOk?"pointer":"not-allowed"}}><ChoiceControl type="checkbox" checked={!!rdo.revisaoEngenheiro?.aprovado} disabled={!['engenheiro','engenheiro_auditor'].includes(currentUser?.role)||!requisitosAntesRevisaoOk} onChange={e=>{const aprovado=e.target.checked;salvarRDO(r=>({...r,revisaoEngenheiro:{...r.revisaoEngenheiro,aprovado,engenheiroId:aprovado?currentUser.id:"",engenheiro:aprovado?currentUser.nome:"",revisadoEm:aprovado?new Date().toISOString():""},atualizadoEm:new Date().toISOString()}));}}/><span><b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>Revisei o relato, o clima, os serviços e todas as evidências disponíveis.</b><p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginTop:"var(--arcd-space-1)"}}>Fotos, áudio e reflexão por IA são opcionais. O avanço físico e as pendências permanecem sob responsabilidade técnica do engenheiro.</p></span></label>{!requisitosAntesRevisaoOk&&<p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-2)"}}>Complete primeiro: {completionRdo.pending.filter(item=>item.id!=="revisao").map(item=>item.label).join(", ")}.</p>}{rdo.revisaoEngenheiro?.aprovado&&<p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-success-text)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-2)"}}>Revisado por {rdo.revisaoEngenheiro.engenheiro} em {new Date(rdo.revisaoEngenheiro.revisadoEm).toLocaleString("pt-BR")}</p>}{!["engenheiro","engenheiro_auditor"].includes(currentUser?.role)&&<p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-2)"}}>Aguardando revisão do engenheiro responsável.</p>}</div>
      </Bloco>

      </fieldset>

      {/* MODAL SERVICO */}
      {servicoModal && (
        <ModalServicoRDO
          data={data} report={rdo} initialTaskId={servicoModal.tarefaId||""}
          servico={servicoModal.servico}
          tarefas={tarefas}
          jaLancados={(rdo.servicos || []).map(s => s.tarefaId)}
          empregados={empregadosObra}
          terceirizados={terceirizadosObra}
          presencas={rdo.presencas || []}
          presencasTerc={rdo.terceirizados || []}
          onSalvar={async(s) => { const result=await upsertServico(s);if(result?.ok)setServicoModal(null); }}
          onRemover={servicoModal.servico ? () => { removerDoRdo("servicos",servicoModal.servico); setServicoModal(null); } : null}
          onClose={() => setServicoModal(null)}
        />
      )}
    </div>
  );
}

// Editor de servico executado: escolhe a tarefa, a etapa, lanca o progresso
// acumulado e marca quem executou (proprios + terceirizados). Maxima ligacao
// entre o diario, o planejamento e os contratos.
function ModalServicoRDO({ data, report, initialTaskId="", servico, tarefas, jaLancados, empregados = [], terceirizados = [], presencas = [], presencasTerc = [], onSalvar, onRemover, onClose }) {
  const [tarefaId, setTarefaId] = useState(servico?.tarefaId || initialTaskId);
  const [prog, setProg] = useState(String(servico?.progressoAte ?? 0));
  const [obs, setObs] = useState(servico?.obs || "");
  const [equipe, setEquipe] = useState(servico?.equipe || []);
  const [tercIds, setTercIds] = useState(servico?.tercIds || []);
  const [erro,setErro]=useState("");
  const budget=productionBudget(data,report.obraId);
  const [production,setProduction]=useState(()=>{if(servico)return {...servico};const item=suggestedBudgetItem(tarefas.find(row=>row.id===initialTaskId),budget);return {budgetId:budget?.id||'',budgetItemId:item?.id||'',budgetQuantity:item?.quantidade??'',unidade:item?.unidade||'',quantidadeDia:'',horasPorPessoa:{}};});
  const setProductionPatch=patch=>setProduction(previous=>({...previous,...patch}));
  const selectTask=id=>{setTarefaId(id);if(id!==tarefaId){const item=suggestedBudgetItem(tarefas.find(row=>row.id===id),budget);setProduction({budgetQuantity:item?.quantidade??'',budgetId:budget?.id||'',budgetItemId:item?.id||'',unidade:item?.unidade||'',quantidadeDia:'',horasPorPessoa:{}});}};

  const disponiveis = tarefas.filter(t =>
    t.id === tarefaId || !jaLancados.includes(t.id));
  const tarefa = tarefas.find(t => t.id === tarefaId);

  // Sugere quem já está marcado como presente no dia - o caso comum é a equipe
  // presente ser a que executou. O usuário refina se precisar.
  const presentesIds = new Set([...presencas.filter(p => ["presente","meio"].includes(p.status)).map(p => p.empId),...dailyWorkforce(data,report.obraId,report.data).filter(row=>["P","M"].includes(row.status)).map(row=>row.employeeId)]);
  const tercPresentesIds = new Set(presencasTerc.filter(t => t.status !== "falta").map(t => t.tercId));

  const toggle = (lista, setLista, id) =>
    setLista(lista.includes(id) ? lista.filter(x => x !== id) : [...lista, id]);

  const [salvando,enviar]=useEnvioUnico();
  const salvar = () => {
    if (!tarefaId) return;
    if(Number(prog||0)<=0&&!String(obs||"").trim()){setErro("Informe avanço maior que 0% ou descreva o serviço realizado sem avanço físico.");return;}
    setErro("");
    const payload={...production, tarefaId, etapaId: tarefa?.etapaId || "", descricao: tarefa?.nome || "",
               progressoAte: Math.max(0, Math.min(100, Number(prog) || 0)),
               equipe, tercIds, obs };
    payload.horasPorPessoa=Object.fromEntries(Object.entries(payload.horasPorPessoa||{}).filter(([id])=>equipe.includes(id)));
    const check={...report,productionVersion:1,servicos:[...(report.servicos||[]).filter(row=>row.tarefaId!==tarefaId),payload]};
    const errors=validateProduction(data,check,{onlyTaskId:tarefaId});if(errors.length){setErro(errors.join(' '));return;}
    enviar('servico',()=>onSalvar(payload));
  };

  return (
    <Modal title={servico ? "Serviço executado" : "Novo serviço"} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        <Sel label="Serviço (do planejamento)" value={tarefaId} onChange={selectTask}
             options={[{ v: "", l: "Escolha..." }, ...disponiveis.map(t => ({ v: t.id, l: t.nome }))]} />
        {tarefa && (tarefa.etapaNome || tarefa.custo > 0) && (
          <div style={{ background: "color-mix(in srgb, var(--arcd-action-primary) 7%, transparent)", border: "var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 27%, transparent)",
                        borderRadius: "var(--arcd-radius-control)", padding: "var(--arcd-space-2) var(--arcd-space-3)", display: "flex", justifyContent: "space-between", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
            {tarefa.etapaNome && <div><p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", fontWeight:"var(--arcd-font-weight-semibold)" }}>ETAPA</p><p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{tarefa.etapaNome}</p></div>}
            {tarefa.custo > 0 && <div style={{ textAlign: "right" }}><p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", fontWeight:"var(--arcd-font-weight-semibold)" }}>CUSTO PREVISTO</p><p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-action-primary)" }}>{fmt(tarefa.custo)}</p></div>}
          </div>
        )}
        <div>
          <Inp label="Progresso acumulado (%)" type="number" value={prog} onChange={setProg} min="0" max="100" />
          <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-1)" }}>
            O total já executado deste serviço (não só o de hoje). É o que a medição usa.
          </p>
        </div>

        <StandardButton variant="secondary" onClick={()=>setEquipe([...presentesIds])}>Vincular equipe presente do ponto</StandardButton>
        {/* Equipe própria */}
        {empregados.length > 0 && (
          <div>
            <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)", textTransform: "uppercase", letterSpacing: "var(--arcd-letter-spacing-body)", marginBottom: "var(--arcd-space-1)" }}>Quem executou (equipe própria)</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--arcd-space-1)" }}>
              {empregados.map(emp => {
                const on = equipe.includes(emp.id);
                return (
                  <StandardButton variant="secondary" key={emp.id} aria-pressed={on} onClick={() => toggle(equipe, setEquipe, emp.id)}>
                    {presentesIds.has(emp.id) ? "• " : ""}{emp.name}
                  </StandardButton>
                );
              })}
            </div>
          </div>
        )}

        {/* Terceirizados */}
        {terceirizados.length > 0 && (
          <div>
            <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)", textTransform: "uppercase", letterSpacing: "var(--arcd-letter-spacing-body)", marginBottom: "var(--arcd-space-1)" }}>Terceirizados no serviço</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--arcd-space-1)" }}>
              {terceirizados.map(terc => {
                const on = tercIds.includes(terc.id);
                const info = specInfo(terc.specialty);
                return (
                  <StandardButton variant="secondary" key={terc.id} aria-pressed={on} onClick={() => toggle(tercIds, setTercIds, terc.id)}>
                    {tercPresentesIds.has(terc.id) ? "• " : ""}{terc.name}
                  </StandardButton>
                );
              })}
            </div>
            <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-1)" }}>• = já marcado como presente hoje</p>
          </div>
        )}

        <DailyProductionFields data={data} report={report} budget={budget} production={production} onChange={setProductionPatch} equipe={equipe} tarefaId={tarefaId} onProgress={setProg}/>
        <Inp label="Observação (opcional)" value={obs} onChange={setObs} multiline />
        {erro&&<p role="alert" style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-danger-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{erro}</p>}
        <div style={{ display: "flex", gap: "var(--arcd-space-2)" }}>
          <Btn full onClick={salvar} loading={salvando?"Salvando…":false} disabled={!tarefaId}>Salvar</Btn>
          {onRemover && <Btn v="destructive" onClick={onRemover} aria-label="Remover serviço executado"><Ic n="trash" /></Btn>}
        </div>
      </div>
    </Modal>
  );
}
