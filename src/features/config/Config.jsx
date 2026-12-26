import { useEffect, useState } from "react";
import { Badge, Btn, CampoCNPJ, Ic, Inp, PageHero, Sel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { fmtDateFull, pct1, today, uid } from "../../legacy/format.js";
import { contar } from "../../design-system/copy.js";
import { confirmar } from "../../design-system/confirmacao.js";
import { registerWorkspaceEditor } from "../workflow/editing-scope.js";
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
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";

const pct2 = valor => `${new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(valor) || 0)}%`;
// Mesmo identificador de operação do ponto usado no LegacyApp.
const pointOperationId = () => crypto.randomUUID();
const STATUS_LABEL = { approved: "Aprovada", rejected: "Recusada", pending: "Pendente" };

const EMAIL_VALIDO = /^\S+@\S+\.\S+$/;
// Aceita mais de um destinatário, separados por vírgula ou ponto e vírgula.
const erroEmail = valor => valor && !String(valor).split(/[,;]/).every(email => EMAIL_VALIDO.test(email.trim())) ? "Confira o e-mail. Ex.: nome@empresa.com.br" : "";

// WhatsApp brasileiro: DDI 55, DDD e 8 ou 9 dígitos. Pontuação é aceita.
const erroWhatsapp = valor => valor && !/^55[1-9]\d9?\d{8}$/.test(String(valor).replace(/[\s()+-]/g, "")) ? "Confira o número: 55, DDD e telefone. Ex.: 5581999990000" : "";

const aliquotasDoFormulario = config => Object.fromEntries(ALIQUOTA_FIELDS.map(field => [field, formatAliquotaInput(config?.[field])]));

//
// Ajustes da empresa. Cada assunto tem a sua seção e a sua única ação principal.
// Usuários e a chave de IA têm tela própria; aqui ficam só os atalhos.
//
export function Config({ data, showToast, currentUser, dispatchAttendanceCommand, dispatchCommand, onTab }) {
  const { formGrid } = useBreakpoint();
  const { navigate } = useWorkflow();
  const [form, setForm] = useState(data.config);
  const [salvo, setSalvo] = useState(data.config);
  const [ocupado, setOcupado] = useState("");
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

  // Edição em aberto: avisa na tela, ao fechar o navegador e ao trocar de empresa.
  const naoSalvo = aliquotasEditadas.size > 0 || JSON.stringify(form) !== JSON.stringify(salvo);
  useEffect(() => {
    if (!naoSalvo) return;
    const liberar = registerWorkspaceEditor(true);
    const avisar = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", avisar);
    return () => { liberar(); window.removeEventListener("beforeunload", avisar); };
  }, [naoSalvo]);
  const descartar = () => { setForm(salvo); setAliquotas(aliquotasDoFormulario(salvo)); setAliquotasEditadas(new Set()); };
  const avisoNaoSalvo = naoSalvo && <div className="flex flex-wrap items-center gap-2"><p role="status" className="arcd-body-muted">Há alterações não salvas. Salve antes de trocar de tela.</p><Btn v="quiet" size="sm" disabled={Boolean(ocupado)} onClick={descartar}>Descartar alterações</Btn></div>;
  // Uma decisão ou gravação por vez; queda de rede vira aviso, não silêncio.
  const executar = async (id, acao) => {
    if (ocupado) return;
    setOcupado(id);
    try { await acao(); }
    catch { showToast("O servidor não respondeu. Confira antes de tentar de novo.", "error"); }
    finally { setOcupado(""); }
  };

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
      setForm(result.data.config);setSalvo(result.data.config);
      // Salvar outra seção não descarta alíquotas digitadas e ainda não salvas.
      if(resetAliquotas){setAliquotas(aliquotasDoFormulario(result.data.config));setAliquotasEditadas(new Set());}
    }else{
      setForm(f=>({...f,...fields}));setSalvo({...form,...fields});
      if(resetAliquotas)setAliquotasEditadas(new Set());
    }
    showToast(successMessage);
  };
  const erroHrEmail = erroEmail(form.hrEmail), erroApproverEmail = erroEmail(form.approverEmail);
  const erroHrPhone = erroWhatsapp(form.hrPhone), erroCompras = erroWhatsapp(form.whatsappCompras);
  const saveCompany = () => {
    // Valor antigo fora do formato só avisa: quem não mexeu nele consegue salvar o resto.
    const barra = (erro, campo) => erro && form[campo] !== salvo[campo];
    if (barra(erroHrEmail,"hrEmail") || barra(erroApproverEmail,"approverEmail") || barra(erroHrPhone,"hrPhone") || barra(erroCompras,"whatsappCompras")) { document.querySelector('main [aria-invalid="true"], [aria-invalid="true"]')?.focus(); showToast("Confira os campos destacados antes de salvar.", "error"); return; }
    executar("empresa", () => saveConfig({}, "Dados da empresa salvos."));
  };
  const saveAliquotas = () => {
    if (ALIQUOTA_FIELDS.some(field => aliquotaErrors[field])) {
      showToast("Confira as alíquotas destacadas antes de salvar.", "error");
      return;
    }
    const changed = Object.fromEntries([...aliquotasEditadas].map(field => [field, aliquotaNumbers[field]]));
    executar("aliquotas", () => saveConfig(changed, "Alíquotas salvas.", { resetAliquotas: true }));
  };

  const decidir = async (r, aprovar) => {
    if (ocupado) return;
    const alvo = `${r.employeeName || "Toda a obra"} · ${r.obraName} · ${fmtDateFull(r.date)}`;
    if (!await confirmar(aprovar
      ? { title: "Liberar o ponto por 30 minutos?", description: `${alvo}\n\nDurante 30 minutos o ponto finalizado poderá ser alterado.`, confirmLabel: "Liberar por 30 min" }
      : { title: "Recusar o pedido de liberação?", description: `${alvo}\n\nO ponto continua finalizado e fechado para alteração.`, confirmLabel: "Recusar pedido", tone: "danger" })) return;
    await executar(r.id + aprovar, () => (aprovar ? approveRequest : rejectRequest)(r.id));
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
    a.download = `marcell-backup-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Cópia dos dados baixada.");
  };

  const openUsers = () => navigate ? navigate("admin_central", {}, { action: "open-users" }) : onTab?.("admin_central");
  const openIntegration = () => navigate ? navigate("ia_config", {}) : onTab?.("ia_config");
  const canOpenCentral = podeAcessarAba(currentUser, "admin_central");
  const canOpenIntegration = podeAcessarAba(currentUser, "ia_config");

  const steps = [
    { id: "preferencias", label: "Preferências pessoais" },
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
          <Inp label="Nome do sistema" value={form.productName} onChange={setField("productName")} description="Aparece nos documentos gerados." />
          <CampoCNPJ value={form.cnpj} onChange={setField("cnpj")} onEncontrado={d=>setForm(f=>({...f, companyName: f.companyName||d.razaoSocial||d.nome }))}/>
          <Inp label="Responsável RH" value={form.hrName} onChange={setField("hrName")} />
          <Inp label="E-mail RH" type="email" value={form.hrEmail} onChange={setField("hrEmail")} error={erroHrEmail} />
          <Inp label="WhatsApp RH" inputMode="tel" value={form.hrPhone} onChange={setField("hrPhone")} error={erroHrPhone} description="Com DDI 55 e DDD. Ex.: 5581999990000" />
          <Inp label="WhatsApp de Compras" inputMode="tel" value={form.whatsappCompras} onChange={setField("whatsappCompras")} error={erroCompras} description="Com DDI 55 e DDD." />
          <Inp label="E-mail aprovador" type="email" value={form.approverEmail} onChange={setField("approverEmail")} error={erroApproverEmail} description="Recebe um e-mail com o pedido de liberação do ponto quando o perfil de quem pede tem acesso a este endereço. Os pedidos sempre ficam em Liberações do ponto." />
        </div>
        <div style={{ marginTop: "var(--arcd-space-3)" }}>{avisoNaoSalvo}<Btn v="primary" onClick={saveCompany} loading={ocupado === "empresa" && "Salvando…"}><Ic n="check" /> Salvar dados da empresa</Btn></div>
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
        <div style={{marginTop:"var(--arcd-space-3)"}}>{avisoNaoSalvo}<Btn v="primary" onClick={saveAliquotas} loading={ocupado === "aliquotas" && "Salvando…"}><Ic n="check"/> Salvar alíquotas</Btn></div>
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
                <Btn v="secondary" size="sm" loading={ocupado === r.id + true} onClick={() => decidir(r, true)}><Ic n="unlock" /> Liberar por 30 min</Btn>
                <Btn v="quiet" size="sm" loading={ocupado === r.id + false} onClick={() => decidir(r, false)}><Ic n="x" /> Recusar</Btn>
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

      {secao === "feriados" && <FormSection title="Feriados considerados" description="Nacionais, de Pernambuco e de Caruaru, mais os já registrados para a empresa. A lista é só para consulta: ainda não há tela para incluir outros.">
        <Sel label="Ano" value={String(holidayYear)} onChange={v => setHolidayYear(Number(v))} options={Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 1 + i).map(y => ({ v: String(y), l: String(y) }))} />
        <ul aria-label={`Feriados de ${holidayYear}`} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(8rem, 1fr))", gap: "var(--arcd-space-1)", marginTop: "var(--arcd-space-3)", listStyle: "none", padding: 0 }}>
          {holidays.map(h => <li key={h}><Badge color={C.muted}>{fmtDateFull(h)} · {new Date(`${h}T12:00:00`).toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","")}</Badge></li>)}
        </ul>
      </FormSection>}

      {secao === "backup" && <FormSection title="Backup" description="Baixa um arquivo com todos os dados da empresa. Guarde em local seguro: ele contém dados pessoais da equipe.">
        <Btn v="secondary" onClick={exportBackup}><Ic n="download"/> Baixar cópia dos dados</Btn>
      </FormSection>}

      {secao === "preferencias" && (canOpenCentral || canOpenIntegration) && <FormSection title="Ajustes em outras telas" description="Estes assuntos têm tela própria em Administração.">
        <div style={{ display: "flex", gap: "var(--arcd-space-2)", flexWrap: "wrap" }}>
          {canOpenCentral && <Btn v="secondary" onClick={openUsers}><Ic n="users"/> Usuários e permissões</Btn>}
          {canOpenIntegration && <Btn v="secondary" onClick={openIntegration}><Ic n="key"/> Integração de IA</Btn>}
        </div>
      </FormSection>}
    </div>
  );
}
