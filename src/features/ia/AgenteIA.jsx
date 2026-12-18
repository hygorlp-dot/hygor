import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarIA, configurarGemini, removerConfiguracaoIA, verificarStatusIA } from "../../api";
import { C } from "../../legacy/palette.js";
import { fmt, fmtDateFull, today } from "../../legacy/format.js";
import { Badge, Btn, Ic, Inp, PageHero } from "../../legacy/ui.jsx";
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
// Funciona com análise local do app e, se existir backend /api/ai-agent,
// usa o endpoint de IA sem expor chave no navegador.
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
      const m2 = c.areaM2 > 0 ? `  ${fmt(c.laborCostPerM2)}/m mão de obra` : "  área m não cadastrada";
      return `- ${c.obraName}: ${fmt(c.laborCost)} mão de obra | ${fmt(c.totalCost)} com benefícios${m2}`;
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
    parts.push("\nObras sem metragem cadastrada:");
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
    ctx.pendingUnlocks.length ? `Há ${contar(ctx.pendingUnlocks.length,"solicitação de permissão pendente","solicitações de permissão pendentes")}.` : "Não há solicitação de permissão pendente.",
  ].join("\n");
};

const agentFormatPriorities = ctx => {
  const priorities = [];

  if (ctx.pendingPointObras.length) priorities.push(`Finalizar ponto de ${contar(ctx.pendingPointObras.length,"obra pendente","obras pendentes")}.`);
  if (ctx.pendingUnlocks.length) priorities.push(`Analisar ${contar(ctx.pendingUnlocks.length,"solicitação","solicitações")} de alteração de ponto.`);
  if (ctx.noAreaObras.length) priorities.push(`Cadastrar metragem de ${contar(ctx.noAreaObras.length,"obra","obras")} para custo por m.`);
  if (ctx.incompleteEmployees.length) priorities.push(`Corrigir cadastro de ${contar(ctx.incompleteEmployees.length,"funcionário ativo","funcionários ativos")}.`);
  if (!priorities.length) priorities.push("Não há alertas críticos. Mantenha a rotina de finalizar o ponto por obra ao fim do dia.");

  return [
    "Prioridades sugeridas pelo agente:",
    ...priorities.map((p, i) => `${i + 1}. ${p}`),
  ].join("\n");
};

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
    "Análise geral do agente:",
    agentFormatPriorities(ctx),
    "",
    agentFormatPendingPoints(ctx),
    "",
    agentFormatPayroll(ctx),
  ].join("\n");
};

async function askRemoteAgentIfAvailable(data, question) {
  try {
    const payload = await chamarIA({ modulo:"geral", question, context:buildAgentContext(data) });
    if (!payload.ok) return null;
    return payload?.answer || null;
  } catch {
    return null;
  }
}

export function AgenteIA({ data, showToast, onTab }) {
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const initialAnswer = useMemo(() => generateLocalAgentAnswer(data, "prioridades"), [data]);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Sou o Agente IA da ArcD Obras. Posso ajudar com ponto pendente, folha, custo por obra, custo por m, cadastros incompletos e alertas operacionais.",
    },
    { role: "assistant", text: initialAnswer },
  ]);

  const ctx = useMemo(() => buildAgentContext(data), [data]);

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

    const remote = await askRemoteAgentIfAvailable(data, q);
    const answer = remote || generateLocalAgentAnswer(data, q);

    setMessages(prev => [...prev, { role: "assistant", text: answer }]);
    setThinking(false);
  };

  const copyLastAnswer = () => {
    const last = [...messages].reverse().find(m => m.role === "assistant")?.text || "";
    if (!last) return;
    navigator.clipboard.writeText(last).then(() => showToast("Resposta copiada.")).catch(() => showToast("Erro ao copiar.", "error"));
  };

  const goToPendingPoint = () => {
    onTab?.("ponto");
    if (ctx.pendingPointObras.length) showToast("Abra a obra pendente no filtro do ponto.", "warn");
  };

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHero
        eyebrow="Assistente operacional"
        title="Agente IA ArcD"
        description="Analisa ponto, folha, obras, pendências, custo por obra e custo de mão de obra por m²."
      />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "var(--arcd-space-2)" }}>
        {[
          [ctx.allPointsDoneToday ? "Ponto completo" : "Ponto pendente", ctx.allPointsDoneToday ? "Todas as obras" : `${contar(ctx.pendingPointObras.length,"obra","obras")}`, ctx.allPointsDoneToday ? C.green : C.red],
          ["Funcionários ativos", ctx.activeEmployees, C.yellow],
          ["Solicitações", ctx.pendingUnlocks.length, ctx.pendingUnlocks.length ? C.red : C.green],
          ["Obras sem m", ctx.noAreaObras.length, ctx.noAreaObras.length ? C.orange : C.green],
        ].map(([label, value, color]) => (
          <div key={label} style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, borderTop: `3px solid ${color}`, padding: "var(--arcd-space-3)", borderRadius: "var(--arcd-box-radius)" }}>
            <p style={{ color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", textTransform: "uppercase", fontWeight:600 }}>{label}</p>
            <p style={{ color, fontFamily:"var(--arcd-font-sans)", fontSize: "var(--arcd-type-kpi)", fontWeight:600 }}>{value}</p>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--arcd-space-2)" }}>
        <Btn v="warning" onClick={goToPendingPoint} full><Ic n="clock" /> Ir para Ponto</Btn>
        <Btn v="ghost" onClick={() => onTab?.("relat")} full><Ic n="chart" /> Ver Relatórios</Btn>
      </div>

      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)", borderRadius: "var(--arcd-box-radius)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, fontSize: "var(--arcd-type-section-title)", textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>
          Perguntas rápidas
        </h3>
        <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
          {quickPrompts.map(p => (
            <button
              key={p}
              onClick={() => sendQuestion(p)}
              style={{
                background: "var(--arcd-surface-card)",
                color: "var(--arcd-text-primary)",
                border: `var(--arcd-border-width) solid var(--arcd-border-default)`,
                borderLeft: `var(--arcd-border-width) solid ${C.yellow}`,
                padding: "var(--arcd-space-2) var(--arcd-space-2)",
                borderRadius: "var(--arcd-radius-pill)",
                cursor: "pointer",
                fontSize: "var(--arcd-type-control)",
                fontWeight:600,
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)", borderRadius: "var(--arcd-box-radius)", minHeight: 300 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--arcd-space-2)" }}>
          <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, fontSize: "var(--arcd-type-section-title)", textTransform: "uppercase" }}>
            Conversa com o agente
          </h3>
          <Btn v="ghost" size="sm" onClick={copyLastAnswer}><Ic n="copy" /> Copiar</Btn>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-2)", maxHeight: 390, overflowY: "auto", paddingRight: "var(--arcd-space-half)" }}>
          {messages.map((m, idx) => (
            <div
              key={`${m.role}-${idx}`}
              style={{
                alignSelf: m.role === "user" ? "flex-end" : "stretch",
                maxWidth: m.role === "user" ? "86%" : "100%",
                background: m.role === "user" ? C.yellow : "var(--arcd-surface-card)",
                color: m.role === "user" ? "var(--arcd-surface-page)" : "var(--arcd-text-primary)",
                border: `var(--arcd-border-width) solid ${m.role === "user" ? C.yellow : C.border}`,
                borderLeft: m.role === "assistant" ? `4px solid ${C.yellow}` : undefined,
                borderRadius: "var(--arcd-box-radius)",
                padding: "var(--arcd-space-2) var(--arcd-space-3)",
                whiteSpace: "pre-wrap",
                fontSize: "var(--arcd-type-body)",
                lineHeight: 1.35,
              }}
            >
              {m.text}
            </div>
          ))}
          {thinking && (
            <div style={{ color: C.yellow, fontSize: "var(--arcd-type-body)", fontWeight:600, padding: "var(--arcd-space-1) var(--arcd-space-half)" }}>
              Agente analisando dados...
            </div>
          )}
        </div>
      </div>

      <div className="fluid-grid" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "var(--arcd-space-2)" }}>
        <Inp
          value={input}
          onChange={setInput}
          placeholder="Pergunte: quais obras faltam ponto? qual maior custo por m?"
        />
        <Btn onClick={() => sendQuestion()} disabled={thinking || !input.trim()}>
          <Ic n="brain" /> Enviar
        </Btn>
      </div>

      <p style={{ color: "var(--arcd-text-secondary)", fontSize:"var(--arcd-type-label)", lineHeight: 1.35 }}>
        O agente usa os dados já cadastrados no sistema. Se existir uma rota segura <strong>/api/ai-agent</strong>, ele usa IA generativa; caso contrário, responde com análise local automática, sem expor chaves no navegador.
      </p>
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
      const mensagem=result.warning||"Gemini conectado a todas as IAs do ArcD.";
      setGeminiKey("");setResultadoConfiguracao({tipo:result.warning?"aviso":"sucesso",mensagem});await carregarStatusIA();showToast(mensagem,result.warning?"error":undefined);
    }catch{
      const mensagem="Não foi possível alcançar o servidor de configuração. Tente novamente.";
      setResultadoConfiguracao({tipo:"erro",mensagem});showToast(mensagem,"error");
    }finally{setSalvandoIA(false);}
  };
  const desconectarIntegracaoIA=async()=>{
    if(!window.confirm("Desconectar o Gemini configurado no ArcD?"))return;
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
    <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)",alignItems:"end"}}><Inp label={aiStatus.configured?"Substituir chave de API":"Chave da API Gemini"} type="password" value={geminiKey} onChange={setGeminiKey} placeholder="Cole a chave somente aqui"/><div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}><Btn onClick={salvarIntegracaoIA} disabled={salvandoIA||!geminiKey.trim()}><Ic n="check"/> {salvandoIA?"Validando...":aiStatus.configured?"Validar e substituir":"Validar e conectar"}</Btn>{aiStatus.source==="admin"&&<Btn v="danger" onClick={desconectarIntegracaoIA} disabled={salvandoIA}>Desconectar</Btn>}</div></div>
    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>Crie e copie a chave em <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{color:C.blue,fontWeight:600}}>Google AI Studio · Chaves de API ↗</a>. O nível gratuito tem limites de uso e o Google informa que entradas e respostas podem ser usadas para melhorar seus produtos; avalie isso antes de enviar documentos sigilosos ou dados pessoais.</p>
  </div>;
}

export function ConfiguracaoIA({ showToast }) {
  return <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero
      eyebrow="Administração da IA"
      title="Configurar Gemini"
      description="Uma única chave para todos os módulos inteligentes do ArcD."
    />
    <IntegracaoGemini showToast={showToast} standalone/>
  </div>;
}
