import { useState } from "react";
import { Badge, Btn, CampoCNPJ, Ic, Inp, PageHero, Sel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { fmtDateFull, pct1, today, uid } from "../../legacy/format.js";
import { contar } from "../../design-system/copy.js";
import { FormSection } from "../../design-system/patterns/FormSection.jsx";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { ThemeSettings } from "../../design-system/theme/ThemeSettings";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { getPayrollHolidays } from "../../domains/ponto/attendance-engine";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import { ALIQUOTA_FIELDS, formatAliquotaInput, parseAliquotaInput } from "../../domains/config/aliquota-input.js";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { useHelpTopic } from "../help/HelpContext.jsx";
import { FlowTabs, useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useWorkspaceState } from "../workflow/workspace-session.jsx";

const pct2 = valor => `${new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(valor) || 0)}%`;
// Mesmo identificador de operação do ponto usado no LegacyApp.
const pointOperationId = () => crypto.randomUUID();
const STATUS_LABEL = { approved: "Aprovada", rejected: "Recusada", pending: "Pendente" };

const aliquotasDoFormulario = config => Object.fromEntries(ALIQUOTA_FIELDS.map(field => [field, formatAliquotaInput(config?.[field])]));

//
// Ajustes da empresa. Cada assunto tem a sua seção e a sua única ação principal.
// Usuários e a chave de IA têm tela própria; aqui ficam só os atalhos.
//
export function Config({ data, showToast, currentUser, dispatchAttendanceCommand, dispatchCommand, onTab }) {
  const { formGrid } = useBreakpoint();
  const { navigate } = useWorkflow();
  const [form, setForm] = useState(data.config);
  const [aliquotas, setAliquotas] = useState(() => aliquotasDoFormulario(data.config));
  // Só o que foi digitado é convertido e enviado; o valor salvo não é regravado à toa.
  const [aliquotasEditadas, setAliquotasEditadas] = useState(() => new Set());
  const [secao, setSecao] = useWorkspaceState("config", "secao", "preferencias");
  const [holidayYear, setHolidayYear] = useState(new Date().getFullYear());
  useHelpTopic("config", `config_${secao}`, 5);
  const setField = key => value => setForm(f => ({ ...f, [key]: value }));
  const setAliquota = key => value => {
    setAliquotas(a => ({ ...a, [key]: value }));
    setAliquotasEditadas(edited => new Set(edited).add(key));
  };
  const holidays = getPayrollHolidays(data, holidayYear);
  const aliquotaNumbers = Object.fromEntries(ALIQUOTA_FIELDS.map(field => [field, aliquotasEditadas.has(field) ? parseAliquotaInput(aliquotas[field]) : Number(form[field] || 0)]));
  const aliquotaErrors = Object.fromEntries(ALIQUOTA_FIELDS.map(field => [field, Number.isFinite(aliquotaNumbers[field]) ? "" : "Use só números, com vírgula para decimais. Ex.: 0,65"]));
  const somaAliquotas = (...fields) => fields.reduce((total, field) => total + (Number.isFinite(aliquotaNumbers[field]) ? aliquotaNumbers[field] : 0), 0);

  const saveConfig = async (fields, successMessage, { resetAliquotas = false } = {}) => {
    const result=await dispatchCommand(atual=>({
      type:OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED,
      idempotencyKey:`configuracao-empresa-${uid()}`,
      expectedVersion:Number(form.version||0),
      payload:{config:{...atual.config,...form,...fields}},
    }));
    if(!result?.ok){
      showToast(result?.reason||"As configurações não foram confirmadas pelo servidor.","error");
      return;
    }
    if(result.data?.config){
      setForm(result.data.config);
      // Salvar outra seção não descarta alíquotas digitadas e ainda não salvas.
      if(resetAliquotas){setAliquotas(aliquotasDoFormulario(result.data.config));setAliquotasEditadas(new Set());}
    }else{
      setForm(f=>({...f,...fields}));
      if(resetAliquotas)setAliquotasEditadas(new Set());
    }
    showToast(successMessage);
  };
  const saveCompany = () => saveConfig({}, "Dados da empresa salvos.");
  const saveAliquotas = () => {
    if (ALIQUOTA_FIELDS.some(field => aliquotaErrors[field])) {
      showToast("Confira as alíquotas destacadas antes de salvar.", "error");
      return;
    }
    const changed = Object.fromEntries([...aliquotasEditadas].map(field => [field, aliquotaNumbers[field]]));
    saveConfig(changed, "Alíquotas salvas.", { resetAliquotas: true });
  };

  const approveRequest = async id => {
    const result=await dispatchAttendanceCommand({
      action:"attendance-unlock-approve",
      operationId:pointOperationId(),
      requestId:id,
    });
    if(!result?.ok){
      showToast(result?.reason||"A permissão não foi aprovada pelo servidor.","error");
      return;
    }
    showToast("Permissão aprovada por 30 minutos.");
  };

  const rejectRequest = async id => {
    const result=await dispatchAttendanceCommand({
      action:"attendance-unlock-reject",
      operationId:pointOperationId(),
      requestId:id,
    });
    if(!result?.ok){
      showToast(result?.reason||"A solicitação não foi recusada pelo servidor.","error");
      return;
    }
    showToast("Solicitação recusada.");
  };

  const pending = (data.unlockRequests||[]).filter(r => r.status === "pending").slice().reverse();
  const recent = (data.unlockRequests||[]).slice().reverse().slice(0, 12);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `arcd-obras-backup-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Backup exportado.");
  };

  const openUsers = () => navigate ? navigate("admin_central", {}, { action: "open-users" }) : onTab?.("admin_central");
  const openIntegration = () => navigate ? navigate("ia_config", {}) : onTab?.("ia_config");
  const canOpenCentral = podeAcessarAba(currentUser, "admin_central");
  const canOpenIntegration = podeAcessarAba(currentUser, "ia_config");

  const steps = [
    { id: "preferencias", label: "Preferências pessoais", description: "Tema e espaçamento da tela. Valem só para você, neste navegador." },
    { id: "empresa", label: "Dados da empresa", description: "Nome, CNPJ e contatos usados em documentos, avisos e solicitações." },
    { id: "tributacao", label: "Tributação", description: "Alíquotas usadas no cálculo automático do DRE da empresa." },
    { id: "liberacoes", label: "Liberações do ponto", count: pending.length || null, description: "Pedidos para alterar um ponto já finalizado." },
    { id: "feriados", label: "Feriados", description: "Feriados considerados no ponto e na data de pagamento." },
    { id: "backup", label: "Backup", description: "Cópia dos dados da empresa em arquivo, para guardar fora do sistema." },
  ];

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHero title="Ajustes" description="Preferências pessoais e parâmetros da empresa, um assunto por vez." />
      <FlowTabs label="Assuntos dos ajustes" active={secao} onChange={setSecao} steps={steps} />

      {secao === "preferencias" && <ThemeSettings />}

      {secao === "empresa" && <FormSection title="Dados da empresa">
        <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-3)", alignItems: "start" }}>
          <Inp label="Empresa" value={form.companyName} onChange={setField("companyName")} />
          <Inp label="Produto" value={form.productName} onChange={setField("productName")} description="Nome do sistema mostrado nos documentos." />
          <CampoCNPJ value={form.cnpj} onChange={setField("cnpj")} onEncontrado={d=>setForm(f=>({...f, companyName: f.companyName||d.razaoSocial||d.nome }))}/>
          <Inp label="Responsável RH" value={form.hrName} onChange={setField("hrName")} />
          <Inp label="E-mail RH" type="email" value={form.hrEmail} onChange={setField("hrEmail")} />
          <Inp label="WhatsApp RH" inputMode="tel" value={form.hrPhone} onChange={setField("hrPhone")} description="Só números, com DDI 55 e DDD. Ex.: 5581999990000" />
          <Inp label="WhatsApp de Compras" inputMode="tel" value={form.whatsappCompras} onChange={setField("whatsappCompras")} description="Só números, com DDI e DDD." />
          <Inp label="E-mail aprovador" type="email" value={form.approverEmail} onChange={setField("approverEmail")} description="Recebe um e-mail com o pedido de liberação do ponto quando o perfil de quem pede tem acesso a este endereço. Os pedidos sempre ficam em Liberações do ponto." />
        </div>
        <div style={{ marginTop: "var(--arcd-space-3)" }}><Btn v="primary" onClick={saveCompany}><Ic n="check" /> Salvar dados da empresa</Btn></div>
      </FormSection>}

      {secao === "tributacao" && <FormSection title="Tributação do DRE" description="ISS, PIS e COFINS incidem sobre o faturamento; IR e CSLL, sobre o lucro antes do IR (LAIR). Use vírgula para decimais, como em 0,65.">
        <ScopeNote title="Simples Nacional">preencha só o ISS com a alíquota efetiva total do Simples e deixe PIS, COFINS, IR e CSLL vazios, para não somar o imposto duas vezes.</ScopeNote>
        <div style={{ display:"grid", gridTemplateColumns:formGrid(2), gap:"var(--arcd-space-3)", marginTop:"var(--arcd-space-3)", alignItems:"start" }}>
          <Inp label="ISS (%)" inputMode="decimal" value={aliquotas.aliquotaISS} onChange={setAliquota("aliquotaISS")} error={aliquotaErrors.aliquotaISS} description="Ex.: 5"/>
          <Inp label="PIS (%)" inputMode="decimal" value={aliquotas.aliquotaPIS} onChange={setAliquota("aliquotaPIS")} error={aliquotaErrors.aliquotaPIS} description="Ex.: 0,65"/>
          <Inp label="COFINS (%)" inputMode="decimal" value={aliquotas.aliquotaCOFINS} onChange={setAliquota("aliquotaCOFINS")} error={aliquotaErrors.aliquotaCOFINS} description="Ex.: 3"/>
          <Inp label="IR estimado (%)" inputMode="decimal" value={aliquotas.aliquotaIR} onChange={setAliquota("aliquotaIR")} error={aliquotaErrors.aliquotaIR} description="Provisão sobre o lucro antes do IR (LAIR). Ex.: 15"/>
          <Inp label="CSLL estimada (%)" inputMode="decimal" value={aliquotas.aliquotaCSLL} onChange={setAliquota("aliquotaCSLL")} error={aliquotaErrors.aliquotaCSLL} description="Provisão sobre o lucro antes do IR (LAIR). Ex.: 9"/>
        </div>
        {somaAliquotas("aliquotaISS","aliquotaPIS","aliquotaCOFINS")>0&&(
          <p role="status" style={{marginTop:"var(--arcd-space-3)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
            Carga sobre faturamento: <strong>{pct2(somaAliquotas("aliquotaISS","aliquotaPIS","aliquotaCOFINS"))}</strong>
            {somaAliquotas("aliquotaIR","aliquotaCSLL")>0&&<> · Provisão IR+CSLL: <strong>{pct1(somaAliquotas("aliquotaIR","aliquotaCSLL"))}</strong></>}
          </p>
        )}
        <div style={{marginTop:"var(--arcd-space-3)"}}><Btn v="primary" onClick={saveAliquotas}><Ic n="check"/> Salvar alíquotas</Btn></div>
      </FormSection>}

      {secao === "liberacoes" && <>
        <FormSection title="Pedidos aguardando decisão" description={pending.length ? contar(pending.length, "pedido aguardando", "pedidos aguardando") : undefined}>
          {pending.length === 0 && <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Nenhum pedido de liberação aguardando decisão.</p>}
          {pending.map(r => (
            <div key={r.id} className="mrc-box mrc-box--padded" style={{ marginBottom: "var(--arcd-space-2)" }}>
              <p style={{ fontWeight:600 }}>{r.obraName} · {fmtDateFull(r.date)}</p>
              <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>{r.employeeName || "Toda a obra"}</p>
              <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)", marginTop: "var(--arcd-space-1)" }}>{r.reason}</p>
              <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-2)", flexWrap: "wrap" }}>
                <Btn v="secondary" size="sm" onClick={() => approveRequest(r.id)}><Ic n="unlock" /> Liberar por 30 min</Btn>
                <Btn v="quiet" size="sm" onClick={() => rejectRequest(r.id)}><Ic n="x" /> Recusar</Btn>
              </div>
            </div>
          ))}
        </FormSection>
        <FormSection title="Histórico de liberações">
          {recent.length === 0 && <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Nenhum pedido registrado.</p>}
          {recent.map(r => (
            <div key={r.id} style={{ borderBottom: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-2) 0" }}>
              <p style={{ fontWeight:600, fontSize: "var(--arcd-type-body)" }}>
                <Badge color={r.status === "rejected" ? C.red : r.status === "approved" ? C.muted : C.orange}>{STATUS_LABEL[r.status] || STATUS_LABEL.pending}</Badge> {r.obraName} · {fmtDateFull(r.date)}
              </p>
              <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>{r.employeeName || "Toda a obra"} · {r.reason}</p>
            </div>
          ))}
        </FormSection>
      </>}

      {secao === "feriados" && <FormSection title="Feriados considerados" description="Nacionais, de Pernambuco e de Caruaru, mais os incluídos pela empresa.">
        <Sel label="Ano" value={String(holidayYear)} onChange={v => setHolidayYear(Number(v))} options={Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 1 + i).map(y => ({ v: String(y), l: String(y) }))} />
        <ul aria-label={`Feriados de ${holidayYear}`} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(8rem, 1fr))", gap: "var(--arcd-space-1)", marginTop: "var(--arcd-space-3)", listStyle: "none", padding: 0 }}>
          {holidays.map(h => <li key={h}><Badge color={C.muted}>{fmtDateFull(h)}</Badge></li>)}
        </ul>
      </FormSection>}

      {secao === "backup" && <FormSection title="Backup" description="Baixa um arquivo JSON com todos os dados da empresa. Guarde em local seguro: ele contém dados pessoais da equipe.">
        <Btn v="secondary" onClick={exportBackup}><Ic n="download"/> Exportar backup</Btn>
      </FormSection>}

      {(canOpenCentral || canOpenIntegration) && <FormSection title="Ajustes em outras telas" description="Estes assuntos têm tela própria em Administração.">
        <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
          {canOpenCentral && <Btn v="secondary" onClick={openUsers}><Ic n="users"/> Usuários e permissões</Btn>}
          {canOpenIntegration && <Btn v="secondary" onClick={openIntegration}><Ic n="key"/> Integração de IA</Btn>}
        </div>
      </FormSection>}
    </div>
  );
}
