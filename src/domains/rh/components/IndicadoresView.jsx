import { contar } from "../../../design-system/copy.js";
// ===================================================================
// IndicadoresView — painel de indicadores do RH (achado "RH analytics"
// de docs/AUDITORIA_RH.md: o módulo não tinha nenhuma visão consolidada).
// Só leitura - nenhum dispatchCommand, nenhuma escrita. Agrega dados que já
// existem em data.employees/data.advances através dos mesmos cálculos puros
// já usados em Equipe/Rescisão (employeeLifecycleStatus, isAdvanceActive,
// employeeComplianceStatus), sem reimplementar nenhuma regra aqui.
// ===================================================================

import { Badge, Inp, PageHero, Sel } from "../../../legacy/ui.jsx";
import { TaskDisclosure } from "../../../design-system/patterns/TaskDisclosure.jsx";
import { FilterBar } from "../../../design-system/patterns/FilterBar.jsx";
import { EmptyState } from "../../../design-system/patterns/FeedbackState.jsx";
import { useWorkspaceState } from "../../../navigation/workspace-session.jsx";
import { C } from "../../../legacy/palette.js";
import { fmt, fmtDateFull, fullMonth, today } from "../../../legacy/format.js";
import { sessionContext } from "../../../lib/session-context.js";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import {
  rhComplianceSummary,
  rhHeadcountSummary,
  rhOpenAdvancesSummary,
  rhTurnoverForMonth,
} from "../analytics";
import { employeeComplianceStatus } from "../compliance";
import { employeeLifecycleStatus } from "../employee-commands";
import {useWorkflow} from '../../../features/workflow/WorkflowNavigation.jsx';
import {podeAcessarAba} from '../../administracao/abas-acesso.js';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {Alert} from '../../../components/ui/alert.jsx';

const CAIXA = { background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-3)" };
const TITULO = { fontSize: "var(--arcd-type-section-title)", fontWeight: "var(--arcd-font-weight-semibold)" };
// Consulta de Equipes sem recorte; cada indicador troca só o que o compõe.
const CONSULTA = { search: "", work: "all", status: "ativo", pending: "all", mode: "all", selectedEmployee: null };

function Indicadores({ data,currentUser }) {
  const {navigate}=useWorkflow();
  const asOf = today();
  const obras = data.obras || [];
  const [obraId, setObraId] = useWorkspaceState("rh_indic", "work", "all");
  const [mes, setMes] = useWorkspaceState("rh_indic", "month", asOf.slice(0, 7));
  const monthStr = mes || asOf.slice(0, 7);
  // Mesmo recorte de lotação da lista de Equipes, para o número e a lista baterem.
  const employees = (data.employees || []).filter(e => obraId === "all" || e.obra === obraId || e.lastObra === obraId);
  const ids = new Set(employees.map(e => e.id));

  const headcount = rhHeadcountSummary(employees, asOf);
  const turnover = rhTurnoverForMonth(employees, monthStr);
  const mesAnterior = new Date(Date.UTC(Number(monthStr.slice(0, 4)), Number(monthStr.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7);
  const anterior = rhTurnoverForMonth(employees, mesAnterior);
  const movimentos = [["startDate", "Entrou"], ["endDate", "Saiu"]].flatMap(([campo, rotulo]) => employees
    .filter(e => String(e[campo] || "").startsWith(monthStr)).map(employee => ({ employee, campo, rotulo })))
    .sort((a, b) => a.employee[a.campo].localeCompare(b.employee[b.campo]));
  const movimento = ({ admissions, terminations }) => `${contar(admissions, "admissão", "admissões")} e ${contar(terminations, "desligamento", "desligamentos")}`;
  const advances = rhOpenAdvancesSummary((data.advances || []).filter(a => obraId === "all" || ids.has(a.empId)));
  const compliance = rhComplianceSummary(employees, asOf);

  const aVencer = employees.filter(e => employeeLifecycleStatus(e, asOf) === "ativo" && employeeComplianceStatus(e, asOf).expiring.length > 0).length;
  const semValidadeEmDestaque = compliance.withExpiredCount === 0 && compliance.withoutDatesCount > 0;
  const pendentes = employees
    .filter(e => employeeLifecycleStatus(e, asOf) === "ativo")
    .map(e => ({ employee: e, expired: employeeComplianceStatus(e, asOf).expired }))
    .filter(item => item.expired.length > 0)
    .sort((a, b) => a.employee.name.localeCompare(b.employee.name));

  const abreEquipe = navigate && podeAcessarAba(currentUser, "equipe");
  const abrirFicha = abreEquipe ? employee => {
    sessionContext.setItem("arcd_editar_funcionario", employee.id);
    navigate("equipe", { obraId: employee.obra || "" });
  } : null;

  const nomeComFicha = employee => abrirFicha ? <RecordAction aria-label={`Abrir ficha de ${employee.name}`} onClick={() => abrirFicha(employee)}>{employee.name}</RecordAction> : employee.name;

  // Cada número abre em Equipes a lista que o compõe. CONSULTA é fixa: a ordem dos hooks não muda.
  const filtros = Object.entries(CONSULTA).map(([chave, inicial]) => [chave, useWorkspaceState("equipe", chave, inicial)[1]]);
  const abrirEquipe = abreEquipe ? (status, pending = "all") => {
    const consulta = { ...CONSULTA, work: obraId, status, pending };
    filtros.forEach(([chave, definir]) => definir(consulta[chave]));
    navigate("equipe", { obraId: obraId === "all" ? "" : obraId });
  } : null;

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)", maxWidth: 1280, margin: "var(--arcd-space-0) auto" }}>
      <PageHero
        title="Indicadores da equipe"
        description={`Calculado em ${fmtDateFull(asOf)}.`}
      />

      {!(data.employees || []).length ? <EmptyState title="Nenhum funcionário cadastrado" description="Os indicadores aparecem com o primeiro cadastro da equipe."
        action={abrirEquipe && <Button variant="secondary" onClick={() => abrirEquipe("ativo")}>Cadastrar em Equipes</Button>}/> : <>
      <FilterBar label="Obra" layout="grid">
        <Sel label="Obra" value={obraId} onChange={setObraId} options={[{ v: "all", l: "Todas as obras" }, ...obras.map(o => ({ v: o.id, l: o.name }))]}/>
      </FilterBar>
      <div className="mrc-kpi-strip mrc-kpi-strip--summary" role="group" aria-label="Indicadores da equipe">
        {[
          ["Funcionários ativos", headcount.ativo, contar(headcount.total, "cadastro no total", "cadastros no total"), undefined, headcount.ativo > 0 && ["ativo"], "Ver os ativos"],
          ["Saídas agendadas", headcount.desligamento_agendado, "Último dia já informado", undefined, headcount.desligamento_agendado > 0 && ["desligamento_agendado"], "Ver as saídas"],
          ["Adiantamentos em aberto", fmt(advances.total), contar(advances.count, "lançamento", "lançamentos"), advances.total ? "warning" : undefined, advances.count > 0 && ["admin", "rh"].includes(currentUser?.role) && ["todos", "advances"], "Ver quem tem adiantamento"],
          // Zero vencido sem nenhuma validade cadastrada não é "em dia": o alerta é a falta da data.
          semValidadeEmDestaque
            ? ["Documentação", contar(compliance.withoutDatesCount, "sem validade", "sem validade"), "Vencimento não conferido", "warning", ["ativo", "no_dates"], "Ver quem está sem validade"]
            : ["Documentação vencida", compliance.withExpiredCount, compliance.withoutDatesCount
            ? contar(compliance.withoutDatesCount, "ativo sem validade informada", "ativos sem validade informada")
            : `de ${contar(compliance.activeCount, "ativo", "ativos")}`, compliance.withExpiredCount ? "danger" : undefined, compliance.withExpiredCount > 0 && ["ativo", "documents"], "Ver os vencidos"],
        ].map(([label, value, detail, tone, lista, verLista]) => {
          // Cada atalho diz qual lista abre: quatro "Ver lista" iguais não se distinguem.
          const conteudo = <><span className="mrc-kpi__label">{label}</span><strong className="mrc-kpi__value">{value}</strong><small className="mrc-kpi__detail">{detail}</small>{lista && abrirEquipe && <span className="mrc-kpi__detail underline">{verLista}</span>}</>;
          return <div key={label} className="mrc-kpi-strip__item" data-tone={tone}>{lista && abrirEquipe
            ? <Button variant="quiet" className="mrc-kpi__action" onClick={() => abrirEquipe(...lista)}>{conteudo}</Button> : conteudo}</div>;
        })}
      </div>
      <section style={CAIXA}>
        <h2 style={TITULO}>Admissões e saídas</h2>
        <div className="flex flex-wrap items-end gap-3 mt-2">
          <Inp label="Mês" type="month" value={mes} onChange={setMes}/>
          <p className="arcd-field__description">{fullMonth(Number(monthStr.slice(5, 7)) - 1)} de {monthStr.slice(0, 4)}: {movimento(turnover)}. No mês anterior: {movimento(anterior)}.</p>
        </div>
        {movimentos.length > 0 && <TaskDisclosure summary="Ver quem entrou e quem saiu no mês">
          <ul>{movimentos.map(({ employee, campo, rotulo }) => <li key={campo + employee.id}>{nomeComFicha(employee)} · {rotulo} em {fmtDateFull(employee[campo])}</li>)}</ul>
        </TaskDisclosure>}
      </section>
      {/* Some só quando não há vencido, a vencer nem validade em falta. */}
      {(pendentes.length > 0 || aVencer > 0 || compliance.withoutDatesCount > 0) && <section style={CAIXA}>
        <h2 style={TITULO}>Documentos e certificações</h2>
        {/* Sem validade cadastrada, "nenhum vencido" não é garantia: o desvio abre o cartão. */}
        {compliance.withoutDatesCount > 0 && <Alert variant="warning" role="status" data-tone="warning" className="mt-2 font-semibold">{contar(compliance.withoutDatesCount, "sem validade de ASO/NR", "sem validade de ASO/NR")} — vencimento desconhecido</Alert>}
        <p className="arcd-field__description mt-2">{pendentes.length ? `${contar(pendentes.length, "ativo", "ativos")} com ASO ou treinamento (NR) vencido.`
          : compliance.withoutDatesCount ? "Entre os que têm validade cadastrada, nenhum ASO ou treinamento (NR) vencido."
          : "Nenhum funcionário ativo com ASO ou treinamento (NR) vencido."}{compliance.withoutDatesCount ? " Sem a validade cadastrada em Equipes, o vencimento não é conferido." : ""}</p>
        {abrirEquipe && <div className="flex flex-wrap gap-2 mt-2">
          {aVencer > 0 && <Button variant="secondary" onClick={() => abrirEquipe("ativo", "expiring")}>Ver {contar(aVencer, "ativo", "ativos")} com validade a vencer em 30 dias</Button>}
          {/* Em destaque no indicador, o atalho já está lá. */}
          {compliance.withoutDatesCount > 0 && !semValidadeEmDestaque && <Button variant="secondary" onClick={() => abrirEquipe("ativo", "no_dates")}>Ver {contar(compliance.withoutDatesCount, "ativo", "ativos")} sem validade informada</Button>}
        </div>}
        {pendentes.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-1)", marginTop: "var(--arcd-space-2)" }}>
            {pendentes.map(({ employee, expired }) => (
              <div key={employee.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)", padding: "var(--arcd-space-2) var(--arcd-space-0)", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                <span style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{nomeComFicha(employee)}</span>
                <div style={{ display: "flex", gap: "var(--arcd-space-1)", flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {expired.map(label => <Badge key={label} color={C.red}>{label}</Badge>)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>}

      <div className="flex flex-wrap items-center gap-2">
      <p className="arcd-field__description">O custo da equipe por competência fica no DRE.</p>
      {navigate&&podeAcessarAba(currentUser,'dre')&&<Button variant="secondary" onClick={()=>navigate('dre',{obraId:obraId==='all'?'':obraId})}>Abrir DRE</Button>}
      {navigate&&podeAcessarAba(currentUser,'folha')&&<Button variant="secondary" onClick={()=>navigate('folha',{obraId:currentUser.obraId||'',year:Number(asOf.slice(0,4)),month:Number(asOf.slice(5,7))-1})}>Consultar Folha</Button>}
      </div>
      </>}
    </div>
  );
}

export default Indicadores;
