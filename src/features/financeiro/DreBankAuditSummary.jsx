import { contar } from "../../design-system/copy.js";
import { useRef, useState } from "react";
import { Button } from "../../components/ui/button.jsx";
import { Input } from "../../design-system/primitives/Input.jsx";
import { Textarea } from "../../design-system/primitives/Textarea.jsx";
import { reabrirFechamentoFinanceiro } from "../../api.js";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const money = cents => currency.format(cents === 0 ? 0 : cents / 100);
const dateTime = value => new Date(value).toLocaleString("pt-BR");

export default function DreBankAuditSummary({ report, month, year, netResult, currentUser, onReopened }) {
  const audit = report.bankAudit?.summary?.[month];
  const competence = `${year}-${String(month + 1).padStart(2, "0")}`;
  const closing = report.closings?.find(item => item.competence === competence);
  const revisions = (report.revisions||[]).filter(item=>item.competence===competence);
  const {navigate}=useWorkflow();
  const [,setFinanceArea]=useWorkspaceState("fin","areaFinanceira","hoje");
  const [,setClosingMonth]=useWorkspaceState("fin","closingCompetence",competence);
  const [editing,setEditing]=useState(false);
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState("");
  const submitting=useRef(false);
  const passwordInput=useRef(null);
  const reopen=async event=>{
    event.preventDefault();
    if(submitting.current)return;
    const reason=new FormData(event.currentTarget).get("reason");
    const password=passwordInput.current.value;
    passwordInput.current.value="";
    submitting.current=true;setBusy(true);setFailure("");
    try{
      const result=await reabrirFechamentoFinanceiro({closingId:closing.id,reason,password});
      if(!result.ok){setFailure(result.error);return;}
      setEditing(false);
      await onReopened(result);
    }catch{setFailure("Atualize a consulta e confira a competência.");}
    finally{submitting.current=false;setBusy(false);}
  };
  if (!audit) return <p role="status">Conferência bancária indisponível neste demonstrativo.</p>;
  const netBank = audit.incomingCents - audit.outgoingCents;
  const rows = [
    ["Entradas no extrato", audit.incomingCents],
    ["Saídas no extrato", -audit.outgoingCents],
    ["Movimentação líquida do banco", netBank],
    ["Vinculado ao DRE do mês", audit.samePeriodNetCents],
    ["Vinculado a outros meses do DRE", audit.otherPeriodNetCents],
    ["Aportes, financiamentos e transferências sem efeito no DRE", audit.outsideDreNetCents],
    ["Parcela ainda sem explicação", audit.pendingNetCents],
    ["Movimentos ignorados na Conciliação", audit.ignoredNetCents],
    ["Resultado líquido do DRE", netResult],
    ["Diferença entre banco e resultado", netBank - netResult],
  ];
  return <><details className="dre-bank-audit">
    <summary>Conferência do extrato e do fechamento</summary>
    <p>{closing
      ? `DRE fechado${closing.date?` em ${new Date(closing.date).toLocaleDateString("pt-BR")}`:""}${closing.author?` por ${closing.author}`:""}. A posição do extrato reflete a consulta atual.`
      : revisions.length ? "Competência reaberta para revisão."
      : "Sem fechamento formal registrado para esta competência."}</p>
    {closing?.id&&<p>Referência do fechamento {closing.id}</p>}
    {!closing&&currentUser?.role==="admin"&&navigate&&<Button type="button" variant="outline" onClick={()=>{
      setClosingMonth(competence);setFinanceArea("fechamento");navigate("fin");
    }}>Abrir fechamento mensal</Button>}
    {closing&&currentUser?.role==="financeiro"&&!currentUser.obraId&&!editing&&<Button type="button" variant="outline" onClick={()=>setEditing(true)}>Reabrir para revisão</Button>}
    {closing&&editing&&<form className="dre-bank-audit__revision" onSubmit={reopen} aria-label="Reabrir competência para revisão">
      <p>Reabrir {competence} para ajustes preserva a versão anterior.</p>
      <Textarea label="Motivo da revisão" name="reason" rows={3} required minLength={15} maxLength={1000} disabled={busy}/>
      <Input label="Senha da sua conta do Financeiro" ref={passwordInput} type="password" autoComplete="current-password" required disabled={busy}/>
      {failure&&<p role="alert">{failure}</p>}
      <Button type="button" variant="outline" disabled={busy} onClick={()=>{setEditing(false);setFailure("");}}>Cancelar</Button>
      <Button type="submit" disabled={busy}>{busy?"Confirmando…":"Confirmar reabertura"}</Button>
    </form>}
    {audit.movements>0?<p>{contar(audit.movements,"movimento","movimentos")} no extrato importado. {contar(audit.explained,"explicado","explicados")}, {contar(audit.pending,"a revisar","a revisar")} e {contar(audit.ignored,"ignorado","ignorados")}.</p>
      : <p>Sem movimentos no extrato importado para este mês.</p>}
    {audit.unassigned>0&&<p>{contar(audit.unassigned,"movimento sem conta vinculada","movimentos sem conta vinculada")}. Confira a conta dos extratos.</p>}
    <dl className="dre-memorial__fields">{rows.map(([label,value])=>
      <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>
    )}</dl>
    <p>Diferenças podem incluir valores em aberto e cálculos por competência.</p>
  </details>
    {revisions.length>0&&<section aria-label="Revisões do fechamento">
      <h3>Revisões do fechamento</h3>
      {revisions.map(item=><div key={item.id} className="dre-bank-audit__revision">
        <p><strong>Reaberto por {item.author}</strong> · <time dateTime={item.date}>{dateTime(item.date)}</time></p>
        <p>Motivo da revisão · {item.reason}</p>
        {item.previousResult!=null&&<p>Resultado do fechamento anterior {currency.format(item.previousResult)}</p>}
        {item.closedAt?<><p><strong>Novo fechamento por {item.closedBy}</strong> · <time dateTime={item.closedAt}>{dateTime(item.closedAt)}</time></p>
          {item.revisedResult!=null&&<p>Resultado revisado {currency.format(item.revisedResult)}</p>}</>:<p>Aguardando novo fechamento.</p>}
      </div>)}
    </section>}
  </>;
}
