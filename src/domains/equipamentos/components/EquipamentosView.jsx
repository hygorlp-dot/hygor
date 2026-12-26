import {RENTAL_CLIENT_PREFIX,rentalProjectOptions} from "../company-rental-links.js";
import {RecordListPagination} from '../../../design-system/data/RecordListPagination.jsx';
import { TermoDica } from "../../../design-system/patterns/Termo.jsx";
import {useRecordPage} from '../../../design-system/data/useRecordPage.js';
import { contar } from "../../../design-system/copy.js";
import { FlowTabs, useWorkflow } from "../../../features/workflow/WorkflowNavigation.jsx";
// ===================================================================
// EquipamentosView — tela de Equipamentos extraída de LegacyApp.jsx
//
// Extraído verbatim (mesmo corpo, mesma lógica) de src/LegacyApp.jsx em
// 2026-08-17, mesma técnica já usada para Orçamento, Conciliação,
// Terceiros, Compras, Planejamento, CentralAdministrador, Comercial,
// Folha e Medições — mesma camada de dados (blob company_app_data +
// comandos OPERATIONAL_COMMAND.EQUIPMENT_*), sem nova migration/RLS. Ver
// docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md.
// ===================================================================

import { Suspense, useEffect, useId, useMemo, useState } from "react";
import { lazyWithCssRetry as lazy } from "../../../lib/lazy-with-css-retry.js";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import {TaskDisclosure} from "../../../design-system/patterns/TaskDisclosure.jsx";
import {ScopeNote} from "../../../design-system/patterns/ScopeNote.jsx";
import {EmptyState} from "../../../design-system/patterns/FeedbackState.jsx";
import { LoadingState, Badge, Btn, CampoCNPJ, Ic, Inp, MiniKpi, Modal, PageHero, Sel } from "../../../legacy/ui.jsx";
import { C } from "../../../legacy/palette.js";
import { escapeHtml, MONTHS, fmt, fmtDate, fmtDateFull, maiusculoOrcamento, today, uid } from "../../../legacy/format.js";
import { abrirRelatorioPadrao, montarRelatorioPadraoHtml } from "../../../reports/legacy-standard.js";
import { diasCorridos } from "../../planejamento/legacy-engine.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { listarBasesReferencia, pesquisarInsumosReferencia } from "../../../api";
import { consolidateReferenceBases as consolidarBasesReferencia } from "../../orcamentos/reference-bases";
import { getDays } from "../../ponto/attendance-engine";
import {
  calcEquipamentosMes, calcEquipamentosPorObra, calcEquipMes, cobrancaLocacao,
  diasLocacaoNoPeriodo, melhorTarifa, PACOTES_TARIFA,
  picoUsoNoPeriodo, tarifasDaLocacao, textoComposicao,
} from "../calculations";
import {
  availabilityOnDate, EQUIPMENT_UNAVAILABILITY_LABEL,
  indexEquipmentUnavailability, isActiveUnavailability, rentalAvailability,
} from "../availability";
import { EQUIPMENT_IMAGE_OPTIONS, equipmentImageFor } from "../images";
import { deriveEquipmentLocations, physicalIdentityForRecord } from "../registry";
import { rentalStateLabel } from "../rental-lifecycle";
import { rentalCommercialOverrideStatus } from "../rental-commercial";
import {
  RENTAL_CHECKPOINT_TYPE, rentalDeliveryBalance, rentalDispatchBalance, rentalReturnBalance,
} from "../rental-checkpoints";
import { buildRentalPeriodicCharge } from "../rental-charges";
import { CHECKPOINT_BY_STATE, CHECKPOINT_LABEL, rentalRowActions } from "../rental-actions";
import { navigateRentalCalendar } from "../rental-calendar-navigation.js";
import { rentalCalendarRow } from "../rental-calendar.js";
import RentalOperationsPanel from "./RentalOperationsPanel";
import RentalDiscountRevisionDialog from "./RentalDiscountRevisionDialog.jsx";
import { rentalInvoiceOpenCents, rentalWorkId } from "../rental-invoices.js";
import { buildRentalRows, rentalDueStatus } from "../rental-operations.js";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import { RecordMore } from "../../../design-system/primitives/RecordMore.jsx";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { Badge as StatusPill } from "../../../design-system/primitives/Badge.jsx";
import { equipmentPhysicalWorkIds, fleetAvailabilityBadge, fleetPeakUsage, isWeekend, summarizeRentalCalendar, weekdayShort } from "../fleet-occupancy.js";
import "./equipment-occupancy.css";

const formatCalendarPercent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 0 });
import { rentalOperationalView } from "../rental-archive.js";
const LazyEquipmentBillingReports = lazy(() => import("../EquipmentBillingReports"));
const LazyRentalHistoryConsultation = lazy(() => import("./RentalHistoryConsultation.jsx"));

function EquipmentImage({equipment,preview=false}) {
  const visual=equipmentImageFor(equipment);
  // No cartão, só o tipo curto (foto real ou ilustração); a origem detalhada fica no cadastro.
  const caption=preview?visual.label:visual.source==="original"?"Foto":"Ilustração";
  return <figure className={`equipment-photo${preview?" equipment-photo--preview":""}`} data-source={visual.source}>
    <div className="equipment-photo__placeholder" aria-hidden="true">
      <Ic n="wrench" s={preview?24:20}/>
      {preview&&<span>Escolha o tipo visual</span>}
    </div>
    {visual.src&&<img
      key={visual.src}
      src={visual.src}
      alt={`Uma unidade de ${equipment?.nome||"equipamento"}`}
      loading={preview?"eager":"lazy"}
      onError={event=>{event.currentTarget.hidden=true;event.currentTarget.parentElement.dataset.source="missing";}}
    />}
    <figcaption>{caption}</figcaption>
  </figure>;
}

// O mapa abre no dia de hoje: a coluna do equipamento fica fixa e os dias anteriores ficam à esquerda.
const abrirNoDiaDeHoje=grade=>{
  const hoje=grade?.querySelector("thead [data-today]");
  if(hoje)grade.scrollLeft=Math.max(0,hoje.offsetLeft-300);
};

// Termo com explicação curta: o texto fica visível e o (i) da base abre a dica (foco, ponteiro e toque).
function TermHelp({label,help}) {
  return <span className="equipment-term">{label}<TermoDica termo={label} dica={help}/></span>;
}

const REVENUE_HELP="Receita pelo uso: dias de locação no mês × tarifa contratada, já com descontos. Não é lucro: não desconta repasse ao proprietário, manutenção nem depreciação.";
const RESULT_HELP="Resultado do mês: receita pelo uso menos o repasse ao proprietário e a manutenção paga pela empresa. Depreciação e outros custos ficam no DRE.";
const PASSTHROUGH_HELP="Repasse: valor devido ao proprietário pelos equipamentos de terceiros locados no mês. Equipamento próprio não tem repasse.";
const PEAK_HELP="Maior número de unidades ocupadas num mesmo dia do mês (locação, reserva, manutenção ou bloqueio), contando a frota toda.";
const OCCUPANCY_HELP="Ocupação por unidade: soma dos dias em que cada unidade esteve locada, dividida pelos dias do mês vezes as unidades da frota.";

const valorDigitado=valor=>Number(String(valor||"").replace(",","."));
// Normaliza as quatro tarifas (cobradas e pagas) para número.
const numTar=t=>Object.fromEntries(["dia","semana","quinzena","mes"].map(id=>[id,Math.max(0,Number(t?.[id]||0))]));
// Campos obrigatórios de cada formulário: a mensagem aparece no campo que falta.
const PENDENCIAS={
  equipamento:f=>({nome:!f.nome&&"Informe o nome do equipamento.",
    imagemUrl:f.imagemUrl&&!/^https:\/\//i.test(String(f.imagemUrl).trim())&&"A foto original precisa usar uma URL segura iniciada por https://."}),
  proprietario:f=>({nome:!f.nome&&"Informe o nome do proprietário."}),
  cliente:f=>({label:!f.label?.trim()&&"Informe o nome do cliente."}),
  locacao:f=>({equipamentoId:!f.equipamentoId&&"Selecione o equipamento.",obraId:!f.obraId&&"Selecione a obra ou o cliente.",inicio:!f.inicio&&"Informe a data de início."}),
  encerramento:f=>({data:!f.data&&"Informe a data de término."}),
  manutencao:f=>({equipamentoId:!f.equipamentoId&&"Selecione o equipamento.",data:!f.data&&"Informe a data de início.",custo:!f.custo&&"Informe o custo."}),
  reserva:f=>({equipmentId:!f.equipmentId&&"Selecione o equipamento.",startDate:!f.startDate&&"Informe a data de início.",
    endDate:!f.endDate&&"Informe a data de término.",reason:!f.reason&&"Informe o motivo."}),
  transferencia:f=>({equipamentoId:!f.equipamentoId&&"Selecione o equipamento.",paraObraId:!f.paraObraId&&"Selecione a obra de destino."}),
  cobranca:f=>({description:!f.description&&"Descreva a cobrança.",quantity:!(valorDigitado(f.quantity)>0)&&"A quantidade precisa ser maior que zero.",
    unit:!f.unit&&"Informe a unidade.",unitPrice:!(valorDigitado(f.unitPrice)>=0)&&"Informe um preço válido."}),
  recebimento:f=>({transactionId:!f.transactionId&&"Selecione a transação bancária recebida.",amount:!(valorDigitado(f.amount)>0)&&"Informe um valor de recebimento válido."}),
};

export default function Equipamentos({ data: sourceData, update, showToast, currentUser, dispatchCommand, obraIdFixo="", contexto="engenharia" }) {
  const data=useMemo(()=>rentalOperationalView(sourceData),[sourceData]);
  const fleetTransferred=data.rentalCompanyTransfer?.status==="active"&&data.rentalCompanyTransfer?.role==="source";
  const {scopes}=useWorkflow();
  const savedScope=scopes.equip_fin;
  const { formGrid, isDesktop, isMobile } = useBreakpoint();
  const now = new Date();
  const [aba, setAba] = useState(contexto==="financeiro"?"gestao":"frota");   // frota | gestao | locacoes | manutencao | relatorio
  const [ym, setYm]   = useState(savedScope?.year!=null&&savedScope?.month!=null?`${savedScope.year}-${String(savedScope.month+1).padStart(2,"0")}`:`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`);

  const [equipModal, setEquipModal] = useState(null);
  const [donoModal,  setDonoModal]  = useState(null);
  const [clienteModal, setClienteModal] = useState(null);
  const [locModal,   setLocModal]   = useState(null);
  const [manutModal, setManutModal] = useState(null);
  const [indispModal,setIndispModal]=useState(null);
  const [transfModal,setTransfModal]= useState(null);
  const [physicalReview,setPhysicalReview]=useState(null);
  const [rentalCheckpointModal,setRentalCheckpointModal]=useState(null);
  const [rentalAmendmentModal,setRentalAmendmentModal]=useState(null);
  const [rentalReplacementModal,setRentalReplacementModal]=useState(null);
  const [rentalChargeModal,setRentalChargeModal]=useState(null);
  const [rentalMeasurementModal,setRentalMeasurementModal]=useState(null);
  const [rentalInvoiceModal,setRentalInvoiceModal]=useState(null);
  const [rentalRevision,setRentalRevision]=useState(null);
  const [rentalReceiptModal,setRentalReceiptModal]=useState(null);
  const [rentalCommercialModal,setRentalCommercialModal]=useState(null);
  // Confirmação de ações destrutivas/irreversíveis - substitui window.confirm
  // nativo por um Modal próprio do design system (ver auditoria de design,
  // achado P0: dialogs nativos do navegador quebram a marca exatamente nos
  // momentos de maior risco). {titulo,mensagem,tom,confirmLabel,onConfirmar}
  const [confirmModal,setConfirmModal]=useState(null);
  // Data de término da locação - substitui window.prompt nativo (mesmo achado).
  const [encerrarLocModal,setEncerrarLocModal]=useState(null);
  const [busca, setBusca] = useState("");
  const [situacaoFrota, setSituacaoFrota] = useState("");
  const calendarHelpId = useId();
  const [calendarFocus, setCalendarFocus] = useState("");
  const [filtroObraGestao, setFiltroObraGestao] = useState(obraIdFixo||"all");   // filtro da grade de gestao
  const [basesSinapiEquip,setBasesSinapiEquip]=useState([]);
  const [baseSinapiEquipId,setBaseSinapiEquipId]=useState("");
  const [buscaSinapiEquip,setBuscaSinapiEquip]=useState("");
  const [resultadosSinapiEquip,setResultadosSinapiEquip]=useState([]);
  const [carregandoSinapiEquip,setCarregandoSinapiEquip]=useState(false);
  const [avisoSinapiEquip,setAvisoSinapiEquip]=useState("");
  const [salvandoEquipamento,setSalvandoEquipamento]=useState("");
  // Depois de uma tentativa de salvar, os erros acompanham o que é digitado; fora do payload.
  const [tentativa,setTentativa]=useState(null);
  const formularioAberto=[equipModal,donoModal,clienteModal,locModal,encerrarLocModal,manutModal,indispModal,transfModal,rentalChargeModal,rentalReceiptModal].map(Boolean).join();
  useEffect(()=>setTentativa(null),[formularioAberto]);
  const erroDe=(tipo,form,campo)=>(tentativa===tipo&&PENDENCIAS[tipo](form)[campo])||"";
  const temPendencia=(tipo,form)=>{
    if(!Object.values(PENDENCIAS[tipo](form)).some(Boolean))return false;
    setTentativa(tipo);
    requestAnimationFrame(()=>document.querySelector('[role="dialog"] [aria-invalid="true"]')?.focus());
    return true;
  };

  const obraName = id => rentalProjectOptions(data).find(o=>o.id===id)?.name || "—";
  const donoName = id => id ? ((data.proprietariosEquip||[]).find(p=>p.id===id)?.nome || "Terceiro") : "Empresa";
  const equipName = id => (data.equipamentos||[]).find(e=>e.id===id)?.nome || "—";

  const equipamentosAtivos = useMemo(()=>(data.equipamentos||[]).filter(e=>e.ativo!==false),[data.equipamentos]);
  const equipamentos = equipamentosAtivos
    .filter(e=>[e.nome,e.categoria,e.patrimonio,donoName(e.proprietarioId)].join(" ").toLowerCase().includes(busca.toLowerCase()))
    .sort((a,b)=>a.nome.localeCompare(b.nome));
  const eventsByEquipment=useMemo(()=>indexEquipmentUnavailability(data),[
    data.equipamentos,data.locacoesEquip,data.manutencoesEquip,data.transferenciasEquip,data.equipmentUnavailability,
  ]);
  const disponibilidadeHoje=e=>availabilityOnDate(data,e,today(),eventsByEquipment.get(String(e.id))||[]);
  const frota=!situacaoFrota?equipamentos:equipamentos.filter(e=>{
    const hoje=disponibilidadeHoje(e),estado=fleetAvailabilityBadge(e,hoje).state;
    return situacaoFrota==="livre"?["free","partial"].includes(estado)
      :situacaoFrota==="locado"?hoje.locado>0:e.status==="manutencao"||hoje.manutencao>0;
  });

  const fleetPageSize=isMobile?6:12;
  const fleetPage=useRecordPage('equip',frota,JSON.stringify([busca.trim(),situacaoFrota,ym,fleetPageSize]),obraIdFixo||contexto,fleetPageSize);

  const rel = useMemo(()=>calcEquipamentosMes(data, ym), [data, ym]);
  const relPorObra = useMemo(()=>calcEquipamentosPorObra(data, ym), [data, ym]);
  const fleetPeriodDays=useMemo(()=>{
    const [year,month]=ym.split("-").map(Number);
    return getDays(year,month-1);
  },[ym]);
  const periodPeak=useMemo(()=>aba==="gestao"?fleetPeakUsage(fleetPeriodDays,iso=>equipamentosAtivos.map(equipamento=>
    availabilityOnDate(data,equipamento,iso,eventsByEquipment.get(String(equipamento.id))||[]))):null,
  [aba,fleetPeriodDays,equipamentosAtivos,eventsByEquipment]);
  const locacoesAtivas=(data.locacoesEquip||[]).filter(locacao=>locacao.status!=="cancelada"&&!locacao.fim);
  const devolucoesAtrasadas=(data.locacoesEquip||[]).map(rental=>({rental,prazo:rentalDueStatus(rental,today())}))
    .filter(({prazo})=>prazo?.tipo==="vencida").sort((a,b)=>b.prazo.dias-a.prazo.dias);
  // Motivo único para o que não pode ser criado agora; aparece escrito ao lado dos botões.
  const motivoSemLocacao=fleetTransferred?"A frota e as locações ficam na empresa MRC."
    :equipamentosAtivos.length?"":"Cadastre um equipamento para liberar locações e reservas.";
  const semFrota=<EmptyState headingLevel={3} title="Nenhum equipamento cadastrado"
    description={fleetTransferred?motivoSemLocacao:"Cadastre o primeiro item da frota para controlar locações, ocupação e cobrança."}
    action={!fleetTransferred&&<Btn v="secondary" onClick={()=>setEquipModal(equipVazio)}><Ic n="plus"/> Cadastrar equipamento</Btn>}/>;
  const physicalRegistry=useMemo(()=>deriveEquipmentLocations(data,today()),[data]);
  const physicalMigration=Number(data.equipmentRegistryMigration?.version||0)>=1;

  const STATUS_EQUIP = {
    disponivel:{l:"Disponível",c:C.green},
    locado:    {l:"Locado",    c:C.blue},
    manutencao:{l:"Manutenção",c:C.orange},
    bloqueado: {l:"Bloqueado",c:C.red},
    avariado:  {l:"Avariado",c:C.red},
    aguardando_inspecao:{l:"Aguardando inspeção",c:C.orange},
    inativo:   {l:"Inativo",   c:C.muted},
  };

  useEffect(()=>{
    if(!equipModal) return;
    let ativo=true;
    listarBasesReferencia().then(resultado=>{
      if(!ativo) return;
      if(!resultado.ok){
        setAvisoSinapiEquip(resultado.error||"Não foi possível carregar as bases SINAPI.");
        return;
      }
      const bases=consolidarBasesReferencia((resultado.bases||[])
        .filter(base=>base.status==="ready"&&String(base.fonte||"").toUpperCase()==="SINAPI"));
      setBasesSinapiEquip(bases);
      setBaseSinapiEquipId(atual=>equipModal.sinapiReferenciaId||atual||bases[0]?.id||"");
    });
    return()=>{ativo=false;};
  },[!!equipModal]);

  useEffect(()=>{
    if(!equipModal) return;
    let ativo=true;
    const termo=buscaSinapiEquip.trim();
    if(!baseSinapiEquipId||termo.length<2){
      setResultadosSinapiEquip([]);setCarregandoSinapiEquip(false);
      return()=>{ativo=false;};
    }
    setCarregandoSinapiEquip(true);setAvisoSinapiEquip("");
    const timer=window.setTimeout(async()=>{
      const resposta=await pesquisarInsumosReferencia([baseSinapiEquipId],termo,"INSUMO");
      if(!ativo) return;
      if(resposta.ok){
        const palavrasEquip=/EQUIP|MAQUIN|BETONEIRA|ANDAIME|MARTELETE|SERRA|FURADEIRA|COMPACTADOR|GERADOR|GUINCHO|ESCAVADEIRA|RETROESCAVADEIRA|CAMINH[AÃ]O|TRATOR|PLATAFORMA|BOMBA|VIBRADOR|MISTURADOR|ROMPEDOR|ESMERILHADEIRA/i;
        const itens=(resposta.items||[]).filter(item=>{
          const texto=[item.grupo,item.tipo,item.categoria,item.descricao].filter(Boolean).join(" ");
          return item.tipoItem==="INSUMO"&&palavrasEquip.test(texto);
        });
        setResultadosSinapiEquip(itens);
        setAvisoSinapiEquip(resposta.warning||(!itens.length?"Nenhum equipamento encontrado. Tente o nome técnico, como betoneira, compactador ou gerador.":""));
      }else{
        setResultadosSinapiEquip([]);
        setAvisoSinapiEquip(resposta.error||"Não foi possível consultar o SINAPI.");
      }
      setCarregandoSinapiEquip(false);
    },260);
    return()=>{ativo=false;window.clearTimeout(timer);};
  },[buscaSinapiEquip,baseSinapiEquipId,!!equipModal]);

  const gerarPatrimonioSinapi=(codigo)=>{
    const raiz=`EQP-${String(codigo||"SINAPI").replace(/[^a-zA-Z0-9]/g,"").toUpperCase()}`;
    const usados=new Set((data.equipamentos||[]).filter(e=>e.id!==equipModal?.id).map(e=>String(e.patrimonio||"").toUpperCase()));
    if(!usados.has(raiz)) return raiz;
    let numero=2;
    while(usados.has(`${raiz}-${String(numero).padStart(2,"0")}`)) numero++;
    return `${raiz}-${String(numero).padStart(2,"0")}`;
  };

  const selecionarEquipamentoSinapi=(item)=>{
    const base=basesSinapiEquip.find(b=>b.id===baseSinapiEquipId);
    const preco=(base?.desonerado===false?Number(item.precoNao||0):Number(item.precoDes||0))
      ||Number(item.precoDes||0)||Number(item.precoNao||0);
    setEquipModal(f=>({
      ...f,
      nome:f.nome||maiusculoOrcamento(item.descricao||""),
      categoria:f.categoria||"Equipamento SINAPI",
      patrimonio:f.patrimonio||gerarPatrimonioSinapi(item.codigo),
      sinapiReferenciaId:baseSinapiEquipId,
      sinapiFonte:maiusculoOrcamento(item.fonte||base?.fonte||"SINAPI"),
      sinapiCodigo:maiusculoOrcamento(item.codigo||""),
      sinapiDescricao:maiusculoOrcamento(item.descricao||""),
      sinapiUnidade:maiusculoOrcamento(item.unidade||"UN"),
      sinapiPreco:preco,
      sinapiDataBase:item.dataBase||base?.dataBase||"",
      sinapiUf:item.uf||base?.uf||"",
      sinapiDesonerado:base?.desonerado!==false,
    }));
    setBuscaSinapiEquip("");setResultadosSinapiEquip([]);
  };

  // ---- Ações de gravação ----
  const salvarEquip = async(f) => {
    if(temPendencia("equipamento",f))return;
    const tarifas = numTar(f.tarifas);
    const tarifasCusto = numTar(f.tarifasCusto);
    const eq = { ...f, tarifas, tarifasCusto,
      quantidadeTotal: Math.max(1, Number(f.quantidadeTotal || 1)),
      // Mantem os campos antigos coerentes com a tarifa diaria (retrocompat).
      valorDiaria:tarifas.dia, custoDiaria:tarifasCusto.dia,
      valorAquisicao:Number(f.valorAquisicao||0),
      sinapiPreco:Number(f.sinapiPreco||0) };
    const id=f.id||uid(),isEdit=!!f.id;
    setSalvandoEquipamento("equipamento");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.equipamentos||[]).find(item=>item.id===id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_SAVED,idempotencyKey:`equipamento-salvar-${id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{equipment:{...eq,id,ativo:current?.ativo!==false}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar o equipamento.","error");return;}
      setEquipModal(null); showToast(isEdit?"Equipamento atualizado.":"Equipamento cadastrado.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao cadastrar o equipamento.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };
  const materializarCadastroFisico=()=>setConfirmModal({
    titulo:"Criar cadastro físico separado?",
    mensagem:"Serão criados modelos, lotes e unidades a partir dos equipamentos atuais. Os equipamentos e históricos existentes serão preservados.",
    confirmLabel:"Criar cadastro físico",
    onConfirmar:executarMaterializarCadastroFisico,
  });
  const executarMaterializarCadastroFisico=async()=>{
    setSalvandoEquipamento("cadastro-fisico");
    try{
      const result=await dispatchCommand?.(atual=>({
        type:OPERATIONAL_COMMAND.EQUIPMENT_REGISTRY_MIGRATED,
        idempotencyKey:`cadastro-fisico-equipamentos-${uid()}`,
        expectedVersion:Number(atual.equipmentRegistryMigration?.version||0),
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{},
      }));
      if(!result?.ok){showToast(result?.reason||"Não foi possível criar o cadastro físico.","error");return;}
      showToast("Cadastro físico criado. Equipamentos e históricos legados foram preservados.");
    }catch(error){showToast(error?.message||"O servidor não respondeu ao criar o cadastro físico.","error");}
    finally{setSalvandoEquipamento("");}
  };
  const salvarRevisaoFisica=async form=>{
    const source=(data.equipamentos||[]).find(item=>String(item.id)===String(form.equipmentId));
    if(!source){showToast("Equipamento de origem não encontrado.","error");return;}
    const tags=String(form.assetTags||"").split(/[;,\n]/).map(value=>value.trim()).filter(Boolean);
    setSalvandoEquipamento(`revisao-fisica-${form.equipmentId}`);
    try{
      const result=await dispatchCommand?.(atual=>({
        type:OPERATIONAL_COMMAND.EQUIPMENT_REGISTRY_CLASSIFIED,
        idempotencyKey:`cadastro-fisico-classificar-${form.equipmentId}-${uid()}`,
        expectedVersion:Number(atual.equipmentRegistryRevision||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{equipmentId:form.equipmentId,kind:form.kind,
          lot:{id:`legacy-lot:${form.equipmentId}`,quantity:Number(source.quantidadeTotal||1),unit:form.unit||"un",lotCode:form.lotCode||`LOTE-${form.equipmentId}`},
          units:tags.map((assetTag,index)=>({id:`unit:${form.equipmentId}:${index+1}`,assetTag,status:"disponivel"}))},
      }));
      if(!result?.ok){showToast(result?.reason||"Não foi possível revisar a classificação física.","error");return;}
      setPhysicalReview(null);showToast("Classificação física revisada e salva.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao revisar a classificação física.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };
  const excluirEquip = (e) => {
    const locacaoAberta=(data.locacoesEquip||[]).some(locacao=>
      locacao.equipamentoId===e.id&&locacao.status!=="cancelada"&&!locacao.fim);
    if(locacaoAberta){
      showToast("Encerre a locação em aberto antes de excluir o equipamento.","error");
      return;
    }
    const possuiHistorico=(data.locacoesEquip||[]).some(locacao=>locacao.equipamentoId===e.id)
      ||(data.manutencoesEquip||[]).some(manutencao=>manutencao.equipamentoId===e.id)
      ||(data.transferenciasEquip||[]).some(transferencia=>transferencia.equipamentoId===e.id);
    const explicacao=possuiHistorico
      ?"Ele sairá da frota ativa, mas locações, cobranças e manutenções anteriores serão preservadas."
      :"Ele sairá da frota ativa.";
    setConfirmModal({
      titulo:`Excluir "${e.nome}"?`,
      mensagem:explicacao,
      tom:"danger",
      confirmLabel:"Excluir equipamento",
      onConfirmar:()=>executarExcluirEquip(e,possuiHistorico),
    });
  };
  const executarExcluirEquip = async(e,possuiHistorico) => {
    setSalvandoEquipamento("exclusao");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.equipamentos||[]).find(item=>item.id===e.id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_DEACTIVATED,idempotencyKey:`equipamento-inativar-${e.id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{equipmentId:e.id,reason:"Excluído da frota pelo cadastro de equipamentos"}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível excluir o equipamento.","error");return;}
      setEquipModal(null);
      showToast(possuiHistorico?"Equipamento excluído da frota. O histórico foi preservado.":"Equipamento excluído da frota.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao excluir o equipamento.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };

  const salvarDono = async(f) => {
    if(temPendencia("proprietario",f))return;
    const id=f.id||uid(),isEdit=!!f.id;
    setSalvandoEquipamento("proprietario");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.proprietariosEquip||[]).find(item=>item.id===id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_OWNER_SAVED,idempotencyKey:`proprietario-equipamento-salvar-${id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{owner:{...f,id}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar o proprietário.","error");return;}
      setDonoModal(null); showToast(isEdit?"Proprietário atualizado.":"Proprietário salvo.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao salvar o proprietário.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };

  const salvarCliente = async(f) => {
    if(temPendencia("cliente",f))return;
    const id=f.id; // criado ao abrir: repetir após resposta perdida reenvia o mesmo comando
    setSalvandoEquipamento("cliente");
    try{
      const result=await dispatchCommand?.(()=>({type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CLIENT_SAVED,idempotencyKey:`cliente-locacao-salvar-${id}`,
        expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{client:{...f,id}}}));
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar o cliente.","error");return;}
      setClienteModal(null); showToast(`Cliente salvo. Ele já aparece em Obra ou cliente como Cliente · ${f.label.trim()}.`);
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao salvar o cliente. Confira a lista de clientes antes de tentar de novo.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };

  const abrirEdicaoCondicoesComerciais = rental => {
    if(currentUser?.role!=="admin") return;
    const eligibility=rentalCommercialOverrideStatus(data,rental?.id);
    if(!eligibility.allowed){showToast(eligibility.reason,"error");return;}
    const snapshot=rental?.commercialSnapshot||{};
    setRentalCommercialModal({
      rentalId:rental.id,
      equipamentoId:rental.equipamentoId,
      tarifas:{...(snapshot.tarifas||rental.tarifas||{})},
      regraTarifaria:snapshot.regraTarifaria||rental.regraTarifaria||"best_combination",
      descontoPct:Number(snapshot.descontoPct??rental.descontoPct??0),
      descontoValor:Number(snapshot.descontoValor??rental.descontoValor??0),
    });
    setLocModal(null);
  };

  const salvarCondicoesComerciais = async form => {
    if(currentUser?.role!=="admin"){showToast("Somente administradores podem substituir as condições comerciais.","error");return;}
    setSalvandoEquipamento(`condicoes-comerciais-${form.rentalId}`);
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.locacoesEquip||[]).find(item=>item.id===form.rentalId);
        return {
          type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_COMMERCIAL_OVERRIDDEN,
          idempotencyKey:`locacao-condicoes-comerciais-${form.rentalId}-${uid()}`,
          expectedVersion:Number(current?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{rentalId:form.rentalId,commercial:{
            tarifas:numTar(form.tarifas),
            regraTarifaria:form.regraTarifaria||"best_combination",
            descontoPct:Number(form.descontoPct||0),descontoValor:Number(form.descontoValor||0),
          }},
        };
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível substituir as condições comerciais.","error");return;}
      setRentalCommercialModal(null);
      showToast("Condições comerciais substituídas.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao substituir as condições comerciais.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };

  const salvarLoc = async(f) => {
    if(temPendencia("locacao",f))return;
    const loc = { ...f,
      quantidade: Math.max(1, Number(f.quantidade || 1)),
      equipmentUnitIds:Array.isArray(f.equipmentUnitIds)?f.equipmentUnitIds:[],
      equipmentLotId:f.equipmentLotId||"",
      tarifas:numTar(f.tarifas), tarifasCusto:numTar(f.tarifasCusto),
      valorDiaria:Number(f.valorDiaria||0), custoDiaria:Number(f.custoDiaria||0),
      descontoPct:Number(f.descontoPct||0), descontoValor:Number(f.descontoValor||0) };
    const id=f.id||uid(),isEdit=!!f.id;
    setSalvandoEquipamento("locacao");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.locacoesEquip||[]).find(item=>item.id===id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_SAVED,idempotencyKey:`locacao-equipamento-salvar-${id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{rental:{...loc,id}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar a locação.","error");return;}
      setLocModal(null); showToast(isEdit?"Locação atualizada.":"Locação registrada.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao registrar a locação.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };
  const encerrarLoc = (l) => setEncerrarLocModal({locacao:l, data:today()});
  const confirmarEncerrarLoc = async () => {
    const {locacao:l, data:fim} = encerrarLocModal;
    if(temPendencia("encerramento",encerrarLocModal))return;
    setSalvandoEquipamento(`encerrar-${l.id}`);
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.locacoesEquip||[]).find(item=>item.id===l.id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CLOSED,idempotencyKey:`locacao-equipamento-encerrar-${l.id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{rentalId:l.id,endDate:fim}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível encerrar a locação.","error");return;}
      setEncerrarLocModal(null);
      showToast("Locação encerrada.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao encerrar a locação.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };
  const excluirLoc = (l) => {
    const equipamento=equipName(l.equipamentoId);
    const obra=obraName(l.obraId);
    setConfirmModal({
      titulo:`Excluir a locação de "${equipamento}" em "${obra}"?`,
      mensagem:"Ela deixará de compor a ocupação e a cobrança dos relatórios. O cancelamento permanecerá no histórico de auditoria.",
      tom:"danger",
      confirmLabel:"Excluir locação",
      onConfirmar:()=>executarExcluirLoc(l),
    });
  };
  const executarExcluirLoc = async(l) => {
    setSalvandoEquipamento("exclusao-locacao");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.locacoesEquip||[]).find(item=>item.id===l.id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CANCELLED,
          idempotencyKey:`locacao-equipamento-cancelar-${l.id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{rentalId:l.id,reason:"Excluída pelo controle de locações"}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível excluir a locação.","error");return;}
      setLocModal(null);showToast("Locação excluída. A frota e os relatórios foram atualizados.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao excluir a locação.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };
  const transicionarLocacao=async(l,nextState)=>{
    setSalvandoEquipamento(`transicao-${l.id}`);
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.locacoesEquip||[]).find(item=>item.id===l.id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_TRANSITIONED,
          idempotencyKey:`locacao-equipamento-transicao-${l.id}-${nextState}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{rentalId:l.id,nextState,reason:""}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível avançar o ciclo da locação.","error");return;}
      showToast(`Locação atualizada para ${rentalStateLabel(nextState)}.`);
    }catch(error){showToast(error?.message||"O servidor não respondeu ao atualizar a locação.","error");}
    finally{setSalvandoEquipamento("");}
  };
  const prepararTransicaoLocacao=(rental,nextState)=>{
    const type=CHECKPOINT_BY_STATE[nextState];
    const recorded=(rental.rentalCheckpoints||[]).some(item=>item.type===type&&item.status!=="cancelled");
    if(!type||recorded){transicionarLocacao(rental,nextState);return;}
    const work=rentalProjectOptions(data).find(item=>item.id===rental.obraId);
    const balance=type===RENTAL_CHECKPOINT_TYPE.DISPATCH?rentalDispatchBalance(rental,rental.rentalCheckpoints||[])
      :type===RENTAL_CHECKPOINT_TYPE.DELIVERY?rentalDeliveryBalance(rental,rental.rentalCheckpoints||[])
      :type===RENTAL_CHECKPOINT_TYPE.RETURN?rentalReturnBalance(rental,rental.rentalCheckpoints||[]):null;
    const movedIds=balance?.movedUnitIds||balance?.returnedUnitIds||[];
    const availableUnitIds=(rental.equipmentUnitIds||[]).filter(id=>!movedIds.includes(String(id)));
    setRentalCheckpointModal({rentalId:rental.id,nextState,type,date:today(),quantity:balance?.remainingQuantity||Number(rental.quantidade||1),
      equipmentUnitIds:balance?availableUnitIds:[...(rental.equipmentUnitIds||[])],accessories:"",hourMeter:"",fuel:"",condition:"",
      photos:"",responsible:currentUser?.nome||"",receivedBy:"",address:work?.address||work?.endereco||"",
      acceptance:"",cleaning:"",damages:"",missingItems:"",needsAdjustment:false,notes:""});
  };
  const prepararDevolucaoParcial=rental=>{
    const balance=rentalReturnBalance(rental,rental.rentalCheckpoints||[]);
    const availableUnitIds=(rental.equipmentUnitIds||[]).filter(id=>!balance.returnedUnitIds.includes(String(id)));
    const work=rentalProjectOptions(data).find(item=>item.id===rental.obraId);
    setRentalCheckpointModal({rentalId:rental.id,nextState:"pickup_requested",type:RENTAL_CHECKPOINT_TYPE.PARTIAL_RETURN,
      date:today(),quantity:1,equipmentUnitIds:availableUnitIds.length?[availableUnitIds[0]]:[],accessories:"",hourMeter:"",
      fuel:"",condition:"",photos:"",responsible:currentUser?.nome||"",receivedBy:"",address:work?.address||work?.endereco||"",
      acceptance:"",cleaning:"",damages:"",missingItems:"",needsAdjustment:false,notes:""});
  };
  const prepararMovimentacaoParcial=(rental,type)=>{
    const balance=type===RENTAL_CHECKPOINT_TYPE.PARTIAL_DISPATCH?rentalDispatchBalance(rental,rental.rentalCheckpoints||[])
      :rentalDeliveryBalance(rental,rental.rentalCheckpoints||[]);
    const availableUnitIds=(rental.equipmentUnitIds||[]).filter(id=>!balance.movedUnitIds.includes(String(id)));
    const work=rentalProjectOptions(data).find(item=>item.id===rental.obraId);
    setRentalCheckpointModal({rentalId:rental.id,nextState:rental.lifecycleState,type,date:today(),quantity:1,
      equipmentUnitIds:availableUnitIds.length?[availableUnitIds[0]]:[],accessories:"",hourMeter:"",fuel:"",condition:"",
      photos:"",responsible:currentUser?.nome||"",receivedBy:"",address:work?.address||work?.endereco||"",
      acceptance:"",cleaning:"",damages:"",missingItems:"",needsAdjustment:false,notes:""});
  };
  const prepararConclusaoAjuste=rental=>setRentalCheckpointModal({rentalId:rental.id,nextState:"awaiting_adjustment",
    type:RENTAL_CHECKPOINT_TYPE.ADJUSTMENT,date:today(),quantity:Number(rental.quantidade||1),equipmentUnitIds:[...(rental.equipmentUnitIds||[])],
    accessories:"",hourMeter:"",fuel:"",condition:"",photos:"",responsible:currentUser?.nome||"",receivedBy:"",address:"",
    acceptance:"",cleaning:"",damages:"",missingItems:"",needsAdjustment:false,notes:""});
  const salvarChecklistLocacao=async form=>{
    setSalvandoEquipamento(`checklist-${form.rentalId}`);
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.locacoesEquip||[]).find(item=>item.id===form.rentalId);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CHECKPOINT_RECORDED,
          idempotencyKey:`locacao-checklist-${form.rentalId}-${form.type}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{rentalId:form.rentalId,checkpoint:{...form,quantity:Number(form.quantity||0),
            hourMeter:Number(form.hourMeter||0),accessories:String(form.accessories||"").split(/[,;\n]/).map(value=>value.trim()).filter(Boolean),
            photos:String(form.photos||"").split(/\n/).map(value=>value.trim()).filter(Boolean),
            damages:String(form.damages||"").split(/[,;\n]/).map(value=>value.trim()).filter(Boolean),
            missingItems:String(form.missingItems||"").split(/[,;\n]/).map(value=>value.trim()).filter(Boolean),
            needsAdjustment:form.needsAdjustment===true||form.needsAdjustment==="true"}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar o checklist.","error");return;}
      setRentalCheckpointModal(null);showToast(`${CHECKPOINT_LABEL[form.type]} registrada. A locação já pode avançar.`);
    }catch(error){showToast(error?.message||"O servidor não respondeu ao salvar o checklist.","error");}
    finally{setSalvandoEquipamento("");}
  };
  const prepararAditivoLocacao=rental=>setRentalAmendmentModal({
    rentalId:rental.id,type:"extension",currentEnd:rental.plannedEndDate||rental.dataPrevistaFim||rental.inicio||"",
    newEndDate:"",startDate:"",endDate:"",reason:"",
  });
  const salvarAditivoLocacao=async form=>{
    setSalvandoEquipamento(`aditivo-${form.rentalId}`);
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.locacoesEquip||[]).find(item=>item.id===form.rentalId);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_AMENDED,
          idempotencyKey:`locacao-aditivo-${form.rentalId}-${form.type}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{rentalId:form.rentalId,amendment:{type:form.type,newEndDate:form.newEndDate,
            startDate:form.startDate,endDate:form.endDate,reason:form.reason}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar o aditivo.","error");return;}
      setRentalAmendmentModal(null);showToast(form.type==="renewal"?"Renovação registrada.":"Prorrogação registrada.");
    }catch(error){showToast(error?.message||"O servidor não respondeu ao salvar o aditivo.","error");}
    finally{setSalvandoEquipamento("");}
  };
  const salvarSubstituicaoLocacao=async form=>{
    setSalvandoEquipamento(`substituicao-${form.rentalId}`);
    try{const result=await dispatchCommand?.(atual=>{const current=(atual.locacoesEquip||[]).find(item=>item.id===form.rentalId);return {
      type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_UNIT_REPLACED,idempotencyKey:`locacao-substituicao-${form.rentalId}-${uid()}`,
      expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
      payload:{rentalId:form.rentalId,replacement:form}};});
      if(!result?.ok){showToast(result?.reason||"Não foi possível substituir a unidade.","error");return;}
      setRentalReplacementModal(null);showToast("Unidade substituída. O histórico da locação foi preservado.");
    }catch(error){showToast(error?.message||"O servidor não respondeu ao substituir a unidade.","error");}
    finally{setSalvandoEquipamento("");}
  };
  const salvarLinhaCobranca=async form=>{
    const quantity=valorDigitado(form.quantity),unitPrice=valorDigitado(form.unitPrice);
    const discount=valorDigitado(form.discountAmount),tax=valorDigitado(form.taxAmount);
    if(temPendencia("cobranca",form))return;
    const id=uid();setSalvandoEquipamento(`cobranca-${form.rentalId}`);
    try{const result=await dispatchCommand?.(atual=>({type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CHARGE_ITEM_SAVED,
      idempotencyKey:`locacao-cobranca-${id}`,expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
      payload:{chargeItem:{id,rentalId:form.rentalId,workId:form.workId,type:form.type,description:form.description,
        quantityMilli:Math.round(quantity*1000),unit:form.unit,unitPriceCents:Math.round(unitPrice*100),
        discountAmountCents:Math.round(Math.max(0,discount)*100),taxAmountCents:Math.round(Math.max(0,tax)*100),
        competence:form.competence,source:"manual",status:"open"}}}));
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar a linha de cobrança.","error");return;}
      setRentalChargeModal(null);showToast("Linha de cobrança adicionada sem emitir faturamento.");
    }catch(error){showToast(error?.message||"O servidor não respondeu ao salvar a cobrança.","error");}
    finally{setSalvandoEquipamento("");}
  };
  const prepararMedicaoLocacao=rental=>{
    const competence=String(rental.inicio||ym).slice(0,7)||ym,[year,month]=competence.split("-").map(Number);
    const monthEnd=`${competence}-${String(new Date(year,month,0).getDate()).padStart(2,"0")}`;
    setRentalMeasurementModal({rentalId:rental.id,competence,utilizationStart:rental.inicio||`${competence}-01`,
      utilizationEnd:rental.fim||rental.plannedEndDate||monthEnd,fixedDiscount:"0"});
  };
  const salvarMedicaoLocacao=async form=>{
    setSalvandoEquipamento(`medicao-${form.rentalId}`);
    try{const result=await dispatchCommand?.(atual=>{const current=(atual.locacoesEquip||[]).find(item=>item.id===form.rentalId);return {
      type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_CHARGE_MEASURED,idempotencyKey:`locacao-medicao-${form.rentalId}-${form.competence}-${uid()}`,
      expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
      payload:{rentalId:form.rentalId,competence:form.competence,utilizationStart:form.utilizationStart,
        utilizationEnd:form.utilizationEnd,fixedDiscountCents:Math.round(Math.max(0,Number(String(form.fixedDiscount||0).replace(",","."))||0)*100)}};});
      if(!result?.ok){showToast(result?.reason||"Não foi possível medir a cobrança.","error");return;}
      setRentalMeasurementModal(null);showToast("Cobrança medida. Emissão e vencimento continuam pendentes.");
    }catch(error){showToast(error?.message||"O servidor não respondeu ao medir a cobrança.","error");}
    finally{setSalvandoEquipamento("");}
  };
  const prepararFaturaLocacao=rental=>{
    const eligible=(data.rentalChargeItems||[]).filter(item=>item.rentalId===rental.id&&["open","measured"].includes(item.status));
    if(!eligible.length){showToast("Não existem linhas abertas ou medidas para faturar.","error");return;}
    const competence=eligible[0].competence,items=eligible.filter(item=>item.competence===competence),issueDate=today(),due=new Date(`${issueDate}T00:00:00Z`);due.setUTCDate(due.getUTCDate()+10);
    setRentalInvoiceModal({rentalId:rental.id,workId:rentalWorkId(rental),competence,number:`FAT-${competence.replace("-","")}-${String((sourceData.rentalInvoices||[]).length+1).padStart(3,"0")}`,
      issueDate,dueDate:due.toISOString().slice(0,10),chargeItemIds:items.map(item=>item.id)});
  };
  const salvarFaturaLocacao=async form=>{
    const id=uid();setSalvandoEquipamento(`fatura-${form.rentalId}`);
    try{const result=await dispatchCommand?.(()=>({type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_ISSUED,
      idempotencyKey:`locacao-fatura-${id}`,expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
      payload:{invoice:{...form,id}}}));
      if(!result?.ok){showToast(result?.reason||"Não foi possível emitir a fatura.","error");return;}
      setRentalInvoiceModal(null);showToast("Fatura emitida com saldo em aberto. Nenhum recebimento foi registrado.");
    }catch(error){showToast(error?.message||"O servidor não respondeu ao emitir a fatura.","error");}
    finally{setSalvandoEquipamento("");}
  };

  // Achado ao auditar comandos operacionais nunca conectados a uma tela
  // (24/08/2026, ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md):
  // EQUIPMENT_RENTAL_INVOICE_RECEIPT_LINKED já existia e já era testado
  // (rental-receipts.js), mas nenhuma tela disparava. Vincula uma
  // transação bancária já importada (conciliação, mesmo padrão de
  // seleção já usado no pagamento de pedidos de compra - Sel filtrando
  // por sinal do valor, sem excluir por status: a validação de reuso já
  // é feita pelo próprio comando) ao saldo em aberto de uma fatura.
  const prepararRecebimentoFatura=invoice=>{
    setRentalReceiptModal({invoiceId:invoice.id,rentalId:invoice.rentalId,workId:rentalWorkId(invoice),
      transactionId:"",amount:(rentalInvoiceOpenCents(invoice)/100).toFixed(2).replace(".",","),
      paymentDate:today(),notes:""});
  };
  const salvarRecebimentoFatura=async form=>{
    const amount=valorDigitado(form.amount);
    if(temPendencia("recebimento",form))return;
    setSalvandoEquipamento(`recebimento-${form.invoiceId}`);
    try{
      const result=await dispatchCommand?.(atual=>{
        const invoice=(atual.rentalInvoices||[]).find(item=>item.id===form.invoiceId);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_RECEIPT_LINKED,
          idempotencyKey:`locacao-recebimento-${form.invoiceId}-${uid()}`,
          expectedVersion:Number(invoice?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{invoiceId:form.invoiceId,receipt:{transactionId:form.transactionId,
            paymentDate:form.paymentDate,amountCents:Math.round(amount*100),notes:form.notes||""}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível registrar o recebimento.","error");return;}
      setRentalReceiptModal(null);showToast("Recebimento vinculado à fatura.");
    }catch(error){showToast(error?.message||"O servidor não respondeu ao registrar o recebimento.","error");}
    finally{setSalvandoEquipamento("");}
  };

  // Ponte entre a Central operacional de locações (que só descreve a ação
  // escolhida) e os handlers/modais que já existiam. Nada aqui grava direto:
  // cada caso abre o mesmo modal ou dispara o mesmo comando de antes.
  const executarAcaoLocacao=(action,row,{competence}={})=>{
    const l=row.rental;
    const [kind]=String(action.id).split(":");
    if(kind==="medir")return prepararMedicaoLocacao(l);
    if(kind==="cobranca")return setRentalChargeModal({rentalId:l.id,workId:rentalWorkId(l),type:"freight",description:"",quantity:"1",unit:"un",unitPrice:"",discountAmount:"0",taxAmount:"0",competence:competence||ym});
    if(kind==="faturar")return prepararFaturaLocacao(l);
    if(kind==="revisar_desconto"){
      const invoice=row.invoices.find(item=>item.id===action.invoiceId);
      if(invoice)setRentalRevision({invoice});
      return;
    }
    if(kind==="receber"){
      const invoice=row.openInvoices.find(item=>item.id===action.invoiceId);
      return invoice&&prepararRecebimentoFatura(invoice);
    }
    if(kind==="aditivo")return prepararAditivoLocacao(l);
    if(kind==="substituir")return setRentalReplacementModal({rentalId:l.id,outgoingUnitId:l.equipmentUnitIds[0],incomingUnitId:"",date:today(),reason:"",notes:""});
    if(kind==="expedicao_parcial")return prepararMovimentacaoParcial(l,RENTAL_CHECKPOINT_TYPE.PARTIAL_DISPATCH);
    if(kind==="entrega_parcial")return prepararMovimentacaoParcial(l,RENTAL_CHECKPOINT_TYPE.PARTIAL_DELIVERY);
    if(kind==="ajuste")return prepararConclusaoAjuste(l);
    if(kind==="devolucao_parcial")return prepararDevolucaoParcial(l);
    if(kind==="avancar")return prepararTransicaoLocacao(l,action.nextState);
    if(kind==="encerrar")return encerrarLoc(l);
    if(kind==="editar")return setLocModal(l);
    if(kind==="excluir")return excluirLoc(l);
  };

  const salvarManut = async(f) => {
    if(temPendencia("manutencao",f))return;
    const m = { ...f, custo:Number(f.custo||0) };
    const id=f.id||uid();
    setSalvandoEquipamento("manutencao");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.manutencoesEquip||[]).find(item=>item.id===id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_MAINTENANCE_SAVED,idempotencyKey:`manutencao-equipamento-salvar-${id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{maintenance:{...m,id}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar a manutenção.","error");return;}
      setManutModal(null); showToast("Manutenção registrada.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao registrar a manutenção.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };
  const excluirManut = (m) => {
    setConfirmModal({
      titulo:`Excluir a manutenção de "${equipName(m.equipamentoId)}"?`,
      mensagem:"Ela deixará de contar como indisponibilidade da frota. O cancelamento permanecerá no histórico de auditoria.",
      tom:"danger",
      confirmLabel:"Excluir manutenção",
      onConfirmar:()=>executarExcluirManut(m),
    });
  };
  const executarExcluirManut = async(m) => {
    setSalvandoEquipamento("exclusao-manutencao");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.manutencoesEquip||[]).find(item=>item.id===m.id);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_MAINTENANCE_CANCELLED,
          idempotencyKey:`manutencao-equipamento-cancelar-${m.id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{maintenanceId:m.id,reason:"Excluída pelo histórico de manutenção"}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível excluir a manutenção.","error");return;}
      setManutModal(null);showToast("Manutenção excluída. A frota foi atualizada.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao excluir a manutenção.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };

  const salvarIndisponibilidade=async(f)=>{
    if(temPendencia("reserva",f))return;
    const id=f.id||uid();
    const isReservation=f.type==="reservation";
    setSalvandoEquipamento("indisponibilidade");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.equipmentUnavailability||[]).find(item=>item.id===id);
        return {type:isReservation?OPERATIONAL_COMMAND.EQUIPMENT_RESERVATION_SAVED:OPERATIONAL_COMMAND.EQUIPMENT_UNAVAILABILITY_SAVED,
          idempotencyKey:`indisponibilidade-equipamento-salvar-${id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{unavailability:{...f,id,quantity:Math.max(1,Number(f.quantity||1))}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível salvar a indisponibilidade.","error");return;}
      setIndispModal(null);showToast(isReservation?"Reserva registrada.":"Indisponibilidade registrada.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao salvar a indisponibilidade.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };

  const cancelarIndisponibilidade=(item)=>setConfirmModal({
    titulo:`Cancelar ${EQUIPMENT_UNAVAILABILITY_LABEL[item.type]||"indisponibilidade"}?`,
    mensagem:item.reason||"Sem motivo registrado.",
    tom:"danger",
    confirmLabel:"Cancelar indisponibilidade",
    onConfirmar:()=>executarCancelarIndisponibilidade(item),
  });
  const executarCancelarIndisponibilidade=async(item)=>{
    const isReservation=item.type==="reservation";
    setSalvandoEquipamento(`cancelar-indisp-${item.id}`);
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.equipmentUnavailability||[]).find(entry=>entry.id===item.id);
        return {type:isReservation?OPERATIONAL_COMMAND.EQUIPMENT_RESERVATION_CANCELLED:OPERATIONAL_COMMAND.EQUIPMENT_UNAVAILABILITY_CANCELLED,
          idempotencyKey:`indisponibilidade-equipamento-cancelar-${item.id}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{unavailabilityId:item.id,reason:"Cancelada no calendário de disponibilidade"}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível cancelar a indisponibilidade.","error");return;}
      setIndispModal(null);
      showToast("Indisponibilidade cancelada.");
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao cancelar a indisponibilidade.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };

  const salvarTransf = async(f) => {
    if(temPendencia("transferencia",f))return;
    const id=uid();
    setSalvandoEquipamento("transferencia");
    try{
      const result=await dispatchCommand?.(atual=>{
        const current=(atual.equipamentos||[]).find(item=>item.id===f.equipamentoId);
        return {type:OPERATIONAL_COMMAND.EQUIPMENT_TRANSFERRED,idempotencyKey:`equipamento-transferir-${f.equipamentoId}-${uid()}`,
          expectedVersion:Number(current?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{transfer:{...f,id,data:f.data||today()}}};
      });
      if(!result?.ok){showToast(result?.reason||"Não foi possível transferir o equipamento.","error");return;}
      setTransfModal(null); showToast(`Transferido para ${obraName(f.paraObraId)}.`);
    }catch(error){
      showToast(error?.message||"O servidor não respondeu ao transferir o equipamento.","error");
    }finally{
      setSalvandoEquipamento("");
    }
  };

  // Devolução da locação atrasada, só quando ela é a próxima etapa do ciclo e o perfil pode registrá-la.
  const devolucaoDe=rental=>{
    const row=buildRentalRows(data,{hoje:today(),periodo:{inicio:today(),fim:today()}}).find(item=>item.id===String(rental.id));
    const action=row&&rentalRowActions(row,currentUser).find(item=>item.nextState==="returned"||(item.kind==="encerrar"&&!rental.lifecycleState));
    return action&&(()=>executarAcaoLocacao(action,row));
  };

  // ---- Formulários vazios ----
  const equipVazio = { nome:"", categoria:"", patrimonio:"", proprietarioId:"", tarifas:{dia:"",semana:"",quinzena:"",mes:""}, tarifasCusto:{dia:"",semana:"",quinzena:"",mes:""}, quantidadeTotal:1, valorDiaria:"", custoDiaria:"", status:"disponivel", obraAtualId:obraIdFixo||"", aquisicao:"", valorAquisicao:"", sinapiReferenciaId:"", sinapiFonte:"", sinapiCodigo:"", sinapiDescricao:"", sinapiUnidade:"", sinapiPreco:"", sinapiDataBase:"", sinapiUf:"", sinapiDesonerado:true, imagemUrl:"", imagemTipo:"auto", obs:"" };
  const donoVazio  = { nome:"", documento:"", telefone:"", email:"", chavePix:"", obs:"" };
  const locVazio   = { equipamentoId:"", equipmentLotId:"",equipmentUnitIds:[],obraId:obraIdFixo||"", inicio:today(), fim:"", quantidade:1, tarifaNegociada:false, regraTarifaria:"best_combination", tarifas:{dia:0,semana:0,quinzena:0,mes:0}, tarifasCusto:{dia:0,semana:0,quinzena:0,mes:0}, valorDiaria:"", custoDiaria:"", descontoPct:"", descontoValor:"", obs:"" };
  const manutVazio = { equipamentoId:"",equipmentLotId:"",equipmentUnitIds:[],data:today(), inicio:today(), fim:"", quantidade:1, status:"programada", tipo:"corretiva", descricao:"", custo:"", pagoPor:"empresa", fornecedor:"", obs:"" };
  const indispVazio={equipmentId:"",equipmentUnitId:"",quantity:1,type:"reservation",startDate:today(),endDate:today(),reason:"",status:"ativa",workId:""};
  const transfVazio= { equipamentoId:"",equipmentLotId:"",equipmentUnitIds:[],quantidade:1,deLocationId:"depot",paraObraId:"", data:today(), responsavel:"", obs:"" };

  const obraOpts  = [{v:"",l:"Selecione a obra ou cliente"}, ...rentalProjectOptions(data).map(o=>({v:o.id,l:o.name}))];
  const equipOpts = [{v:"",l:"Selecione o equipamento"}, ...(data.equipamentos||[]).filter(e=>e.ativo!==false).map(e=>({
    v:e.id,l:[e.nome,e.patrimonio||e.categoria||"sem patrimônio",donoName(e.proprietarioId)].join(" · "),
  }))];
  const donoOpts  = [{v:"",l:"Empresa (própria)"}, ...(data.proprietariosEquip||[]).filter(p=>p.ativo!==false).map(p=>({v:p.id,l:p.nome}))];

  const mesLabel = (() => { const [y,m]=ym.split("-"); return `${MONTHS[Number(m)-1]} ${y}`; })();
  const mesesOpts = Array.from({length:12},(_,i)=>{ const d=new Date(now.getFullYear(),now.getMonth()-i,1); const v=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; return {v,l:`${MONTHS[d.getMonth()]} ${d.getFullYear()}`}; });

  return (
    <div className={`equipment-center ${contexto==="financeiro"?"is-financial":""}`} style={{display:"flex",flexDirection:"column",gap:"var(--arcd-box-gap)"}}>

      {(()=>{
        // Uma ação principal por tela: Nova locação na central e nas locações;
        // Novo equipamento no cadastro da frota. Os demais cadastros ficam no menu.
        const rentalFirst=contexto==="financeiro"||aba==="locacoes"||aba==="gestao";
        const novoCliente=()=>setClienteModal({id:`${RENTAL_CLIENT_PREFIX}${uid()}`,label:"",documento:"",endereco:"",telefone:"",email:""});
        return <PageHero
        eyebrow={contexto==="financeiro"?"Financeiro · ativos e locações":"Engenharia"}
        title={contexto==="financeiro"?"Locação de equipamentos":"Equipamentos"}
        description={contexto==="financeiro"
          ?"Disponibilidade, locações, manutenção e cobrança por obra."
          :`${contar(equipamentosAtivos.length,"equipamento ativo","equipamentos ativos")}. O custo da locação entra na obra.`}
        actions={<>
          {rentalFirst
            ?<Btn size="sm" disabled={Boolean(motivoSemLocacao)} disabledReason={motivoSemLocacao} onClick={()=>setLocModal(locVazio)}>
              <Ic n="plus"/> Nova locação
            </Btn>
            :<Btn size="sm" disabled={fleetTransferred} onClick={()=>setEquipModal(equipVazio)}><Ic n="plus"/> Novo equipamento</Btn>}
          {contexto==="financeiro"&&<Btn size="sm" v="secondary" disabled={!equipamentosAtivos.length} disabledReason={motivoSemLocacao} onClick={()=>setIndispModal(indispVazio)}><Ic n="calendar"/> Reservar ou bloquear</Btn>}
          <RecordMore label="Cadastros da frota e da locadora" text="Cadastros" className="equipment-registry-menu">
            {rentalFirst&&<Button variant="quiet" disabled={fleetTransferred} onClick={()=>setEquipModal(equipVazio)}>Novo equipamento</Button>}
            {(contexto==="financeiro"||aba==="locacoes")&&<Button variant="quiet" disabled={fleetTransferred} onClick={novoCliente}>Novo cliente da locadora</Button>}
            <Button variant="quiet" disabled={fleetTransferred} onClick={()=>setDonoModal(donoVazio)}>Proprietários de equipamentos</Button>
          </RecordMore>
          {rentalFirst&&motivoSemLocacao&&<p className="arcd-body-muted">{motivoSemLocacao}</p>}
        </>}
      />;
      })()}
      {fleetTransferred&&<ScopeNote title="Locações na MRC">A frota e as locações ficam na empresa MRC. Selecione MRC no cabeçalho para administrar equipamentos e cobranças; sem acesso à MRC, peça a liberação ao administrador. O custo das locações continua no DRE de cada obra da ARCD.</ScopeNote>}
      {fleetTransferred&&contexto==="financeiro"&&!currentUser?.obraId&&data.rentalHistoryConsultation?.length>0&&<Suspense fallback={<LoadingState label="histórico de locações"/>}>
        <LazyRentalHistoryConsultation records={data.rentalHistoryConsultation}/>
      </Suspense>}
      {!fleetTransferred&&(data.rentalClientWorks?.length>0||data.rentalClientSites?.length>0)&&<ScopeNote title="Obras próprias e clientes">As opções com prefixo ARCD são obras ativas da ARCD atendidas como clientes da locadora. O custo de cada locação entra no DRE da obra na ARCD.</ScopeNote>}
      {obraIdFixo&&<ScopeNote title="Obra de referência">{rentalProjectOptions(data).find(obra=>obra.id===obraIdFixo)?.name||"Obra atual"}. As novas locações desta tela já vêm com a obra preenchida.</ScopeNote>}

      {/* Abas internas: na central, o fluxo da locação; em Equipamentos, a frota vem primeiro. */}
      {(()=>{
        const mapa={id:"gestao",label:"Mapa de ocupação",count:locacoesAtivas.length,description:"Confira a disponibilidade antes de reservar ou contratar."};
        const locacoes={id:"locacoes",label:"Locações",count:(data.locacoesEquip||[]).length,description:"Acompanhe contratos, equipamentos em obra e devoluções."};
        const cobranca={id:"relatorio",label:"Cobrança por obra",description:"Selecione competência e obra, confira a cobrança e exporte o documento para o cliente."};
        const frota={id:"frota",label:"Frota",count:equipamentosAtivos.length,description:"Consulte situação, tarifas e receita de cada equipamento no mês."};
        const fisico={id:"fisico",label:"Cadastro físico",count:physicalRegistry.units.length+physicalRegistry.lots.length};
        const manutencao={id:"manutencao",label:"Manutenção",count:(data.manutencoesEquip||[]).length};
        return contexto==="financeiro"
          ?<FlowTabs label="Fluxo de equipamentos e locações" active={aba} onChange={setAba} steps={[mapa,locacoes,cobranca]}
            tools={[frota,fisico,manutencao]} toolsLabel="Frota, cadastros e manutenção"/>
          :<FlowTabs label="Fluxo de equipamentos" active={aba} onChange={setAba} steps={[frota,mapa,manutencao]}
            tools={[locacoes,cobranca,fisico]} toolsLabel="Locações, cobrança e cadastro físico"/>;
      })()}

      {/* ---------- FROTA ---------- */}
      {aba==="frota" && <>
        <div className="equipment-scope-bar equipment-scope-bar--map" role="group" aria-label="Mês, situação e pesquisa da frota">
          <Sel label="Mês" value={ym} onChange={setYm} options={mesesOpts}/>
          <Sel label="Situação hoje" value={situacaoFrota} onChange={setSituacaoFrota}
            options={[{v:"",l:"Todas"},{v:"livre",l:"Com unidade livre"},{v:"locado",l:"Locado"},{v:"manutencao",l:"Em manutenção"}]}/>
          <Inp label="Pesquisar na frota" value={busca} onChange={setBusca} placeholder="Nome, patrimônio ou dono"/>
        </div>
        {!isDesktop&&<RecordListPagination pagination={fleetPage} label="equipamentos na frota"/>}
        {!equipamentosAtivos.length?semFrota:frota.length===0
          ? <EmptyState headingLevel={3} title="Nenhum equipamento com estes filtros" description="Mude a situação ou a pesquisa para ver os demais itens da frota."
              action={<Btn v="secondary" onClick={()=>{setBusca("");setSituacaoFrota("");}}>Limpar filtros</Btn>}/>
          : <div className="equipment-fleet-grid" style={{gridTemplateColumns:formGrid(2)}}>
            {(isDesktop?frota:fleetPage.rows).map(e=>{
              const proprio = !e.proprietarioId;
              const fin = calcEquipMes(data, e.id, ym);
              const eventosEquip=eventsByEquipment.get(String(e.id))||[];
              const hojeNaFrota=disponibilidadeHoje(e);
              const selo=fleetAvailabilityBadge(e,hojeNaFrota);
              const atrasos=devolucoesAtrasadas.filter(({rental})=>rental.equipamentoId===e.id);
              const devolucao=atrasos.length>0&&devolucaoDe(atrasos[0].rental);
              const dp = picoUsoNoPeriodo(data,e,fleetPeriodDays,eventosEquip);
              const tf = e.tarifas || {};
              const tarifas = PACOTES_TARIFA.filter(p=>Number(tf[p.id]||0)>0).map(p=>`${fmt(tf[p.id])} por ${p.label}`).join(" · ");
              const temCusto=fin.custo>0;
              return (
                <article key={e.id} className="equipment-fleet-card" data-status={e.status||"disponivel"} data-compact={isMobile||undefined}>
                  {(!isMobile||equipmentImageFor(e).src)&&<EquipmentImage equipment={e}/>}
                  <div className="equipment-fleet-card__body">
                  <div className="equipment-fleet-card__head">
                    <div className="equipment-fleet-card__identity">
                      <RecordAction className="equipment-fleet-card__name" aria-label={`Abrir cadastro de ${e.nome}`} onClick={()=>setEquipModal(e)}>{e.nome}</RecordAction>
                      <p className="equipment-fleet-card__meta">{e.categoria||"Sem categoria"}{e.patrimonio?` · ${e.patrimonio}`:""} · {proprio?"Próprio":`De ${donoName(e.proprietarioId)}`}</p>
                    </div>
                    <StatusPill tone={selo.tone} data-state={selo.state}>{selo.label}</StatusPill>
                  </div>
                  {atrasos.length>0&&<p className="equipment-fleet-card__meta"><b data-tone="danger">{atrasos.length>1?`${contar(atrasos.length,"devolução atrasada","devoluções atrasadas")}, a mais antiga há `:"Devolução atrasada há "}{contar(atrasos[0].prazo.dias,"dia","dias")}</b></p>}
                  {/* Selo pela locação; local físico pelo cadastro, mesmo com a locação já encerrada. */}
                  {(()=>{const locais=equipmentPhysicalWorkIds(e,physicalRegistry);return locais.length>0&&<p className="equipment-fleet-card__meta">Está em {locais.map(obraName).join(", ")}</p>;})()}
                  {/* Estoque do item: total, em uso no pico e livres no pico */}
                  {dp.total > 1 && <p className="equipment-fleet-card__stock">
                    {dp.total} un. no total · {dp.pico} em uso no pico do mês · <span data-tone={dp.livreNoPico<=0?"warning":undefined}>{contar(Math.max(0,dp.livreNoPico),"livre","livres")}</span>
                    {dp.excedido&&<StatusPill tone="danger">Alocado além do que existe</StatusPill>}
                  </p>}
                  <dl className="equipment-fleet-card__money">
                    <div><dt>Tarifa</dt><dd>{tarifas||<span data-tone="warning">Sem tarifa</span>}</dd></div>
                    <div><dt><TermHelp label="Receita no mês" help={REVENUE_HELP}/></dt><dd>{fmt(fin.receita)}</dd></div>
                    {temCusto&&<div><dt><TermHelp label="Resultado no mês" help={RESULT_HELP}/></dt><dd data-tone={fin.lucro<0?"danger":undefined}>{fmt(fin.lucro)}</dd></div>}
                  </dl>
                  {e.sinapiCodigo&&<TaskDisclosure enabled={isMobile} summary="Referência SINAPI">
                  {e.sinapiCodigo&&<p className="equipment-fleet-card__meta">Referência SINAPI {e.sinapiCodigo}</p>}
                  {e.sinapiCodigo&&Number(e.valorAquisicao||0)>0&&Number(e.sinapiPreco||0)>0&&(()=>{
                    const variacao=(Number(e.valorAquisicao)-Number(e.sinapiPreco))/Number(e.sinapiPreco)*100;
                    return <p className="equipment-fleet-card__meta">Compra <b data-tone={variacao>0?"danger":undefined}>{new Intl.NumberFormat("pt-BR",{maximumFractionDigits:1,minimumFractionDigits:1}).format(Math.abs(variacao))}% {variacao>0?"acima":"abaixo"}</b> da referência SINAPI.</p>;
                  })()}
                  </TaskDisclosure>}
                  <div className="equipment-card-actions">
                    {atrasos.length>0&&(devolucao
                      ?<Btn size="sm" v="secondary" onClick={devolucao}>Registrar devolução</Btn>
                      :<Btn size="sm" v="secondary" onClick={()=>setLocModal(atrasos[0].rental)}>Ver locação</Btn>)}
                    <Btn size="sm" v="secondary" onClick={()=>setLocModal({...locVazio, equipamentoId:e.id, valorDiaria:e.valorDiaria, custoDiaria:e.custoDiaria, obraId:e.obraAtualId})}>Locar</Btn>
                    <Btn size="sm" v="secondary" onClick={()=>{
                      const lot=physicalRegistry.lots.find(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===String(e.id));
                      const unit=physicalRegistry.units.find(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===String(e.id));
                      const assetId=lot?.id||unit?.id;
                      const position=physicalRegistry.allocations.find(item=>(item.lotId||item.unitId)===assetId);
                      setTransfModal({...transfVazio,equipamentoId:e.id,equipmentLotId:lot?.id||"",equipmentUnitIds:unit?[unit.id]:[],deLocationId:position?.locationId||"depot"});
                    }}>Transferir</Btn>
                    <Btn size="sm" v="secondary" onClick={()=>setManutModal({...manutVazio, equipamentoId:e.id})}>Manutenção</Btn>
                    {hojeNaFrota.livre<=0&&<span className="equipment-fleet-card__meta">Sem unidade livre hoje</span>}
                  </div>
                  </div>
                </article>
              );
            })}
          </div>}
      </>}

      {/* ---------- CADASTRO FÍSICO: MODELO, LOTE E UNIDADE ---------- */}
      {aba==="fisico" && <>
        <div className="equipment-section-heading">
          <div>
            <p>Identidade e localização física</p>
            <small>Posição derivada das alocações em {fmtDate(today())}; o cadastro original continua guardado.</small>
          </div>
          {!physicalMigration&&currentUser?.role==="admin"&&<Btn size="sm" disabled={salvandoEquipamento==="cadastro-fisico"} onClick={materializarCadastroFisico}>
            <Ic n="layers"/> {salvandoEquipamento==="cadastro-fisico"?"Criando...":"Criar cadastro físico"}
          </Btn>}
        </div>

        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:"var(--arcd-space-2)"}}>
          <MiniKpi label="Modelos" value={String(physicalRegistry.models.length)} cor={C.text} sub="produto ou classe"/>
          <MiniKpi label="Lotes" value={String(physicalRegistry.lots.length)} cor={C.blue} sub="controle por quantidade"/>
          <MiniKpi label="Unidades físicas" value={String(physicalRegistry.units.length)} cor={C.green} sub="ativos individualizados"/>
          <MiniKpi label="Revisão manual" value={String(physicalRegistry.report.ambiguous.length)} cor={physicalRegistry.report.ambiguous.length?C.orange:C.green} sub="classificação ambígua"/>
        </div>

        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid ${physicalMigration?C.green:C.blue}55`,borderRadius:"var(--arcd-box-radius)",background:`${physicalMigration?C.green:C.blue}09`}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:physicalMigration?C.green:C.blue,fontWeight:600}}>{physicalMigration?"Cadastro físico criado.":"Prévia compatível calculada a partir da frota atual."}</p>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>A localização abaixo não usa o campo antigo de obra atual; ela vem das locações, reservas, manutenções e bloqueios ativos.</p>
        </div>

        {physicalRegistry.report.manualReview.length>0&&<div style={{border:`var(--arcd-border-width) solid ${C.orange}66`,borderRadius:"var(--arcd-box-radius)",background:`${C.orange}0B`,padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.orange}}>Registros que exigem revisão</p>
          <div style={{display:"grid",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>{physicalRegistry.report.manualReview.map(item=>{
            const source=(data.equipamentos||[]).find(equipment=>String(equipment.id)===String(item.equipmentId));
            return <div key={item.equipmentId} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}><span><b style={{color:"var(--arcd-text-primary)"}}>{source?.nome||item.equipmentId}</b> — {item.reason}</span>{physicalMigration&&currentUser?.role==="admin"&&<Btn size="sm" v="secondary" onClick={()=>setPhysicalReview({equipmentId:item.equipmentId,kind:Number(source?.quantidadeTotal||1)>1?"lot":"unit",lotCode:`LOTE-${item.equipmentId}`,unit:"un",assetTags:source?.patrimonio||""})}>Revisar</Btn>}</div>;
          })}</div>
        </div>}

        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          {physicalRegistry.models.map(model=>{
            const lots=physicalRegistry.lots.filter(item=>item.modelId===model.id);
            const units=physicalRegistry.units.filter(item=>item.modelId===model.id);
            const assetIds=new Set([...lots.map(item=>item.id),...units.map(item=>item.id)]);
            const allocations=physicalRegistry.allocations.filter(item=>assetIds.has(item.lotId||item.unitId));
            return <article key={model.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
              <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"start"}}>
                <div style={{minWidth:0}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{model.name}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{model.category||"Sem categoria"}{model.manufacturer?` · ${model.manufacturer}`:""}</p></div>
                <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:units.length?C.green:C.blue,background:`${units.length?C.green:C.blue}12`,borderRadius:"var(--arcd-radius-pill)",padding:"var(--arcd-space-half) var(--arcd-space-2)",whiteSpace:"nowrap"}}>{units.length?`${contar(units.length,"unidade","unidades")}`:`${lots.reduce((sum,lot)=>sum+Number(lot.quantity||0),0)} em lote`}</span>
              </div>
              <div style={{display:"grid",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>{allocations.map(allocation=>{
                const label=allocation.type==="work"?obraName(allocation.locationId):allocation.type==="depot"?"Depósito":allocation.type==="maintenance"?"Manutenção":allocation.type==="transport"?"Em transporte":allocation.type==="exceeded"?"Conflito de quantidade":"Bloqueado";
                const color=allocation.type==="work"?C.blue:allocation.type==="depot"?C.green:allocation.type==="exceeded"?C.red:C.orange;
                const unit=allocation.unitId?units.find(item=>item.id===allocation.unitId):null;
                return <div key={allocation.key} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-1) var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)",background:`${color}0B`,border:`var(--arcd-border-width) solid ${color}28`}}>
                  <span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}><b style={{color}}>{label}</b>{unit?.assetTag?` · ${unit.assetTag}`:""}</span><b style={{fontSize:"var(--arcd-type-label)",color}}>{allocation.quantity} un.</b>
                </div>;
              })}</div>
              {!allocations.length&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>Sem posição física disponível.</p>}
            </article>;
          })}
        </div>
      </>}

      {/* ---------- LOCAÇÕES ---------- */}
      {/* ---------- GESTAO DE LOCACAO: grade dia a dia, no estilo do ponto ---------- */}
      {aba==="gestao" && (()=>{
        const [ano,mes] = ym.split("-").map(Number);
        const diasMes = getDays(ano, mes-1);
        const siglaTipo={rental:"L",reservation:"R",maintenance:"M",inspection:"I",transport:"T",damage:"A",administrative_block:"B",quarantine:"Q"};
        const filtroObraEfetivo = obraIdFixo || filtroObraGestao;
        const linhas = equipamentos.map(eq => ({
          eq,
          r: rentalCalendarRow({
            rentals: data.locacoesEquip, equipment: eq, days: diasMes, workId: filtroObraEfetivo,
            equipmentEvents: eventsByEquipment.get(String(eq.id)),
          }),
        })).filter(({ r }) => filtroObraEfetivo==="all" || r.obras.length || r.grade.some(day=>day.eventos.length));
        const rentals = new Map((data.locacoesEquip || []).map(row => [row.id, row]));
        const maintenance = new Map((data.manutencoesEquip || []).map(row => [row.id, row]));
        const unavailability = new Map((data.equipmentUnavailability || []).map(row => [row.id, row]));
        const calendarActions = new Map();
        // Equipamentos primeiro: o Tab entra na grade pela primeira linha.
        for (const {eq} of linhas) calendarActions.set(eq.id, () => setEquipModal(eq));
        for (const {eq,r} of linhas) for (const day of r.grade) {
          const event = day.eventos.find(item=>item.affectsCapacity!==false) || day.eventos[0];
          if (!event) continue;
          const target = event.rentalId ? rentals.get(event.rentalId)
            : event.maintenanceId ? maintenance.get(event.maintenanceId) : unavailability.get(event.id);
          if (!target) continue;
          const open = event.rentalId ? setLocModal : event.maintenanceId ? setManutModal : setIndispModal;
          calendarActions.set(`${eq.id}/${day.data}`, () => open(target));
        }
        // Disponibilidade de cada dia uma vez só: serve às células e à legenda.
        const siglasEmUso = new Set();
        for (const linha of linhas) linha.dias = linha.r.grade.map(g => {
          const disponibilidade=availabilityOnDate(data,linha.eq,g.data,eventsByEquipment.get(String(linha.eq.id))||[]);
          const estourou=disponibilidade.livre===0&&disponibilidade.conflicts.reduce((sum,event)=>sum+Number(event.quantity||0),0)>disponibilidade.total;
          g.eventos.forEach(event=>siglasEmUso.add(event.type));
          if(estourou)siglasEmUso.add("conflict");
          return {disponibilidade,estourou};
        });
        const atrasadas = devolucoesAtrasadas.filter(({rental}) => filtroObraEfetivo==="all" || String(rentalWorkId(rental))===filtroObraEfetivo);
        const activeCalendarCell = calendarActions.has(calendarFocus) ? calendarFocus : calendarActions.keys().next().value;
        const resumo = summarizeRentalCalendar(linhas.map(l=>l.r));
        const ocupacaoTexto = formatCalendarPercent.format(resumo.ocupacaoPct / 100);
        const nLocacoes = new Set(linhas.flatMap(l=>l.r.rentalIds)).size;
        const diaCurto = iso => iso.slice(8,10);
        const hojeIso = today();

        return (<>
          <div className="equipment-scope-bar equipment-scope-bar--map" role="group" aria-label="Mês, obra e pesquisa do mapa">
            <Sel label="Mês" value={ym} onChange={setYm} options={mesesOpts}/>
            {obraIdFixo
              ? <Inp label="Obra" value={rentalProjectOptions(data).find(o=>o.id===obraIdFixo)?.name||"Obra atual"} onChange={()=>{}} disabled/>
              : <Sel label="Obra" value={filtroObraGestao} onChange={setFiltroObraGestao}
                   options={[{v:"all",l:"Todas as obras e clientes"},...rentalProjectOptions(data).map(o=>({v:o.id,l:o.name}))]}/>
            }
            <Inp label="Pesquisar equipamento" value={busca} onChange={setBusca} placeholder="Nome ou patrimônio"/>
          </div>

          <TaskDisclosure enabled={isMobile} summary="Indicadores do mês">
          <dl className="mrc-kpi-strip mrc-kpi-strip--summary equipment-kpis" aria-label={`Indicadores de ${mesLabel}`}>
            <div className="mrc-kpi-strip__item">
              <dt className="mrc-kpi__label"><TermHelp label="Ocupação no mês" help={OCCUPANCY_HELP}/></dt>
              <dd className="mrc-kpi__value">{resumo.unidadeDiasPossiveis?ocupacaoTexto:"—"}</dd>
              <dd className="mrc-kpi__detail">{resumo.unidadeDiasPossiveis?`${resumo.unidadeDiasLocados} de ${resumo.unidadeDiasPossiveis} diárias de unidade locadas`:"Sem diárias no período"}</dd>
            </div>
            <div className="mrc-kpi-strip__item" data-tone={periodPeak&&periodPeak.total>0&&periodPeak.freeAtPeak===0?"warning":undefined}>
              <dt className="mrc-kpi__label"><TermHelp label="Em uso no pico" help={PEAK_HELP}/></dt>
              <dd className="mrc-kpi__value">{periodPeak?`${periodPeak.peak} de ${periodPeak.total} un.`:"—"}</dd>
              <dd className="mrc-kpi__detail">{periodPeak?`${contar(periodPeak.freeAtPeak,"unidade livre","unidades livres")} no dia de maior uso (frota toda)`:""}</dd>
            </div>
            <div className="mrc-kpi-strip__item">
              <dt className="mrc-kpi__label"><TermHelp label="Receita de locação (pelo uso)" help={REVENUE_HELP}/></dt>
              <dd className="mrc-kpi__value">{fmt(resumo.receita)}</dd>
              <dd className="mrc-kpi__detail">{nLocacoes?`${contar(nLocacoes,"locação","locações")} em ${mesLabel}`:`Sem locação em ${mesLabel}`}</dd>
            </div>
            <div className="mrc-kpi-strip__item">
              <dt className="mrc-kpi__label"><TermHelp label="Repasse a proprietários" help={PASSTHROUGH_HELP}/></dt>
              <dd className="mrc-kpi__value">{fmt(resumo.repasse)}</dd>
              <dd className="mrc-kpi__detail">{resumo.repasse>0?`Após repasse: ${fmt(resumo.resultadoAposRepasse)}`:"Sem equipamento de terceiro locado"}</dd>
            </div>
          </dl>
          </TaskDisclosure>

          {atrasadas.length>0&&<div role="status" className="flex flex-wrap items-center gap-2">
            <StatusPill tone="danger">{contar(atrasadas.length,"devolução atrasada","devoluções atrasadas")}</StatusPill>
            <span>{equipName(atrasadas[0].rental.equipamentoId)} em {obraName(rentalWorkId(atrasadas[0].rental))}, há {contar(atrasadas[0].prazo.dias,"dia","dias")}{atrasadas.length>1?" (a mais antiga)":""}</span>
            <Btn size="sm" v="secondary" onClick={()=>atrasadas.length>1?setAba("locacoes"):setLocModal(atrasadas[0].rental)}>{atrasadas.length>1?"Ver locações":"Ver locação"}</Btn>
          </div>}

          {linhas.length>0&&<ul className="equipment-calendar-legend" aria-label="Legenda do mapa">
            {Object.entries(siglaTipo).filter(([type])=>siglasEmUso.has(type)).map(([type,sigla])=><li key={type}><span className="equipment-calendar-swatch" data-state={type} aria-hidden="true">{sigla}</span>{EQUIPMENT_UNAVAILABILITY_LABEL[type]}</li>)}
            <li><span className="equipment-calendar-swatch" aria-hidden="true">—</span>Livre</li>
            {siglasEmUso.has("conflict")&&<li><span className="equipment-calendar-swatch" data-state="conflict" aria-hidden="true">!</span>Alocado além da frota</li>}
            {linhas.some(({eq})=>Number(eq.quantidadeTotal||1)>1)&&<li data-calendar-legend="count">Número após a sigla: unidades ocupadas (ex.: L1 = 1 unidade em locação). Número em vermelho abaixo: unidades livres, só quando a frota não basta.</li>}
          </ul>}

          {!equipamentosAtivos.length?semFrota:linhas.length===0
            ? <EmptyState headingLevel={3} title="Nenhum equipamento com estes filtros" description="Troque a obra ou limpe a pesquisa para ver o mapa."
                action={(busca||filtroObraEfetivo!==(obraIdFixo||"all"))&&<Btn v="secondary" onClick={()=>{setBusca("");setFiltroObraGestao(obraIdFixo||"all");}}>Limpar filtros</Btn>}/>
            : <div ref={abrirNoDiaDeHoje} tabIndex={0} role="region" aria-label={`Mapa de ocupação de ${mesLabel}, com rolagem lateral`} className="equipment-calendar-scroll">
              <table className="arcd-data-table__table equipment-calendar" data-table-layout="matrix" onKeyDown={navigateRentalCalendar}>
                <thead className="arcd-sticky-table-header-cells">
                  <tr>
                    <th scope="col" className="equipment-calendar__equipment">Equipamento</th>
                    {diasMes.map(d=>(
                      <th key={d} scope="col" className="equipment-calendar__day" data-weekend={isWeekend(d)||undefined} data-today={d===hojeIso||undefined} aria-current={d===hojeIso?"date":undefined}>
                        <span>{diaCurto(d)}</span><small>{weekdayShort(d)}</small>
                      </th>
                    ))}
                    {[["Dias","Dias com locação"],["Ocup.","Ocupação por unidade"],["Receita","Receita pelo uso"],["Repasse","Repasse ao proprietário"]].map(([h,t])=>(
                      <th key={h} scope="col" className="equipment-calendar__total" data-align={h==="Dias"||h==="Ocup."?undefined:"end"} title={t}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {linhas.map(({eq,r,dias},rowIndex)=>(
                    <tr key={eq.id}>
                      <th scope="row" className="equipment-calendar__equipment">
                        <RecordAction className="w-full text-left" data-rental-calendar-cell="" data-calendar-row={rowIndex} data-calendar-day="-1"
                          tabIndex={eq.id===activeCalendarCell?0:-1}
                          aria-describedby={calendarHelpId} onFocus={()=>setCalendarFocus(eq.id)} onClick={calendarActions.get(eq.id)}>
                          {/* Nome acessível pelo conteúdo: contém o texto visível (WCAG 2.5.3). */}
                          <span className="sr-only">Abrir equipamento </span>
                          <span className="equipment-calendar__name" title={eq.nome}>{eq.nome}</span>
                          <span className="equipment-calendar__owner">
                          {donoName(eq.proprietarioId)}
                          {Number(eq.quantidadeTotal||1)>1 && (()=>{
                            const pk = picoUsoNoPeriodo(data,eq,diasMes,eventsByEquipment.get(String(eq.id))||[]);
                            return <span data-tone={pk.excedido?"danger":undefined}>
                              {" · "}pico {pk.pico} de {pk.total}{pk.excedido?" (além da frota)":""}
                            </span>;
                          })()}
                          {r.obras.length>1?` · ${contar(r.obras.length,"obra","obras")}`:""}
                          </span>
                        </RecordAction>
                      </th>
                      {r.grade.map((g,dayIndex)=>{
                        const eventos=g.eventos;
                        const {disponibilidade,estourou}=dias[dayIndex];
                        const varias=disponibilidade.total>1;
                        const resumoTipos=["rental","reservation","maintenance","inspection","transport","damage","administrative_block","quarantine"]
                          .map(type=>{const qtd=eventos.filter(event=>event.type===type).reduce((sum,event)=>sum+Number(event.quantity||0),0);return qtd?`${siglaTipo[type]}${varias?qtd:""}`:"";}).filter(Boolean);
                        const titulo=`${fmtDateFull(g.data)} · ${eventos.length?eventos.map(event=>`${EQUIPMENT_UNAVAILABILITY_LABEL[event.type]||event.type}: ${event.reason}`).join(" · ") :"Livre"} · ${disponibilidade.livre} de ${disponibilidade.total} ${disponibilidade.livre===1?"livre":"livres"} na frota${estourou?" · alocado além da frota":""}`;
                        const principal=eventos.find(event=>event.affectsCapacity!==false)||eventos[0];
                        const cellKey = `${eq.id}/${g.data}`;
                        const open = calendarActions.get(cellKey);
                        // Com registro, o nome do botão vem do conteúdo e inclui a sigla visível (WCAG 2.5.3).
                        const contents = <>
                          {open&&<span className="sr-only">Abrir registro de {eq.nome} · </span>}
                          <span className="equipment-calendar__code" aria-hidden={open?undefined:"true"}>{resumoTipos.join(" ")||"—"}</span>
                          {/* Livres só aparecem quando há conflito: no dia normal o número repetido só confundia. */}
                          {varias&&estourou&&<span className="equipment-calendar__free" data-tone="danger" aria-hidden={open?undefined:"true"}>{disponibilidade.livre}</span>}
                          <span className="sr-only">{open?` · ${titulo}`:titulo}</span>
                        </>;
                        return (
                          <td key={g.data} title={titulo} className="equipment-calendar__cell"
                              data-state={estourou?"conflict":principal?principal.type:undefined}
                              data-weekend={isWeekend(g.data)||undefined} data-today={g.data===hojeIso||undefined}>
                            {open ? <RecordAction className="w-full" data-rental-calendar-cell="" data-calendar-row={rowIndex} data-calendar-day={dayIndex}
                              tabIndex={cellKey===activeCalendarCell?0:-1}
                              aria-describedby={calendarHelpId} onFocus={()=>setCalendarFocus(cellKey)} onClick={open}>{contents}</RecordAction> : contents}
                          </td>
                        );
                      })}
                      <td className="equipment-calendar__total">{r.diasLocado}</td>
                      <td className="equipment-calendar__total">{formatCalendarPercent.format(r.ocupacaoPct / 100)}</td>
                      <td className="equipment-calendar__total" data-align="end">{fmt(r.receita)}</td>
                      <td className="equipment-calendar__total" data-align="end">{r.custo>0?fmt(r.custo):"—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
          {linhas.length>0&&<p id={calendarHelpId} className="equipment-calendar-help">
            Valores seguem a obra filtrada. Role a grade para o lado para ver todos os dias; setas navegam e Enter abre o registro.
          </p>}
        </>);
      })()}

      {aba==="locacoes" && <RentalOperationsPanel
        data={data} user={currentUser} hoje={today()} obraIdFixo={obraIdFixo} busy={!!salvandoEquipamento}
        onNovaLocacao={()=>setLocModal(locVazio)} onAction={executarAcaoLocacao}/>}

      {/* ---------- MANUTENÇÃO ---------- */}
      {aba==="manutencao" && <>
        <div className="equipment-section-heading">
          <div><p>Histórico de manutenção</p><small>Custos preventivos e corretivos vinculados à frota</small></div>
          <Btn size="sm" onClick={()=>setManutModal(manutVazio)}><Ic n="plus"/> Registrar manutenção</Btn>
        </div>
        {(data.manutencoesEquip||[]).length===0
          ? <EmptyState headingLevel={3} title="Nenhuma manutenção registrada" description="Registre serviços e custos para acompanhar a disponibilidade real da frota."/>
          : <div className="equipment-record-list">
            {[...(data.manutencoesEquip||[])].sort((a,b)=>(b.data||"").localeCompare(a.data||"")).map(m=>{
              const cancelada=m.status==="cancelada";
              const equipamento=(data.equipamentos||[]).find(item=>item.id===m.equipamentoId);
              const jaDescartado=!equipamento||equipamento.ativo===false;
              return (
                <article key={m.id} className="equipment-record" data-maintenance={m.tipo||"corretiva"}>
                  <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
                    <div style={{minWidth:0}}>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{equipName(m.equipamentoId)}{jaDescartado&&<span style={{marginLeft:"var(--arcd-space-1)"}}><Badge color={C.muted}>Descartado</Badge></span>}</p>
                      <p style={{fontSize:"var(--arcd-type-caption)",color:cancelada?C.red:"var(--arcd-text-secondary)"}}>
                        {fmtDate(m.inicio||m.data)} {cancelada?"→ excluída":m.fim?`→ ${fmtDate(m.fim)}`:"→ prazo indeterminado"} · {m.tipo}{m.descricao?` · ${m.descricao}`:""}
                      </p>
                      <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>Pago por {m.pagoPor==="proprietario"?"proprietário":"empresa"}{m.fornecedor?` · ${m.fornecedor}`:""}</p>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:cancelada?"var(--arcd-text-secondary)":C.red}}>{fmt(m.custo)}</p>
                    </div>
                  </div>
                  <div className="equipment-record-actions">
                    {!cancelada&&<Btn size="sm" v="secondary" onClick={()=>setManutModal(m)}><Ic n="edit"/> Editar</Btn>}
                    {!cancelada&&<Btn size="sm" v="destructive" disabled={!!salvandoEquipamento} onClick={()=>excluirManut(m)}><Ic n="trash"/> Excluir</Btn>}
                    {/* Achado de 02/09/2026: um equipamento que quebra durante a
                        manutenção (sem conserto viável) só podia ser descartado
                        indo até a aba Frota. Reaproveita exatamente o mesmo
                        fluxo de "Excluir equipamento" (excluirEquip) - mesma
                        confirmação, mesmo bloqueio de locação aberta, mesmo
                        comando EQUIPMENT_DEACTIVATED - só disponível também
                        aqui, de onde a quebra é descoberta na prática. */}
                    {!jaDescartado&&equipamento&&<Btn size="sm" v="destructive" disabled={!!salvandoEquipamento} onClick={()=>excluirEquip(equipamento)} title="Marcar este equipamento como descartado - saiu de serviço, sem conserto viável">
                      <Ic n="trash"/> Descartar equipamento
                    </Btn>}
                  </div>
                </article>
              );
            })}
          </div>}
      </>}

      {/* ---------- RELATÓRIO MENSAL ---------- */}
      {aba==="relatorio" && <Suspense fallback={<LoadingState label="relatórios de equipamentos"/>}>
        <LazyEquipmentBillingReports currentUser={currentUser} obraIdFixo={obraIdFixo}
          data={data}
          period={ym}
          periodOptions={mesesOpts}
          onPeriodChange={setYm}
          ownerName={donoName}
          hoje={today()}
          formatDate={fmtDate}
          formatComposition={textoComposicao}
          onPrintManagement={()=>imprimirRelEquipGerencial(data,ym,mesLabel,rel,relPorObra,donoName,showToast)}
          onPrintWork={obra=>imprimirRelEquipObra(data,ym,mesLabel,relPorObra,obra,showToast)}
          onExportManagement={()=>exportarRelEquipPorObra(data,ym,relPorObra,{donoName})}
          onExportWork={obra=>exportarRelEquipObraDetalhado(data,ym,relPorObra,obra)}
          onEditRental={rentalId=>{
            const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalId);
            if(rental)setLocModal(rental);
          }}
          onDeleteRental={rentalId=>{
            const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalId);
            if(rental)excluirLoc(rental);
          }}
          onAddRentalToWork={work=>setLocModal({...locVazio,obraId:work?.id||obraIdFixo||""})}
        />
      </Suspense>}

      {/* ===== MODAIS ===== */}
      {equipModal && (
        <Modal title={equipModal.id?"Editar equipamento":"Novo equipamento"} onClose={()=>{setEquipModal(null);setBuscaSinapiEquip("");setResultadosSinapiEquip([]);setAvisoSinapiEquip("");}} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
            <div className="equipment-sinapi-reference" style={{gridColumn:"1/-1"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginBottom:"var(--arcd-space-2)"}}>
                <div>
                  <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Referência de compra SINAPI</p>
                  <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Consulte somente equipamentos, vincule o código oficial e compare o preço de aquisição.</p>
                </div>
                {equipModal.sinapiCodigo&&<Badge color={C.blue}>SINAPI {equipModal.sinapiCodigo}</Badge>}
              </div>
              <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
                <Sel label="Base SINAPI" value={baseSinapiEquipId} onChange={v=>{setBaseSinapiEquipId(v);setBuscaSinapiEquip("");setResultadosSinapiEquip([]);}}
                  options={[{v:"",l:basesSinapiEquip.length?"Selecione a base":"Nenhuma base SINAPI pronta"},...basesSinapiEquip.map(b=>({v:b.id,l:`${b.dataBase||"Sem data"}${b.uf?` · ${b.uf}`:""} · ${b.desonerado===false?"não desonerada":"desonerada"}`}))]}/>
                <Inp label="Pesquisar equipamento" value={buscaSinapiEquip} onChange={setBuscaSinapiEquip} placeholder="Código, betoneira, compactador, gerador..."/>
              </div>
              {(carregandoSinapiEquip||avisoSinapiEquip||resultadosSinapiEquip.length>0)&&<div style={{marginTop:"var(--arcd-space-2)",maxHeight:210,overflowY:"auto",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)"}}>
                {carregandoSinapiEquip&&<LoadingState label="equipamentos no SINAPI"/>}
                {avisoSinapiEquip&&<p style={{fontSize:"var(--arcd-type-label)",color:C.orange,padding:"var(--arcd-space-2)",lineHeight:1.45}}>{avisoSinapiEquip}</p>}
                {resultadosSinapiEquip.map((item,index)=>{
                  const base=basesSinapiEquip.find(b=>b.id===baseSinapiEquipId);
                  const preco=(base?.desonerado===false?Number(item.precoNao||0):Number(item.precoDes||0))||Number(item.precoDes||0)||Number(item.precoNao||0);
                  return <button type="button" key={`${item.codigo}-${index}`} onClick={()=>selecionarEquipamentoSinapi(item)} style={{display:"grid",gridTemplateColumns:"90px minmax(0,1fr) 110px",gap:"var(--arcd-space-2)",width:"100%",alignItems:"center",padding:"var(--arcd-space-2) var(--arcd-space-2)",border:0,borderTop:index?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none",background:"transparent",cursor:"pointer",textAlign:"left"}}>
                    <b style={{fontSize:"var(--arcd-type-caption)",color:C.blue}}>{item.codigo}</b>
                    <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.descricao}</span>
                    <b style={{fontSize:"var(--arcd-type-caption)",color:C.yellowD,textAlign:"right"}}>{fmt(preco)}/{item.unidade||"UN"}</b>
                  </button>;
                })}
              </div>}
              {equipModal.sinapiCodigo&&<div style={{marginTop:"var(--arcd-space-2)",display:"grid",gridTemplateColumns:formGrid(3),gap:"var(--arcd-space-2)"}}>
                <div style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)"}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Referência SINAPI</p><b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>{fmt(Number(equipModal.sinapiPreco||0))}</b><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{equipModal.sinapiUnidade||"UN"} · {equipModal.sinapiDataBase||"sem data"}{equipModal.sinapiUf?` · ${equipModal.sinapiUf}`:""}</p></div>
                <div style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)"}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Valor de compra</p><b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>{Number(equipModal.valorAquisicao||0)>0?fmt(Number(equipModal.valorAquisicao)):"A informar"}</b><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>valor efetivamente negociado</p></div>
                {(()=>{
                  const ref=Number(equipModal.sinapiPreco||0),compra=Number(equipModal.valorAquisicao||0);
                  const diferenca=compra-ref,pct=ref>0&&compra>0?diferenca/ref*100:0;
                  const cor=diferenca>0?C.red:C.green;
                  return <div style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)"}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Comparação</p>{ref>0&&compra>0?<><b style={{fontSize:"var(--arcd-type-body)",color:cor}}>{diferenca>0?"+":""}{fmt(diferenca)} · {pct>0?"+":""}{pct.toFixed(1)}%</b><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{diferenca>0?"acima da referência":"abaixo da referência"}</p></>:<><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Aguardando valor</b><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>preencha a aquisição</p></>}</div>;
                })()}
                <p style={{gridColumn:"1/-1",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",lineHeight:1.4}}>Referência gerencial. Confirme unidade, especificação, data-base, frete e condições comerciais antes de decidir a compra.</p>
              </div>}
            </div>
            <section className="equipment-image-editor" style={{gridColumn:"1/-1"}}>
              <EquipmentImage equipment={equipModal} preview/>
              <div className="equipment-image-editor__content">
                <div>
                  <p className="equipment-image-editor__eyebrow">Identificação visual da frota</p>
                  <h3>Uma unidade, sem cenário</h3>
                  <p>A imagem automática acompanha o nome do equipamento. Se houver uma foto real de catálogo em fundo branco, informe a URL e ela terá prioridade.</p>
                </div>
                <div className="equipment-image-editor__fields">
                  <Sel label="Ilustração" value={equipModal.imagemTipo||"auto"}
                    onChange={v=>setEquipModal(f=>({...f,imagemTipo:v}))}
                    options={EQUIPMENT_IMAGE_OPTIONS}/>
                  <Inp label="URL da foto original (opcional)" type="url" value={equipModal.imagemUrl||""} error={erroDe("equipamento",equipModal,"imagemUrl")}
                    onChange={v=>setEquipModal(f=>({...f,imagemUrl:v}))}
                    placeholder="https://.../equipamento.webp"/>
                </div>
                {!!equipModal.imagemUrl&&<Btn size="sm" v="secondary" onClick={()=>setEquipModal(f=>({...f,imagemUrl:""}))}>
                  Usar novamente a ilustração
                </Btn>}
              </div>
            </section>
            <Inp label="Nome *" value={equipModal.nome} error={erroDe("equipamento",equipModal,"nome")} onChange={v=>setEquipModal(f=>({...f,nome:v}))} placeholder="Ex.: Betoneira 400L"/>
            <Inp label="Categoria" value={equipModal.categoria} onChange={v=>setEquipModal(f=>({...f,categoria:v}))} placeholder="Concretagem, Elevação..."/>
            <Inp label="Patrimônio / série" value={equipModal.patrimonio} onChange={v=>setEquipModal(f=>({...f,patrimonio:v}))}/>
            <Inp label="Quantidade que a empresa tem" type="number" min="1"
                 value={equipModal.quantidadeTotal ?? 1}
                 onChange={v=>setEquipModal(f=>({...f,quantidadeTotal:v}))}
                 placeholder="1"/>
            <Sel label="Proprietário" value={equipModal.proprietarioId} onChange={v=>setEquipModal(f=>({...f,proprietarioId:v}))} options={donoOpts}/>
            {/* TABELA DE TARIFAS: dia, semana, quinzena e mes. Deixe zerado o que
                nao for oferecido. Na cobranca o sistema monta a combinacao mais
                barata para o periodo - nunca cobra a mais que a modalidade menor. */}
            <div style={{gridColumn:"1/-1",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-half)"}}>Tarifas cobradas do cliente</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-2)",lineHeight:1.45}}>
                Preencha só as modalidades que você oferece. Quando o período puder ser
                cobrado de mais de um jeito, o sistema usa sempre o <b>menor valor</b>.
              </p>
              <div style={{display:"grid",gridTemplateColumns:formGrid(4),gap:"var(--arcd-space-2)"}}>
                {[["dia","Por dia"],["semana","Por semana"],["quinzena","Por quinzena"],["mes","Por mês"]].map(([k,l])=>(
                  <Inp key={k} label={`${l} (R$)`} type="number" min="0"
                       value={equipModal.tarifas?.[k] ?? ""}
                       onChange={v=>setEquipModal(f=>({...f,tarifas:{...(f.tarifas||{}),[k]:v}}))}/>
                ))}
              </div>
              {(() => {
                const t = equipModal.tarifas || {};
                const algum = ["dia","semana","quinzena","mes"].some(k=>Number(t[k]||0)>0);
                if (!algum) return <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>Opcional no cadastro. Você pode informar a tarifa agora ou negociar ao criar a locação.</p>;
                // Previa: quanto sai um mes cheio pela combinacao mais barata.
                const p30 = melhorTarifa(t, 30);
                return (
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>
                    Exemplo: 30 dias sairiam <b style={{color:C.green}}>{fmt(p30.total)}</b> ({textoComposicao(p30.composicao)}).
                  </p>
                );
              })()}
            </div>

            {equipModal.proprietarioId && (
              <div style={{gridColumn:"1/-1",background:`${C.blue}07`,border:`var(--arcd-border-width) solid ${C.blue}33`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-half)"}}>Repasse ao proprietário</p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.45}}>
                  O repasse acompanha automaticamente o <b>valor líquido da locação</b>.
                  Não existe uma segunda tabela de tarifas para o proprietário.
                </p>
              </div>
            )}
            <Sel label="Situação" value={equipModal.status} onChange={v=>setEquipModal(f=>({...f,status:v}))} options={Object.entries(STATUS_EQUIP).map(([v,o])=>({v,l:o.l}))}/>
            <Sel label="Obra atual" value={equipModal.obraAtualId} onChange={v=>setEquipModal(f=>({...f,obraAtualId:v}))} options={obraOpts}/>
            <Inp label="Data de aquisição" type="date" value={equipModal.aquisicao} onChange={v=>setEquipModal(f=>({...f,aquisicao:v}))}/>
            <Inp label="Valor de aquisição (R$)" type="number" value={equipModal.valorAquisicao} onChange={v=>setEquipModal(f=>({...f,valorAquisicao:v}))}/>
            <div style={{gridColumn:"1/-1"}}><Inp label="Observações" value={equipModal.obs} onChange={v=>setEquipModal(f=>({...f,obs:v}))} multiline/></div>
            <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:equipModal.id?"minmax(140px,.35fr) minmax(200px,1fr)":"1fr",gap:"var(--arcd-space-2)"}}>
              {equipModal.id&&<Btn full v="destructive" loading={salvandoEquipamento==="exclusao"} disabled={!!salvandoEquipamento}
                onClick={()=>excluirEquip(equipModal)}><Ic n="trash"/> {salvandoEquipamento==="exclusao"?"Excluindo...":"Excluir equipamento"}</Btn>}
              <Btn full loading={salvandoEquipamento==="equipamento"} disabled={!!salvandoEquipamento}
                onClick={()=>salvarEquip(equipModal)}>{salvandoEquipamento==="equipamento"?"Salvando equipamento...":"Salvar equipamento"}</Btn>
            </div>
          </div>
        </Modal>
      )}

      {donoModal && (
        <Modal title={donoModal.id?"Editar proprietário":"Novo proprietário (terceiro)"} onClose={()=>setDonoModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
            <Inp label="Nome *" value={donoModal.nome} error={erroDe("proprietario",donoModal,"nome")} onChange={v=>setDonoModal(f=>({...f,nome:v}))}/>
            <CampoCNPJ label="CNPJ (busca) / CPF" value={donoModal.documento} onChange={v=>setDonoModal(f=>({...f,documento:v}))}
              onEncontrado={d=>setDonoModal(f=>({...f, nome:f.nome||d.nome, telefone:f.telefone||d.telefone, email:f.email||d.email }))}/>
            <Inp label="Telefone" value={donoModal.telefone} onChange={v=>setDonoModal(f=>({...f,telefone:v}))}/>
            <Inp label="E-mail" value={donoModal.email} onChange={v=>setDonoModal(f=>({...f,email:v}))}/>
            <Inp label="Chave Pix" value={donoModal.chavePix} onChange={v=>setDonoModal(f=>({...f,chavePix:v}))}/>
            <Inp label="Observações" value={donoModal.obs} onChange={v=>setDonoModal(f=>({...f,obs:v}))} multiline/>
            <Btn full loading={salvandoEquipamento==="proprietario"} disabled={!!salvandoEquipamento}
              onClick={()=>salvarDono(donoModal)}>{salvandoEquipamento==="proprietario"?"Salvando proprietário...":"Salvar proprietário"}</Btn>
          </div>
        </Modal>
      )}

      {clienteModal && (
        <Modal title="Novo cliente da locadora" onClose={()=>setClienteModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",margin:0}}>Para alugar a quem não é obra da empresa nem da ARCD. O cliente aparece em Obra ou cliente; a locação entra como receita da empresa e não lança custo em obra.</p>
            <Inp label="Nome do cliente *" value={clienteModal.label} error={erroDe("cliente",clienteModal,"label")} onChange={v=>setClienteModal(f=>({...f,label:v}))}/>
            <CampoCNPJ label="CNPJ (busca) / CPF" value={clienteModal.documento} onChange={v=>setClienteModal(f=>({...f,documento:v}))}
              onEncontrado={d=>setClienteModal(f=>({...f, label:f.label||d.nome, telefone:f.telefone||d.telefone, email:f.email||d.email }))}/>
            <Inp label="Endereço da obra" value={clienteModal.endereco} onChange={v=>setClienteModal(f=>({...f,endereco:v}))}/>
            <Inp label="Telefone" value={clienteModal.telefone} onChange={v=>setClienteModal(f=>({...f,telefone:v}))}/>
            <Inp label="E-mail" value={clienteModal.email} onChange={v=>setClienteModal(f=>({...f,email:v}))}/>
            <Btn full loading={salvandoEquipamento==="cliente"} disabled={!!salvandoEquipamento}
              onClick={()=>salvarCliente(clienteModal)}>{salvandoEquipamento==="cliente"?"Salvando cliente...":"Salvar cliente"}</Btn>
          </div>
        </Modal>
      )}

      {physicalReview&&(()=>{const source=(data.equipamentos||[]).find(item=>String(item.id)===String(physicalReview.equipmentId));const expected=Math.max(1,Number(source?.quantidadeTotal||1));return <Modal title={`Revisar cadastro físico · ${source?.nome||"Equipamento"}`} onClose={()=>setPhysicalReview(null)}>
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <Sel label="Classificação *" value={physicalReview.kind} onChange={v=>setPhysicalReview(form=>({...form,kind:v}))} options={[{v:"lot",l:"Lote controlado por quantidade"},{v:"unit",l:"Unidades físicas individualizadas"}]}/>
          {physicalReview.kind==="lot"?<><Inp label="Identificação do lote *" value={physicalReview.lotCode} onChange={v=>setPhysicalReview(form=>({...form,lotCode:v}))}/><Inp label="Unidade de controle" value={physicalReview.unit} onChange={v=>setPhysicalReview(form=>({...form,unit:v}))}/><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Quantidade preservada do cadastro: <b>{expected}</b>.</p></>:<><Inp label={`Patrimônios / séries (${expected}) *`} value={physicalReview.assetTags} onChange={v=>setPhysicalReview(form=>({...form,assetTags:v}))} multiline placeholder="Separe por vírgula ou uma linha por unidade"/><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Informe exatamente {contar(Number(expected)||0,"identificação única","identificações únicas")}.</p></>}
          <Btn full disabled={!!salvandoEquipamento} onClick={()=>salvarRevisaoFisica(physicalReview)}>{salvandoEquipamento===`revisao-fisica-${physicalReview.equipmentId}`?"Salvando...":"Salvar classificação física"}</Btn>
        </div>
      </Modal>;})()}

      {rentalInvoiceModal&&(()=>{const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalInvoiceModal.rentalId);const eligible=(data.rentalChargeItems||[]).filter(item=>item.rentalId===rentalInvoiceModal.rentalId&&item.competence===rentalInvoiceModal.competence&&["open","measured"].includes(item.status));const selected=eligible.filter(item=>(rentalInvoiceModal.chargeItemIds||[]).includes(item.id)),total=selected.reduce((sum,item)=>sum+Number(item.netAmountCents||0),0);return <Modal title={`Emitir fatura · ${equipName(rental?.equipamentoId)}`} onClose={()=>setRentalInvoiceModal(null)} wide>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-warning-border)`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-warning-surface)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-warning-text)"}}>EMISSÃO · AINDA NÃO RECEBIDA</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>A emissão congela as linhas selecionadas e cria saldo em aberto, sem movimentar banco.</p></div>
          <Inp label="Número da fatura *" value={rentalInvoiceModal.number} onChange={v=>setRentalInvoiceModal(form=>({...form,number:v}))}/>
          <Inp label="Competência *" type="month" disabled value={rentalInvoiceModal.competence} onChange={()=>{}}/>
          <Inp label="Data de emissão *" type="date" value={rentalInvoiceModal.issueDate} onChange={v=>setRentalInvoiceModal(form=>({...form,issueDate:v}))}/>
          <Inp label="Vencimento *" type="date" value={rentalInvoiceModal.dueDate} onChange={v=>setRentalInvoiceModal(form=>({...form,dueDate:v}))}/>
          <div style={{gridColumn:"1/-1",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-primary)"}}>LINHAS DA FATURA</p>{eligible.map(item=>{const checked=(rentalInvoiceModal.chargeItemIds||[]).includes(item.id);return <label key={item.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) 0",fontSize:"var(--arcd-type-label)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}><span><input type="checkbox" checked={checked} onChange={()=>setRentalInvoiceModal(form=>({...form,chargeItemIds:checked?form.chargeItemIds.filter(id=>id!==item.id):[...form.chargeItemIds,item.id]}))} style={{marginRight:"var(--arcd-space-2)"}}/>{item.description}</span><b>{fmt(Number(item.netAmountCents||0)/100)}</b></label>;})}</div>
          <div style={{gridColumn:"1/-1",display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-warning-text)"}}><span>Total faturado</span><span>{fmt(total/100)}</span></div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Btn v="secondary" full onClick={()=>setRentalInvoiceModal(null)}>Cancelar</Btn><Btn full disabled={!!salvandoEquipamento||!selected.length||total<=0} loading={salvandoEquipamento===`fatura-${rentalInvoiceModal.rentalId}`} onClick={()=>salvarFaturaLocacao(rentalInvoiceModal)}>Emitir com saldo aberto</Btn></div>
        </div>
      </Modal>;})()}

      {rentalRevision&&<RentalDiscountRevisionDialog invoice={rentalRevision.invoice} onClose={()=>setRentalRevision(null)}
        onSave={async (revision, key)=>{
          const result=await dispatchCommand?.(()=>({
            type:OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_DISCOUNT_REVISED,
            idempotencyKey:key,
            expectedVersion:Number(rentalRevision.invoice.version||0),
            actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
            payload:{invoiceId:rentalRevision.invoice.id,...revision},
          }));
          if(result?.ok)showToast("Revisão registrada. Consulte os valores e o motivo em Faturas.");
          return result;
        }}/>}
      {rentalReceiptModal&&(()=>{const invoice=(data.rentalInvoices||[]).find(item=>item.id===rentalReceiptModal.invoiceId);const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalReceiptModal.rentalId);const candidates=(data.transacoes||[]).filter(t=>Number(t.valor)>0).slice().sort((a,b)=>(b.data||"").localeCompare(a.data||"")).slice(0,80);return <Modal title={`Vincular recebimento · ${invoice?.number||""}`} onClose={()=>setRentalReceiptModal(null)}>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-success-border)`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-success-surface)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-success-text)"}}>RECEBIMENTO · CONCILIAÇÃO BANCÁRIA</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{equipName(rental?.equipamentoId)} · saldo em aberto {fmt(rentalInvoiceOpenCents(invoice)/100)}</p></div>
          <div style={{gridColumn:"1/-1"}}><Sel label="Transação bancária recebida *" value={rentalReceiptModal.transactionId} error={erroDe("recebimento",rentalReceiptModal,"transactionId")} onChange={v=>setRentalReceiptModal(form=>({...form,transactionId:v}))}
            options={[{v:"",l:"Selecione..."},...candidates.map(t=>({v:t.id,l:`${fmtDate(t.data)} · ${fmt(Number(t.valor||0))} · ${t.descricao||"Entrada bancária"}`}))]}/></div>
          <Inp label="Valor recebido (R$) *" value={rentalReceiptModal.amount} error={erroDe("recebimento",rentalReceiptModal,"amount")} onChange={v=>setRentalReceiptModal(form=>({...form,amount:v}))}/>
          <Inp label="Data do recebimento *" type="date" value={rentalReceiptModal.paymentDate} onChange={v=>setRentalReceiptModal(form=>({...form,paymentDate:v}))}/>
          <div style={{gridColumn:"1/-1"}}><Inp label="Observação" value={rentalReceiptModal.notes} onChange={v=>setRentalReceiptModal(form=>({...form,notes:v}))}/></div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Btn v="secondary" full onClick={()=>setRentalReceiptModal(null)}>Cancelar</Btn><Btn full disabled={!!salvandoEquipamento||!rentalReceiptModal.transactionId} loading={salvandoEquipamento===`recebimento-${rentalReceiptModal.invoiceId}`} onClick={()=>salvarRecebimentoFatura(rentalReceiptModal)}>Vincular recebimento</Btn></div>
        </div>
      </Modal>;})()}

      {rentalMeasurementModal&&(()=>{const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalMeasurementModal.rentalId),equipment=(data.equipamentos||[]).find(item=>item.id===rental?.equipamentoId);const preview=buildRentalPeriodicCharge({rental,equipment,utilizationStart:rentalMeasurementModal.utilizationStart,utilizationEnd:rentalMeasurementModal.utilizationEnd,competence:rentalMeasurementModal.competence,fixedDiscountCents:Math.round((Number(String(rentalMeasurementModal.fixedDiscount||0).replace(",","."))||0)*100)});return <Modal title={`Medir competência · ${equipName(rental?.equipamentoId)}`} onClose={()=>setRentalMeasurementModal(null)}>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-info-border)`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-info-surface)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-info-text)"}}>MEDIÇÃO CONTRATUAL · NÃO FATURADA</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Utilização, competência, emissão e pagamento permanecem etapas separadas.</p></div>
          <Inp label="Competência *" type="month" value={rentalMeasurementModal.competence} onChange={v=>setRentalMeasurementModal(form=>({...form,competence:v}))}/>
          <Inp label="Desconto fixo desta medição (R$)" value={rentalMeasurementModal.fixedDiscount} onChange={v=>setRentalMeasurementModal(form=>({...form,fixedDiscount:v}))}/>
          <Inp label="Início da utilização *" type="date" value={rentalMeasurementModal.utilizationStart} onChange={v=>setRentalMeasurementModal(form=>({...form,utilizationStart:v}))}/>
          <Inp label="Fim da utilização *" type="date" value={rentalMeasurementModal.utilizationEnd} onChange={v=>setRentalMeasurementModal(form=>({...form,utilizationEnd:v}))}/>
          <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid ${preview.ok?"var(--arcd-success-border)":"var(--arcd-danger-border)"}`,borderRadius:"var(--arcd-box-radius)"}}>{preview.ok?<><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Regra: {preview.record.billingRule} · bruto {fmt(preview.record.grossAmountCents/100)} · descontos {fmt(preview.record.discountAmountCents/100)}</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-success-text)",marginTop:"var(--arcd-space-half)"}}>Líquido medido: {fmt(preview.record.netAmountCents/100)}</p></>:<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-danger-text)"}}>{preview.reason}</p>}</div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Btn v="secondary" full onClick={()=>setRentalMeasurementModal(null)}>Cancelar</Btn><Btn full disabled={!!salvandoEquipamento||!preview.ok} loading={salvandoEquipamento===`medicao-${rentalMeasurementModal.rentalId}`} onClick={()=>salvarMedicaoLocacao(rentalMeasurementModal)}>Confirmar medição</Btn></div>
        </div>
      </Modal>;})()}

      {rentalChargeModal&&(()=>{const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalChargeModal.rentalId);const quantity=Number(String(rentalChargeModal.quantity||0).replace(",","."))||0,price=Number(String(rentalChargeModal.unitPrice||0).replace(",","."))||0,discount=Number(String(rentalChargeModal.discountAmount||0).replace(",","."))||0,tax=Number(String(rentalChargeModal.taxAmount||0).replace(",","."))||0;const preview=Math.round((quantity*price-discount+tax)*100)/100;return <Modal title={`Adicionar cobrança · ${equipName(rental?.equipamentoId)}`} onClose={()=>setRentalChargeModal(null)} wide>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-warning-border)`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-warning-surface)"}}><p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-warning-text)"}}>LINHA PREPARADA · NÃO FATURADA</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{obraName(rental?.obraId)} · esta inclusão não gera título nem lançamento bancário.</p></div>
          <Sel label="Tipo *" value={rentalChargeModal.type} onChange={v=>setRentalChargeModal(form=>({...form,type:v}))} options={[{v:"rental",l:"Locação"},{v:"mobilization",l:"Mobilização"},{v:"demobilization",l:"Desmobilização"},{v:"freight",l:"Frete"},{v:"operator",l:"Operador"},{v:"fuel",l:"Combustível"},{v:"cleaning",l:"Limpeza"},{v:"insurance",l:"Seguro"},{v:"accessory",l:"Acessório"},{v:"overtime",l:"Hora excedente"},{v:"late_fee",l:"Atraso"},{v:"damage",l:"Avaria"},{v:"lost_item",l:"Item perdido"},{v:"adjustment",l:"Ajuste"},{v:"discount",l:"Desconto"},{v:"reversal",l:"Estorno"}]}/>
          <Inp label="Competência *" type="month" value={rentalChargeModal.competence} onChange={v=>setRentalChargeModal(form=>({...form,competence:v}))}/>
          <div style={{gridColumn:"1/-1"}}><Inp label="Descrição *" value={rentalChargeModal.description} error={erroDe("cobranca",rentalChargeModal,"description")} onChange={v=>setRentalChargeModal(form=>({...form,description:v}))}/></div>
          <Inp label="Quantidade *" value={rentalChargeModal.quantity} error={erroDe("cobranca",rentalChargeModal,"quantity")} onChange={v=>setRentalChargeModal(form=>({...form,quantity:v}))}/>
          <Inp label="Unidade *" value={rentalChargeModal.unit} error={erroDe("cobranca",rentalChargeModal,"unit")} onChange={v=>setRentalChargeModal(form=>({...form,unit:v}))}/>
          <Inp label="Preço unitário (R$) *" value={rentalChargeModal.unitPrice} error={erroDe("cobranca",rentalChargeModal,"unitPrice")} onChange={v=>setRentalChargeModal(form=>({...form,unitPrice:v}))}/>
          <Inp label="Desconto (R$)" value={rentalChargeModal.discountAmount} onChange={v=>setRentalChargeModal(form=>({...form,discountAmount:v}))}/>
          <Inp label="Imposto (R$)" value={rentalChargeModal.taxAmount} onChange={v=>setRentalChargeModal(form=>({...form,taxAmount:v}))}/>
          <div style={{display:"flex",alignItems:"end",justifyContent:"flex-end",fontSize:"var(--arcd-type-body)",fontWeight:600,color:["discount","reversal"].includes(rentalChargeModal.type)?"var(--arcd-danger-text)":"var(--arcd-success-text)"}}>Líquido previsto: {fmt(["discount","reversal"].includes(rentalChargeModal.type)?-Math.max(0,preview):Math.max(0,preview))}</div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Btn v="secondary" full onClick={()=>setRentalChargeModal(null)}>Cancelar</Btn><Btn full disabled={!!salvandoEquipamento} loading={salvandoEquipamento===`cobranca-${rentalChargeModal.rentalId}`} onClick={()=>salvarLinhaCobranca(rentalChargeModal)}>Salvar linha</Btn></div>
        </div>
      </Modal>;})()}

      {rentalAmendmentModal&&(()=>{const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalAmendmentModal.rentalId);return <Modal
        title={`Prorrogar ou renovar · ${equipName(rental?.equipamentoId)}`} onClose={()=>setRentalAmendmentModal(null)}>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-info-border)`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-info-surface)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-info-text)"}}>ADITIVO DE PRAZO AUDITÁVEL</p>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{obraName(rental?.obraId)} · término planejado atual: {fmtDate(rentalAmendmentModal.currentEnd)}</p>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>As tarifas e os descontos negociados permanecem congelados. O encerramento real não será alterado.</p>
          </div>
          <Sel label="Tipo de aditivo *" value={rentalAmendmentModal.type} onChange={v=>setRentalAmendmentModal(form=>({...form,type:v}))} options={[{v:"extension",l:"Prorrogação"},{v:"renewal",l:"Renovação"}]}/>
          {rentalAmendmentModal.type==="extension"
            ?<Inp label="Novo término planejado *" type="date" value={rentalAmendmentModal.newEndDate} onChange={v=>setRentalAmendmentModal(form=>({...form,newEndDate:v}))}/>
            :<><Inp label="Início da renovação *" type="date" value={rentalAmendmentModal.startDate} onChange={v=>setRentalAmendmentModal(form=>({...form,startDate:v}))}/><Inp label="Fim da renovação *" type="date" value={rentalAmendmentModal.endDate} onChange={v=>setRentalAmendmentModal(form=>({...form,endDate:v}))}/></>}
          <div style={{gridColumn:"1/-1"}}><Inp label="Motivo" value={rentalAmendmentModal.reason} onChange={v=>setRentalAmendmentModal(form=>({...form,reason:v}))} multiline/></div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Btn v="secondary" full onClick={()=>setRentalAmendmentModal(null)}>Cancelar</Btn><Btn full disabled={!!salvandoEquipamento} loading={salvandoEquipamento===`aditivo-${rentalAmendmentModal.rentalId}`} onClick={()=>salvarAditivoLocacao(rentalAmendmentModal)}>Salvar aditivo</Btn></div>
        </div>
      </Modal>;})()}

      {rentalReplacementModal&&(()=>{const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalReplacementModal.rentalId);const modelIds=new Set(physicalRegistry.models.filter(item=>String(item.legacySourceId||"")===String(rental?.equipamentoId)).map(item=>String(item.id)));const unitOptions=physicalRegistry.units.filter(item=>modelIds.has(String(item.modelId))).map(item=>({v:item.id,l:item.assetTag||item.serialNumber||item.id}));return <Modal title={`Substituir unidade · ${equipName(rental?.equipamentoId)}`} onClose={()=>setRentalReplacementModal(null)}>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <Sel label="Unidade atual *" value={rentalReplacementModal.outgoingUnitId} onChange={v=>setRentalReplacementModal(form=>({...form,outgoingUnitId:v}))} options={unitOptions.filter(item=>(rental?.equipmentUnitIds||[]).includes(item.v))}/>
          <Sel label="Unidade substituta *" value={rentalReplacementModal.incomingUnitId} onChange={v=>setRentalReplacementModal(form=>({...form,incomingUnitId:v}))} options={[{v:"",l:"Selecione"},...unitOptions.filter(item=>!(rental?.equipmentUnitIds||[]).includes(item.v))]}/>
          <Inp label="Data *" type="date" value={rentalReplacementModal.date} onChange={v=>setRentalReplacementModal(form=>({...form,date:v}))}/>
          <Inp label="Motivo *" value={rentalReplacementModal.reason} onChange={v=>setRentalReplacementModal(form=>({...form,reason:v}))}/>
          <div style={{gridColumn:"1/-1"}}><Inp label="Observações" value={rentalReplacementModal.notes} onChange={v=>setRentalReplacementModal(form=>({...form,notes:v}))} multiline/></div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Btn v="secondary" full onClick={()=>setRentalReplacementModal(null)}>Cancelar</Btn><Btn full disabled={!!salvandoEquipamento} onClick={()=>salvarSubstituicaoLocacao(rentalReplacementModal)}>Confirmar substituição</Btn></div>
        </div>
      </Modal>;})()}

      {rentalCheckpointModal&&(()=>{const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalCheckpointModal.rentalId);const returnFlow=[RENTAL_CHECKPOINT_TYPE.RETURN,RENTAL_CHECKPOINT_TYPE.INSPECTION].includes(rentalCheckpointModal.type);return <Modal
        title={`${CHECKPOINT_LABEL[rentalCheckpointModal.type]} · ${equipName(rental?.equipamentoId)}`} onClose={()=>setRentalCheckpointModal(null)} wide>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid var(--arcd-info-border)`,borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-info-surface)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-info-text)"}}>EVIDÊNCIA OPERACIONAL OBRIGATÓRIA</p>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{obraName(rental?.obraId)} · {rentalStateLabel(rental?.lifecycleState||rental?.status)} → {rentalStateLabel(rentalCheckpointModal.nextState)}</p>
          </div>
          <Inp label="Data *" type="date" value={rentalCheckpointModal.date} onChange={v=>setRentalCheckpointModal(form=>({...form,date:v}))}/>
          <Inp label="Quantidade *" type="number" min="1" disabled={(rentalCheckpointModal.equipmentUnitIds||[]).length>0} value={rentalCheckpointModal.quantity} onChange={v=>setRentalCheckpointModal(form=>({...form,quantity:v}))}/>
          {(rental?.equipmentUnitIds||[]).length>0&&<div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-2)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)"}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600}}>UNIDADES FÍSICAS</p>{[RENTAL_CHECKPOINT_TYPE.PARTIAL_DISPATCH,RENTAL_CHECKPOINT_TYPE.PARTIAL_DELIVERY,RENTAL_CHECKPOINT_TYPE.PARTIAL_RETURN].includes(rentalCheckpointModal.type)?<div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-1)"}}>{(rental.equipmentUnitIds||[]).filter(id=>{const balance=rentalCheckpointModal.type===RENTAL_CHECKPOINT_TYPE.PARTIAL_DISPATCH?rentalDispatchBalance(rental,rental.rentalCheckpoints||[]):rentalCheckpointModal.type===RENTAL_CHECKPOINT_TYPE.PARTIAL_DELIVERY?rentalDeliveryBalance(rental,rental.rentalCheckpoints||[]):rentalReturnBalance(rental,rental.rentalCheckpoints||[]);return !(balance.movedUnitIds||balance.returnedUnitIds||[]).includes(String(id));}).map(unitId=>{const selected=(rentalCheckpointModal.equipmentUnitIds||[]).includes(unitId);const unit=physicalRegistry.units.find(item=>item.id===unitId);return <label key={unitId} style={{display:"inline-flex",gap:"var(--arcd-space-1)",alignItems:"center",fontSize:"var(--arcd-type-label)"}}><input type="checkbox" checked={selected} onChange={()=>setRentalCheckpointModal(form=>{const ids=selected?form.equipmentUnitIds.filter(id=>id!==unitId):[...form.equipmentUnitIds,unitId];return {...form,equipmentUnitIds:ids,quantity:Math.max(1,ids.length)};})}/>{unit?.assetTag||unitId}</label>;})}</div>:<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{physicalIdentityForRecord(data,{equipmentUnitIds:rentalCheckpointModal.equipmentUnitIds},(data.equipamentos||[]).find(item=>item.id===rental?.equipamentoId)).label}</p>}</div>}
          <Inp label="Acessórios" value={rentalCheckpointModal.accessories} onChange={v=>setRentalCheckpointModal(form=>({...form,accessories:v}))} placeholder="Separe por vírgula"/>
          <Inp label="Horímetro" type="number" min="0" value={rentalCheckpointModal.hourMeter} onChange={v=>setRentalCheckpointModal(form=>({...form,hourMeter:v}))}/>
          <Inp label="Combustível" value={rentalCheckpointModal.fuel} onChange={v=>setRentalCheckpointModal(form=>({...form,fuel:v}))} placeholder="Ex.: cheio, 3/4, 50%"/>
          <Inp label="Condição aparente" value={rentalCheckpointModal.condition} onChange={v=>setRentalCheckpointModal(form=>({...form,condition:v}))}/>
          {rentalCheckpointModal.type!==RENTAL_CHECKPOINT_TYPE.SEPARATION&&<Inp label="Responsável pela movimentação *" value={rentalCheckpointModal.responsible} onChange={v=>setRentalCheckpointModal(form=>({...form,responsible:v}))}/>}
          {[RENTAL_CHECKPOINT_TYPE.PARTIAL_DELIVERY,RENTAL_CHECKPOINT_TYPE.DELIVERY].includes(rentalCheckpointModal.type)&&<><Inp label="Responsável pelo recebimento *" value={rentalCheckpointModal.receivedBy} onChange={v=>setRentalCheckpointModal(form=>({...form,receivedBy:v}))}/><Inp label="Endereço da entrega *" value={rentalCheckpointModal.address} onChange={v=>setRentalCheckpointModal(form=>({...form,address:v}))}/><Inp label="Assinatura ou aceite" value={rentalCheckpointModal.acceptance} onChange={v=>setRentalCheckpointModal(form=>({...form,acceptance:v}))}/></>}
          {returnFlow&&<><Sel label="Limpeza" value={rentalCheckpointModal.cleaning} onChange={v=>setRentalCheckpointModal(form=>({...form,cleaning:v}))} options={[{v:"",l:"Não informado"},{v:"dispensada",l:"Dispensada"},{v:"realizada",l:"Realizada"},{v:"necessária",l:"Necessária"}]}/><Sel label="Necessita ajuste" value={String(rentalCheckpointModal.needsAdjustment)} onChange={v=>setRentalCheckpointModal(form=>({...form,needsAdjustment:v}))} options={[{v:"false",l:"Não"},{v:"true",l:"Sim"}]}/><Inp label="Avarias" value={rentalCheckpointModal.damages} onChange={v=>setRentalCheckpointModal(form=>({...form,damages:v}))} placeholder="Separe por vírgula"/><Inp label="Itens faltantes" value={rentalCheckpointModal.missingItems} onChange={v=>setRentalCheckpointModal(form=>({...form,missingItems:v}))} placeholder="Separe por vírgula"/></>}
          <div style={{gridColumn:"1/-1"}}><Inp label="Fotos (uma URL por linha)" value={rentalCheckpointModal.photos} onChange={v=>setRentalCheckpointModal(form=>({...form,photos:v}))} multiline/></div>
          <div style={{gridColumn:"1/-1"}}><Inp label="Observações" value={rentalCheckpointModal.notes} onChange={v=>setRentalCheckpointModal(form=>({...form,notes:v}))} multiline/></div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}><Btn v="secondary" full onClick={()=>setRentalCheckpointModal(null)}>Cancelar</Btn><Btn full disabled={!!salvandoEquipamento} loading={salvandoEquipamento===`checklist-${rentalCheckpointModal.rentalId}`} onClick={()=>salvarChecklistLocacao(rentalCheckpointModal)}>Salvar checklist</Btn></div>
        </div>
      </Modal>;})()}

      {locModal && (
        <Modal title={locModal.id?"Editar locação":"Nova locação"} onClose={()=>setLocModal(null)} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
            <Sel label="Equipamento *" value={locModal.equipamentoId} error={erroDe("locacao",locModal,"equipamentoId")} onChange={v=>{
              const e=(data.equipamentos||[]).find(x=>x.id===v);
              const lot=physicalRegistry.lots.find(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===String(v));
              setLocModal(f=>({...f,equipamentoId:v,equipmentLotId:lot?.id||"",equipmentUnitIds:[],quantidade:1,
                valorDiaria:f.valorDiaria||e?.valorDiaria||"",custoDiaria:f.custoDiaria||e?.custoDiaria||""}));
            }} options={equipOpts}/>
            <Sel label="Obra ou cliente *" value={locModal.obraId} error={erroDe("locacao",locModal,"obraId")} onChange={v=>setLocModal(f=>({...f,obraId:v}))} options={obraOpts}/>
            <Inp label="Início *" type="date" value={locModal.inicio} error={erroDe("locacao",locModal,"inicio")} onChange={v=>setLocModal(f=>({...f,inicio:v}))}/>
            <Inp label="Término (vazio = em andamento)" type="date" value={locModal.fim} onChange={v=>setLocModal(f=>({...f,fim:v}))}/>

            {/* QUANTIDADE: itens de lote (andaime, plataforma) vao varios para
                a mesma obra. Mostra quantos ainda estao livres na frota. */}
            {(() => {
              const eqQ = (data.equipamentos||[]).find(x=>x.id===locModal.equipamentoId);
              if (!eqQ) return null;
              const individualized=physicalRegistry.units.some(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===String(eqQ.id));
              const availability=rentalAvailability({data,equipment:eqQ,rental:locModal,exceptRentalId:locModal.id});
              const {total,rented:emUsoOutros,unavailable,free:livre,requested:pedido,exceeded:estoura}=availability;
              const periodo=`${fmtDate(locModal.inicio||today())} a ${locModal.fim?fmtDate(locModal.fim):"em aberto"}`;
              return (
                <div style={{gridColumn:"1/-1"}}>
                  <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)",alignItems:"end"}}>
                    <Inp label="Quantidade para esta obra *" type="number" min="1"
                         disabled={individualized}
                         value={locModal.quantidade ?? 1}
                         onChange={v=>setLocModal(f=>({...f,quantidade:v}))}/>
                    <div style={{background:estoura?`${C.red}0C`:"var(--arcd-surface-card)",
                                 border:`var(--arcd-border-width) solid ${estoura?C.red+"55":C.border}`,
                                 borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:.5,fontWeight:600}}>Disponibilidade de {periodo}</p>
                      <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>
                        <b>{total}</b> total · {contar(emUsoOutros,"locada","locadas")} · {contar(unavailable,"indisponível","indisponíveis")} ·{" "}
                        <b style={{color:livre>0?"var(--arcd-text-primary)":"var(--arcd-danger-text)"}}>{contar(livre,"livre","livres")}</b>
                      </p>
                      {estoura && (
                        <p style={{fontSize:"var(--arcd-type-label)",color:C.red,fontWeight:600,marginTop:"var(--arcd-space-1)",lineHeight:1.4}}>
                          Solicitação de {contar(pedido,"unidade","unidades")} bloqueada: há somente {contar(livre,"livre","livres")} no período.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
            {locModal.equipamentoId&&(()=>{
              const sourceId=String(locModal.equipamentoId);
              const units=physicalRegistry.units.filter(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===sourceId);
              const lots=physicalRegistry.lots.filter(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===sourceId);
              if(!units.length&&!lots.length)return null;
              return <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid ${C.blue}38`,borderRadius:"var(--arcd-box-radius)",background:`${C.blue}07`}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.blue}}>Identificação física</p>
                {lots.length>0&&<div style={{marginTop:"var(--arcd-space-2)"}}><Sel label="Lote" value={locModal.equipmentLotId||lots[0]?.id||""}
                  onChange={v=>setLocModal(form=>({...form,equipmentLotId:v,equipmentUnitIds:[]}))}
                  options={lots.map(lot=>({v:lot.id,l:`${lot.lotCode||lot.id} · ${lot.quantity} ${lot.unit||"un"}`}))}/></div>}
                {units.length>0&&<div style={{marginTop:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-1)"}}>Unidades desta locação</p>
                  <div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1)"}}>{units.map(unit=>{
                    const selected=(locModal.equipmentUnitIds||[]).includes(unit.id);
                    return <label key={unit.id} style={{display:"inline-flex",alignItems:"center",gap:"var(--arcd-space-1)",padding:"var(--arcd-space-1) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${selected?C.blue:C.border}`,borderRadius:"var(--arcd-radius-control)",background:selected?`${C.blue}10`:"var(--arcd-surface-card)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",cursor:"pointer"}}>
                      <input type="checkbox" checked={selected} onChange={()=>setLocModal(form=>{
                        const current=form.equipmentUnitIds||[];
                        const next=selected?current.filter(id=>id!==unit.id):[...current,unit.id];
                        return {...form,equipmentUnitIds:next,equipmentLotId:"",quantidade:Math.max(1,next.length)};
                      })} style={{accentColor:C.blue}}/>{unit.assetTag||unit.serialNumber||unit.id}
                    </label>;
                  })}</div>
                  <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>A quantidade acompanha o número de unidades marcadas.</p>
                </div>}
              </div>;
            })()}
            {/* Tarifas: por padrao usa a tabela do equipamento. Marque para
                negociar um preco so para esta obra. */}
            {(() => {
              const eq = (data.equipamentos||[]).find(x=>x.id===locModal.equipamentoId);
              const snapshotCongelado=!!locModal.commercialSnapshot;
              const commercialEligibility=locModal.id?rentalCommercialOverrideStatus(data,locModal.id):{allowed:false,reason:""};
              const usaProprias = locModal.tarifaNegociada===true
                || PACOTES_TARIFA.some(p => Number(locModal.tarifas?.[p.id]||0) > 0);
              const tarifasEfetivas = tarifasDaLocacao(locModal, eq);
              // Dias do contrato (se tiver fim); senao mostra a previa de 30 dias.
              const diasContrato = locModal.inicio && locModal.fim
                ? diasCorridos(locModal.inicio, locModal.fim) + 1 : 0;
              const diasPrevia = diasContrato || 30;
              const cob = cobrancaLocacao({...locModal, tarifas:tarifasEfetivas}, eq, diasPrevia);
              return (
                <div style={{gridColumn:"1/-1",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                  <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginBottom:"var(--arcd-space-2)"}}>
                      <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Tarifas desta locação</p>
                      {!snapshotCongelado&&<label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",cursor:"pointer"}}>
                        <input type="checkbox" checked={usaProprias}
                          onChange={e=>setLocModal(f=>({...f,
                            tarifaNegociada:e.target.checked,
                            tarifas: e.target.checked ? {...(eq?.tarifas||{})} : {dia:0,semana:0,quinzena:0,mes:0}}))}
                          style={{width:15,height:15,accentColor:C.yellowD,cursor:"pointer"}}/>
                        Negociar preço só para esta obra
                      </label>}
                    </div>
                    {snapshotCongelado ? <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
                      <div style={{flex:"1 1 360px"}}>
                        <p style={{fontSize:"var(--arcd-type-label)",color:C.blue,lineHeight:1.5}}>
                          Condições comerciais vigentes desde {locModal.commercialSnapshot.negociadoEm?fmtDate(String(locModal.commercialSnapshot.negociadoEm).slice(0,10)):"data não registrada"}
                          {locModal.commercialSnapshot.negociadoPor?` · definidas por ${locModal.commercialSnapshot.negociadoPor}`:""}. Alterações no cadastro do equipamento não modificam esta locação.
                        </p>
                        <p>{!commercialEligibility.allowed?commercialEligibility.reason:currentUser?.role==="admin"?"Para retirar o desconto, abra Editar condições comerciais e zere os dois campos.":"A edição das condições comerciais exige um administrador."}</p>
                        {commercialEligibility.invoices?.length>0&&["financeiro","admin"].includes(currentUser?.role)&&
                          <p>Para corrigir o saldo de uma fatura, use Revisar desconto no menu da locação.</p>}
                      </div>
                      {currentUser?.role==="admin"&&<Btn v="secondary" disabled={!commercialEligibility.allowed} onClick={()=>abrirEdicaoCondicoesComerciais(locModal)}>Editar condições comerciais</Btn>}
                    </div> : usaProprias ? (
                      <div style={{display:"grid",gridTemplateColumns:formGrid(4),gap:"var(--arcd-space-2)"}}>
                        {[["dia","Por dia"],["semana","Por semana"],["quinzena","Por quinzena"],["mes","Por mês"]].map(([k,l])=>(
                          <Inp key={k} label={`${l} (R$)`} type="number" min="0"
                               value={locModal.tarifas?.[k] ?? ""}
                               onChange={v=>setLocModal(f=>({...f,tarifas:{...(f.tarifas||{}),[k]:v}}))}/>
                        ))}
                      </div>
                    ) : (
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.5}}>
                        Usando a tabela do cadastro:{" "}
                        {PACOTES_TARIFA.filter(p=>Number(tarifasEfetivas?.[p.id]||0)>0)
                          .map(p=>`${p.label} ${fmt(tarifasEfetivas[p.id])}`).join(" · ") || "nenhuma tarifa cadastrada"}
                      </p>
                    )}
                  </div>

                  <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
                    <Sel label="Regra de cobrança *" disabled={snapshotCongelado} value={locModal.commercialSnapshot?.regraTarifaria||locModal.regraTarifaria||"best_combination"} onChange={v=>setLocModal(f=>({...f,regraTarifaria:v}))} options={[{v:"best_combination",l:"Melhor combinação tarifária"},{v:"calendar_day",l:"Por dia corrido"},{v:"business_day",l:"Por dia útil"},{v:"minimum_daily",l:"Diária mínima"},{v:"tariff_week",l:"Semana tarifária"},{v:"tariff_fortnight",l:"Quinzena tarifária"},{v:"thirty_day_month",l:"Mês de 30 dias"},{v:"civil_month",l:"Mês civil"},{v:"anniversary_cycle",l:"Ciclo por aniversário"}]}/>
                    <Inp label="Desconto ao cliente (%)" type="number" min="0" max="100" disabled={snapshotCongelado} value={locModal.descontoPct} onChange={v=>setLocModal(f=>({...f,descontoPct:v}))}/>
                    <Inp label="Desconto fixo (R$)" type="number" min="0" disabled={snapshotCongelado} value={locModal.descontoValor} onChange={v=>setLocModal(f=>({...f,descontoValor:v}))}/>
                  </div>

                  {/* Previa do que sera cobrado */}
                  <div style={{background:cob.semTarifa?"var(--arcd-warning-surface)":"var(--arcd-success-surface)",border:`var(--arcd-border-width) solid ${cob.semTarifa?"var(--arcd-warning-border)":"var(--arcd-success-border)"}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
                    <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:.5,marginBottom:"var(--arcd-space-1)"}}>
                      {diasContrato ? `Cobrança do período (${diasContrato} dia${diasContrato>1?"s":""})` : "Simulação para 30 dias"}
                    </p>
                    {cob.semTarifa
                      ? <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)"}}>Sem tarifa cadastrada para este equipamento.</p>
                      : (<>
                        <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
                          <span>{textoComposicao(cob.composicao)}{cob.quantidade>1?` × ${cob.quantidade} un`:""}</span>
                          <span style={{fontWeight:600}}>{fmt(cob.bruto)}</span>
                        </div>
                        {cob.quantidade>1 && (
                          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                            {fmt(cob.brutoUnitario)} por unidade
                          </p>
                        )}
                        {cob.desconto > 0.005 && (
                          <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",marginTop:"var(--arcd-space-half)"}}>
                            <span>Desconto</span><span>- {fmt(cob.desconto)}</span>
                          </div>
                        )}
                        <div style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-body)",fontWeight:600,
                                     color:"var(--arcd-success-text)",marginTop:"var(--arcd-space-1)",paddingTop:"var(--arcd-space-1)",borderTop:`var(--arcd-border-width) solid var(--arcd-success-border)`}}>
                          <span>Total</span><span>{fmt(cob.liquido)}</span>
                        </div>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:1.45}}>
                          Combinação mais barata entre as modalidades cadastradas.
                          Para a cobrança, 1 mês tarifário corresponde a 30 dias; um período de 31 dias soma 1 mês + 1 diária.
                        </p>
                      </>)}
                  </div>
                </div>
              );
            })()}
            <div style={{gridColumn:"1/-1"}}><Inp label="Observações" value={locModal.obs} onChange={v=>setLocModal(f=>({...f,obs:v}))} multiline/></div>
            <div style={{gridColumn:"1/-1"}}><Btn full loading={salvandoEquipamento==="locacao"} disabled={!!salvandoEquipamento} onClick={()=>salvarLoc(locModal)}>{salvandoEquipamento==="locacao"?"Salvando locação...":"Salvar locação"}</Btn></div>
          </div>
        </Modal>
      )}

      {rentalCommercialModal&&(()=>{const rental=(data.locacoesEquip||[]).find(item=>item.id===rentalCommercialModal.rentalId);const eq=(data.equipamentos||[]).find(item=>item.id===rentalCommercialModal.equipamentoId);const dias=rental?.inicio&&rental?.fim?diasCorridos(rental.inicio,rental.fim)+1:30;const preview=cobrancaLocacao({...rental,commercialSnapshot:null,tarifas:rentalCommercialModal.tarifas,descontoPct:rentalCommercialModal.descontoPct,descontoValor:rentalCommercialModal.descontoValor},eq,dias);return <Modal
        title={`Editar condições comerciais · ${equipName(rental?.equipamentoId)}`} onClose={()=>setRentalCommercialModal(null)} wide>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <div style={{gridColumn:"1/-1",background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-primary)"}}>Substituição administrativa</p>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",lineHeight:1.5,marginTop:"var(--arcd-space-half)"}}>As condições vigentes serão substituídas sem criar aditivo ou histórico comercial. O sistema mantém apenas versionamento técnico e impede a alteração quando já existe medição, fatura ou recebimento.</p>
          </div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:formGrid(4),gap:"var(--arcd-space-2)"}}>
            {[["dia","Por dia"],["semana","Por semana"],["quinzena","Por quinzena"],["mes","Por mês"]].map(([k,l])=>
              <Inp key={k} label={`${l} (R$)`} type="number" min="0" value={rentalCommercialModal.tarifas?.[k]??""}
                onChange={v=>setRentalCommercialModal(form=>({...form,tarifas:{...(form.tarifas||{}),[k]:v}}))}/>)}
          </div>
          <Sel label="Regra de cobrança *" value={rentalCommercialModal.regraTarifaria} onChange={v=>setRentalCommercialModal(form=>({...form,regraTarifaria:v}))}
            options={[{v:"best_combination",l:"Melhor combinação tarifária"},{v:"calendar_day",l:"Por dia corrido"},{v:"business_day",l:"Por dia útil"},{v:"minimum_daily",l:"Diária mínima"},{v:"tariff_week",l:"Semana tarifária"},{v:"tariff_fortnight",l:"Quinzena tarifária"},{v:"thirty_day_month",l:"Mês de 30 dias"},{v:"civil_month",l:"Mês civil"},{v:"anniversary_cycle",l:"Ciclo por aniversário"}]}/>
          <Inp label="Desconto ao cliente (%)" type="number" min="0" max="100" value={rentalCommercialModal.descontoPct} onChange={v=>setRentalCommercialModal(form=>({...form,descontoPct:v}))}/>
          <Inp label="Desconto fixo (R$)" type="number" min="0" value={rentalCommercialModal.descontoValor} onChange={v=>setRentalCommercialModal(form=>({...form,descontoValor:v}))}/>
          <div style={{gridColumn:"1/-1",background:`${C.green}0A`,border:`var(--arcd-border-width) solid ${C.green}44`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-3)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}><span>Prévia para {dias} dia{dias!==1?"s":""}</span><strong>{fmt(preview.liquido)}</strong></div>
            {preview.desconto>0.005&&<p style={{fontSize:"var(--arcd-type-caption)",color:C.orange,marginTop:"var(--arcd-space-half)"}}>Desconto total: {fmt(preview.desconto)}</p>}
          </div>
          <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
            <Btn v="secondary" full onClick={()=>setRentalCommercialModal(null)}>Cancelar</Btn>
            <Btn full disabled={!!salvandoEquipamento} loading={salvandoEquipamento===`condicoes-comerciais-${rentalCommercialModal.rentalId}`} onClick={()=>salvarCondicoesComerciais(rentalCommercialModal)}>Substituir condições</Btn>
          </div>
        </div>
      </Modal>;})()}

      {manutModal && (
        <Modal title={manutModal.id?"Editar manutenção":"Nova manutenção"} onClose={()=>setManutModal(null)} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
            <Sel label="Equipamento *" value={manutModal.equipamentoId} error={erroDe("manutencao",manutModal,"equipamentoId")} onChange={v=>{
              const lot=physicalRegistry.lots.find(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===String(v));
              setManutModal(f=>({...f,equipamentoId:v,equipmentLotId:lot?.id||"",equipmentUnitIds:[],quantidade:1}));
            }} options={equipOpts}/>
            <Inp label="Início *" type="date" value={manutModal.inicio||manutModal.data} error={erroDe("manutencao",manutModal,"data")} onChange={v=>setManutModal(f=>({...f,inicio:v,data:v}))}/>
            <Inp label="Término (vazio = prazo indeterminado)" type="date" value={manutModal.fim||""} onChange={v=>setManutModal(f=>({...f,fim:v}))}/>
            <Inp label="Unidades indisponíveis *" type="number" min="1"
              disabled={physicalRegistry.units.some(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===String(manutModal.equipamentoId))}
              value={manutModal.quantidade||1} onChange={v=>setManutModal(f=>({...f,quantidade:v}))}/>
            {manutModal.equipamentoId&&(()=>{
              const sourceId=String(manutModal.equipamentoId);
              const units=physicalRegistry.units.filter(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===sourceId);
              const lots=physicalRegistry.lots.filter(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===sourceId);
              return <div style={{gridColumn:"1/-1",padding:"var(--arcd-space-2) var(--arcd-space-3)",border:`var(--arcd-border-width) solid ${C.orange}38`,borderRadius:"var(--arcd-box-radius)",background:`${C.orange}07`}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.orange}}>Ativo que ficará indisponível</p>
                {lots.length>0&&<div style={{marginTop:"var(--arcd-space-2)"}}><Sel label="Lote" value={manutModal.equipmentLotId||lots[0]?.id||""} onChange={v=>setManutModal(form=>({...form,equipmentLotId:v,equipmentUnitIds:[]}))} options={lots.map(lot=>({v:lot.id,l:`${lot.lotCode||lot.id} · ${lot.quantity} ${lot.unit||"un"}`}))}/></div>}
                {units.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>{units.map(unit=>{
                  const selected=(manutModal.equipmentUnitIds||[]).includes(unit.id);
                  return <label key={unit.id} style={{display:"inline-flex",alignItems:"center",gap:"var(--arcd-space-1)",padding:"var(--arcd-space-1) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${selected?C.orange:C.border}`,borderRadius:"var(--arcd-radius-control)",background:selected?`${C.orange}10`:"var(--arcd-surface-card)",fontSize:"var(--arcd-type-label)",cursor:"pointer"}}><input type="checkbox" checked={selected} onChange={()=>setManutModal(form=>{const current=form.equipmentUnitIds||[];const next=selected?current.filter(id=>id!==unit.id):[...current,unit.id];return {...form,equipmentUnitIds:next,equipmentLotId:"",quantidade:Math.max(1,next.length)};})} style={{accentColor:C.orange}}/>{unit.assetTag||unit.serialNumber||unit.id}</label>;
                })}</div>}
              </div>;
            })()}
            <Sel label="Tipo" value={manutModal.tipo} onChange={v=>setManutModal(f=>({...f,tipo:v}))} options={[{v:"corretiva",l:"Corretiva"},{v:"preventiva",l:"Preventiva"}]}/>
            <Inp label="Custo (R$) *" type="number" value={manutModal.custo} error={erroDe("manutencao",manutModal,"custo")} onChange={v=>setManutModal(f=>({...f,custo:v}))}/>
            <Sel label="Pago por" value={manutModal.pagoPor} onChange={v=>setManutModal(f=>({...f,pagoPor:v}))} options={[{v:"empresa",l:"Empresa"},{v:"proprietario",l:"Proprietário (terceiro)"}]}/>
            <Inp label="Fornecedor / oficina" value={manutModal.fornecedor} onChange={v=>setManutModal(f=>({...f,fornecedor:v}))}/>
            <div style={{gridColumn:"1/-1"}}><Inp label="Descrição" value={manutModal.descricao} onChange={v=>setManutModal(f=>({...f,descricao:v}))} multiline/></div>
            <div style={{gridColumn:"1/-1"}}><Btn full disabled={!!salvandoEquipamento} onClick={()=>salvarManut(manutModal)}>{salvandoEquipamento==="manutencao"?"Salvando...":"Salvar manutenção"}</Btn></div>
          </div>
        </Modal>
      )}

      {indispModal && (
        <Modal title={indispModal.id?"Editar indisponibilidade":"Reservar ou bloquear equipamento"} onClose={()=>setIndispModal(null)} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
            <Sel label="Equipamento *" value={indispModal.equipmentId} error={erroDe("reserva",indispModal,"equipmentId")} onChange={v=>setIndispModal(f=>({...f,equipmentId:v}))} options={equipOpts}/>
            <Sel label="Tipo *" value={indispModal.type} onChange={v=>setIndispModal(f=>({...f,type:v}))} options={[
              {v:"reservation",l:"Reserva"},{v:"inspection",l:"Inspeção"},{v:"transport",l:"Transporte"},
              {v:"damage",l:"Avaria"},{v:"administrative_block",l:"Bloqueio administrativo"},{v:"quarantine",l:"Quarentena"},
            ]}/>
            <Inp label="Início *" type="date" value={indispModal.startDate} error={erroDe("reserva",indispModal,"startDate")} onChange={v=>setIndispModal(f=>({...f,startDate:v}))}/>
            <Inp label="Término *" type="date" value={indispModal.endDate} error={erroDe("reserva",indispModal,"endDate")} onChange={v=>setIndispModal(f=>({...f,endDate:v}))}/>
            <Inp label="Quantidade *" type="number" min="1" value={indispModal.quantity||1} onChange={v=>setIndispModal(f=>({...f,quantity:v}))}/>
            <Sel label="Obra (opcional)" value={indispModal.workId||""} onChange={v=>setIndispModal(f=>({...f,workId:v}))} options={obraOpts}/>
            <div style={{gridColumn:"1/-1"}}><Inp label="Motivo *" value={indispModal.reason} error={erroDe("reserva",indispModal,"reason")} onChange={v=>setIndispModal(f=>({...f,reason:v}))} multiline/></div>
            <div style={{gridColumn:"1/-1",display:"flex",gap:"var(--arcd-space-2)",justifyContent:"flex-end"}}>
              {indispModal.id&&isActiveUnavailability(indispModal)&&<Btn v="destructive" disabled={!!salvandoEquipamento} onClick={()=>cancelarIndisponibilidade(indispModal)}><Ic n="trash"/> Cancelar</Btn>}
              <Btn disabled={!!salvandoEquipamento} onClick={()=>salvarIndisponibilidade(indispModal)}><Ic n="check"/> {salvandoEquipamento==="indisponibilidade"?"Salvando...":"Salvar"}</Btn>
            </div>
          </div>
        </Modal>
      )}

      {transfModal && (
        <Modal title="Transferir equipamento" onClose={()=>setTransfModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
            <Sel label="Equipamento *" value={transfModal.equipamentoId} error={erroDe("transferencia",transfModal,"equipamentoId")} onChange={v=>{
              const lot=physicalRegistry.lots.find(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===String(v));
              const position=physicalRegistry.allocations.find(item=>item.lotId===lot?.id);
              setTransfModal(f=>({...f,equipamentoId:v,equipmentLotId:lot?.id||"",equipmentUnitIds:[],quantidade:1,deLocationId:position?.locationId||"depot"}));
            }} options={equipOpts}/>
            {transfModal.equipamentoId&&(()=>{
              const sourceId=String(transfModal.equipamentoId);
              const units=physicalRegistry.units.filter(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===sourceId);
              const lots=physicalRegistry.lots.filter(item=>String(item.legacySourceId||item.sourceEquipmentId||"")===sourceId);
              const selectedAssets=new Set([transfModal.equipmentLotId,...(transfModal.equipmentUnitIds||[])].filter(Boolean));
              const positions=physicalRegistry.allocations.filter(item=>selectedAssets.has(item.lotId||item.unitId)&&item.type!=="exceeded");
              const locationOptions=[...new Set(positions.map(item=>item.locationId))].map(id=>({v:id,l:id==="depot"?"Depósito":obraName(id)}));
              return <div style={{padding:"var(--arcd-space-2) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${C.blue}38`,borderRadius:"var(--arcd-box-radius)",background:`${C.blue}07`,display:"grid",gap:"var(--arcd-space-2)"}}>
                {lots.length>0&&<Sel label="Lote" value={transfModal.equipmentLotId||lots[0]?.id||""} onChange={v=>setTransfModal(form=>({...form,equipmentLotId:v,equipmentUnitIds:[]}))} options={lots.map(lot=>({v:lot.id,l:`${lot.lotCode||lot.id} · ${lot.quantity} ${lot.unit||"un"}`}))}/>}
                {units.length>0&&<div><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-1)"}}>Patrimônios</p><div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1)"}}>{units.map(unit=>{const selected=(transfModal.equipmentUnitIds||[]).includes(unit.id);return <label key={unit.id} style={{fontSize:"var(--arcd-type-label)",padding:"var(--arcd-space-1) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${selected?C.blue:C.border}`,borderRadius:"var(--arcd-radius-control)",cursor:"pointer"}}><input type="checkbox" checked={selected} onChange={()=>setTransfModal(form=>{const current=form.equipmentUnitIds||[];const next=selected?current.filter(id=>id!==unit.id):[...current,unit.id];const firstPosition=physicalRegistry.allocations.find(item=>item.unitId===next[0]);return {...form,equipmentUnitIds:next,equipmentLotId:"",quantidade:Math.max(1,next.length),deLocationId:firstPosition?.locationId||"depot"};})} style={{accentColor:C.blue,marginRight:"var(--arcd-space-1)"}}/>{unit.assetTag||unit.id}</label>;})}</div></div>}
                <Inp label="Quantidade" type="number" min="1" disabled={units.length>0} value={transfModal.quantidade||1} onChange={v=>setTransfModal(form=>({...form,quantidade:v}))}/>
                <Sel label="Origem física" value={transfModal.deLocationId||locationOptions[0]?.v||"depot"} onChange={v=>setTransfModal(form=>({...form,deLocationId:v}))} options={locationOptions.length?locationOptions:[{v:"depot",l:"Depósito"}]}/>
              </div>;
            })()}
            <Sel label="Para a obra *" value={transfModal.paraObraId} error={erroDe("transferencia",transfModal,"paraObraId")} onChange={v=>setTransfModal(f=>({...f,paraObraId:v}))} options={obraOpts}/>
            <Inp label="Data" type="date" value={transfModal.data} onChange={v=>setTransfModal(f=>({...f,data:v}))}/>
            <Inp label="Responsável" value={transfModal.responsavel} onChange={v=>setTransfModal(f=>({...f,responsavel:v}))}/>
            <Inp label="Observações" value={transfModal.obs} onChange={v=>setTransfModal(f=>({...f,obs:v}))} multiline/>
            <Btn full disabled={!!salvandoEquipamento} onClick={()=>salvarTransf(transfModal)}>{salvandoEquipamento==="transferencia"?"Transferindo...":"Confirmar transferência"}</Btn>
          </div>
        </Modal>
      )}

      {confirmModal && (
        <Modal title={confirmModal.titulo} onClose={()=>setConfirmModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-muted)",lineHeight:1.5,whiteSpace:"pre-line"}}>{confirmModal.mensagem}</p>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setConfirmModal(null)} style={{flex:1}}>Cancelar</Btn>
              <Btn v={confirmModal.tom==="danger"?"danger":undefined} style={{flex:1}}
                onClick={()=>{const acao=confirmModal.onConfirmar;setConfirmModal(null);acao();}}>
                {confirmModal.confirmLabel||"Confirmar"}
              </Btn>
            </div>
          </div>
        </Modal>
      )}

      {encerrarLocModal && (
        <Modal title="Encerrar locação" onClose={()=>setEncerrarLocModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-muted)",lineHeight:1.5}}>
              {equipName(encerrarLocModal.locacao.equipamentoId)} · {obraName(encerrarLocModal.locacao.obraId)}
            </p>
            <Inp label="Data de término" type="date" value={encerrarLocModal.data} error={erroDe("encerramento",encerrarLocModal,"data")}
              onChange={v=>setEncerrarLocModal(f=>({...f,data:v}))}/>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setEncerrarLocModal(null)} style={{flex:1}}>Cancelar</Btn>
              <Btn disabled={!!salvandoEquipamento} onClick={confirmarEncerrarLoc} style={{flex:1}}>
                {salvandoEquipamento===`encerrar-${encerrarLocModal.locacao.id}`?"Encerrando...":"Encerrar locação"}
              </Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// Exporta a mesma matriz exibida na tela: equipamento nas linhas, obra nas
// colunas e medidas separadas para dias, diárias-unidade e cobrança.
const exportarRelEquipPorObra = (data, ym, rel, helpers) => {
  const cabecalho=["Equipamento","Identidade física","Quantidade da frota","Dono"];
  rel.obras.forEach(obra=>cabecalho.push(
    `${obra.name} - dias`,
    `${obra.name} - diárias-unidade`,
    `${obra.name} - cobrança`,
    `${obra.name} - repasse`,
    `${obra.name} - descontos`,
    `${obra.name} - resultado`,
  ));
  cabecalho.push("Total diárias-unidade","Total cobrança","Total repasse","Total descontos","Total resultado");
  const linhas=[cabecalho];
  rel.linhas.filter(linha=>linha.total.unidadeDias>0||linha.total.receita>0||linha.total.custoDono>0).forEach(linha=>{
    const registro=[
      linha.equip.nome,
      physicalIdentityForRecord(data,{},linha.equip).label,
      Math.max(1,Number(linha.equip.quantidadeTotal||1)),
      linha.equip.proprietarioId?helpers.donoName(linha.equip.proprietarioId):"Empresa",
    ];
    rel.obras.forEach(obra=>{
      const celula=linha.porObra[obra.id];
      registro.push(
        celula.dias,
        celula.unidadeDias,
        celula.receita.toFixed(2),
        celula.custoDono.toFixed(2),
        celula.descontos.toFixed(2),
        celula.lucro.toFixed(2),
      );
    });
    registro.push(
      linha.total.unidadeDias,
      linha.total.receita.toFixed(2),
      linha.total.custoDono.toFixed(2),
      linha.total.descontos.toFixed(2),
      linha.total.lucro.toFixed(2),
    );
    linhas.push(registro);
  });
  const totais=["TOTAL","","",""];
  rel.obras.forEach(obra=>{
    const totalObra=rel.totaisPorObra[obra.id];
    totais.push(
      totalObra.dias,
      totalObra.unidadeDias,
      totalObra.receita.toFixed(2),
      totalObra.custoDono.toFixed(2),
      totalObra.descontos.toFixed(2),
      totalObra.lucro.toFixed(2),
    );
  });
  totais.push(
    rel.total.unidadeDias,
    rel.total.receita.toFixed(2),
    rel.total.custoDono.toFixed(2),
    rel.total.descontos.toFixed(2),
    rel.total.lucro.toFixed(2),
  );
  linhas.push(totais);
  baixarCsv(linhas,`equipamentos-gerencial-${ym}.csv`);
};

const exportarRelEquipObraDetalhado=(data,ym,rel,obra)=>{
  if(!obra)return;
  const linhas=[[
    "Obra","Equipamento","Identidade física","Localização","Início cobrado","Fim cobrado",
    "Situação","Quantidade","Dias","Diárias-unidade","Composição tarifária",
    "Valor bruto","Desconto","Cobrança líquida","Observação",
  ]];
  rel.linhas.forEach(linha=>{
    (linha.porObra[obra.id]?.detalhes||[]).forEach(detalhe=>linhas.push([
      obra.name,
      linha.equip.nome,
      physicalIdentityForRecord(data,detalhe,linha.equip).label,
      obra.name,
      detalhe.inicio,
      detalhe.fim,
      detalhe.status==="em_andamento"?"Em andamento":"Encerrada",
      detalhe.quantidade,
      detalhe.dias,
      detalhe.unidadeDias,
      detalhe.semTarifa?"Sem tarifa":textoComposicao(detalhe.composicao),
      detalhe.bruto.toFixed(2),
      detalhe.descontos.toFixed(2),
      detalhe.receita.toFixed(2),
      detalhe.observacao,
    ]));
  });
  const total=rel.totaisPorObra[obra.id]||{};
  linhas.push([
    "TOTAL","","","","","","","","",Number(total.unidadeDias||0),"",
    (Number(total.receita||0)+Number(total.descontos||0)).toFixed(2),
    Number(total.descontos||0).toFixed(2),
    Number(total.receita||0).toFixed(2),
    "",
  ]);
  const nomeSeguro=String(obra.name||"obra").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-zA-Z0-9]+/g,"-").replace(/^-|-$/g,"").toLowerCase();
  baixarCsv(linhas,`equipamentos-${nomeSeguro}-${ym}.csv`);
};

const baixarCsv=(linhas,nomeArquivo)=>{
  const csv = linhas.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(";")).join("\n");
  const blob = new Blob(["\uFEFF"+csv], {type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nomeArquivo; a.click();
  URL.revokeObjectURL(url);
};

function imprimirRelEquipGerencial(data,ym,mesLabel,monthly,matrix,donoName,showToast){
  const pct=(parte,total)=>Number(total||0)>0?(Number(parte||0)/Number(total))*100:0;
  const dias=Math.floor((Date.parse(`${matrix.fim}T00:00:00Z`)-Date.parse(`${matrix.inicio}T00:00:00Z`))/86400000)+1;
  const unidades=(data.equipamentos||[]).filter(item=>item.ativo!==false)
    .reduce((sum,item)=>sum+Math.max(1,Number(item.quantidadeTotal||1)),0);
  const capacidade=unidades*dias;
  const detalhes=matrix.linhas.flatMap(linha=>matrix.obras.flatMap(obra=>
    (linha.porObra[obra.id]?.detalhes||[]).map(detalhe=>({linha,obra,detalhe}))));
  const obras=matrix.obras.map(obra=>{
    const total=matrix.totaisPorObra[obra.id];
    const daObra=detalhes.filter(item=>item.obra.id===obra.id);
    return {obra,total,locacoes:daObra.length,equipamentos:new Set(daObra.map(item=>item.linha.equip.id)).size};
  }).filter(item=>item.total.unidadeDias>0||item.total.receita>0||item.total.custoDono>0)
    .sort((a,b)=>b.total.receita-a.total.receita);
  const equipamentos=monthly.linhas.filter(linha=>linha.receita>0||linha.custo>0||linha.diasTotais>0)
    .slice().sort((a,b)=>b.receita-a.receita);
  const proprietariosPorObra=(()=>{
    const agrupado=new Map();
    detalhes.filter(item=>item.linha.equip.proprietarioId).forEach(item=>{
      const proprietarioId=item.linha.equip.proprietarioId;
      const chave=`${proprietarioId}:${item.obra.id}`;
      const atual=agrupado.get(chave)||{
        proprietarioId,
        proprietario:donoName(proprietarioId),
        obra:item.obra,
        equipamentos:new Set(),
        locacoes:0,
        unidadeDias:0,
        valor:0,
      };
      atual.equipamentos.add(item.linha.equip.id);
      atual.locacoes++;
      atual.unidadeDias+=Number(item.detalhe.unidadeDias||0);
      atual.valor+=Number(item.detalhe.custoDono||0);
      agrupado.set(chave,atual);
    });
    return [...agrupado.values()].map(item=>({...item,quantidadeEquipamentos:item.equipamentos.size}))
      .sort((a,b)=>String(a.proprietario).localeCompare(String(b.proprietario))
        ||String(a.obra.name).localeCompare(String(b.obra.name)));
  })();
  const html=montarRelatorioPadraoHtml({
    data,
    titulo:"Relatório gerencial de locações",
    subtitulo:mesLabel,
    meta:[
      {label:"Competência",value:ym},
      {label:"Obras movimentadas",value:String(obras.length)},
      {label:"Locações no período",value:String(detalhes.length)},
      {label:"Frota ativa",value:`${contar(unidades,"unidade","unidades")}`},
    ],
    kpis:[
      {label:"Receita líquida",value:fmt(monthly.total.receita)},
      {label:"Custo total",value:fmt(monthly.total.custo)},
      {label:"Resultado",value:fmt(monthly.total.lucro)},
      {label:"Margem",value:`${pct(monthly.total.lucro,monthly.total.receita).toFixed(1)}%`},
      {label:"Utilização",value:`${pct(matrix.total.unidadeDias,capacidade).toFixed(1)}%`},
      {label:"Descontos",value:fmt(monthly.total.descontos)},
    ],
    legenda:`Base de utilização: ${matrix.total.unidadeDias} de ${capacidade} diárias-unidade. Resultado das obras considera cobrança menos repasse ao proprietário; o resultado gerencial também deduz ${fmt(monthly.total.manut)} de manutenção paga pela empresa.`,
    tabelas:[
      {
        titulo:"Resultado por obra",
        descricao:"Centros de resultado ordenados pela cobrança líquida.",
        headers:["Obra",{label:"Locações",num:true},{label:"Equip.",num:true},{label:"Diárias-un.",num:true},{label:"Bruto",num:true},{label:"Descontos",num:true},{label:"Cobrança",num:true},{label:"Repasse",num:true},{label:"Resultado",num:true},{label:"Margem",num:true}],
        rows:obras.map(item=>[
          escapeHtml(item.obra.name),
          String(item.locacoes),
          String(item.equipamentos),
          String(item.total.unidadeDias),
          escapeHtml(fmt(item.total.receita+item.total.descontos)),
          escapeHtml(fmt(item.total.descontos)),
          escapeHtml(fmt(item.total.receita)),
          escapeHtml(fmt(item.total.custoDono)),
          escapeHtml(fmt(item.total.lucro)),
          `${pct(item.total.lucro,item.total.receita).toFixed(1)}%`,
        ]),
        totalRow:[
          "TOTAL",
          String(detalhes.length),
          String(new Set(detalhes.map(item=>item.linha.equip.id)).size),
          String(matrix.total.unidadeDias),
          escapeHtml(fmt(matrix.total.receita+matrix.total.descontos)),
          escapeHtml(fmt(matrix.total.descontos)),
          escapeHtml(fmt(matrix.total.receita)),
          escapeHtml(fmt(matrix.total.custoDono)),
          escapeHtml(fmt(matrix.total.lucro)),
          `${pct(matrix.total.lucro,matrix.total.receita).toFixed(1)}%`,
        ],
      },
      {
        titulo:"Rentabilidade por equipamento",
        descricao:"Receita, repasses, manutenção e resultado de cada item da frota.",
        headers:["Equipamento","Identidade física","Proprietário",{label:"Dias contrato",num:true},{label:"Diárias-un.",num:true},{label:"Receita",num:true},{label:"Descontos",num:true},{label:"Repasse",num:true},{label:"Manutenção",num:true},{label:"Resultado",num:true},{label:"Margem",num:true}],
        rows:equipamentos.map(linha=>[
          escapeHtml(linha.equip.nome),
          escapeHtml(physicalIdentityForRecord(data,{},linha.equip).label),
          escapeHtml(linha.proprio?"Empresa":donoName(linha.equip.proprietarioId)),
          String(linha.diasContrato),
          String(linha.unidadeDias),
          escapeHtml(fmt(linha.receita)),
          escapeHtml(fmt(linha.descontos)),
          escapeHtml(fmt(linha.custoDono)),
          escapeHtml(fmt(linha.manut)),
          escapeHtml(fmt(linha.lucro)),
          `${pct(linha.lucro,linha.receita).toFixed(1)}%`,
        ]),
        totalRow:[
          "TOTAL","","","","",
          escapeHtml(fmt(monthly.total.receita)),
          escapeHtml(fmt(monthly.total.descontos)),
          escapeHtml(fmt(monthly.total.custoDono)),
          escapeHtml(fmt(monthly.total.manut)),
          escapeHtml(fmt(monthly.total.lucro)),
          `${pct(monthly.total.lucro,monthly.total.receita).toFixed(1)}%`,
        ],
      },
      {
        titulo:"Valores a pagar por proprietário e obra",
        descricao:"Demonstrativo interno: o repasse ao proprietário acompanha o valor líquido de cada locação de terceiro.",
        headers:["Proprietário","Obra",{label:"Equip.",num:true},{label:"Locações",num:true},{label:"Diárias-un.",num:true},{label:"Valor a receber",num:true}],
        rows:proprietariosPorObra.map(item=>[
          escapeHtml(item.proprietario),
          escapeHtml(item.obra.name),
          String(item.quantidadeEquipamentos),
          String(item.locacoes),
          String(item.unidadeDias),
          escapeHtml(fmt(item.valor)),
        ]),
        totalRow:[
          "TOTAL","","","","",
          escapeHtml(fmt(proprietariosPorObra.reduce((sum,item)=>sum+item.valor,0))),
        ],
        vazio:"Nenhum equipamento de terceiros movimentado nesta competência.",
      },
    ],
  });
  abrirRelatorioPadrao(html,showToast);
}

function imprimirRelEquipObra(data,ym,mesLabel,matrix,obra,showToast){
  if(!obra)return;
  const total=matrix.totaisPorObra[obra.id]||{};
  const detalhes=matrix.linhas.flatMap(linha=>(linha.porObra[obra.id]?.detalhes||[]).map(detalhe=>({
    linha,detalhe,
  }))).sort((a,b)=>String(a.linha.equip.nome||"").localeCompare(String(b.linha.equip.nome||""))
    ||String(a.detalhe.inicio||"").localeCompare(String(b.detalhe.inicio||"")));
  const equipamentos=new Set(detalhes.map(item=>item.linha.equip.id)).size;
  const html=montarRelatorioPadraoHtml({
    data,
    titulo:"Relatório de cobrança de equipamentos",
    subtitulo:obra.name,
    meta:[
      {label:"Competência",value:`${mesLabel} (${ym})`},
      {label:"Obra",value:obra.name},
      obra.address||obra.endereco?{label:"Endereço",value:obra.address||obra.endereco}:null,
      obra.engineer?{label:"Responsável",value:obra.engineer}:null,
    ],
    kpis:[
      {label:"Cobrança líquida",value:fmt(total.receita)},
      {label:"Valor bruto",value:fmt(Number(total.receita||0)+Number(total.descontos||0))},
      {label:"Descontos",value:fmt(total.descontos)},
      {label:"Equipamentos",value:String(equipamentos)},
      {label:"Locações",value:String(detalhes.length)},
      {label:"Diárias-unidade",value:String(total.unidadeDias||0)},
    ],
    legenda:"Memória de cobrança calculada por contrato dentro da competência. Um mês tarifário corresponde a 30 dias; períodos de 31 dias incluem 1 diária adicional. Informações internas de propriedade, repasse e margem não integram este relatório da obra.",
    tabelas:[{
      titulo:"Memória detalhada das locações",
      headers:["Equipamento","Identidade física","Localização","Período","Situação",{label:"Qtd.",num:true},{label:"Dias contrato",num:true},{label:"Diárias-un.",num:true},"Composição",{label:"Bruto",num:true},{label:"Desconto",num:true},{label:"Cobrança",num:true}],
      rows:detalhes.map(({linha,detalhe})=>[
        escapeHtml(linha.equip.nome),
        escapeHtml(physicalIdentityForRecord(data,detalhe,linha.equip).label),
        escapeHtml(obra.name),
        `${escapeHtml(fmtDate(detalhe.inicio))} a ${escapeHtml(fmtDate(detalhe.fim))}`,
        escapeHtml(detalhe.status==="em_andamento"?"Em andamento":"Encerrada"),
        String(detalhe.quantidade),
        String(detalhe.dias),
        String(detalhe.unidadeDias),
        escapeHtml(detalhe.semTarifa?"Sem tarifa":textoComposicao(detalhe.composicao)),
        escapeHtml(fmt(detalhe.bruto)),
        escapeHtml(fmt(detalhe.descontos)),
        escapeHtml(fmt(detalhe.receita)),
      ]),
      totalRow:[
        "TOTAL","","","","","",
        String(total.dias||0),
        String(total.unidadeDias||0),
        "",
        escapeHtml(fmt(Number(total.receita||0)+Number(total.descontos||0))),
        escapeHtml(fmt(total.descontos)),
        escapeHtml(fmt(total.receita)),
      ],
      vazio:`Nenhuma locação faturada para ${obra.name} nesta competência.`,
    }],
    assinaturas:["Responsável pela locação","Responsável pela obra"],
  });
  abrirRelatorioPadrao(html,showToast);
}
