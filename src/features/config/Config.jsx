import { useState } from "react";
import { Badge, Btn, CampoCNPJ, Ic, Inp, PageHero, Sel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { fmtDateFull, pct1, today, uid } from "../../legacy/format.js";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { ThemeSettings } from "../../design-system/theme/ThemeSettings";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { GestaoUsuarios, ROLES } from "../../domains/administracao/LegacySettings.jsx";
import { getPayrollHolidays } from "../../domains/ponto/attendance-engine";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import { IntegracaoGemini } from "../ia/AgenteIA.jsx";

const pct2 = valor => `${new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(valor) || 0)}%`;
// Mesmo identificador de operação do ponto usado no LegacyApp.
const pointOperationId = () => crypto.randomUUID();

//
// Configurações / aprovações
//
export function Config({ data, update, showToast, currentUser, onLogout, dispatchAttendanceCommand, dispatchCommand }) {
  const { formGrid, isMobile } = useBreakpoint();
  const [form, setForm] = useState(data.config);
  const [holidayYear, setHolidayYear] = useState(new Date().getFullYear());
  const setField = key => value => setForm(f => ({ ...f, [key]: value }));
  const holidays = getPayrollHolidays(data, holidayYear);

  const saveConfig = async () => {
    const result=await dispatchCommand(atual=>({
      type:OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED,
      idempotencyKey:`configuracao-empresa-${uid()}`,
      expectedVersion:Number(form.version||0),
      payload:{config:{...atual.config,...form}},
    }));
    if(!result?.ok){
      showToast(result?.reason||"As configurações não foram confirmadas pelo servidor.","error");
      return;
    }
    if(result.data?.config)setForm(result.data.config);
    showToast("Configurações salvas.");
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
  const recent = data.unlockRequests.slice().reverse().slice(0, 12);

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

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHero
        eyebrow="Sistema"
        title="Configurações"
        description="Aparência, dados da empresa, aprovações e calendário."
      />

      <TaskDisclosure enabled={isMobile} summary="Aparência">
        <ThemeSettings />
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Empresa">
      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>Empresa</h3>
        <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-2)" }}>
          <Inp label="Empresa" value={form.companyName} onChange={setField("companyName")} />
          <Inp label="Produto" value={form.productName} onChange={setField("productName")} />
          <CampoCNPJ value={form.cnpj} onChange={setField("cnpj")} onEncontrado={d=>setForm(f=>({...f, companyName: f.companyName||d.razaoSocial||d.nome }))}/>
          <Inp label="Responsável RH" value={form.hrName} onChange={setField("hrName")} />
          <Inp label="E-mail RH" value={form.hrEmail} onChange={setField("hrEmail")} />
          <Inp label="WhatsApp RH (c/ DDI)" value={form.hrPhone} onChange={setField("hrPhone")} placeholder="5581999990000" />
          <Inp label="WhatsApp de Compras (c/ DDI)" value={form.whatsappCompras} onChange={setField("whatsappCompras")} placeholder="5581999990000" />
          <Inp label="E-mail aprovador" value={form.approverEmail} onChange={setField("approverEmail")} />
        </div>
        <div style={{ marginTop: "var(--arcd-space-3)" }}><Btn onClick={saveConfig}><Ic n="check" /> Salvar configurações</Btn></div>
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Integração Gemini">
        <IntegracaoGemini showToast={showToast}/>
      </TaskDisclosure>

      {/* DRE - Alíquotas e tributação */}
      <TaskDisclosure enabled={isMobile} summary="DRE e tributação">
      <div style={{ background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)", padding:"var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", fontWeight:600, color:C.yellow, textTransform:"uppercase", letterSpacing:.5, marginBottom:"var(--arcd-space-1)", fontSize:"var(--arcd-type-body)" }}>DRE - Tributação</h3>
        <p style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)", marginBottom:"var(--arcd-space-3)" }}>Configure as alíquotas para o cálculo automático do DRE da empresa.</p>
        <div style={{ display:"grid", gridTemplateColumns:formGrid(2), gap:"var(--arcd-space-2)" }}>
          <Inp label="ISS (%)" type="number" value={String(form.aliquotaISS||"")} onChange={v=>setField("aliquotaISS")(v)} placeholder="Ex.: 5"/>
          <Inp label="PIS (%)" type="number" value={String(form.aliquotaPIS||"")} onChange={v=>setField("aliquotaPIS")(v)} placeholder="Ex.: 0.65"/>
          <Inp label="COFINS (%)" type="number" value={String(form.aliquotaCOFINS||"")} onChange={v=>setField("aliquotaCOFINS")(v)} placeholder="Ex.: 3"/>
          <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",alignItems:"center"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Simples Nacional: use ISS apenas (alíquota efetiva total)</p>
          </div>
          <Inp label="IR - Alíquota estimada (%)" type="number" value={String(form.aliquotaIR||"")} onChange={v=>setField("aliquotaIR")(v)} placeholder="Ex.: 15"/>
          <Inp label="CSLL - Alíquota estimada (%)" type="number" value={String(form.aliquotaCSLL||"")} onChange={v=>setField("aliquotaCSLL")(v)} placeholder="Ex.: 9"/>
        </div>
        {(Number(form.aliquotaISS||0)+Number(form.aliquotaPIS||0)+Number(form.aliquotaCOFINS||0))>0&&(
          <div style={{marginTop:"var(--arcd-space-2)",background:`${C.yellow}10`,border:`var(--arcd-border-width) solid ${C.yellow}33`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
              Carga sobre faturamento: <strong style={{color:C.yellow}}>{pct2(Number(form.aliquotaISS||0)+Number(form.aliquotaPIS||0)+Number(form.aliquotaCOFINS||0))}</strong>
              {(Number(form.aliquotaIR||0)+Number(form.aliquotaCSLL||0))>0&&<>  Provisão IR+CSLL: <strong style={{color:C.yellow}}>{pct1(Number(form.aliquotaIR||0)+Number(form.aliquotaCSLL||0))}</strong></>}
            </p>
          </div>
        )}
        <div style={{marginTop:"var(--arcd-space-2)"}}><Btn onClick={saveConfig}><Ic n="check"/> Salvar alíquotas</Btn></div>
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary={`Solicitações pendentes · ${pending.length}`}>
      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>Solicitações pendentes</h3>
        {pending.length === 0 && <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Nenhuma solicitação pendente.</p>}
        {pending.map(r => (
          <div key={r.id} style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, borderLeft: `var(--arcd-border-width) solid ${C.yellow}`, padding: "var(--arcd-space-3)", marginBottom: "var(--arcd-space-2)" }}>
            <p style={{ fontWeight:600 }}>{r.obraName}  {fmtDateFull(r.date)}</p>
            <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>{r.employeeName || "Todos / obra"}</p>
            <p style={{ color: "var(--arcd-text-muted)", fontSize: "var(--arcd-type-body)", marginTop: "var(--arcd-space-1)" }}>{r.reason}</p>
            <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-2)" }}>
              <Btn v="success" size="sm" onClick={() => approveRequest(r.id)}><Ic n="unlock" /> Aprovar 30 min</Btn>
              <Btn v="danger" size="sm" onClick={() => rejectRequest(r.id)}><Ic n="x" /> Recusar</Btn>
            </div>
          </div>
        ))}
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Histórico de permissões">
      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>Histórico de permissões</h3>
        {recent.length === 0 && <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Sem solicitações registradas.</p>}
        {recent.map(r => (
          <div key={r.id} style={{ borderBottom: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-2) 0" }}>
            <p style={{ color: r.status === "approved" ? C.green : r.status === "rejected" ? C.red : C.yellow, fontWeight:600, fontSize: "var(--arcd-type-body)" }}>{String(r.status || "pending").toUpperCase()}  {r.obraName}  {fmtDateFull(r.date)}</p>
            <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>{r.employeeName || "Todos / obra"}  {r.reason}</p>
          </div>
        ))}
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Feriados considerados">
      <div style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, padding: "var(--arcd-space-3)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color: C.yellow, textTransform: "uppercase", marginBottom: "var(--arcd-space-2)" }}>Feriados considerados</h3>
          <Sel aria-label="Ano dos feriados" value={String(holidayYear)} onChange={v => setHolidayYear(Number(v))} options={Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 1 + i).map(y => ({ v: String(y), l: String(y) }))} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "var(--arcd-space-1)", marginTop: "var(--arcd-space-2)" }}>
          {holidays.map(h => <Badge key={h} color={C.blue}>{fmtDateFull(h)}</Badge>)}
        </div>
      </div>
      </TaskDisclosure>

      <TaskDisclosure enabled={isMobile} summary="Backup">
      <div style={{ background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, padding:"var(--arcd-space-3)", borderRadius:"var(--arcd-box-radius)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color:C.yellow, textTransform:"uppercase", marginBottom:"var(--arcd-space-2)", fontSize:"var(--arcd-type-body)", fontWeight:600 }}>Backup</h3>
        <Btn v="ghost" onClick={exportBackup}><Ic n="download"/> Exportar backup JSON</Btn>
      </div>
      </TaskDisclosure>

      {/* Gestão de usuários */}
      <TaskDisclosure enabled={isMobile} summary="Usuários e permissões">
      <div style={{ background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, padding:"var(--arcd-space-3)", borderRadius:"var(--arcd-box-radius)" }}>
        <h3 style={{ fontFamily:"var(--arcd-font-sans)", color:C.yellow, textTransform:"uppercase", marginBottom:"var(--arcd-space-3)", fontSize:"var(--arcd-type-body)", fontWeight:600 }}>Usuários e Permissões</h3>
        <GestaoUsuarios data={data} update={update} showToast={showToast} currentUser={currentUser}/>
      </div>
      </TaskDisclosure>

      {/* Logout */}
      <div style={{ background:"var(--arcd-surface-card)", border:`1.5px solid var(--arcd-border-default)`, padding:"var(--arcd-space-3)", borderRadius:"var(--arcd-box-radius)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"var(--arcd-space-2)" }}>
          <div>
            <p style={{ fontWeight:600, fontSize:"var(--arcd-type-body)", color:"var(--arcd-text-primary)" }}>{currentUser?.nome||"-"}</p>
            <p style={{ fontSize:"var(--arcd-type-label)", color:"var(--arcd-text-secondary)", marginTop:"var(--arcd-space-half)" }}>{ROLES.find(r=>r.v===currentUser?.role)?.l||"-"}</p>
          </div>
          <Btn v="danger" size="sm" onClick={onLogout}>Sair</Btn>
        </div>
      </div>
    </div>
  );
}
