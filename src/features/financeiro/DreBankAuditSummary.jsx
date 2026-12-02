import { contar } from "../../design-system/copy.js";
import { Button } from "../../components/ui/button.jsx";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useWorkspaceState } from "../workflow/workspace-session.jsx";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const money = cents => currency.format(cents === 0 ? 0 : cents / 100);

export default function DreBankAuditSummary({ report, month, year, netResult, currentUser }) {
  const audit = report.bankAudit?.summary?.[month];
  const competence = `${year}-${String(month + 1).padStart(2, "0")}`;
  const closing = report.closings?.find(item => item.competence === competence);
  const {navigate}=useWorkflow();
  const [,setFinanceArea]=useWorkspaceState("fin","areaFinanceira","hoje");
  const [,setClosingMonth]=useWorkspaceState("fin","closingCompetence",competence);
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
  return <details className="dre-bank-audit">
    <summary>Conferência do extrato e do fechamento</summary>
    <p>{closing
      ? `DRE fechado${closing.date?` em ${new Date(closing.date).toLocaleDateString("pt-BR")}`:""}${closing.author?` por ${closing.author}`:""}. A posição do extrato reflete a consulta atual.`
      : "Sem fechamento formal registrado para esta competência."}</p>
    {closing?.id&&<p>Referência do fechamento {closing.id}</p>}
    {!closing&&currentUser?.role==="admin"&&navigate&&<Button type="button" variant="outline" onClick={()=>{
      setClosingMonth(competence);setFinanceArea("fechamento");navigate("fin");
    }}>Abrir fechamento mensal</Button>}
    {audit.movements>0?<p>{contar(audit.movements,"movimento","movimentos")} no extrato importado. {contar(audit.explained,"explicado","explicados")}, {contar(audit.pending,"a revisar","a revisar")} e {contar(audit.ignored,"ignorado","ignorados")}.</p>
      : <p>Sem movimentos no extrato importado para este mês.</p>}
    {audit.unassigned>0&&<p>{contar(audit.unassigned,"movimento sem conta vinculada","movimentos sem conta vinculada")}. Confira a conta dos extratos.</p>}
    <dl className="dre-memorial__fields">{rows.map(([label,value])=>
      <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>
    )}</dl>
    <p>Diferenças podem incluir valores em aberto e cálculos por competência.</p>
  </details>;
}
