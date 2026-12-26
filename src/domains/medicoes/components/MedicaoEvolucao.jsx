// @ts-check
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useBreakpoint } from '../../../hooks/useBreakpoint';
import { thirdPartyMeasurementsForProject, linkStageToTask, thirdPartyProgressByTask } from '../../terceirizados/obra-measurements';
import { thirdPartySpecialty as specInfo } from '../../terceirizados/catalog';
import { OPERATIONAL_COMMAND } from '../../sync/operational-commands';
import { uid, fmt, pct1, obraContextoSalvo, today, fmtDateFull } from '../../../legacy/format.js';
import { C } from '../../../legacy/palette.js';
import { contar, UI_TEXT } from '../../../design-system/copy.js';
import { confirmar, pedirMotivo } from '../../../design-system/confirmacao.js';
import { formatProgress } from '../progress-presentation.js';
import { RecordMore } from '../../../design-system/primitives/RecordMore.jsx';
import { EmptyState } from '../../../design-system/patterns/FeedbackState.jsx';
import { SelectControl } from '../../../design-system/primitives/Select.jsx';
import { Btn, Ic, LoadingState, Inp, Badge, Modal } from '../../../legacy/ui.jsx';
import { useSyncedWorkObra } from '../../../features/workflow/work-context.js';
import { orcamentoDaObra, aplicarRollup, montarTarefas, fundirEvolucao } from '../../planejamento/legacy-engine.js';
import { resumoMedicao } from '../evolution-summary.js';
import { useWorkspaceScroll, useWorkspaceState } from '../../../navigation/workspace-session.jsx';
import { useWorkflow } from '../../../features/workflow/WorkflowNavigation.jsx';
import { podeAcessarAba } from '../../administracao/abas-acesso.js';
import { active } from '../../financeiro/facts.js';
import { useRecordPage } from '../../../design-system/data/useRecordPage.js';
import { createBillingFromTechnicalMeasurement } from '../../financeiro/workflows.js';
import { PageHeader } from '../../../design-system/patterns/PageHeader.jsx';
import { ScopeNote } from '../../../design-system/patterns/ScopeNote.jsx';
import { Alert, AlertDescription } from '../../../components/ui/alert';
import { RecordListPagination } from '../../../design-system/data/RecordListPagination.jsx';
import { Button as StandardButton } from '../../../components/ui/button.jsx';
import { ProgressPercentageField } from './ProgressPercentageField.jsx';

const Terceiros = lazy(() => import('../../terceirizados/components/TerceirosView'));

// Repetir um envio sem resposta usa a mesma chave; conteúdo diferente ou envio concluído pede outra.
function useChaveDeTentativa() {
  const atual = useRef({conteudo:"",chave:""});
  return {
    /** @param {string} prefixo @param {unknown[]} conteudo */
    chave: (prefixo, conteudo) => {
      const texto = JSON.stringify([prefixo, conteudo]);
      if (atual.current.conteudo !== texto) atual.current = {conteudo:texto, chave:`${prefixo}-${uid()}`};
      return atual.current.chave;
    },
    concluir: () => { atual.current = {conteudo:"",chave:""}; },
  };
}

/** @param {{currentUser?: import("../evolution-contract").MeasurementEvolutionProps["currentUser"], obraId: string}} props */
function AbrirTerceiros({ currentUser, obraId }) {
  const { navigate } = /** @type {{navigate: ((tabId: string, scope: {obraId: string}) => void) | null}} */ (useWorkflow());
  return navigate && podeAcessarAba(currentUser, "terc")
    ? <Btn v="secondary" onClick={() => navigate("terc", {obraId})}>Abrir Terceiros</Btn> : null;
}

// Caixa com o mesmo título e a mesma descrição nas três seções da tela.
/** @param {{titulo:string, descricao:string, nivel:2|3, busca?:import("react").ReactNode, children:import("react").ReactNode}} props */
function Secao({ titulo, descricao, nivel, busca, children }) {
  const Titulo = nivel === 3 ? "h3" : "h2";
  return <section aria-label={titulo} style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", overflow: "hidden" }}>
    <div style={{ padding: "var(--arcd-space-3)", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
      <Titulo className="arcd-heading-section">{titulo}</Titulo>
      <p className="arcd-body-muted">{descricao}</p>
      {busca}
    </div>
    {children}
  </section>;
}

// Contratos de terceirizados por medição desta obra, dentro da aba Medição.
// Mostra o avanço aprovado pelo financeiro e permite vincular cada etapa do
// contrato a um serviço do planejamento; o vínculo vira proposta de avanço no
// boletim técnico (o avanço oficial continua sendo só o boletim aprovado).
/** @param {import("../evolution-contract").ThirdPartyMeasurementProps} props */
export function TerceirosNaMedicao({ data, obraId, tarefas, currentUser, dispatchCommand, showToast, onAbrirTerceiro, nivel = 2 }) {
  const { isMobile } = useBreakpoint();
  /** @type {import("../evolution-contract").ContractOverview[]} */
  const contratos = useMemo(() => thirdPartyMeasurementsForProject(data, obraId), [data.terceirizados, data.medicoesTerc, obraId]);
  const [salvando, setSalvando] = useState("");
  const tentativa = useChaveDeTentativa();
  const podeVincular = ["admin","engenheiro","engenheiro_auditor"].includes(currentUser?.role ?? "") && !!dispatchCommand;
  const tarefasPorId = new Map(tarefas.map(t => [t.id, t]));

  /** @param {string} contratoId @param {string} etapaId @param {string} tarefaId */
  const vincular = async (contratoId, etapaId, tarefaId) => {
    if (!podeVincular || !dispatchCommand || salvando) return;
    setSalvando(`${contratoId}:${etapaId}`);
    const idempotencyKey = tentativa.chave(`third-contract-stage-link-${contratoId}-${etapaId}`, [tarefaId]);
    try {
      const result = await dispatchCommand(atual => {
        const contrato = (atual.terceirizados || []).find(item => item.id === contratoId);
        return {
          type: OPERATIONAL_COMMAND.THIRD_PARTY_CONTRACT_STAGES_SAVED,
          idempotencyKey,
          expectedVersion: Number(contrato?.version || 0),
          actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
          payload: { contractId: contratoId, stages: linkStageToTask(contrato, etapaId, tarefaId) },
        };
      });
      if (!result?.ok) throw new Error(result?.reason || "O servidor não confirmou o vínculo.");
      tentativa.concluir();
      showToast?.(tarefaId ? "Etapa vinculada ao serviço do planejamento." : "Vínculo da etapa removido.");
    } catch (error) {
      showToast?.(/** @type {Error} */ (error).message || "Não foi possível salvar o vínculo.", "error");
    } finally { setSalvando(""); }
  };

  /** @param {import("react").ReactNode} texto @param {string} tom */
  const chip = (texto, tom) => <span style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: `var(--arcd-${tom}-text)`, background: `var(--arcd-${tom}-surface)`,
    border: `var(--arcd-border-width) solid var(--arcd-${tom}-border)`, borderRadius: "var(--arcd-radius-pill)", padding: "var(--arcd-space-half) var(--arcd-space-2)", whiteSpace: "nowrap" }}>{texto}</span>;

  return (
    <Secao nivel={nivel} titulo="Terceirizados desta obra" descricao="Avanço das etapas contratadas, medido pelo engenheiro e aprovado pelo financeiro">
      {contratos.length === 0 ? (
        <EmptyState inset title="Nenhum contrato de terceirizado por medição nesta obra" description="Cadastre o contrato e suas etapas em Terceiros."
          action={<AbrirTerceiros currentUser={currentUser} obraId={obraId}/>}/>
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
                  avanço aprovado{c.avancoEnviado > c.avancoAprovado + 0.001 ? ` · ${pct1(c.avancoEnviado)} com os pendentes` : ""}
                </p>
              </div>
            </div>
            {(c.contagem.aguardando + c.contagem.rejeitadas + c.contagem.aPagar + c.contagem.pagas) > 0 && (
              <div style={{ display: "flex", gap: "var(--arcd-space-1)", flexWrap: "wrap" }}>
                {c.contagem.aguardando > 0 && chip(`${c.contagem.aguardando} aguardando aprovação`, "warning")}
                {c.contagem.rejeitadas > 0 && chip(`${contar(c.contagem.rejeitadas,"rejeitada","rejeitadas")}`, "danger")}
                {c.contagem.aPagar > 0 && chip(`${contar(c.contagem.aPagar,"aprovada","aprovadas")} a pagar`, "neutral")}
                {c.contagem.pagas > 0 && chip(`${contar(c.contagem.pagas,"paga","pagas")}`, "success")}
              </div>
            )}
            {c.etapas.length === 0 ? (
              <p id={`sem-etapas-${c.id}`} style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Contrato ainda sem etapas. Abra Ver medições e divida-o em etapas para poder medir.</p>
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
                          <div style={{ position: "absolute", inset: 0, width: `${e.pctAprovado}%`, background: "var(--arcd-text-secondary)" }} />
                        </div>
                      </div>
                      {tarefas.length > 0 ? <div style={{ gridColumn: isMobile ? "1 / -1" : undefined, gridRow: isMobile ? 2 : undefined }}>
                        <span aria-hidden="true" style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)" }}>Serviço do planejamento</span>
                        <SelectControl aria-label={`Serviço do planejamento para a etapa ${e.nome}`} value={orfa ? "" : e.tarefaId}
                          disabled={!podeVincular || salvando === `${c.id}:${e.id}`}
                          onChange={ev => vincular(c.id, e.id, ev.target.value)}
                          aria-invalid={orfa || undefined}>
                          <option value="">{orfa ? "Serviço removido — vincular de novo" : "Sem vínculo com o planejamento"}</option>
                          {tarefas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                        </SelectControl>
                      </div> : <span style={{ gridColumn: isMobile ? "1 / -1" : undefined, gridRow: isMobile ? 2 : undefined, fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Sem serviços no planejamento</span>}
                      <span style={{ gridColumn: isMobile ? 2 : undefined, gridRow: isMobile ? 1 : undefined, fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", textAlign: "right", color: "var(--arcd-text-primary)" }}>
                        {pct1(e.pctAprovado)}
                        {e.pctEnviado > e.pctAprovado && <span style={{ display: "block", fontSize:"var(--arcd-type-caption)", fontWeight: "var(--arcd-font-weight-semibold)", color: "var(--arcd-warning-text)" }}>{pct1(e.pctEnviado)} enviado</span>}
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
                <Btn size="sm" v="secondary" onClick={() => onAbrirTerceiro(c.id, true)} disabled={!c.etapas.length} aria-describedby={c.etapas.length ? undefined : `sem-etapas-${c.id}`}><Ic n="plus" /> Nova medição</Btn>
              </div>
            )}
          </div>
        );
      })}
    </Secao>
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
  // Escolha do contrato: "medir" (registrar o percentual) ou "dividir" (cadastrar as etapas).
  const [escolherTerceiro, setEscolherTerceiro] = useState(/** @type {"" | "medir" | "dividir"} */ (""));
  const [terceiroLocal, setTerceiroLocal] = useState(/** @type {{contratoId: string, novaMedicao: boolean} | null} */ (null));
  /** @type {import("../evolution-contract").ContractOverview[]} */
  const contratosMedicao = thirdPartyMeasurementsForProject(data, obraId);
  /** @param {string} contratoId @param {boolean} novaMedicao */
  const abrirTerceiro = (contratoId, novaMedicao) => {
    setEscolherTerceiro("");
    if (onAbrirTerceiro) onAbrirTerceiro(contratoId, novaMedicao);
    else setTerceiroLocal({contratoId, novaMedicao});
  };
  // Só oferece medir quando há contrato com etapas; sem etapas, a ação é dividir o contrato.
  const contratosComEtapas = contratosMedicao.filter(contrato => contrato.etapas.length > 0);
  const contratosSemEtapas = contratosMedicao.length - contratosComEtapas.length;
  // Um contrato só abre direto (nova medição se tiver etapas); vários pedem a escolha.
  /** @param {"medir" | "dividir"} modo */
  const escolherContrato = modo => {
    const [unico] = contratosMedicao;
    if (contratosMedicao.length === 1) abrirTerceiro(unico.id, unico.etapas.length > 0);
    else setEscolherTerceiro(modo);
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

  const tentativa = useChaveDeTentativa();
  const salvarConfirmacao = async () => {
    if (confirmandoRef.current) return;
    confirmandoRef.current = true;
    try {
      const nomes = emBranco.map(t => t.nome);
      if (nomes.length && !await confirmar({title:`Gravar ${contar(nomes.length,"serviço em branco","serviços em branco")} com 0%?`,confirmLabel:"Gravar com 0%",tone:"danger",
        description:`${nomes.slice(0,8).join(", ")}${nomes.length>8?` e mais ${nomes.length-8}`:""}. No boletim oficial, em branco vale 0% de avanço. Volte e preencha o que já foi executado.`})) return;
      setConfirmando(true);
      await enviarConfirmacao();
    }
    catch (error) { showToast?.(/** @type {Error} */ (error).message || "Não foi possível confirmar o boletim.", "error"); }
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
    if(!dispatchCommand)return;
    const result=await dispatchCommand({type:OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,
      idempotencyKey:tentativa.chave(`medicao-criacao-${medicao.id}`,[confData,confResp,confObs,confPct]),expectedVersion:0,
      actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{measurement:medicao}});
    if(!result?.ok){showToast?.(result?.reason||"Não foi possível confirmar o boletim.","error");return;}
    setConfModal("");
    showToast?.(`Boletim ${medicao.numero} confirmado: ${pct1(avancoFisico)} de avanço físico.`);
  };

  /** @param {{status?:string}} m */
  const ativo = m => !["cancelada","cancelado"].includes(m.status||"");
  /** @param {import("../evolution-contract").TechnicalMeasurement} m */
  const removerMedicaoObra = async (m) => {
    if((data.medicoes||[]).some(item=>item.medicaoTecnicaId===m.id&&!["cancelada","cancelado"].includes(item.status))){
      showToast?.("Este boletim já tem faturamento. Cancele o documento financeiro antes.","error");return;
    }
    const motivo=await pedirMotivo({title:`Cancelar o boletim ${m.numero}?`,confirmLabel:"Cancelar boletim",
      description:`${obras.find(o=>o.id===obraId)?.name||"Obra"} · ${fmtDateFull(m.data)} · ${pct1(m.avancoFisico)} de avanço físico. ${medicoesObra.filter(ativo).length>1?"O avanço oficial volta ao boletim anterior":"Sem outro boletim, o avanço oficial volta a zero"}, e este fica no histórico.`});
    if(!motivo)return;
    if(!dispatchCommand)return;
    const idempotencyKey=tentativa.chave(`medicao-cancelamento-${m.id}`,[motivo]);
    const result=await dispatchCommand(atual=>{
      const vigente=(atual.medicoesObra||[]).find(item=>item.id===m.id);
      return {type:OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED,idempotencyKey,
        expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{measurementId:m.id,reason:motivo}};
    });
    if(!result?.ok){showToast?.(result?.reason||"Não foi possível cancelar o boletim.","error");return;}
    tentativa.concluir();
    showToast?.("Boletim cancelado e preservado no histórico.");
  };

  /** @param {import("../evolution-contract").TechnicalMeasurement} m */
  const abrirFaturamento=m=>{
    if((data.medicoes||[]).some(item=>item.medicaoTecnicaId===m.id&&item.status!=="cancelada")){
      showToast?.("Este boletim já foi faturado.","warn");return;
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
      const idempotencyKey=tentativa.chave(`client-measurement-billing-${technicalId}`,[fatForm]);
      const result=await dispatchCommand(()=>({
        type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_BILLED,
        idempotencyKey,
        actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{
          id:`fat-${technicalId}`,medicaoTecnicaId:technicalId,
          competencia:fatForm.competencia,dataVencimento:fatForm.dataVencimento,
        },
      }));
      if(!result?.ok)throw new Error(result?.reason||"O servidor não confirmou o faturamento.");
      tentativa.concluir();
      const billing=(result.data?.medicoes||[]).find(item=>item.medicaoTecnicaId===technicalId&&item.status!=="cancelada");
      setFatModal(null);
      showToast?.(`Faturamento de ${fmt(billing?.valorPrevisto||0)} gerado a partir do boletim.`);
    }catch(error){
      showToast?.(/** @type {Error} */ (error).message||"Não foi possível gerar o faturamento.","error");
    }finally{
      setBillingPending(false);
    }
  };

  // O plano é uma projeção do boletim aprovado. Não há sobrescrita manual do
  // fato técnico: uma correção cria novo boletim e mantém a trilha auditável.
  const nivel = obraIdFixo ? 3 : 2;
  const emBranco = tarefas.filter(t => String(confPct[t.id] ?? "").trim() === "");
  const ultimoBoletimAtivo = medicoesObra.filter(ativo).at(-1);
  /** @type {[string, string | number, string][]} */
  const indicadores = [
    ["Avanço por valor", resumo.temBaseValor ? pct1(resumo.avancoFisico) : "Sem base de valor", "Ponderada pelo custo dos serviços"],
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
      <PageHeader headingLevel={obraIdFixo?2:1} className="workspace-header" title="Avanço físico" description="O diário e os terceirizados sugerem o avanço; o oficial é o do boletim confirmado."
        secondaryActions={tarefas.length>0&&onAbrirPlanejamento && <Btn v="secondary" onClick={()=>onAbrirPlanejamento(obraId)}>Abrir Planejamento</Btn>}
        primaryAction={<Btn v={tarefas.length?"primary":"secondary"} onClick={abrirConfirmacao} disabled={!tarefas.length} aria-describedby={tarefas.length?undefined:"medicao-sem-servicos"}>
          <Ic n="check" /> Confirmar boletim
        </Btn>} />
      <ScopeNote title="Orçamento de controle da medição">
        {orc ? `V${orc.versionNumber||1} · ${orc.nome||orc.codigo||"Orçamento sem nome"}` : "Sem orçamento de controle ativo"}
      </ScopeNote>

      {/* Resumo */}
      {tarefas.length>0&&<dl className="mrc-kpi-strip mrc-kpi-strip--summary" aria-label="Resumo da medição">
        {indicadores.map(([label, value, detail]) => <div className="mrc-kpi-strip__item" key={label}>
          <dt className="mrc-kpi__label">{label}</dt><dd className="mrc-kpi__value">{value}</dd><dd className="mrc-kpi__detail">{detail}</dd>
        </div>)}
      </dl>}

      {!tarefas.length && (
        <Alert role="status" aria-label="Como iniciar a medição">
          <AlertDescription>
            <div className="flex flex-col gap-3">
              <p id="medicao-sem-servicos"><strong>Esta obra ainda não tem serviços no Planejamento.</strong> Confirmar boletim fica bloqueado: o boletim precisa deles. Cadastre os serviços no Planejamento e vincule as etapas dos contratos.</p>
              {contratosMedicao.length>0&&<p>{contratosComEtapas.length
                ? "Enquanto isso, você já pode medir as etapas dos contratos de terceirizados."
                : `${contar(contratosSemEtapas,"contrato","contratos")} de terceirizado sem etapas: divida em etapas para medir.`}</p>}
              <div className="flex flex-wrap gap-2">
                {onAbrirPlanejamento && <Btn size="sm" onClick={()=>onAbrirPlanejamento(obraId)}>Abrir Planejamento</Btn>}
                {contratosMedicao.length>0&&(contratosComEtapas.length
                  ? <Btn size="sm" v="secondary" onClick={()=>escolherContrato("medir")}>Medir terceirizados</Btn>
                  : <Btn size="sm" v="secondary" onClick={()=>escolherContrato("dividir")}>Dividir em etapas</Btn>)}
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Tabela de evolucao */}
      {tarefas.length>0&&<Secao nivel={nivel} titulo="Avanço por serviço" descricao="O avanço por valor pondera o custo dos serviços vinculados. O Planejamento acompanha o avanço pela duração das tarefas."
        busca={<div style={{marginTop:"var(--arcd-space-3)"}}><Inp label="Buscar serviço da medição" value={serviceSearch} onChange={setServiceSearch} placeholder="Nome do serviço"/>{servicesPage.pageCount>1&&<RecordListPagination pagination={servicesPage} label="serviços"/>}</div>}>
        {visibleServices.length === 0 ? (
          <EmptyState inset title="Nenhum serviço corresponde à busca" action={<Btn v="secondary" onClick={()=>setServiceSearch("")}>Limpar busca</Btn>}/>
        ) : servicesPage.rows.map(t => {
          const terceiro = avancoTerceiros.get(t.id);
          return <div key={t.id} style={{ padding: "var(--arcd-space-3)", borderTop: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="brk" style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{t.nome}</p>
                <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-half)", flexWrap: "wrap" }}>
                  <span style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)",
                                 color: "var(--arcd-text-secondary)" }}>
                    Origem: {t.origemProgresso === "diario" ? "diário de obra"
                      : t.origemProgresso === "medicao_oficial" ? "boletim confirmado"
                      : t.origemProgresso === "medicao" ? "ajuste na medição"
                      : "Planejamento"}
                  </span>
                  {t.diasTrabalhados > 0 && (
                    <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>{contar(t.diasTrabalhados,"dia trabalhado","dias trabalhados")}</span>
                  )}
                  {t.custo > 0 && <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>{fmt(t.custo)}</span>}
                  {terceiro && (
                    <span style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-secondary)" }}
                      title={terceiro.fontes.map(f => `${f.contrato} · ${f.etapa}: ${pct1(f.pct)}`).join("\n")}>
                      terceirizado: {pct1(terceiro.pct)} aprovado
                    </span>
                  )}
                </div>
              </div>
              <span style={{ fontSize: "var(--arcd-type-card-title)", fontWeight:"var(--arcd-font-weight-semibold)" }}>{pct1(t.progresso)}</span>
            </div>
            {t.progresso < 100 && <div style={{ marginTop: "var(--arcd-space-2)", height: 6, background: "var(--arcd-border-default)", borderRadius: "var(--arcd-radius-pill)", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${t.progresso}%`,
                            background: "var(--arcd-text-secondary)", borderRadius: "var(--arcd-radius-pill)" }} />
            </div>}
          </div>;
        })}
      </Secao>}

      {/* Boletim de medição: confirma o avanço contra o diário */}
      {(tarefas.length>0||medicoesObra.length>0)&&<Secao nivel={nivel} titulo="Boletins de medição" descricao="Registram o avanço físico oficial da obra em cada data. Para corrigir, confirme um novo boletim.">
        {medicoesObra.length === 0 ? (
          <EmptyState inset title="Nenhum boletim confirmado" description="Use Confirmar boletim, no topo, para registrar o avanço aceito numa data."/>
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
                      Boletim {m.numero} · {fmtDateFull(m.data)}
                    </p>
                    <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>
                      {m.responsavel ? `${m.responsavel} · ` : ""}{contar(m.itens.length,"serviço","serviços")}
                      {divergentes > 0 && <span style={{ color: "var(--arcd-warning-text)", fontWeight:"var(--arcd-font-weight-semibold)" }}> · {contar(divergentes,"ajustado","ajustados")} em relação ao diário</span>}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontSize: "var(--arcd-type-card-title)", fontWeight:"var(--arcd-font-weight-semibold)" }}>{pct1(m.avancoFisico)}</p>
                    <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)" }}>{cancelada?"não vale para o avanço":"avanço confirmado"}</p>
                  </div>
                </div>
                {m.observacao && <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", fontStyle: "italic", marginTop: "var(--arcd-space-1)" }}>"{m.observacao}"</p>}
                <div style={{ display: "flex", justifyContent: "flex-end", gap:"var(--arcd-space-1)", marginTop: "var(--arcd-space-2)" }}>
                  {cancelada ? <Badge color={C.muted}>Cancelado</Badge> : faturamento
                    ? <Badge color={C.green}>Faturado · {fmt(faturamento.valorPrevisto)}</Badge>
                    : <Btn size="sm" v="secondary" onClick={()=>abrirFaturamento(m)}>Gerar faturamento</Btn>}
                  {podeAbrirCobranca&&faturamento?.id&&faturamento.obraId===obraId&&active(faturamento)&&
                    <StandardButton variant="secondary" onClick={()=>navigate("medicoes",{obraId},{
                      action:"open-client-billing",record:{measurementId:faturamento.id},
                    })}>Ver cobrança</StandardButton>}
                  {ultimoBoletimAtivo?.id===m.id&&!faturamento&&<RecordMore label={`Mais ações do boletim ${m.numero}`}><Btn size="sm" v="destructive" onClick={() => removerMedicaoObra(m)}>Cancelar boletim</Btn></RecordMore>}
                </div>
              </div>
            );
          })
        )}
      </Secao>}

      {obraId && <TerceirosNaMedicao nivel={nivel} data={data} obraId={obraId} tarefas={tarefas} currentUser={currentUser}
          dispatchCommand={dispatchCommand} showToast={showToast} onAbrirTerceiro={abrirTerceiro} />}

      {escolherTerceiro && <Modal title={escolherTerceiro === "dividir" ? "Dividir contrato em etapas" : "Medir terceirizado"} panelClass="measurement-entry-modal" onClose={()=>setEscolherTerceiro("")}>
        <div className="measurement-contract-choices">
          {escolherTerceiro === "medir" && <p>Escolha o contrato para registrar o percentual executado de cada etapa.</p>}
          {contratosMedicao.map(contrato=><Btn key={contrato.id} v="secondary" full onClick={()=>abrirTerceiro(contrato.id, contrato.etapas.length > 0)}>
            <span>{contrato.nome}<small style={{display:"block"}}>{contrato.etapas.length ? `${pct1(contrato.avancoAprovado)} aprovado · ${contar(contrato.etapas.length,"etapa","etapas")}` : "Cadastrar etapas antes de medir"}</small></span>
            <Ic n="chevR" />
          </Btn>)}
        </div>
      </Modal>}

      {/* Modal: confirmar medição contra o diário */}
      {confModal && (
        <Modal title={`Confirmar boletim ${medicoesObra.length + 1}`} panelClass="measurement-entry-modal" onClose={() => { if (!confirmando) setConfModal(""); }} wide
          footer={<div className="measurement-entry-actions">
            <Btn v="secondary" full disabled={confirmando} onClick={() => setConfModal("")}>Cancelar</Btn>
            <Btn full loading={confirmando&&"Confirmando…"} onClick={salvarConfirmacao}><Ic n="check" /> Confirmar boletim</Btn>
          </div>}>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
            <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", lineHeight: "var(--arcd-line-height-normal)" }}>
              Cada serviço abre com o avanço aprovado do terceirizado vinculado ou, sem ele, com o do diário.
              Confirme ou corrija: o cronograma passa a usar o valor confirmado.
            </p>
            <Inp label="Data efetiva da medição" type="date" value={confData} onChange={setConfData}/>
            <div style={{ border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", overflow: "hidden" }}>
              {tarefas.map(t => {
                const conf = Number(confPct[t.id]) || 0, vazio = String(confPct[t.id] ?? "").trim() === "";
                const terc = avancoTerceiros.get(t.id);
                const div = Math.round((conf - propostaBoletim(t)) * 100) / 100;
                return (
                  <div key={t.id} className="measurement-entry-row">
                    <div style={{ minWidth: 0 }}>
                      <p className="brk" style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{t.nome}</p>
                      <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)" }}>
                        {t.origemProgresso === "diario" ? "diário" : "avanço atual"}: {formatProgress(t.progresso || 0)}%
                        {terc && ` · terceirizado aprovado: ${formatProgress(terc.pct)}%`}
                      </p>
                    </div>
                    <ProgressPercentageField label={`Percentual de ${t.nome}`} value={confPct[t.id] ?? ""} previous={propostaBoletim(t)}
                      onChange={(/** @type {string} */ value)=>setConfPct(p=>({...p,[t.id]:value}))} />
                    <span style={{ fontSize:"var(--arcd-type-label)", textAlign: "right", fontWeight:"var(--arcd-font-weight-semibold)",
                                   color: vazio ? "var(--arcd-warning-text)" : div < 0 ? "var(--arcd-danger-text)" : "var(--arcd-text-secondary)" }}>
                      {vazio ? "Em branco: grava 0%" : div === 0 ? "confere" : `${div > 0 ? "+" : ""}${formatProgress(div)}%`}
                    </span>
                  </div>
                );
              })}
            </div>
            <Inp label="Responsável pela medição" value={confResp} onChange={setConfResp}
                 placeholder="Engenheiro / fiscal" />
            <Inp label="Observação" value={confObs} onChange={setConfObs} multiline
                 placeholder="Ex.: alvenaria do 2º pavimento medida a 60%, pendente verga" />
            {emBranco.length > 0 && <p role="status" style={{ color: "var(--arcd-warning-text)" }}>{contar(emBranco.length,"serviço em branco será gravado","serviços em branco serão gravados")} com 0%.</p>}
          </div>
        </Modal>
      )}
      {fatModal&&<Modal title={`Faturar boletim ${fatModal.numero}`} onClose={()=>setFatModal(null)}>
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <ScopeNote title="Avanço físico confirmado">{pct1(fatModal.avancoFisico)}</ScopeNote>
          {faturamentoPreview?.ok&&"measurement" in faturamentoPreview&&faturamentoPreview.measurement
            ? <ScopeNote title="Valor a faturar">{fmt(faturamentoPreview.measurement.valorPrevisto)} · conforme o contrato e o avanço ainda não faturado</ScopeNote>
            : <p role="alert">{faturamentoPreview?.error}</p>}
          <Inp label="Competência" type="month" value={fatForm.competencia} onChange={competencia=>setFatForm(form=>({...form,competencia}))}/>
          <Inp label="Vencimento" type="date" value={fatForm.dataVencimento} onChange={dataVencimento=>setFatForm(form=>({...form,dataVencimento}))}/>
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="secondary" disabled={billingPending} full onClick={()=>setFatModal(null)}>Cancelar</Btn><Btn loading={billingPending&&"Gerando…"} full onClick={confirmarFaturamento}>Gerar faturamento</Btn></div>
        </div>
      </Modal>}
    </div>
  );
}
