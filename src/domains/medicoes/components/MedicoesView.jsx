import { contar } from "../../../design-system/copy.js";
import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';
import {ScopeNote} from '../../../design-system/patterns/ScopeNote.jsx';
import {useSyncedWorkObra,workContextObraId} from '../../../features/workflow/work-context.js';
import { PageHeader } from "../../../design-system/patterns/PageHeader";
// ===================================================================
// MedicoesView — tela de Medições extraída de LegacyApp.jsx
//
// Extraído verbatim (mesmo corpo, mesma lógica) de src/LegacyApp.jsx em
// 2026-08-16, seguindo o mesmo padrão dos módulos anteriores. Mesma
// camada de dados, sem nova migration/RLS. Ver
// docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md, item #8.
// ===================================================================

import { valorContratoVigente } from "../../obras/contract-amendments";
import { AditivosContrato } from "../../obras/components/AditivosContrato";
import { useEffect, useMemo, useRef, useState } from "react";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { Btn, Ic, Inp, Modal, Sel } from "../../../legacy/ui.jsx";
import { C } from "../../../legacy/palette.js";
import { CONTRACT_LABELS, DIA_VENC_1_PADRAO, DIA_VENC_2_PADRAO, clampDiaNoMes } from "../../licenciamento/legacy-checklists.js";
import { calcProjecaoContratoObra } from "../../financeiro/legacy-calculations.js";
import { compLabel, fmt, fmtDate, fmtDateFull, pct1, today, uid } from "../../../legacy/format.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { totalRecebidoMedicao, statusRecebimentoMedicao } from "../../conciliacao/index.js";
import {active,toCents} from '../../financeiro/facts.js';
import {financialDateLabel,isFinancialDate} from '../../financeiro/dates.js';
import {contractAdvanceBillingDate,isContractAdvance} from '../../financeiro/contract-advance.js';
import {isClientMeasurementMutable} from '../../financeiro/measurement-lifecycle.js';
import {podeAcessarAba} from '../../administracao/abas-acesso.js';
import {D4_ACTION,isD4Restricted} from '../../administracao/d4-action-restrictions.js';
import {Input} from '../../../design-system/primitives/Input.jsx';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {Dialog} from '../../../design-system/primitives/Dialog.jsx';
import {ClientBillingTrace} from './ClientBillingTrace.jsx';
import {useWorkflow} from '../../../features/workflow/WorkflowNavigation.jsx';
import { toLocalISODate } from "../../ponto/attendance-engine";

const BILLING_LABELS = {
  mensal_fixo: "Parcela mensal fixa",
  percentual:  "Por % de avanço",
  livre:       "Livre",
};

// Modalidade em palavras do escritório; a chave do contrato (fixed_labor etc.) continua a mesma.
const CONTRACT_PLAIN = {
  fixed_labor:       "Somente mão de obra (MO)",
  admin_only:        "Somente taxa de administração",
  fixed_labor_admin: "Mão de obra (MO) + taxa de administração",
};
const pct0=value=>`${new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0}).format(Number(value)||0)}%`;

const saldoReceber=medicao=>Math.max(0,Number(medicao.valorPrevisto||0)-totalRecebidoMedicao(medicao));
const entradaEmPreparacao=medicao=>isContractAdvance(medicao)&&!contractAdvanceBillingDate(medicao);
const cobrancaAtiva=medicao=>active(medicao)&&!entradaEmPreparacao(medicao);

function MedicoesView({ data, showToast, currentUser=null, dispatchCommand=null }) {
  const { isMobile } = useBreakpoint();
  const {navigate,intent} = useWorkflow();
  const billingIntent = intent?.action==="open-client-billing" ? intent : null;
  const billingTarget = useRef(null);
  const now   = new Date();
  const [selObra,  setSelObra]  = useState(()=>{
    const preferred = billingIntent?.scope.obraId || workContextObraId();
    return data.obras.some(o=>o.id===preferred)?preferred:data.obras[0]?.id||"";
  });
  const [modal,    setModal]    = useState(false);
  const [editId,   setEditId]   = useState(null);
  const [gerarModal, setGerarModal] = useState(false);
  const [gerarOpts,  setGerarOpts]  = useState({ sobreescrever: false });
  const [pagarModal, setPagarModal] = useState(null);
  const [billingModal, setBillingModal] = useState(null);
  const canManage = ['admin','financeiro'].includes(currentUser?.role) && podeAcessarAba(currentUser,'medicoes');
  const mayRegisterReceipt=!isD4Restricted(currentUser,D4_ACTION.REGISTER_RECEIPT);
  const mayReverseReceipt=!isD4Restricted(currentUser,D4_ACTION.REVERSE_RECEIPT);
  const canManageMeasurement = m => canManage && isClientMeasurementMutable(m)
    && (currentUser.role === 'admin' || !currentUser.obraId || currentUser.obraId === m.obraId);
  const openReceipt = (m, reverse = false) => setPagarModal({
    m, reverse, reason:"", data:today(), valor:saldoReceber(m).toFixed(2),
  });
  const openBilling = m => setBillingModal({
    m, documento:m.billingDetails?.documento || "", emissao:m.billingDetails?.emissao || "",
    vencimento:m.dataVencimento || "", retencao:m.billingDetails?.retencao || "",
  });
  // Fila de conciliacao das parcelas vencidas geradas agora. As respostas
  // ficam locais ate a ultima parcela e sao salvas juntas; assim um update da
  // primeira resposta nao desmonta o assistente antes de perguntar as demais.
  const [conciliar,  setConciliar]  = useState(null);
  const [measurementCommandPending,setMeasurementCommandPending]=useState(false);
  const editing=modal||gerarModal||pagarModal||billingModal||conciliar||measurementCommandPending;
  useSyncedWorkObra(selObra,setSelObra,{allowedIds:data.obras.map(o=>o.id),fixed:editing?selObra:''});

  const emptyM = {
    competencia: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`,
    tipo: "mensal_fixo", percentualAcumulado: "", valorPrevisto: "",
    valorRecebido: "", dataPagamento: today(), descricao: "", recebido: false,
  };
  const [form, setForm] = useState(emptyM);
  const F = k => v => setForm(f => ({ ...f, [k]: v }));

  const obra = useMemo(() => data.obras.find(o => o.id === selObra), [data.obras, selObra]);
  const medicoes = useMemo(() => (data.medicoes||[])
    .filter(m => m.obraId === selObra)
    .sort((a,b) => String(a.competencia||"").localeCompare(String(b.competencia||""))),
    [data.medicoes, selObra]);
  const linkedBillingId = billingIntent?.record?.measurementId;
  useEffect(()=>{
    billingTarget.current?.querySelector("summary")?.focus();
  },[billingIntent?.sequence,selObra]);
  const faturadas = new Set(medicoes.filter(active).map(item=>item.medicaoTecnicaId));
  const aFaturar = (data.medicoesObra || []).filter(item=>item.obraId===selObra && active(item)
    && ["confirmada","aprovada"].includes(String(item.status||"confirmada").toLowerCase()) && !faturadas.has(item.id));

  // % acumulado anterior (para calcular período)
  const prevAcumulado = (competencia, excludeId) => {
    const sorted = medicoes.filter(m => m.tipo==="percentual" && m.competencia < competencia && m.id !== excludeId);
    return sorted.length ? sorted[sorted.length-1].percentualAcumulado : 0;
  };

  const calcPrevisto = (f, o) => {
    if (!o) return 0;
    if (f.tipo === "mensal_fixo") return Number(o.parcelaMensal || f.valorPrevisto || 0);
    if (f.tipo === "percentual") {
      const prev = prevAcumulado(f.competencia, editId || undefined);
      const periodo = Math.max(0, Number(f.percentualAcumulado||0) - prev);
      return (periodo / 100) * valorContratoVigente(o);
    }
    return Number(f.valorPrevisto || 0);
  };

  //  Totais
  const { totalPrevisto, totalRecebido, totalPendente } = useMemo(() => ({
    totalPrevisto: medicoes.filter(cobrancaAtiva).reduce((s,m) => s+Number(m.valorPrevisto||0), 0),
    totalRecebido: medicoes.filter(active).reduce((s,m) => s+totalRecebidoMedicao(m), 0),
    totalPendente: medicoes.filter(cobrancaAtiva).reduce((s,m) => s+saldoReceber(m), 0),
  }), [medicoes]);
  const contratoVigente = valorContratoVigente(obra);
  const saldo         = contratoVigente - totalRecebido;
  const pctRecebido   = contratoVigente>0 ? (totalRecebido/contratoVigente)*100 : 0;
  const pctFaturado   = contratoVigente>0 ? (totalPrevisto/contratoVigente)*100 : 0;

  //  Abrir nova medição com defaults inteligentes
  const openNew = () => {
    const defaultTipo = obra?.billingType || "mensal_fixo";
    const pctAtual = defaultTipo === "percentual"
      ? Math.min(100, (prevAcumulado("9999-99")||0) + 10) : 0;
    // Próxima competência após a última medição
    const ultimaComp = medicoes.length ? medicoes[medicoes.length-1].competencia : null;
    let proximaComp = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
    if (ultimaComp) {
      const [y,m] = ultimaComp.split("-").map(Number);
      const d = new Date(y, m, 1); // próximo mês
      proximaComp = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    }
    setForm({
      ...emptyM,
      competencia: proximaComp,
      tipo: defaultTipo,
      percentualAcumulado: defaultTipo === "percentual" ? String(pctAtual) : "",
      valorPrevisto: obra?.parcelaMensal>0 ? String(obra.parcelaMensal) : "",
    });
    setEditId(null);
    setModal(true);
  };

  const openEdit = m => {
    setForm({
      competencia: m.competencia, tipo: m.tipo,
      percentualAcumulado: String(m.percentualAcumulado||""),
      valorPrevisto: String(m.valorPrevisto||""), valorRecebido: String(m.valorRecebido||""),
      dataPagamento: m.dataPagamento||today(), descricao: m.descricao||"", recebido: m.recebido,
    });
    setEditId(m.id);
    setModal(true);
  };

  const saveMedicao = async() => {
    if(!dispatchCommand||measurementCommandPending)return;
    setMeasurementCommandPending(true);
    try {
      const previsto = calcPrevisto(form, obra);
      const periodo  = form.tipo==="percentual"
        ? Math.max(0, Number(form.percentualAcumulado||0) - prevAcumulado(form.competencia, editId||undefined)) : 0;
      const id=editId||uid();
      const receiptId=form.recebido&&!editId?uid():"";
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.medicoes||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,
          idempotencyKey:`client-measurement-save-${id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{
            measurement:{...form,id,obraId:selObra,valorPrevisto:previsto,percentualPeriodo:periodo},
            receiptId,
          },
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou a medição.");
      setModal(false);
      showToast(editId ? "Medição atualizada." : "Medição registrada.");
    } catch (error) {
      showToast(error.message||"Não foi possível salvar a medição.","error");
    } finally {
      setMeasurementCommandPending(false);
    }
  };

  //  Geração automática de parcelas fixas
  // Calcula a data de vencimento de uma parcela
  // Os dias vem da obra (diaVenc1/diaVenc2), nao mais fixos em 1 e 15.
  const calcDataVencimento = (contractStart, parcelaIdx, freq, dia1, dia2) => {
    const [y, m] = contractStart.split("-").map(Number);
    const d1 = Number(dia1 || DIA_VENC_1_PADRAO);
    const d2 = Number(dia2 || DIA_VENC_2_PADRAO);
    if (freq === "quinzenal") {
      const mesOffset = Math.floor(parcelaIdx / 2);
      const isSecond  = parcelaIdx % 2 === 1;
      const mesIdx    = m - 1 + mesOffset;
      // Ano/mes reais depois do offset, para o clamp usar o mes certo.
      const ref  = new Date(y, mesIdx, 1);
      const dia  = clampDiaNoMes(ref.getFullYear(), ref.getMonth(), isSecond ? d2 : d1);
      return toLocalISODate(new Date(ref.getFullYear(), ref.getMonth(), dia));
    } else {
      const ref = new Date(y, m - 1 + parcelaIdx, 1);
      const dia = clampDiaNoMes(ref.getFullYear(), ref.getMonth(), d1);
      return toLocalISODate(new Date(ref.getFullYear(), ref.getMonth(), dia));
    }
  };

  // Calcula competência (mês) de uma parcela
  const calcCompetencia = (contractStart, parcelaIdx, freq) => {
    const [y, m] = contractStart.split("-").map(Number);
    const mesOffset = freq==="quinzenal" ? Math.floor(parcelaIdx/2) : parcelaIdx;
    const d = new Date(y, m-1+mesOffset, 1);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
  };

  const gerarParcelasFixas = async() => {
    if(!dispatchCommand||measurementCommandPending)return;
    if (!obra?.contractStart) {
      showToast("Configure a data de início do contrato na obra.","error"); return;
    }
    const tipo = obra.contractType || "fixed_labor";
    const freq = obra.billingFrequency || "mensal";
    const total = obra.totalParcelas || 12;
    const novas = [];

    //  Entrada (somente para MO fixo e Misto)
    if (tipo !== "admin_only" && Number(obra.entrada||0) > 0 && obra.entradaDate) {
      const existeEntrada = (data.medicoes||[]).some(x=>x.obraId===selObra && x.numeroParcela==="E" && active(x));
      if (!existeEntrada || gerarOpts.sobreescrever) {
        novas.push({
          id: uid(), obraId: selObra,
          competencia: obra.contractStart.slice(0,7),
          dataVencimento: obra.entradaDate,
          numeroParcela: "E",
          tipo: "mensal_fixo",
          percentualAcumulado: 0, percentualPeriodo: 0,
          valorMOFixo: Number(obra.entrada), valorAdminPct: 0,
          valorPrevisto: Number(obra.entrada),
          valorRecebido: 0, dataPagamento: "",
          descricao: "Entrada do contrato",
          recebido: false,
        });
      }
    }

    //  Parcelas regulares
    for (let i=0; i<total; i++) {
      const dataVenc = calcDataVencimento(obra.contractStart, i, freq, obra.diaVenc1, obra.diaVenc2);
      const comp     = calcCompetencia(obra.contractStart, i, freq);
      const numParcela = i+1;
      const isQuinzenaSegunda = freq==="quinzenal" && i%2===1;
      const descPrefix = freq==="quinzenal"
        ? `${isQuinzenaSegunda?"2ª":"1ª"} quinzena`
        : `Parcela ${numParcela}/${total}`;

      // Componentes por tipo
      // O componente de MO é fixo e conhecido já na geração. O de Administração
      // depende do custo real de mão de obra do período, que só existe depois do
      // ponto lançado - por isso nasce zerado e é calculado mês a mês pelo botão
      // "Calcular Admin %" na própria medição.
      const valorMOFixo   = (tipo==="fixed_labor"||tipo==="fixed_labor_admin") ? Number(obra.parcelaMensal||0) : 0;
      const valorAdminPct = 0;

      // Verifica duplicata por dataVencimento
      const existe = (data.medicoes||[]).some(x=>x.obraId===selObra && x.dataVencimento===dataVenc);
      if (existe && !gerarOpts.sobreescrever) continue;

      novas.push({
        id: uid(), obraId: selObra, competencia: comp,
        dataVencimento: dataVenc,
        numeroParcela: numParcela,
        tipo: tipo==="admin_only" ? "admin_pct" : "mensal_fixo",
        percentualAcumulado: 0, percentualPeriodo: 0,
        valorMOFixo, valorAdminPct,
        valorPrevisto: valorMOFixo,
        valorRecebido: 0, dataPagamento: "",
        descricao: `${descPrefix} · ${compLabel(comp)}`,
        recebido: false,
      });
    }

    if (novas.length === 0) { showToast("Todas as parcelas já estão lançadas.","warn"); return; }

    setMeasurementCommandPending(true);
    try {
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENTS_GENERATED,
        idempotencyKey:`client-measurements-generate-${selObra}-${uid()}`,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{obraId:selObra,measurements:novas,overwrite:gerarOpts.sobreescrever},
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou as parcelas.");
      setGerarModal(false);
      showToast(`${novas.length} parcelas geradas!${tipo==="admin_only"||tipo==="fixed_labor_admin"?" Calcule o valor Admin % mês a mês conforme executado.":""}`);
    } catch (error) {
      showToast(error.message||"Não foi possível gerar as parcelas.","error");
      return;
    } finally {
      setMeasurementCommandPending(false);
    }

    // Parcelas que ja nasceram vencidas (contrato retroativo): em vez de
    // deixa-las todas em aberto, perguntamos uma a uma se o pagamento saiu
    // na data do contrato. Quem gera parcela de um contrato que comecou em
    // marco normalmente ja recebeu as primeiras.
    const hoje = today();
    const vencidas = novas
      .filter(n => n.numeroParcela!=="E" && n.dataVencimento && n.dataVencimento <= hoje && Number(n.valorPrevisto||0) > 0)
      .sort((a,b) => a.dataVencimento.localeCompare(b.dataVencimento));
    if (vencidas.length) {
      setConciliar({
        fila: vencidas.map(v => v.id),
        idx: 0,
        decisoes: {},
        // decisao pendente da parcela atual: "" (nao escolhido) | "vencimento" | "outra" | "aberto"
        modo: "vencimento",
        dataOutra: today(),
      });
    }
  };

  //  Conciliacao das parcelas vencidas recem-geradas
  const aplicarDecisoesParcelas = async decisoes => {
    if(!dispatchCommand||measurementCommandPending)return {ok:false};
    if(!Object.values(decisoes||{}).some(decisao=>decisao&&decisao.modo!=="aberto")){
      return {ok:true};
    }
    setMeasurementCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const changes=Object.entries(decisoes||{}).flatMap(([id,decisao])=>{
          if(!decisao||decisao.modo==="aberto")return [];
          const measurement=(atual.medicoes||[]).find(item=>item.id===id);
          if(!measurement)return [];
          const balance=Number(measurement.valorPrevisto||0)-totalRecebidoMedicao(measurement);
          if(balance<=0.01)return [];
          return [{
            measurementId:id,expectedVersion:Number(measurement.version||0),action:"receive",
            receipt:{
              id:uid(),valor:balance,
              data:decisao.modo==="vencimento"
                ?measurement.dataVencimento
                :(decisao.dataOutra||measurement.dataVencimento),
              origem:"revisao_vencidas",
            },
          }];
        });
        return {
          type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED,
          idempotencyKey:`client-measurement-overdue-${uid()}`,
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{changes},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou os recebimentos.");
      return result;
    }catch(error){
      showToast(error.message||"Não foi possível revisar as parcelas vencidas.","error");
      return {ok:false};
    }finally{
      setMeasurementCommandPending(false);
    }
  };

  // Guarda a resposta atual e avanca. O banco de dados recebe uma unica
  // atualizacao ao final, depois que TODAS as vencidas foram perguntadas.
  const conciliarAplicar = async() => {
    if (!conciliar) return;
    const id  = conciliar.fila[conciliar.idx];
    const decisoes={...(conciliar.decisoes||{}),[id]:{modo:conciliar.modo,dataOutra:conciliar.dataOutra}};
    const prox = conciliar.idx + 1;
    if (prox >= conciliar.fila.length) {
      const result=await aplicarDecisoesParcelas(decisoes);
      if(!result.ok)return;
      setConciliar(null);
      showToast(`${contar(conciliar.fila.length,"parcela vencida revisada","parcelas vencidas revisadas")}.`);
    } else {
      setConciliar(c => ({ ...c, decisoes, idx: prox, modo:"vencimento", dataOutra: today() }));
    }
  };

  // Marca TODAS as parcelas restantes da fila como pagas no proprio vencimento.
  const conciliarTodasNoVencimento = async() => {
    if (!conciliar) return;
    const restantes = conciliar.fila.slice(conciliar.idx);
    const decisoes={...(conciliar.decisoes||{})};
    restantes.forEach(id=>{decisoes[id]={modo:"vencimento",dataOutra:""};});
    const result=await aplicarDecisoesParcelas(decisoes);
    if(!result.ok)return;
    setConciliar(null);
    showToast(`${contar(restantes.length,"parcela","parcelas")} marcadas como pagas no vencimento.`);
  };

  const conciliarDecidirDepois = async() => {
    if (!conciliar) return;
    if (Object.keys(conciliar.decisoes||{}).length) {
      const result=await aplicarDecisoesParcelas(conciliar.decisoes);
      if(!result.ok)return;
    }
    setConciliar(null);
  };

  const deleteMedicao = async id => {
    const motivo=window.prompt("Motivo do cancelamento da medição:");
    if(!String(motivo||"").trim())return;
    if(!dispatchCommand||measurementCommandPending)return;
    setMeasurementCommandPending(true);
    try {
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.medicoes||[]).find(item=>item.id===id);
        return {
          type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_CANCELLED,
          idempotencyKey:`client-measurement-cancel-${id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{measurementId:id,reason:motivo},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o cancelamento.");
      showToast("Medição cancelada e preservada para auditoria.");
    } catch (error) {
      showToast(error.message||"Não foi possível cancelar a medição.","error");
    } finally {
      setMeasurementCommandPending(false);
    }
  };

  const fecharAdministracao=async(m,adminAmount)=>{
    if(!dispatchCommand||measurementCommandPending)return;
    setMeasurementCommandPending(true);
    try{
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.medicoes||[]).find(item=>item.id===m.id);
        return {
          type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_ADMIN_CLOSED,
          idempotencyKey:`client-measurement-admin-${m.id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{measurementId:m.id,adminAmount},
        };
      });
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o fechamento.");
      showToast(`Fechado: administração de ${fmt(adminAmount)} aplicada à medição.`);
    }catch(error){
      showToast(error.message||"Não foi possível fechar a administração.","error");
    }finally{
      setMeasurementCommandPending(false);
    }
  };

  const receiptCents = toCents(pagarModal?.valor);
  const receiptBalanceCents = pagarModal ? toCents(saldoReceber(pagarModal.m)) : 0;
  const canSubmitReceipt = pagarModal?.reverse ? pagarModal.reason.trim().length > 0
    : isFinancialDate(pagarModal?.data) && receiptCents > 0 && receiptCents <= receiptBalanceCents;
  const canSubmitBilling = billingModal && (!billingModal.emissao || isFinancialDate(billingModal.emissao))
    && (!billingModal.vencimento || isFinancialDate(billingModal.vencimento))
    && Number(billingModal.retencao) >= 0 && toCents(billingModal.retencao) <= toCents(billingModal.m.valorPrevisto);

  const confirmarRecebimento = async event => {
    event.preventDefault();
    if (!canSubmitReceipt || !dispatchCommand || measurementCommandPending ||
      (pagarModal?.reverse?!mayReverseReceipt:!mayRegisterReceipt)) return;
    const {m, data:paymentDate, reverse, reason} = pagarModal;
    const change = reverse
      ? {action:"reverse_all", reason}
      : {action:"receive", receipt:{id:uid(), valor:receiptCents/100, data:paymentDate, origem:"manual"}};
    setMeasurementCommandPending(true);
    try {
      const result = await dispatchCommand({
        type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED,
        idempotencyKey:`client-measurement-receipt-${m.id}-${uid()}`,
        actorId:currentUser?.id||"", actorName:currentUser?.nome||"",
        payload:{changes:[{measurementId:m.id,expectedVersion:Number(m.version||0),...change}]},
      });
      if (!result?.ok) throw new Error(result?.reason || "O servidor não confirmou a operação.");
      showToast(reverse ? "Recebimentos estornados. Consulte o histórico da parcela." : "Recebimento registrado.");
      setPagarModal(null);
    } catch (error) {
      showToast(error.message || "Não foi possível registrar a operação.","error");
    } finally {
      setMeasurementCommandPending(false);
    }
  };

  const salvarCobranca = async event => {
    event.preventDefault();
    if (!canSubmitBilling || !dispatchCommand || measurementCommandPending) return;
    const {m, ...billingDetails} = billingModal;
    setMeasurementCommandPending(true);
    try {
      const result = await dispatchCommand({
        type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,
        idempotencyKey:`client-measurement-billing-${m.id}-${uid()}`,
        expectedVersion:Number(m.version||0),
        actorId:currentUser?.id||"", actorName:currentUser?.nome||"",
        payload:{measurement:{id:m.id,obraId:m.obraId,billingDetails}},
      });
      if (!result?.ok) throw new Error(result?.reason || "O servidor não confirmou os dados da cobrança.");
      showToast("Dados da cobrança salvos.");
      setBillingModal(null);
    } catch (error) {
      showToast(error.message || "Não foi possível salvar os dados da cobrança.","error");
    } finally {
      setMeasurementCommandPending(false);
    }
  };

  const formPrevisto = calcPrevisto(form, obra);
  const contratoInfo = (() => {
    if (!obra?.contractStart) return null;
    const start = new Date(obra.contractStart+"T12:00:00");
    const end = obra.contractEnd ? new Date(obra.contractEnd+"T12:00:00") : null;
    const mesesDecorridos = Math.max(0, (now.getFullYear()-start.getFullYear())*12 + (now.getMonth()-start.getMonth()));
    const total = obra.totalParcelas || (end ? Math.round((end-start)/(1000*60*60*24*30.4)) : 0);
    const pctTempo = total>0 ? Math.min((mesesDecorridos/total)*100,100) : 0;
    return { start, end, mesesDecorridos, total, pctTempo };
  })();

  return (
    <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>

      <PageHeader className="workspace-header" title="Medições a faturar" description="Parcela fixa, avanço físico e lançamentos de faturamento."/>
      {(isD4Restricted(currentUser,D4_ACTION.READ_MEASUREMENT)||!mayRegisterReceipt||!mayReverseReceipt)&&
        <ScopeNote title="Acesso a medições">{isD4Restricted(currentUser,D4_ACTION.READ_MEASUREMENT)
          ?"Seu perfil não pode consultar as parcelas."
          :!mayRegisterReceipt&&!mayReverseReceipt?"Seu perfil pode consultar as parcelas, mas não pode registrar ou estornar recebimentos."
          :mayRegisterReceipt?"Seu perfil não pode estornar recebimentos.":"Seu perfil não pode registrar recebimentos."} Peça ao administrador que confira seu acesso.</ScopeNote>}
      <Sel label="Obra das medições" value={selObra} disabled={Boolean(editing)} onChange={setSelObra} options={data.obras.map(o=>({v:o.id,l:BILLING_LABELS[o.billingType]?`${o.name} · ${BILLING_LABELS[o.billingType]}`:o.name}))}/>
      {aFaturar.length > 0 && <TaskDisclosure summary={contar(aFaturar.length,"boletim aprovado sem faturamento","boletins aprovados sem faturamento")}>
        <ul>{aFaturar.map(item=><li key={item.id}>{item.numero || item.id} · {financialDateLabel(item.data)}</li>)}</ul>
        {navigate && podeAcessarAba(currentUser,"med") && <Button variant="secondary" onClick={()=>navigate("med",{obraId:selObra})}>Abrir medições da obra</Button>}
      </TaskDisclosure>}

      {/* Painel de vencimentos - todas as obras */}
      {(() => {
        const todayDate = Date.parse(today());
        const proximasAll = (data.medicoes||[]).filter(m => {
          if (!cobrancaAtiva(m) || statusRecebimentoMedicao(m)==='recebida' || !isFinancialDate(m.dataVencimento) || saldoReceber(m)<=0) return false;
          const diff = (Date.parse(m.dataVencimento)-todayDate)/86400000;
          return diff <= 7;
        }).map(m => {
          const o = data.obras.find(x=>x.id===m.obraId);
          const diff = (Date.parse(m.dataVencimento)-todayDate)/86400000;
          return {...m, obraName:o?.name||"-", diff};
        }).sort((a,b)=>a.dataVencimento.localeCompare(b.dataVencimento));

        if (proximasAll.length===0) return null;
        const totalPendente = proximasAll.reduce((s,m)=>s+saldoReceber(m),0);
        const vencidas = proximasAll.filter(m=>m.diff<0);

        return (
<TaskDisclosure summary={`Cobranças próximas e vencidas · Todas as obras disponíveis · ${proximasAll.length} · Saldo ${fmt(totalPendente)}`}>
          <ScopeNote title="Escopo da fila">Esta fila geral não é filtrada por Obra das medições. O saldo desconta os recebimentos já registrados; cobranças quitadas ou canceladas não entram. Confira a obra e o saldo antes de registrar o recebimento.</ScopeNote>
          <div style={{background:vencidas.length>0?`${C.red}06`:`${C.orange}06`,border:`1.5px solid ${vencidas.length>0?C.red:C.orange}`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid ${vencidas.length>0?C.red+"33":C.orange+"33"}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <p style={{fontWeight:600,fontSize:"var(--arcd-type-body)",color:vencidas.length>0?C.red:C.orange}}>
                {vencidas.length>0?` ${contar(vencidas.length,"vencida","vencidas")} + `:""}{proximasAll.length-vencidas.length} vencendo em até 7 dias
              </p>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{fmt(totalPendente)}</p>
            </div>
            {proximasAll.map(m=>(
              <div key={m.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",overflowWrap:"anywhere",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)33`}}>
                <div>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{m.obraName}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:m.diff<0?C.red:m.diff<=3?C.orange:"var(--arcd-text-secondary)"}}>
                    {m.diff<0?`Venceu há ${Math.abs(m.diff)}d`:m.diff===0?"Vence HOJE":`Vence em ${m.diff}d`}
                    {" - "}{fmtDateFull(m.dataVencimento)}
                    {m.descricao?`  ${m.descricao}`:""}
                  </p>
                </div>
                <div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center",flexWrap:"wrap"}}>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:m.diff<0?C.red:"var(--arcd-text-primary)"}}>Saldo {fmt(saldoReceber(m))}</p>
                  {canManageMeasurement(m) && mayRegisterReceipt && <Button onClick={()=>openReceipt(m)}>Registrar recebimento</Button>}
                </div>
              </div>
            ))}
          </div>

</TaskDisclosure>
        );
      })()}


      {obra && (<>
        {/* Card da obra com período do contrato */}
        <div style={{background:"var(--arcd-surface-page)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:`0 1px 4px ${C.shadow}`}}>
          <div style={{background:"var(--arcd-surface-card)",borderBottom:`1.5px solid var(--arcd-border-default)`,padding:"var(--arcd-space-3) var(--arcd-space-4)",display:"flex",flexWrap:"wrap",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
            <div style={{flex:1}}>
              <p style={{fontWeight:600,fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)"}}>{obra.name}</p>
              <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                {[CONTRACT_PLAIN[obra.contractType]||CONTRACT_LABELS[obra.contractType],BILLING_LABELS[obra.billingType],obra.billingType==="mensal_fixo"&&obra.parcelaMensal>0&&`${fmt(obra.parcelaMensal)}/mês`].filter(Boolean).join(" · ")}
              </p>
              {/* Período do contrato */}
              {obra.contractStart && (
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>
                   {fmtDateFull(obra.contractStart)}{obra.contractEnd && ` → ${fmtDateFull(obra.contractEnd)}`}
                  {obra.totalParcelas>0 && `  ${obra.totalParcelas} parcelas`}
                </p>
              )}
            </div>
            {canManage && <div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
              {/* Botão gerar parcelas - só para mensal fixo */}
              {obra.billingType==="mensal_fixo" && obra.parcelaMensal>0 && obra.contractStart && (
                <Btn size="sm" v="secondary" onClick={()=>setGerarModal(true)}>Gerar parcelas</Btn>
              )}
              <Btn size="sm" onClick={openNew}><Ic n="plus"/> Nova medição a faturar</Btn>
            </div>}
          </div>

          {/* Timeline do contrato */}
          {contratoInfo && (
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-4)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"var(--arcd-space-2)",marginBottom:"var(--arcd-space-2)"}}>
                {[
                  ["Decorrido",    contar(contratoInfo.mesesDecorridos,"mês","meses"), "var(--arcd-text-primary)"],
                  ["Total previsto",  contratoInfo.total?contar(contratoInfo.total,"mês","meses"):"Não informado", "var(--arcd-text-primary)"],
                  ["Prazo usado",        pct0(contratoInfo.pctTempo),  contratoInfo.pctTempo>100?"var(--arcd-danger-text)":contratoInfo.pctTempo>90?"var(--arcd-warning-text)":"var(--arcd-text-primary)"],
                ].map(([l,v,c])=>(
                  <div key={l} style={{background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1) var(--arcd-space-2)"}}>
                    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>{l}</p>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:c,marginTop:"var(--arcd-space-half)"}}>{v}</p>
                  </div>
                ))}
              </div>
              {/* Barra dupla: tempo x financeiro */}
              <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:1}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600}}>Prazo {pct0(contratoInfo.pctTempo)}</p>
                  <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600}}>Faturado {pct0(pctFaturado)}</p>
                </div>
                <div style={{height:5,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${Math.min(contratoInfo.pctTempo,100)}%`,background:contratoInfo.pctTempo>100?C.red:C.blue,borderRadius:"var(--arcd-radius-pill)"}}/>
                </div>
                <div style={{height:4,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${Math.min(pctFaturado,100)}%`,background:C.yellow,borderRadius:"var(--arcd-radius-pill)"}}/>
                </div>
                <div style={{height:3,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${Math.min(pctRecebido,100)}%`,background:C.green,borderRadius:"var(--arcd-radius-pill)"}}/>
                </div>
                <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>
                  <span style={{color:C.blue}}></span> Prazo
                  <span style={{color:C.yellow}}></span> Faturado {pct0(pctFaturado)}
                  <span style={{color:C.green}}></span> Recebido {pct0(pctRecebido)}
                </p>
              </div>
            </div>
          )}

          {/* Indicadores na faixa única; cor só para desvio (pendente em atenção, saldo negativo). */}
          <div style={{padding:"var(--arcd-space-2) var(--arcd-space-4)"}}><dl className="mrc-kpi-strip mrc-kpi-strip--summary measurement-kpis" aria-label={`Resumo das medições de ${obra.name}`}>
            {[
              ["Faturado",   fmt(totalPrevisto), undefined, "Cobranças lançadas ao cliente"],
              ["Recebido",   fmt(totalRecebido), undefined, "Baixas confirmadas"],
              ["Pendente",   fmt(totalPendente), totalPendente>0?"warning":undefined, totalPendente>0?"Faturado ainda não recebido":"Nada a receber"],
              ["Saldo do contrato", contratoVigente>0?fmt(saldo):"Contrato não informado", contratoVigente>0&&saldo<0?"danger":undefined, contratoVigente>0?`De ${fmt(contratoVigente)} vigentes`:"Informe o valor no cadastro da obra"],
            ].map(([label,value,tone,detail])=>(
              <div key={label} className="mrc-kpi-strip__item" data-tone={tone}>
                <dt className="mrc-kpi__label">{label}</dt>
                <dd className="mrc-kpi__value">{value}</dd>
                <dd className="mrc-kpi__detail">{detail}</dd>
              </div>
            ))}
          </dl></div>
        </div>

        {/* Lista de medições */}
        {medicoes.length===0 && (
          <div style={{background:"var(--arcd-surface-card)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-5)",textAlign:"center"}}>
            <p style={{color:"var(--arcd-text-primary)",fontSize:"var(--arcd-type-body)",fontWeight:600}}>Nenhuma medição registrada nesta obra.</p>
            <p style={{color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-body)",marginBottom:"var(--arcd-space-2)"}}>{canManage?"Use Nova medição a faturar para lançar a primeira cobrança ao cliente. Ela entra em A receber no Financeiro.":"Quando o Financeiro lançar uma cobrança desta obra, ela aparece aqui."}</p>
            {canManage && obra.billingType==="mensal_fixo" && obra.parcelaMensal>0 && obra.contractStart && (
              <Btn onClick={()=>setGerarModal(true)} v="secondary">Gerar todas as parcelas automaticamente</Btn>
            )}
          </div>
        )}

        {medicoes.map((m,idx) => {
          const linked = Boolean(linkedBillingId)&&m.id===linkedBillingId&&active(m);
          const prevMeds = medicoes.slice(0,idx).filter(x=>x.tipo==="percentual");
          const prevPct  = prevMeds.length ? prevMeds[prevMeds.length-1].percentualAcumulado : 0;
          // Status de vencimento
          const diffDias = isFinancialDate(m.dataVencimento) ? (Date.parse(m.dataVencimento)-Date.parse(today()))/86400000 : null;
          const receiptStatus = statusRecebimentoMedicao(m);
          const editable = canManageMeasurement(m);
          const statusVenc = !active(m) ? "inativa"
            : entradaEmPreparacao(m) ? "preparacao"
            : receiptStatus === "recebida" ? "pago"
            : diffDias === null ? "sem_data"
            : diffDias < 0 ? "vencido"
            : diffDias <= 3 ? "alerta"
            : "normal";
          const statusColor = {pago:C.green,vencido:C.red,alerta:C.orange,normal:C.muted,sem_data:C.muted,inativa:C.muted,preparacao:C.muted}[statusVenc];
          const statusLabel = {
            pago:"Recebida", vencido:`Vencida há ${contar(Math.abs(diffDias),"dia","dias")}`,
            alerta:diffDias===0?"Vence hoje":`Vence em ${contar(diffDias,"dia","dias")}`,
            normal:`Vence em ${financialDateLabel(m.dataVencimento)}`,sem_data:"Sem vencimento válido",inativa:"Inativa",preparacao:"Entrada em preparação",
          }[statusVenc];

          // Previsão do percentual de administração para a competência da
          // medição. Regra: obra "admin_only" cobra o percentual sobre TODOS
          // os custos gastos no período; obra "mista" (MO fixa + admin) cobra
          // só sobre materiais e terceirizados - a MO já está no valor fixo.
          const ehAdminOnly = obra?.contractType==="admin_only";
          const contemAdmin = ehAdminOnly||obra?.contractType==="fixed_labor_admin";
          const previsaoAdmin = (() => {
            if (!contemAdmin || !m.competencia) return null;
            const [y,mo] = m.competencia.split("-").map(Number);
            const projection = calcProjecaoContratoObra(data, selObra, y, mo-1);
            return {
              valor:projection.valorAdmin, base:projection.adminBase,
              // Líquido (já sem o material marcado "não entra na taxa de
              // administração"), para bater com `base`/`valor` logo abaixo.
              materialCost:projection.adminEligibleMaterialCost, tercCost:projection.tercCost,
              totalCustos:projection.dre.totalCustos,
            };
          })();

          return (
            <div key={m.id} ref={linked ? billingTarget : undefined} style={{
              background:m.recebido?`${C.green}06`:"var(--arcd-surface-page)",
              border:`1.5px solid ${statusColor}`,
              borderLeft:`var(--arcd-border-width) solid ${statusColor}`,
              borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-3) var(--arcd-space-3)",
              boxShadow:`0 1px 3px ${C.shadow}`,
            }}>
              <div style={{display:"flex",flexDirection:isMobile?"column":"row",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-3)"}}>
                <div style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}>
                  <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginBottom:"var(--arcd-space-1)"}}>
                    {m.numeroParcela && <span style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>#{m.numeroParcela}</span>}
                    <p style={{fontWeight:600,fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)"}}>{compLabel(m.competencia)}</p>
                    <span style={{
                      fontSize:"var(--arcd-type-label)",fontWeight:600,padding:"var(--arcd-space-half) var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)",
                      background:`${statusColor}18`,color:statusColor,
                    }}>{statusLabel}</span>
                    {m.tipo==="percentual"&&<span style={{fontSize:"var(--arcd-type-label)",color:C.blue,fontWeight:600,background:`${C.blue}10`,padding:"var(--arcd-space-half) var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)"}}>{prevPct}%→{m.percentualAcumulado}% (+{pct1(m.percentualPeriodo)})</span>}
                  </div>
                  {cobrancaAtiva(m) && <p style={{fontSize:"var(--arcd-type-body)",marginBottom:"var(--arcd-space-2)"}}>
                    Saldo a receber <strong>{fmt(saldoReceber(m))}</strong>
                    {receiptStatus==="parcial" && " · Recebimento parcial"}
                    {m.billingDetails?.retencao>0 && ` · Retenção informada ${fmt(m.billingDetails.retencao)}`}
                  </p>}
                  {m.descricao&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-1)"}}>{m.descricao}</p>}

                  <div style={{display:"flex",gap:"var(--arcd-space-3)",flexWrap:"wrap"}}>
                    {/* Componente MO fixo */}
                    {m.valorMOFixo>0&&(
                      <div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>MO Fixo</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:C.yellow}}>{fmt(m.valorMOFixo)}</p></div>
                    )}
                    {/* Componente Admin % */}
                    {m.valorAdminPct>0&&(
                      <div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Admin {obra?.adminPercentage||0}%</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:C.purple}}>{fmt(m.valorAdminPct)}</p></div>
                    )}
                    {/* Total previsto */}
                    {m.valorPrevisto>0&&(
                      <div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Total previsto</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{fmt(m.valorPrevisto)}</p></div>
                    )}
                    {/* Recebido */}
                    {totalRecebidoMedicao(m)>0&&<><div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Recebido</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:C.green}}>{fmt(totalRecebidoMedicao(m))}</p></div>
                    <div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>Data pgto</p><p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>{fmtDateFull(m.dataPagamento)}</p></div></>}
                  </div>

                  {/* Previsão + fechamento do valor de administração (se ainda não calculado) */}
                  {contemAdmin && m.valorAdminPct===0 && m.competencia && statusRecebimentoMedicao(m)!=="recebida" && previsaoAdmin && (
                    <div style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${C.purple}44`,borderRadius:"var(--arcd-radius-control)",background:`${C.purple}08`}}>
                      <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600,marginBottom:"var(--arcd-space-1)"}}>
                        Previsão de fechamento · {ehAdminOnly?"admin. sobre todos os custos":"admin. sobre materiais e terceirizados"}
                      </p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",lineHeight:1.5}}>
                        {ehAdminOnly
                          ? `Custos do período: ${fmt(previsaoAdmin.totalCustos)} (MO, benefícios, materiais, terceirizados, equipamentos e rescisões).`
                          : `Materiais gastos: ${fmt(previsaoAdmin.materialCost)} · Terceirizados: ${fmt(previsaoAdmin.tercCost)}.`}
                      </p>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:C.purple,marginTop:"var(--arcd-space-1)"}}>
                        {obra?.adminPercentage||0}% de {fmt(previsaoAdmin.base)} = {fmt(previsaoAdmin.valor)}
                      </p>
                      {editable && <Btn size="sm" v="secondary" style={{marginTop:"var(--arcd-space-1)"}} onClick={()=>{
                        if (previsaoAdmin.valor<=0) { showToast("Ainda não há custos lançados neste período para calcular.","error"); return; }
                        void fecharAdministracao(m,previsaoAdmin.valor);
                      }}>
                        Fechar valor desta competência
                      </Btn>}
                    </div>
                  )}
                </div>

                {editable && mayRegisterReceipt && saldoReceber(m)>0 && <Button onClick={()=>openReceipt({...m,obraName:obra.name})}>Registrar recebimento</Button>}
              </div>
              <ClientBillingTrace measurement={m} data={data} user={currentUser} defaultOpen={linked} onEdit={editable ? ()=>openBilling(m) : undefined}>
                {editable && <div className="client-billing-actions">
                  {mayReverseReceipt && totalRecebidoMedicao(m)>0 && <Button variant="quiet" onClick={()=>openReceipt({...m,obraName:obra.name},true)}>Estornar recebimentos</Button>}
                  <Button variant="quiet" onClick={()=>openEdit(m)}>Editar medição</Button>
                  <Button variant="destructive" onClick={()=>deleteMedicao(m.id)}>Cancelar medição</Button>
                </div>}
              </ClientBillingTrace>
            </div>
          );
        })}

        <AditivosContrato obra={obra} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast}/>
        {contratoVigente>0&&(
          <div style={{background:"var(--arcd-surface-page)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center",boxShadow:`0 1px 3px ${C.shadow}`}}>
            <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>Saldo do contrato: <strong style={{color:"var(--arcd-text-primary)"}}>{fmt(saldo)}</strong></p>
            <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>Recebido: <strong style={{color:"var(--arcd-text-primary)"}}>{pct1(pctRecebido)}</strong></p>
          </div>
        )}
      </>)}

      {/* Modal: nova/editar medição */}
      {modal && obra && (
        <Modal title={editId?"Editar medição":"Nova medição"} onClose={()=>setModal(false)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            {/* Tipo */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:"var(--arcd-space-1)"}}>
              {[["mensal_fixo"," Fixo"],["percentual"," % Avanço"],["livre"," Livre"]].map(([v,l])=>(
                <button key={v} onClick={()=>F("tipo")(v)} style={{
                  padding:"var(--arcd-space-2) var(--arcd-space-1)",border:`2px solid ${form.tipo===v?C.yellow:C.border}`,
                  background:form.tipo===v?`${C.yellow}15`:"transparent",
                  color:form.tipo===v?"var(--arcd-text-primary)":"var(--arcd-text-secondary)",
                  fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-control)",
                  cursor:"pointer",borderRadius:"var(--arcd-radius-control)",textAlign:"center",
                }}>{l}</button>
              ))}
            </div>

            {/* Competência */}
            <Input label="Mês de competência *" type="month" value={form.competencia} onChange={e=>F("competencia")(e.target.value)}/>

            {/* Fixo */}
            {form.tipo==="mensal_fixo"&&(
              <div style={{background:"var(--arcd-surface-card)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",fontWeight:600,marginBottom:"var(--arcd-space-1)"}}>
                  Parcela mensal fixa
                  {obra.parcelaMensal>0&&<span style={{color:C.yellow,marginLeft:"var(--arcd-space-2)"}}>→ {fmt(obra.parcelaMensal)}</span>}
                </p>
                <Inp label="Valor da parcela (R$)" type="number" value={form.valorPrevisto} onChange={F("valorPrevisto")} placeholder={obra.parcelaMensal>0?String(obra.parcelaMensal):"0,00"}/>
                {!form.valorPrevisto && obra.parcelaMensal>0 && (
                  <button onClick={()=>F("valorPrevisto")(String(obra.parcelaMensal))} style={{marginTop:"var(--arcd-space-1)",background:"transparent",border:`var(--arcd-border-width) solid ${C.yellow}`,color:C.yellow,padding:"var(--arcd-space-1) var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)",fontSize:"var(--arcd-type-control)",cursor:"pointer",fontWeight:600}}>
                    Usar parcela configurada ({fmt(obra.parcelaMensal)})
                  </button>
                )}
              </div>
            )}

            {/* % Avanço */}
            {form.tipo==="percentual"&&(
              <div style={{background:"var(--arcd-surface-card)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>
                  % acumulado da obra até este mês
                  {contratoVigente>0&&<span style={{color:"var(--arcd-text-secondary)",marginLeft:"var(--arcd-space-1)",fontWeight:400}}> (Contrato vigente: {fmt(contratoVigente)})</span>}
                </p>
                <Inp label="% acumulado *" type="number" value={form.percentualAcumulado} onChange={F("percentualAcumulado")} placeholder="Ex.: 35"/>
                {Number(form.percentualAcumulado)>0 && contratoVigente>0 && (() => {
                  const prev = prevAcumulado(form.competencia, editId||undefined);
                  const periodo = Math.max(0, Number(form.percentualAcumulado||0) - prev);
                  const val = (periodo/100)*contratoVigente;
                  return (
                    <div style={{background:`${C.yellow}15`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Anterior: <strong>{prev}%</strong> → Este período: <strong>+{pct1(periodo)}</strong></p>
                      <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:C.yellow,marginTop:"var(--arcd-space-half)"}}>{fmt(val)}</p>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Livre */}
            {form.tipo==="livre"&&(
              <Inp label="Valor previsto (R$)" type="number" value={form.valorPrevisto} onChange={F("valorPrevisto")} placeholder="0,00"/>
            )}

            {/* Recebido? */}
            <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",background:form.recebido?`${C.green}10`:"transparent",borderRadius:"var(--arcd-radius-control)",border:`1.5px solid ${form.recebido?C.green+"55":C.border}`}}>
              <div onClick={()=>F("recebido")(!form.recebido)} style={{width:20,height:20,border:`2px solid ${form.recebido?C.green:C.muted}`,background:form.recebido?C.green:"transparent",borderRadius:"var(--arcd-radius-control)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,cursor:"pointer"}}>
                {form.recebido&&<span style={{color:"var(--arcd-text-inverse)",fontSize:"var(--arcd-type-body)",fontWeight:600}}>ok</span>}
              </div>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:form.recebido?C.green:"var(--arcd-text-secondary)"}}>Valor já recebido</p>
            </label>

            {form.recebido&&(<>
              <Inp label="Valor efetivamente recebido (R$)" type="number" value={form.valorRecebido} onChange={F("valorRecebido")} placeholder={String(formPrevisto||"")}/>
              <Inp label="Data de recebimento" type="date" value={form.dataPagamento} onChange={F("dataPagamento")}/>
            </>)}

            <Inp label="Descrição / observação" value={form.descricao} onChange={F("descricao")} placeholder="Ex.: Medição #3, Parcela março..."/>

            {formPrevisto>0&&(
              <div style={{background:`${C.yellow}15`,border:`var(--arcd-border-width) solid ${C.yellow}44`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Valor que será registrado</p>
                <p style={{fontSize:"var(--arcd-type-section-title)",fontWeight:600,color:C.yellow}}>{fmt(formPrevisto)}</p>
              </div>
            )}

            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setModal(false)} full>Cancelar</Btn>
              <Btn onClick={saveMedicao} full><Ic n="check"/> Salvar medição</Btn>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: conciliar parcelas que nasceram vencidas */}
      {conciliar && (() => {
        const m = (conciliar.medicoesBase||data.medicoes||[]).find(x => x.id === conciliar.fila[conciliar.idx]);
        if (!m) return null;
        const diasAtraso = Math.max(0, Math.round(
          (new Date(today()) - new Date(m.dataVencimento)) / 86400000));
        const Opcao = ({ v, titulo, sub, cor }) => (
          <label onClick={()=>setConciliar(c=>({...c,modo:v}))}
                 style={{display:"flex",alignItems:"flex-start",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",
                         background: conciliar.modo===v ? `${cor}12` : "var(--arcd-surface-card)",
                         border:`1.5px solid ${conciliar.modo===v ? cor : C.border}`,borderRadius:"var(--arcd-radius-control)"}}>
            <div style={{width:18,height:18,borderRadius:"var(--arcd-radius-pill)",flexShrink:0,marginTop:1,
                         border:`2px solid ${conciliar.modo===v?cor:C.muted}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
              {conciliar.modo===v && <div style={{width:9,height:9,borderRadius:"var(--arcd-radius-pill)",background:cor}}/>}
            </div>
            <div>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:conciliar.modo===v?cor:"var(--arcd-text-primary)"}}>{titulo}</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:1.5}}>{sub}</p>
            </div>
          </label>
        );
        return (
          <Modal title={`Parcela vencida ${conciliar.idx+1} de ${conciliar.fila.length}`} onClose={conciliarDecidirDepois}>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
              <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderLeft:`var(--arcd-border-width) solid ${C.red}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:"var(--arcd-space-2)"}}>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{obra?.name}</p>
                  <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:C.yellow}}>{fmt(m.valorPrevisto)}</p>
                </div>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:1.5}}>
                  {m.descricao || "Parcela"}<br/>
                  Venceu em <b>{fmtDate(m.dataVencimento)}</b>{diasAtraso>0 && ` - há ${contar(diasAtraso,"dia","dias")}`}
                </p>
              </div>

              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>
                Esta parcela já foi paga?
              </p>

              <Opcao v="vencimento" cor={C.green}
                     titulo={`Sim - pago em ${fmtDate(m.dataVencimento)}`}
                     sub="Registra o recebimento na própria data de vencimento do contrato."/>
              <Opcao v="outra" cor={C.yellow}
                     titulo="Pago, mas em outra data"
                     sub="Use quando o dinheiro entrou fora do dia combinado."/>
              {conciliar.modo === "outra" && (
                <Inp label="Data real do pagamento *" type="date" value={conciliar.dataOutra}
                     onChange={v=>setConciliar(c=>({...c,dataOutra:v}))}/>
              )}
              <Opcao v="aberto" cor={C.muted}
                     titulo="Ainda não foi paga"
                     sub="A parcela continua em aberto e aparece como vencida no painel."/>

              <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
                <Btn v="secondary" onClick={conciliarDecidirDepois} full>Decidir depois</Btn>
                <Btn onClick={()=>conciliarAplicar()} full><Ic n="check"/> Confirmar</Btn>
              </div>
              {conciliar.fila.length - conciliar.idx > 1 && (
                <button onClick={conciliarTodasNoVencimento}
                        style={{background:"transparent",border:0,color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-control)",fontWeight:600,cursor:"pointer",textDecoration:"underline",padding:0}}>
                  Todas as {conciliar.fila.length - conciliar.idx} restantes foram pagas no vencimento
                </button>
              )}
            </div>
          </Modal>
        );
      })()}

      {/* Modal: gerar parcelas automáticas */}
      {pagarModal && (
        <Dialog open title={pagarModal.reverse ? "Estornar recebimentos" : "Registrar recebimento"} onOpenChange={()=>!measurementCommandPending&&setPagarModal(null)}>
          <form onSubmit={confirmarRecebimento} style={{display:"grid",gap:"var(--arcd-space-3)"}}>
            <p><strong>{pagarModal.m.obraName}</strong>{pagarModal.m.descricao && ` · ${pagarModal.m.descricao}`}</p>
            {pagarModal.reverse ? <>
              <p>O estorno reabre o saldo de {fmt(totalRecebidoMedicao(pagarModal.m))} e mantém as baixas no histórico. Se houver vínculo bancário, desfaça-o na Conciliação primeiro.</p>
              <Input label="Motivo do estorno" required value={pagarModal.reason}
                onChange={event=>setPagarModal(value=>({...value,reason:event.target.value}))}/>
            </> : <>
              <p>Saldo atual <strong>{fmt(receiptBalanceCents/100)}</strong></p>
              <Input label="Valor recebido (R$)" type="number" inputMode="decimal" required min="0.01" step="0.01"
                max={receiptBalanceCents/100} value={pagarModal.valor}
                onChange={event=>setPagarModal(value=>({...value,valor:event.target.value}))}/>
              <Input label="Data em que o pagamento entrou" type="date" required value={pagarModal.data}
                onChange={event=>setPagarModal(value=>({...value,data:event.target.value}))}/>
              {canSubmitReceipt && <p role="status">Saldo após a baixa <strong>{fmt((receiptBalanceCents-receiptCents)/100)}</strong></p>}
              <p>Se a entrada já estiver no extrato, vincule-a pela Conciliação para evitar uma baixa duplicada.</p>
            </>}
            <div className="client-billing-actions">
              <Button variant="quiet" disabled={measurementCommandPending} onClick={()=>setPagarModal(null)}>Cancelar</Button>
              <Button type="submit" disabled={!canSubmitReceipt||measurementCommandPending}>
                {pagarModal.reverse ? "Confirmar estorno" : "Confirmar recebimento"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {billingModal && <Dialog open title="Dados da cobrança" onOpenChange={()=>!measurementCommandPending&&setBillingModal(null)}>
        <form onSubmit={salvarCobranca} style={{display:"grid",gap:"var(--arcd-space-3)"}}>
          <Input label="Referência do documento emitido" placeholder="Número da nota ou fatura" maxLength={120} value={billingModal.documento}
            onChange={event=>setBillingModal(value=>({...value,documento:event.target.value}))}/>
          <Input label="Data de emissão do documento" type="date" value={billingModal.emissao}
            onChange={event=>setBillingModal(value=>({...value,emissao:event.target.value}))}/>
          <Input label="Vencimento da parcela" type="date" value={billingModal.vencimento}
            onChange={event=>setBillingModal(value=>({...value,vencimento:event.target.value}))}/>
          <Input label="Retenção informada (R$)" type="number" inputMode="decimal" min="0" step="0.01" max={billingModal.m.valorPrevisto}
            value={billingModal.retencao} description="Informe o valor retido que consta no documento. A retenção fica registrada para conferência e segue no saldo até a baixa."
            onChange={event=>setBillingModal(value=>({...value,retencao:event.target.value}))}/>
          <div className="client-billing-actions">
            <Button variant="quiet" disabled={measurementCommandPending} onClick={()=>setBillingModal(null)}>Cancelar</Button>
            <Button type="submit" disabled={!canSubmitBilling||measurementCommandPending}>Salvar dados da cobrança</Button>
          </div>
        </form>
      </Dialog>}

      {gerarModal && obra && (
        <Modal title="Gerar parcelas automaticamente" onClose={()=>setGerarModal(false)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <div style={{background:"var(--arcd-surface-card)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
              <p style={{fontWeight:600,fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-1)"}}>{obra.name}</p>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-1)"}}>
                {[
                  ["Parcela mensal",  fmt(obra.parcelaMensal)],
                  ["Total parcelas",  `${obra.totalParcelas||"-"}`],
                  ["Início",          fmtDateFull(obra.contractStart)],
                  ["Fim previsto",    obra.contractEnd?fmtDateFull(obra.contractEnd):"-"],
                ].map(([l,v])=>(
                  <div key={l}>
                    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:600}}>{l}</p>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:1}}>{v}</p>
                  </div>
                ))}
              </div>
              <div style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) 0",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",fontWeight:600}}>
                  Total gerado: {fmt(Number(obra.parcelaMensal)*(obra.totalParcelas||12))}
                </p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                  {obra.totalParcelas||12} parcelas de {fmt(obra.parcelaMensal)}
                </p>
              </div>
            </div>

            <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-control)",border:`1.5px solid var(--arcd-border-default)`}}>
              <div onClick={()=>setGerarOpts(o=>({...o,sobreescrever:!o.sobreescrever}))} style={{width:18,height:18,border:`2px solid ${gerarOpts.sobreescrever?C.red:C.muted}`,background:gerarOpts.sobreescrever?C.red:"transparent",borderRadius:"var(--arcd-radius-control)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",flexShrink:0}}>
                {gerarOpts.sobreescrever&&<span style={{color:"var(--arcd-text-inverse)",fontSize:"var(--arcd-type-label)",fontWeight:600}}>ok</span>}
              </div>
              <div>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:gerarOpts.sobreescrever?C.red:"var(--arcd-text-secondary)"}}>Substituir medições existentes</p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Se desmarcado, pula meses que já têm medição</p>
              </div>
            </label>

            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setGerarModal(false)} full>Cancelar</Btn>
              <Btn v="primary" onClick={gerarParcelasFixas} full> Gerar {obra.totalParcelas||12} parcelas</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default MedicoesView;
