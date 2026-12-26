import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarIA, configurarGemini, removerConfiguracaoIA, verificarStatusIA } from "../../api";
import { C } from "../../legacy/palette.js";
import { fmt, fmtDateFull, today } from "../../legacy/format.js";
import { Badge, Btn, Ic, Inp, PageHero } from "../../legacy/ui.jsx";
import { FormSection } from "../../design-system/patterns/FormSection.jsx";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { calcObraLaborCost } from "../../domains/financeiro/legacy-calculations.js";
import { contar } from "../../design-system/copy.js";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { isLeaveStatus } from "../../domains/ponto/attendance-status";
import { resolveEmployeeAttendanceObraId } from "../../domains/ponto/permissions";
import {
  getAtt, getAttendanceCompletionMessage, getDays, getObraAttendanceSummary, getPayrollHolidays,
  getPayrollPaymentCalendar, isEmployeeEmployedOnDate, prIsWeekdayIso,
} from "../../domains/ponto/attendance-engine";
import { paymentFriday as getFridayOfWeek, paymentWeekRange as getWeekRange } from "../../domains/terceirizados/payment-week";

//
// Agente de IA - apoio operacional
// Funciona com análise local do app e, quando o servidor tem a IA generativa
// configurada, usa o endpoint de IA sem expor chave no navegador. Cada resposta
// diz qual dos dois motores respondeu.
//

const agentNormalize = value => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase();

const agentDateLabel = iso => fmtDateFull(iso) || "-";

const getAgentMonthCostByObra = (data, year = new Date().getFullYear(), month = new Date().getMonth()) => {
  const days = getDays(year, month);
  const holidays = getPayrollHolidays(data, year);
  const holidaysInMonth = days.filter(d => holidays.includes(d) && prIsWeekdayIso(d));

  return (data.obras || []).map(obra => {
    let presentes = 0;
    let meiodia = 0;
    let faltas = 0;
    let semRegistro = 0;

    (data.employees || []).forEach(emp => {
      days.forEach(day => {
        if (!isEmployeeEmployedOnDate(emp, day)) return;
        if (holidaysInMonth.includes(day)) return;
        const record = getAtt(data, emp.id, day);
        const obraDoDia = resolveEmployeeAttendanceObraId({
          data,
          employee:emp,
          date:day,
          record,
        });
        if (obraDoDia !== obra.id) return;
        const status = record?.status;

        if (status === "P") {
          presentes++;
        } else if (status === "M") {
          meiodia++;
        } else if (status === "F") {
          faltas++;
        } else if (isLeaveStatus(status)) {
          // Afastamento: não conta como falta nem como dia sem registro.
        } else if (emp.active !== false && emp.obra === obra.id) {
          semRegistro++;
        }
      });

    });

    // O CFO/IA recebe exatamente a mesma MO do DRE e dos relatórios.
    const { laborCost, benefitCost, totalCost } = calcObraLaborCost(data, obra.id, days);
    const areaM2 = Number(obra.areaM2 || 0);

    return {
      obraId: obra.id,
      obraName: obra.name,
      areaM2,
      laborCost,
      benefitCost,
      totalCost,
      laborCostPerM2: areaM2 > 0 ? laborCost / areaM2 : 0,
      totalCostPerM2: areaM2 > 0 ? totalCost / areaM2 : 0,
      presentes,
      meiodia,
      faltas,
      semRegistro,
    };
  }).sort((a, b) => b.totalCost - a.totalCost);
};

const buildAgentContext = data => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayIso = today();
  const activeEmployees = (data.employees || []).filter(e => e.active !== false);
  const activeObras = (data.obras || []).filter(o => o.status !== "done");
  const attendanceSummary = getObraAttendanceSummary(data, todayIso);
  const completion = getAttendanceCompletionMessage(attendanceSummary);
  const costs = getAgentMonthCostByObra(data, currentYear, currentMonth);
  const pendingUnlocks = (data.unlockRequests || []).filter(r => r.status === "pending");
  const noArea = activeObras.filter(o => !Number(o.areaM2 || 0));
  const noTeam = activeObras.filter(o => !activeEmployees.some(e => e.obra === o.id));
  const incompleteEmployees = activeEmployees.filter(e =>
    !e.name || !e.role || !e.obra || !e.startDate || !Number(e.dailyRate || 0)
  );
  const missingPointEmployees = completion.pendingObras.flatMap(o =>
    o.missingEmployees.map(e => ({ name: e.name, obra: o.obraName }))
  );
  const paymentInfo = getPayrollPaymentCalendar(
    currentYear,
    currentMonth,
    now.getDate() <= 15 ? "1" : "2",
    data
  );

  return {
    today: todayIso,
    companyName: data.config?.companyName || "ArcD Obras",
    totalObras: (data.obras || []).length,
    activeObras: activeObras.length,
    totalEmployees: (data.employees || []).length,
    activeEmployees: activeEmployees.length,
    pendingPointObras: completion.pendingObras.map(o => ({
      obraName: o.obraName,
      missingCount: o.missingCount,
      missingEmployees: o.missingEmployees.map(e => e.name),
    })),
    completedPointObras: completion.completedObras.map(o => o.obraName),
    allPointsDoneToday: completion.allDone,
    missingPointEmployees,
    pendingUnlocks: pendingUnlocks.map(r => ({ obraName: r.obraName, date: r.date, employeeName: r.employeeName || "Todos / obra", reason: r.reason })),
    noAreaObras: noArea.map(o => o.name),
    noTeamObras: noTeam.map(o => o.name),
    incompleteEmployees: incompleteEmployees.slice(0, 30).map(e => ({
      name: e.name,
      role: e.role || "sem função",
      obra: activeObras.find(o => o.id === e.obra)?.name || "sem obra",
      missing: [
        !e.role ? "função" : "",
        !e.obra ? "obra" : "",
        !e.startDate ? "data de admissão" : "",
        !Number(e.dailyRate || 0) ? "diária" : "",
      ].filter(Boolean),
    })),
    monthlyCosts: costs.slice(0, 10).map(c => ({
      obraName: c.obraName,
      laborCost: c.laborCost,
      totalCost: c.totalCost,
      areaM2: c.areaM2,
      laborCostPerM2: c.laborCostPerM2,
      totalCostPerM2: c.totalCostPerM2,
    })),
    paymentDate: paymentInfo.paymentDate,
    paymentBaseDate: paymentInfo.baseDate,
    paymentAdjusted: paymentInfo.adjusted,
    // Terceirizados
    activeTerc: (data.terceirizados||[]).filter(t=>t.active!==false).length,
    tercPendingThisWeek: (() => {
      const fri = getFridayOfWeek(0);
      const {start: ws} = getWeekRange(fri);
      return (data.terceirizados||[]).filter(t=>t.active!==false&&!(data.pagsTerceiros||[]).some(p=>p.tercId===t.id&&p.date>=ws&&p.date<=fri)).length;
    })(),
    tercWeeklyTotal: (data.terceirizados||[]).filter(t=>t.active!==false).reduce((s,t)=>s+Number(t.weeklyRate||0),0),
  };
};

const agentFormatPendingPoints = ctx => {
  if (ctx.allPointsDoneToday) {
    return `Todos os pontos de hoje (${agentDateLabel(ctx.today)}) estão cadastrados nas obras com equipe ativa.`;
  }

  if (!ctx.pendingPointObras.length) {
    return `Não encontrei obras com equipe ativa pendente de ponto em ${agentDateLabel(ctx.today)}.`;
  }

  return [
    `Existem ${contar(ctx.pendingPointObras.length,"obra","obras")} com ponto pendente hoje (${agentDateLabel(ctx.today)}):`,
    ...ctx.pendingPointObras.map(o => `- ${o.obraName}: ${contar(o.missingCount,"trabalhador","trabalhadores")} sem ponto - ${o.missingEmployees.join(", ")}`),
  ].join("\n");
};

const agentFormatCosts = ctx => {
  if (!ctx.monthlyCosts.length) return "Ainda não há custo de mão de obra lançado no mês atual.";

  return [
    "Resumo de gasto de mão de obra por obra no mês atual:",
    ...ctx.monthlyCosts.map(c => {
      const m2 = c.areaM2 > 0 ? ` · ${fmt(c.laborCostPerM2)}/m² de mão de obra` : " · área em m² não cadastrada";
      return `- ${c.obraName}: ${fmt(c.laborCost)} de mão de obra | ${fmt(c.totalCost)} com benefícios${m2}`;
    }),
  ].join("\n");
};

const agentFormatIncompletes = ctx => {
  const parts = [];

  if (ctx.incompleteEmployees.length) {
    parts.push("Funcionários ativos com cadastro incompleto:");
    parts.push(...ctx.incompleteEmployees.map(e => `- ${e.name}: falta ${e.missing.join(", ")}.`));
  }

  if (ctx.noAreaObras.length) {
    parts.push("\nObras sem área (m²) cadastrada:");
    parts.push(...ctx.noAreaObras.map(name => `- ${name}`));
  }

  if (ctx.noTeamObras.length) {
    parts.push("\nObras ativas sem equipe vinculada:");
    parts.push(...ctx.noTeamObras.map(name => `- ${name}`));
  }

  return parts.length ? parts.join("\n") : "Não encontrei pendências cadastrais relevantes nos dados atuais.";
};

const agentFormatPayroll = ctx => {
  const obs = ctx.paymentAdjusted
    ? `A data base ${agentDateLabel(ctx.paymentBaseDate)} foi ajustada para ${agentDateLabel(ctx.paymentDate)}.`
    : `A data de pagamento permanece em ${agentDateLabel(ctx.paymentDate)}.`;

  return [
    `Próximo pagamento calculado: ${agentDateLabel(ctx.paymentDate)}.`,
    obs,
    `Pontos de hoje: ${ctx.allPointsDoneToday ? "todos cadastrados" : `${contar(ctx.pendingPointObras.length,"obra pendente","obras pendentes")}`}.`,
    ctx.pendingUnlocks.length ? `Há ${contar(ctx.pendingUnlocks.length,"pedido de liberação do ponto pendente","pedidos de liberação do ponto pendentes")}.` : "Não há pedido de liberação do ponto pendente.",
  ].join("\n");
};

const nomesResumo = names => {
  const list = names.filter(Boolean);
  if (!list.length) return "";
  return list.length > 3 ? `${list.slice(0, 3).join(", ")} e mais ${list.length - 3}` : list.join(", ");
};

const agentFormatPriorities = ctx => {
  const priorities = [];

  if (ctx.pendingPointObras.length) priorities.push(`Finalizar ponto de ${contar(ctx.pendingPointObras.length,"obra pendente","obras pendentes")}: ${nomesResumo(ctx.pendingPointObras.map(o => o.obraName))}.`);
  if (ctx.pendingUnlocks.length) priorities.push(`Analisar ${contar(ctx.pendingUnlocks.length,"pedido","pedidos")} de liberação do ponto em Ajustes.`);
  if (ctx.noAreaObras.length) priorities.push(`Cadastrar a área (m²) de ${contar(ctx.noAreaObras.length,"obra","obras")} para calcular o custo por m²: ${nomesResumo(ctx.noAreaObras)}.`);
  if (ctx.incompleteEmployees.length) priorities.push(`Completar o cadastro de ${contar(ctx.incompleteEmployees.length,"funcionário ativo","funcionários ativos")} em Equipes: ${nomesResumo(ctx.incompleteEmployees.map(e => `${e.name} (falta ${e.missing.join(", ")})`))}.`);
  if (!priorities.length) priorities.push("Não há alertas críticos. Mantenha a rotina de finalizar o ponto por obra ao fim do dia.");

  return [
    "Prioridades sugeridas:",
    ...priorities.map((p, i) => `${i + 1}. ${p}`),
  ].join("\n");
};

// Atalhos para a tela que resolve cada prioridade apontada.
const agentPriorityActions = ctx => [
  ctx.pendingPointObras.length && { label: "Abrir Ponto por obra", tab: "ponto" },
  ctx.pendingUnlocks.length && { label: "Abrir Ajustes", tab: "config" },
  ctx.noAreaObras.length && { label: "Abrir Obras", tab: "obras" },
  ctx.incompleteEmployees.length && { label: "Abrir Equipes", tab: "equipe" },
].filter(Boolean);

const generateLocalAgentAnswer = (data, question) => {
  const ctx = buildAgentContext(data);
  const q = agentNormalize(question);

  if (!q.trim()) return agentFormatPriorities(ctx);
  if (q.includes("ponto") || q.includes("falt") || q.includes("pendente") || q.includes("cadastrar")) return agentFormatPendingPoints(ctx);
  if (q.includes("custo") || q.includes("gasto") || q.includes("m2") || q.includes("metro") || q.includes("obra")) return agentFormatCosts(ctx);
  if (q.includes("cadastro") || q.includes("incompleto") || q.includes("diaria") || q.includes("metragem")) return agentFormatIncompletes(ctx);
  if (q.includes("folha") || q.includes("pagamento") || q.includes("feriado") || q.includes("salario")) return agentFormatPayroll(ctx);
  if (q.includes("prioridade") || q.includes("risco") || q.includes("alerta") || q.includes("resumo")) return agentFormatPriorities(ctx);

  return [
    "Análise geral:",
    agentFormatPriorities(ctx),
    "",
    agentFormatPendingPoints(ctx),
    "",
    agentFormatPayroll(ctx),
  ].join("\n");
};

// Devolve o texto da IA generativa ou o motivo de não ter havido resposta,
// para a tela dizer qual motor respondeu.
async function askRemoteAgent(data, question) {
  try {
    const payload = await chamarIA({ modulo:"geral", question, context:buildAgentContext(data) });
    if (payload?.ok && payload.answer) return { answer: payload.answer, reason: "" };
    return { answer: null, reason: payload?.error || "" };
  } catch {
    return { answer: null, reason: "" };
  }
}

export const AGENT_ENGINE_LABEL = Object.freeze({
  remote: "IA generativa (Gemini)",
  local: "Análise local automática",
});

export function AgenteIA({ data, showToast, onTab, currentUser = null }) {
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(null);
  const ctx = useMemo(() => buildAgentContext(data), [data]);
  const initialAnswer = useMemo(() => generateLocalAgentAnswer(data, "prioridades"), [data]);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Sou o agente de IA do MARCELL. Posso ajudar com ponto pendente, folha, custo por obra, custo por m², cadastros incompletos e alertas operacionais.",
    },
    { role: "assistant", text: initialAnswer, engine: "local", actions: agentPriorityActions(ctx) },
  ]);
  const canOpenIntegration = Boolean(onTab) && (!currentUser || podeAcessarAba(currentUser, "ia_config"));
  const canOpen = tab => Boolean(onTab) && (!currentUser || podeAcessarAba(currentUser, tab));

  useEffect(() => {
    let active = true;
    verificarStatusIA().then(status => { if (active) setAiConfigured(Boolean(status?.ok && status.configured)); }).catch(() => { if (active) setAiConfigured(false); });
    return () => { active = false; };
  }, []);

  const quickPrompts = [
    "O que falta no ponto de hoje?",
    "Quais obras estão gastando mais?",
    "Quais cadastros estão incompletos?",
    "Resumo da folha e pagamento",
    "Quais são as prioridades de hoje?",
  ];

  const sendQuestion = async (question = input) => {
    const q = String(question || "").trim();
    if (!q) return;

    setInput("");
    setMessages(prev => [...prev, { role: "user", text: q }]);
    setThinking(true);

    const remote = await askRemoteAgent(data, q);
    const message = remote.answer
      ? { role: "assistant", text: remote.answer, engine: "remote" }
      : { role: "assistant", text: generateLocalAgentAnswer(data, q), engine: "local", reason: remote.reason };

    setMessages(prev => [...prev, message]);
    setThinking(false);
  };

  const asked = messages.some(m => m.role === "user");
  const copyLastAnswer = () => {
    const last = [...messages].reverse().find(m => m.role === "assistant")?.text || "";
    if (!last) return;
    navigator.clipboard.writeText(last).then(() => showToast("Resposta copiada.")).catch(() => showToast("Não foi possível copiar a resposta.", "error"));
  };

  const pendingPoint = ctx.pendingPointObras.length;

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHero
        title="Agente de IA"
        description="Consulta ponto, folha, obras, pendências e custo de mão de obra por m² a partir dos dados cadastrados."
        stats={[
          { label: "Ponto de hoje", value: ctx.allPointsDoneToday ? "Completo" : pendingPoint ? contar(pendingPoint, "obra pendente", "obras pendentes") : "Sem pendência", color: pendingPoint ? C.orange : undefined },
          { label: "Funcionários ativos", value: String(ctx.activeEmployees) },
          { label: "Pedidos de liberação", value: String(ctx.pendingUnlocks.length), color: ctx.pendingUnlocks.length ? C.orange : undefined },
          { label: "Obras sem área (m²)", value: String(ctx.noAreaObras.length), color: ctx.noAreaObras.length ? C.orange : undefined },
        ]}
      />

      {aiConfigured === false && <div role="status" style={{ display: "flex", gap: "var(--arcd-space-2)", alignItems: "center", flexWrap: "wrap" }}>
        <ScopeNote title="IA generativa não configurada">as respostas vêm da análise local automática, feita por regras do próprio sistema sobre os dados cadastrados.</ScopeNote>
        {canOpenIntegration && <Btn v="secondary" size="sm" onClick={() => onTab("ia_config")}><Ic n="key" /> Abrir Integração de IA</Btn>}
      </div>}

      <FormSection title="Perguntas rápidas">
        <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
          {quickPrompts.map(p => <Btn key={p} v="secondary" size="sm" disabled={thinking} onClick={() => sendQuestion(p)}>{p}</Btn>)}
        </div>
      </FormSection>

      <section className="arcd-form-section" aria-labelledby="agente-conversa-titulo" style={{ minHeight: 300 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)", marginBottom: "var(--arcd-space-2)" }}>
          <h2 id="agente-conversa-titulo" className="arcd-form-section__title">Conversa</h2>
          {asked && <Btn v="quiet" size="sm" onClick={copyLastAnswer}><Ic n="copy" /> Copiar última resposta</Btn>}
        </div>

        <div role="log" aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)", maxHeight: 390, overflowY: "auto", paddingRight: "var(--arcd-space-half)" }}>
          {messages.map((m, idx) => (
            <div
              key={`${m.role}-${idx}`}
              className="mrc-box mrc-box--padded"
              style={{
                alignSelf: m.role === "user" ? "flex-end" : "stretch",
                maxWidth: m.role === "user" ? "86%" : "100%",
                whiteSpace: "pre-wrap",
              }}
            >
              {m.role === "user" && <strong>Você: </strong>}
              {m.text}
              {m.engine && <p data-agent-engine={m.engine} style={{ marginTop: "var(--arcd-space-2)", fontSize: "var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", whiteSpace: "normal" }}>
                Respondido por: <strong>{AGENT_ENGINE_LABEL[m.engine]}</strong>{m.engine === "local" && m.reason ? ` · a IA generativa não respondeu: ${m.reason}` : ""}
              </p>}
              {m.actions?.some(action => canOpen(action.tab)) && <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap", marginTop: "var(--arcd-space-2)", whiteSpace: "normal" }}>
                {m.actions.filter(action => canOpen(action.tab)).map(action => <Btn key={action.tab} v="secondary" size="sm" onClick={() => onTab(action.tab)}>{action.label}</Btn>)}
              </div>}
            </div>
          ))}
          {thinking && (
            <p role="status" style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)", padding: "var(--arcd-space-1) var(--arcd-space-half)" }}>
              Analisando os dados…
            </p>
          )}
        </div>
      </section>

      <form onSubmit={event => { event.preventDefault(); if (!thinking) sendQuestion(); }} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: "var(--arcd-space-2)", alignItems: "end" }}>
        <Inp label="Sua pergunta" value={input} onChange={setInput} placeholder="Ex.: ponto pendente hoje" />
        <Btn type="submit" v="primary" disabled={thinking || !input.trim()} disabledReason={thinking ? "Aguarde a resposta anterior." : "Escreva a pergunta antes de enviar."}>
          <Ic n="brain" /> Enviar
        </Btn>
      </form>
    </div>
  );
}


export function IntegracaoGemini({ showToast, standalone=false }) {
  const { formGrid } = useBreakpoint();
  const [geminiKey,setGeminiKey]=useState("");
  const [aiStatus,setAIStatus]=useState({carregando:true,configured:false,provider:"gemini",model:""});
  const [salvandoIA,setSalvandoIA]=useState(false);
  const [resultadoConfiguracao,setResultadoConfiguracao]=useState({tipo:"",mensagem:""});
  const carregarStatusIA=useCallback(async()=>{
    const status=await verificarStatusIA();
    setAIStatus({carregando:false,configured:!!status.configured,provider:status.provider||"gemini",model:status.model||"",source:status.source||"none",updatedAt:status.updatedAt||"",updatedBy:status.updatedBy||"",validationStatus:status.validationStatus||"unknown",validationMessage:status.validationMessage||"",error:status.ok?"":status.error||"Falha ao verificar."});
  },[]);
  useEffect(()=>{carregarStatusIA();},[carregarStatusIA]);
  const salvarIntegracaoIA=async()=>{
    if(!geminiKey.trim()){showToast("Cole uma chave da API Gemini.","error");return;}
    setSalvandoIA(true);setResultadoConfiguracao({tipo:"",mensagem:""});
    try{
      const result=await configurarGemini(geminiKey.trim());
      if(!result.ok){const mensagem=result.error||"Não foi possível validar a chave.";setResultadoConfiguracao({tipo:"erro",mensagem});showToast(mensagem,"error");return;}
      const mensagem=result.warning||"Gemini conectado a todas as funções de IA do MARCELL.";
      setGeminiKey("");setResultadoConfiguracao({tipo:result.warning?"aviso":"sucesso",mensagem});await carregarStatusIA();showToast(mensagem,result.warning?"error":undefined);
    }catch{
      const mensagem="Não foi possível alcançar o servidor de configuração. Tente novamente.";
      setResultadoConfiguracao({tipo:"erro",mensagem});showToast(mensagem,"error");
    }finally{setSalvandoIA(false);}
  };
  const desconectarIntegracaoIA=async()=>{
    if(!window.confirm("Desconectar o Gemini configurado no MARCELL? As funções de IA passam a usar só a análise local."))return;
    setSalvandoIA(true);const result=await removerConfiguracaoIA();setSalvandoIA(false);
    if(!result.ok){showToast(result.error||"Não foi possível desconectar.","error");return;}
    await carregarStatusIA();showToast(result.configured?"Configuração do administrador removida; a chave do ambiente continua ativa.":"Gemini desconectado.");
  };
  return <div className={standalone?"anim":""} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid ${aiStatus.configured&&aiStatus.validationStatus!=="rate_limit"?C.green:aiStatus.configured?C.orange:C.border}`,borderLeft:`var(--arcd-border-width) solid ${aiStatus.configured&&aiStatus.validationStatus!=="rate_limit"?C.green:C.yellow}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><div><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:C.yellow,letterSpacing:1,textTransform:"uppercase"}}>Inteligência artificial corporativa</p><h3 style={{fontSize:"var(--arcd-type-card-title)",marginTop:"var(--arcd-space-half)"}}>Google Gemini · integração única</h3><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",maxWidth:720}}>Esta autenticação atende Compras, Financeiro, Diário de Obra, Orçamento, Planejamento, auditoria administrativa e o agente geral. A chave fica criptografada no servidor e não aparece novamente.</p></div><Badge color={aiStatus.carregando?C.orange:aiStatus.configured&&aiStatus.validationStatus!=="rate_limit"?C.green:aiStatus.configured?C.orange:C.red}>{aiStatus.carregando?"VERIFICANDO":!aiStatus.configured?"NÃO CONFIGURADA":aiStatus.validationStatus==="rate_limit"?"CHAVE SALVA · COTA ATINGIDA":"GEMINI CONECTADO"}</Badge></div>
    {aiStatus.configured&&<div style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",background:`${C.green}0A`,border:`var(--arcd-border-width) solid ${C.green}33`,fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)"}}>Modelo: <strong>{aiStatus.model||"Gemini"}</strong> · origem: {aiStatus.source==="admin"?"configurada pelo administrador":"ambiente seguro da Vercel"}{aiStatus.updatedBy?` · por ${aiStatus.updatedBy}`:""}</div>}
    {aiStatus.error&&<p style={{fontSize:"var(--arcd-type-label)",color:C.red,marginTop:"var(--arcd-space-2)"}}>{aiStatus.error}</p>}
    {resultadoConfiguracao.mensagem&&<div role="status" style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",background:resultadoConfiguracao.tipo==="sucesso"?`${C.green}0D`:`${resultadoConfiguracao.tipo==="aviso"?C.orange:C.red}0D`,border:`var(--arcd-border-width) solid ${resultadoConfiguracao.tipo==="sucesso"?C.green:resultadoConfiguracao.tipo==="aviso"?C.orange:C.red}55`,fontSize:"var(--arcd-type-label)",fontWeight:600,color:resultadoConfiguracao.tipo==="sucesso"?C.green:resultadoConfiguracao.tipo==="aviso"?C.orange:C.red}}>{resultadoConfiguracao.mensagem}</div>}
    {aiStatus.validationMessage&&<div style={{marginTop:"var(--arcd-space-2)",padding:"var(--arcd-space-2) var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",background:`${C.orange}0D`,border:`var(--arcd-border-width) solid ${C.orange}44`,fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{aiStatus.validationMessage} <a href="https://aistudio.google.com/app/usage" target="_blank" rel="noreferrer" style={{color:C.blue,fontWeight:600}}>Ver uso e limites ↗</a></div>}
    {/* Aviso de privacidade antes do campo da chave, em destaque (crítica de 25/12/2026): no fim, em cinza, passava despercebido. */}
    <Alert variant="warning" role="note" style={{marginTop:"var(--arcd-space-3)"}} data-ia-privacy-notice>
      <AlertTitle>Antes de conectar: privacidade no nível gratuito</AlertTitle>
      <AlertDescription>No nível gratuito do Gemini, o Google informa que entradas e respostas podem ser usadas para melhorar os produtos dele, e há limites de uso. Avalie isso antes de enviar documentos sigilosos ou dados pessoais pelas funções de IA.</AlertDescription>
    </Alert>
    <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)",alignItems:"end"}}><Inp label={aiStatus.configured?"Substituir chave de API":"Chave da API Gemini"} type="password" autoComplete="off" value={geminiKey} onChange={setGeminiKey} description="Cole a chave criada no Google AI Studio. Não envie a chave por mensagem ou e-mail."/><div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><Btn v="primary" onClick={salvarIntegracaoIA} disabled={salvandoIA||!geminiKey.trim()} disabledReason={salvandoIA?"Validando a chave.":"Cole a chave para validar."}><Ic n="check"/> {salvandoIA?"Validando...":aiStatus.configured?"Validar e substituir":"Validar e conectar"}</Btn>{aiStatus.source==="admin"&&<Btn v="destructive" onClick={desconectarIntegracaoIA} disabled={salvandoIA}>Desconectar</Btn>}</div></div>
    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>Crie e copie a chave em <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{color:C.blue,fontWeight:600}}>Google AI Studio · Chaves de API ↗</a>.</p>
  </div>;
}

export function ConfiguracaoIA({ showToast }) {
  return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero
      title="Integração de IA"
      description="Uma única chave do Google Gemini atende todas as funções de IA do MARCELL."
    />
    <IntegracaoGemini showToast={showToast} standalone/>
  </div>;
}
