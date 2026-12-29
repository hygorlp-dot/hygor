import { contar } from "../../../design-system/copy.js";
import { confirmar, pedirMotivo } from "../../../design-system/confirmacao.js";
import { Checkbox } from "../../../design-system/primitives/Checkbox.jsx";
import { EmptyState } from "../../../design-system/patterns/FeedbackState.jsx";
import {WorkspaceCommandBar} from '../../../design-system/patterns/WorkspaceCommandBar.jsx';
import {RecordListPagination} from '../../../design-system/data/RecordListPagination.jsx';
import {useRecordPage} from '../../../design-system/data/useRecordPage.js';
import {TaskDisclosure} from '../../../design-system/patterns/TaskDisclosure.jsx';
import {ScopeNote} from '../../../design-system/patterns/ScopeNote.jsx';
import {WorkScopeNote} from '../../../design-system/patterns/WorkScopeNote.jsx';
import {sessionContext} from '../../../lib/session-context.js';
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
import {RecordMore} from '../../../design-system/primitives/RecordMore.jsx';
import {ClientBillingTrace} from './ClientBillingTrace.jsx';
import {useWorkflow} from '../../../features/workflow/WorkflowNavigation.jsx';
import {useWorkspaceState} from '../../../navigation/workspace-session.jsx';
import { toLocalISODate } from "../../ponto/attendance-engine";

const BILLING_LABELS = {
  mensal_fixo: "Parcela mensal fixa",
  percentual:  "Por % de avanço",
  livre:       "Valor avulso",
};

/** Rótulo e valor de um componente da medição. */
const Dado=({label,children})=><div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600}}>{label}</p><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600}}>{children}</p></div>;
const Barra=({label,value})=><div className="grid gap-1">
  <p style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}><span>{label}</span><strong>{pct1(value)}</strong></p>
  <div aria-hidden="true" style={{height:5,background:"var(--arcd-border-default)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden"}}>
    <div style={{height:"100%",width:`${Math.min(value,100)}%`,background:"var(--arcd-text-secondary)"}}/>
  </div>
</div>;

const saldoReceber=medicao=>Math.max(0,Number(medicao.valorPrevisto||0)-totalRecebidoMedicao(medicao));
const entradaEmPreparacao=medicao=>isContractAdvance(medicao)&&!contractAdvanceBillingDate(medicao);
const cobrancaAtiva=medicao=>active(medicao)&&!entradaEmPreparacao(medicao);
const situacaoDe=medicao=>!cobrancaAtiva(medicao)?"":statusRecebimentoMedicao(medicao)==="recebida"?"recebida"
  :isFinancialDate(medicao.dataVencimento)&&medicao.dataVencimento<today()?"vencida":"aberta";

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
  const [situacao,setSituacao]=useWorkspaceState("medicoes","situacao","");
  const editing=modal||gerarModal||pagarModal||billingModal||conciliar||measurementCommandPending;
  useSyncedWorkObra(selObra,setSelObra,{allowedIds:data.obras.map(o=>o.id),fixed:editing?selObra:''});

  const emptyM = {
    competencia: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`,
    tipo: "mensal_fixo", percentualAcumulado: "", valorPrevisto: "",
    valorRecebido: "", dataPagamento: today(), descricao: "", recebido: false,
  };
  const [form, setForm] = useState(emptyM);
  const [tentou, setTentou] = useState(false);
  useEffect(()=>{
    setTentou(false);
    Object.values(tentativas.current).forEach(tentativa=>{tentativa.fechada=true;});
  },[modal,gerarModal,Boolean(pagarModal),Boolean(billingModal)]);
  const apontarErro = () => {setTentou(true);requestAnimationFrame(()=>document.querySelector('[role="dialog"] [aria-invalid="true"]')?.focus());};
  // Se a resposta se perder, tentar de novo com o mesmo conteúdo repete ids e chave: o servidor
  // reconhece o comando e não grava duas vezes. Corrigir na mesma janela troca só a chave, então o
  // servidor recusa o segundo cadastro do mesmo id em vez de duplicar. Ao substituir
  // parcelas trocam também os ids: a tentativa perdida pode ter gravado as anteriores, agora canceladas.
  const tentativas = useRef({});
  const enviar = async (tipo, conteudo, comando, falha) => {
    if (!dispatchCommand || measurementCommandPending) return null;
    const texto = JSON.stringify(conteudo);
    const anterior = tentativas.current[tipo];
    const ids = anterior?.texto === texto ? anterior.ids : anterior && !anterior.fechada && !(tipo==="generate" && conteudo[1]) ? {...anterior.ids,chave:""} : {};
    tentativas.current[tipo] = {texto, ids};
    setMeasurementCommandPending(true);
    try {
      const montado = comando(nome=>ids[nome]||=uid());
      const completar = base => ({...base,idempotencyKey:`client-measurement-${tipo}-${ids.chave||=uid()}`,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||""});
      const result = await dispatchCommand(typeof montado==="function"?atual=>completar(montado(atual)):completar(montado));
      if (!result?.ok) throw new Error(result?.reason||falha);
      delete tentativas.current[tipo];
      return result;
    } catch (error) {
      showToast(error.message||falha,"error");
      return null;
    } finally {
      setMeasurementCommandPending(false);
    }
  };
  const versaoAtual = (atual, id) => Number((atual.medicoes||[]).find(item=>item.id===id)?.version||0);
  const F = k => v => setForm(f => ({ ...f, [k]: v }));

  const obra = useMemo(() => data.obras.find(o => o.id === selObra), [data.obras, selObra]);
  const medicoes = useMemo(() => (data.medicoes||[])
    .filter(m => m.obraId === selObra)
    .sort((a,b) => String(a.competencia||"").localeCompare(String(b.competencia||""))),
    [data.medicoes, selObra]);
  const podeGerarParcelas = obra?.billingType==="mensal_fixo" && obra.parcelaMensal>0 && obra.contractStart;
  const linkedBillingId = billingIntent?.record?.measurementId;
  // A cobrança aberta por atalho e as vencidas vêm primeiro; as demais seguem a competência. Só a exibição muda.
  const temVencida = medicoes.some(m=>situacaoDe(m)==="vencida");
  const peso = m => m.id===linkedBillingId ? 2 : Number(situacaoDe(m)==="vencida");
  const listadas = medicoes.filter(m=>!situacao||m.id===linkedBillingId||situacaoDe(m)===situacao).sort((a,b)=>peso(b)-peso(a));
  const pagina = useRecordPage("medicoes",listadas,JSON.stringify([situacao,billingIntent?.sequence]),selObra);
  useEffect(()=>{
    billingTarget.current?.querySelector("summary")?.focus();
  },[billingIntent?.sequence,selObra]);
  const faturadas = new Set(medicoes.filter(active).map(item=>item.medicaoTecnicaId));
  const aFaturar = (data.medicoesObra || []).filter(item=>item.obraId===selObra && active(item)
    && ["confirmada","aprovada"].includes(String(item.status||"confirmada").toLowerCase()) && !faturadas.has(item.id));

  // % acumulado anterior (para calcular período)
  const prevAcumulado = (competencia, excludeId) => {
    const sorted = medicoes.filter(m => active(m) && m.tipo==="percentual" && m.competencia < competencia && m.id !== excludeId);
    return sorted.length ? sorted[sorted.length-1].percentualAcumulado : 0;
  };

  const calcPrevisto = (f, o) => {
    if (!o) return 0;
    if (f.tipo === "mensal_fixo") return Number(o.parcelaMensal || f.valorPrevisto || 0);
    if (f.tipo === "percentual") {
      // Corrigir só a descrição não refaz o valor já emitido: a medição anterior pode ter sido cancelada depois.
      const salva = editId && medicoes.find(m => m.id === editId);
      if (salva?.tipo === "percentual" && salva.competencia === f.competencia && Number(salva.percentualAcumulado||0) === Number(f.percentualAcumulado||0)) return Number(salva.valorPrevisto||0);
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
    if(Object.values(errosForm).some(Boolean)){
      apontarErro();return;
    }
    const previsto = calcPrevisto(form, obra);
    const salva = medicoes.find(m => m.id === editId);
    const periodo  = salva && previsto === Number(salva.valorPrevisto) && salva.percentualPeriodo != null ? Number(salva.percentualPeriodo) : form.tipo==="percentual"
      ? Math.max(0, Number(form.percentualAcumulado||0) - prevAcumulado(form.competencia, editId||undefined)) : 0;
    const result = await enviar("save",[selObra,editId,form],novo=>{
      const id=editId||novo("medicao");
      const receiptId=form.recebido&&!editId?novo("recebimento"):"";
      return atual=>({
        type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,
        expectedVersion:editId?versaoAtual(atual,id):0,
        payload:{
          measurement:{...form,id,obraId:selObra,valorPrevisto:previsto,percentualPeriodo:periodo},
          receiptId,
        },
      });
    },"Não foi possível salvar a medição.");
    if(!result)return;
    setModal(false);
    showToast(editId ? "Medição atualizada." : "Medição registrada.");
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

  // Fonte única da prévia e da geração: o que será criado e quantas já existem.
  const parcelasAGerar = () => {
    const tipo = obra.contractType || "fixed_labor";
    const freq = obra.billingFrequency || "mensal";
    const total = obra.totalParcelas || 12;
    const novas = [];
    let mantidas = 0;

    //  Entrada (somente para MO fixo e Misto)
    if (tipo !== "admin_only" && Number(obra.entrada||0) > 0 && obra.entradaDate) {
      const existeEntrada = (data.medicoes||[]).some(x=>x.obraId===selObra && x.numeroParcela==="E" && active(x));
      if (existeEntrada && !gerarOpts.sobreescrever) mantidas++;
      else {
        novas.push({
          obraId: selObra,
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
      if (existe && !gerarOpts.sobreescrever) { mantidas++; continue; }

      novas.push({
        obraId: selObra, competencia: comp,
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

    return { novas, mantidas, tipo };
  };
  const previaParcelas = gerarModal && obra?.contractStart ? parcelasAGerar() : null;

  const gerarParcelasFixas = async() => {
    if(!dispatchCommand||measurementCommandPending||!previaParcelas?.novas.length)return;
    const { novas, tipo } = previaParcelas;

    if (gerarOpts.sobreescrever) {
      // Mesmo recorte que o servidor cancela ao substituir (saveGeneratedClientMeasurements).
      const chave = m => `${m.numeroParcela||""}|${m.dataVencimento||""}`;
      const chaves = new Set(novas.map(chave));
      const trocadas = medicoes.filter(m=>isClientMeasurementMutable(m)&&(m.origem==="geracao_contrato"||chaves.has(chave(m))));
      if (trocadas.length && !await confirmar({title:`Substituir ${contar(trocadas.length,"medição","medições")} de ${obra.name}?`,confirmLabel:"Substituir medições",tone:"danger",
        description:`${fmt(trocadas.reduce((s,m)=>s+Number(m.valorPrevisto||0),0))} em cobranças lançadas serão cancelados e ficam no histórico. ${contar(novas.length,"parcela nova entra","parcelas novas entram")} no lugar.`})) return;
    }

    let geradas=[];
    const result=await enviar("generate",[novas,gerarOpts.sobreescrever],novo=>{
      geradas=novas.map((n,i)=>({id:novo(`parcela${i}`),...n}));
      return ()=>({type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENTS_GENERATED,payload:{obraId:selObra,measurements:geradas,overwrite:gerarOpts.sobreescrever}});
    },"Não foi possível gerar as parcelas.");
    if(!result)return;
    setGerarModal(false);
    showToast(`${contar(novas.length,"parcela gerada","parcelas geradas")}.${tipo==="admin_only"||tipo==="fixed_labor_admin"?" Calcule o valor Admin % mês a mês conforme executado.":""}`);

    // Parcelas que ja nasceram vencidas (contrato retroativo): em vez de
    // deixa-las todas em aberto, perguntamos uma a uma se o pagamento saiu
    // na data do contrato. Quem gera parcela de um contrato que comecou em
    // marco normalmente ja recebeu as primeiras.
    const hoje = today();
    const vencidas = geradas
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
    if(!Object.values(decisoes).some(decisao=>decisao.modo!=="aberto"))return true;
    return enviar("overdue",decisoes,novo=>atual=>({
      type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED,
      payload:{changes:Object.entries(decisoes).flatMap(([id,decisao])=>{
        if(decisao.modo==="aberto")return [];
        const measurement=(atual.medicoes||[]).find(item=>item.id===id);
        if(!measurement)return [];
        const balance=Number(measurement.valorPrevisto||0)-totalRecebidoMedicao(measurement);
        if(balance<=0.01)return [];
        return [{
          measurementId:id,expectedVersion:Number(measurement.version||0),action:"receive",
          receipt:{
            id:novo(id),valor:balance,
            data:decisao.modo==="vencimento"
              ?measurement.dataVencimento
              :(decisao.dataOutra||measurement.dataVencimento),
            origem:"revisao_vencidas",
          },
        }];
      })},
    }),"Não foi possível revisar as parcelas vencidas.");
  };
  const concluirVencidas = async(decisoes,mensagem)=>{
    if(!await aplicarDecisoesParcelas(decisoes))return;
    setConciliar(null);
    showToast(mensagem);
  };

  // Guarda a resposta atual e avanca. O banco de dados recebe uma unica
  // atualizacao ao final, depois que TODAS as vencidas foram perguntadas.
  const conciliarAplicar = async() => {
    if (!conciliar) return;
    const id  = conciliar.fila[conciliar.idx];
    const decisoes={...(conciliar.decisoes||{}),[id]:{modo:conciliar.modo,dataOutra:conciliar.dataOutra}};
    const prox = conciliar.idx + 1;
    if (prox >= conciliar.fila.length) {
      await concluirVencidas(decisoes,`${contar(conciliar.fila.length,"parcela vencida revisada","parcelas vencidas revisadas")}.`);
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
    await concluirVencidas(decisoes,`${contar(restantes.length,"parcela marcada como paga","parcelas marcadas como pagas")} no vencimento.`);
  };

  const respostasPagas = Object.values(conciliar?.decisoes||{}).filter(decisao=>decisao.modo!=="aberto").length;
  const conciliarDecidirDepois = async() => {
    if (!conciliar || measurementCommandPending) return;
    if (respostasPagas) await concluirVencidas(conciliar.decisoes,"Respostas salvas.");
    else setConciliar(null);
  };
  const conciliarFechar = async() => {
    if (!conciliar || measurementCommandPending) return;
    if (!respostasPagas || await confirmar({title:"Descartar as respostas já dadas?",confirmLabel:"Descartar",cancelLabel:"Continuar respondendo",tone:"danger",
      description:`${contar(respostasPagas,"parcela marcada como paga volta","parcelas marcadas como pagas voltam")} a ficar em aberto. Para guardar, use Salvar respostas e parar.`})) setConciliar(null);
  };

  const deleteMedicao = async m => {
    if(!dispatchCommand||measurementCommandPending)return;
    const id=m.id;
    const motivo=await pedirMotivo({title:`Cancelar a medição de ${compLabel(m.competencia)}?`,confirmLabel:"Cancelar medição",
      description:`${m.descricao?`${m.descricao} · `:""}${fmt(m.valorPrevisto)} · ${obra?.name||""}. A cobrança sai de A receber e fica no histórico.`});
    if(!motivo)return;
    if(await enviar("cancel",[id,motivo],()=>atual=>({
      type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_CANCELLED,expectedVersion:versaoAtual(atual,id),payload:{measurementId:id,reason:motivo},
    }),"Não foi possível cancelar a medição."))showToast("Medição cancelada e preservada para auditoria.");
  };

  const fecharAdministracao=async(m,adminAmount)=>{
    if(!dispatchCommand||measurementCommandPending)return;
    if(!await confirmar({title:`Fechar a administração de ${compLabel(m.competencia)}?`,confirmLabel:"Fechar valor",
      description:`${fmt(adminAmount)} entram na cobrança de ${obra?.name||""}. Custos lançados depois não mudam este valor.`}))return;
    if(await enviar("admin",[m.id,adminAmount],()=>atual=>({
      type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_ADMIN_CLOSED,expectedVersion:versaoAtual(atual,m.id),payload:{measurementId:m.id,adminAmount},
    }),"Não foi possível fechar a administração."))showToast(`Fechado: administração de ${fmt(adminAmount)} aplicada à medição.`);
  };

  const receiptCents = toCents(pagarModal?.valor);
  const receiptBalanceCents = pagarModal ? toCents(saldoReceber(pagarModal.m)) : 0;
  // Recusas do recebimento e da cobrança, ditas no campo ao confirmar.
  const errosRecebimento = !pagarModal ? {} : pagarModal.reverse
    ? {motivo:pagarModal.reason.trim() ? "" : "Informe o motivo do estorno."}
    : {valor:receiptCents>receiptBalanceCents ? "O valor passa do saldo da parcela." : receiptCents>0 ? "" : "Informe um valor maior que zero.",
      data:isFinancialDate(pagarModal.data) ? "" : "Informe a data do recebimento."};
  const canSubmitReceipt = !Object.values(errosRecebimento).some(Boolean);
  const dataCobranca = valor => !valor || isFinancialDate(valor) ? "" : "Informe uma data válida.";
  const errosCobranca = !billingModal ? {} : {emissao:dataCobranca(billingModal.emissao),vencimento:dataCobranca(billingModal.vencimento),
    retencao:Number(billingModal.retencao)>=0 && toCents(billingModal.retencao)<=toCents(billingModal.m.valorPrevisto) ? "" : "Informe de zero ao valor da parcela."};
  const erroEm = (erros,campo) => tentou && erros[campo] || undefined;

  const confirmarRecebimento = async event => {
    event.preventDefault();
    if (pagarModal?.reverse?!mayReverseReceipt:!mayRegisterReceipt) return;
    if (!canSubmitReceipt) { apontarErro(); return; }
    const {m, data:paymentDate, reverse, reason} = pagarModal;
    const result = await enviar("receipt",[m.id,m.version,reverse,reason,receiptCents,paymentDate],novo=>({
      type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED,
      payload:{changes:[{measurementId:m.id,expectedVersion:Number(m.version||0),...(reverse
        ? {action:"reverse_all", reason}
        : {action:"receive", receipt:{id:novo("recebimento"), valor:receiptCents/100, data:paymentDate, origem:"manual"}})}]},
    }),"Não foi possível registrar a operação.");
    if (!result) return;
    showToast(reverse ? "Recebimentos estornados. Consulte o histórico da parcela." : "Recebimento registrado.");
    setPagarModal(null);
  };

  const salvarCobranca = async event => {
    event.preventDefault();
    if (Object.values(errosCobranca).some(Boolean)) { apontarErro(); return; }
    const {m, ...billingDetails} = billingModal;
    const result = await enviar("billing",[m.id,billingDetails],()=>({
      type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,
      expectedVersion:Number(m.version||0),
      payload:{measurement:{id:m.id,obraId:m.obraId,billingDetails}},
    }),"Não foi possível salvar os dados da cobrança.");
    if (!result) return;
    showToast("Dados da cobrança salvos.");
    setBillingModal(null);
  };

  const formPrevisto = calcPrevisto(form, obra);
  const prevForm = prevAcumulado(form.competencia, editId||undefined);
  // Mesmas recusas do servidor (saveClientMeasurement), ditas no campo antes de enviar.
  const errosForm = {
    competencia: /^\d{4}-\d{2}$/.test(form.competencia) ? "" : "Informe o mês de competência.",
    valor: formPrevisto>0 ? "" : form.tipo!=="percentual" ? "Informe um valor maior que zero."
      : contratoVigente>0 ? `Informe um percentual acima de ${pct1(prevForm)}, o acumulado anterior.`
      : "Informe o valor do contrato no cadastro da obra para medir por percentual.",
    recebido: !form.recebido || editId || !form.valorRecebido || Number(form.valorRecebido)>0 ? "" : "Informe um valor recebido maior que zero.",
  };
  const erroDe = campo => tentou && errosForm[campo] || undefined;
  // Só o administrador edita o cadastro da obra (Editar obra em Obras).
  const podeInformarContrato = Boolean(navigate) && currentUser?.role==="admin" && podeAcessarAba(currentUser,"obras");
  const informarContrato = () => { sessionContext.setItem("arcd_editar_obra",selObra); navigate("obras",{obraId:selObra}); };
  const acoesNova = <>
    {podeGerarParcelas && <Btn size="sm" v="secondary" onClick={()=>setGerarModal(true)}>Gerar parcelas</Btn>}
    <Btn size="sm" onClick={openNew}><Ic n="plus"/> Nova medição a faturar</Btn>
  </>;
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

      <PageHeader className="workspace-header" title="Medições a faturar" description="Cobranças ao cliente e recebimentos."/>
      {(isD4Restricted(currentUser,D4_ACTION.READ_MEASUREMENT)||!mayRegisterReceipt||!mayReverseReceipt)&&
        <ScopeNote title="Acesso a medições">{isD4Restricted(currentUser,D4_ACTION.READ_MEASUREMENT)
          ?"Seu perfil não pode consultar as parcelas."
          :!mayRegisterReceipt&&!mayReverseReceipt?"Seu perfil pode consultar as parcelas, mas não pode registrar ou estornar recebimentos."
          :mayRegisterReceipt?"Seu perfil não pode estornar recebimentos.":"Seu perfil não pode registrar recebimentos."} Peça ao administrador que confira seu acesso.</ScopeNote>}
      <WorkspaceCommandBar label="Filtros das medições">
      <Sel label="Obra das medições" value={selObra} disabled={Boolean(editing)} onChange={setSelObra} options={data.obras.map(o=>({v:o.id,l:BILLING_LABELS[o.billingType]?`${o.name} · ${BILLING_LABELS[o.billingType]}`:o.name}))}/>
      {medicoes.length>1 && <Sel label="Situação da cobrança" value={situacao} onChange={setSituacao} options={[{v:"",l:"Todas"},{v:"vencida",l:"Vencidas"},{v:"aberta",l:"A vencer ou sem vencimento"},{v:"recebida",l:"Recebidas"}]}/>}
      </WorkspaceCommandBar>
      {/* O seletor acima e o topo são o mesmo controle: trocar um troca o outro. */}
      <WorkScopeNote id="medicoes-escopo" kind="obra" name={obra?.name} source="foco" extra="Trocar aqui também troca a Obra em foco"/>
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
        const semVencimento = (data.medicoes||[]).filter(m=>cobrancaAtiva(m)&&statusRecebimentoMedicao(m)!=='recebida'&&!isFinancialDate(m.dataVencimento)).reduce((s,m)=>s+saldoReceber(m),0);

        return (
<TaskDisclosure summary={`Cobranças próximas e vencidas · Todas as obras disponíveis · ${contar(proximasAll.length,"cobrança","cobranças")}${vencidas.length?`, ${contar(vencidas.length,"vencida","vencidas")}`:""} · Saldo ${fmt(totalPendente)}${semVencimento>0?` · ${fmt(semVencimento)} sem vencimento`:""}`}>
          <ScopeNote title="Escopo da fila">Vencidas ou a vencer em até 7 dias, em todas as obras. O saldo já desconta o que foi recebido.</ScopeNote>
          <div className="mrc-box">
            {proximasAll.map(m=>(
              <div key={m.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",overflowWrap:"anywhere",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                <div>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{m.obraName}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:m.diff<0?C.red:m.diff<=3?C.orange:"var(--arcd-text-secondary)"}}>
                    {m.diff<0?`Venceu há ${contar(Math.abs(m.diff),"dia","dias")}`:m.diff===0?"Vence hoje":`Vence em ${contar(m.diff,"dia","dias")}`}
                    {" · "}{fmtDateFull(m.dataVencimento)}
                    {m.descricao?` · ${m.descricao}`:""}
                  </p>
                </div>
                <div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center",flexWrap:"wrap"}}>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:m.diff<0?C.red:"var(--arcd-text-primary)"}}>Saldo {fmt(saldoReceber(m))}</p>
                  {canManageMeasurement(m) && mayRegisterReceipt && <Button variant="secondary" onClick={()=>openReceipt(m)}>Registrar recebimento</Button>}
                </div>
              </div>
            ))}
          </div>

</TaskDisclosure>
        );
      })()}


      {obra && (<>
        {/* Card da obra com período do contrato */}
        <div className="mrc-box">
          <div style={{borderBottom:`var(--arcd-border-width) solid var(--arcd-border-default)`,padding:"var(--arcd-space-3) var(--arcd-space-4)",display:"flex",flexWrap:"wrap",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
            <div style={{flex:1}}>
              {/* O nome da obra já está no Escopo, logo acima. */}
              <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>
                {[CONTRACT_LABELS[obra.contractType],BILLING_LABELS[obra.billingType],obra.billingType==="mensal_fixo"&&obra.parcelaMensal>0&&`${fmt(obra.parcelaMensal)}/mês`].filter(Boolean).join(" · ")}
              </p>
              {/* Período do contrato */}
              {obra.contractStart && (
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>
                   {fmtDateFull(obra.contractStart)}{obra.contractEnd && ` → ${fmtDateFull(obra.contractEnd)}`}
                  {obra.totalParcelas>0 && ` · ${contar(obra.totalParcelas,"parcela","parcelas")}`}
                </p>
              )}
            </div>
            {canManage && medicoes.length>0 && <div className="flex flex-wrap gap-2">{acoesNova}</div>}
          </div>

          {canManage && obra.billingType==="mensal_fixo" && obra.parcelaMensal>0 && !obra.contractStart && <div style={{padding:"var(--arcd-space-2) var(--arcd-space-4)"}}>
            <ScopeNote title="Gerar parcelas">Para gerar as parcelas do contrato, informe a data de início no cadastro da obra.</ScopeNote>
            {navigate && podeAcessarAba(currentUser,"obras") && <Button variant="secondary" onClick={()=>navigate("obras",{obraId:selObra})}>Abrir obra</Button>}
          </div>}

          {/* Timeline do contrato */}
          {contratoInfo && (
            <div style={{padding:"var(--arcd-space-2) var(--arcd-space-4)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-2)"}}>
                {contar(contratoInfo.mesesDecorridos,"mês decorrido","meses decorridos")}{contratoInfo.total ? ` de ${contratoInfo.total} previstos` : " · total de meses não informado"}
              </p>
              <Barra label="Prazo usado" value={contratoInfo.pctTempo}/>
            </div>
          )}
        </div>

          {/* Indicadores na faixa única; cor só para desvio (cobrança vencida, saldo negativo, acima do contrato). */}
          <dl className="mrc-kpi-strip mrc-kpi-strip--summary" aria-label={`Resumo das medições de ${obra.name}`} aria-describedby="medicoes-escopo">
            {[
              ["Faturado",   fmt(totalPrevisto), pctFaturado>100?"danger":undefined, contratoVigente>0?`${pct1(pctFaturado)} do contrato`:"Cobranças lançadas ao cliente"],
              ["Recebido",   fmt(totalRecebido), pctRecebido>100?"danger":undefined, contratoVigente>0?`${pct1(pctRecebido)} do contrato`:"Recebimentos confirmados"],
              ["Pendente",   fmt(totalPendente), temVencida?"warning":undefined, medicoes.some(m=>active(m)&&entradaEmPreparacao(m))?"Sem contar a entrada em preparação":totalPendente>0?"Faturado ainda não recebido":"Nada a receber"],
              ["Falta receber do contrato", contratoVigente>0?fmt(saldo):"Contrato não informado", contratoVigente>0&&saldo<0?"danger":undefined, contratoVigente>0?`Contrato vigente de ${fmt(contratoVigente)} menos o recebido`:"Informe o valor no cadastro da obra"],
            ].map(([label,value,tone,detail])=>(
              <div key={label} className="mrc-kpi-strip__item" data-tone={tone}>
                <dt className="mrc-kpi__label">{label}</dt>
                <dd className="mrc-kpi__value">{value}</dd>
                <dd className="mrc-kpi__detail">{detail}</dd>
              </div>
            ))}
          </dl>
          {/* Mesmo caminho do Editar obra do detalhe: o cadastro da obra abre já em edição. */}
          {!(contratoVigente>0) && podeInformarContrato && <div><Button variant="secondary" onClick={informarContrato}>Informar valor do contrato</Button></div>}

        {/* Lista de medições */}
        {medicoes.length===0 && <EmptyState title="Nenhuma medição registrada nesta obra."
          description={canManage?"A primeira cobrança ao cliente entra em A receber no Financeiro.":"Quando o Financeiro lançar uma cobrança desta obra, ela aparece aqui."}
          action={canManage && acoesNova}/>}

        {situacao && medicoes.length>0 && !listadas.length && <EmptyState inset title="Nenhuma medição nesta situação" action={<Button variant="secondary" onClick={()=>setSituacao("")}>Ver todas</Button>}/>}
        {pagina.rows.map(m => {
          const mes = compLabel(m.competencia);
          const detalhe = (m.descricao||"").replace(` · ${mes}`,"") || (isFinancialDate(m.dataVencimento)?`vencimento ${financialDateLabel(m.dataVencimento)}`:"");
          const titulo = [mes,detalhe].filter(Boolean).join(" · ");
          const linked = Boolean(linkedBillingId)&&m.id===linkedBillingId&&active(m);
          const prevMeds = medicoes.slice(0,medicoes.indexOf(m)).filter(x=>active(x)&&x.tipo==="percentual");
          const prevPct  = prevMeds.length ? prevMeds[prevMeds.length-1].percentualAcumulado : 0;
          // Status de vencimento
          const diffDias = isFinancialDate(m.dataVencimento) ? (Date.parse(m.dataVencimento)-Date.parse(today()))/86400000 : null;
          const receiptStatus = statusRecebimentoMedicao(m);
          const recebido = totalRecebidoMedicao(m);
          const editable = canManageMeasurement(m);
          const ultimoRecebimento = (m.recebimentos||[]).filter(active).map(r=>r.data).filter(Boolean).sort().at(-1) || m.dataPagamento;
          const statusVenc = !active(m) ? "inativa"
            : entradaEmPreparacao(m) ? "preparacao"
            : receiptStatus === "recebida" ? "pago"
            : diffDias === null ? "sem_data"
            : diffDias < 0 ? "vencido"
            : diffDias <= 3 ? "alerta"
            : "normal";
          const statusColor = {vencido:C.red,alerta:C.orange}[statusVenc]||C.muted;
          const statusLabel = {
            pago:"Recebida", vencido:`Vencida há ${contar(Math.abs(diffDias),"dia","dias")}`,
            alerta:diffDias===0?"Vence hoje":`Vence em ${contar(diffDias,"dia","dias")}`,
            normal:`Vence em ${financialDateLabel(m.dataVencimento)}`,sem_data:"Falta o vencimento",inativa:"Inativa",preparacao:"Entrada em preparação",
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
            <div key={m.id} ref={linked ? billingTarget : undefined} className="mrc-box mrc-box--padded" style={{overflow:"visible"}}>
              <div style={{display:"flex",flexDirection:isMobile?"column":"row",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-3)"}}>
                <div style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}>
                  <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginBottom:"var(--arcd-space-1)"}}>
                    {m.numeroParcela && <span style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-secondary)"}}>#{m.numeroParcela}</span>}
                    <p style={{fontWeight:600,fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)"}}>{titulo}</p>
                    <span style={{
                      fontSize:"var(--arcd-type-label)",fontWeight:600,padding:"var(--arcd-space-half) var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)",
                      background:`${statusColor}18`,color:statusColor,
                    }}>{statusLabel}</span>
                    {m.tipo==="percentual"&&<span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>de {pct1(prevPct)} para {pct1(m.percentualAcumulado)}</span>}
                  </div>
                  {cobrancaAtiva(m) && <p style={{fontSize:"var(--arcd-type-body)",marginBottom:"var(--arcd-space-2)"}}>
                    Saldo a receber <strong>{fmt(saldoReceber(m))}</strong>
                    {recebido>0 && ` de ${fmt(m.valorPrevisto)} · Recebido ${fmt(recebido)}${ultimoRecebimento?` em ${fmtDateFull(ultimoRecebimento)}`:""}`}
                    {receiptStatus==="parcial" && " · Recebimento parcial"}
                    {m.billingDetails?.retencao>0 && ` · Retenção informada ${fmt(m.billingDetails.retencao)}`}
                  </p>}

                  <div className="flex flex-wrap gap-3">
                    {m.valorMOFixo>0&&m.valorMOFixo!==m.valorPrevisto&&<Dado label="Mão de obra fixa">{fmt(m.valorMOFixo)}</Dado>}
                    {m.valorAdminPct>0&&<Dado label={`Administração ${obra?.adminPercentage||0}%`}>{fmt(m.valorAdminPct)}</Dado>}
                    {/* Cobrança ativa já diz valor e recebido na linha do saldo. */}
                    {!cobrancaAtiva(m)&&<>{m.valorPrevisto>0&&<Dado label="Total previsto">{fmt(m.valorPrevisto)}</Dado>}
                    {recebido>0&&<Dado label="Recebido">{fmt(recebido)}</Dado>}</>}
                  </div>

                  {/* Previsão + fechamento do valor de administração (se ainda não calculado) */}
                  {contemAdmin && m.valorAdminPct===0 && m.competencia && statusRecebimentoMedicao(m)!=="recebida" && previsaoAdmin && (
                    <div style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)"}}>
                      <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600,marginBottom:"var(--arcd-space-1)"}}>
                        Previsão de fechamento · administração sobre {ehAdminOnly?"todos os custos":"materiais e terceirizados"}
                      </p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",lineHeight:1.5}}>
                        {ehAdminOnly
                          ? `Custos do período: ${fmt(previsaoAdmin.totalCustos)} (mão de obra, benefícios, materiais, terceirizados, equipamentos e rescisões).`
                          : `Materiais gastos: ${fmt(previsaoAdmin.materialCost)} · Terceirizados: ${fmt(previsaoAdmin.tercCost)}.`}
                      </p>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,marginTop:"var(--arcd-space-1)"}}>
                        {obra?.adminPercentage||0}% de {fmt(previsaoAdmin.base)} = {fmt(previsaoAdmin.valor)}
                      </p>
                      {editable && <Btn size="sm" v="secondary" style={{marginTop:"var(--arcd-space-1)"}} disabled={!(previsaoAdmin.valor>0)} disabledReason="Ainda não há custos lançados neste período para calcular." onClick={()=>fecharAdministracao(m,previsaoAdmin.valor)}>
                        Fechar valor desta competência
                      </Btn>}
                    </div>
                  )}
                </div>

                {editable && <div className="client-billing-actions">
                {statusVenc==="sem_data" && <Button variant="secondary" onClick={()=>openBilling(m)}>Definir vencimento</Button>}
                {mayRegisterReceipt && saldoReceber(m)>0 && <Button variant="secondary" onClick={()=>openReceipt({...m,obraName:obra.name})}>Registrar recebimento</Button>}
                <RecordMore label={`Mais ações da medição de ${titulo}`} className="record-more--end">
                  <Button variant="quiet" onClick={()=>openEdit(m)}>Editar medição</Button>
                  {mayReverseReceipt && totalRecebidoMedicao(m)>0 && <Button variant="quiet" onClick={()=>openReceipt({...m,obraName:obra.name},true)}>Estornar recebimentos</Button>}
                  <Button variant="destructive" onClick={()=>deleteMedicao(m)}>Cancelar medição</Button>
                </RecordMore></div>}
              </div>
              <ClientBillingTrace measurement={m} data={data} user={currentUser} defaultOpen={linked} onEdit={editable ? ()=>openBilling(m) : undefined}/>
            </div>
          );
        })}

        {pagina.pageCount>1 && <RecordListPagination pagination={pagina} label="medições"/>}

        <AditivosContrato obra={obra} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast}/>
      </>)}

      {/* Modal: nova/editar medição */}
      {modal && obra && (
        <Modal title={editId?"Editar medição":"Nova medição a faturar"} onClose={()=>setModal(false)}>
          <div className="flex flex-col gap-3">
            {/* Tipo */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:"var(--arcd-space-1)"}}>
              {[["mensal_fixo","Parcela fixa"],["percentual","% de avanço"],["livre","Valor avulso"]].map(([v,l])=>(
                <Button key={v} variant="secondary" aria-pressed={form.tipo===v} onClick={()=>F("tipo")(v)}>{l}</Button>
              ))}
            </div>

            {/* Competência */}
            <Input label="Mês de competência *" error={erroDe("competencia")} type="month" value={form.competencia} onChange={e=>F("competencia")(e.target.value)}/>

            {/* Fixo */}
            {form.tipo==="mensal_fixo"&&(
              <div style={{background:"var(--arcd-surface-card)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",fontWeight:600,marginBottom:"var(--arcd-space-1)"}}>
                  Parcela mensal fixa
                  {obra.parcelaMensal>0&&<> · {fmt(obra.parcelaMensal)}</>}
                </p>
                <Inp label="Valor da parcela (R$)" error={erroDe("valor")} type="number" value={form.valorPrevisto} onChange={F("valorPrevisto")} placeholder={obra.parcelaMensal>0?String(obra.parcelaMensal):"0,00"}/>
                {!form.valorPrevisto && obra.parcelaMensal>0 && (
                  <Button variant="secondary" onClick={()=>F("valorPrevisto")(String(obra.parcelaMensal))}>Usar parcela configurada ({fmt(obra.parcelaMensal)})</Button>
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
                <Inp label="% acumulado *" error={erroDe("valor")} type="number" value={form.percentualAcumulado} onChange={F("percentualAcumulado")} placeholder="Ex.: 35"/>
                {Number(form.percentualAcumulado)>0 && contratoVigente>0 &&
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Anterior: <strong>{pct1(prevForm)}</strong> · Este período: <strong>+{pct1(Math.max(0,form.percentualAcumulado-prevForm))}</strong></p>}
              </div>
            )}

            {/* Livre */}
            {form.tipo==="livre"&&(
              <Inp label="Valor previsto (R$)" error={erroDe("valor")} type="number" value={form.valorPrevisto} onChange={F("valorPrevisto")} placeholder="0,00"/>
            )}
            {erroDe("valor")&&!["mensal_fixo","percentual","livre"].includes(form.tipo)&&<p role="alert" className="arcd-field__error">Feche o valor da competência antes de salvar.</p>}

            {/* Recebido? */}
            <Checkbox label="Valor já recebido" checked={Boolean(form.recebido)} onChange={event=>F("recebido")(event.target.checked)}/>

            {form.recebido&&(<>
              <Inp label="Valor efetivamente recebido (R$)" error={erroDe("recebido")} type="number" value={form.valorRecebido} onChange={F("valorRecebido")} placeholder={String(formPrevisto||"")}/>
              <Inp label="Data de recebimento" type="date" value={form.dataPagamento} onChange={F("dataPagamento")}/>
            </>)}

            <Inp label="Descrição / observação" value={form.descricao} onChange={F("descricao")} placeholder="Ex.: Medição 3, parcela de março"/>

            {formPrevisto>0&&(
              <p role="status">Valor que será registrado <strong>{fmt(formPrevisto)}</strong></p>
            )}

            <div className="flex gap-2">
              <Btn v="secondary" disabled={measurementCommandPending} onClick={()=>setModal(false)} full>Cancelar</Btn>
              <Btn onClick={saveMedicao} loading={measurementCommandPending&&"Salvando…"} full><Ic n="check"/> Salvar medição</Btn>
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
        const opcao = (v, titulo, sub) => (
          <label style={{display:"flex",alignItems:"flex-start",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",
                         background:"var(--arcd-surface-card)",
                         border:`var(--arcd-border-width) solid ${conciliar.modo===v ? "var(--arcd-action-primary)" : C.border}`,borderRadius:"var(--arcd-radius-control)"}}>
            <input type="radio" name="parcela-vencida" checked={conciliar.modo===v} onChange={()=>setConciliar(c=>({...c,modo:v}))}/>
            <div>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{titulo}</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:1.5}}>{sub}</p>
            </div>
          </label>
        );
        return (
          <Modal title={`Parcela vencida ${conciliar.idx+1} de ${conciliar.fila.length}`} onClose={conciliarFechar}>
            <div className="flex flex-col gap-3">
              <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderLeft:`var(--arcd-border-width) solid ${C.red}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:"var(--arcd-space-2)"}}>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{obra?.name}</p>
                  <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600}}>{fmt(m.valorPrevisto)}</p>
                </div>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:1.5}}>
                  {m.descricao || "Parcela"}<br/>
                  Venceu em <b>{fmtDate(m.dataVencimento)}</b>{diasAtraso>0 && `, há ${contar(diasAtraso,"dia","dias")}`}
                </p>
              </div>

              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>
                Esta parcela já foi paga?
              </p>

              {opcao("vencimento",`Sim, pago em ${fmtDate(m.dataVencimento)}`,"Registra o recebimento na própria data de vencimento do contrato.")}
              {opcao("outra","Pago, mas em outra data","Use quando o dinheiro entrou fora do dia combinado.")}
              {conciliar.modo === "outra" && (
                <Inp label="Data real do pagamento *" type="date" value={conciliar.dataOutra}
                     onChange={v=>setConciliar(c=>({...c,dataOutra:v}))}/>
              )}
              {opcao("aberto","Ainda não foi paga","A parcela continua em aberto e aparece como vencida no painel.")}

              <div className="flex gap-2">
                <Btn v="secondary" onClick={conciliarDecidirDepois} full>{respostasPagas?"Salvar respostas e parar":"Decidir depois"}</Btn>
                <Btn onClick={()=>conciliarAplicar()} loading={measurementCommandPending&&"Registrando…"} full><Ic n="check"/> Confirmar</Btn>
              </div>
              {conciliar.fila.length - conciliar.idx > 1 && (
                <Button variant="quiet" disabled={measurementCommandPending} onClick={conciliarTodasNoVencimento}>Todas as {conciliar.fila.length - conciliar.idx} restantes foram pagas no vencimento</Button>
              )}
            </div>
          </Modal>
        );
      })()}

      {/* Modal: gerar parcelas automáticas */}
      {pagarModal && (
        <Dialog open title={pagarModal.reverse ? "Estornar recebimentos" : "Registrar recebimento"} onOpenChange={()=>!measurementCommandPending&&setPagarModal(null)}>
          <form noValidate onSubmit={confirmarRecebimento} style={{display:"grid",gap:"var(--arcd-space-3)"}}>
            <p><strong>{pagarModal.m.obraName}</strong>{pagarModal.m.descricao && ` · ${pagarModal.m.descricao}`}</p>
            {pagarModal.reverse ? <>
              <p>O estorno reabre o saldo de {fmt(totalRecebidoMedicao(pagarModal.m))} e mantém as baixas no histórico. Se houver vínculo bancário, desfaça-o na Conciliação primeiro.</p>
              <Input label="Motivo do estorno" error={erroEm(errosRecebimento,"motivo")} required value={pagarModal.reason}
                onChange={event=>setPagarModal(value=>({...value,reason:event.target.value}))}/>
            </> : <>
              <p>Saldo atual <strong>{fmt(receiptBalanceCents/100)}</strong></p>
              <Input label="Valor recebido" prefix="R$" error={receiptCents>receiptBalanceCents?errosRecebimento.valor:erroEm(errosRecebimento,"valor")} type="number" inputMode="decimal" required min="0.01" step="0.01"
                max={receiptBalanceCents/100} value={pagarModal.valor}
                onChange={event=>setPagarModal(value=>({...value,valor:event.target.value}))}/>
              <Input label="Data em que o pagamento entrou" error={erroEm(errosRecebimento,"data")} type="date" required value={pagarModal.data}
                onChange={event=>setPagarModal(value=>({...value,data:event.target.value}))}/>
              {canSubmitReceipt && <p role="status">Saldo após a baixa <strong>{fmt((receiptBalanceCents-receiptCents)/100)}</strong></p>}
              <p>Se a entrada já estiver no extrato, vincule-a pela Conciliação para evitar uma baixa duplicada.</p>
            </>}
            <div className="client-billing-actions">
              <Button variant="quiet" disabled={measurementCommandPending} onClick={()=>setPagarModal(null)}>Cancelar</Button>
              <Button type="submit" loading={measurementCommandPending} loadingLabel="Registrando…">
                {pagarModal.reverse ? "Confirmar estorno" : "Confirmar recebimento"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {billingModal && <Dialog open title="Dados da cobrança" onOpenChange={()=>!measurementCommandPending&&setBillingModal(null)}>
        <form noValidate onSubmit={salvarCobranca} style={{display:"grid",gap:"var(--arcd-space-3)"}}>
          <Input label="Referência do documento emitido" placeholder="Número da nota ou fatura" maxLength={120} value={billingModal.documento}
            onChange={event=>setBillingModal(value=>({...value,documento:event.target.value}))}/>
          <Input label="Data de emissão do documento" error={erroEm(errosCobranca,"emissao")} type="date" value={billingModal.emissao}
            onChange={event=>setBillingModal(value=>({...value,emissao:event.target.value}))}/>
          <Input label="Vencimento da parcela" error={erroEm(errosCobranca,"vencimento")} type="date" value={billingModal.vencimento}
            onChange={event=>setBillingModal(value=>({...value,vencimento:event.target.value}))}/>
          <Input label="Retenção informada (R$)" error={erroEm(errosCobranca,"retencao")} type="number" inputMode="decimal" min="0" step="0.01" max={billingModal.m.valorPrevisto}
            value={billingModal.retencao} description="Informe o valor retido que consta no documento. A retenção fica registrada para conferência e segue no saldo até a baixa."
            onChange={event=>setBillingModal(value=>({...value,retencao:event.target.value}))}/>
          <div className="client-billing-actions">
            <Button variant="quiet" disabled={measurementCommandPending} onClick={()=>setBillingModal(null)}>Cancelar</Button>
            <Button type="submit" loading={measurementCommandPending} loadingLabel="Salvando…">Salvar dados da cobrança</Button>
          </div>
        </form>
      </Dialog>}

      {previaParcelas && (
        <Modal title="Gerar parcelas automaticamente" onClose={()=>setGerarModal(false)}>
          <div className="flex flex-col gap-3">
            <div style={{background:"var(--arcd-surface-card)",border:`1.5px solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3) var(--arcd-space-3)"}}>
              <p style={{fontWeight:600,fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-1)"}}>{obra.name}</p>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-1)"}}>
                {[
                  ["Parcela mensal",  fmt(obra.parcelaMensal)],
                  ["Total de parcelas",  obra.totalParcelas||"Quantidade não cadastrada: usando 12"],
                  ["Início",          fmtDateFull(obra.contractStart)],
                  ["Fim previsto",    obra.contractEnd?fmtDateFull(obra.contractEnd):"-"],
                ].map(([l,v])=>(
                  <div key={l}>
                    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600}}>{l}</p>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",marginTop:1}}>{v}</p>
                  </div>
                ))}
              </div>
              <div style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) 0",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
                <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",fontWeight:600}}>
                  Total a gerar: {fmt(previaParcelas.novas.reduce((t,n)=>t+n.valorPrevisto,0))}
                </p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                  {contar(previaParcelas.novas.length,"parcela nova","parcelas novas")}{previaParcelas.mantidas>0&&` · ${contar(previaParcelas.mantidas,"já existe e será mantida","já existem e serão mantidas")}`}
                </p>
              </div>
            </div>

            <Checkbox label="Substituir medições existentes" checked={gerarOpts.sobreescrever} onChange={event=>setGerarOpts({sobreescrever:event.target.checked})}/>

            <div className="flex gap-2">
              <Btn v="secondary" disabled={measurementCommandPending} onClick={()=>setGerarModal(false)} full>Cancelar</Btn>
              <Btn v="primary" loading={measurementCommandPending&&"Gerando…"} disabled={!previaParcelas.novas.length} onClick={gerarParcelasFixas} full>Gerar {contar(previaParcelas.novas.length,"parcela","parcelas")}</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default MedicoesView;
