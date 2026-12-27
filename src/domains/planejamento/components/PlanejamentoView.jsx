import { contar, contarDecimal } from "../../../design-system/copy.js";
import {confirmar,pedirMotivo} from '../../../design-system/confirmacao.js';
import {EmptyState} from '../../../design-system/patterns/FeedbackState.jsx';
import {RecordMore} from '../../../design-system/primitives/RecordMore.jsx';
import {WorkspaceNavigation} from '../../../design-system/patterns/WorkspaceNavigation.jsx';
import {openReportPreview} from '../../../reports/report-preview.js';
import {useAutomaticSaveReady} from '../../../features/workflow/SaveRecoveryContext.jsx';
import {legacyPlanSyncIssue} from '../legacy-plan-sync.js';
import {canEditPlanning} from '../permissions.js';
import {Alert,AlertDescription} from '../../../components/ui/alert.jsx';
import ApprovedBaselinePanel from './ApprovedBaselinePanel.jsx';
import {ChoiceControl} from '../../../design-system/primitives/ChoiceControl.jsx';
import {Input as StandardInput} from '../../../components/ui/input.jsx';
import {Button as StandardButton} from '../../../components/ui/button.jsx';
import {RecordAction} from '../../../design-system/primitives/RecordAction.jsx';
import PlanningPurchaseNeeds from "./PlanningPurchaseNeeds.jsx";
import {podeAcessarAba} from "../../administracao/abas-acesso.js";
import {DreIntegration,useRememberWorkflowScope,useWorkflow} from "../../../features/workflow/WorkflowNavigation.jsx";
import {selectApprovedTechnicalMeasurements} from "../../medicoes/selectors.js";
import {formatProgress} from "../../medicoes/progress-presentation.js";
import {useWorkspaceState,useWorkspaceScroll} from "../../../navigation/workspace-session.jsx";
import { PageHeader } from "../../../design-system/patterns/PageHeader";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { aplicarCustoApropriado, custoApropriadoPorTarefa, totalMaterialAplicado } from "../cost-allocation";
// ===================================================================
// PlanejamentoView — tela de Planejamento extraída de LegacyApp.jsx
//
// Extraído verbatim (mesmo corpo, mesma lógica) de src/LegacyApp.jsx em
// 2026-08-16, seguindo o mesmo padrão de Terceiros/Orçamento/Conciliação/
// Compras. Inclui os helpers exclusivos que viviam ao redor da função
// (QuestionarioPlanejamento, CurvaSGrafico, MiniFF, ModalTarefa,
// ModalCalendario, ModalMarco) — MiniKpi ficou de fora e continua
// exportado de LegacyApp.jsx por ser usado em vários outros módulos.
// Mesma camada de dados, sem nova migration/RLS. Ver
// docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md, item #5.
// ===================================================================

import { useEffect, useMemo, useRef, useState } from "react";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { Badge, Btn, Divider, Ic, Inp, MiniKpi, Modal, Sel, TabRow } from "../../../legacy/ui.jsx";
import { C } from "../../../legacy/palette.js";
import { ajustarParaDiaUtil, aplicarRollup, caminhoCritico, coberturaItensPlano, compararBaseline, curvaS, custoEtapa, desvioAutomatico, diasCorridos, diasUteis, distribuicaoMensal, ehDiaUtil, fisicoFinanceiro, fisicoFinanceiroMensal, fundirEvolucao, idsSucessoras, janelaPlano, montarCronogramaIA, montarTarefas, ordemEtapasOrcamento, progressoPlano, proximoDiaUtil, resumoPlano, somaDias, somaDiasUteis, sugerirDependenciasPlanejamento } from "../legacy-engine.js";
import { fmt, fmtCompact, fmtDate, fmtDateFull, fmtMesAno, monthName, obraContextoSalvo, pct1, today, uid } from "../../../legacy/format.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { WORKER_TRAINING_TYPES } from "../../seguranca/constants";
import { getPlanningHolidays } from "../../ponto/attendance-engine";
import { applyProgressToCommitment } from "../../producao";
import { getPlanningBudget } from "../../orcamentos/calculations";
import {
  calculateCPM as calculateCanonicalCPM,
  calculateLineOfBalance,
  calculatePPC,
} from "../index.js";
import { compareCpmResults } from "../legacy-canonical-diff.js";
import { numeracaoEap } from "../export-hierarchy.js";
import { dataCurtaComAno, faixasMensais } from "../export-timeline.js";
import { chamarIA } from "../../../api";
import {useSyncedWorkObra} from '../../../features/workflow/work-context.js';
import {Termo} from '../../../design-system/patterns/Termo.jsx';
import { ScopeNote } from "../../../design-system/patterns/ScopeNote.jsx";

// Cores do cronograma impresso: verde/azul/vermelho
// só como estado; "a iniciar" neutro (aço), não o ouro da marca.
const COR_A2 = { concluida:"#24A148", andamento:"#0F62FE", aIniciar:"#8D8D8D", critica:"#DA1E28", etapa:"#393939" };

const nomeCategoria = valor => ({mao_de_obra:"mão de obra",seguranca:"segurança"}[valor]||valor);

const Faixa = ({ label, itens }) => <dl className="mrc-kpi-strip mrc-kpi-strip--summary" aria-label={label}>
  {itens.map(([nome,valor,detalhe,tom]) => <div className="mrc-kpi-strip__item" data-tone={tom||undefined} key={nome.key||nome}>
    <dt className="mrc-kpi__label">{nome}</dt><dd className="mrc-kpi__value">{valor}</dd><dd className="mrc-kpi__detail">{detalhe}</dd>
  </div>)}
</dl>;

export default function Planejamento({ data, update, showToast, obraIdFixo="", currentUser=null, dispatchCommand=null }) {
  const canSavePlan=useAutomaticSaveReady();
  const [syncingBudget,setSyncingBudget]=useState(false);
  const { isDesktop, isMobile, cols } = useBreakpoint();
  const {intent,scopes,navigate}=useWorkflow();
  const useSessionState=(key,initial)=>useWorkspaceState("plan",key,initial,obraIdFixo);
  useWorkspaceScroll("plan",obraIdFixo);

  // O cronograma pode nascer de uma revisão em rascunho. Isso não promove a
  // revisão a baseline nem a libera para DRE, medição ou qualidade.
  const obrasComOrc = (data.obras || []).filter(o =>
    !!getPlanningBudget(data, o.id, (data.planos||[]).find(p=>p.obraId===o.id)).budget
    ||(data.planos||[]).some(p=>p.obraId===o.id));
  const [obraId, setObraId] = useSessionState("obraId",()=>obraIdFixo||scopes.plan?.obraId||(obrasComOrc.some(o=>o.id===obraContextoSalvo())?obraContextoSalvo():(obrasComOrc[0]?.id||"")));
  useSyncedWorkObra(obraId,setObraId,{allowedIds:(data.obras||[]).map(o=>o.id),fixed:obraIdFixo});

  useRememberWorkflowScope(obraIdFixo?"obras":"plan",{obraId});
  useEffect(()=>{
    if(obraIdFixo||intent?.tabId!=="plan"||intent.action==="resume")return;
    const next=intent.scope?.obraId;
    if(next&&obrasComOrc.some(work=>work.id===next)&&(!currentUser?.obraId||next===currentUser.obraId))setObraId(next);
  },[intent?.sequence,obraIdFixo]);

  const [supplyTaskId,setSupplyTaskId]=useWorkspaceState("plan","supplyTaskId","",obraId);
  // Plano da obra (cria um vazio na memoria se ainda nao existe).
  const plano = useMemo(() =>
    (data.planos || []).find(p => p.obraId === obraId)
    || { id: "", obraId, inicio: "", tarefas: [], marcos: [],
         diasSemana: [1,2,3,4,5,6], pularFeriados: true,
         usarFeriadosCadastrados: false, feriados: [] },
    [data.planos, obraId]);
  const planejamentoOrcamento = useMemo(
    () => getPlanningBudget(data, obraId, plano),
    [data, obraId, plano]);
  const orc = planejamentoOrcamento.budget;

  // Calendario de trabalho do plano (dias da semana + feriados).
  const cal = useMemo(() => ({
    diasSemana:   plano.diasSemana   || [1,2,3,4,5,6],
    pularFeriados: plano.pularFeriados !== false,
    feriados:     plano.feriados     || [],
  }), [plano.diasSemana, plano.pularFeriados, plano.feriados]);

  // Tarefas montadas + roll-up dos titulos (mae abrange filhas). A evolucao
  // efetiva e a mesma em todas as telas: vale a alteracao mais recente entre
  // Planejamento, Medicao e Diario de Obra.
  const tarefas = useMemo(() => {
    const base = aplicarRollup(montarTarefas(plano, orc), orc);
    return aplicarRollup(fundirEvolucao(base, data.rdos, obraId), orc);
  }, [plano, orc, data.rdos, obraId]);
  const resumo  = useMemo(() => resumoPlano(tarefas.filter(t=>!t.titulo), orc), [tarefas, orc]);
  const cobertura = useMemo(() => coberturaItensPlano(tarefas, orc), [tarefas, orc]);
  const boletim = selectApprovedTechnicalMeasurements(data, obraId).at(-1);
  const [anoDre,mesDre] = today().split("-").map(Number);
  const janela  = useMemo(() => janelaPlano(tarefas, plano.marcos), [tarefas, plano.marcos]);
  const envioRef = useRef({});
  const [todosCompromissos,setTodosCompromissos] = useState(false);
  const progresso = useMemo(() => progressoPlano(tarefas.filter(t=>!t.titulo)), [tarefas]);

  // Motores novos (todos testados isoladamente).
  const distMensal = useMemo(() => distribuicaoMensal(tarefas, cal), [tarefas, cal]);
  const dadosS     = useMemo(() => curvaS(tarefas, cal), [tarefas, cal]);
  // Material consumido do estoque em cada tarefa (cost-allocation.js):
  // informação ao lado do custo lançado, fora do CPI.
  const tarefasComCusto = useMemo(() => aplicarCustoApropriado(tarefas, custoApropriadoPorTarefa(data.movEstoque, obraId)), [tarefas, data.movEstoque, obraId]);
  const ff         = useMemo(() => fisicoFinanceiro(tarefasComCusto), [tarefasComCusto]);
  const ffMensalPrev = useMemo(() => fisicoFinanceiroMensal(tarefasComCusto, cal, { realizado:false }), [tarefasComCusto, cal]);
  const ffMensalReal = useMemo(() => fisicoFinanceiroMensal(tarefasComCusto, cal, { realizado:true }), [tarefasComCusto, cal]);
  const critico    = useMemo(() => caminhoCritico(tarefas, cal), [tarefas, cal]);
  // A tela histórica continua desenhando o Gantt, mas os indicadores abaixo
  // passam pelo motor puro: a mesma precedência que será usada pela API não
  // pode ser recalculada por uma regra visual paralela.
  const cpmCanonico = useMemo(() => {
    const atividades=tarefas.filter(t=>!t.titulo).map(t=>({
      id:t.id,durationDays:Math.max(1,diasUteis(t.inicio,t.fim,cal)),
    }));
    const dependencias=tarefas.filter(t=>!t.titulo).flatMap(t=>(t.depende||[]).map(fromId=>({fromId,toId:t.id,type:"FS"})));
    try{return calculateCanonicalCPM(atividades,dependencias);}
    catch{return {projectDuration:0,criticalPath:[],activities:[]};}
  }, [tarefas, cal]);
  // Fase 1 da Onda 2 do raio-X (26/08/2026): compara os dois motores em
  // memória, sem gravar nada - só avisa no console quando divergem, para
  // começar a acumular sinal sobre se algum dia é seguro cortar o legado.
  // Um rastro persistente/auditável (mais parecido com o CORE-00X) é um
  // passo maior, deliberadamente adiado até decidir onde gravar isso.
  useEffect(()=>{
    const comparacao=compareCpmResults(critico,cpmCanonico);
    if(comparacao.divergente){
      console.warn(`[planejamento] motor legado x canônico divergem na obra ${obraId}`,comparacao.divergencias);
    }
  },[critico,cpmCanonico,obraId]);
  const ppcSemanal = useMemo(() => calculatePPC((data.weeklyCommitments||[]).filter(item=>String(item.obraId)===String(obraId))), [data.weeklyCommitments, obraId]);
  const linhaBalanco = useMemo(() => calculateLineOfBalance(tarefas.filter(item=>!item.titulo)), [tarefas]);
  const compromissosDaObra = useMemo(() => (data.weeklyCommitments||[])
    .filter(item=>String(item.obraId)===String(obraId)&&item.status!=="cancelado")
    .map(item=>applyProgressToCommitment(item,data.progressRecords||[])), [data.weeklyCommitments, data.progressRecords, obraId]);
  const trabalhadoresDaObra = useMemo(() => {
    const ativos=(data.employees||[]).filter(item=>item.active!==false);
    const vinculados=ativos.filter(item=>String(item.obraId||item.obra||"")===String(obraId));
    return vinculados.length?vinculados:ativos;
  }, [data.employees, obraId]);
  const avancosPorCompromisso = useMemo(() => (data.progressRecords||[]).filter(item=>String(item.obraId)===String(obraId)&&item.commitmentId).reduce((map,item)=>{
    const key=String(item.commitmentId);map.set(key,[...(map.get(key)||[]),item]);return map;
  },new Map()), [data.progressRecords, obraId]);
  const podeConcluirCompromisso=["admin","engenheiro","engenheiro_auditor","planejamento","mestre"].includes(currentUser?.role);
  const compBase   = useMemo(() => compararBaseline(tarefas, plano), [tarefas, plano]);
  // Planejado x realizado automatico: progresso medido vs reta do cronograma.
  const autoCmp    = useMemo(() => desvioAutomatico(tarefas, today()), [tarefas]);
  const situacoes  = useMemo(() => new Map(autoCmp.linhas.map(l => [l.id, l.titulo ? "" : l.situacao])), [autoCmp]);

  // Salva a linha de base: fotografa o cronograma atual. Feito uma vez, quando
  // o plano é aprovado; refazer sobrescreve (com confirmação) e o histórico de
  // desvio passa a contar a partir daí.
  const gravarFotografia = campos => update(atual => ({...atual, planos:(atual.planos || []).map(p =>
    p.obraId === plano.obraId ? { ...p, ...campos } : p)}));
  const salvarBaseline = async () => {
    if (plano.baseline?.length && !await confirmar({title:"Refazer a fotografia de datas?",
      description:`A fotografia de ${fmtDate(plano.baselineData)} será substituída e os desvios passam a contar a partir de hoje.`,confirmLabel:"Refazer fotografia",tone:"danger"})) return;
    const baseline = tarefas.filter(t => !t.titulo).map(t => ({
      tarefaId: t.id, nome: t.nome, inicio: t.inicio, fim: t.fim,
      custo: t.custoReal > 0 ? t.custoReal : (t.custo || 0),
    }));
    const salvo = await gravarFotografia({ baseline, baselineData: today() });
    if (salvo?.ok) showToast?.(`Fotografia salva com ${contar(baseline.length,"tarefa","tarefas")}. Agora dá para comparar o planejado com o realizado.`);
  };

  const limparBaseline = async () => {
    if (!await confirmar({title:"Remover a fotografia de datas?",
      description:`A comparação com as datas de ${fmtDate(plano.baselineData)} deixa de existir.`,confirmLabel:"Remover fotografia",tone:"danger"})) return;
    const salvo = await gravarFotografia({ baseline: [], baselineData: "" });
    if (salvo?.ok) showToast?.("Fotografia de datas removida.");
  };

  const [tarefaModal, setTarefaModal] = useState(null);   // {modo, tarefa}
  const [marcoModal,  setMarcoModal]  = useState(null);
  const [calModal,    setCalModal]    = useState(false);  // config do calendario
  const [iaModal,     setIaModal]     = useState(null);   // orientacao de IA
  const [questModal,  setQuestModal]  = useState(false);  // questionario de planejamento
  const [questPreview, setQuestPreview] = useState(null); // cronograma proposto pela IA
  const [questIA,     setQuestIA]     = useState(null);   // parecer opcional da IA
  const [vincPreview, setVincPreview] = useState(null);   // antecessoras/sucessoras propostas
  const [novoCompromisso, setNovoCompromisso] = useState(null);
  const [novoAvanco, setNovoAvanco] = useState(null);
  const [novaRestricao, setNovaRestricao] = useState(null);
  const [enviando, setEnviando] = useState(false);
  // Formulários de compromisso, avanço e restrição: o erro fica no campo e some quando ele muda.
  const mudar = (set,campo) => valor => set(form=>({...form,[campo]:valor,erros:{...form.erros,[campo]:""}}));
  const acusar = (set,erros) => {
    if(!Object.values(erros).some(Boolean))return false;
    set(form=>({...form,erros}));
    requestAnimationFrame(()=>document.querySelector('.planning-workspace [aria-invalid="true"]')?.focus());
    return true;
  };
  const enviar = async gravar => {if(enviando)return;setEnviando(true);try{await gravar();}finally{setEnviando(false);}};
  const [zoom, setZoom] = useSessionState("zoom","semana");             // dia | semana | mes
  const [abaSalva, setAba]  = useSessionState("aba","curvaS");             // mensal | curvaS | ff | lob | base
  const aba = abaSalva === "gantt" ? "curvaS" : abaSalva; // "gantt" era o padrão antigo e não tem aba
  const [areaSalva, setArea] = useSessionState("area","cronograma"); // cronograma | compromissos | desempenho
  const [detalhes, setDetalhes] = useSessionState("detalhes",false);
  const [datasAlteradas, setDatasAlteradas] = useState(null); // {id, nome, de, para}
  const [ffModo, setFfModo] = useSessionState("ffModo","previsto");       // previsto | realizado (tabela FF mensal)
  const [ffMesesOcultos, setFfMesesOcultos] = useSessionState("ffMesesOcultos",[]); // meses escondidos na tabela FF
  const [planMostrarReal, setPlanMostrarReal] = useSessionState("planMostrarReal",true); // mostrar linha "realizado" sob cada tarefa
  // Colunas visiveis da tabela de tarefas do Gantt. "atividade" e fixa. As
  // demais o usuario liga/desliga - util no celular, onde a largura e curta.
  // No celular as datas começam ocultas: o período vai na linha da atividade,
  // para as barras caberem na tela.
  const [colsCrono, setColsCrono] = useSessionState("colsCrono",{
    inicio:!isMobile, fim:!isMobile, dias:false, custo:false, progresso:false,
    antecessora:false, sucessora:false,
  });
  const [colsCronoAberto, setColsCronoAberto] = useState(false);
  const [exportA2Modal, setExportA2Modal] = useState(false);
  const [exportA2Folhas, setExportA2Folhas] = useState(1);
  const [exportA2Cols, setExportA2Cols] = useState({
    atividade:true, inicio:true, fim:true, dias:true, custo:true,
    progresso:true, antecessora:false, sucessora:false,
  });
  const ganttScrollRef = useRef(null);
  const ganttTopScrollRef = useRef(null);
  const sincronizandoScrollRef = useRef(false);

  // ---- Persistencia: garante um plano na base e aplica mudancas ----
  const salvarPlano = (mut) => update(atual => {
    const lista = atual.planos || [];
    const versao = p => ({
      budgetId: orc?.id || p?.budgetId || "",
      budgetVersionId: orc?.versionId || orc?.id || p?.budgetVersionId || "",
    });
    return {...atual, planos: lista.some(p => p.obraId === obraId)
      ? lista.map(p => p.obraId === obraId ? { ...mut({ ...p }), ...versao(p) } : p)
      : [...lista, { ...mut({ id: uid(), obraId, inicio: today(), tarefas: [], marcos: [] }), ...versao() }]};
  });
  const concluirCompromissoSemanal = async compromisso => {
    if(!dispatchCommand){showToast?.("A conclusão segura de compromissos exige conexão com o servidor.","error");return;}
    const atingiuMeta=compromisso.eligibleForCompletion;
    const nome=compromisso.descricao||"compromisso sem descrição",feito=`${compromisso.quantidadeRealizada||0} de ${compromisso.quantidadePrometida||0} entregue`;
    const motivo=atingiuMeta?"":await pedirMotivo({title:`Encerrar “${nome}” como não concluído?`,description:`${feito}. A meta não foi atingida; o motivo fica no histórico.`,confirmLabel:"Registrar não concluído"});
    if(atingiuMeta?!await confirmar({title:`Concluir “${nome}”?`,description:`${feito}.`,confirmLabel:"Concluir"}):!motivo)return;
    const result=await dispatchCommand(atual=>{
      const vigente=(atual.weeklyCommitments||[]).find(item=>item.id===compromisso.id);
      return {type:OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_COMPLETED,idempotencyKey:`compromisso-semanal-${compromisso.id}-${uid()}`,
        expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{commitmentId:compromisso.id,reason:motivo}};
    });
    if(!result?.ok)showToast?.(result?.reason||"Não foi possível concluir o compromisso.","error");
    else showToast?.(atingiuMeta?"Compromisso concluído com a produção registrada.":"Não cumprimento registrado com motivo.");
  };
  const liberarCompromissoSemanal = async compromisso => {
    if(!dispatchCommand){showToast?.("A liberação segura de restrições exige conexão com o servidor.","error");return;}
    const motivo=await pedirMotivo({title:`Liberar “${compromisso.descricao||"compromisso"}” para execução?`,description:`Restrição: ${compromisso.blockingReason||"não informada"}.`,reasonLabel:"Como a restrição foi resolvida",confirmLabel:"Liberar compromisso",tone:"primary"});
    if(!motivo)return;
    const result=await dispatchCommand(atual=>{
      const vigente=(atual.weeklyCommitments||[]).find(item=>item.id===compromisso.id);
      return {type:OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_RELEASED,idempotencyKey:`compromisso-semanal-liberado-${compromisso.id}-${uid()}`,
        expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",
        payload:{commitmentId:compromisso.id,reason:motivo}};
    });
    if(!result?.ok)showToast?.(result?.reason||"Não foi possível liberar o compromisso.","error");
    else showToast?.("Restrição resolvida e compromisso liberado.");
  };
  // A mesma tentativa reenviada usa o mesmo id e a mesma chave; corrigir o conteúdo
  // na mesma janela troca só a chave, e o servidor recusa o segundo cadastro do mesmo id.
  const chaveDoEnvio = form => {
    const conteudo=JSON.stringify({...form,erros:undefined});
    if(envioRef.current.conteudo!==conteudo)envioRef.current={conteudo,id:form.id,chave:uid()};
    return envioRef.current;
  };
  const abrirNovoCompromisso = () => {
    const primeiraAtividade=tarefas.find(item=>!item.titulo);
    if(!primeiraAtividade){showToast?.("Inclua ao menos uma atividade no cronograma antes de criar um compromisso.","error");return;}
    setNovoCompromisso({id:uid(),descricao:"",activityId:primeiraAtividade.id,quantidadePrometida:"",data:today(),criticalActivity:false,blockingReason:"",requiredTrainings:[]});
  };
  const alternarTreinamentoExigido = key => setNovoCompromisso(form=>({...form,requiredTrainings:(form.requiredTrainings||[]).includes(key)?form.requiredTrainings.filter(item=>item!==key):[...(form.requiredTrainings||[]),key]}));
  const criarCompromissoSemanal = async () => {
    const form=novoCompromisso||{};
    if(acusar(setNovoCompromisso,{activityId:form.activityId?"":"Escolha a atividade.",descricao:String(form.descricao||"").trim()?"":"Descreva o que será entregue.",quantidadePrometida:Number(form.quantidadePrometida)>0?"":"Informe uma meta maior que zero."}))return;
    if(!dispatchCommand){showToast?.("A criação segura de compromissos exige conexão com o servidor.","error");return;}
    const envio=chaveDoEnvio(form);
    const result=await dispatchCommand(()=>({type:OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_CREATED,idempotencyKey:`compromisso-semanal-novo-${envio.chave}`,
      actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{commitment:{id:envio.id,obraId,activityId:form.activityId,descricao:String(form.descricao).trim(),quantidadePrometida:Number(form.quantidadePrometida),data:form.data,criticalActivity:Boolean(form.criticalActivity),blockingReason:String(form.blockingReason||"").trim(),requiredTrainings:Boolean(form.criticalActivity)?(form.requiredTrainings||[]):[]}}}));
    if(!result?.ok){showToast?.(result?.reason||"Não foi possível criar o compromisso.","error");return;}
    envioRef.current={};setNovoCompromisso(null);showToast?.("Compromisso semanal criado.");
  };
  const abrirNovoAvanco = compromisso => setNovoAvanco({id:uid(),commitmentId:compromisso.id,activityId:compromisso.activityId,descricao:compromisso.descricao||"",quantity:"",data:today(),workerIds:[],criticalActivity:Boolean(compromisso.criticalActivity||compromisso.atividadeCritica),requiredTrainings:compromisso.requiredTrainings||[]});
  const alternarTrabalhadorAvanco = employeeId => setNovoAvanco(form=>({...form,erros:{...form.erros,workerIds:""},workerIds:(form.workerIds||[]).includes(employeeId)?form.workerIds.filter(id=>id!==employeeId):[...(form.workerIds||[]),employeeId]}));
  const registrarAvanco = async () => {
    const form=novoAvanco||{};
    const atividade=(data.scheduleActivities||[]).find(item=>String(item.id)===String(form.activityId));
    if(acusar(setNovoAvanco,{quantity:Number(form.quantity)>0?"":"Informe a quantidade executada.",data:/^\d{4}-\d{2}-\d{2}$/.test(String(form.data||""))?"":"Informe a data.",
      workerIds:(atividade?.criticalActivity||atividade?.atividadeCritica||form.criticalActivity)&&!(form.workerIds||[]).length?"Atividade crítica exige a equipe: marque quem trabalhou.":""}))return;
    if(!dispatchCommand){showToast?.("O registro de avanço exige conexão com o servidor.","error");return;}
    const envio=chaveDoEnvio(form);
    const result=await dispatchCommand(()=>({type:OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED,idempotencyKey:`avanco-fisico-${envio.chave}`,
      actorId:currentUser?.id||"",actorName:currentUser?.nome||"",expectedVersion:0,payload:{record:{id:envio.id,obraId,activityId:form.activityId,commitmentId:form.commitmentId,quantity:Number(form.quantity),data:form.data,workerIds:form.workerIds||[],criticalActivity:Boolean(form.criticalActivity),requiredTrainings:form.requiredTrainings||[]}}}));
    if(!result?.ok){showToast?.(result?.reason||"Não foi possível registrar o avanço.","error");return;}
    envioRef.current={};setNovoAvanco(null);showToast?.("Avanço físico registrado.");
  };
  const estornarAvanco = async avanco => {
    if(!dispatchCommand){showToast?.("O estorno de avanço exige conexão com o servidor.","error");return;}
    const motivo=await pedirMotivo({title:`Estornar o avanço de ${Number(avanco.quantity||0).toLocaleString("pt-BR")}?`,description:`Registrado em ${fmtDate(avanco.data)}. Deixa de contar no compromisso e continua no histórico.`,confirmLabel:"Estornar avanço"});
    if(!motivo)return;
    const result=await dispatchCommand(atual=>{
      const vigente=(atual.progressRecords||[]).find(item=>item.id===avanco.id);
      return {type:OPERATIONAL_COMMAND.PROGRESS_RECORD_CANCELLED,idempotencyKey:`avanco-fisico-estorno-${avanco.id}-${uid()}`,
        expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{recordId:avanco.id,reason:motivo}};
    });
    if(!result?.ok)showToast?.(result?.reason||"Não foi possível estornar o avanço.","error");
    else showToast?.("Avanço estornado e preservado no histórico.");
  };
  const lookaheadsDaObra=(data.lookaheadWindows||[]).filter(item=>String(item.obraId)===String(obraId));
  const criarLookahead=async()=>{
    if(!dispatchCommand){showToast?.("O plano das próximas semanas exige conexão com o servidor.","error");return;}
    const pacotes=tarefas.filter(item=>!item.titulo).slice(0,80).map(item=>({id:item.id,descricao:item.nome||"Atividade"}));
    if(!pacotes.length){showToast?.("Inclua atividades no cronograma antes de planejar as próximas semanas.","error");return;}
    const result=await dispatchCommand(()=>({type:OPERATIONAL_COMMAND.LOOKAHEAD_CREATED,idempotencyKey:`lookahead-${uid()}`,expectedVersion:0,actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{lookahead:{id:uid(),obraId,semanaInicio:today(),semanaFim:today(),horizonteSemanas:4,pacotes}}}));
    if(!result?.ok)showToast?.(result?.reason||"Não foi possível criar o plano das próximas semanas.","error");else showToast?.("Próximas 4 semanas criadas a partir das atividades do cronograma.");
  };
  const adicionarRestricao=async()=>{
    const form=novaRestricao||{};if(acusar(setNovaRestricao,{pacoteId:form.pacoteId?"":"Escolha o pacote.",descricao:String(form.descricao||"").trim()?"":"Descreva a restrição."}))return;
    const envio=chaveDoEnvio(form);
    const result=await dispatchCommand(atual=>{const vigente=(atual.lookaheadWindows||[]).find(item=>item.id===form.lookaheadId);return {type:OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_ADDED,idempotencyKey:`restricao-lookahead-${envio.chave}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{lookaheadId:form.lookaheadId,constraint:{id:envio.id,obraId,pacoteId:form.pacoteId,categoria:form.categoria||"outro",descricao:String(form.descricao).trim(),bloqueante:true,dataIdentificacao:today(),dataNecessidade:form.dataNecessidade||today()}}};});
    if(!result?.ok)showToast?.(result?.reason||"Não foi possível registrar a restrição.","error");else{envioRef.current={};setNovaRestricao(null);showToast?.("Restrição registrada.");}
  };
  const liberarRestricao=async(lookahead,restricao)=>{
    const evidencia=await pedirMotivo({title:`Liberar a restrição “${restricao.descricao}”?`,reasonLabel:"Evidência (documento, foto ou protocolo)",confirmLabel:"Liberar restrição",tone:"primary"});if(!evidencia)return;
    const result=await dispatchCommand(atual=>{const vigente=(atual.lookaheadWindows||[]).find(item=>item.id===lookahead.id);return {type:OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_RELEASED,idempotencyKey:`liberar-restricao-${restricao.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{lookaheadId:lookahead.id,constraintId:restricao.id,evidenceIds:[evidencia]}};});
    if(!result?.ok)showToast?.(result?.reason||"Não foi possível liberar a restrição.","error");else showToast?.("Restrição liberada com evidência.");
  };

  const upsertTarefa = (t) => salvarPlano(p => {
    const existe = (p.tarefas || []).some(x => x.id === t.id);
    p.tarefas = existe
      ? p.tarefas.map(x => x.id === t.id ? { ...x, ...t } : x)
      : [...(p.tarefas || []), { ...t, id: t.id || uid() }];
    return p;
  });
  const removerTarefa = (id) => salvarPlano(p => {
    p.tarefas = (p.tarefas || []).filter(x => x.id !== id)
      .map(x => ({...x, depende:(x.depende || []).filter(d => d !== id)}));
    return p;
  });

  // Salva a tarefa e os dois lados do vinculo. Sucessora nao e um campo
  // duplicado: ela e materializada como antecessora nas outras tarefas.
  const salvarTarefaEVinculos = (t) => {
    const sucessoras = Array.isArray(t.sucessoras) ? t.sucessoras : [];
    const { sucessoras:_, progresso:progressoIgnorado, ...dados } = t;
    return update(atual => ({ ...atual, planos: (atual.planos || []).map(p => {
      if (p.obraId !== obraId) return p;
      return { ...p, tarefas: (p.tarefas || []).map(x => {
        if (x.id === dados.id) return {...x,...dados,depende:[...new Set(dados.depende || [])]};
        const deps = (x.depende || []).filter(d => d !== dados.id);
        if (sucessoras.includes(x.id)) deps.push(dados.id);
        return {...x,depende:[...new Set(deps)]};
      }) };
    }) }));
  };

  // Guarda as datas anteriores para o "Desfazer" acima do cronograma. Ele só
  // aparece enquanto a tarefa continua com as datas desta alteração.
  const alterarDatas = (t, para) => {
    const de = Object.fromEntries(Object.keys(para).map(campo => [campo, t[campo]]));
    if (Object.keys(para).every(campo => para[campo] === de[campo])) return;
    setDatasAlteradas({ id:t.id, nome:t.nome, de, para });
    upsertTarefa({ id:t.id, ...para });
  };
  const podeDesfazerDatas = datasAlteradas && tarefas.some(t => t.id === datasAlteradas.id
    && Object.entries(datasAlteradas.para).every(([campo, valor]) => t[campo] === valor));

  // Edicao direta das colunas do Gantt. Alterar o inicio preserva a duracao;
  // alterar os dias recalcula o fim no calendario de trabalho.
  const atualizarTarefaNaLinha = (t, campo, valor) => {
    if (t.titulo) return;
    const duracaoAtual = Math.max(1, diasUteis(t.inicio, t.fim, cal));
    if (campo === "inicio") {
      const inicio = ajustarParaDiaUtil(valor, cal, 1);
      if (!inicio) return;
      alterarDatas(t,{inicio,fim:somaDiasUteis(inicio,duracaoAtual,cal)});
    } else if (campo === "fim") {
      const fim = ajustarParaDiaUtil(valor, cal, -1);
      if (!fim || fim < t.inicio) { showToast?.("A data final não pode ser anterior ao início.","error"); return; }
      alterarDatas(t,{fim});
    } else if (campo === "dias") {
      const n = Math.max(1, Math.min(3660, Math.round(Number(valor)||1)));
      alterarDatas(t,{fim:somaDiasUteis(t.inicio,n,cal)});
    } else if (campo === "progresso") {
      showToast?.("O avanço físico é confirmado somente no boletim de medição.", "warn");
    }
  };
  const upsertMarco = (m) => salvarPlano(p => {
    const existe = (p.marcos || []).some(x => x.id === m.id);
    p.marcos = existe
      ? p.marcos.map(x => x.id === m.id ? { ...x, ...m } : x)
      : [...(p.marcos || []), m];
    return p;
  });
  const removerMarco = (id) => salvarPlano(p => {
    p.marcos = (p.marcos || []).filter(x => x.id !== id);
    return p;
  });
  const salvarCalendario = (novoCal) => salvarPlano(p => {
    p.diasSemana = novoCal.diasSemana;
    p.pularFeriados = novoCal.pularFeriados;
    p.feriados = novoCal.feriados;
    if (novoCal.usarFeriadosCadastrados !== undefined) {
      p.usarFeriadosCadastrados = !!novoCal.usarFeriadosCadastrados;
    }
    return p;
  });

  // Opening the plan only detects outdated budget links. Applying them is explicit.
  const syncIssue=legacyPlanSyncIssue(data,obraId,plano,orc,planejamentoOrcamento.source);
  const budgetOrder=useMemo(()=>orc?ordemEtapasOrcamento(orc):[],[orc]);
  const currentTasks=plano.tarefas||[];
  const linkedTasks=currentTasks.filter(task=>budgetOrder.includes(task.etapaId));
  const needsBudgetSync=!syncIssue&&obraId&&budgetOrder.length>0&&(
    plano.budgetId!==orc.id||plano.budgetVersionId!==(orc.versionId||orc.id)
    ||linkedTasks.length!==budgetOrder.length
    ||linkedTasks.some((task,index)=>task.etapaId!==budgetOrder[index])
  );
  const etapasNovas=budgetOrder.filter(id=>!linkedTasks.some(task=>task.etapaId===id)).length;
  const canSyncBudget=canEditPlanning(currentUser?.role)&&(!currentUser?.obraId||currentUser.obraId===obraId);
  const syncBudget=async()=>{
    if(!needsBudgetSync||!canSyncBudget||!canSavePlan||syncingBudget)return;
    const avulsas=currentTasks.filter(t=>!t.etapaId);
    const orfas=currentTasks.filter(t=>t.etapaId&&!budgetOrder.includes(t.etapaId));

    const porEtapa = new Map(linkedTasks.map(t => [t.etapaId, t]));
    let cursor = plano.inicio || today();
    const sincronizadas = budgetOrder.map(etapaId => {
      const existente = porEtapa.get(etapaId);
      if (existente) { cursor = existente.fim ? proximoDiaUtil(existente.fim, cal) : cursor; return existente; }
      const etapa = (orc.etapas||[]).find(e => e.id === etapaId);
      const inicio = cursor;
      const fim = somaDiasUteis(inicio, 5, cal);
      cursor = proximoDiaUtil(fim, cal);
      return { id:uid(), etapaId, nome:etapa?.nome||"Etapa", inicio, fim, progresso:0 };
    });
    const planoNovo = {
      ...plano,
      id:plano.id||uid(),
      obraId,
      budgetId:orc.id,
      budgetVersionId:orc.versionId||orc.id,
      inicio:plano.inicio||today(),
      // Uma etapa removida ou renumerada no orçamento não apaga o trabalho
      // já planejado. Ela permanece visível como órfã até o operador ajustar.
      tarefas:[...sincronizadas,...orfas,...avulsas],
    };
    setSyncingBudget(true);
    try{
      const saved=await update(current=>{
        const plans=current.planos||[];
        const next=plans.some(p=>p.obraId===obraId)?plans.map(p=>p.obraId===obraId?planoNovo:p):[...plans,planoNovo];
        return {...current,planos:next};
      });
      if(saved?.ok)showToast("Cronograma atualizado com as etapas do orçamento.");
    }catch(error){
      showToast(error.message||"Não foi possível atualizar o cronograma.","error");
    }finally{
      setSyncingBudget(false);
    }
  };
  // Pede a IA orientacao sobre datas e paralelismos, sem autorizar mudanca na ordem.
  const [iaCarregando, setIaCarregando] = useState(false);
  const pedirOrientacaoIA = async () => {
    setIaCarregando(true);
    try {
      const lista = tarefas.filter(t => !t.titulo).map(t => {
        const ant = (t.depende || []).map(id=>tarefas.find(x=>x.id===id)?.nome).filter(Boolean);
        return `${t.nome}: ${t.inicio} a ${t.fim} (${diasUteis(t.inicio,t.fim,cal)} dias de trabalho); `+
          `antecessora(s): ${ant.join(", ") || "nenhuma"}`;
      });
      const diasTrabalho = (cal.diasSemana || []).map(d => ["dom","seg","ter","qua","qui","sex","sab"][d]).join(", ");
      const feriadosJanela = (cal.feriados || []).filter(f => !janela.ini || (f.data >= janela.ini && f.data <= janela.fim));
      const prompt = `Voce e engenheiro civil planejador. A ordem abaixo veio do orcamento e e IMUTAVEL. `
        + `Nao reordene, renomeie, inclua ou exclua servicos. Analise apenas duracoes, datas, folgas, `
        + `antecessoras, sucessoras, paralelismos possiveis e riscos segundo boas praticas de engenharia. `
        + `Calendario obrigatorio: dias trabalhados ${diasTrabalho}; `
        + `${cal.pularFeriados ? `${contar(feriadosJanela.length,"feriado","feriados")} nao trabalhado(s)` : "feriados considerados dias normais"}. `
        + `Nao sugira datas em dias nao trabalhados. Servicos na ordem oficial:\n`
        + `${lista.map((n,i)=>`${i+1}. ${n}`).join("\n")}\n\n`
        + `Responda em portugues e mantenha exatamente a numeracao recebida.`;
      const j = await chamarIA({ modulo:"planejamento", prompt, contexto:{obra:(data.obras||[]).find(o=>o.id===obraId)?.name||"",orcamento:orc?.nome||"",progresso,desvio:autoCmp} });
      if (!j.ok) throw new Error(j.error || `IA respondeu ${j.status}`);
      setIaModal({ texto: j.reply || j.text || j.message || "Sem resposta da IA." });
    } catch (e) {
      setIaModal({ texto: "Não foi possível falar com a IA agora. Tente novamente." });
    } finally {
      setIaCarregando(false);
    }
  };

  // Gera o cronograma proposto a partir das respostas do questionario.
  // Analise LOCAL: monta as datas na hora, sem depender de rede.
  const gerarCronogramaDoQuestionario = (respostas) => {
    const inicio = respostas.inicio || today();
    const fim = somaDias(inicio, Math.max(1, Math.round(Number(respostas.prazoMeses || 1) * 30)) - 1);
    const anoIni = Number(inicio.slice(0,4)), anoFim = Number(fim.slice(0,4));
    const anos = Array.from({length: Math.max(1, anoFim - anoIni + 1)}, (_,i) => anoIni + i);
    const usarFeriados = respostas.usarFeriados === "sim";
    const calendarioPerguntado = {
      ...cal,
      pularFeriados: usarFeriados,
      feriados: usarFeriados ? getPlanningHolidays(data, anos) : [],
    };
    const proposta = montarCronogramaIA(orc, respostas, calendarioPerguntado);
    setQuestPreview({ respostas, ...proposta });
    setQuestModal(false);
  };

  // Aplica datas/duracoes e os vinculos tecnicos. IDs, ordem, nomes, custos e
  // progresso continuam sendo os do orcamento/plano.
  const aplicarCronogramaProposto = async () => {
    if (!questPreview) return;
    const salvo = await salvarPlano(p => {
      const atuais = new Map((p.tarefas||[]).filter(t=>t.etapaId).map(t=>[t.etapaId,t]));
      const avulsas = (p.tarefas||[]).filter(t=>!t.etapaId);
      p.inicio = questPreview.resumo.inicio;
      p.diasSemana = questPreview.diasSemana;
      p.pularFeriados = questPreview.calendario?.pularFeriados !== false;
      p.feriados = questPreview.calendario?.feriados || [];
      p.usarFeriadosCadastrados = questPreview.respostas?.usarFeriados === "sim";
      const tarefasBase = [
        ...questPreview.tarefas.map(t => {
          const existente = atuais.get(t.etapaId);
          return existente ? {...existente,inicio:t.inicio,fim:t.fim}
            : {id:uid(),etapaId:t.etapaId,nome:t.nome,inicio:t.inicio,fim:t.fim,progresso:0};
        }),
        ...avulsas,
      ];
      const deps = sugerirDependenciasPlanejamento(
        tarefasBase, orc, questPreview.respostas?.paralelo === "sim");
      p.tarefas = tarefasBase.map(t => ({...t,depende:deps[t.id] || []}));
      return p;
    });
    if (!salvo?.ok) return;
    setQuestPreview(null);
    showToast?.("Cronograma preenchido pela IA. Ajuste o que precisar nas barras ou nas datas.");
  };

  // Analisa apenas os vinculos do cronograma atual e abre uma previa. Nenhuma
  // dependencia e gravada sem confirmacao do operador.
  const analisarVinculosIA = () => {
    const dependencias = sugerirDependenciasPlanejamento(tarefas, orc, true);
    const datas = {};
    tarefas.forEach(t => {
      if (t.titulo) { datas[t.id]={inicio:t.inicio,fim:t.fim,alterada:false}; return; }
      const inicioAtual = t.inicio || plano.inicio || today();
      const duracao = Math.max(1,diasUteis(inicioAtual,t.fim||inicioAtual,cal));
      const finsAntecessoras = (dependencias[t.id] || [])
        .map(id => datas[id]?.fim || tarefas.find(x=>x.id===id)?.fim).filter(Boolean);
      const inicioMinimo = finsAntecessoras.length
        ? proximoDiaUtil(finsAntecessoras.sort().slice(-1)[0],cal) : inicioAtual;
      const inicio = inicioAtual >= inicioMinimo ? inicioAtual : inicioMinimo;
      const fim = inicio === t.inicio && t.fim ? t.fim : somaDiasUteis(inicio,duracao,cal);
      datas[t.id]={inicio,fim,alterada:inicio!==t.inicio||fim!==t.fim};
    });
    const linhas = tarefas.filter(t => !t.titulo).map(t => ({
      id:t.id, nome:t.nome,
      antecessoras:(dependencias[t.id] || []).map(id => tarefas.find(x=>x.id===id)?.nome).filter(Boolean),
      sucessoras:tarefas.filter(x => (dependencias[x.id] || []).includes(t.id)).map(x=>x.nome),
      ...datas[t.id],
    }));
    setVincPreview({dependencias,datas,linhas});
  };

  const aplicarVinculosIA = async () => {
    if (!vincPreview) return;
    const salvo = await salvarPlano(p => {
      p.tarefas = (p.tarefas || []).map(t => {
        const d = vincPreview.datas?.[t.id];
        return {...t,inicio:d?.inicio||t.inicio,fim:d?.fim||t.fim,
          depende:[...new Set(vincPreview.dependencias[t.id] || [])]};
      });
      return p;
    });
    if (!salvo?.ok) return;
    setVincPreview(null);
    showToast?.("Vínculos gravados. Eles continuam editáveis em cada tarefa.");
  };

  // Pede um parecer da IA sobre a proposta (opcional). Local sempre; IA extra.
  const comentarCronogramaIA = async () => {
    if (!questPreview) return;
    try {
      const lista = questPreview.tarefas.map((t,i) => `${i+1}. ${t.nome} (${fmtDate(t.inicio)} a ${fmtDate(t.fim)})`).join("\n");
      const prompt = `Voce e engenheiro civil planejador. A ordem dos servicos veio do orcamento e e IMUTAVEL. `
        + `Analise criticamente este cronograma de obra `
        + `gerado automaticamente e aponte riscos de sequenciamento, folgas insuficientes ou servicos `
        + `que deveriam ser paralelos/sequenciais segundo boa pratica. Seja objetivo e em portugues.\n\n`
        + `Inicio: ${fmtDate(questPreview.resumo.inicio)} | Fim previsto: ${fmtDate(questPreview.resumo.fim)} `
        + `(${questPreview.resumo.diasCorridos + 1} dias corridos). `
        + `Prazo limite: ${fmtDate(questPreview.resumo.fimAlvo)}. `
        + `Calendario: ${questPreview.diasSemana.length} dias por semana e `
        + `${questPreview.calendario?.pularFeriados ? "feriados retirados" : "feriados trabalhados"}.\nCronograma:\n${lista}\n\n`
        + `Nao reordene, renomeie nem invente servicos. Nao proponha inicio ou fim em dia nao trabalhado. `
        + `Sugira somente ajustes de datas, duracoes, folgas e paralelismos dentro do prazo limite.`;
      const j = await chamarIA({ modulo:"planejamento", prompt, contexto:{obra:(data.obras||[]).find(o=>o.id===obraId)?.name||"",orcamento:orc?.nome||"",progresso,prazo:questPreview?.resumo} });
      if (!j.ok) throw new Error(j.error || `IA respondeu ${j.status}`);
      setQuestIA(j.reply || j.text || j.message || "Sem resposta da IA.");
    } catch (e) {
      setQuestIA("Não foi possível falar com a IA agora - a proposta local acima já é válida.");
    }
  };

  // Cria uma tarefa a partir de uma etapa do orcamento ainda nao planejada.
  const etapasLivres = (orc?.etapas || []).filter(e =>
    !(plano.tarefas || []).some(t => t.etapaId === e.id));

  const adicionarEtapa = async (etapaId) => {
    const etapa = (orc?.etapas || []).find(e => e.id === etapaId);
    if (!etapa) return;
    // Encaixa logo apos a ultima tarefa, com 7 dias de duracao default.
    const ult = tarefas[tarefas.length - 1];
    const ini = ult?.fim ? proximoDiaUtil(ult.fim, cal) : (plano.inicio || today());
    // 5 dias uteis = uma semana de trabalho, ja respeitando o calendario.
    const salvo = await upsertTarefa({ etapaId, nome: etapa.nome, inicio: ini, fim: somaDiasUteis(ini, 5, cal), progresso: 0 });
    if (salvo?.ok) showToast?.(`“${etapa.nome}” adicionada ao cronograma.`);
  };

  // ============================================================
  //  GANTT: grade de tempo + barras arrastaveis
  // ============================================================
  const GANTT_INI = janela.ini || plano.inicio || today();
  const totalDias = Math.max(30, janela.dias + 10);   // folga de 10 dias
  const pxPorDia  = zoom === "dia" ? 34 : zoom === "semana" ? 18 : 4; // 18: menor largura em que "12" cabe no dia
  const larguraGrade = totalDias * pxPorDia;
  // A linha reserva respiro próprio para os campos de data. No celular,
  // mantém o alvo de toque de 44 px sem invadir a atividade vizinha.
  const ALTURA_LINHA = isDesktop ? 40 : 60;
  const FAIXA_HOJE = 18; // última faixa da régua: o rótulo não cobre mês nem dia
  const ALTURA_REGUA = (zoom === "dia" ? 50 : zoom === "semana" ? 40 : 30) + FAIXA_HOJE;
  // Definicao das colunas da tabela de tarefas. "atividade" sempre presente;
  // as demais respeitam colsCrono. Larguras diferentes no desktop e no celular.
  const COLS_CRONO_DEF = [
    { id:"atividade",   label:"Atividade / custo", w:isDesktop?280:200, fixa:true },
    { id:"inicio",      label:"Data início",       w:isDesktop?120:132 },
    { id:"fim",         label:"Data fim",          w:isDesktop?120:132 },
    { id:"dias",        label:"Dias trab.",        w:isDesktop?76:70 },
    { id:"custo",       label:"Custo",             w:isDesktop?100:92 },
    { id:"progresso",   label:"Progresso",         w:isDesktop?92:84 },
    { id:"antecessora", label:"Depende de",        w:isDesktop?140:130 },
    { id:"sucessora",   label:"Libera",            w:isDesktop?140:130 },
  ];
  const colunasVisiveis = COLS_CRONO_DEF.filter(c => c.fixa || colsCrono[c.id]);
  const COLUNAS_TAREFA = colunasVisiveis.map(c => `${c.w}px`).join(" ");
  const LARGURA_TAREFAS = colunasVisiveis.reduce((s,c)=>s+c.w, 0);
  const LARGURA_TOTAL_GANTT = LARGURA_TAREFAS + larguraGrade;

  const sincronizarRolagemGantt = (origem) => {
    if (sincronizandoScrollRef.current) return;
    const topo = ganttTopScrollRef.current;
    const corpo = ganttScrollRef.current;
    if (!topo || !corpo) return;
    sincronizandoScrollRef.current = true;
    if (origem === "topo") corpo.scrollLeft = topo.scrollLeft;
    else topo.scrollLeft = corpo.scrollLeft;
    requestAnimationFrame(() => { sincronizandoScrollRef.current = false; });
  };

  const exportarCronogramaA2 = () => {
    const colsEscolhidas = COLS_CRONO_DEF.filter(c => c.id === "atividade" || exportA2Cols[c.id]);
    if (!colsEscolhidas.length) { showToast?.("Selecione ao menos a coluna Atividade.", "warn"); return; }
    const folhas = exportA2Folhas === 2 ? 2 : 1;
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    const nomeObra = (data.obras||[]).find(o => o.id === obraId)?.name || "Obra";
    const larguraTabelaMm = Math.min(175, Math.max(62, colsEscolhidas.reduce((a,c)=>a + ({atividade:70,inicio:24,fim:24,dias:15,custo:27,progresso:18,antecessora:38,sucessora:38}[c.id]||22),0)));
    const larguraGraficoMm = 574 - larguraTabelaMm;
    const total = Math.max(1, totalDias);
    const porFolha = Math.ceil(total / folhas);
    const fmtDin = n => Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
    // Numeração de EAP + recuo por nível: sem isso a folha era uma lista plana
    // e PILARES/VIGAS/LAJES de pavimentos diferentes saíam idênticos.
    const eap = numeracaoEap(tarefas, orc?.etapas);
    const codigoDe = t => eap.get(t.id)?.codigo || "";
    const nomesPorId = Object.fromEntries(tarefas.map(t=>[t.id,`${codigoDe(t)} ${t.nome}`.trim()]));
    const valorCelula = (t,id) => ({
      atividade:t.nome,
      inicio:dataCurtaComAno(t.inicio),
      fim:dataCurtaComAno(t.fim),
      dias:Math.max(1,diasUteis(t.inicio,t.fim,cal)),
      custo:t.custo>0?fmtDin(t.custo):"-",
      progresso:`${Math.round(Number(t.progresso||0))}%`,
      antecessora:(t.depende||[]).map(x=>nomesPorId[x]).filter(Boolean).join(", ")||"-",
      sucessora:idsSucessoras(tarefas,t.id).map(x=>nomesPorId[x]).filter(Boolean).join(", ")||"-",
    }[id] ?? "");
    const paginas = Array.from({length:folhas},(_,pag)=>{
      const di = pag*porFolha;
      const df = Math.min(total-1,(pag+1)*porFolha-1);
      const iniPag = somaDias(GANTT_INI,di), fimPag=somaDias(GANTT_INI,df);
      const span = Math.max(1,df-di+1);
      const cab = colsEscolhidas.map(c=>`<th class="h-${c.id}">${esc(c.label)}</th>`).join("");
      // Régua por mês (com o ano) e as mesmas faixas atrás das barras, para
      // cada barra ser lida contra o calendário, não só contra a vizinha.
      const meses = faixasMensais(iniPag, span).map((m,i)=>({...m, left:m.inicio/span*100, width:m.dias/span*100, par:i%2===1}));
      // "Hoje" na folha: sem ele não dá para ler, no papel, o que já devia
      // ter começado/terminado. Só aparece se hoje cai dentro desta folha.
      const offHoje = diasCorridos(iniPag, today());
      const hojeNaFolha = offHoje >= 0 && offHoje < span;
      const linhaHoje = hojeNaFolha ? `<b class="hoje" style="left:${(offHoje+.5)/span*100}%"></b>` : "";
      const faixasFundo = meses.map(m=>`<b class="mf${m.par?" par":""}" style="left:${m.left}%;width:${m.width}%"></b>`).join("") + linhaHoje;
      const linhas = tarefas.map((t,idx)=>{
        const nivel=eap.get(t.id)?.nivel||0;
        const cells=colsEscolhidas.map(c=>c.id==="atividade"
          ?`<td class="c-atividade" title="${esc(t.nome)}"><span class="eap" style="padding-left:${nivel*3.2}mm">${esc(codigoDe(t))}</span>${esc(t.nome)}</td>`
          :`<td class="c-${c.id}">${esc(valorCelula(t,c.id))}</td>`).join("");
        const ti=Math.max(di,diasCorridos(GANTT_INI,t.inicio));
        const tf=Math.min(df,diasCorridos(GANTT_INI,t.fim));
        let barra="";
        if(tf>=ti){
          const left=((ti-di)/span*100), width=Math.max(.6,((tf-ti+1)/span*100));
          const cor=t.titulo?COR_A2.etapa:critico.criticas.includes(t.id)?COR_A2.critica:t.progresso>=100?COR_A2.concluida:t.progresso>0?COR_A2.andamento:COR_A2.aIniciar;
          barra=`<div class="bar${t.titulo?" bar-etapa":""}" style="left:${left}%;width:${width}%;background:${cor}"><i style="width:${Math.max(0,Math.min(100,Number(t.progresso||0)))}%"></i></div>`;
        }
        return `<tr class="${t.titulo?'titulo':''}">${cells}<td class="g"><div class="gline">${faixasFundo}${barra}</div></td></tr>`;
      }).join("");
      const regua = meses.map(m=>`<span class="${m.par?"par":""}" style="left:${m.left}%;width:${m.width}%">${m.dias>=6?esc(m.rotulo):""}</span>`).join("")
        + (hojeNaFolha ? `<em class="hoje-rot" style="left:${(offHoje+.5)/span*100}%">hoje ${esc(dataCurtaComAno(today()))}</em>` : "");
      const dataLonga = iso => String(iso||"").split("-").reverse().join("/");
      const legenda = [["Concluída",COR_A2.concluida],["Em andamento",COR_A2.andamento],["A iniciar",COR_A2.aIniciar],["Caminho crítico",COR_A2.critica],["Etapa (resumo)",COR_A2.etapa]]
        .map(([rotulo,cor])=>`<span><i style="background:${cor}"></i>${rotulo}</span>`).join("");
      return `<section class="page"><header><div class="id"><h1>Cronograma da obra</h1><p>${esc(nomeObra)}</p></div><div class="leg">${legenda}</div><div class="meta"><b>${esc(dataLonga(iniPag))} a ${esc(dataLonga(fimPag))}</b><span>A2 paisagem · folha ${pag+1} de ${folhas}</span></div></header><table><colgroup>${colsEscolhidas.map(c=>`<col style="width:${({atividade:70,inicio:24,fim:24,dias:15,custo:27,progresso:18,antecessora:38,sucessora:38}[c.id]||22)}mm">`).join("")}<col style="width:${larguraGraficoMm}mm"></colgroup><thead><tr>${cab}<th class="timeline"><div class="regua">${regua}</div></th></tr></thead><tbody>${linhas}</tbody></table><footer>${esc(data.config?.companyName||"MARCELL")} · gerado em ${esc(new Date().toLocaleString("pt-BR"))} · ${contar(tarefas.length,"atividade","atividades")}</footer></section>`;
    }).join("");
    // Tipografia e paleta do relatório: Plex Sans no texto, Plex
    // Mono em datas/valores, grafite/concreto/linha técnica; verde, azul e
    // vermelho só como estado. A impressão espera as fontes carregarem.
    const html=`<!doctype html><html><head><meta charset="utf-8"><title>Cronograma A2 - ${esc(nomeObra)}</title>
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap"><style>
      @page{size:A2 landscape;margin:8mm}*{box-sizing:border-box}
      body{margin:0;font-family:"Nimbus Sans",Arial,sans-serif;color:#161616;background:#fff;letter-spacing:.1px}
      .page{width:100%;page-break-after:always}.page:last-child{page-break-after:auto}
      header{display:grid;grid-template-columns:auto 1fr auto;align-items:end;gap:10mm;padding-bottom:2.5mm;border-bottom:.5mm solid #161616;margin-bottom:2.5mm}
      h1{margin:0;font-size:17pt;font-weight:400;line-height:1.1}.id p{margin:1mm 0 0;font-size:9pt;color:#525252}
      .leg{display:flex;gap:5mm;justify-content:center;font-size:7pt;color:#525252}.leg span{display:flex;align-items:center;gap:1.4mm}.leg i{width:6mm;height:2.6mm;border-radius:.6mm;display:inline-block}
      .meta{text-align:right;display:flex;flex-direction:column;gap:.8mm}.meta b{font-family:"IBM Plex Mono",monospace;font-size:10pt;font-weight:500}.meta span{font-size:7pt;color:#525252}
      table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:6.6pt}
      th,td{border:.25mm solid #D6D6D6;padding:0 1.2mm;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;height:6.8mm}
      th{background:#F4F4F4;font-size:6pt;font-weight:600;text-align:left;color:#393939}
      .c-inicio,.c-fim,.c-dias,.c-custo,.c-progresso,.eap{font-family:"IBM Plex Mono",monospace;font-variant-numeric:tabular-nums}
      .c-dias,.c-progresso,.h-dias,.h-progresso{text-align:center}.c-custo,.h-custo{text-align:right}
      .eap{display:inline-block;margin-right:1.6mm;color:#6f6f6f}
      .titulo td{font-weight:600;background:#F4F4F4}.titulo .eap{color:#161616}
      .timeline{padding:0;position:relative}.regua{position:relative;height:6.8mm}
      .regua span{position:absolute;top:0;bottom:0;display:flex;align-items:center;padding-left:1.2mm;border-left:.25mm solid #A8A8A8;font-family:"IBM Plex Mono",monospace;font-size:6.2pt;font-weight:500;color:#161616;white-space:nowrap;overflow:hidden}
      .regua span.par,.mf.par{background:rgba(22,22,22,.045)}
      .g{padding:0}.gline{height:6.8mm;position:relative}
      .mf{position:absolute;top:0;bottom:0;border-left:.25mm solid #E0E0E0}
      .hoje{position:absolute;top:0;bottom:0;width:0;border-left:.35mm solid #DA1E28;z-index:2}
      .hoje-rot{position:absolute;top:0;transform:translateX(-50%);background:#DA1E28;color:#fff;font-style:normal;font-family:"IBM Plex Mono",monospace;font-size:5.6pt;padding:.3mm 1.2mm;border-radius:0 0 .6mm .6mm;white-space:nowrap;z-index:2}
      .bar{position:absolute;top:1.5mm;height:3.8mm;border-radius:.8mm;overflow:hidden}.bar-etapa{top:2.3mm;height:2.2mm;border-radius:.4mm}
      .bar i{display:block;height:100%;background:rgba(255,255,255,.3)}
      footer{font-size:6pt;color:#6f6f6f;text-align:right;margin-top:1.5mm}
      @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
    </style></head><body>${paginas}<script>window.onload=()=>{const imprimir=()=>setTimeout(()=>window.print(),200);(document.fonts&&document.fonts.ready?Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2500))]):Promise.resolve()).then(imprimir)}<\/script></body></html>`;
    // Bug real (29/09/2026): com "noopener" o navegador devolve null ao app -
    // a aba abria em branco (about:blank) e nada era escrito nela. Mesmo padrão
    // do Diário/Licenciamento: abre, corta o vínculo com a janela e escreve.
    openReportPreview(html);
    setExportA2Modal(false);
  };

  // Converte data -> posicao X (px) e duracao -> largura.
  const xDeData = (iso) => diasCorridos(GANTT_INI, iso) * pxPorDia;

  // ---- Arrastar barra (mover ou redimensionar) ----
  // Guardamos o gesto em curso: qual tarefa, que modo, onde comecou.
  const dragRef = useRef(null);

  const iniciarDrag = (e, tarefa, modo) => {
    e.preventDefault();
    e.stopPropagation();
    const ponto = e.touches ? e.touches[0] : e;
    dragRef.current = {
      id: tarefa.id, tarefa, modo,
      x0: ponto.clientX,
      ini0: tarefa.inicio, fim0: tarefa.fim,
      preview: { inicio: tarefa.inicio, fim: tarefa.fim },
    };
    document.addEventListener("mousemove", moverDrag);
    document.addEventListener("mouseup", soltarDrag);
    document.addEventListener("touchmove", moverDrag, { passive: false });
    document.addEventListener("touchend", soltarDrag);
    setDragTick(x => x + 1);
  };

  // Forca re-render durante o arraste (o preview vive no ref).
  const [, setDragTick] = useState(0);

  const moverDrag = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (e.cancelable) e.preventDefault();
    const ponto = e.touches ? e.touches[0] : e;
    const deltaDias = Math.round((ponto.clientX - d.x0) / pxPorDia);
    if (d.modo === "mover") {
      d.preview = { inicio: somaDias(d.ini0, deltaDias), fim: somaDias(d.fim0, deltaDias) };
    } else if (d.modo === "inicio") {
      const novoIni = somaDias(d.ini0, deltaDias);
      // nao deixa o inicio passar do fim
      if (diasCorridos(novoIni, d.fim0) >= 1) d.preview = { inicio: novoIni, fim: d.fim0 };
    } else if (d.modo === "fim") {
      const novoFim = somaDias(d.fim0, deltaDias);
      if (diasCorridos(d.ini0, novoFim) >= 1) d.preview = { inicio: d.ini0, fim: novoFim };
    }
    setDragTick(x => x + 1);
  };

  const soltarDrag = () => {
    const d = dragRef.current;
    document.removeEventListener("mousemove", moverDrag);
    document.removeEventListener("mouseup", soltarDrag);
    document.removeEventListener("touchmove", moverDrag);
    document.removeEventListener("touchend", soltarDrag);
    if (d && d.preview) {
      // So salva se mudou de fato.
      if (d.preview.inicio !== d.ini0 || d.preview.fim !== d.fim0) {
        const duracao = Math.max(1, diasUteis(d.ini0, d.fim0, cal));
        let inicioAjustado = ajustarParaDiaUtil(d.preview.inicio, cal, 1);
        let fimAjustado = ajustarParaDiaUtil(d.preview.fim, cal, -1);
        if (d.modo === "mover") fimAjustado = somaDiasUteis(inicioAjustado, duracao, cal);
        if (fimAjustado < inicioAjustado) fimAjustado = inicioAjustado;
        alterarDatas(d.tarefa, { inicio: inicioAjustado, fim: fimAjustado });
      }
    }
    dragRef.current = null;
    setDragTick(x => x + 1);
  };

  // Marcadores de mes na regua do tempo.
  const reguaMeses = useMemo(() => {
    const marcas = [];
    for (let i = 0; i <= totalDias; i++) {
      const d = somaDias(GANTT_INI, i);
      if (d.slice(8, 10) === "01" || i === 0) {
        marcas.push({ x: i * pxPorDia, label: fmtMesAno(d) });
      }
    }
    return marcas;
  }, [GANTT_INI, totalDias, pxPorDia]);

  // Abre com o dia de hoje à vista. No celular a tabela não é fixa: rolar esconderia os nomes.
  useEffect(() => {
    const corpo = ganttScrollRef.current;
    if (corpo && isDesktop && today() >= GANTT_INI && today() < somaDias(GANTT_INI, totalDias))
      corpo.scrollLeft = Math.round((xDeData(today()) - (corpo.clientWidth - LARGURA_TAREFAS) / 3) / pxPorDia) * pxPorDia; // dia inteiro na borda
  }, [obraId, zoom, areaSalva, isDesktop, tarefas.length > 0]);

  const feriadoPorData = useMemo(() =>
    new Map((cal.feriados || []).map(f => [f.data, f])), [cal.feriados]);
  const diasGrade = useMemo(() => Array.from({ length: totalDias }, (_, i) => {
    const dataDia = somaDias(GANTT_INI, i);
    const dow = new Date(dataDia + "T00:00:00").getDay();
    const feriado = cal.pularFeriados ? feriadoPorData.get(dataDia) : null;
    const fimSemana = dow === 0 || dow === 6;
    const naoTrabalhado = !(cal.diasSemana || []).includes(dow) || !!feriado;
    return { data: dataDia, x: i * pxPorDia, dow, feriado, fimSemana, naoTrabalhado };
  }), [GANTT_INI, totalDias, pxPorDia, cal.diasSemana, cal.pularFeriados, feriadoPorData]);

  const corTarefa = (t) => {
    if (t.orfa) return C.red;
    if (t.progresso >= 100) return C.green;
    if (t.progresso > 0) return C.blue;
    return C.yellow;
  };

  const estaAtrasada = t => situacoes.get(t.id)==="atrasada" && !(t.progresso>=100);

  const TIPO_MARCO = {
    compra:    { l: "Compra",    c: C.purple },
    entrega:   { l: "Entrega",   c: C.blue   },
    vistoria:  { l: "Vistoria",  c: C.orange },
    pagamento: { l: "Pagamento", c: C.green  },
    geral:     { l: "Marco",     c: C.muted  },
  };

  // A obra vem da Obra em foco, no topo. O campo só aparece quando há obra fora da
  // lista do topo (que mostra as ativas), para ela não ficar inacessível.
  const seletorObra=!obraIdFixo&&obrasComOrc.some(obra=>obra.status==="done")
    &&<Sel label="Obra" value={obraId} onChange={setObraId} options={(data.obras||[]).filter(obra=>obra.id===obraId||obrasComOrc.includes(obra)).map(obra=>({v:obra.id,l:obra.name}))}/>;
  // Sem obra planejável: orienta o usuário.
  if(syncIssue){
    return <div className="planning-workspace">
      <PageHeader headingLevel={obraIdFixo?2:1} className="workspace-header" title="Planejamento" description="Confira os vínculos antes de alterar este cronograma."/>
      {seletorObra}
      <Alert><AlertDescription>{syncIssue}</AlertDescription></Alert>
    </div>;
  }
  const abrirOrcamento = navigate && podeAcessarAba(currentUser,"orc")
    && <Button onClick={()=>navigate("orc",{obraId})}>Abrir Orçamento</Button>;
  if (!obrasComOrc.length) {
    return (
      <div className="planning-workspace"><PageHeader headingLevel={obraIdFixo?2:1} className="workspace-header" title="Planejamento" description="Cronograma e acompanhamento da execução por obra."/>
        <EmptyState title="Nenhuma obra com orçamento ou planejamento ainda" action={abrirOrcamento}
          description="O planejamento nasce do orçamento: cada etapa, mesmo em rascunho, pode virar uma tarefa no cronograma."/>
      </div>
    );
  }

  const areas=[{id:"cronograma",label:"Cronograma"},
    ...(tarefas.length||compromissosDaObra.length||lookaheadsDaObra.length?[{id:"compromissos",label:"Compromissos e restrições"}]:[]),
    ...(tarefas.some(t=>!t.titulo)?[{id:"desempenho",label:"Desempenho"}]:[])];
  const area=areas.some(item=>item.id===areaSalva)?areaSalva:"cronograma";

  const atualizarPrimeiro=needsBudgetSync&&canSyncBudget;
  const novaEtapa=<Btn v={atualizarPrimeiro?"secondary":"primary"} onClick={()=>setTarefaModal({modo:"addEtapa"})}>+ Etapa</Btn>;
  const novoMarco=<Btn v={etapasLivres.length||atualizarPrimeiro?"secondary":"primary"} onClick={()=>setMarcoModal({modo:"novo",marco:{tipo:"compra",data:today()}})}>+ Marco</Btn>;

  return (
    <div className="anim planning-workspace" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHeader headingLevel={obraIdFixo?2:1} className="workspace-header" title="Planejamento" description="Cronograma e acompanhamento da execução por obra." primaryAction={area==="cronograma"&&tarefas.length>0&&(etapasLivres.length?novaEtapa:novoMarco)} secondaryActions={<Btn v="secondary" onClick={()=>{setArea("cronograma");setSupplyTaskId(current=>current||tarefas.find(t=>!t.titulo&&t.etapaId)?.id||"sem-etapa");requestAnimationFrame(()=>{const panel=document.querySelector(".planning-purchase-needs");panel?.scrollIntoView({block:"start"});panel?.focus({preventScroll:true});});}}>Materiais e compras</Btn>}/>

      {seletorObra&&<div className="planning-toolbar"><div>{seletorObra}</div></div>}
      {needsBudgetSync&&tarefas.length>0&&<Alert variant="warning">
        <AlertDescription>
          {etapasNovas?`${contar(etapasNovas,"etapa do orçamento ainda não está","etapas do orçamento ainda não estão")} no cronograma.`:"A ordem ou a versão das etapas mudou no orçamento."} As tarefas existentes, suas datas e o progresso serão preservados.
        </AlertDescription>
        {canSyncBudget&&<Button className="mt-2" onClick={syncBudget} disabled={!canSavePlan||syncingBudget}>
          {syncingBudget?"Atualizando cronograma…":"Atualizar cronograma pelo orçamento"}
        </Button>}
      </Alert>}

      {areas.length>1&&<WorkspaceNavigation label="Áreas do planejamento" active={area} onChange={setArea} items={areas}/>}
      {area==="cronograma"&&<>
      <Faixa label="Avanço e orçamento" itens={[
          ["Evolução informada", pct1(progresso), "Lançada nas tarefas, pela duração. A medida em campo fica em Avanço físico."],
          ["Valor do avanço informado", fmt(resumo.executado), "Custo previsto × avanço de cada tarefa"],
          ["Medição aprovada", boletim ? `${formatProgress(boletim.avancoFisico)}%` : "Sem boletim aprovado",
            boletim ? `Medição ${boletim.numero} · ${fmtDateFull(boletim.dataMedicao || boletim.data)}` : navigate&&podeAcessarAba(currentUser,"med")
              ? <Button variant="link" size="sm" onClick={()=>navigate("med",{obraId})}>Abrir Avanço físico</Button> : "Consulte Avanço físico"],
          ["Planejado", fmt(resumo.planejado), orc ? `${planejamentoOrcamento.source==="baseline"?"Orçamento de controle":"Rascunho, valor preliminar"} · ${Math.round(resumo.coberto)}% do orçamento no cronograma` : "Sem orçamento"],
        ]}/>
      {/* ==== GANTT ==== */}
      {supplyTaskId&&<PlanningPurchaseNeeds data={data} obraId={obraId} tasks={tarefas} taskId={supplyTaskId} onTask={setSupplyTaskId} onClose={()=>setSupplyTaskId("")}
        canRequest={podeAcessarAba(currentUser,"cmp")&&Boolean(navigate)}
        onPrepare={needs=>navigate?.("cmp",{obraId},{action:"planning-request",record:{obraId,taskId:needs.taskId,budgetId:needs.budgetId}})}
        onRequest={request=>navigate?.("cmp",{obraId},{action:"open-request",record:{requestId:request.id}})}
        onOrder={order=>navigate?.("cmp",{obraId},{action:"open-order",record:{pedidoId:order.id}})}/>}

      <div className="planning-gantt" style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", position: "relative", zIndex: 1 }}>
        <div className="planning-gantt-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                      padding: "var(--arcd-space-2) var(--arcd-space-3)", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
          <div><h2 style={{ fontSize: "var(--arcd-type-card-title)", fontWeight:"var(--arcd-font-weight-semibold)" }}>Cronograma</h2>
            {tarefas.length>0&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Arraste a barra para mover; puxe as bordas para mudar início e fim.</p>}</div>
          <div style={{display:"flex",flexWrap:"wrap",justifyContent:"flex-end",gap:"var(--arcd-space-1)",marginLeft:"auto",minWidth:0}}>
          <div role="group" aria-label="Escala e opções do cronograma" style={{ display: "flex", gap: "var(--arcd-space-1)", alignItems: "center", flexWrap:"wrap" }}>
          <div className="mrc-submenu" role="group" aria-label="Escala do cronograma">
            {["dia", "semana", "mes"].map(z => (
              <Button key={z} variant="secondary" aria-pressed={zoom===z} onClick={() => setZoom(z)}>{{dia:"Dia",semana:"Semana",mes:"Mês"}[z]}</Button>
            ))}
          </div>
          <Button variant="secondary" onClick={() => setCalModal(true)} title={`${contar((cal.diasSemana||[]).length,"dia","dias")} por semana · ${contar((cal.feriados||[]).length,"feriado","feriados")}`}><Ic n="calendar" s={14}/> Calendário de trabalho</Button>
            <Button variant="secondary" onClick={() => setColsCronoAberto(a=>!a)} title="Colunas da tabela" aria-expanded={colsCronoAberto}>Colunas</Button>
          {colsCronoAberto && <div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1) var(--arcd-space-3)",width:"100%"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",width:"100%"}}>Colunas do cronograma</p>
                {COLS_CRONO_DEF.filter(c=>!c.fixa).map(({id:k,label:l})=>(
                  <label key={k} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-1) var(--arcd-space-0)",cursor:"pointer",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
                    <ChoiceControl type="checkbox" checked={!!colsCrono[k]}
                      onChange={()=>setColsCrono(c=>({...c,[k]:!c[k]}))}
                      />
                    {l}
                  </label>
                ))}
                <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
                  <ChoiceControl type="checkbox" checked={planMostrarReal}
                    onChange={()=>setPlanMostrarReal(v=>!v)}
                    />
                  Mostrar o realizado
                </label>
          </div>}
        </div>
          <RecordMore label="Ferramentas do cronograma" text={iaCarregando?"Consultando a IA…":"Ferramentas do cronograma"}>
            <Btn v="secondary" size="sm" onClick={() => { setQuestIA(null); setQuestModal(true); }}>
              <Ic n="brain" s={13}/> Planejar com IA
            </Btn>
            <Btn v="secondary" size="sm" onClick={pedirOrientacaoIA} disabled={iaCarregando}>
              {iaCarregando ? "Consultando…" : <><Ic n="brain" s={13}/> Revisar datas com IA</>}
            </Btn>
            <Btn v="secondary" size="sm" onClick={analisarVinculosIA}>
              <Ic n="brain" s={13}/> Sugerir vínculos com IA
            </Btn>
            <Btn v="secondary" size="sm" onClick={() => setExportA2Modal(true)}>
              <Ic n="download" s={13}/> Exportar em folha A2
            </Btn>
            {etapasLivres.length>0&&novoMarco}
          </RecordMore>
          </div>
        </div>

        {podeDesfazerDatas && <div role="status" style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-3)",fontSize:"var(--arcd-type-label)"}}>
          Datas de “{datasAlteradas.nome}” alteradas.
          <Button variant="secondary" size="sm" onClick={async()=>{
            const salvo=await upsertTarefa({id:datasAlteradas.id,...datasAlteradas.de});
            if(salvo?.ok)showToast?.("Datas anteriores restauradas.");
          }}>Desfazer</Button>
        </div>}

        {tarefas.length === 0 ? (
          <EmptyState inset
            description={!orc ? "Esta obra ainda não tem orçamento com etapas. Monte o orçamento para planejar o cronograma."
                : !canSyncBudget ? "O cronograma ainda está vazio. Quem planeja a obra traz as etapas do orçamento."
                : "O cronograma ainda está vazio. Traga as etapas do orçamento e depois ajuste as datas de cada tarefa."}
            action={!orc?abrirOrcamento:canSyncBudget&&(needsBudgetSync
              ? <Button onClick={syncBudget} disabled={!canSavePlan||syncingBudget}>{syncingBudget?"Atualizando cronograma…":"Atualizar cronograma pelo orçamento"}</Button>
              : etapasLivres.length>0&&<Button onClick={() => setTarefaModal({ modo: "addEtapa" })}>Adicionar etapa do orçamento</Button>)}/>
        ) : (
          <>
            {/* Barra horizontal superior: fica sempre acessivel mesmo em cronogramas longos.
                Sincronizada com a rolagem principal. */}
            {tarefas.length>12&&<div ref={ganttTopScrollRef} onScroll={()=>sincronizarRolagemGantt("topo")}
                 style={{overflowX:"auto",overflowY:"hidden",height:20,borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",
                         scrollbarGutter:"stable",background:"linear-gradient(180deg, var(--arcd-surface-muted), var(--arcd-surface-card))",
                         boxShadow:"inset 0 -1px 0 color-mix(in srgb, var(--arcd-border-default) 53%, transparent)"}}>
              <div style={{width:LARGURA_TOTAL_GANTT,height:1}} />
            </div>}
            <div ref={ganttScrollRef} onScroll={()=>sincronizarRolagemGantt("corpo")}
                 style={{ display: "flex", overflow: "auto", WebkitOverflowScrolling: "touch",
                          maxHeight:"68vh", minHeight:Math.min(ALTURA_REGUA+tarefas.length*ALTURA_LINHA,260),
                          scrollbarGutter:"stable both-edges", overscrollBehavior:"contain" }}>

            {/* Colunas tecnicas fixas: edicao direta sem abrir popup */}
            <div style={{ flexShrink: 0, borderRight: "var(--arcd-border-width) solid var(--arcd-border-default)",
                          position: isDesktop ? "sticky" : "relative", left: 0, background: "var(--arcd-surface-elevated)", zIndex: 5,
                          width:LARGURA_TAREFAS }}>
              <div style={{ height: ALTURA_REGUA, borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)",
                            display:"grid", gridTemplateColumns:COLUNAS_TAREFA, alignItems:"center" }}>
                {colunasVisiveis.map((col,i)=>(
                  <span key={col.id}
                    className={`planning-gantt-header-cell${col.id==="inicio"||col.id==="fim"?" planning-gantt-header-cell--date":""}`}
                    style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",
                    padding:"var(--arcd-space-0) var(--arcd-space-2)",borderLeft:i?"var(--arcd-border-width) solid var(--arcd-border-default)":"none",height:"100%",
                    display:"flex",alignItems:"center"}}>{col.label}</span>
                ))}
              </div>
              {tarefas.map(t => {
                const ant = (t.depende || []).map(id=>tarefas.find(x=>x.id===id)?.nome).filter(Boolean);
                const suc = idsSucessoras(tarefas,t.id).map(id=>tarefas.find(x=>x.id===id)?.nome).filter(Boolean);
                const conflitoVinculo = (t.depende || []).some(id => {
                  const a = tarefas.find(x=>x.id===id);
                  return a?.fim && t.inicio && t.inicio <= a.fim;
                });
                const selo = [situacoes.get(t.id)==="atrasada"&&(t.progresso>=100?"Concluída com atraso":"Atrasada"),critico.criticas.includes(t.id)&&"Crítica"].filter(Boolean).join(" e ").replace("e C","e c");
                const abrirTarefa = () => setTarefaModal({ modo:"editar", tarefa:t });
                const estiloInput = {width:"100%",height:26,border:0,background:"transparent",color:C.text,
                  fontSize:"var(--arcd-type-label)",padding:"0 5px",outline:"none",fontFamily:"inherit"};
                // Cada celula por id; renderiza so as colunas visiveis, na ordem.
                const bordaEsq = i => i>0 ? `1px solid ${C.line}` : "none";
                const celulas = {
                  atividade: (
                    <div key="atividade" role="button" tabIndex={0} onClick={abrirTarefa}
                         onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();abrirTarefa();}}}
                         title={`${t.nome}\nDepende de: ${ant.join(", ")||"nenhuma"}\nLibera: ${suc.join(", ")||"nenhuma"}`}
                         style={{padding:"var(--arcd-space-0) var(--arcd-space-2)",display:"flex",flexDirection:"column",justifyContent:"center",cursor:"pointer",minWidth:0}}>
                      <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:t.orfa?"var(--arcd-danger-text)":conflitoVinculo?"var(--arcd-warning-text)":"var(--arcd-text-primary)",overflow:"hidden",
                                 textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.nome}</p>
                      <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                        {selo&&<b style={{color:estaAtrasada(t)?"var(--arcd-danger-text)":"var(--arcd-text-secondary)",display:isDesktop?"inline":"block"}}>{selo}{isDesktop&&" · "}</b>}
                        {planMostrarReal && (t.inicioReal || t.fimReal || t.custoReal>0) ? (
                          <>
                            <span style={{color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Real: </span>
                            {t.inicioReal||t.fimReal ? `${t.inicioReal?fmtDate(t.inicioReal):"?"}→${t.fimReal?fmtDate(t.fimReal):"?"}` : "sem datas"}
                            {t.custoReal>0 ? ` · ${fmt(t.custoReal)}` : ""}
                            {t.fim && t.fimReal && t.fimReal>t.fim ? " · atrasou" : ""}
                          </>
                        ) : (
                          <>{conflitoVinculo?"Conflito de data · ":""}{colsCrono.inicio?`${t.custo>0?fmt(t.custo):"Sem custo"}${colsCrono.progresso?"":` · ${Math.round(t.progresso||0)}%`}`:`${fmtDate(t.inicio)} a ${fmtDate(t.fim)} · ${Math.round(t.progresso||0)}%`}{ant.length>0&&` · depende de ${contar(ant.length,"tarefa","tarefas")}`}</>
                        )}
                      </p>
                    </div>
                  ),
                  inicio: (
                    <div key="inicio" className="planning-gantt-date-cell planning-gantt-date-cell--start">
                      <StandardInput className="planning-inline-date" aria-label={`Início planejado de ${t.nome||"atividade"}`} key={`${t.id}-ini-${t.inicio}`} type="date" value={t.inicio||""} disabled={t.titulo}
                        onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
                        onChange={e=>e.target.value&&e.target.value!==t.inicio&&atualizarTarefaNaLinha(t,"inicio",e.target.value)} style={estiloInput}/>
                    </div>
                  ),
                  fim: (
                    <div key="fim" className="planning-gantt-date-cell planning-gantt-date-cell--end">
                      <StandardInput className="planning-inline-date" aria-label={`Fim planejado de ${t.nome||"atividade"}`} key={`${t.id}-fim-${t.fim}`} type="date" value={t.fim||""} disabled={t.titulo}
                        onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
                        onChange={e=>e.target.value&&e.target.value!==t.fim&&atualizarTarefaNaLinha(t,"fim",e.target.value)} style={estiloInput}/>
                    </div>
                  ),
                  dias: (
                    <div key="dias" style={{display:"flex",alignItems:"center"}}>
                      <StandardInput key={`${t.id}-dias-${t.inicio}-${t.fim}`} type="number" min="1"
                        defaultValue={Math.max(1,diasUteis(t.inicio,t.fim,cal))} disabled={t.titulo}
                        onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
                        onBlur={e=>Number(e.target.value)!==diasUteis(t.inicio,t.fim,cal)&&atualizarTarefaNaLinha(t,"dias",e.target.value)}
                        style={{...estiloInput,textAlign:"center"}}/>
                    </div>
                  ),
                  custo: (
                    <div key="custo" onClick={abrirTarefa}
                         style={{padding:"var(--arcd-space-0) var(--arcd-space-1)",display:"flex",alignItems:"center",justifyContent:"flex-end",cursor:"pointer",minWidth:0}}>
                      <span style={{fontSize:"var(--arcd-type-caption)",color:t.custo>0?"var(--arcd-text-primary)":"var(--arcd-text-secondary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>
                        {t.custo>0?fmt(t.custo):"-"}
                      </span>
                    </div>
                  ),
                  progresso: (
                    <div key="progresso" title="Confirmado no boletim de medição" style={{display:"flex",alignItems:"center",justifyContent:"center",padding:"var(--arcd-space-0) var(--arcd-space-1)"}}>
                      <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:t.progressoOrigem==="medicao_tecnica_aprovada"?"var(--arcd-success-text)":"var(--arcd-text-primary)"}}>{Math.round(Number(t.progresso||0))}%</span>
                    </div>
                  ),
                  antecessora: (
                    <div key="antecessora" onClick={abrirTarefa} title={ant.join("\n")||"Não depende de outra"}
                         style={{padding:"var(--arcd-space-0) var(--arcd-space-1)",display:"flex",alignItems:"center",cursor:"pointer",minWidth:0}}>
                      <span style={{fontSize:"var(--arcd-type-caption)",color:ant.length?"var(--arcd-action-primary)":"var(--arcd-text-secondary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                        {ant.join(", ")||"-"}
                      </span>
                    </div>
                  ),
                  sucessora: (
                    <div key="sucessora" onClick={abrirTarefa} title={suc.join("\n")||"Não libera outra"}
                         style={{padding:"var(--arcd-space-0) var(--arcd-space-1)",display:"flex",alignItems:"center",cursor:"pointer",minWidth:0}}>
                      <span style={{fontSize:"var(--arcd-type-caption)",color:suc.length?"var(--arcd-success-text)":"var(--arcd-text-secondary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                        {suc.join(", ")||"-"}
                      </span>
                    </div>
                  ),
                };
                return (
                  <div key={t.id} style={{height:ALTURA_LINHA,display:"grid",gridTemplateColumns:COLUNAS_TAREFA,
                                          borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",background:conflitoVinculo?"color-mix(in srgb, var(--arcd-warning-text) 4%, transparent)":"transparent"}}>
                    {colunasVisiveis.map((col,i)=>(
                      <div key={col.id}
                        className={`planning-gantt-grid-cell${col.id==="inicio"||col.id==="fim"?" planning-gantt-grid-cell--date":""}`}
                        style={{borderLeft:bordaEsq(i),minWidth:0,display:"flex"}}>
                        {celulas[col.id]}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* Area do grafico. O overflow fica recortado neste painel para
                impedir que barras ou linhas de dependencia com coordenadas
                negativas atravessem a tabela lateral. */}
            <div style={{ position: "relative", minWidth: larguraGrade,
                          height:ALTURA_REGUA+tarefas.length*ALTURA_LINHA,
                          flexShrink:0, overflow: "hidden", isolation: "isolate" }}>
              {/* Regua tecnica: mes, numero do dia, dia da semana e excecoes */}
              <div style={{ height: ALTURA_REGUA, position: "relative", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                {reguaMeses.map((m, i) => (
                  <div key={i} style={{ position: "absolute", left: m.x, top: 0, height: "100%",
                                        borderLeft: "var(--arcd-border-width) solid var(--arcd-border-default)", paddingLeft: "var(--arcd-space-1)",
                                        display: "flex", alignItems: "flex-start", paddingTop:"var(--arcd-space-half)" }}>
                    <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-secondary)", whiteSpace: "nowrap" }}>{m.label}</span>
                  </div>
                ))}
                {diasGrade.map(d => {
                  const nomes = ["DOM","SEG","TER","QUA","QUI","SEX","SÁB"];
                  const bg = d.feriado ? `${C.orange}30` : d.naoTrabalhado ? "color-mix(in srgb, var(--arcd-text-secondary) 13%, transparent)" : d.fimSemana ? `${C.blue}12` : "transparent";
                  const mostrar = zoom === "dia" || (zoom === "semana" && (d.dow === 1 || d.feriado));
                  return <div key={d.data}
                    title={`${fmtDateFull(d.data)}${d.feriado ? ` - ${d.feriado.nome}` : d.naoTrabalhado ? " - não trabalhado" : " - dia de trabalho"}`}
                    style={{position:"absolute",left:d.x,top:18,width:pxPorDia,height:ALTURA_REGUA-18-FAIXA_HOJE,
                      background:bg,borderRight:"var(--arcd-border-width) solid var(--arcd-border-default)",overflow:"hidden",textAlign:"center"}}>
                    {mostrar && <><span style={{display:"block",fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",
                      color:d.feriado?"var(--arcd-warning-text)":d.naoTrabalhado?"var(--arcd-text-secondary)":"var(--arcd-text-primary)",lineHeight:"var(--arcd-line-height-normal)"}}>{d.data.slice(8,10)}</span>
                    {zoom === "dia" && <span style={{display:"block",fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>{nomes[d.dow]}</span>}</>}
                  </div>;
                })}
                {/* Linha do hoje */}
                {today() >= GANTT_INI && today() <= somaDias(GANTT_INI,totalDias-1) &&
                  <span style={{ position: "absolute", left: xDeData(today()), bottom: 0, zIndex: 1, padding: "var(--arcd-space-0) var(--arcd-space-1)", lineHeight: `${FAIXA_HOJE}px`,
                                 fontSize:"var(--arcd-type-caption)", background: "var(--arcd-text-primary)", color: "var(--arcd-text-inverse)" }}>Hoje</span>}
              </div>

              {/* Fins de semana e feriados continuam visiveis em todas as linhas */}
              <div style={{position:"absolute",left:0,top:ALTURA_REGUA,width:larguraGrade,
                           height:tarefas.length*ALTURA_LINHA,pointerEvents:"none",zIndex:0}}>
                {diasGrade.map(d => <div key={d.data} style={{
                  position:"absolute",left:d.x,top:0,width:pxPorDia,height:"100%",
                  background:d.feriado?"color-mix(in srgb, var(--arcd-warning-text) 13%, transparent)":d.naoTrabalhado?"color-mix(in srgb, var(--arcd-text-secondary) 6%, transparent)":d.fimSemana?"color-mix(in srgb, var(--arcd-action-primary) 4%, transparent)":"transparent",
                  borderRight:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-border-default) 53%, transparent)"
                }}/>) }
                {today() >= GANTT_INI && today() <= somaDias(GANTT_INI,totalDias-1) &&
                  <div style={{position:"absolute",left:xDeData(today()),top:0,height:"100%",
                               borderLeft:"2px solid var(--arcd-text-primary)",zIndex:1}}/>}
              </div>

              {/* Linhas de fundo + barras */}
              {tarefas.map((t, idx) => {
                const drag = dragRef.current;
                const emDrag = drag && drag.id === t.id ? drag.preview : null;
                const ini = emDrag ? emDrag.inicio : t.inicio;
                const fim = emDrag ? emDrag.fim : t.fim;
                const x = xDeData(ini);
                // Inicio e fim sao inclusivos; a barra precisa ocupar tambem a
                // celula do ultimo dia para coincidir com a regua tecnica.
                const w = Math.max(pxPorDia, (diasCorridos(ini, fim) + 1) * pxPorDia);
                // Alça maior no toque (o dedo é bem menos preciso que o mouse) e
                // sempre limitada a metade da barra, senão as duas alças se
                // sobrepõem numa tarefa curta e a barra vira só "mover".
                const larguraAlca = Math.max(6, Math.min(isMobile ? 18 : 12, Math.floor(w / 2) - 1));
                return (
                  <div key={t.id} style={{ height: ALTURA_LINHA, position: "relative",
                                           borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)",
                                           background: idx % 2 ? "color-mix(in srgb, var(--arcd-surface-muted) 33%, transparent)" : "transparent" }}>
                    {/* Barra */}
                    <div
                      onMouseDown={(e) => t.titulo ? null : iniciarDrag(e, t, "mover")}
                      onTouchStart={(e) => t.titulo ? null : iniciarDrag(e, t, "mover")}
                      title={t.titulo ? t.nome : `${t.nome} — arraste para mover; use as alças para ajustar as datas`}
                      style={{
                        position: "absolute", left: x,
                        top: t.titulo ? 14 : 7,
                        width: w, height: t.titulo ? ALTURA_LINHA - 28 : ALTURA_LINHA - 14,
                        background: t.titulo ? "var(--arcd-text-muted)" : estaAtrasada(t) ? "var(--arcd-danger-text)" : corTarefa(t),
                        borderRadius: t.titulo ? "var(--arcd-radius-control)" : "var(--arcd-radius-control)",
                        cursor: t.titulo ? "default" : "grab",
                        // Vermelho é só atraso; o caminho crítico leva contorno neutro.
                        outline: critico.criticas.includes(t.id) ? "2px solid var(--arcd-text-primary)" : "none",
                        outlineOffset: 1,
                        boxShadow: emDrag ? `0 4px 14px ${corTarefa(t)}66` : "none",
                        display: "flex", alignItems: "center", overflow: "hidden",
                        touchAction: "none", userSelect: "none",
                        transition: emDrag ? "none" : "box-shadow .1s", zIndex: 1,
                      }}>
                      {/* Preenchimento do progresso */}
                      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0,
                                    width: `${t.progresso}%`, background: "color-mix(in srgb, var(--arcd-text-inverse) 28%, transparent)" }} />
                      <span style={{ position: "relative", marginLeft:t.titulo?0:larguraAlca, fontSize:"var(--arcd-type-caption)", fontWeight:"var(--arcd-font-weight-semibold)",
                                     color: "var(--arcd-text-inverse)", background: "var(--arcd-text-primary)", padding: "var(--arcd-space-0) var(--arcd-space-2)", whiteSpace: "nowrap",
                                     overflow: "hidden", textOverflow: "ellipsis" }}>
                        {t.titulo ? t.nome : (t.progresso > 0 ? `${t.progresso}%` : "")}
                      </span>
                      {/* Alça de redimensionar - início. Fundo sutil sempre visível
                          (não só no hover) para o dedo achar a borda no toque, e
                          um risco central marcando a pegada. */}
                      {!t.titulo && [["inicio","left","início"],["fim","right","fim"]].map(([ponta, lado, nome]) => <div key={ponta} onMouseDown={(e) => iniciarDrag(e, t, ponta)}
                           onTouchStart={(e) => iniciarDrag(e, t, ponta)}
                           title={`Arraste para ajustar o ${nome}`}
                           style={{ position: "absolute", [lado]: 0, top: 0, bottom: 0, width: larguraAlca,
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    background: "color-mix(in srgb, var(--arcd-text-primary) 14%, transparent)", cursor: "ew-resize", touchAction: "none", zIndex: 2 }}>
                        <span style={{ width: 2, height: "40%", borderRadius: "var(--arcd-radius-control)", background: "color-mix(in srgb, var(--arcd-text-inverse) 85%, transparent)" }}/>
                      </div>)}
                    </div>
                    {/* Barra fina do REALIZADO (datas reais), sob a planejada.
                        Azul = dentro/antes do fim planejado; vermelha = passou. */}
                    {planMostrarReal && !t.titulo && t.inicioReal && t.fimReal && (() => {
                      const xr = xDeData(t.inicioReal);
                      const wr = Math.max(pxPorDia, (diasCorridos(t.inicioReal, t.fimReal) + 1) * pxPorDia);
                      const atrasou = t.fim && t.fimReal > t.fim;
                      return (
                        <div title={`Realizado: ${fmtDate(t.inicioReal)} → ${fmtDate(t.fimReal)}${atrasou?" (após o previsto)":""}`}
                             style={{ position:"absolute", left:xr, width:wr, bottom:3, height:5,
                                      background: atrasou ? "var(--arcd-danger-text)" : "var(--arcd-action-primary)", borderRadius:"var(--arcd-radius-pill)", zIndex:2 }} />
                      );
                    })()}
                  </div>
                );
              })}

              {/* Linhas de dependência (antecessora → sucessora).
                  Fim da antecessora até o início da sucessora, no padrão
                  término-início. Padrão técnico: linha reta com cotovelo suave
                  apenas quando muda de altura. Vermelho se crítica (caminho crítico: folga zero),
                  cinza no resto. Clique na linha para editar os vínculos. */}
              {(() => {
                const idxDe = {};
                tarefas.forEach((t, i) => { idxDe[t.id] = i; });
                const yBarra = i => ALTURA_REGUA + i * ALTURA_LINHA + ALTURA_LINHA / 2;
                const linhas = [];
                tarefas.forEach(suc => {
                  if (suc.titulo) return;
                  (suc.depende || []).forEach(depId => {
                    const ant = tarefas.find(x => x.id === depId);
                    if (!ant || ant.titulo || idxDe[depId] == null) return;
                    // Fim visual da barra = início do último dia + 1 célula.
                    const x1 = xDeData(ant.fim) + pxPorDia;
                    const y1 = yBarra(idxDe[depId]);
                    const x2 = xDeData(suc.inicio);
                    const y2 = yBarra(idxDe[suc.id]);
                    const critica = critico.criticas.includes(depId) && critico.criticas.includes(suc.id);
                    linhas.push({ x1, y1, x2, y2, critica, antId: depId, sucId: suc.id, key: `${depId}-${suc.id}` });
                  });
                });
                if (!linhas.length) return null;
                const cInc = "#8a8a8a";
                return (
                <svg style={{ position: "absolute", left: 0, top: 0, width: larguraGrade,
                                height: ALTURA_REGUA + tarefas.length * ALTURA_LINHA,
                                pointerEvents: "auto", zIndex: 0, overflow: "hidden" }}>
                    <defs>
                      <marker id="setaDep" markerWidth="7" markerHeight="7" refX="5.5" refY="3"
                              orient="auto" markerUnits="userSpaceOnUse">
                        <path d="M0,0 L6,3 L0,6 Z" fill={cInc} />
                      </marker>
                      <marker id="setaDepC" markerWidth="8" markerHeight="8" refX="6" refY="3.2"
                              orient="auto" markerUnits="userSpaceOnUse">
                        <path d="M0,0 L6.5,3.2 L0,6.4 Z" fill="var(--arcd-text-primary)" />
                      </marker>
                    </defs>
                    {linhas.map(l => {
                      // Padrão técnico: linha reta até o meio, depois cotovelo suave
                      // só se houver mudança de altura (y1 != y2).
                      const meio = l.x2 > l.x1 + 12 ? (l.x1 + l.x2) / 2 : l.x1 + 8;
                      let d;
                      if (l.y1 === l.y2) {
                        // Mesma altura: linha reta horizontal
                        d = `M ${l.x1} ${l.y1} H ${l.x2 - 2}`;
                      } else {
                        // Alturas diferentes: cotovelo com curva suave no canto
                        // (quadratic Bézier para transição mais suave que ângulo reto)
                        d = `M ${l.x1} ${l.y1} H ${meio} Q ${meio} ${(l.y1 + l.y2) / 2} ${meio} ${l.y2} H ${l.x2 - 2}`;
                      }
                      return (
                        <g key={l.key} opacity={l.critica ? 0.95 : 0.6} style={{ cursor: "pointer" }}>
                          {/* Camada invisível grossa para facilitar click */}
                          <path d={d} fill="none" stroke="transparent" strokeWidth="16" style={{ pointerEvents: "stroke" }}
                                onClick={() => {
                                  const suc = tarefas.find(x => x.id === l.sucId);
                                  if (suc) setTarefaModal({ modo: "editar", tarefa: suc });
                                }} />
                          {/* Linha visível */}
                          <path d={d} fill="none"
                                stroke={l.critica ? "var(--arcd-text-primary)" : cInc}
                                strokeWidth={l.critica ? 2 : 1.3}
                                strokeDasharray={l.critica ? "none" : "3 2"}
                                markerEnd={l.critica ? "url(#setaDepC)" : "url(#setaDep)"}
                                style={{ pointerEvents: "none" }} />
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}

              {/* Marcos: losangos na regua */}
              {(plano.marcos || []).map(m => {
                if (!m.data) return null;
                const x = xDeData(m.data);
                const tp = TIPO_MARCO[m.tipo] || TIPO_MARCO.geral;
                return (
                  <RecordAction key={m.id} onClick={() => setMarcoModal({ modo: "editar", marco: m })}
                       title={m.nome} aria-label={`Marco ${m.nome||"sem nome"}, ${fmtDate(m.data)}`}
                       style={{ position: "absolute", left: x - 7, width: 14,
                                top: ALTURA_REGUA, zIndex: 1 }}>
                    <span style={{ position: "absolute", left: 0, top: "var(--arcd-space-half)", width: 14, height: 14, background: tp.c, transform: "rotate(45deg)", border: "2px solid var(--arcd-surface-card)",
                                  boxShadow: `0 1px 4px ${tp.c}88`,
                                  opacity: m.feito ? .5 : 1 }} />
                    <span style={{ position: "absolute", top: 0, height: tarefas.length * ALTURA_LINHA, left: 6,
                                  borderLeft: `2px dashed ${tp.c}55` }} />
                  </RecordAction>
                );
              })}
            </div>
          </div>
          <div className="planning-legend" style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1) var(--arcd-space-3)",padding:"var(--arcd-space-2) var(--arcd-space-3)",
                       fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
            {[...[["A iniciar",corTarefa({})],["Em andamento",corTarefa({progresso:1})],["Concluída",corTarefa({progresso:100})]].filter(([,cor])=>tarefas.some(t=>!t.titulo&&!estaAtrasada(t)&&corTarefa(t)===cor)),
              tarefas.some(estaAtrasada)&&["Atrasada: avanço abaixo do previsto para hoje","var(--arcd-danger-text)"],
              critico.criticas.length&&["Crítica (contorno): atrasar esta tarefa atrasa a obra",""],
              cal.pularFeriados&&cal.feriados.length&&["Feriado","color-mix(in srgb, var(--arcd-warning-text) 27%, transparent)"],
              cal.diasSemana.length<7&&["Não trabalhado","color-mix(in srgb, var(--arcd-text-secondary) 13%, transparent)"]].filter(Boolean).map(([rotulo,cor])=>
              <span key={rotulo}><i style={{display:"inline-block",width:12,height:8,...(cor?{background:cor}:{border:"2px solid var(--arcd-text-primary)"}),marginRight:"var(--arcd-space-1)"}}/>{rotulo}</span>)}
            <span><i style={{display:"inline-block",height:10,borderLeft:"2px solid var(--arcd-text-primary)",marginRight:"var(--arcd-space-1)"}}/>Hoje</span>
          </div>
          </>
        )}
      </div>

      {(plano.marcos || []).length > 0 && (
        <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-3)" }}>
          <h2 style={{ fontSize: "var(--arcd-type-card-title)", marginBottom: "var(--arcd-space-2)" }}>Marcos da obra</h2>
          {[...(plano.marcos || [])].sort((a, b) => (a.data || "").localeCompare(b.data || "")).map(m => {
            const tp = TIPO_MARCO[m.tipo] || TIPO_MARCO.geral;
            return (
              <RecordAction layout="row" key={m.id} onClick={() => setMarcoModal({ modo: "editar", marco: m })}
                   style={{ "--record-columns": "auto minmax(0,1fr) auto" }}>
                <span style={{ width: 11, height: 11, background: tp.c, transform: "rotate(45deg)",
                              flexShrink: 0, opacity: m.feito ? .4 : 1 }} />
                <span>
                  <span className="brk" style={{ display: "block", fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)",
                             color: m.feito ? "var(--arcd-text-secondary)" : "var(--arcd-text-primary)",
                             textDecoration: m.feito ? "line-through" : "none" }}>{m.nome||"Marco sem nome"}</span>
                  <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>{tp.l} · {fmtDateFull(m.data)}</span>
                </span>
                {m.feito && <Badge color={C.green}>Feito</Badge>}
              </RecordAction>
            );
          })}
        </div>
      )}

      <details className="mrc-task-disclosure" style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-1) var(--arcd-space-3)"}} open={detalhes} onToggle={event=>setDetalhes(event.currentTarget.open)}>
        <summary>Mais detalhes: orçamento em uso, linha de base e DRE</summary>
        {detalhes&&<div className="mrc-task-disclosure__body">
      <ScopeNote title="Orçamento em uso no cronograma">
        {orc ? <>
          V{orc.versionNumber||1} · {orc.nome||orc.codigo||"Orçamento sem nome"} · {planejamentoOrcamento.source==="baseline" ? "Orçamento de controle ativo."
            : planejamentoOrcamento.source==="planejamento" ? "Rascunho vinculado ao plano." : "Rascunho de referência."}
          {planejamentoOrcamento.source!=="baseline"&&" Etapas, custos e datas são preliminares. A aprovação financeira exige um orçamento de controle aprovado."}
        </> : "Sem orçamento disponível para esta obra."}
      </ScopeNote>
      {orc&&<ScopeNote title="Vínculos por item com valor">
        {contar(cobertura.semTarefa,"item","itens")} sem tarefa · {contar(cobertura.comSobreposicao,"item","itens")} em mais de uma tarefa
      </ScopeNote>}
      {podeAcessarAba(currentUser,"dre")&&<DreIntegration key={`dre-${obraId}`} kind="planning" currentUser={currentUser} obraId={obraId} year={anoDre} month={mesDre-1}/>}
      <ApprovedBaselinePanel key={obraId} data={data} obraId={obraId} currentUser={currentUser} dispatchCommand={dispatchCommand}/>
        </div>}
      </details>
      </>}

      {area==="compromissos"&&<>
      <Faixa label="Prazo e compromissos" itens={[
        ["Tarefas críticas para o prazo",cpmCanonico.criticalPath.length||"—",cpmCanonico.projectDuration?`${contar(cpmCanonico.projectDuration,"dia","dias")} do início ao fim das tarefas ligadas entre si`:"Sem atividades encadeadas"],
        ["Compromissos cumpridos na semana",ppcSemanal.total?`${Math.round(ppcSemanal.ppc*100)}%`:"—",ppcSemanal.total?`${ppcSemanal.completed} de ${ppcSemanal.total}${ppcSemanal.blocked?` · ${contar(ppcSemanal.blocked,"bloqueado","bloqueados")}`:""}`:"Sem compromisso registrado",ppcSemanal.total&&ppcSemanal.ppc<.8&&"warning"],
      ]}/>

      {(compromissosDaObra.length>0||podeConcluirCompromisso)&&<div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"center"}}>
          <h2 style={{fontSize:"var(--arcd-type-card-title)"}}>Compromissos da obra</h2>
          <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}><span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{contar(ppcSemanal.completed,"concluído","concluídos")} de {ppcSemanal.total}{ppcSemanal.blocked?` · ${contar(ppcSemanal.blocked,"bloqueado","bloqueados")}`:""}</span>{podeConcluirCompromisso&&<Btn size="sm" v="secondary" onClick={abrirNovoCompromisso}>Adicionar</Btn>}</div>
        </div>
        {novoCompromisso&&<div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-muted)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><div style={{display:"grid",gridTemplateColumns:cols(1,2,4),gap:"var(--arcd-space-2)"}}><Sel label="Atividade" error={novoCompromisso.erros?.activityId} value={novoCompromisso.activityId} onChange={mudar(setNovoCompromisso,"activityId")} options={tarefas.filter(item=>!item.titulo).map(item=>({v:item.id,l:item.nome||"Atividade"}))}/><Inp label="Compromisso" error={novoCompromisso.erros?.descricao} value={novoCompromisso.descricao} onChange={mudar(setNovoCompromisso,"descricao")} placeholder="Ex.: Assentar alvenaria do pavimento"/><Inp label="Meta" error={novoCompromisso.erros?.quantidadePrometida} type="number" value={novoCompromisso.quantidadePrometida} onChange={mudar(setNovoCompromisso,"quantidadePrometida")}/><Inp label="Data" type="date" value={novoCompromisso.data} onChange={mudar(setNovoCompromisso,"data")}/></div><div style={{marginTop:"var(--arcd-space-2)"}}><Inp label="Restrição de início (opcional)" value={novoCompromisso.blockingReason||""} onChange={mudar(setNovoCompromisso,"blockingReason")} placeholder="Ex.: aguardando entrega de material — cria como bloqueado"/></div><label style={{display:"inline-flex",alignItems:"center",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",cursor:"pointer"}}><ChoiceControl type="checkbox" checked={Boolean(novoCompromisso.criticalActivity)} onChange={event=>setNovoCompromisso(form=>({...form,criticalActivity:event.target.checked}))} style={{accentColor:"var(--arcd-warning-text)"}}/>Atividade crítica <span style={{color:"var(--arcd-text-secondary)"}}>· exige APR, permissão e equipe no avanço</span></label>{novoCompromisso.criticalActivity&&<div style={{marginTop:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Treinamentos (NR) exigidos da equipe <span style={{fontWeight:"var(--arcd-font-weight-medium)",color:"var(--arcd-text-secondary)"}}>· bloqueia o avanço se algum trabalhador estiver com o treinamento vencido</span></p><div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-1)"}}>{WORKER_TRAINING_TYPES.map(item=>{const checked=(novoCompromisso.requiredTrainings||[]).includes(item.key);return <label key={item.key} style={{display:"inline-flex",gap:"var(--arcd-space-1)",alignItems:"center",padding:"var(--arcd-space-1) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${checked?"var(--arcd-warning-text)":"var(--arcd-border-default)"}`,borderRadius:"var(--arcd-radius-control)",background:checked?"color-mix(in srgb, var(--arcd-warning-text) 3%, transparent)":"var(--arcd-surface-card)",cursor:"pointer",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}><ChoiceControl type="checkbox" checked={checked} onChange={()=>alternarTreinamentoExigido(item.key)} style={{accentColor:"var(--arcd-warning-text)"}}/>{item.label}</label>;})}</div></div>}<div style={{display:"flex",justifyContent:"flex-end",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}><Btn size="sm" v="secondary" onClick={()=>setNovoCompromisso(null)}>Cancelar</Btn><Btn size="sm" loading={enviando} onClick={()=>enviar(criarCompromissoSemanal)}>Criar compromisso</Btn></div></div>}
        {novoAvanco&&<div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-muted)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"baseline",marginBottom:"var(--arcd-space-2)"}}><div><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",letterSpacing:"var(--arcd-letter-spacing-body)",color:"var(--arcd-action-primary)"}}>Registro de produção</p><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{novoAvanco.descricao}</b></div><span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>O avanço entra na evidência do compromisso.</span></div><div style={{display:"grid",gridTemplateColumns:cols(1,2,2),gap:"var(--arcd-space-2)"}}><Inp label="Quantidade executada" type="number" error={novoAvanco.erros?.quantity} value={novoAvanco.quantity} onChange={mudar(setNovoAvanco,"quantity")}/><Inp label="Data" type="date" error={novoAvanco.erros?.data} value={novoAvanco.data} onChange={mudar(setNovoAvanco,"data")}/></div><div style={{marginTop:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Equipe vinculada <span style={{fontWeight:"var(--arcd-font-weight-medium)",color:"var(--arcd-text-secondary)"}}>· obrigatória em atividade crítica</span></p>{novoAvanco.erros?.workerIds&&<p role="alert" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-danger-text)"}}>{novoAvanco.erros.workerIds}</p>}<div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-1)"}}>{trabalhadoresDaObra.map(worker=>{const checked=(novoAvanco.workerIds||[]).includes(worker.id);return <label key={worker.id} style={{display:"inline-flex",gap:"var(--arcd-space-1)",alignItems:"center",padding:"var(--arcd-space-1) var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${checked?"var(--arcd-action-primary)":"var(--arcd-border-default)"}`,borderRadius:"var(--arcd-radius-control)",background:checked?"color-mix(in srgb, var(--arcd-action-primary) 3%, transparent)":"var(--arcd-surface-card)",cursor:"pointer",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}><ChoiceControl type="checkbox" checked={checked} onChange={()=>alternarTrabalhadorAvanco(worker.id)} style={{accentColor:"var(--arcd-action-primary)"}}/>{worker.name||worker.nome||"Colaborador"}</label>;})}{!trabalhadoresDaObra.length&&<span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)"}}>Nenhum colaborador ativo disponível para vincular.</span>}</div></div>{(novoAvanco.requiredTrainings||[]).length>0&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-warning-text)",marginTop:"var(--arcd-space-2)"}}>Exige treinamento em dia: {novoAvanco.requiredTrainings.map(key=>WORKER_TRAINING_TYPES.find(item=>item.key===key)?.label||key).join(" · ")}</p>}<div style={{display:"flex",justifyContent:"flex-end",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}><Btn size="sm" v="secondary" onClick={()=>setNovoAvanco(null)}>Cancelar</Btn><Btn size="sm" loading={enviando} onClick={()=>enviar(registrarAvanco)}>Registrar avanço</Btn></div></div>}
        <div>{(todosCompromissos?compromissosDaObra:compromissosDaObra.slice(0,8)).map(compromisso=>{
          const concluido=compromisso.status==="concluido",naoConcluido=compromisso.status==="nao_concluido",bloqueado=compromisso.status==="bloqueado",cor=concluido?C.green:(naoConcluido||bloqueado)?C.orange:C.blue;
          const meta=Math.max(0,Number(compromisso.quantidadePrometida||0)),feito=Math.max(0,Number(compromisso.quantidadeRealizada||0)),pct=meta?Math.min(100,feito/meta*100):0;
          const avancos=(avancosPorCompromisso.get(String(compromisso.id))||[]).slice().sort((a,b)=>String(b.data||"").localeCompare(String(a.data||"")));
          return <div key={compromisso.id} style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:"var(--arcd-space-3)",alignItems:"center"}}>
            <div style={{minWidth:0}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"baseline"}}><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{compromisso.descricao||"Compromisso sem descrição"}</b><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor,whiteSpace:"nowrap"}}>{concluido?"concluído":naoConcluido?"não concluído":bloqueado?"bloqueado":"em aberto"}</span></div><p style={{fontSize:"var(--arcd-type-caption)",color:bloqueado?"var(--arcd-warning-text)":"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{bloqueado?`Restrição: ${compromisso.blockingReason||"não informada"}`:`${feito} entregue de ${meta||"—"} prometido${compromisso.motivoNaoCumprimento?` · ${compromisso.motivoNaoCumprimento}`:""}`}</p><div style={{height:3,background:"var(--arcd-surface-muted)",borderRadius:"var(--arcd-radius-pill)",overflow:"hidden",marginTop:"var(--arcd-space-1)"}}><i style={{display:"block",height:"100%",width:`${pct}%`,background:cor}}/></div></div>
            {!concluido&&!naoConcluido&&podeConcluirCompromisso&&<div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"center"}}>{bloqueado?<Btn size="sm" v="secondary" onClick={()=>liberarCompromissoSemanal(compromisso)}>Liberar</Btn>:<><Btn size="sm" v="secondary" onClick={()=>abrirNovoAvanco(compromisso)}>Registrar avanço</Btn><Btn size="sm" v="secondary" onClick={()=>concluirCompromissoSemanal(compromisso)}>Concluir</Btn></>}</div>}
          </div>{avancos.length>0&&<details style={{marginTop:"var(--arcd-space-2)"}}><summary style={{cursor:"pointer",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>Evidências de produção · {avancos.length}</summary><div style={{marginTop:"var(--arcd-space-1)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>{avancos.map(avanco=>{const cancelado=avanco.status==="cancelado";return <div key={avanco.id} style={{display:"grid",gridTemplateColumns:"1fr auto",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-1) var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:cancelado?"var(--arcd-surface-muted)":"var(--arcd-surface-card)"}}><span style={{fontSize:"var(--arcd-type-caption)",color:cancelado?"var(--arcd-text-secondary)":"var(--arcd-text-primary)"}}>{fmtDate(avanco.data)} · <b>{Number(avanco.quantity||0)}</b>{cancelado?` · estornado: ${avanco.motivoCancelamento||"sem motivo"}`:""}</span>{!cancelado&&podeConcluirCompromisso&&<Btn size="sm" v="secondary" onClick={()=>estornarAvanco(avanco)}>Estornar</Btn>}</div>;})}</div></details>}</div>;
        })}{compromissosDaObra.length>8&&<div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><Btn size="sm" v="quiet" onClick={()=>setTodosCompromissos(v=>!v)}>{todosCompromissos?"Mostrar só os 8 primeiros":`8 de ${compromissosDaObra.length} · Ver todos`}</Btn></div>}{!compromissosDaObra.length&&!novoCompromisso&&<p style={{padding:"var(--arcd-space-3)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum compromisso ativo. Adicione o que será entregue nesta semana para acompanhar quanto do combinado foi cumprido.</p>}</div>
      </div>}

      <div style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}><div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"center"}}><h2 style={{fontSize:"var(--arcd-type-card-title)"}}>Restrições das próximas semanas</h2><Btn size="sm" v="secondary" loading={enviando} onClick={()=>enviar(criarLookahead)} disabled={!!lookaheadsDaObra.length}>Criar 4 semanas</Btn></div>{lookaheadsDaObra.map(lookahead=><div key={lookahead.id} style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Janela de {lookahead.horizonteSemanas} semanas · {contar(lookahead.pacotes?.length||0,"pacote","pacotes")}</p><Btn size="sm" v="secondary" onClick={()=>setNovaRestricao({id:uid(),lookaheadId:lookahead.id,pacoteId:lookahead.pacotes?.[0]?.id||"",categoria:"outro",descricao:"",dataNecessidade:today()})}>Adicionar restrição</Btn></div>{novaRestricao?.lookaheadId===lookahead.id&&<div style={{marginTop:"var(--arcd-space-2)",display:"grid",gridTemplateColumns:cols(1,2,4),gap:"var(--arcd-space-2)"}}><Sel label="Pacote" error={novaRestricao.erros?.pacoteId} value={novaRestricao.pacoteId} onChange={mudar(setNovaRestricao,"pacoteId")} options={(lookahead.pacotes||[]).map(item=>({v:item.id,l:item.descricao||item.id}))}/><Sel label="Categoria" value={novaRestricao.categoria} onChange={mudar(setNovaRestricao,"categoria")} options={["material","mao_de_obra","equipamento","seguranca","qualidade","projeto","outro"].map(value=>({v:value,l:nomeCategoria(value)}))}/><Inp label="Necessária em" type="date" value={novaRestricao.dataNecessidade} onChange={mudar(setNovaRestricao,"dataNecessidade")}/><Inp label="Restrição" error={novaRestricao.erros?.descricao} value={novaRestricao.descricao} onChange={mudar(setNovaRestricao,"descricao")}/><div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"end"}}><Btn size="sm" v="secondary" onClick={()=>setNovaRestricao(null)}>Cancelar</Btn><Btn size="sm" loading={enviando} onClick={()=>enviar(adicionarRestricao)}>Registrar</Btn></div></div>}<div style={{marginTop:"var(--arcd-space-2)"}}>{(lookahead.restricoes||[]).map(restricao=>{const liberada=restricao.status==="liberada";return <div key={restricao.id} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-0)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><span style={{fontSize:"var(--arcd-type-label)",color:liberada?"var(--arcd-text-secondary)":"var(--arcd-text-primary)"}}>{restricao.descricao} · {nomeCategoria(restricao.categoria)}</span>{liberada?<Badge color={C.green}>Liberada</Badge>:<Btn size="sm" v="secondary" onClick={()=>liberarRestricao(lookahead,restricao)}>Liberar</Btn>}</div>;})}{!(lookahead.restricoes||[]).length&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma restrição registrada.</p>}</div></div>)}{!lookaheadsDaObra.length&&<p style={{padding:"var(--arcd-space-3)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Crie uma janela de 4 semanas para antecipar material, projetos, equipe, segurança e demais bloqueios.</p>}</div>
      </>}

      {area==="desempenho"&&<>
      {/* Fisico-financeiro em destaque: previsao de custo final e eficiencia */}
      {ff.linhas.length > 0 && (
        <Faixa label="Custo das tarefas" itens={[
          ["Avanço por valor das tarefas",`${Math.round(ff.total.pctFisico)}%`,"Valor já executado ÷ valor previsto"],
          ["Custo lançado nas tarefas",fmt(ff.total.realizado),ff.total.semCustoLancado?`${contar(ff.total.semCustoLancado,"tarefa","tarefas")} com avanço e sem custo lançado`:"lançado nas tarefas"],
          ...(totalMaterialAplicado(tarefasComCusto)>0?[["Material aplicado",fmt(totalMaterialAplicado(tarefasComCusto)),"consumido do estoque nas tarefas"]]:[]),
          ["Previsão de custo final",...(ff.total.previsaoFinal==null?["Sem custo lançado","lance o custo real para projetar"]:[fmt(ff.total.previsaoFinal),...(ff.total.previsaoFinal>ff.total.previsto?["acima do orçado","danger"]:["dentro do orçado"])])],
          [<Termo key="cpi" dica="CPI: valor do que foi executado dividido pelo custo lançado. Abaixo de 1, a obra gastou mais que o previsto para o que já fez.">Eficiência de custo (CPI)</Termo>,...(ff.total.cpi==null?["-","sem custo lançado para medir"]:[ff.total.cpi.toLocaleString("pt-BR",{maximumFractionDigits:2}),...(ff.total.cpi>=1?["no custo ou abaixo"]:["gastando mais que o avanço","danger"])])],
        ]}/>
      )}

      {/* ==== FERRAMENTAS AUXILIARES ==== */}
      {tarefas.filter(t=>!t.titulo).length > 0 && (
        <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", overflow: "hidden" }}>
          {/* Abas */}
          <div style={{ padding: "var(--arcd-space-2) var(--arcd-space-2) var(--arcd-space-0)" }}>
            <TabRow tabs={[["mensal","Financeiro mensal"],["curvaS","Curva S"],["ff","Físico-financeiro"],["lob","Ritmo por frente"],["base","Planejado × Realizado"]]} active={aba} onChange={setAba}/>
          </div>

          <div style={{ padding: "var(--arcd-space-3)" }}>
            {/* --- FINANCEIRO MENSAL --- */}
            {aba === "mensal" && (
              distMensal.length === 0
                ? <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)" }}>Defina datas nas tarefas para ver o financeiro por mês.</p>
                : (
                  <div>
                    <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginBottom: "var(--arcd-space-3)", lineHeight: "var(--arcd-line-height-normal)" }}>
                      Custo planejado, distribuído pelos dias úteis de cada tarefa. A barra cheia é o maior mês.
                    </p>
                    {(() => {
                      const maxMes = Math.max(...distMensal.map(d => d.valor));
                      return distMensal.map(d => (
                        <div key={d.mes} style={{ marginBottom: "var(--arcd-space-3)" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--arcd-space-1)" }}>
                            <span style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{fmtMesAno(d.mes + "-01")}</span>
                            <span style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{fmt(d.valor)}</span>
                          </div>
                          <div style={{ height: 8, background: "var(--arcd-border-default)", borderRadius: "var(--arcd-radius-pill)", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${(d.valor / maxMes) * 100}%`,
                                          background: "var(--arcd-action-primary)", borderRadius: "var(--arcd-radius-pill)" }} />
                          </div>
                          <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>acumulado {fmt(d.acumulado)}</p>
                        </div>
                      ));
                    })()}
                  </div>
                )
            )}

            {/* --- CURVA S --- */}
            {aba === "curvaS" && (
              dadosS.length === 0
                ? <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)" }}>Sem dados para a curva S ainda.</p>
                : (
                  <div>
                    <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginBottom: "var(--arcd-space-3)", lineHeight: "var(--arcd-line-height-normal)" }}>
                      Custo acumulado por semana, em % do total: 40% na semana 8 quer dizer que, até ali, 40% do custo estava previsto. As barras mostram o peso de cada semana.{ffMensalReal.totalGeral>0?" O realizado considera só o custo lançado nas tarefas, em % do que já foi lançado.":" Ainda não há custo lançado nas tarefas: só o planejado aparece."}
                    </p>
                    <CurvaSGrafico dados={dadosS} real={ffMensalReal} />
                  </div>
                )
            )}

            {aba === "lob" && (
              linhaBalanco.lines.length===0
                ? <div style={{padding:"var(--arcd-space-2) var(--arcd-space-0)"}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Ainda não há frentes repetitivas configuradas.</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:"var(--arcd-line-height-normal)"}}>Abra uma tarefa, informe o mesmo grupo repetitivo e a frente ou pavimento. Esta aba mostrará o ritmo e avisará se a sequência for invertida.</p></div>
                : <div><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-3)",lineHeight:"var(--arcd-line-height-normal)"}}>Cada faixa representa a passagem de uma equipe pelas frentes. O ritmo é a distância entre os inícios: se a equipe começa um pavimento a cada 5 dias, o ritmo é de 5 dias.</p><div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>{linhaBalanco.lines.map(line=>{const warning=line.reversed.length>0||!line.stable;const color=warning?C.orange:C.blue;return <div key={line.group} style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:`var(--arcd-border-width) solid ${color}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-card)"}}><div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"baseline",flexWrap:"wrap"}}><b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{line.group}</b><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:warning?"var(--arcd-warning-text)":"var(--arcd-text-secondary)"}}>{line.cadenceDays==null?"ritmo indisponível":`${contarDecimal(line.cadenceDays,"dia","dias")} por frente`}</span></div><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(105px,1fr))",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>{line.entries.map(entry=><div key={entry.activityId} style={{padding:"var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-muted)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>Frente {entry.front}</p><b style={{display:"block",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{fmtDate(entry.start)} → {fmtDate(entry.finish)}</b><p style={{fontSize:"var(--arcd-type-caption)",color:entry.progress>=100?"var(--arcd-success-text)":"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{Math.round(Number(entry.progress||0))}% físico</p></div>)}</div>{warning&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-warning-text)",marginTop:"var(--arcd-space-2)"}}>{line.reversed.length?"Sequência invertida entre frentes: revise as datas antes de mobilizar a equipe.":"Ritmo irregular entre frentes: confira a continuidade da equipe."}</p>}</div>;})}</div></div>
            )}

            {/* --- FISICO-FINANCEIRO --- */}
            {aba === "ff" && (() => {
              const ffM = ffModo === "realizado" ? ffMensalReal : ffMensalPrev;
              const mesesVisiveis = ffM.meses.filter(m => !ffMesesOcultos.includes(m));
              const fmtMesCol = m => { const [y,mm] = m.split("-"); return `${monthName(Number(mm)-1)} ${y}`; };
              return (
                <div>
                  {/* Cabecalho: modo previsto/realizado + seletor de colunas */}
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:"var(--arcd-space-2)", flexWrap:"wrap", marginBottom:"var(--arcd-space-3)" }}>
                    <div style={{ display:"flex", gap:"var(--arcd-space-1)", background:"var(--arcd-surface-muted)", borderRadius:"var(--arcd-box-radius)", padding:"var(--arcd-space-half)" }}>
                      {[["previsto","Previsto"],["realizado","Realizado"]].map(([v,l]) => (
                        <StandardButton variant="secondary" key={v} aria-pressed={ffModo===v} onClick={()=>setFfModo(v)}>{l}</StandardButton>
                      ))}
                    </div>
                    {ffM.meses.length > 0 && (
                      <details style={{ position:"relative" }}>
                        <summary style={{ listStyle:"none", cursor:"pointer", fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color:"var(--arcd-action-primary)",
                          border:"var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-1) var(--arcd-space-3)", userSelect:"none" }}>
                          Colunas ({mesesVisiveis.length}/{ffM.meses.length})
                        </summary>
                        <div style={{ position:"absolute", right:0, top:"110%", zIndex:20, background:"var(--arcd-surface-card)",
                          border:"var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius:"var(--arcd-box-radius)", boxShadow:`0 8px 24px ${C.shadow}`,
                          padding:"var(--arcd-space-2)", minWidth:170, maxHeight:260, overflowY:"auto" }}>
                          {ffM.meses.map(m => {
                            const oculta = ffMesesOcultos.includes(m);
                            return (
                              <label key={m} style={{ display:"flex", alignItems:"center", gap:"var(--arcd-space-2)", padding:"var(--arcd-space-1)",
                                cursor:"pointer", fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-primary)" }}>
                                <ChoiceControl type="checkbox" checked={!oculta}
                                  onChange={()=>setFfMesesOcultos(prev => oculta ? prev.filter(x=>x!==m) : [...prev, m])} />
                                {fmtMesCol(m)}
                              </label>
                            );
                          })}
                        </div>
                      </details>
                    )}
                  </div>

                  <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginBottom: "var(--arcd-space-2)", lineHeight: "var(--arcd-line-height-normal)" }}>
                    {ffModo === "previsto"
                      ? "Custo previsto de cada etapa distribuído pelos meses, conforme os dias úteis do planejamento. Cada célula mostra o valor e o % da etapa naquele mes."
                      : "Custo lançado em cada etapa (sem lançamento, fica zerada), distribuído pelos meses."}
                  </p>

                  {ffM.linhas.length === 0 ? (
                    <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)" }}>Defina datas e custos nas tarefas para ver o físico-financeiro mensal.</p>
                  ) : (
                    <div style={{ overflowX: "auto", border:"var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius:"var(--arcd-box-radius)" }}>
                      <table className="arcd-data-table__table" style={{ borderCollapse: "collapse", minWidth: 520, width:"100%" }}>
                        <thead>
                          <tr style={{ background:"var(--arcd-surface-muted)" }}>
                            <th style={{ textAlign:"left", padding:"var(--arcd-space-2)", position:"sticky", left:0, background:"var(--arcd-surface-muted)", zIndex:2, minWidth:170, color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)",  borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)" }}>Item</th>
                            <th style={{ textAlign:"right", padding:"var(--arcd-space-2)", color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)",  borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)", borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)", minWidth:90 }}>Total</th>
                            {mesesVisiveis.map(m => (
                              <th key={m} style={{ textAlign:"right", padding:"var(--arcd-space-2)", color:"var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)",  borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)", borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)", minWidth:92, whiteSpace:"nowrap" }}>{fmtMesCol(m)}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {ffM.linhas.map((l, i) => (
                            <tr key={l.id} style={{ borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)", background: i%2 ? "transparent" : "color-mix(in srgb, var(--arcd-surface-muted) 33%, transparent)" }}>
                              <td className="brk" style={{ padding:"var(--arcd-space-2)", position:"sticky", left:0, zIndex:1, background: i%2 ? "var(--arcd-surface-elevated)" : "var(--arcd-surface-muted)", fontWeight:"var(--arcd-font-weight-semibold)", color:"var(--arcd-text-primary)", minWidth:170 }}>{l.nome}</td>
                              <td style={{ padding:"var(--arcd-space-2)", textAlign:"right", borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                                <div style={{ fontWeight:"var(--arcd-font-weight-semibold)", color:"var(--arcd-text-primary)" }}>{fmtCompact(l.total)}</div>
                                <div style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>100%</div>
                              </td>
                              {mesesVisiveis.map(m => {
                                const v = l.porMes[m] || 0;
                                const pct = l.total ? (v/l.total*100) : 0;
                                return (
                                  <td key={m} style={{ padding:"var(--arcd-space-2)", textAlign:"right", borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                                    {v > 0 ? (
                                      <>
                                        <div style={{ fontWeight:"var(--arcd-font-weight-semibold)", color:"var(--arcd-text-primary)" }}>{fmtCompact(v)}</div>
                                        <div style={{ fontSize:"var(--arcd-type-caption)", color: pct>=50?"var(--arcd-action-primary)":"var(--arcd-text-secondary)" }}>{pct1(pct)}</div>
                                      </>
                                    ) : <span style={{ color:"var(--arcd-border-default)" }}>—</span>}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ background:"var(--arcd-surface-muted)", borderTop:"2px solid var(--arcd-border-default)" }}>
                            <td style={{ padding:"var(--arcd-space-2)", position:"sticky", left:0, background:"var(--arcd-surface-muted)", zIndex:1, fontWeight:"var(--arcd-font-weight-semibold)", color:"var(--arcd-text-primary)" }}>Total do período</td>
                            <td style={{ padding:"var(--arcd-space-2)", textAlign:"right", borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                              <div style={{ fontWeight:"var(--arcd-font-weight-semibold)", color:"var(--arcd-action-primary)" }}>{fmtCompact(ffM.totalGeral)}</div>
                              <div style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>100%</div>
                            </td>
                            {mesesVisiveis.map(m => {
                              const v = ffM.totalPorMes[m] || 0;
                              const pct = ffM.totalGeral ? (v/ffM.totalGeral*100) : 0;
                              return (
                                <td key={m} style={{ padding:"var(--arcd-space-2)", textAlign:"right", borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                                  <div style={{ fontWeight:"var(--arcd-font-weight-semibold)", color:"var(--arcd-action-primary)" }}>{fmtCompact(v)}</div>
                                  <div style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>{pct1(pct)}</div>
                                </td>
                              );
                            })}
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}

                  {/* Resumo de indicadores de desempenho (mantido do FF anterior) */}
                  <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-3)", flexWrap: "wrap" }}>
                    <MiniFF label="Previsto total" v={fmt(ff.total.previsto)} c={C.text} />
                    <MiniFF label="Valor agregado" v={fmt(ff.total.valorAgregado)} c={C.blue} />
                    <MiniFF label="Realizado" v={fmt(ff.total.realizado)} c={C.purple} />
                    <MiniFF label="Previsão final" v={ff.total.previsaoFinal == null ? "Sem custo lançado" : fmt(ff.total.previsaoFinal)}
                            c={ff.total.previsaoFinal == null ? C.muted : ff.total.previsaoFinal > ff.total.previsto ? C.red : C.green} />
                  </div>
                </div>
              );
            })()}

            {/* --- PLANEJADO x REALIZADO (linha de base) --- */}
            {aba === "base" && (
              <div>
                {/* ── AUTOMÁTICO: medição x reta do cronograma ─────────────
                    Não depende de digitar datas reais nem de linha de base:
                    o desvio nasce do progresso medido (medição/diário). */}
                <div style={{ marginBottom: "var(--arcd-space-4)" }}>
                  <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)", letterSpacing: "var(--arcd-letter-spacing-body)", marginBottom: "var(--arcd-space-1)" }}>
                    Desvio automático · medição x cronograma
                  </p>
                  <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginBottom: "var(--arcd-space-2)", lineHeight: "var(--arcd-line-height-normal)" }}>
                    Para cada etapa, o sistema calcula em que dia o cronograma previa chegar ao avanço que a medição registrou.
                    A distância desse dia até hoje é o desvio: <b style={{ color: "var(--arcd-danger-text)" }}>+</b> dias atrasada, <b style={{ color: "var(--arcd-action-primary)" }}>−</b> dias adiantada.
                  </p>

                  <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginBottom: "var(--arcd-space-3)", flexWrap: "wrap" }}>
                    <MiniFF label="Desvio da obra" v={`${autoCmp.resumo.desvioObra > 0 ? "+" : ""}${autoCmp.resumo.desvioObra}d`}
                            c={autoCmp.resumo.desvioObra > 0 ? C.red : autoCmp.resumo.desvioObra < 0 ? C.blue : C.green} />
                    <MiniFF label="Atrasadas" v={String(autoCmp.resumo.atrasadas)} c={autoCmp.resumo.atrasadas ? C.red : C.muted} />
                    <MiniFF label="Adiantadas" v={String(autoCmp.resumo.adiantadas)} c={autoCmp.resumo.adiantadas ? C.blue : C.muted} />
                    <MiniFF label="No prazo" v={String(autoCmp.resumo.noPrazo)} c={C.green} />
                    <MiniFF label="Concluídas" v={String(autoCmp.resumo.concluidas)} c={C.green} />
                    <MiniFF label="Futuras" v={String(autoCmp.resumo.futuras)} c={C.muted} />
                    <MiniFF label="Pior atraso" v={`${autoCmp.resumo.piorAtraso}d`} c={autoCmp.resumo.piorAtraso > 0 ? C.red : C.green} />
                  </div>

                  <div style={{ overflowX: "auto" }}>
                    <table className="arcd-data-table__table" style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr style={{ borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                          <th style={{ textAlign: "left", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Etapa / tarefa</th>
                          <th style={{ textAlign: "center", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Período planejado</th>
                          <th style={{ textAlign: "center", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Medido x previsto hoje</th>
                          <th style={{ textAlign: "right", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Desvio</th>
                        </tr>
                      </thead>
                      <tbody>
                        {autoCmp.linhas.map(l => {
                          const corDesv = l.situacao === "atrasada" ? C.red
                            : l.situacao === "adiantada" ? C.blue
                            : l.situacao === "futura" || l.situacao === "sem-datas" ? C.muted : C.green;
                          const rotulo = l.situacao === "sem-datas" ? "sem datas"
                            : l.situacao === "futura" ? "futura"
                            : l.concluida && !l.desvio ? "concluída"
                            : l.desvio > 0 ? `+${l.desvio}d`
                            : l.desvio < 0 ? `${l.desvio}d`
                            : "no prazo";
                          return (
                            <tr key={l.id} style={{ borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)", background: l.titulo ? "var(--arcd-surface-muted)" : "transparent" }}>
                              <td className="brk" style={{ padding: "var(--arcd-space-2)", color: "var(--arcd-text-primary)", maxWidth: 160, fontWeight: l.titulo ? 600 : 500 }}>
                                {l.nome}
                                {l.concluida && <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-success-text)", marginLeft: "var(--arcd-space-1)" }}>100%</span>}
                                {critico.criticas.includes(l.id) && <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-secondary)", marginLeft: "var(--arcd-space-1)" }}>Crítica</span>}
                              </td>
                              <td style={{ padding: "var(--arcd-space-2)", textAlign: "center", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-table)" }}>
                                {l.inicio ? `${fmtDate(l.inicio)} → ${fmtDate(l.fim)}` : "—"}
                              </td>
                              <td style={{ padding: "var(--arcd-space-2)", textAlign: "center", fontSize:"var(--arcd-type-table)" }}>
                                {l.pctPrevisto == null ? <span style={{ color: "var(--arcd-text-secondary)" }}>—</span> : (
                                  <>
                                    <b style={{ color: l.pctMedido + 0.5 < l.pctPrevisto ? "var(--arcd-danger-text)" : "var(--arcd-text-primary)" }}>{Math.round(l.pctMedido)}%</b>
                                    <span style={{ color: "var(--arcd-text-secondary)" }}> de {Math.round(l.pctPrevisto)}%</span>
                                    {l.origemProgresso === "diario" && <small style={{ display: "block", fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)" }}>medição de {fmtDate(l.ultimaMedicao)}</small>}
                                  </>
                                )}
                              </td>
                              <td style={{ padding: "var(--arcd-space-2)", textAlign: "right", fontWeight:"var(--arcd-font-weight-semibold)", color: corDesv }}>{rotulo}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-2)", lineHeight: "var(--arcd-line-height-normal)" }}>
                    Desvios em dias corridos. O desvio da obra é a média ponderada pelo custo de cada etapa — uma etapa cara atrasada pesa mais que várias baratas adiantadas.
                    Etapa sem medição depois do início conta cada dia como atraso.
                  </p>
                </div>

                <Divider />
                <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)", letterSpacing: "var(--arcd-letter-spacing-body)", margin: "var(--arcd-space-3) var(--arcd-space-0) var(--arcd-space-2)" }}>
                  Fotografia de datas (não entra no SPI)
                </p>
                {!compBase.temBaseline ? (
                  <div style={{ textAlign: "center", padding: "var(--arcd-space-4) var(--arcd-space-3)" }}>
                    <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)", lineHeight: "var(--arcd-line-height-normal)", marginBottom: "var(--arcd-space-3)" }}>
                      Ainda não há fotografia. Ela guarda as datas de hoje do cronograma;
                      depois, conforme as datas e custos mudam, você vê o
                      desvio contra o plano original — atrasos, adiantamentos e estouro
                      de custo.
                    </p>
                    <Btn v="secondary" onClick={salvarBaseline}>Salvar fotografia de datas</Btn>
                  </div>
                ) : (
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)", flexWrap: "wrap", marginBottom: "var(--arcd-space-3)" }}>
                      <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>
                        Fotografia de <b>{fmtDate(plano.baselineData)}</b> · {contar(compBase.linhas.length,"tarefa","tarefas")}
                      </p>
                      <div style={{ display: "flex", gap: "var(--arcd-space-1)" }}>
                        <Btn size="sm" v="secondary" onClick={salvarBaseline}>Refazer fotografia</Btn>
                        <Btn size="sm" v="secondary" onClick={limparBaseline}>Remover fotografia</Btn>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginBottom: "var(--arcd-space-3)", flexWrap: "wrap" }}>
                      <MiniFF label="No prazo" v={String(compBase.resumo.noPrazo)} c={C.green} />
                      <MiniFF label="Atrasadas" v={String(compBase.resumo.atrasadas)} c={compBase.resumo.atrasadas ? C.red : C.muted} />
                      <MiniFF label="Adiantadas" v={String(compBase.resumo.adiantadas)} c={C.blue} />
                      <MiniFF label="Sem realizado" v={String(compBase.resumo.semRealizado)} c={C.muted} />
                      <MiniFF label="Pior atraso" v={`${compBase.resumo.piorAtraso}d`} c={compBase.resumo.piorAtraso > 0 ? C.red : C.green} />
                      <MiniFF label="Desvio de custo"
                              v={`${compBase.resumo.desvioCustoTotal >= 0 ? "+" : ""}${fmt(compBase.resumo.desvioCustoTotal)}`}
                              c={compBase.resumo.desvioCustoTotal > 0 ? C.red : C.green} />
                    </div>

                    <div style={{ overflowX: "auto" }}>
                      <table className="arcd-data-table__table" style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr style={{ borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                            <th style={{ textAlign: "left", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Tarefa</th>
                            <th style={{ textAlign: "center", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Início base → realizado/atual</th>
                            <th style={{ textAlign: "center", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Fim base → realizado/atual</th>
                            <th style={{ textAlign: "right", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Desvio</th>
                            <th style={{ textAlign: "right", padding: "var(--arcd-space-1) var(--arcd-space-2)", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)" }}>Custo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {compBase.linhas.map(l => {
                            const corDesv = l.situacao === "atrasada" ? C.red
                              : l.situacao === "adiantada" ? C.blue
                              : l.situacao === "sem-realizado" ? C.muted : C.green;
                            return (
                              <tr key={l.id} style={{ borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                                <td className="brk" style={{ padding: "var(--arcd-space-2)", color: "var(--arcd-text-primary)", maxWidth: 150 }}>
                                  {l.nome}
                                  {critico.criticas.includes(l.id) && <span style={{ fontSize:"var(--arcd-type-caption)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-secondary)", marginLeft: "var(--arcd-space-1)" }}>Crítica</span>}
                                </td>
                                <td style={{ padding: "var(--arcd-space-2)", textAlign: "center", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-table)" }}>
                                  {fmtDate(l.baseIni)} → {l.comparadoIni ? fmtDate(l.comparadoIni) : "—"}
                                  {l.fonteIni && <small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{l.fonteIni}</small>}
                                </td>
                                <td style={{ padding: "var(--arcd-space-2)", textAlign: "center", color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-table)" }}>
                                  {fmtDate(l.baseFim)} → {l.comparadoFim ? fmtDate(l.comparadoFim) : "—"}
                                  {l.fonteFim && <small style={{display:"block",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{l.fonteFim}</small>}
                                </td>
                                <td style={{ padding: "var(--arcd-space-2)", textAlign: "right", fontWeight:"var(--arcd-font-weight-semibold)", color: corDesv }}>
                                  {l.situacao === "sem-realizado" ? "sem realizado"
                                    : l.desvFim > 0 ? `+${l.desvFim}d`
                                    : l.desvFim < 0 ? `${l.desvFim}d` : "no prazo"}
                                </td>
                                <td style={{ padding: "var(--arcd-space-2)", textAlign: "right", fontWeight:"var(--arcd-font-weight-semibold)",
                                             color: l.desvCusto > 0 ? "var(--arcd-danger-text)" : l.desvCusto < 0 ? "var(--arcd-success-text)" : "var(--arcd-text-secondary)" }}>
                                  {l.desvCusto === 0 ? "—" : `${l.desvCusto > 0 ? "+" : ""}${fmt(l.desvCusto)}`}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-2)", lineHeight: "var(--arcd-line-height-normal)" }}>
                      Datas reais prevalecem. Na ausência delas, a comparação usa a programação atual como previsão.
                      O término define o desvio; quando o término não mudou, compara-se o início. <b style={{ color: "var(--arcd-danger-text)" }}>+</b> atrasou, <b style={{ color: "var(--arcd-action-primary)" }}>−</b> adiantou.
                      O custo compara o custo real lançado (ou o previsto, se não houver real) com o custo da fotografia.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      </>}

      {/* ==== MODAIS ==== */}
      {tarefaModal?.modo === "addEtapa" && (
        <Modal title="Adicionar etapa ao cronograma" onClose={() => setTarefaModal(null)}>
          <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-secondary)", marginBottom: "var(--arcd-space-3)", lineHeight: "var(--arcd-line-height-normal)" }}>
            Estas etapas do orçamento ainda não estão no cronograma. Ao adicionar,
            a tarefa já vem com o custo da etapa.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-1)" }}>
            {etapasLivres.map(e => (
              <RecordAction layout="row" key={e.id} onClick={() => { adicionarEtapa(e.id); setTarefaModal(null); }}
                      style={{"--record-columns":"minmax(0, 1fr) auto"}}>
                <span style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{e.nome}</span>
                <span style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-action-primary)" }}>{fmt(custoEtapa(orc, e.id))}</span>
              </RecordAction>
            ))}
          </div>
        </Modal>
      )}

      {(tarefaModal?.modo === "editar") && (
        <ModalTarefa
          tarefa={tarefaModal.tarefa}
          onMaterials={()=>{setSupplyTaskId(tarefaModal.tarefa.id);setTarefaModal(null);requestAnimationFrame(()=>document.querySelector(".planning-purchase-needs")?.scrollIntoView({block:"start"}));}}
          materialAplicado={custoApropriadoPorTarefa(data.movEstoque, obraId).get(String(tarefaModal.tarefa?.id))?.material || 0}
          cal={cal}
          tarefas={tarefas}
          onSalvar={salvarTarefaEVinculos}
          onRemover={async () => {
            const {id,nome} = tarefaModal.tarefa;
            if (!await confirmar({title:`Remover “${nome}” do cronograma?`,description:"As datas, o realizado e os vínculos desta tarefa saem junto. O orçamento não muda.",confirmLabel:"Remover tarefa",tone:"danger"})) return;
            removerTarefa(id); setTarefaModal(null);
          }}
          onClose={() => setTarefaModal(null)}
        />
      )}

      {marcoModal && (
        <ModalMarco
          marco={marcoModal.marco}
          onSalvar={upsertMarco}
          onRemover={marcoModal.modo === "editar" ? async () => {
            const {id,nome} = marcoModal.marco;
            if (!await confirmar({title:`Remover o marco “${nome}”?`,confirmLabel:"Remover marco",tone:"danger"})) return;
            removerMarco(id); setMarcoModal(null);
          } : null}
          onClose={() => setMarcoModal(null)}
        />
      )}

      {exportA2Modal && (
        <Modal title="Exportar cronograma em A2" onClose={()=>setExportA2Modal(false)} wide>
          <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginBottom:"var(--arcd-space-3)"}}>
            Escolha quais colunas devem aparecer. A exportação abre a impressao do navegador em <b>A2 paisagem</b>, ajustada para uma ou duas folhas. Selecione “Salvar como PDF” no destino da impressora.
          </p>
          <div style={{display:"grid",gridTemplateColumns:cols(1,2,2),gap:"var(--arcd-space-3)"}}>
            <div style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-2)"}}>Colunas da exportação</p>
              {COLS_CRONO_DEF.map(c=><label key={c.id} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-1) var(--arcd-space-0)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",cursor:c.fixa?"default":"pointer"}}>
                <ChoiceControl type="checkbox" checked={c.fixa?true:!!exportA2Cols[c.id]} disabled={c.fixa}
                  onChange={()=>!c.fixa&&setExportA2Cols(v=>({...v,[c.id]:!v[c.id]}))}
                  />{c.label}{c.fixa&&<span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>(obrigatória)</span>}
              </label>)}
            </div>
            <div style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-2)"}}>Quantidade de folhas</p>
              {[1,2].map(n=><label key={n} style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"flex-start",padding:"var(--arcd-space-2) var(--arcd-space-0)",cursor:"pointer",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
                <ChoiceControl type="radio" name="folhasA2" checked={exportA2Folhas===n} onChange={()=>setExportA2Folhas(n)} style={{marginTop:"var(--arcd-space-half)",accentColor:"var(--arcd-action-primary)"}}/>
                <span><b>{contar(n,"folha","folhas")} A2 em paisagem</b><small style={{display:"block",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:"var(--arcd-line-height-normal)"}}>{n===1?"Todo o período comprimido em uma folha.":"O período é dividido ao meio, com melhor legibilidade."}</small></span>
              </label>)}
              <div style={{marginTop:"var(--arcd-space-3)",padding:"var(--arcd-space-2)",background:"var(--arcd-surface-muted)",borderRadius:"var(--arcd-radius-control)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
                Período: <b style={{color:"var(--arcd-text-primary)"}}>{fmtDate(GANTT_INI)} a {fmtDate(somaDias(GANTT_INI,totalDias-1))}</b><br/>Atividades: <b style={{color:"var(--arcd-text-primary)"}}>{tarefas.length}</b>
              </div>
            </div>
          </div>
          <div style={{display:"flex",justifyContent:"flex-end",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)"}}>
            <Btn v="secondary" onClick={()=>setExportA2Modal(false)}>Cancelar</Btn>
            <Btn onClick={exportarCronogramaA2}><Ic n="download"/> Gerar A2</Btn>
          </div>
        </Modal>
      )}

      {calModal && (
        <ModalCalendario
          cal={cal}
          onSalvar={(c) => { salvarCalendario(c); setCalModal(false); }}
          onClose={() => setCalModal(false)}
        />
      )}

      {vincPreview && (
        <Modal title="Vínculos propostos pela IA" onClose={()=>setVincPreview(null)} wide>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginBottom:"var(--arcd-space-2)"}}>
            A ordem do orçamento não muda. Confira do que cada tarefa depende e o que ela libera.
          </p>
          <div style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",overflow:"hidden",maxHeight:420,overflowY:"auto"}}>
            {vincPreview.linhas.map((l,i)=><div key={l.id} style={{padding:"var(--arcd-space-2)",borderBottom:i<vincPreview.linhas.length-1?"var(--arcd-border-width) solid var(--arcd-border-default)":"none"}}>
              <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{i+1}. {l.nome}</p>
                <span style={{fontSize:"var(--arcd-type-caption)",color:l.alterada?"var(--arcd-warning-text)":"var(--arcd-text-secondary)",whiteSpace:"nowrap"}}>
                  {fmtDate(l.inicio)} - {fmtDate(l.fim)}{l.alterada?" · data ajustada":""}
                </span>
              </div>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                Depende de: <b style={{color:"var(--arcd-action-primary)"}}>{l.antecessoras.join(", ")||"nenhuma"}</b>
              </p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
                Libera: <b style={{color:"var(--arcd-success-text)"}}>{l.sucessoras.join(", ")||"nenhuma"}</b>
              </p>
            </div>)}
          </div>
          <div style={{display:"flex",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)"}}>
            <Btn v="secondary" onClick={()=>setVincPreview(null)} full>Cancelar</Btn>
            <Btn onClick={aplicarVinculosIA} full><Ic n="check"/> Aplicar vínculos</Btn>
          </div>
        </Modal>
      )}

      {iaModal && (
        <Modal title="Orientação técnica (IA)" onClose={() => setIaModal(null)} wide>
          <div style={{ whiteSpace: "pre-wrap", fontSize: "var(--arcd-type-body)", lineHeight: "var(--arcd-line-height-normal)", color: "var(--arcd-text-primary)" }}>
            {iaModal.texto}
          </div>
        </Modal>
      )}

      {/* QUESTIONARIO DE PLANEJAMENTO: a IA pergunta e preenche o cronograma */}
      {questModal && (
        <QuestionarioPlanejamento
          orc={orc}
          plano={plano}
          onGerar={gerarCronogramaDoQuestionario}
          onClose={() => setQuestModal(false)}
        />
      )}

      {/* PREVIA do cronograma proposto: operador aprova ou descarta */}
      {questPreview && (
        <Modal title="Cronograma proposto pela IA" onClose={() => setQuestPreview(null)} wide>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
            <div style={{ display: "grid", gridTemplateColumns: cols(2,3,3), gap: "var(--arcd-space-2)" }}>
              <MiniKpi label="Início" value={fmtDate(questPreview.resumo.inicio)} cor={C.blue} />
              <MiniKpi label="Fim previsto" value={fmtDate(questPreview.resumo.fim)} cor={C.yellow} />
              <MiniKpi label="Duração"
                       value={`${questPreview.resumo.diasCorridos + 1} corridos / ${questPreview.resumo.diasUteisProjeto} trabalho`}
                       cor={questPreview.resumo.dentroDoPrazo ? C.green : C.red}
                       sub={questPreview.resumo.dentroDoPrazo ? "dentro do prazo" : "acima do prazo desejado"} />
            </div>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
              Prazo limite: <b>{fmtDate(questPreview.resumo.fimAlvo)}</b> · calendário: {contar(questPreview.diasSemana.length,"dia","dias")}/semana,
              {questPreview.calendario?.pularFeriados
                ? ` com ${contar(questPreview.resumo.feriadosConsiderados,"feriado","feriados")} dentro do prazo`
                : " sem retirar feriados"}.
            </p>

            {questPreview.avisos.length > 0 && (
              <div className="arcd-tint is-warning">
                <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-warning-text)", marginBottom: "var(--arcd-space-1)" }}>
                  Observações de boa prática
                </p>
                {questPreview.avisos.map((a, i) => (
                  <p key={i} style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-muted)", lineHeight: "var(--arcd-line-height-normal)", marginBottom: "var(--arcd-space-half)" }}>- {a}</p>
                ))}
              </div>
            )}

            {/* Lista das tarefas propostas, na ordem imutavel do orcamento */}
            <div style={{ border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-radius-control)", overflow: "hidden" }}>
              {questPreview.tarefas.map((t, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: "var(--arcd-space-2)",
                     padding: "var(--arcd-space-2) var(--arcd-space-3)", borderBottom: i < questPreview.tarefas.length-1 ? "var(--arcd-border-width) solid var(--arcd-border-default)" : "none" }}>
                  <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-primary)", minWidth: 0 }}>
                    <b style={{ color: "var(--arcd-text-secondary)" }}>{i+1}.</b> {t.nome}
                  </span>
                  <span style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", whiteSpace: "nowrap", flexShrink: 0 }}>
                    {fmtDate(t.inicio)} - {fmtDate(t.fim)}
                  </span>
                </div>
              ))}
            </div>

            {questIA && (
              <div className="arcd-tint">
                <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-action-primary)", marginBottom: "var(--arcd-space-1)" }}>Parecer da IA</p>
                <div style={{ whiteSpace: "pre-wrap", fontSize:"var(--arcd-type-label)", lineHeight: "var(--arcd-line-height-normal)", color: "var(--arcd-text-primary)" }}>{questIA}</div>
              </div>
            )}

            <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", lineHeight: "var(--arcd-line-height-normal)" }}>
              A ordem e os dados permanecem iguais aos do orçamento. Ao aplicar, entram no cronograma as datas,
              durações e dependências técnicas; tudo continua ajustável pelo operador.
            </p>

            <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
              <Btn v="secondary" onClick={() => setQuestPreview(null)}>Descartar</Btn>
              {!questIA && <Btn v="secondary" onClick={comentarCronogramaIA}><Ic n="brain" s={13}/> Pedir parecer</Btn>}
              <Btn onClick={aplicarCronogramaProposto} style={{ marginLeft: "auto" }}>
                <Ic n="check"/> Aplicar ao cronograma
              </Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// Questionario de planejamento: perguntas com boas praticas embutidas. Coleta
// inicio, prazo, dias/semana, ritmo e paralelismo, e devolve as respostas.
function QuestionarioPlanejamento({ orc, plano, onGerar, onClose }) {
  const nEtapas = (orc?.etapas || []).length;
  const [resp, setResp] = useState({
    inicio: plano?.inicio || today(), prazoMeses: "",
    diasSemana: String((plano?.diasSemana||[]).length === 5 ? 5 : 6),
    ritmo: "normal", paralelo: "sim",
    usarFeriados: "",
  });
  const set = (k) => (v) => setResp(r => ({ ...r, [k]: v }));

  const podeGerar = nEtapas > 0 && Number(resp.prazoMeses) > 0 && !!resp.usarFeriados;

  return (
    <Modal title="Planejar obra com IA" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", lineHeight: "var(--arcd-line-height-normal)" }}>
          Responda algumas perguntas. O planejamento preserva exatamente a ordem do orçamento
          e distribui apenas datas e durações conforme o calendário de trabalho, as boas práticas
          e o prazo limite informado.
        </p>

        {nEtapas === 0 ? (
          <div className="arcd-tint is-warning">
            <p style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-warning-text)", fontWeight:"var(--arcd-font-weight-semibold)", lineHeight: "var(--arcd-line-height-normal)" }}>
              Esta obra ainda não tem etapas no orçamento. Crie o orçamento com etapas antes de planejar.
            </p>
          </div>
        ) : (
          <>
            <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-muted)" }}>
              {contar(nEtapas,"etapa do orçamento será organizada","etapas do orçamento serão organizadas")} no cronograma.
            </p>

            <Inp label="Quando a obra começa?" type="date" value={resp.inicio} onChange={set("inicio")} />

            <Inp label="Prazo desejado (meses) *" type="number" value={resp.prazoMeses}
                 onChange={set("prazoMeses")} placeholder="Ex.: 8" />

            <Sel label="Dias trabalhados na semana" value={resp.diasSemana} onChange={set("diasSemana")}
                 options={[{ v:"6", l:"Segunda a sábado" }, { v:"5", l:"Segunda a sexta" }]} />

            <Sel label="Utilizar os feriados já cadastrados no aplicativo? *"
                 value={resp.usarFeriados} onChange={set("usarFeriados")}
                 options={[{v:"",l:"Selecione..."},{v:"sim",l:"Sim, retirar dos dias de trabalho"},{v:"nao",l:"Não, considerar dias normais"}]} />

            <Sel label="Ritmo da equipe" value={resp.ritmo} onChange={set("ritmo")}
                 options={[
                   { v:"folgado",  l:"Folgado (margem de segurança)" },
                   { v:"normal",   l:"Normal" },
                   { v:"apertado", l:"Apertado (equipe reforçada)" },
                 ]} />

            <Sel label="Sobrepor serviços compatíveis para ganhar tempo?" value={resp.paralelo} onChange={set("paralelo")}
                 options={[{ v:"sim", l:"Sim, quando fizer sentido" }, { v:"nao", l:"Não, um de cada vez" }]} />

            <div style={{ display: "flex", gap: "var(--arcd-space-2)" }}>
              <Btn v="secondary" onClick={onClose} full>Cancelar</Btn>
              <Btn onClick={() => onGerar(resp)} disabled={!podeGerar} full>
                <Ic n="brain" s={13}/> Gerar cronograma
              </Btn>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

// Mini card de KPI para o topo do planejamento.
// Grafico da curva S: planejado x realizado acumulado, barras mensais discretas
// ao fundo e ponto interativo. Mais informacao, menos poluicao visual.
function CurvaSGrafico({ dados, real }) {
  const [hover, setHover] = useState(null);
  const { isDesktop, isMobile } = useBreakpoint();
  // A largura do desenho acompanha a da tela, para o texto dos eixos não encolher.
  const W = isDesktop ? 960 : isMobile ? 320 : 640, H = isDesktop ? 240 : 200, padL = 40, padR = 16, padT = 14, padB = 36;
  const corPrev = "var(--arcd-chart-1)", corReal = "var(--arcd-chart-3)", corEixo = "var(--arcd-text-secondary)";
  const n = dados.length;
  if (!n) return null;
  const iw = W - padL - padR, ih = H - padT - padB;
  const px = (i) => padL + (n === 1 ? iw/2 : (i/(n-1))*iw);
  const py = (pct) => padT + ih - (pct/100)*ih;

  // Realizado acumulado: os fatos existentes ainda são mensais. Em uma curva
  // semanal eles entram somente no último ponto da competência, sem repetir o
  // mesmo valor em todas as semanas e sem inventar distribuição diária.
  const realPorMes = {};
  if (real) real.meses.forEach(m => { realPorMes[m] = real.totalPorMes[m] || 0; });
  const realTotal = real ? real.totalGeral : 0;
  let accR = 0;
  const serieReal = dados.map((d, i) => {
    const mes = d.mes.slice(0,7);
    const proximoMes = dados[i+1]?.mes?.slice(0,7);
    if (mes !== proximoMes) accR += (realPorMes[mes] || 0);
    return realTotal ? (accR/realTotal)*100 : 0;
  });
  const temReal = realTotal > 0;

  const linhaPrev = dados.map((d,i)=>`${px(i)},${py(d.pctAcum)}`).join(" ");
  const linhaReal = serieReal.map((v,i)=>`${px(i)},${py(v)}`).join(" ");
  const maxMes = Math.max(...dados.map(d=>d.pctMes), 1);
  const bw = Math.max(3, Math.min(22, iw/n*0.5));

  return (
    <div>
      {/* legenda */}
      <div style={{ display:"flex", gap:"var(--arcd-space-4)", marginBottom:"var(--arcd-space-2)", fontSize:"var(--arcd-type-label)", flexWrap:"wrap" }}>
        <span style={{ display:"flex", alignItems:"center", gap:"var(--arcd-space-1)", color:"var(--arcd-text-secondary)" }}>
          <span style={{ width:18, borderTop:`3px dashed ${corPrev}` }}/>Planejado
        </span>
        {temReal && <span style={{ display:"flex", alignItems:"center", gap:"var(--arcd-space-1)", color:"var(--arcd-text-secondary)" }}>
          <span style={{ width:18, borderTop:`3px solid ${corReal}` }}/>Realizado
        </span>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Curva S do custo planejado e realizado" style={{ width:"100%", height:"auto" }}
           onMouseLeave={()=>setHover(null)}>
        {/* grade + eixo Y */}
        {[0,25,50,75,100].map(g => (
          <g key={g}>
            <line x1={padL} y1={py(g)} x2={W-padR} y2={py(g)} stroke="var(--arcd-border-default)" strokeWidth="1"/>
            <text x={padL-6} y={py(g)+3} textAnchor="end" fontSize="12" fill={corEixo}>{g}%</text>
          </g>
        ))}
        {/* Peso semanal discreto: referência de distribuição, sem competir com a curva. */}
        {dados.map((d,i) => {
          const bh = (d.pctMes/maxMes) * (ih*0.22);
          return <rect key={i} x={px(i)-bw/2} y={padT+ih-bh} width={bw} height={bh}
                       fill={corEixo} opacity="0.25" rx="2"/>;
        })}
        {/* linha planejado */}
        <polyline points={linhaPrev} fill="none" stroke={corPrev} strokeWidth="2.5" strokeDasharray="7 5" strokeLinecap="round" strokeLinejoin="round"/>
        {/* linha realizado */}
        {temReal && <polyline points={linhaReal} fill="none" stroke={corReal} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>}
        {/* pontos + interacao */}
        {dados.map((d,i) => (
          <g key={i}>
            {temReal && <circle cx={px(i)} cy={py(serieReal[i])} r="3" fill={corReal}/>}
            <circle cx={px(i)} cy={py(d.pctAcum)} r="3.5" fill={corPrev}/>
            <rect x={px(i)-(iw/n)/2} y={padT} width={iw/n} height={ih} fill="transparent"
                  onMouseEnter={()=>setHover(i)} style={{ cursor:"pointer" }}/>
            {i % Math.ceil(n/(isMobile?4:7)) === 0 && (
              <text x={px(i)} y={H-padB+16} textAnchor="middle" fontSize="12" fill={corEixo}>{d.periodo==="semana"?fmtDate(d.mes):fmtMesAno(d.mes+"-01")}</text>
            )}
          </g>
        ))}
        {/* linha-guia do hover */}
        {hover!==null && (
          <line x1={px(hover)} y1={padT} x2={px(hover)} y2={padT+ih} stroke={corEixo} strokeWidth="1" strokeDasharray="3 3"/>
        )}
      </svg>
      {/* tooltip */}
      {hover!==null && (
        <div style={{ marginTop:"var(--arcd-space-2)", padding:"var(--arcd-space-2) var(--arcd-space-3)", background:"var(--arcd-surface-muted)", borderRadius:"var(--arcd-box-radius)",
                      border:"var(--arcd-border-width) solid var(--arcd-border-default)", fontSize:"var(--arcd-type-label)", display:"flex", gap:"var(--arcd-space-4)", flexWrap:"wrap" }}>
          <b style={{ color:"var(--arcd-text-primary)" }}>{dados[hover].periodo==="semana"?`Semana de ${fmtDate(dados[hover].mes)}`:fmtMesAno(dados[hover].mes+"-01")}</b>
          <span style={{ color:"var(--arcd-text-secondary)" }}>Planejado acum.: <b style={{ color:"var(--arcd-action-primary)" }}>{pct1(dados[hover].pctAcum)}</b></span>
          {temReal && <span style={{ color:"var(--arcd-text-secondary)" }}>Realizado acum.: <b style={{ color:"var(--arcd-action-primary)" }}>{pct1(serieReal[hover])}</b></span>}
          <span style={{ color:"var(--arcd-text-secondary)" }}>No período: <b style={{ color:"var(--arcd-text-primary)" }}>{fmt(dados[hover].valor)}</b></span>
        </div>
      )}
    </div>
  );
}

// Mini-cartao para os totais do fisico-financeiro.
function MiniFF({ label, v, c }) {
  return (
    <div style={{ flex: 1, minWidth: 100, background: "var(--arcd-surface-muted)", borderRadius: "var(--arcd-radius-control)", padding: "var(--arcd-space-2)" }}>
      <p style={{ fontSize:"var(--arcd-type-caption)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-secondary)", letterSpacing: "var(--arcd-letter-spacing-body)" }}>{label}</p>
      <p style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: c, marginTop: "var(--arcd-space-half)" }}>{v}</p>
    </div>
  );
}
// Editor de tarefa: datas, progresso, ou apagar.
// Salvar espera o servidor: a janela só fecha com a confirmação. Se a gravação falhar, o erro aparece
// na própria janela e o que foi digitado continua nela.
function useGravacaoDaJanela(onSalvar, onClose) {
  const [estado, setEstado] = useState("");
  // Se a janela foi fechada durante a gravação, a resposta não fecha a janela que estiver aberta depois.
  const aberta = useRef(true);
  useEffect(() => { aberta.current = true; return () => { aberta.current = false; }; }, []);
  const gravar = async dados => {
    setEstado(1);
    let r;
    try { r = await onSalvar(dados); } catch { r = { ok:false }; }
    if (r?.ok === false) setEstado(r.reason || "Não foi possível salvar. Tente de novo.");
    else if (aberta.current) onClose();
  };
  return [estado === 1, estado !== 1 && estado && <Alert variant="destructive"><AlertDescription>{estado}</AlertDescription></Alert>, gravar];
}

function ModalTarefa({ tarefa, cal, tarefas, onSalvar, onRemover, onClose, onMaterials, materialAplicado = 0 }) {
  const [salvando, erroGravacao, gravar] = useGravacaoDaJanela(onSalvar, onClose);
  const [ini, setIni] = useState(tarefa.inicio || "");
  const [fim, setFim] = useState(tarefa.fim || "");
  const [iniReal, setIniReal] = useState(tarefa.inicioReal || "");
  const [fimReal, setFimReal] = useState(tarefa.fimReal || "");
  const [custoReal, setCustoReal] = useState(String(tarefa.custoReal || ""));
  const [linhaBalancoGrupo, setLinhaBalancoGrupo] = useState(tarefa.linhaBalancoGrupo || "");
  const [linhaBalancoFrente, setLinhaBalancoFrente] = useState(String(tarefa.linhaBalancoFrente ?? ""));
  const [preds, setPreds] = useState([...(tarefa.depende || [])]);
  const [sucs, setSucs] = useState(idsSucessoras(tarefas, tarefa.id));
  const indice = (tarefas || []).findIndex(t => t.id === tarefa.id);
  const candidatasPred = (tarefas || []).filter((t,i) => i < indice && !t.titulo);
  const candidatasSuc = (tarefas || []).filter((t,i) => i > indice && !t.titulo);
  const alternar = (setter, id) => setter(lista =>
    lista.includes(id) ? lista.filter(x=>x!==id) : [...lista,id]);

  const fimRef = useRef(null);
  const inicioFinal = ajustarParaDiaUtil(ini, cal, 1), fimFinal = ajustarParaDiaUtil(fim, cal, -1);
  const erroFim = !ini || !fim ? "" : fim < ini ? "O fim não pode ser anterior ao início."
    : fimFinal < inicioFinal ? "Não há dia trabalhado entre essas datas." : "";

  const salvar = () => {
    if (erroFim) { fimRef.current?.focus(); return; }
    gravar({ id: tarefa.id, inicio: inicioFinal, fim: fimFinal,
               inicioReal: iniReal || "", fimReal: fimReal || "",
               custoReal: Number(custoReal) || 0,
               linhaBalancoGrupo: linhaBalancoGrupo.trim(),
               linhaBalancoFrente: linhaBalancoFrente===""?null:Number(linhaBalancoFrente),
               depende:preds.filter(id=>candidatasPred.some(t=>t.id===id)),
               sucessoras:sucs.filter(id=>candidatasSuc.some(t=>t.id===id)) });
  };

  return (
    <Modal title={tarefa.nome} onClose={onClose}>
      {onMaterials&&<Btn v="secondary" onClick={onMaterials}>Materiais e compras desta etapa</Btn>}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        {tarefa.custo > 0 && (
          <div className="arcd-tint">
            <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Custo da etapa (do orçamento)</p>
            <p style={{ fontSize: "var(--arcd-type-card-title)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-action-primary)" }}>{fmt(tarefa.custo)}</p>
          </div>
        )}
        {tarefa.orfa && (
          <div className="arcd-tint is-danger">
            <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-danger-text)" }}>
              A etapa do orçamento ligada a esta tarefa foi removida. Reassocie ou apague a tarefa.
            </p>
          </div>
        )}
        <Inp label="Início" type="date" value={ini} onChange={setIni} />
        <Inp label="Fim" type="date" value={fim} onChange={setFim} inputRef={fimRef} error={erroFim} />
        {!erroFim && ((ini && !ehDiaUtil(ini,cal)) || (fim && !ehDiaUtil(fim,cal))) && (
          <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-warning-text)" }}>Ao salvar, as datas serão ajustadas para os dias trabalhados mais próximos.</p>
        )}
        <div className="arcd-tint">
          <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Avanço físico confirmado</p>
          <b style={{display:"block",fontSize:"var(--arcd-type-card-title)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{Math.round(Number(tarefa.progresso||0))}%</b>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Altere pelo boletim de medição para manter a trilha auditável.</p>
        </div>
        {!tarefa.titulo&&<div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-2)"}}>Ritmo por frente</p><div style={{display:"grid",gridTemplateColumns:"1fr 110px",gap:"var(--arcd-space-2)"}}><Inp label="Grupo repetitivo" value={linhaBalancoGrupo} onChange={setLinhaBalancoGrupo} placeholder="Ex.: Alvenaria"/><Inp label="Frente / pavimento" type="number" value={linhaBalancoFrente} onChange={setLinhaBalancoFrente} placeholder="Ex.: 3"/></div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>Preencha em tarefas repetidas para acompanhar o ritmo entre frentes.</p></div>}
        {!tarefa.titulo && (
          <div className="arcd-tint" style={{display:"flex", flexDirection:"column", gap:"var(--arcd-space-2)"}}>
            <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color:"var(--arcd-action-primary)",  letterSpacing:"var(--arcd-letter-spacing-body)" }}>Realizado (execução)</p>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"var(--arcd-space-2)" }}>
              <Inp label="Início real" type="date" value={iniReal} onChange={setIniReal} />
              <Inp label="Fim real" type="date" value={fimReal} onChange={setFimReal} />
            </div>
            <Inp label="Custo real lançado (R$)" type="number" value={custoReal} onChange={setCustoReal} placeholder={tarefa.custo>0?`previsto ${fmt(tarefa.custo)}`:"0"} />
            {materialAplicado > 0 && <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)", marginTop:"var(--arcd-space-1)" }}>Material consumido do estoque nesta tarefa: {fmt(materialAplicado)}. O custo real lançado deve incluir também mão de obra e terceiros.</p>}
            {iniReal && fimReal && fim && fimReal>fim && (
              <p style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-danger-text)" }}>O fim real está após o planejado — esta tarefa atrasou.</p>
            )}
            <p style={{ fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)", lineHeight:"var(--arcd-line-height-normal)" }}>
              Estes campos alimentam a linha "Realizado" no cronograma, a curva S e o físico-financeiro realizado. Deixe em branco se ainda não executou.
            </p>
          </div>
        )}
        {!tarefa.titulo && (
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
            {[["Depende de",candidatasPred,preds,setPreds],["Libera",candidatasSuc,sucs,setSucs]].map(([titulo,lista,selecionadas,setter])=>(
              <div key={titulo} style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",minWidth:0}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-1)"}}>{titulo}</p>
                <div style={{maxHeight:135,overflowY:"auto",display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                  {lista.length===0 && <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma atividade disponível</span>}
                  {lista.map(t=><label key={t.id} style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"flex-start",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",cursor:"pointer"}}>
                    <ChoiceControl type="checkbox" checked={selecionadas.includes(t.id)} onChange={()=>alternar(setter,t.id)}
                           style={{accentColor:"var(--arcd-action-primary)",marginTop:"var(--arcd-space-0)"}}/>
                    <span style={{lineHeight:"var(--arcd-line-height-normal)"}}>{t.nome}</span>
                  </label>)}
                </div>
              </div>
            ))}
          </div>
        )}
        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
          Os vínculos seguem a ordem do orçamento: a tarefa depende das anteriores e libera as seguintes.
        </p>
        {erroGravacao}
        <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-1)" }}>
          <Btn full onClick={salvar} loading={salvando && "Salvando…"}>Salvar</Btn>
          <Btn v="destructive" onClick={onRemover}>Remover</Btn>
        </div>
      </div>
    </Modal>
  );
}

// Editor de marco: nome, tipo, data, feito.
// Configura o calendario de trabalho: dias da semana + feriados.
function ModalCalendario({ cal, onSalvar, onClose }) {
  const [dias, setDias]   = useState(cal.diasSemana || [1,2,3,4,5,6]);
  const [pular, setPular] = useState(cal.pularFeriados !== false);
  const [fers, setFers]   = useState(cal.feriados || []);
  const [novoFer, setNovoFer] = useState({ data: "", nome: "" });

  const DIAS = [["Dom",0],["Seg",1],["Ter",2],["Qua",3],["Qui",4],["Sex",5],["Sáb",6]];
  const toggleDia = (d) => setDias(prev =>
    prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d].sort());

  const addFeriado = () => {
    if (!novoFer.data) return;
    setFers(prev => [...prev.filter(f => f.data !== novoFer.data),
                     { data: novoFer.data, nome: novoFer.nome || "Feriado" }]
                    .sort((a,b) => a.data.localeCompare(b.data)));
    setNovoFer({ data: "", nome: "" });
  };

  return (
    <Modal title="Calendário de trabalho" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        <div>
          <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)",
                      letterSpacing: "var(--arcd-letter-spacing-body)", marginBottom: "var(--arcd-space-2)" }}>Dias trabalhados</p>
          <div style={{ display: "flex", gap: "var(--arcd-space-1)", flexWrap: "wrap" }}>
            {DIAS.map(([lbl, d]) => (
              <StandardButton variant="secondary" key={d} aria-pressed={dias.includes(d)} onClick={() => toggleDia(d)} style={{flex: 1,minWidth: 42}}>{lbl}</StandardButton>
            ))}
          </div>
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: "var(--arcd-space-2)", cursor: "pointer" }}>
          <ChoiceControl type="checkbox" checked={pular} onChange={e => setPular(e.target.checked)}
                  />
          <span style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-primary)" }}>Retirar feriados do cronograma</span>
        </label>

        {pular && (
          <div>
            <p style={{ fontSize:"var(--arcd-type-label)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)",
                        letterSpacing: "var(--arcd-letter-spacing-body)", marginBottom: "var(--arcd-space-2)" }}>Feriados</p>
            {fers.length > 0 && (
              <div style={{ marginBottom: "var(--arcd-space-2)" }}>
                {fers.map(f => (
                  <div key={f.data} style={{ display: "flex", justifyContent: "space-between",
                       alignItems: "center", padding: "var(--arcd-space-1) var(--arcd-space-0)", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                    <span style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-primary)" }}>{fmtDateFull(f.data)} - {f.nome}</span>
                    <StandardButton variant="secondary" onClick={() => setFers(prev => prev.filter(x => x.data !== f.data))}>Remover</StandardButton>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", gap: "var(--arcd-space-1)", alignItems: "flex-end" }}>
              <div style={{ flex: 1 }}>
                <Inp label="Data" type="date" value={novoFer.data}
                     onChange={v => setNovoFer(p => ({ ...p, data: v }))} />
              </div>
              <div style={{ flex: 1 }}>
                <Inp label="Nome" value={novoFer.nome}
                     onChange={v => setNovoFer(p => ({ ...p, nome: v }))} placeholder="Ex.: Independência" />
              </div>
              <Btn v="secondary" size="sm" onClick={addFeriado}>+</Btn>
            </div>
          </div>
        )}

        <Btn full onClick={() => onSalvar({ diasSemana: dias, pularFeriados: pular, feriados: fers })}>
          Salvar calendário
        </Btn>
      </div>
    </Modal>
  );
}

function ModalMarco({ marco, onSalvar, onRemover, onClose }) {
  const [nome, setNome] = useState(marco.nome || "");
  const [tipo, setTipo] = useState(marco.tipo || "compra");
  const [dataM, setDataM] = useState(marco.data || today());
  const [feito, setFeito] = useState(!!marco.feito);
  const [nota, setNota] = useState(marco.nota || "");
  // O id do marco novo nasce com a janela: salvar de novo regrava o mesmo marco.
  const [id] = useState(marco.id || uid);
  const [salvando, erroGravacao, gravar] = useGravacaoDaJanela(onSalvar, onClose);

  return (
    <Modal title={marco.id ? "Marco" : "Novo marco"} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        <Inp label="Nome" value={nome} onChange={setNome} placeholder="Ex.: Comprar porcelanato" />
        <Sel label="Tipo" value={tipo} onChange={setTipo} options={[
          { v: "compra", l: "Compra" }, { v: "entrega", l: "Entrega" },
          { v: "vistoria", l: "Vistoria" }, { v: "pagamento", l: "Pagamento" },
          { v: "geral", l: "Geral" },
        ]} />
        <Inp label="Data" type="date" value={dataM} onChange={setDataM} />
        <Inp label="Nota (opcional)" value={nota} onChange={setNota} multiline />
        <label style={{ display: "flex", alignItems: "center", gap: "var(--arcd-space-2)", cursor: "pointer" }}>
          <ChoiceControl type="checkbox" checked={feito} onChange={e => setFeito(e.target.checked)}
                  />
          <span style={{ fontSize: "var(--arcd-type-body)", color: "var(--arcd-text-primary)" }}>Já concluído</span>
        </label>
        {erroGravacao}
        <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-1)" }}>
          <Btn full onClick={() => gravar({ id, nome, tipo, data: dataM, feito, nota })} loading={salvando && "Salvando…"}>Salvar</Btn>
          {onRemover && <Btn v="destructive" onClick={onRemover}>Remover</Btn>}
        </div>
      </div>
    </Modal>
  );
}
