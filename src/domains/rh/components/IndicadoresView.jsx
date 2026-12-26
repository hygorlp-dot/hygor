import { contar } from "../../../design-system/copy.js";
// ===================================================================
// IndicadoresView — painel de indicadores do RH (achado "RH analytics"
// de docs/AUDITORIA_RH.md: o módulo não tinha nenhuma visão consolidada).
// Só leitura - nenhum dispatchCommand, nenhuma escrita. Agrega dados que já
// existem em data.employees/data.advances através dos mesmos cálculos puros
// já usados em Equipe/Rescisão (employeeLifecycleStatus, isAdvanceActive,
// employeeComplianceStatus), sem reimplementar nenhuma regra aqui.
// ===================================================================

import { Badge, PageHero } from "../../../legacy/ui.jsx";
import { C, TYPO } from "../../../legacy/palette.js";
import { fmt, fmtDateFull, today } from "../../../legacy/format.js";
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

function Indicadores({ data,currentUser }) {
  const {navigate}=useWorkflow();
  const asOf = today();
  const monthStr = asOf.slice(0, 7);
  const employees = data.employees || [];

  const headcount = rhHeadcountSummary(employees, asOf);
  const turnover = rhTurnoverForMonth(employees, monthStr);
  const advances = rhOpenAdvancesSummary(data.advances || []);
  const compliance = rhComplianceSummary(employees, asOf);

  const semValidadeEmDestaque = compliance.withExpiredCount === 0 && compliance.withoutDatesCount > 0;
  const abrirEquipes = navigate && podeAcessarAba(currentUser, "equipe")
    ? action => navigate("equipe", {}, { action }) : null;

  const pendentes = employees
    .filter(e => employeeLifecycleStatus(e, asOf) === "ativo")
    .map(e => ({ employee: e, expired: employeeComplianceStatus(e, asOf).expired }))
    .filter(item => item.expired.length > 0)
    .sort((a, b) => a.employee.name.localeCompare(b.employee.name));

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)", maxWidth: 1280, margin: "var(--arcd-space-0) auto" }}>
      <PageHero
        eyebrow="Recursos Humanos"
        title="Indicadores"
        description="Visão consolidada de quadro, movimentação, adiantamentos e documentação da equipe."
      />

      <div className="mrc-kpi-strip mrc-kpi-strip--summary" role="group" aria-label="Indicadores da equipe">
        {[
          ["Funcionários ativos", headcount.ativo, contar(headcount.total, "cadastro no total", "cadastros no total")],
          ["Saídas agendadas", headcount.desligamento_agendado, "Último dia já informado", headcount.desligamento_agendado ? "warning" : undefined],
          ["Adiantamentos em aberto", fmt(advances.total), contar(advances.count, "lançamento", "lançamentos"), advances.total ? "warning" : undefined],
          // Zero vencido sem nenhuma validade cadastrada não é "em dia": o alerta é a falta da data (crítica de 25/12/2026).
          semValidadeEmDestaque
            ? ["Documentação", contar(compliance.withoutDatesCount, "sem validade", "sem validade"), "Vencimento não conferido: cadastre a validade em Equipes", "warning", "documentacao"]
            : ["Documentação vencida", compliance.withExpiredCount, compliance.withoutDatesCount
              ? `${contar(compliance.withoutDatesCount, "ativo sem validade informada", "ativos sem validade informada")}`
              : `de ${contar(compliance.activeCount, "ativo", "ativos")}`, compliance.withExpiredCount ? "danger" : undefined, "documentacao"],
        ].map(([label, value, detail, tone, key]) => <div key={key||label} className="mrc-kpi-strip__item" data-tone={tone} data-kpi={key}>
          <span className="mrc-kpi__label">{label}</span><strong className="mrc-kpi__value">{value}</strong><small className="mrc-kpi__detail">{detail}</small>
          {/* O atalho abre a lista do que o cartão mostra: vencidos ou sem validade. */}
          {key==="documentacao"&&abrirEquipes&&(compliance.withExpiredCount>0
            ?<Button variant="link" size="sm" onClick={()=>abrirEquipes("review-expired-documents")}>Ver vencidos em Equipes</Button>
            :semValidadeEmDestaque&&<Button variant="link" size="sm" onClick={()=>abrirEquipes("review-missing-document-dates")}>Ver sem validade em Equipes</Button>)}
        </div>)}
      </div>
      <p style={{ fontSize: "var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>No mês: {contar(turnover.admissions, "admissão", "admissões")} e {contar(turnover.terminations, "desligamento", "desligamentos")}.</p>

      <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-3)" }}>
        <p style={TYPO.eyebrow}>Documentos e certificações vencidos</p>
        {pendentes.length === 0 && <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-2)" }}>Nenhum funcionário ativo com ASO ou treinamento (NR) vencido.{compliance.withoutDatesCount ? ` ${contar(compliance.withoutDatesCount, "ativo ainda não tem", "ativos ainda não têm")} validade cadastrada em Equipes: sem a data, o vencimento não é conferido.` : ""}</p>}
        {pendentes.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-1)", marginTop: "var(--arcd-space-2)" }}>
            {pendentes.map(({ employee, expired }) => (
              <div key={employee.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)", padding: "var(--arcd-space-2) var(--arcd-space-0)", borderBottom: "var(--arcd-border-width) solid var(--arcd-border-default)" }}>
                <span style={{ fontSize: "var(--arcd-type-body)", fontWeight:"var(--arcd-font-weight-semibold)", color: "var(--arcd-text-primary)" }}>{employee.name}</span>
                <div style={{ display: "flex", gap: "var(--arcd-space-1)", flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {expired.map(label => <Badge key={label} color={C.red}>{label}</Badge>)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Indicadores calculados em {fmtDateFull(asOf)}. Este painel reúne equipe e documentação. Para conferir a folha, abra Folha e selecione a obra e o período. O custo reconhecido por competência é consultado no DRE, conforme seu acesso; pagamento e custo são informações diferentes.</p>
      {navigate&&podeAcessarAba(currentUser,'folha')&&<Button variant="secondary" onClick={()=>navigate('folha',{obraId:currentUser.obraId||'',year:Number(asOf.slice(0,4)),month:Number(asOf.slice(5,7))-1})}>Consultar Folha</Button>}
    </div>
  );
}

export default Indicadores;
