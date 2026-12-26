// @ts-check
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useBreakpoint } from '../../../hooks/useBreakpoint';
import { thirdPartyMeasurementsForProject, linkStageToTask, thirdPartyProgressByTask } from '../../terceirizados/obra-measurements';
import { thirdPartySpecialty as specInfo } from '../../terceirizados/catalog';
import { OPERATIONAL_COMMAND } from '../../sync/operational-commands';
import { uid, fmt, pct1, obraContextoSalvo, today, fmtDateFull } from '../../../legacy/format.js';
import { C } from '../../../legacy/palette.js';
import { contar, UI_TEXT } from '../../../design-system/copy.js';
import { pedirMotivo } from '../../../design-system/confirmacao.js';
import { formatProgress } from '../progress-presentation.js';
import { EmptyState } from '../../../design-system/patterns/FeedbackState.jsx';
import { SelectControl } from '../../../design-system/primitives/Select.jsx';
import { Btn, Ic, LoadingState, Sel, Inp, Badge, Modal } from '../../../legacy/ui.jsx';
import { useSyncedWorkObra } from '../../../features/workflow/work-context.js';
import { orcamentoDaObra, aplicarRollup, montarTarefas, fundirEvolucao } from '../../planejamento/legacy-engine.js';
import { resumoMedicao } from '../evolution-summary.js';
import { useWorkspaceScroll, useWorkspaceState } from '../../../navigation/workspace-session.jsx';
import { useWorkflow } from '../../../features/workflow/WorkflowNavigation.jsx';
import { podeAcessarAba } from '../../administracao/abas-acesso.js';
import { active } from '../../financeiro/facts.js';
import { useRecordPage } from '../../../design-system/data/useRecordPage.js';
import { rebuildTechnicalMeasurementProjection } from '../projections.js';
import { createBillingFromTechnicalMeasurement } from '../../financeiro/workflows.js';
import { PageHeader } from '../../../design-system/patterns/PageHeader.jsx';
import { ScopeNote } from '../../../design-system/patterns/ScopeNote.jsx';
import { Alert, AlertDescription } from '../../../components/ui/alert';
import { RecordListPagination } from '../../../design-system/data/RecordListPagination.jsx';
import { Button as StandardButton } from '../../../components/ui/button.jsx';
import { ProgressPercentageField } from './ProgressPercentageField.jsx';

const Terceiros = lazy(() => import('../../terceirizados/components/TerceirosView'));

// Contratos de terceirizados por medição desta obra, dentro da aba Medição.
// Mostra o avanço aprovado pelo financeiro e permite vincular cada etapa do
// contrato a um serviço do planejamento; o vínculo vira proposta de avanço no
// boletim técnico (o avanço oficial continua sendo só o boletim aprovado).
/** @param {import("../evolution-contract").ThirdPartyMeasurementProps} props */
export function TerceirosNaMedicao({ data, obraId, tarefas, currentUser, dispatchCommand, showToast, onAbrirTerceiro }) {
  const { isMobile } = useBreakpoint();
  /** @type {import("../evolution-contract").ContractOverview[]} */
  const contratos = useMemo(() => thirdPartyMeasurementsForProject(data, obraId), [data.terceirizados, data.medicoesTerc, obraId]);
  const [salvando, setSalvando] = useState("");
  const podeVincular = ["admin","engenheiro","engenheiro_auditor"].includes(currentUser?.role ?? "") && !!dispatchCommand;
  const tarefasPorId = new Map(tarefas.map(t => [t.id, t]));

  /** @param {string} contratoId @param {string} etapaId @param {string} tarefaId */
  const vincular = async (contratoId, etapaId, tarefaId) => {
    if (!podeVincular || !dispatchCommand || salvando) return;
    setSalvando(`${contratoId}:${etapaId}`);
    try {
      const result = await dispatchCommand(atual => {
        const contrato = (atual.terceirizados || []).find(item => item.id === contratoId);
        return {
          type: OPERATIONAL_COMMAND.THIRD_PARTY_CONTRACT_STAGES_SAVED,
          idempotencyKey: `third-contract-stage-link-${contratoId}-${etapaId}-${uid()}`,
          expectedVersion: Number(contrato?.version || 0),
          actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
          payload: { contractId: contratoId, stages: linkStageToTask(contrato, etapaId, tarefaId) },
        };
      });
      if (!result?.ok) throw new Error(result?.reason || "O servidor não confirmou o vínculo.");
      showToast?.(tarefaId ? "Etapa vinculada ao serviço do planejamento." : "Vínculo da etapa removido.");
    } catch (error) {
      showToast?.(/** @type {Error} */ (error).message || "Não foi possível salvar o vínculo.", "error");
    } finally { setSalvando(""); }
  };

  /** @param {import("react").ReactNode} texto @param {string} tom */
  const chip = (texto, tom) => <span style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: `var(--arcd-${tom}-text)`, background: `var(--arcd-${tom}-surface)`,
    border: `var(--arcd-border-width) solid var(--arcd-${tom}-border)`, borderRadius: "var(--arcd-radius-pill)", padding: "var(--arcd-space-half) var(--arcd-space-2)", whiteSpace: "nowrap" }}>{texto}</span>;

  return (
    <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", overflow: "hidden" }}>
      <div style={{ padding: "var(--arcd-space-3)", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
        <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)", textTransform: "uppercase", letterSpacing: "var(--arcd-letter-spacing-body)" }}>
          Terceirizados desta obra
        </p>
        <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>
          Avanço das etapas contratadas, medido pelo engenheiro e aprovado pelo financeiro
        </p>
      </div>
      {contratos.length === 0 ? (
        <p style={{ padding: "var(--arcd-space-4)", fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", textAlign: "center" }}>
          Nenhum contrato de terceirizado por medição nesta obra.
        </p>
      ) : contratos.map(c => {
        const esp = specInfo(c.especialidade);
        return (
          <div key={c.id} style={{ padding: "var(--arcd-space-3)", borderTop: "var(--arcd-border-width) solid var(--arcd-border-default)", display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{c.nome}</p>
                <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-0)" }}>
                  {esp?.l || c.especialidade} · contrato {fmt(c.valorContrato)} · aprovado {fmt(c.valorAprovado)} · a medir {fmt(c.aMedir)}
                  {c.valorAguardando > 0 && <> · <span style={{ color: "var(--arcd-warning-text)", fontWeight:"var(--arcd-font-weight-semibold)" }}>{fmt(c.valorAguardando)} aguardando aprovação</span></>}
                </p>
              </div>
              <div style={{ textAlign: isMobile ? "left" : "right" }}>
                <p style={{ fontSize: "var(--arcd-type-card-title)", fontWeight:"var(--arcd-font-weight-semibold)" }}>{pct1(c.avancoAprovado)}</p>
                <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)" }}>
                  físico aprovado{c.avancoEnviado > c.avancoAprovado + 0.001 ? ` · ${pct1(c.avancoEnviado)} com os pendentes` : ""}
                </p>
              </div>
            </div>
            {(c.contagem.aguardando + c.contagem.rejeitadas + c.contagem.aPagar + c.contagem.pagas) > 0 && (
              <div style={{ display: "flex", gap: "var(--arcd-space-1)", flexWrap: "wrap" }}>
                {c.contagem.aguardando > 0 && chip(`${c.contagem.aguardando} aguardando aprovação`, "warning")}
                {c.contagem.rejeitadas > 0 && chip(`${contar(c.contagem.rejeitadas,"rejeitada","rejeitadas")}`, "danger")}
                {c.contagem.aPagar > 0 && chip(`${contar(c.contagem.aPagar,"aprovada","aprovadas")} a pagar`, "info")}
                {c.contagem.pagas > 0 && chip(`${contar(c.contagem.pagas,"paga","pagas")}`, "success")}
              </div>
            )}
            {c.etapas.length === 0 ? (
              <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Contrato ainda sem etapas. Abra Ver medições e divida-o em etapas para poder medir.</p>
            ) : (
              <div style={{ border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-radius-control)", overflow: "hidden" }}>
                {c.etapas.map((e, i) => {
                  const vinculada = e.tarefaId ? tarefasPorId.get(e.tarefaId) : null;
                  const orfa = e.tarefaId && !vinculada;
                  return (
                    <div key={e.id} style={{ padding: "var(--arcd-space-2)", borderTop: i ? "var(--arcd-border-width) solid var(--arcd-border-default)" : 0,
                         display: "grid", gridTemplateColumns: isMobile ? "minmax(0,1fr) 70px" : "minmax(0,1.3fr) minmax(170px,1fr) 70px", gap: "var(--arcd-space-2)", alignItems: "center" }}>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{e.nome} <span style={{ fontWeight: "var(--arcd-font-weight-regular)", color: "var(--arcd-text-secondary)" }}>· {fmt(e.valor)}</span></p>
                        <div style={{ marginTop: "var(--arcd-space-1)", height: 5, background: "var(--arcd-border-default)", borderRadius: "var(--arcd-radius-pill)", overflow: "hidden", position: "relative" }}>
                          <div style={{ position: "absolute", inset: 0, width: `${e.pctEnviado}%`, background: "color-mix(in srgb, var(--arcd-warning-text) 40%, transparent)" }} />
                          <div style={{ position: "absolute", inset: 0, width: `${e.pctAprovado}%`, background: e.pctAprovado >= 100 ? "var(--arcd-success-text)" : "var(--arcd-action-primary)" }} />
                        </div>
                      </div>
                      {tarefas.length > 0 ? (
                        <SelectControl aria-label={`Serviço do planejamento para a etapa ${e.nome}`} value={orfa ? "" : e.tarefaId}
                          disabled={!podeVincular || salvando === `${c.id}:${e.id}`}
                          onChange={ev => vincular(c.id, e.id, ev.target.value)}
                          aria-invalid={orfa || undefined}
                          style={{ gridColumn: isMobile ? "1 / -1" : undefined, gridRow: isMobile ? 2 : undefined }}>
                          <option value="">{orfa ? "Serviço removido — vincular de novo" : "Sem vínculo com o planejamento"}</option>
                          {tarefas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                        </SelectControl>
                      ) : <span style={{ gridColumn: isMobile ? "1 / -1" : undefined, gridRow: isMobile ? 2 : undefined, fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Sem serviços no planejamento</span>}
                      <span style={{ gridColumn: isMobile ? 2 : undefined, gridRow: isMobile ? 1 : undefined, fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", textAlign: "right", color: "var(--arcd-text-primary)" }}>
                        {formatProgress(e.pctAprovado)}%
                        {e.pctEnviado > e.pctAprovado && <span style={{ display: "block", fontSize:"var(--arcd-type-caption)", fontWeight: "var(--arcd-font-weight-semibold)", color: "var(--arcd-warning-text)" }}>{formatProgress(e.pctEnviado)}% enviado</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            {tarefas.length === 0 && c.etapas.length > 0 && (
              <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>
                Cadastre os serviços no Planejamento para que estas etapas alimentem o avanço físico e a curva S da obra.
              </p>
            )}
            {onAbrirTerceiro && (
              <div style={{ display: "flex", gap: "var(--arcd-space-1)", justifyContent: "flex-end", flexWrap: "wrap" }}>
                <Btn size="sm" v="secondary" onClick={() => onAbrirTerceiro(c.id, false)}>Ver medições</Btn>
                <Btn size="sm" v="secondary" onClick={() => onAbrirTerceiro(c.id, true)} disabled={!c.etapas.length}><Ic n="plus" /> Nova medição</Btn>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ==============================================================
//  MEDICAO DE EVOLUCAO (aba separada)
//  Mostra o avanco de cada tarefa: o que veio do diario (RDO) e o
//  que e manual. Permite ajustar o progresso manualmente aqui.
// ==============================================================
/** @param {import("../evolution-contract").MeasurementEvolutionProps} props */
export function MedicaoEvolucao({ data, update, showToast, obraIdFixo="", currentUser=null, dispatchCommand=null, onAbrirTerceiro=null, onAbrirPlanejamento=null }) {
  const { navigate } = /** @type {{navigate: ((tabId: string, scope: import('../../../navigation/workflow-navigation-state.js').NavigationScope, options?: import('../../../navigation/workflow-navigation-state.js').NavigationOptions) => void) | null}} */ (useWorkflow());
  const obras = (data.obras || []).filter(o => o.status !== "done");
  const [obraId, setObraId] = useState(()=>obraIdFixo||(obras.some(o=>o.id===obraContextoSalvo())?obraContextoSalvo():(obras[0]?.id||"")));
  useSyncedWorkObra(obraId,setObraId,{allowedIds:obras.map(o=>o.id),fixed:obraIdFixo});
  useWorkspaceScroll("med",obraIdFixo,Boolean(obraId));
  const podeAbrirCobranca = navigate && podeAcessarAba(currentUser,"medicoes")
    && (!currentUser?.obraId || currentUser.obraId === obraId);

  const orc   = orcamentoDaObra(data, obraId);
  const plano = useMemo(() =>
    (data.planos || []).find(p => p.obraId === obraId)
    || { tarefas: [] }, [data.planos, obraId]);

  const tarefas = useMemo(() => {
    const base = aplicarRollup(montarTarefas(plano, orc), orc);
    const services = /** @type {import("../evolution-contract").MeasurementTask[]} */ (fundirEvolucao(base, data.rdos, obraId));
    return services.filter(t => !t.titulo);
  }, [plano, orc, data.rdos, obraId]);

  const resumo = useMemo(() => resumoMedicao(tarefas), [tarefas]);
  // Avanço aprovado dos terceirizados, por serviço vinculado. Só propõe no
  // boletim; o avanço oficial continua saindo do boletim confirmado.
  const avancoTerceiros = useMemo(
    () => thirdPartyProgressByTask(thirdPartyMeasurementsForProject(data, obraId), new Set(tarefas.map(t => t.id))),
    [data.terceirizados, data.medicoesTerc, obraId, tarefas]);
  /** @param {import("../evolution-contract").MeasurementTask} t */
  const propostaBoletim = t => avancoTerceiros.get(t.id)?.pct ?? (t.progresso || 0);

  const [serviceSearch,setServiceSearch]=useWorkspaceState("med","search","",obraIdFixo);
  const visibleServices=tarefas.filter(item=>item.nome.toLocaleLowerCase("pt-BR").includes(serviceSearch.trim().toLocaleLowerCase("pt-BR")));
  const servicesPage=useRecordPage('med',visibleServices,JSON.stringify([obraId,serviceSearch]),obraIdFixo);
  // Boletim em confirmação: o id nasce ao abrir, então repetir o envio não cria outro.
  const [confModal, setConfModal] = useState("");
  const confirmandoRef = useRef(false);
  const [confirmando, setConfirmando] = useState(false);
  const [confPct, setConfPct] = useState(/** @type {Record<string, string>} */ ({}));          // pct confirmado por tarefa
  const [confResp, setConfResp] = useState("");
  const [confObs, setConfObs] = useState("");
  const [confData, setConfData] = useState(today());
  const [fatModal,setFatModal]=useState(/** @type {import("../evolution-contract").TechnicalMeasurement | null} */ (null));
  const [fatForm,setFatForm]=useState({competencia:today().slice(0,7),dataVencimento:""});
  const [billingPending,setBillingPending]=useState(false);
  const [escolherTerceiro, setEscolherTerceiro] = useState(false);
  const [terceiroLocal, setTerceiroLocal] = useState(/** @type {{contratoId: string, novaMedicao: boolean} | null} */ (null));
  /** @type {import("../evolution-contract").ContractOverview[]} */
  const contratosMedicao = thirdPartyMeasurementsForProject(data, obraId);
  /** @param {string} contratoId @param {boolean} novaMedicao */
  const abrirTerceiro = (contratoId, novaMedicao) => {
    setEscolherTerceiro(false);
    if (onAbrirTerceiro) onAbrirTerceiro(contratoId, novaMedicao);
    else setTerceiroLocal({contratoId, novaMedicao});
  };
  const iniciarMedicaoTerceiro = () => {
    if (contratosMedicao.length === 1) {
      const contrato = contratosMedicao[0];
      abrirTerceiro(contrato.id, contrato.etapas.length > 0);
    } else setEscolherTerceiro(true);
  };

  // Medições de obra já confirmadas desta obra, em ordem.
  const medicoesObra = useMemo(() =>
    (data.medicoesObra || []).filter(m => m.obraId === obraId)
      .sort((a, b) => (a.data + a.id).localeCompare(b.data + b.id)),
  [data.medicoesObra, obraId]);

  // Abre o boletim já preenchido com o que o diário indica — o fiscal só
  // confirma ou corrige. É a "confirmação com o diário" pedida: o número do
  // diário entra como proposta, e a divergência aceita fica registrada.
  const abrirConfirmacao = () => {
    if (!tarefas.length) return;
    setConfPct(Object.fromEntries(tarefas.map(t => [t.id, String(propostaBoletim(t))])));
    setConfResp(""); setConfObs(""); setConfData(today());
    setConfModal(uid());
  };

  const tentativaRef = useRef({conteudo:"",chave:""});
  const salvarConfirmacao = async () => {
    if (confirmandoRef.current) return;
    confirmandoRef.current = true; setConfirmando(true);
    try { await enviarConfirmacao(); }
    catch (error) { showToast?.(/** @type {Error} */ (error).message || "Não foi possível confirmar a medição.", "error"); }
    finally { confirmandoRef.current = false; setConfirmando(false); }
  };

  const enviarConfirmacao = async () => {
    const itens = tarefas.map(t => {
      const terceiro = avancoTerceiros.get(t.id);
      return {
        tarefaId: t.id, nome: t.nome,
        pctDiario: t.progresso || 0,
        pctConfirmado: Math.max(0, Math.min(100, Number(confPct[t.id]) || 0)),
        custo: t.custo || 0,
        ...(terceiro ? {
          pctTerceiros: terceiro.pct,
          fontesTerceiros: terceiro.fontes.map(f => ({ contratoId: f.contratoId, etapaId: f.etapaId, pct: f.pct })),
        } : {}),
      };
    });
    const custoTotal = itens.reduce((s, i) => s + i.custo, 0);
    const avancoFisico = custoTotal
      ? itens.reduce((s, i) => s + i.custo * i.pctConfirmado, 0) / custoTotal : 0;
    const medicao = {
      id: confModal, obraId, data: confData, dataMedicao: confData,
      numero: medicoesObra.length + 1,
      responsavel: confResp.trim(), observacao: confObs.trim(),
      itens, avancoFisico,
    };
    // A medição é o fato oficial: ela é confirmada primeiro pelo comando
    // versionado. O reflexo no planejamento é uma projeção operacional, sem
    // alterar diários já concluídos.
    if(dispatchCommand){
      // A mesma confirmação repetida usa a mesma chave; se um campo mudou, é outro comando.
      const conteudo=JSON.stringify([medicao.id,confData,confResp,confObs,confPct]);
      if(tentativaRef.current.conteudo!==conteudo)tentativaRef.current={conteudo,chave:`medicao-criacao-${medicao.id}-${uid()}`};
      const result=await dispatchCommand({type:OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,
        idempotencyKey:tentativaRef.current.chave,expectedVersion:0,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{measurement:medicao}});
      if(!result?.ok){showToast?.(result?.reason||"Não foi possível confirmar a medição.","error");return;}
    }else{
      update(atual => rebuildTechnicalMeasurementProjection({ ...atual, medicoesObra: [...(atual.medicoesObra || []), medicao] }, obraId, new Date().toISOString()));
    }
    setConfModal("");
    showToast?.(`Medição ${medicao.numero} confirmada: ${pct1(avancoFisico)} físico.`);
  };

  /** @param {{status?:string}} m */
  const ativo = m => !["cancelada","cancelado"].includes(m.status||"");
  /** @param {import("../evolution-contract").TechnicalMeasurement} m */
  const removerMedicaoObra = async (m) => {
    if((data.medicoes||[]).some(item=>item.medicaoTecnicaId===m.id&&!["cancelada","cancelado"].includes(item.status))){
      showToast?.("A medição já possui faturamento. Cancele o documento financeiro antes.","error");return;
    }
    const motivo=await pedirMotivo({title:`Cancelar o boletim ${m.numero}?`,confirmLabel:"Cancelar boletim",
      description:`${obras.find(o=>o.id===obraId)?.name||"Obra"} · ${fmtDateFull(m.data)} · ${pct1(m.avancoFisico)} de avanço físico. ${medicoesObra.filter(ativo).length>1?"O avanço oficial volta ao boletim anterior":"Sem outro boletim, o avanço oficial volta a zero"}, e este fica no histórico.`});
    if(!motivo)return;
    const agora=new Date().toISOString();
    if(dispatchCommand){
      const result=await dispatchCommand(atual=>{
        const vigente=(atual.medicoesObra||[]).find(item=>item.id===m.id);
        return {type:OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED,idempotencyKey:`medicao-cancelamento-${m.id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
          payload:{measurementId:m.id,reason:motivo}};
      });
      if(!result?.ok){showToast?.(result?.reason||"Não foi possível cancelar a medição.","error");return;}
    }else {
      update(atual=>rebuildTechnicalMeasurementProjection({ ...atual, medicoesObra: (atual.medicoesObra || []).map(x => x.id!==m.id?x:{
      ...x,status:"cancelada",motivoCancelamento:motivo,canceladaEm:agora,
      canceladaPorId:currentUser?.id||"",canceladaPor:currentUser?.nome||"",
      }) }, obraId, agora));
    }
    showToast?.("Medição cancelada e preservada no histórico.");
  };

  /** @param {import("../evolution-contract").TechnicalMeasurement} m */
  const abrirFaturamento=m=>{
    if((data.medicoes||[]).some(item=>item.medicaoTecnicaId===m.id&&item.status!=="cancelada")){
      showToast?.("Esta medição técnica já foi faturada.","warn");return;
    }
    const preview=createBillingFromTechnicalMeasurement(data,{medicaoTecnicaId:m.id,competencia:String(m.data||today()).slice(0,7)});
    if(!preview.ok){showToast?.(/** @type {string} */ (preview.error),"error");return;}
    setFatForm({competencia:String(m.data||today()).slice(0,7),dataVencimento:""});
    setFatModal(m);
  };
  const faturamentoPreview=useMemo(
    ()=>fatModal?createBillingFromTechnicalMeasurement(data,{medicaoTecnicaId:fatModal.id,competencia:fatForm.competencia}):null,
    [data,fatModal,fatForm.competencia],
  );
  const confirmarFaturamento=async()=>{
    if(!dispatchCommand||billingPending)return;
    setBillingPending(true);
    try{
      const technicalId=fatModal?.id;
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_BILLED,
        idempotencyKey:`client-measurement-billing-${technicalId}-${uid()}`,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{
          id:`fat-${technicalId}`,medicaoTecnicaId:technicalId,
          competencia:fatForm.competencia,dataVencimento:fatForm.dataVencimento,
        },
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o faturamento.");
      const billing=(result.data?.medicoes||[]).find(item=>item.medicaoTecnicaId===technicalId&&item.status!=="cancelada");
      setFatModal(null);
      showToast?.(`Faturamento de ${fmt(billing?.valorPrevisto||0)} gerado a partir da medição técnica.`);
    }catch(error){
      showToast?.(/** @type {Error} */ (error).message||"Não foi possível gerar o faturamento.","error");
    }finally{
      setBillingPending(false);
    }
  };

  // O plano é uma projeção do boletim aprovado. Não há sobrescrita manual do
  // fato técnico: uma correção cria novo boletim e mantém a trilha auditável.
  const ultimoBoletimAtivo = medicoesObra.filter(ativo).at(-1);
  /** @type {[string, string | number, string][]} */
  const indicadores = [
    ["Evolução por valor", resumo.temBaseValor ? pct1(resumo.avancoFisico) : "Sem base de valor", "Ponderada pelo custo dos serviços"],
    ["Serviços", resumo.total, "Cadastrados no Planejamento"],
    ["Medidos pelo diário", resumo.peloDiario, `${contar(resumo.total - resumo.peloDiario,"serviço","serviços")} por outra origem`],
    ["Dias trabalhados", resumo.diasTotais, "Somados nos diários de obra"],
  ];

  if (terceiroLocal) return <div className="measurement-surface">
    <Btn v="secondary" onClick={()=>setTerceiroLocal(null)}>Voltar à medição da obra</Btn>
    <Suspense fallback={<LoadingState label="medição do terceirizado"/>}>
      <Terceiros data={data} update={update} showToast={showToast} obraIdFixo={obraId} currentUser={currentUser}
        dispatchCommand={dispatchCommand} contratoInicial={terceiroLocal} />
    </Suspense>
  </div>;

  if (!obras.length) {
    return <EmptyState title={UI_TEXT.feedback.workUnavailable} description="Cadastre uma obra para medir o avanço físico." />;
  }

  return (
    <div className="measurement-surface" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-box-gap)" }}>
      <PageHeader headingLevel={obraIdFixo?2:1} className="workspace-header" title="Avanço físico" />
      {!obraIdFixo&&obras.some(o=>o.status==="done")&&<Sel label="Obra" value={obraId} onChange={setObraId}
             options={obras.map(o => ({ v: o.id, l: o.name }))} />}
      <ScopeNote title="Orçamento de controle da medição">
        {orc ? `V${orc.versionNumber||1} · ${orc.nome||orc.codigo||"Orçamento sem nome"}. ` : "Sem orçamento de controle ativo. "}
        O avanço oficial da obra vem do boletim aprovado.
      </ScopeNote>

      {/* Resumo */}
      <dl className="mrc-kpi-strip mrc-kpi-strip--summary" aria-label="Resumo da medição">
        {indicadores.map(([label, value, detail]) => <div className="mrc-kpi-strip__item" key={label}>
          <dt className="mrc-kpi__label">{label}</dt><dd className="mrc-kpi__value">{value}</dd><dd className="mrc-kpi__detail">{detail}</dd>
        </div>)}
      </dl>

      {!tarefas.length && (
        <Alert role="status" aria-label="Como iniciar a medição">
          <AlertDescription>
            <div className="flex flex-col gap-3">
              <p><strong>Esta obra ainda não tem serviços no Planejamento.</strong> O boletim de medição precisa deles. Cadastre os serviços no Planejamento e vincule as etapas dos contratos.</p>
              <p>Enquanto isso, você já pode medir as etapas dos contratos de terceirizados.</p>
              <div className="flex flex-wrap gap-2">
                {onAbrirPlanejamento && <Btn size="sm" onClick={()=>onAbrirPlanejamento(obraId)}>Abrir Planejamento</Btn>}
                <Btn size="sm" v="secondary" onClick={iniciarMedicaoTerceiro}>Medir terceirizados</Btn>
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Tabela de evolucao */}
      {tarefas.length>0&&<RecordListPagination pagination={servicesPage} label="serviços"/>}
      <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", overflow: "hidden" }}>
        <div style={{ padding: "var(--arcd-space-3)", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
          {obraIdFixo?<h3 className="arcd-heading-section">Evolução por serviço</h3>:<h2 className="arcd-heading-section">Evolução por serviço</h2>}
          <p className="arcd-body-muted">A evolução por valor pondera o custo dos serviços vinculados. O Planejamento acompanha o avanço pela duração das tarefas.</p>
          {tarefas.length>0&&<div style={{marginTop:"var(--arcd-space-3)"}}><Inp label="Buscar serviço da medição" value={serviceSearch} onChange={setServiceSearch} placeholder="Nome do serviço"/></div>}
        </div>
        {visibleServices.length === 0 ? (
          <p style={{ padding: "var(--arcd-space-5)", fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)", textAlign: "center" }}>
            {serviceSearch?"Nenhum serviço corresponde à busca. Limpe o campo para ver todos.":"Sem serviços no planejamento desta obra."}
          </p>
        ) : servicesPage.rows.map(t => {
          const terceiro = avancoTerceiros.get(t.id);
          return <div key={t.id} style={{ padding: "var(--arcd-space-3)", borderTop: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="brk" style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{t.nome}</p>
                <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-half)", flexWrap: "wrap" }}>
                  <span style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)",
                                 color: "var(--arcd-text-secondary)" }}>
                    {t.origemProgresso === "diario" ? "pelo diário de obra"
                      : t.origemProgresso === "medicao_oficial" ? "medição oficial"
                      : t.origemProgresso === "medicao" ? "ajustado na medição"
                      : "informado no Planejamento"}
                  </span>
                  {t.diasTrabalhados > 0 && (
                    <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>{contar(t.diasTrabalhados,"dia trabalhado","dias trabalhados")}</span>
                  )}
                  {t.custo > 0 && <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>{fmt(t.custo)}</span>}
                  {terceiro && (
                    <span style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-action-primary)" }}
                      title={terceiro.fontes.map(f => `${f.contrato} · ${f.etapa}: ${f.pct}%`).join("\n")}>
                      terceirizado: {formatProgress(terceiro.pct)}% aprovado
                    </span>
                  )}
                </div>
              </div>
              <span style={{ fontSize: "var(--arcd-type-card-title)", fontWeight:"var(--arcd-font-weight-semibold)" }}>{formatProgress(t.progresso)}%</span>
            </div>
            <div style={{ marginTop: "var(--arcd-space-2)", height: 6, background: "var(--arcd-border-default)", borderRadius: "var(--arcd-radius-pill)", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${t.progresso}%`,
                            background: "var(--arcd-action-primary)", borderRadius: "var(--arcd-radius-pill)" }} />
            </div>
          </div>;
        })}
      </div>

      <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", lineHeight: "var(--arcd-line-height-normal)", padding: "var(--arcd-space-0) var(--arcd-space-1)" }}>
        O diário e as medições dos terceirizados sugerem o avanço. O número oficial é o do boletim confirmado;
        para corrigir, confirme um novo boletim.
      </p>

      {/* Boletim de medição: confirma o avanço contra o diário */}
      <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)",
                      padding: "var(--arcd-space-3)", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)", flexWrap: "wrap" }}>
          <div>
            <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)", textTransform: "uppercase", letterSpacing: "var(--arcd-letter-spacing-body)" }}>
              Boletins de medição
            </p>
            <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>
              Registram o avanço físico oficial da obra em cada data
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!tarefas.length&&<p id="medicao-sem-servicos" className="arcd-body-muted">Bloqueado: o boletim precisa dos serviços do Planejamento.</p>}
            {tarefas.length>0&&onAbrirPlanejamento && <Btn size="sm" v="secondary" onClick={()=>onAbrirPlanejamento(obraId)}>Abrir Planejamento</Btn>}
            <Btn size="sm" v={tarefas.length?"primary":"secondary"} onClick={abrirConfirmacao} disabled={!tarefas.length} aria-describedby={tarefas.length?undefined:"medicao-sem-servicos"}>
              <Ic n="check" /> Confirmar medição
            </Btn>
          </div>
        </div>
        {medicoesObra.length === 0 ? (
          <p style={{ padding: "var(--arcd-space-4)", fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", textAlign: "center" }}>
            Nenhuma medição confirmada. O boletim registra o avanço aceito numa data.
          </p>
        ) : (
          [...medicoesObra].reverse().map(m => {
            const divergentes = m.itens.filter(i => Math.abs(i.pctConfirmado - i.pctDiario) > 0.01).length;
            const faturamento=(data.medicoes||[]).find(item=>item.medicaoTecnicaId===m.id&&item.status!=="cancelada");
            const cancelada=m.status==="cancelada";
            return (
              <div key={m.id} style={{ padding: "var(--arcd-space-3)", borderTop: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
                  <div>
                    <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>
                      Medição {m.numero} · {fmtDateFull(m.data)}
                    </p>
                    <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>
                      {m.responsavel ? `${m.responsavel} · ` : ""}{contar(m.itens.length,"serviço","serviços")}
                      {divergentes > 0 && <span style={{ color: "var(--arcd-warning-text)", fontWeight:"var(--arcd-font-weight-semibold)" }}> · {contar(divergentes,"ajustado","ajustados")} em relação ao diário</span>}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontSize: "var(--arcd-type-card-title)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-action-primary)",
                                fontFamily: "var(--arcd-font-sans)" }}>{pct1(m.avancoFisico)}</p>
                    <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)" }}>{cancelada?"não vale para o avanço":"físico confirmado"}</p>
                  </div>
                </div>
                {m.observacao && <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", fontStyle: "italic", marginTop: "var(--arcd-space-1)" }}>"{m.observacao}"</p>}
                <div style={{ display: "flex", justifyContent: "flex-end", gap:"var(--arcd-space-1)", marginTop: "var(--arcd-space-2)" }}>
                  {cancelada ? <Badge color={C.muted}>Cancelada</Badge> : faturamento
                    ? <Badge color={C.green}>Faturada · {fmt(faturamento.valorPrevisto)}</Badge>
                    : <Btn size="sm" v="secondary" onClick={()=>abrirFaturamento(m)}>Gerar faturamento</Btn>}
                  {podeAbrirCobranca&&faturamento?.id&&faturamento.obraId===obraId&&active(faturamento)&&
                    <StandardButton variant="secondary" onClick={()=>navigate("medicoes",{obraId},{
                      action:"open-client-billing",record:{measurementId:faturamento.id},
                    })}>Ver cobrança</StandardButton>}
                  {ultimoBoletimAtivo?.id===m.id&&!faturamento&&<Btn size="sm" v="destructive" onClick={() => removerMedicaoObra(m)}>Cancelar boletim</Btn>}
                </div>
              </div>
            );
          })
        )}
      </div>

      {obraId && <section aria-label="Medição dos terceirizados">
        <TerceirosNaMedicao data={data} obraId={obraId} tarefas={tarefas} currentUser={currentUser}
          dispatchCommand={dispatchCommand} showToast={showToast} onAbrirTerceiro={abrirTerceiro} />
      </section>}

      {escolherTerceiro && <Modal title="Medir terceirizado" panelClass="measurement-entry-modal" onClose={()=>setEscolherTerceiro(false)}>
        <div className="measurement-contract-choices">
          <p>Escolha o contrato para registrar o percentual executado de cada etapa.</p>
          {contratosMedicao.map(contrato=><Btn key={contrato.id} v="secondary" full onClick={()=>abrirTerceiro(contrato.id, contrato.etapas.length > 0)}>
            <span>{contrato.nome}<small style={{display:"block"}}>{contrato.etapas.length ? `${pct1(contrato.avancoAprovado)} aprovado · ${contar(contrato.etapas.length,"etapa","etapas")}` : "Cadastrar etapas antes de medir"}</small></span>
            <Ic n="chevR" />
          </Btn>)}
          {!contratosMedicao.length && <p>Nenhum contrato de terceirizado por medição nesta obra. Cadastre o contrato e suas etapas em RH → Terceiros.</p>}
        </div>
      </Modal>}

      {/* Modal: confirmar medição contra o diário */}
      {confModal && (
        <Modal title={`Confirmar medição ${medicoesObra.length + 1}`} panelClass="measurement-entry-modal" onClose={() => { if (!confirmando) setConfModal(""); }} wide
          footer={<div className="measurement-entry-actions">
            <Btn v="secondary" full disabled={confirmando} onClick={() => setConfModal("")}>Cancelar</Btn>
            <Btn full loading={confirmando&&"Confirmando…"} onClick={salvarConfirmacao}><Ic n="check" /> Confirmar boletim</Btn>
          </div>}>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
            <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", lineHeight: "var(--arcd-line-height-normal)" }}>
              Cada serviço abre com a proposta: o avanço aprovado do terceirizado vinculado, quando
              houver; senão, o do diário. Confirme ou corrija o valor que o fiscal aprova. A
              divergência aceita fica registrada no boletim, e o progresso do cronograma passa a
              ser o confirmado.
            </p>
            <Inp label="Data efetiva da medição" type="date" value={confData} onChange={setConfData}/>
            <div style={{ border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", overflow: "hidden" }}>
              {tarefas.map(t => {
                const conf = Number(confPct[t.id]) || 0;
                const terc = avancoTerceiros.get(t.id);
                const div = Math.round((conf - propostaBoletim(t)) * 100) / 100;
                return (
                  <div key={t.id} className="measurement-entry-row">
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.nome}</p>
                      <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)" }}>
                        {t.origemProgresso === "diario" ? "diário" : "avanço atual"}: {formatProgress(t.progresso || 0)}%
                        {terc && <span style={{ color: "var(--arcd-action-primary)", fontWeight:"var(--arcd-font-weight-semibold)" }}> · terceirizado aprovado: {formatProgress(terc.pct)}%</span>}
                      </p>
                    </div>
                    <ProgressPercentageField label={`Percentual de ${t.nome}`} value={confPct[t.id] ?? ""} previous={propostaBoletim(t)}
                      onChange={(/** @type {string} */ value)=>setConfPct(p=>({...p,[t.id]:value}))} />
                    <span style={{ fontSize:"var(--arcd-type-label)", textAlign: "right", fontWeight:"var(--arcd-font-weight-semibold)",
                                   color: div > 0 ? "var(--arcd-action-primary)" : div < 0 ? "var(--arcd-danger-text)" : "var(--arcd-text-secondary)" }}>
                      {div === 0 ? "confere" : `${div > 0 ? "+" : ""}${div}%`}
                    </span>
                  </div>
                );
              })}
            </div>
            <Inp label="Responsável pela medição" value={confResp} onChange={setConfResp}
                 placeholder="Engenheiro / fiscal" />
            <Inp label="Observação" value={confObs} onChange={setConfObs} multiline
                 placeholder="Ex.: alvenaria do 2º pavimento medida a 60%, pendente verga" />
          </div>
        </Modal>
      )}
      {fatModal&&<Modal title={`Faturar medição técnica ${fatModal.numero}`} onClose={()=>setFatModal(null)}>
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <ScopeNote title="Avanço físico confirmado">{pct1(fatModal.avancoFisico)}</ScopeNote>
          {faturamentoPreview?.ok&&"measurement" in faturamentoPreview&&faturamentoPreview.measurement
            ? <ScopeNote title="Valor a faturar">{fmt(faturamentoPreview.measurement.valorPrevisto)} · conforme o contrato e o avanço ainda não faturado</ScopeNote>
            : <p role="alert">{faturamentoPreview?.error}</p>}
          <Inp label="Competência" type="month" value={fatForm.competencia} onChange={competencia=>setFatForm(form=>({...form,competencia}))}/>
          <Inp label="Vencimento" type="date" value={fatForm.dataVencimento} onChange={dataVencimento=>setFatForm(form=>({...form,dataVencimento}))}/>
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="secondary" disabled={billingPending} full onClick={()=>setFatModal(null)}>Cancelar</Btn><Btn v="primary" disabled={billingPending} full onClick={confirmarFaturamento}>{billingPending?"Gerando...":"Gerar faturamento"}</Btn></div>
        </div>
      </Modal>}
    </div>
  );
}
