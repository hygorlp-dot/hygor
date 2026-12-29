import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamarIA, configurarGemini, removerConfiguracaoIA, verificarStatusIA } from "../../api";
import { C } from "../../legacy/palette.js";
import { fmt, fmtDateFull, today } from "../../legacy/format.js";
import { Btn, Ic, Inp, PageHero } from "../../legacy/ui.jsx";
import { Badge as StatusPill } from "../../design-system/primitives/Badge.jsx";
import { FormSection } from "../../design-system/patterns/FormSection.jsx";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { calcObraLaborCost } from "../../domains/financeiro/legacy-calculations.js";
import { contar } from "../../design-system/copy.js";
import { confirmar } from "../../design-system/confirmacao.js";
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
        if (!isEmployeeEmployedOnDate(emp, day, data)) return;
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
  if (!priorities.length) return "Sem pendência de ponto, liberação ou cadastro. Compras e Comercial não entram nesta checagem.";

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

// Assunto, palavras que o indicam e a resposta. A ordem decide quando há mais de um.
const AGENT_TOPICS = [
  ["ponto", ["ponto", "falt", "pendente", "cadastrar"], agentFormatPendingPoints],
  ["custo por obra", ["custo", "gasto", "gasta", "m2", "metro"], agentFormatCosts],
  ["cadastros", ["cadastro", "incompleto", "diaria", "metragem"], agentFormatIncompletes],
  ["folha", ["folha", "pagamento", "feriado", "salario"], agentFormatPayroll],
  ["prioridades", ["prioridade", "risco", "alerta", "resumo"], agentFormatPriorities],
];

const generateLocalAgentAnswer = (data, question) => {
  const ctx = buildAgentContext(data);
  const q = agentNormalize(question);

  if (!q.trim()) return agentFormatPriorities(ctx);
  const temas = AGENT_TOPICS.filter(([, palavras]) => palavras.some(palavra => q.includes(palavra)));
  // "Obra" sozinha não diz o assunto: responde sobre custo e avisa o que foi entendido.
  const vago = !temas.length && q.includes("obra");
  const [nome, , responder] = vago ? AGENT_TOPICS[1] : temas[0] || [];
  if (responder) {
    // "Resumo" e "prioridade" acompanham qualquer assunto; não contam como outro tema.
    const outros = temas.slice(1).map(([tema]) => tema).filter(tema => tema !== "prioridades");
    const aviso = vago ? `Entendi que a pergunta é sobre ${nome}. Também respondo sobre ponto, cadastros, folha e prioridades.`
      : outros.length ? `Entendi que a pergunta é sobre ${nome}. Para ${outros.join(" ou ")}, pergunte em separado.` : "";
    return [aviso, responder(ctx)].filter(Boolean).join("\n\n");
  }

  return [
    "Não encontrei uma resposta direta para isso. Posso responder sobre ponto, custo por obra, cadastros incompletos, folha e prioridades. Veja a situação geral:",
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
  remote: "Resposta da IA do Google",
  local: "Resposta do próprio sistema",
});

export function AgenteIA({ data, showToast, onTab, currentUser = null }) {
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(null);
  const ctx = useMemo(() => buildAgentContext(data), [data]);
  const initialAnswer = useMemo(() => generateLocalAgentAnswer(data, "prioridades"), [data]);
  const inicio = () => [
    {
      role: "assistant",
      text: "Sou o agente de IA do MARCELL. Posso ajudar com ponto pendente, folha, custo por obra, custo por m² e cadastros incompletos.",
    },
    { role: "assistant", text: initialAnswer, engine: "local", actions: agentPriorityActions(ctx) },
  ];
  // Perguntas e respostas ficam na sessão aberta (nunca no servidor); a abertura é refeita com os dados atuais.
  const [conversado, setConversado] = useWorkspaceState("ia", "conversa", []);
  const [apagada, setApagada] = useState(null);
  const { isMobile } = useBreakpoint();
  const pedido = useRef(0);
  const messages = [...inicio(), ...conversado];
  const conversa = useRef(null);
  // Depois da primeira pergunta, a conversa acompanha a mensagem mais nova.
  useEffect(() => { if (conversado.length && conversa.current) conversa.current.scrollTop = conversa.current.scrollHeight; }, [conversado, thinking]);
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

  const atalho = p => <Btn key={p} v="secondary" size="sm" disabled={thinking} onClick={() => sendQuestion(p)}>{p}</Btn>;

  const sendQuestion = async (question = input) => {
    const q = String(question || "").trim();
    if (!q) return;

    setInput("");
    setApagada(null);
    setConversado(prev => [...prev, { role: "user", text: q }]);
    setThinking(true);
    const atual = ++pedido.current;

    const remote = await askRemoteAgent(data, q);
    if (atual !== pedido.current) return; // Parada: a resposta que chega depois é descartada.
    const message = remote.answer
      ? { role: "assistant", text: remote.answer, engine: "remote" }
      : { role: "assistant", text: generateLocalAgentAnswer(data, q), engine: "local", failed: true, reason: remote.reason, question: q };

    setConversado(prev => [...prev, message]);
    setThinking(false);
  };
  const parar = () => {
    pedido.current++;
    setThinking(false);
    setConversado(prev => [...prev, { role: "assistant", text: "Resposta interrompida." }]);
  };

  const asked = conversado.length > 0;
  const copiar = texto => {
    navigator.clipboard.writeText(texto).then(() => showToast("Resposta copiada.")).catch(() => showToast("Não foi possível copiar a resposta.", "error"));
  };

  const pendingPoint = ctx.pendingPointObras.length;

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHero
        title="Assistente de IA"
        description="Consulta ponto, folha, obras, pendências e custo de mão de obra por m² a partir dos dados cadastrados."
        statsDisclosure
        stats={[
          { label: "Ponto de hoje", value: ctx.allPointsDoneToday ? "Completo" : pendingPoint ? contar(pendingPoint, "obra pendente", "obras pendentes") : "Sem pendência", color: pendingPoint ? C.orange : undefined },
          { label: "Funcionários ativos", value: String(ctx.activeEmployees) },
          { label: "Pedidos de liberação", value: String(ctx.pendingUnlocks.length), color: ctx.pendingUnlocks.length ? C.orange : undefined },
          { label: "Obras sem área (m²)", value: String(ctx.noAreaObras.length), color: ctx.noAreaObras.length ? C.orange : undefined },
        ]}
      />

      {aiConfigured === false && <div role="status" style={{ display: "flex", gap: "var(--arcd-space-2)", alignItems: "center", flexWrap: "wrap" }}>
        <ScopeNote title="IA do Google não conectada">as respostas são montadas pelo próprio sistema, com os dados cadastrados.</ScopeNote>
        {canOpenIntegration && <Btn v="secondary" size="sm" onClick={() => onTab("ia_config")}><Ic n="key" /> Abrir Integração de IA</Btn>}
      </div>}

      <FormSection title="Perguntas rápidas">
        <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap", marginTop: "var(--arcd-space-3)" }}>
          {quickPrompts.slice(0, 3).map(atalho)}
          <TaskDisclosure enabled={isMobile} summary="Mais perguntas">{quickPrompts.slice(3).map(atalho)}</TaskDisclosure>
        </div>
      </FormSection>

      <section className="arcd-form-section" aria-labelledby="agente-conversa-titulo">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)", marginBottom: "var(--arcd-space-2)" }}>
          <h2 id="agente-conversa-titulo" className="arcd-form-section__title">Conversa</h2>
          {asked && !thinking && <Btn v="quiet" size="sm" onClick={() => { setApagada(conversado); setConversado([]); }}>Limpar conversa</Btn>}
        </div>

        {apagada && <div role="status" className="flex flex-wrap items-center gap-2"><span className="arcd-body-muted">Conversa apagada.</span><Btn v="secondary" size="sm" onClick={() => { setConversado(apagada); setApagada(null); }}>Desfazer</Btn></div>}
        <div ref={conversa} role="log" aria-live="polite" tabIndex={0} aria-label="Conversa com o agente de IA" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)", maxHeight: "max(24rem, 50vh)", overflowY: "auto", paddingRight: "var(--arcd-space-half)" }}>
          {messages.map((m, idx) => (
            <div
              key={`${m.role}-${idx}`}
              className={m.role === "user" ? undefined : "mrc-box mrc-box--padded"}
              style={m.role === "user"
                ? { alignSelf: "flex-end", maxWidth: "86%", whiteSpace: "pre-wrap", padding: "var(--arcd-box-padding)", borderRadius: "var(--arcd-box-radius)", background: "var(--arcd-surface-muted)" }
                : { whiteSpace: "pre-wrap", background: "var(--arcd-surface-subtle)" }}
            >
              {m.role === "user" && <strong>Você: </strong>}
              {m.text}
              {m.engine && <p data-agent-engine={m.engine} style={{ marginTop: "var(--arcd-space-2)", fontSize: "var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", whiteSpace: "normal" }}>
                {AGENT_ENGINE_LABEL[m.engine]}{m.failed ? ` · a IA do Google não respondeu${m.reason ? `: ${m.reason}` : ""}` : ""}
              </p>}
              {m.engine && idx > 1 && <Btn v="quiet" size="sm" onClick={() => copiar(m.text)}><Ic n="copy" /> Copiar</Btn>}
              {m.failed && aiConfigured && idx === messages.length - 1 && <Btn v="secondary" size="sm" disabled={thinking} onClick={() => sendQuestion(m.question)}>Tentar de novo com IA</Btn>}
              {m.actions?.some(action => canOpen(action.tab)) && <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap", marginTop: "var(--arcd-space-2)", whiteSpace: "normal" }}>
                {m.actions.filter(action => canOpen(action.tab)).map(action => <Btn key={action.tab} v="secondary" size="sm" onClick={() => onTab(action.tab)}>{action.label}</Btn>)}
              </div>}
            </div>
          ))}
          {thinking && (
            <div className="flex flex-wrap items-center gap-2"><p role="status" className="arcd-body-muted">Analisando os dados…</p><Btn v="secondary" size="sm" onClick={parar}>Parar</Btn></div>
          )}
        </div>
      </section>

      <form onSubmit={event => { event.preventDefault(); if (!thinking) sendQuestion(); }} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: "var(--arcd-space-2)", alignItems: "end" }}>
        <Inp label="Sua pergunta" value={input} onChange={setInput} placeholder="Ex.: ponto pendente hoje" />
        <Btn type="submit" v="primary" disabled={thinking || !input.trim()} disabledReason={thinking ? "Aguarde a resposta anterior." : "Escreva a pergunta antes de enviar."}>
          Enviar
        </Btn>
      </form>
    </div>
  );
}


export function IntegracaoGemini({ showToast, standalone=false }) {
  const [geminiKey,setGeminiKey]=useState("");
  const [mostrarChave,setMostrarChave]=useState(false);
  const [aiStatus,setAIStatus]=useState({carregando:true,configured:false,provider:"gemini",model:""});
  const [salvandoIA,setSalvandoIA]=useState(false);
  const [resultadoConfiguracao,setResultadoConfiguracao]=useState({tipo:"",mensagem:""});
  const carregarStatusIA=useCallback(async()=>{
    const status=await verificarStatusIA();
    setAIStatus({carregando:false,configured:!!status.configured,provider:status.provider||"gemini",model:status.model||"",source:status.source||"none",updatedAt:status.updatedAt||"",updatedBy:status.updatedBy||"",validationStatus:status.validationStatus||"unknown",validationMessage:status.validationMessage||"",error:status.ok?"":status.error||"Falha ao verificar."});
  },[]);
  useEffect(()=>{carregarStatusIA();},[carregarStatusIA]);
  const erroChave=/\s/.test(geminiKey.trim())?"A chave não tem espaços. Copie de novo no Google AI Studio.":"";
  const salvarIntegracaoIA=async()=>{
    if(!geminiKey.trim()||erroChave)return;
    setSalvandoIA(true);setResultadoConfiguracao({tipo:"",mensagem:""});
    try{
      const result=await configurarGemini(geminiKey.trim());
      if(!result.ok){const mensagem=result.error||"Não foi possível validar a chave.";setResultadoConfiguracao({tipo:"erro",mensagem});showToast(mensagem,"error");return;}
      const mensagem=result.warning||"Gemini conectado a todas as funções de IA do MARCELL.";
      setGeminiKey("");setMostrarChave(false);setResultadoConfiguracao({tipo:result.warning?"aviso":"sucesso",mensagem});await carregarStatusIA();if(!result.warning)showToast(mensagem);
    }catch{
      const mensagem="Não foi possível alcançar o servidor de configuração. Tente novamente.";
      setResultadoConfiguracao({tipo:"erro",mensagem});showToast(mensagem,"error");
    }finally{setSalvandoIA(false);}
  };
  const desconectarIntegracaoIA=async()=>{
    if(!await confirmar({title:"Desconectar o Gemini?",description:"As funções de IA passam a usar só as respostas do próprio sistema. Para voltar, será preciso colar a chave de novo.",confirmLabel:"Desconectar",tone:"danger"}))return;
    setSalvandoIA(true);const result=await removerConfiguracaoIA();setSalvandoIA(false);
    if(!result.ok){showToast(result.error||"Não foi possível desconectar.","error");return;}
    await carregarStatusIA();showToast(result.configured?"Configuração do administrador removida; a chave guardada no servidor continua ativa.":"Gemini desconectado.");
  };
  const limite=aiStatus.configured&&aiStatus.validationStatus==="rate_limit";
  const situacao=aiStatus.carregando?"Verificando…":aiStatus.error?"Não foi possível verificar":!aiStatus.configured?"Opcional, ainda não conectada":limite?"Chave salva, limite de uso atingido":"Gemini conectado";
  const aviso={padding:"var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",fontSize:"var(--arcd-type-label)"};
  const tom=tipo=>({...aviso,background:`var(--arcd-${tipo}-surface)`,borderColor:`var(--arcd-${tipo}-border)`,color:`var(--arcd-${tipo}-text)`});
  const externo={color:"var(--arcd-info-text)",fontWeight:600};
  return <div className={`mrc-box mrc-box--padded grid gap-[var(--arcd-space-3)]${standalone?" anim":""}`}>
    <div className="flex flex-wrap items-start justify-between gap-2"><div className="grid gap-[var(--arcd-space-2)]"><h2 className="arcd-heading-card">Google Gemini</h2><p className="arcd-body-muted" style={{maxWidth:"72ch"}}>Com a chave, a IA passa a escrever as respostas do sistema. Sem ela, as respostas são montadas pelo próprio sistema.</p></div><StatusPill tone={aiStatus.error||limite?"warning":"neutral"}>{situacao}</StatusPill></div>
    {aiStatus.configured&&<p style={aviso}>Modelo: <strong>{aiStatus.model||"Gemini"}</strong> · {aiStatus.source==="admin"?"chave cadastrada pelo administrador":"chave guardada no servidor"}{aiStatus.updatedBy?` · por ${aiStatus.updatedBy}`:""}</p>}
    {aiStatus.error&&<div role="alert" className="flex flex-wrap items-center gap-2" style={tom("warning")}><span>{aiStatus.error}</span><Btn size="sm" v="secondary" onClick={carregarStatusIA}>Tentar de novo</Btn></div>}
    {resultadoConfiguracao.mensagem&&<div role="status" style={tom({sucesso:"success",aviso:"warning"}[resultadoConfiguracao.tipo]||"danger")}>{resultadoConfiguracao.mensagem}</div>}
    {aiStatus.validationMessage&&<div style={tom("warning")}>{aiStatus.validationMessage} <a href="https://aistudio.google.com/app/usage" target="_blank" rel="noreferrer" style={externo}>Ver uso e limites ↗</a></div>}
    <ol className="arcd-body-muted" style={{listStyle:"decimal",paddingInlineStart:"var(--arcd-space-5)"}}>
      <li>Entre no <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={externo}>Google AI Studio ↗</a> com uma conta Google.</li>
      <li>Crie uma chave de acesso e copie.</li>
      <li>Cole a chave abaixo e valide.</li>
    </ol>
    <Alert role="note" data-ia-privacy-notice>
      <AlertTitle>Privacidade no nível gratuito</AlertTitle>
      <AlertDescription>O Google informa que entradas e respostas podem ser usadas para melhorar os produtos dele; avalie isso antes de enviar documentos sigilosos ou dados pessoais.</AlertDescription>
    </Alert>
      <TaskDisclosure summary="Onde a chave é usada e como fica guardada"><p className="arcd-body-muted" style={{maxWidth:"72ch"}}>A chave atende Compras, Financeiro, Diário de obra, Orçamento, Planejamento, auditoria e o agente. Ela fica guardada no servidor e não aparece de novo.</p></TaskDisclosure>
    <div style={{maxWidth:"72ch"}}><Inp label={aiStatus.configured?"Substituir chave de acesso":"Chave de acesso do Gemini"} type={mostrarChave?"text":"password"} autoComplete="off" value={geminiKey} onChange={setGeminiKey} error={erroChave} description="Não envie a chave por mensagem ou e-mail."/></div>
    <div className="flex flex-wrap gap-2"><Btn v="primary" onClick={salvarIntegracaoIA} loading={salvandoIA&&"Validando…"} disabled={!geminiKey.trim()||Boolean(erroChave)} disabledReason={erroChave||"Cole a chave para validar."}><Ic n="check"/> {aiStatus.configured?"Validar e substituir":"Validar e conectar"}</Btn>{geminiKey?<Btn v="quiet" onClick={()=>setMostrarChave(v=>!v)}>{mostrarChave?"Ocultar chave":"Mostrar chave"}</Btn>:<span className="arcd-body-muted" style={{alignSelf:"center"}}>Cole a chave para validar.</span>}{aiStatus.source==="admin"&&<Btn v="destructive" onClick={desconectarIntegracaoIA} disabled={salvandoIA}>Desconectar</Btn>}</div>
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
