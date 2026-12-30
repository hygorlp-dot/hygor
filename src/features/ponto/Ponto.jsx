import { Fragment, Suspense, useEffect, useRef, useState } from "react";
import { arquivarQuinzena, carregarQuinzenaArquivada, restaurarQuinzena } from "../../api";
import { Button as StandardButton } from "../../components/ui/button.jsx";
import { Alert } from "../../components/ui/alert.jsx";
import { Popover, PopoverAnchor, PopoverContent } from "../../components/ui/popover.jsx";
import { confirmar } from "../../design-system/confirmacao.js";
import { contar } from "../../design-system/copy.js";
import { RecordListPagination } from "../../design-system/data/RecordListPagination.jsx";
import { useRecordPage } from "../../design-system/data/useRecordPage.js";
import { EmptyState } from "../../design-system/patterns/FeedbackState.jsx";
import { FilterBar } from "../../design-system/patterns/FilterBar.jsx";
import { ScopeNote } from "../../design-system/patterns/ScopeNote.jsx";
import { TaskDisclosure } from "../../design-system/patterns/TaskDisclosure.jsx";
import { Dialog as DesignSystemDialog } from "../../design-system/primitives/Dialog.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { Select as DesignSystemSelect, SelectControl } from "../../design-system/primitives/Select.jsx";
import { attStatus, buildPermissionEmail, canEditAttendance, employeeRelevantInPeriod, employeeRelevantOnDate, getAtt, getAttendanceCompletionMessage, getObraAttendanceSummary, getPayrollHolidays, holidayPayRuleSummary, getPlanningHolidays, getQ, isAttendanceLocked, isEmployeeEmployedOnDate, prIsWeekdayIso, prParseIso, prUniqueDates } from "../../domains/ponto/attendance-engine";
import { applyAttendanceStatus, applyAttendanceStatusBatch } from "../../domains/ponto/attendance-mutations";
import { ATTENDANCE_STATUSES, ATTENDANCE_STATUS_LABEL, isJustifiedAbsence, isLeaveStatus, isValidAttendanceStatus } from "../../domains/ponto/attendance-status";
import { AttendanceCertificateDialog } from "../../domains/ponto/components/AttendanceCertificateDialog.jsx";
import { DayStep } from "../../domains/ponto/components/DayStep.jsx";
import { calculateAttendanceDayCost } from "../../domains/ponto/payroll";
import { resolveApproverEmail } from "../../domains/ponto/approver-email.js";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { canAccessCompanyAttendanceArchive, canManageAttendanceWorkforce, resolveEmployeeAttendanceObraId } from "../../domains/ponto/permissions";
import { calculateTimekeeping, formatMinutes } from "../../domains/ponto/timekeeping";
import { AttendancePayMode } from "../../domains/rh/components/AttendancePayMode.jsx";
import { LaborAreaTabs } from "../../domains/rh/components/LaborAreaTabs.jsx";
import { laborArea, matchesLaborArea } from "../../domains/rh/labor-area.js";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import { useHelpTopic } from "../help/HelpContext.jsx";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";
import { useSyncedWorkObra } from "../workflow/work-context.js";
import { useWorkspaceState } from "../../navigation/workspace-session.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { MONTHS, fmt, fmtDateFull, today, uid } from "../../legacy/format.js";
import { C } from "../../legacy/palette.js";
import { Badge, Btn, Ic, Inp, Modal, PageHero, Sel } from "../../legacy/ui.jsx";
import { sessionContext } from "../../lib/session-context.js";
import { gerarFichaFuncionarioPDF } from "../../reports/legacy-standard.js";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";

// O dia como o servidor o guarda: falta e afins não têm horas; textos vêm aparados. Serve para saber se alguém mexeu depois.
const retratoDoDia=registro=>{
  if(!registro?.status)return "";
  const horas=["P","M"].includes(registro.status)?["entrada","intervaloSaida","intervaloRetorno","saida"].map(campo=>registro[campo]||"").concat(["ot","workedMinutes","atrasoMin"].map(campo=>Number(registro[campo]||0))):[];
  return JSON.stringify([registro.status,registro.obraId||"",String(registro.note||"").trim(),String(registro.role||"").trim(),...horas,...(isJustifiedAbsence(registro)?[registro.faltaMotivo]:[])]);
};

// Falta justificada: marcação do próprio registro de falta, com motivo. `onSave`
// recebe só os campos alterados e devolve se o servidor confirmou.
function FaltaJustificadaDialog({employee,date,record,onSave,onClose}){
  const [motivo,setMotivo]=useState(record?.faltaMotivo||"");
  const [erro,setErro]=useState("");
  const [salvando,setSalvando]=useState(false);
  const gravar=async patch=>{
    setSalvando(true);
    const ok=await onSave(patch);
    setSalvando(false);
    if(ok)onClose();
  };
  // O título repete o nome do item de menu que abriu o diálogo.
  const jaJustificada=isJustifiedAbsence(record);
  return <DesignSystemDialog open title={jaJustificada?"Rever justificativa":"Justificar falta"} onOpenChange={()=>{if(!salvando)onClose();}}>
    <form className="flex flex-col gap-[var(--arcd-space-3)]" onSubmit={event=>{
      event.preventDefault();
      if(!motivo.trim()){setErro("Informe o motivo da justificativa.");focarErro();return;}
      void gravar({faltaJustificada:true,faltaMotivo:motivo.trim()});
    }}>
      <p><strong>{employee.name}</strong> · {fmtDateFull(date)}</p>
      <Inp label="Motivo da justificativa" multiline value={motivo} error={erro} disabled={salvando} onChange={valor=>{setMotivo(valor);setErro("");}}
        description="A falta continua como falta no ponto. A marcação fica registrada com o motivo."/>
      {/* Desfazer a marcação fica em linha própria: com três botões na mesma faixa, os rótulos quebravam no meio da palavra em 320 px. */}
      {jaJustificada&&<div className="flex"><StandardButton variant="secondary" type="button" disabled={salvando} onClick={()=>void gravar({faltaJustificada:false,faltaMotivo:""})}>Remover justificativa</StandardButton></div>}
      <div className="arcd-page-header__actions">
        <StandardButton variant="secondary" type="button" disabled={salvando} onClick={onClose}>Cancelar</StandardButton>
        <StandardButton type="submit" disabled={salvando}>{salvando?"Salvando…":"Salvar justificativa"}</StandardButton>
      </div>
    </form>
  </DesignSystemDialog>;
}

const SincronizarBatidas = lazy(() => import("../../domains/ponto-eletronico/components/SyncBiometricAttendance.jsx").then(module => ({ default: module.SyncBiometricAttendance })));
export const pointOperationId=()=>crypto.randomUUID();
const focarErro=()=>requestAnimationFrame(()=>document.querySelector('[role="dialog"] [aria-invalid="true"]')?.focus());
//
// Modal de movimentação individual
//

function WorkerMovementModal({ data, showToast, employee, initialMode = "transfer", onClose, dispatchAttendanceCommand, dispatchCommand }) {
  const { formGrid } = useBreakpoint();
  const [mode, setMode] = useState(initialMode);
  const [newObra, setNewObra] = useState("");
  const [endDate, setEndDate] = useState(today());
  const [reason, setReason] = useState("Demitido");
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState("");
  // Cadastro já gravado: daqui em diante só a conferência se repete, com o mesmo comando.
  const [gravado, setGravado] = useState(null);
  const apontar = texto => { setErro(texto); focarErro(); };
  const conferir = async etapa => {
    setGravado(etapa); setErro("");
    const checked = await dispatchAttendanceCommand(etapa.comando).catch(() => null);
    if (!checked?.ok) { setErro(checked?.reason || "O servidor não confirmou a conferência."); return; }
    showToast(etapa.mensagem);
    onClose();
  };

  const activeObras = data.obras.filter(o => o.status !== "done");
  const obraName = id => data.obras.find(o => o.id === id)?.name || "-";

  const gravar = async (acao, mudar, falha, mensagem, opcoes=undefined) => {
    const saved=await dispatchCommand(atual=>{
      const vigente=(atual.employees||[]).find(item=>item.id===employee.id);
      return {
        type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
        idempotencyKey:`funcionario-${acao}-${employee.id}-${uid()}`,
        expectedVersion:Number(employee.version||0),
        payload:{employee:{...vigente,lastObra:vigente?.obra||vigente?.lastObra||"",...mudar(vigente)}},
      };
    },opcoes);
    if(!saved?.ok){showToast(saved?.reason||falha,"error");return;}
    await conferir({mensagem,comando:{action:"attendance-daily-check",operationId:pointOperationId(),date:today()}});
  };

  const saveTransfer = async () => {
    const obraDestino = data.obras.find(o => o.id === newObra);
    if (!obraDestino) {
      apontar("Selecione a nova obra.");
      return;
    }
    if (!employee.obra) {
      showToast("Este trabalhador não tem obra atual definida. Edite o cadastro dele em Equipes.", "error");
      return;
    }
    await gravar("transferir",vigente=>({
      obra:newObra,
      obraHistory:[...(vigente?.obraHistory||[]),{date:today(),fromObraId:vigente?.obra||"",toObraId:newObra}],
      active:true,
      endDate:"",
      terminationReason:"",
    }),"A transferência não foi confirmada pelo servidor.",`${employee.name} transferido para ${obraDestino.name}.`);
  };

  const saveDismissal = async () => {
    if (!endDate) {
      apontar("Informe o último dia trabalhado.");
      return;
    }

    if(endDate<employee.startDate){apontar(`O último dia não pode ser antes da admissão, em ${fmtDateFull(employee.startDate)}.`);return;}
    const scheduled=endDate>today();
    await gravar("demitir",()=>({
      active:scheduled,
      status:scheduled?"desligamento_agendado":"desligado",
      endDate,
      terminationReason:reason||"Demitido",
    }),"A demissão não foi confirmada pelo servidor.",
    scheduled?`Desligamento agendado. Último dia trabalhado: ${fmtDateFull(endDate)}.`:`${employee.name} desligado. Último dia trabalhado: ${fmtDateFull(endDate)}.`,{isolateEquipmentFailure:true});
  };

  const enviar = async () => {
    if (saving) return;
    setSaving(true);
    try { await (gravado ? conferir(gravado) : mode === "transfer" ? saveTransfer() : saveDismissal()); } finally { setSaving(false); }
  };

  return (
    <Modal title={mode === "transfer" ? "Transferir trabalhador" : "Registrar desligamento"} guardEdits={!saving && !gravado} onClose={() => { if (!saving) onClose(); }}>
      <div className="flex flex-col gap-3">
        <div className="rounded-(--arcd-box-radius) border border-(--arcd-border-default) bg-(--arcd-surface-card) p-3">
          <p className="font-semibold">{employee.name}</p>
          <p className="text-sm text-muted-foreground">Obra atual: {obraName(employee.obra)}{employee.role ? `  ${employee.role}` : ""}</p>
        </div>
        {gravado ? <Alert variant={erro ? "destructive" : undefined}>{gravado.mensagem} Falta a conferência da equipe de hoje. {erro}</Alert> : <>
        <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-2)" }}>
          <Btn v={mode === "transfer" ? "warning" : "ghost"} disabled={saving} onClick={() => { setMode("transfer"); setErro(""); }} full>Transferir</Btn>
          <Btn v={mode === "dismiss" ? "danger" : "ghost"} disabled={saving} onClick={() => { setMode("dismiss"); setErro(""); }} full>Desligar</Btn>
        </div>
        {mode === "transfer" ? (
          <Sel label="Nova obra *" error={erro} value={newObra} onChange={v => { setNewObra(v); setErro(""); }} options={[{ v: "", l: "Selecione" }, ...activeObras.filter(o => o.id !== employee.obra).map(o => ({ v: o.id, l: o.name }))]} />
        ) : (
          <>
            <Inp label="Último dia trabalhado *" type="date" error={erro} value={endDate} onChange={v => { setEndDate(v); setErro(""); }} />
            <Inp label="Motivo" value={reason} onChange={setReason} />
          </>
        )}
        </>}
        <div className="flex gap-2">
          <Btn v="secondary" disabled={saving} onClick={onClose} full>{gravado ? "Fechar" : "Cancelar"}</Btn>
          <Btn v={gravado ? "primary" : mode === "transfer" ? "warning" : "danger"} loading={saving && "Salvando…"} onClick={enviar} full>
            <Ic n="check" /> {gravado ? "Tentar de novo" : mode === "transfer" ? "Confirmar transferência" : "Confirmar desligamento"}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}

export function UnlockRequestModal({ data, dispatchAttendanceCommand, showToast, obraId, date, employee, onClose, currentUser = null, onTab }) {
  const [reason, setReason] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);
  const obra = (data.obras || []).find(o => o.id === obraId);
  const obraName = obra?.name || "-";
  const { email: approverEmail, source: approverSource } = resolveApproverEmail(data);
  const canOpenSettings = Boolean(onTab) && podeAcessarAba(currentUser, "config");

  const sendRequest = async () => {
    if (enviandoRef.current) return;
    // O servidor exige ao menos 5 caracteres.
    if (reason.trim().length < 5) {
      setErro("Explique o motivo com ao menos 5 letras.");
      focarErro();
      return;
    }

    const requestId = pointOperationId();
    const approvalLink = `${window.location.origin}${window.location.pathname}?approve_unlock=${encodeURIComponent(requestId)}`;
    enviandoRef.current=true;setEnviando(true);
    let result;
    try{
      result=await dispatchAttendanceCommand({
        action:"attendance-unlock-request",operationId:requestId,requestId,obraId,date,
        employeeId:employee?.id||"",reason,
      });
    }finally{enviandoRef.current=false;setEnviando(false);}
    if(!result?.ok){showToast(result?.reason||"A solicitação não foi registrada.","error");return;}

    // O pedido fica registrado no servidor mesmo sem e-mail; o e-mail é só um aviso extra.
    if (!approverEmail) {
      showToast("Solicitação registrada. O administrador verá o pedido em Ajustes › Liberações do ponto.");
      onClose();
      return;
    }
    window.location.href = buildPermissionEmail({
      to: approverEmail,
      obraName,
      date,
      employeeName: employee?.name || "",
      reason,
      approvalLink,
    });

    showToast("Solicitação registrada no servidor e e-mail preparado.");
    onClose();
  };

  return (
    <Modal title="Solicitar permissão" guardEdits={!enviando} onClose={() => { if (!enviandoRef.current) onClose(); }}>
      <div className="flex flex-col gap-3">
        <div className="rounded-(--arcd-box-radius) border border-(--arcd-border-default) bg-(--arcd-surface-card) p-3">
          <p className="font-semibold">{obraName}</p>
          <p className="text-sm text-muted-foreground">Data bloqueada: {fmtDateFull(date)}</p>
          {employee?.name && <p className="text-sm text-muted-foreground">Trabalhador: {employee.name}</p>}
          {approverEmail && <p style={{ color: "var(--arcd-text-muted)", fontSize: "var(--arcd-type-body)", marginTop: "var(--arcd-space-1)" }}>
            A solicitação será enviada para {approverEmail}{approverSource === "admin" ? " (administrador cadastrado, porque o e-mail aprovador não foi configurado)" : ""}.
          </p>}
        </div>
        {!approverEmail && <div role="status" className="flex flex-col items-start gap-2">
          <ScopeNote title="Sem envio de e-mail">
            o pedido fica registrado no sistema e o administrador verá o pedido em Ajustes › Liberações do ponto. Nenhum e-mail será preparado.
          </ScopeNote>
          {canOpenSettings && <Btn v="secondary" disabled={enviando} onClick={() => { onClose(); onTab("config"); }}><Ic n="sliders" /> Configurar e-mail aprovador</Btn>}
        </div>}
        <Inp label="Motivo da alteração *" value={reason} error={erro} onChange={v => { setReason(v); setErro(""); }} multiline placeholder="Ex.: ponto lançado errado, funcionário em obra diferente, ajuste solicitado pelo responsável..." />
        <div className="flex gap-2">
          <Btn v="secondary" disabled={enviando} onClick={onClose} full>Cancelar</Btn>
          <Btn v="primary" loading={enviando && "Enviando…"} onClick={sendRequest} full><Ic n="mail" /> Enviar solicitação</Btn>
        </div>
      </div>
    </Modal>
  );
}

//
// Ponto
//

export function PontoGeral({ data, update, showToast, currentUser, onTab, dispatchAttendanceCommand, dispatchCommand }) {
  const {isMobile}=useBreakpoint();
  const [laborGroup,setLaborGroup]=useWorkspaceState('ponto_geral','laborGroup','all');
  useHelpTopic('ponto_geral',laborGroup==='all'?'ponto_geral':`ponto_geral_${laborGroup}`);
  const agora = new Date();
  const refInicial = agora.getDate() <= 5 ? new Date(agora.getFullYear(), agora.getMonth()-1, 1) : agora;
  const [year,setYear]=useWorkspaceState('ponto_geral','year',refInicial.getFullYear());
  const [month,setMonth]=useWorkspaceState('ponto_geral','month',refInicial.getMonth());
  const [q,setQ]=useWorkspaceState('ponto_geral','q',agora.getDate()>=6&&agora.getDate()<=20?"1":"2");
  const [filterObra,setFilterObra]=useWorkspaceState('ponto_geral','filterObra',"all");
  useSyncedWorkObra(filterObra,setFilterObra,{allowedIds:(data.obras||[]).map(o=>o.id),allValue:"all"});
  const [busca,setBusca]=useWorkspaceState('ponto_geral','busca',"");
  const [obraCell,setObraCell]=useState(null);   // "empId::date" da célula com troca de obra aberta
  const [menu,setMenu]=useState(null);           // {employee,date} da célula com o menu de situações aberto
  const celulaRef=useRef(null);
  const [certificate,setCertificate]=useState(null);
  const [correcaoAtestado,setCorrecaoAtestado]=useState(null);
  const [justificativa,setJustificativa]=useState(null); // {employee,date} da falta em justificativa
  const pendingCellsRef=useRef(new Map());
  const [,setPendingCellsRevision]=useState(0);
  const [ultima,setUltima]=useState(null);        // última troca gravada, dita acima da grade
  const [falhas,setFalhas]=useState([]);          // gravações não confirmadas, para repetir o mesmo comando
  const {intent:rhIntent,navigate:navigateEmployee}=useWorkflow();
  useEffect(()=>{
    if(rhIntent?.tabId!=='ponto_geral')return;
    if(rhIntent.action==='payroll-point-review'){
      const {year: payrollYear, month: payrollMonth, obraId} = rhIntent.scope;
      setYear(payrollYear);
      setMonth(payrollMonth);
      setQ(rhIntent.record.cycle);
      setLaborGroup(rhIntent.record.laborGroup);
      setFilterObra(obraId||'all');
      setBusca("");
      return;
    }
    if(rhIntent.action!=='rh-readiness')return;
    const employee=data.employees.find(e=>String(e.id)===rhIntent.record?.employeeId);if(!employee)return;
    setLaborGroup(laborArea(employee));
    setYear(rhIntent.scope.year);setMonth(rhIntent.scope.month);setQ(rhIntent.record.cycle);setBusca(employee.name);setFilterObra(rhIntent.scope.obraId||'all');
  },[rhIntent?.sequence]);
  const {q1,q2}=getQ(year,month);
  const diasCiclo=q==="1"?q1:q2;

  // ── Quinzena arquivada ──────────────────────────────────────────
  // Depois que o RH confere e paga, a quinzena e movida para uma linha
  // propria no banco (o JSON principal encolhe e o save fica leve). A
  // quinzena arquivada fica bloqueada aqui; consulta e feita sob demanda.
  const quinzenaId=`${year}-${String(month+1).padStart(2,"0")}-Q${q}`;
  const quinzenaLabel=`${q==="1"?"1ª":"2ª"} quinzena de ${MONTHS[month]}/${year}`;
  const arqMeta=(data.quinzenasArquivadas||{})[quinzenaId];
  const podeArquivar=canAccessCompanyAttendanceArchive(currentUser);
  const quinzenaEncerrada=diasCiclo[diasCiclo.length-1]<today();
  const [arqBusy,setArqBusy]=useState(false);
  const [arqView,setArqView]=useState(null);   // conteudo do arquivo aberto no modal

  const bloqueadoPorArquivo=()=>{
    if(!arqMeta)return false;
    showToast("Esta quinzena está finalizada e arquivada. Só o administrador pode restaurá-la para edição.","error");
    return true;
  };

  const finalizarQuinzena=async()=>{
    if(laborGroup!=='all'||filterObra!=='all'){showToast('Selecione Todos e Todas as obras para arquivar a quinzena da empresa.','error');return;}
    let total=0;const empsEnvolvidos=new Set();
    Object.entries(data.attendance||{}).forEach(([empId,mapa])=>{
      diasCiclo.forEach(d=>{if(mapa?.[d]){total++;empsEnvolvidos.add(empId);}});
    });
    if(!total){showToast("Não há lançamentos nesta quinzena para arquivar.","error");return;}
    if(!await confirmar({title:`Finalizar e arquivar a ${quinzenaLabel}?`,confirmLabel:"Finalizar e arquivar",tone:"danger",
      description:`${contar(total,"lançamento","lançamentos")} de ${contar(empsEnvolvidos.size,"funcionário","funcionários")}. A quinzena fica bloqueada para edição e só o administrador restaura.\n\nFaça isso somente depois de conferir e pagar a folha desta quinzena.`}))return;
    const sincronizado=await update({__aguardarFila:true});
    if(!sincronizado?.ok){showToast("Conclua o conflito de salvamento antes de arquivar a quinzena.","error");return;}
    setArqBusy(true);
    const r=await arquivarQuinzena({quinzenaId,label:quinzenaLabel,dates:diasCiclo});
    setArqBusy(false);
    if(!r.ok){showToast(r.erro||"Falha ao arquivar.","error");return;}
    update({__adotarServidor:true,data:r.data,updatedAt:r.updatedAt});
    showToast(`Quinzena finalizada e arquivada (${contar(r.meta?.totalLancamentos||total,"lançamento","lançamentos")}).`);
  };

  const verArquivo=async()=>{
    setArqBusy(true);
    const r=await carregarQuinzenaArquivada(quinzenaId);
    setArqBusy(false);
    if(!r.ok){showToast(r.erro||"Falha ao abrir o arquivo.","error");return;}
    setArqView(r.arquivo);
  };

  const restaurarArquivo=async()=>{
    if(!await confirmar({title:`Restaurar a ${quinzenaLabel}?`,confirmLabel:"Restaurar quinzena",
      description:"Os lançamentos voltam ao ponto principal e a quinzena reabre para edição. Dias relançados depois do arquivamento são mantidos como estão."}))return;
    const sincronizado=await update({__aguardarFila:true});
    if(!sincronizado?.ok){showToast("Conclua o conflito de salvamento antes de restaurar a quinzena.","error");return;}
    setArqBusy(true);
    const r=await restaurarQuinzena(quinzenaId);
    setArqBusy(false);
    if(!r.ok){showToast(r.erro||"Falha ao restaurar.","error");return;}
    setArqView(null);
    update({__adotarServidor:true,data:r.data,updatedAt:r.updatedAt});
    showToast(`Quinzena restaurada: ${contar(r.devolvidos,"lançamento devolvido","lançamentos devolvidos")}${r.mantidos?`, ${contar(r.mantidos,"mantido","mantidos")}`:""}.`);
  };
  // A gestao mostra somente segunda a sexta. Feriados em dias uteis
  // permanecem sempre visiveis e destacados, mesmo sem lancamento.
  const days=diasCiclo.filter(prIsWeekdayIso);
  const feriados=prUniqueDates([...new Set(diasCiclo.map(d=>Number(d.slice(0,4))))].flatMap(ano=>getPayrollHolidays(data,ano)));
  const nomesFeriados=new Map(getPlanningHolidays(data,[...new Set(diasCiclo.map(d=>Number(d.slice(0,4))))]).map(h=>[h.data,h.nome]));
  const feriadosDoCiclo=diasCiclo.filter(date=>feriados.includes(date));
  const obraName=id=>(data.obras||[]).find(o=>o.id===id)?.name||"-";
  const obraDoRegistro=(employee,date,record,selectedObraId="")=>resolveEmployeeAttendanceObraId({
    data,employee,date,record,selectedObraId,
  });
  const employees=(data.employees||[]).filter(e=>employeeRelevantInPeriod(data,e,diasCiclo))
    .filter(e=>matchesLaborArea(e,laborGroup))
    .filter(e=>filterObra==="all"||e.obra===filterObra||e.lastObra===filterObra||days.some(d=>obraDoRegistro(e,d,getAtt(data,e.id,d))===filterObra))
    .filter(e=>[e.name,e.role,obraName(e.obra)].join(" ").toLowerCase().includes(busca.toLowerCase()))
    .sort((a,b)=>a.name.localeCompare(b.name));
  const diaLabel=iso=>{const d=prParseIso(iso);return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}`;};
  const semana=iso=>["DOM","SEG","TER","QUA","QUI","SEX","SÁB"][prParseIso(iso).getDay()];
  const tomStatus=st=>st==="P"?"success":st==="M"?"warning":st==="F"?"danger":isLeaveStatus(st)?"info":undefined;
  const cellKeyFor=(employeeId,date)=>`${employeeId}::${date}`;
  const attendanceFor=(employeeId,date)=>{
    const pending=pendingCellsRef.current.get(cellKeyFor(employeeId,date));
    return pending?pending.record:getAtt(data,employeeId,date);
  };
  const markPending=(operationId,patches)=>{
    patches.forEach(patch=>pendingCellsRef.current.set(cellKeyFor(patch.employeeId,patch.date),{
      operationId,
      record:patch.record,
    }));
    setPendingCellsRevision(value=>value+1);
  };
  const clearPending=(operationId,patches)=>{
    let changed=false;
    patches.forEach(patch=>{
      const key=cellKeyFor(patch.employeeId,patch.date);
      if(pendingCellsRef.current.get(key)?.operationId!==operationId)return;
      pendingCellsRef.current.delete(key);
      changed=true;
    });
    if(changed)setPendingCellsRevision(value=>value+1);
  };

  const enviarCelula=async(emp,date,comando,anterior)=>{
    const chave=cellKeyFor(emp.id,date),patches=[{employeeId:emp.id,date,record:comando.record}];
    setFalhas(lista=>lista.filter(f=>f.chave!==chave));
    setUltima(null);
    markPending(comando.operationId,patches);
    const result=await dispatchAttendanceCommand(comando);
    clearPending(comando.operationId,patches);
    if(result?.ok)setUltima({emp,date,anterior:JSON.parse(anterior),registro:comando.record});
    if(!result?.ok){
      const motivo=result?.reason||"O ponto não foi salvo.";
      showToast(motivo,"error");
      setFalhas(lista=>[...lista.filter(f=>f.chave!==chave),{chave,emp,date,comando,anterior,motivo}]);
    }
    return Boolean(result?.ok);
  };
  // Repete o comando original, desde que o dia continue como estava nesta tela quando
  // a gravação falhou e a quinzena dele esteja aberta. Vale como marcar de novo.
  const repetirCelula=({chave,emp,date,comando,anterior})=>{
    if(!diasCiclo.includes(date)){showToast(`Abra a quinzena de ${fmtDateFull(date)} para tentar de novo.`,"error");return;}
    if(bloqueadoPorArquivo()||pendingCellsRef.current.has(chave))return;
    if(JSON.stringify(attendanceFor(emp.id,date)||null)!==anterior){
      setFalhas(lista=>lista.filter(f=>f.chave!==chave));
      showToast("O ponto deste dia mudou depois da falha. Confira a célula antes de marcar de novo.","error");return;
    }
    void enviarCelula(emp,date,comando,anterior);
  };
  const salvarCelula=async(emp,date,patch)=>{
    if(bloqueadoPorArquivo())return;
    const anterior=attendanceFor(emp.id,date)||{status:null,ot:0,note:"",obraId:""};
    const novo={...anterior,...patch};
    const obraId=obraDoRegistro(emp,date,novo,patch.obraId);
    if(obraId&&!canEditAttendance(data,obraId,date,currentUser?.id)){
      showToast(`O ponto de ${obraName(obraId)} em ${fmtDateFull(date)} está bloqueado. Libere-o em Ponto por obra.`,"error");return;
    }
    return enviarCelula(emp,date,{
      action:"attendance-upsert",operationId:pointOperationId(),employeeId:emp.id,date,
      selectedObraId:patch.obraId||obraId,
      record:{...novo,obraId},
    },JSON.stringify(attendanceFor(emp.id,date)||null));
  };

  const openCertificate=(employee,date,alreadyMarked=false)=>{
    if(bloqueadoPorArquivo())return;
    const obraId=obraDoRegistro(employee,date,attendanceFor(employee.id,date));
    if(obraId&&!canEditAttendance(data,obraId,date,currentUser?.id)){
      showToast("O ponto está bloqueado. Obtenha liberação no Ponto por obra antes de anexar.","error");
      return;
    }
    setCertificate({employee,date,obraId,alreadyMarked});
  };

  // Fecha o menu devolvendo o foco à célula antes da ação: um diálogo aberto em
  // seguida guarda a célula como retorno.
  const usarMenu=acao=>{const alvo=menu;celulaRef.current?.focus();setMenu(null);acao(alvo);};
  const escolherSituacao=status=>usarMenu(async({employee,date})=>{
    const atual=attendanceFor(employee.id,date);
    // Sem marcação apaga o registro inteiro, não só a situação.
    if(!status&&atual&&(atual.note||atual.role||Number(atual.ot)>0||atual.entrada||atual.saida)&&!await confirmar({title:`Apagar o ponto de ${employee.name} em ${fmtDateFull(date)}?`,
      description:"A observação, a função do dia, a hora extra e a jornada deste dia também são apagadas.",confirmLabel:"Apagar ponto",tone:"danger"}))return;
    if(status==="AT")openCertificate(employee,date);
    else if(status!==(attendanceFor(employee.id,date)?.status||null))void salvarCelula(employee,date,{status});
  });
  // Com a célula em foco: P, M e F marcam pela mesma gravação do menu e as setas
  // mudam de célula. Enter continua abrindo o menu.
  const abrirCelula=(alvo,employee,date)=>{
    if(pendingCellsRef.current.has(cellKeyFor(employee.id,date))||bloqueadoPorArquivo())return;
    if(attendanceFor(employee.id,date)?.status==="AT"){setCorrecaoAtestado({employee,date,status:""});return;}
    celulaRef.current=alvo;
    setMenu({employee,date});
  };
  const teclaNaCelula=(event,employee,date)=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    const passo={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[event.key];
    if(passo){
      event.preventDefault();
      const td=event.currentTarget.closest("td"),linhas=td.closest("tbody").rows;
      let linha=td.parentElement.sectionRowIndex,coluna=td.cellIndex,alvo=null;
      // Pula os dias fora do vínculo, que não têm botão.
      do{linha+=passo[0];coluna+=passo[1];alvo=linhas[linha]?.cells[coluna];}
      while(alvo?.matches(".ponto-dia-cell")&&!alvo.querySelector("button"));
      if(alvo?.matches(".ponto-dia-cell"))alvo.querySelector("button").focus();
      return;
    }
    const status=event.key.toUpperCase();
    if(event.repeat||!["P","M","F"].includes(status))return;
    event.preventDefault();
    const atual=attendanceFor(employee.id,date)?.status;
    // Férias, atestado e outras situações não são trocadas por uma tecla só.
    if(atual&&!["P","M","F"].includes(atual))abrirCelula(event.currentTarget,employee,date);
    else if(atual!==status&&!pendingCellsRef.current.has(cellKeyFor(employee.id,date)))void salvarCelula(employee,date,{status});
  };
  // Volta o dia como estava, se ninguém mexeu depois. Atestado tem arquivo próprio e fica de fora.
  const podeDesfazer=ultima&&diasCiclo.includes(ultima.date)&&![ultima.anterior?.status,ultima.registro.status].includes("AT")
    &&retratoDoDia(attendanceFor(ultima.emp.id,ultima.date))===retratoDoDia(ultima.registro);
  const situacaoDoMenu=menu&&(attendanceFor(menu.employee.id,menu.date)?.status||null);
  const diasTexto=n=>n.toLocaleString("pt-BR",{maximumFractionDigits:1});
  const larguraNome=isMobile?128:220,larguraDias=isMobile?48:64;

  // Sem preenchimento automático de presença: cada dia é marcado manualmente,
  // no menu da própria célula - evita presença lançada sem verificação real.
  const periodo=`${fmtDateFull(diasCiclo[0])} a ${fmtDateFull(diasCiclo[diasCiclo.length-1])}`;
  const rotuloCurto=st=>st==="M"?"½":isValidAttendanceStatus(st)?st:"·";
  const gestor=["admin","rh"].includes(currentUser?.role);
  const motivoArquivo=!quinzenaEncerrada?"Arquivar fica disponível depois do último dia da quinzena e do pagamento da folha."
    :laborGroup!=="all"||filterObra!=="all"?"Para arquivar, selecione Todos e Todas as obras.":"Arquive só depois de conferir e pagar a folha.";
  const podeFinalizar=quinzenaEncerrada&&laborGroup==="all"&&filterObra==="all";
  const anos=[...new Set([year,...[-3,-2,-1,0,1].map(n=>agora.getFullYear()+n)])].sort();
  const salvandoCorrecao=correcaoAtestado&&pendingCellsRef.current.has(cellKeyFor(correcaoAtestado.employee.id,correcaoAtestado.date));
  const camposPeriodo=<>
    <Sel label="Ciclo" value={q} onChange={setQ} options={[{v:"1",l:"1ª quinzena · 06 a 20"},{v:"2",l:"2ª quinzena · 21 a 05"}]}/>
    <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={MONTHS.map((m,i)=>({v:String(i),l:m}))}/>
    <Sel label="Ano" value={String(year)} onChange={v=>setYear(Number(v))} options={anos.map(ano=>({v:String(ano),l:String(ano)}))}/>
  </>;
  const rotuloSituacao=st=>ATTENDANCE_STATUS_LABEL[st]||"Sem registro";
  return <div className="anim ponto-geral" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero
      title="Gestão do ponto"
      description={`${periodo} · ${filterObra==="all"?"Todas as obras":obraName(filterObra)} · ${contar(employees.length,"funcionário","funcionários")}`}
      actions={(gestor||podeArquivar&&!arqMeta)&&<RecordMore label="Mais ações da gestão do ponto" text="Mais ações">
        {!arqMeta&&gestor&&<Suspense fallback={null}><SincronizarBatidas days={days} obraName={obraName}
          dispatchAttendanceCommand={dispatchAttendanceCommand} newOperationId={pointOperationId} showToast={showToast}/></Suspense>}
        <AttendancePayMode data={data} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast} onTab={onTab}/>
        {!arqMeta&&podeArquivar&&<>
          <Btn v="secondary" size="sm" onClick={finalizarQuinzena} aria-label="Finalizar e arquivar quinzena" aria-describedby="ponto-motivo-arquivo" disabled={arqBusy||!podeFinalizar}>
            <Ic n="lock"/> Finalizar e arquivar quinzena
          </Btn>
          <p id="ponto-motivo-arquivo" className="max-w-64 px-2 text-xs text-muted-foreground">{motivoArquivo}</p>
        </>}
      </RecordMore>}
    />
    <LaborAreaTabs value={laborGroup} onChange={setLaborGroup}/>

    <div className="ponto-geral-controls">
      <FilterBar layout="grid" label="Filtros da gestão do ponto" className="ponto-geral-filters">
        {isMobile?<div className="col-span-full"><TaskDisclosure summary={`Período: ${quinzenaLabel}`}>{camposPeriodo}</TaskDisclosure></div>:camposPeriodo}
        <Sel label="Obra" value={filterObra} onChange={setFilterObra} options={[{v:"all",l:"Todas as obras"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
        <Inp label="Buscar funcionário" value={busca} onChange={setBusca} placeholder="Nome, cargo ou obra..."/>
      </FilterBar>
    </div>

    {arqBusy&&!arqMeta&&<p role="status">Arquivando a quinzena…</p>}
    {arqMeta&&<div className="ponto-geral-archive flex flex-wrap items-center justify-between gap-2 rounded-(--arcd-box-radius) border border-(--arcd-border-default) bg-(--arcd-surface-card)">
      <div>
        <p className="flex items-center gap-1 font-semibold"><Ic n="lock"/> Quinzena finalizada e arquivada</p>
        <p className="text-sm text-muted-foreground">
          {contar(arqMeta.totalLancamentos,"lançamento","lançamentos")} de {contar(arqMeta.funcionarios,"funcionário","funcionários")} · arquivada por {arqMeta.archivedBy?.nome||"-"} em {fmtDateFull(String(arqMeta.archivedAt||"").slice(0,10))}. Edição bloqueada.
        </p>
      </div>
      {podeArquivar&&<div className="flex flex-wrap gap-1">
        <Btn v="secondary" size="sm" onClick={verArquivo} disabled={arqBusy}><Ic n="calendar"/> Ver arquivo</Btn>
        {currentUser?.role==="admin"&&<Btn v="secondary" size="sm" onClick={restaurarArquivo} disabled={arqBusy}><Ic n="unlock"/> Restaurar</Btn>}
      </div>}
    </div>}

    {falhas.map(falha=><Alert key={falha.chave} variant="destructive" className="flex flex-wrap items-center gap-2 text-sm">
      <span>O ponto de {falha.emp.name} em {fmtDateFull(falha.date)} não foi salvo. {falha.motivo}</span>
      <Btn v="secondary" size="sm" ariaLabel={`Tentar de novo o ponto de ${falha.emp.name} em ${fmtDateFull(falha.date)}`} onClick={()=>repetirCelula(falha)}>Tentar de novo</Btn>
    </Alert>)}

    {employees.length ? <><div className="ponto-geral-legend flex-wrap">
      {ATTENDANCE_STATUSES.map(st=><span className="ponto-legend-chip" key={st}><strong className="text-(--record-cell-status)" data-record-status-tone={tomStatus(st)}>{rotuloCurto(st)}</strong>{ATTENDANCE_STATUS_LABEL[st]}{st==="M"&&!isMobile&&" (tecla M)"}</span>)}
      <span className="ponto-legend-chip"><strong>·</strong>Sem registro</span>
      {feriadosDoCiclo.map(date=><span key={date}>Feriado {diaLabel(date)}{prIsWeekdayIso(date)?"":` (${semana(date)})`} · {nomesFeriados.get(date)||"Feriado"}</span>)}
      {isMobile&&<span>Deslize a grade para o lado para ver os outros dias.</span>}
      <span className="ponto-legend-help ml-0">Dias: Presente vale 1 e Meio dia vale 0,5. Só dias úteis. Para mudar a obra do dia, toque no nome da obra abaixo da situação. Teclado: setas mudam de célula; P, M e F marcam; Enter abre as opções.</span>
    </div>

    {!arqMeta&&<div className="flex min-h-(--arcd-control-height) flex-wrap items-center gap-2 text-sm">
      <span role="status">{pendingCellsRef.current.size?"Salvando…":ultima?`Salvo: ${ultima.emp.name}, ${diaLabel(ultima.date)}, ${ultima.registro.status===(ultima.anterior?.status||null)?(isJustifiedAbsence(ultima.registro)!==isJustifiedAbsence(ultima.anterior)?(isJustifiedAbsence(ultima.registro)?"falta justificada":"justificativa removida"):"obra do dia trocada")
        :`de ${rotuloSituacao(ultima.anterior?.status)} para ${rotuloSituacao(ultima.registro.status)}`}.`:"Cada marcação é salva na hora."}</span>
      {podeDesfazer&&<Btn v="secondary" size="sm" ariaLabel={`Desfazer a marcação de ${ultima.emp.name} em ${diaLabel(ultima.date)}`} onClick={()=>void salvarCelula(ultima.emp,ultima.date,{faltaJustificada:false,faltaMotivo:"",...(ultima.anterior||{status:null})})}>Desfazer</Btn>}
    </div>}

    <div className="ponto-geral-table-wrap" role="region" aria-label="Registros de ponto da quinzena" tabIndex={0} style={{overflow:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-surface-card)",maxHeight:"70vh"}}>
      <table className="arcd-data-table__table ponto-geral-table" data-table-layout="matrix" style={{borderCollapse:"separate",borderSpacing:0,minWidth:Math.max(isMobile?0:900,larguraNome+larguraDias+days.length*64),width:"100%",fontSize:"var(--arcd-type-label)"}}>
        <thead className="arcd-sticky-table-header-cells"><tr>
          <th className="ponto-col-funcionario" style={{left:0,zIndex:7,width:larguraNome,minWidth:larguraNome,background:"var(--arcd-surface-muted)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"left",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>Funcionário</th>
          <th className="ponto-col-total" style={{width:larguraDias,minWidth:larguraDias,background:"var(--arcd-surface-muted)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2) var(--arcd-space-1)",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>Dias</th>
          {days.map(date=>{const feriado=feriados.includes(date);return <th className={`ponto-col-dia${feriado?" ponto-feriado":""}`} key={date} title={feriado?(nomesFeriados.get(date)||"Feriado"):""} style={{minWidth:64,background:"var(--arcd-surface-muted)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-1)",borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><div style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{diaLabel(date)}</div><div style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{semana(date)}</div>{feriado&&<span className="ponto-feriado-label">Feriado</span>}</th>;})}
        </tr></thead>
        <tbody>{employees.map(emp=>{const equivalentes=days.reduce((s,d)=>{const st=attendanceFor(emp.id,d)?.status;return s+(st==="P"?1:st==="M"?.5:0);},0);return <tr key={emp.id} style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-subtle)"}}>
          <td className="ponto-col-funcionario" style={{position:"sticky",left:0,zIndex:2,background:"var(--arcd-surface-elevated)",padding:isMobile?"var(--arcd-space-2)":"var(--arcd-space-2) var(--arcd-space-3)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-subtle)",minWidth:larguraNome}}>
            <RecordAction className="ponto-employee-name" type="button" onClick={()=>{if(!['admin','rh'].includes(currentUser?.role)){gerarFichaFuncionarioPDF(data,emp,showToast);return;}sessionContext.setItem("arcd_editar_funcionario",emp.id);if(navigateEmployee)navigateEmployee('equipe',{year,month,obraId:filterObra==='all'?'':filterObra});else onTab?.("equipe");}} title="Abrir ficha do funcionário">{emp.name}</RecordAction>
            <div className="ponto-employee-role">{emp.active===false&&'Desligado · '}{emp.role||'Funcionário'} · {obraName(emp.obra)}</div>
          </td>
          <td className="ponto-col-total" style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-table)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-subtle)"}}>{diasTexto(equivalentes)}</td>
          {days.map(date=>{
            const cellKey=cellKeyFor(emp.id,date),pending=pendingCellsRef.current.has(cellKey);
            const att=attendanceFor(emp.id,date),st=att?.status,obraId=obraDoRegistro(emp,date,att),fora=!employeeRelevantOnDate(data,emp,date),feriado=feriados.includes(date);
            const foraDeLotacao=st&&obraId&&obraId!==emp.obra;   // trabalhou em obra diferente da lotação
            const aberto=obraCell===cellKey;
            return <td className={`ponto-dia-cell${feriado?" ponto-feriado":""}`} key={date} style={{padding:"var(--arcd-space-1)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-subtle)",borderLeft:"var(--arcd-border-width) solid var(--arcd-border-subtle)",background:feriado||fora?"var(--arcd-surface-muted)":"var(--arcd-surface-card)",verticalAlign:"top"}}>
              {fora?<div style={{textAlign:"center",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>—</div>:<>
                {/* O toque só abre o menu; nada é gravado antes da escolha. O atestado já
                    confirmado mantém a correção própria, em diálogo. */}
                <RecordAction layout="cell" onClick={event=>abrirCelula(event.currentTarget,emp,date)}
                  onKeyDown={event=>teclaNaCelula(event,emp,date)}
                  aria-busy={pending}
                  data-record-status-tone={tomStatus(st)}
                  aria-haspopup="dialog"
                  aria-expanded={menu?.employee.id===emp.id&&menu.date===date}
                  title={pending?"Salvando...":isJustifiedAbsence(att)?`Falta justificada: ${att.faltaMotivo}`:ATTENDANCE_STATUS_LABEL[st]||"Sem registro"}>
                  {st?rotuloCurto(st):feriado?"Feriado":rotuloCurto(st)}
                </RecordAction>
                {/* Hífen opcional (U+00AD): na coluna de 64 px do celular a palavra quebra em "Justifi-cada" em vez de invadir o dia vizinho. */}
                {isJustifiedAbsence(att)&&<span className="block text-center text-xs text-muted-foreground">{"Justifi\u00ADcada"}</span>}
                {st==="AT"&&<RecordAction title="Anexar atestado" onClick={()=>openCertificate(emp,date,true)}>Anexar atestado</RecordAction>}
                {/* Obra: todo dia marcado mostra a obra do dia; o toque abre a troca
                    (pedido do responsável em 30/12/2026: a engenharia precisa ver o
                    controle). Destaque só quando difere da lotação. */}
                {aberto ? (
                  <SelectControl autoFocus aria-label="Obra do dia" value={obraId} onChange={e=>{salvarCelula(emp,date,{obraId:e.target.value});setObraCell(null);}} onBlur={()=>setObraCell(null)}
                    className="mt-[var(--arcd-space-half)]">
                    <option value="">Sem obra</option>
                    {(data.obras||[]).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
                  </SelectControl>
                ) : st ? (
                  <RecordAction layout="cell" data-cell-action="link" data-cell-tone={foraDeLotacao?"warning":undefined}
                    onClick={()=>setObraCell(cellKey)} title={`Obra do dia: ${obraId?obraName(obraId):"Sem obra"}. Toque para trocar.`}
                    aria-label={`Trocar a obra de ${emp.name} em ${fmtDateFull(date)}. Obra do dia: ${obraId?obraName(obraId):"Sem obra"}`}>
                    {obraId?obraName(obraId):"Sem obra"}
                  </RecordAction>
                ) : null}
              </>}
            </td>;})}
        </tr>;})}</tbody>
      </table>
    </div></> : <EmptyState title="Nenhum funcionário neste recorte" description={`Mostrando ${filterObra==="all"?"todas as obras":obraName(filterObra)}, de ${periodo}. Confira o grupo, o período, a obra e a busca.`}
      action={busca?<Btn v="secondary" onClick={()=>setBusca("")}>Limpar busca</Btn>:filterObra!=="all"?<Btn v="secondary" onClick={()=>setFilterObra("all")}>Mostrar todas as obras</Btn>:onTab&&["admin","rh"].includes(currentUser?.role)&&<Btn v="secondary" onClick={()=>onTab("equipe")}>Abrir Equipes</Btn>}/>}

    {menu&&<Popover open onOpenChange={aberto=>{if(!aberto)setMenu(null);}}>
      <PopoverAnchor virtualRef={celulaRef}/>
      <PopoverContent className="w-56 p-1" aria-label={`Situação de ${menu.employee.name} em ${fmtDateFull(menu.date)}`}
        onEscapeKeyDown={()=>celulaRef.current?.focus()} onCloseAutoFocus={event=>event.preventDefault()}>
        <p className="p-2 text-xs text-muted-foreground">{menu.employee.name} · {fmtDateFull(menu.date)}</p>
        {[...ATTENDANCE_STATUSES,...(situacaoDoMenu?[null]:[])].map(status=><RecordAction key={status||"sem"} layout="row"
          aria-pressed={situacaoDoMenu===status} onClick={()=>escolherSituacao(status)}>
          <span>{ATTENDANCE_STATUS_LABEL[status]||"Sem marcação"}{situacaoDoMenu===status&&<> <Ic n="check" s={14}/></>}</span>
        </RecordAction>)}
        {situacaoDoMenu==="F"&&gestor&&<RecordAction layout="row" onClick={()=>usarMenu(setJustificativa)}>{isJustifiedAbsence(attendanceFor(menu.employee.id,menu.date))?"Rever justificativa":"Justificar falta"}</RecordAction>}
        {situacaoDoMenu&&<RecordAction layout="row" onClick={()=>usarMenu(({employee,date})=>setObraCell(cellKeyFor(employee.id,date)))}>Trocar obra</RecordAction>}
      </PopoverContent>
    </Popover>}

    {correcaoAtestado&&<DesignSystemDialog open title="Corrigir situação do ponto" onOpenChange={()=>{if(!salvandoCorrecao)setCorrecaoAtestado(null);}}>
      <form className="flex flex-col gap-[var(--arcd-space-3)]" onSubmit={async event=>{
        event.preventDefault();
        const {employee,date,status}=correcaoAtestado;
        if(!status||pendingCellsRef.current.has(cellKeyFor(employee.id,date)))return;
        if(await salvarCelula(employee,date,{status:status==="sem-marcacao"?null:status}))setCorrecaoAtestado(null);
      }}>
        <p><strong>{correcaoAtestado.employee.name}</strong> · {fmtDateFull(correcaoAtestado.date)}</p>
        <DesignSystemSelect label="Nova situação" placeholder="Selecione a situação correta" required
          value={correcaoAtestado.status} disabled={salvandoCorrecao}
          onChange={event=>setCorrecaoAtestado({...correcaoAtestado,status:event.target.value})}
          options={[...ATTENDANCE_STATUSES.filter(status=>status!=="AT").map(status=>({value:status,label:ATTENDANCE_STATUS_LABEL[status]})),{value:"sem-marcacao",label:"Sem marcação"}]}/>
        <div className="arcd-page-header__actions">
          <StandardButton variant="secondary" type="button" disabled={salvandoCorrecao} onClick={()=>setCorrecaoAtestado(null)}>Cancelar</StandardButton>
          <StandardButton type="submit" disabled={!correcaoAtestado.status||salvandoCorrecao}>{salvandoCorrecao?"Salvando…":"Salvar correção"}</StandardButton>
        </div>
      </form>
    </DesignSystemDialog>}
    {justificativa&&<FaltaJustificadaDialog {...justificativa} record={attendanceFor(justificativa.employee.id,justificativa.date)}
      onClose={()=>setJustificativa(null)} onSave={patch=>salvarCelula(justificativa.employee,justificativa.date,patch)}/>}
    {certificate&&<AttendanceCertificateDialog {...certificate} onClose={()=>setCertificate(null)}
      onSkip={()=>{setCertificate(null);void salvarCelula(certificate.employee,certificate.date,{status:"FG"});}}
      onSave={()=>salvarCelula(certificate.employee,certificate.date,{status:"AT"})}/>}
    {arqView&&(()=>{
      // Resumo do arquivo: conta P/M/F por funcionario e valora com a diaria
      // CONGELADA no snapshot (a da epoca do pagamento, nao a atual).
      const linhas=(arqView.employeesSnapshot||[]).map(e=>{
        const mapa=arqView.attendance?.[e.id]||{};
        let p=0,m=0,f=0,he=0,custo=0;
        Object.values(mapa).forEach(r=>{
          if(r?.status==="P")p++;else if(r?.status==="M")m++;else if(r?.status==="F")f++;
          const calculo=calculateAttendanceDayCost({employee:e,record:r});
          he+=calculo.overtimeHours;
          custo+=calculo.laborCost;
        });
        const dias=p+m*0.5;
        return {...e,p,m,f,he,dias,custo};
      }).sort((a,b)=>a.name.localeCompare(b.name));
      const totDias=linhas.reduce((s,l)=>s+l.dias,0);
      const totCusto=linhas.reduce((s,l)=>s+l.custo,0);
      return <Modal title={`Arquivo · ${arqView.meta?.label||quinzenaLabel}`} onClose={()=>setArqView(null)} wide>
        <p className="mb-2 text-sm text-muted-foreground">
          Período {fmtDateFull(arqView.meta?.inicio)} a {fmtDateFull(arqView.meta?.fim)} · arquivado por {arqView.meta?.archivedBy?.nome||"-"}. Valores calculados com a diária da época (congelada no arquivo).
        </p>
        <div className="arcd-data-table overflow-auto">
          <table className="arcd-data-table__table">
            <thead><tr>{["Funcionário","Presenças","Meios dias","Faltas","Horas extras","Dias","Diária","Custo"].map((h,i)=><th key={h} scope="col" data-align={i?"end":undefined}>{h}</th>)}</tr></thead>
            <tbody>
              {linhas.map(l=><tr key={l.id}>
                <th scope="row">{l.name}<small className="block">{l.role||"Funcionário"}</small></th>
                {[l.p,l.m,l.f,`${diasTexto(l.he)}h`,diasTexto(l.dias),fmt(l.dailyRate),fmt(l.custo)].map((valor,i)=><td key={i} data-align="end">{valor}</td>)}
              </tr>)}
            </tbody>
            <tfoot><tr><th scope="row" colSpan={5}>Total · {contar(linhas.length,"funcionário","funcionários")}</th><td data-align="end">{diasTexto(totDias)}</td><td/><td data-align="end">{fmt(totCusto)}</td></tr></tfoot>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Custo em diárias e horas extras, sem VT/VR e adiantamentos — valores congelados no arquivo.</p>
      </Modal>;
    })()}
  </div>;
}

export function Ponto({ data, update, showToast, obraIdFixo="", currentUser=null, dispatchAttendanceCommand, dispatchCommand, onTab }) {
  const {isMobile}=useBreakpoint();
  const [laborGroup,setLaborGroup]=useWorkspaceState('ponto','laborGroup','all',obraIdFixo);
  useHelpTopic('ponto',laborGroup==='all'?'ponto':`ponto_${laborGroup}`);
  const obraInicial=obraIdFixo||currentUser?.obraId||
    (currentUser?.role==="engenheiro"&&data.obras.length===1?data.obras[0].id:"all");
  const [selDate, setSelDate] = useWorkspaceState('ponto','date',today(),obraIdFixo);
  const [filterObra, setFilterObra] = useWorkspaceState('ponto','work',obraInicial,obraIdFixo);
  const {intent:rhIntent,navigate:navigateEmployee}=useWorkflow();
  useEffect(()=>{
    if(rhIntent?.tabId!=='ponto'||rhIntent.action!=='rh-readiness')return;
    const employee=data.employees.find(e=>String(e.id)===rhIntent.record?.employeeId);if(!employee)return;
    setLaborGroup(laborArea(employee));
    setSelDate(rhIntent.record.date);if(!obraIdFixo)setFilterObra(currentUser?.obraId||rhIntent.scope.obraId||'all');
  },[rhIntent?.sequence]);
  const [soSemRegistro,setSoSemRegistro]=useState(false);
  const [noteModal, setNoteModal] = useState(null);
  const [certificate,setCertificate]=useState(null);
  const [noteText, setNoteText] = useState("");
  const [justifyModal, setJustifyModal] = useState(null);
  const [roleModal, setRoleModal] = useState(null);
  const [roleText, setRoleText] = useState("");
  const [otModal, setOtModal] = useState(null);
  const [otHours, setOtHours] = useState("0");
  const [otErro, setOtErro] = useState("");
  const [timeModal, setTimeModal] = useState(null);
  const [timeForm, setTimeForm] = useState({
    entrada:"", intervaloSaida:"", intervaloRetorno:"", saida:"",
  });
  const [movementModal, setMovementModal] = useState(null);
  const [unlockModal, setUnlockModal] = useState(null);
  const [salvandoPonto, setSalvandoPonto] = useState({});   // funcionários com a situação em gravação
  const [falhasPonto, setFalhasPonto] = useState({});       // situações não confirmadas, para repetir o mesmo comando
  // Gravação em andamento fora dos cartões: "equipe", "lote", "finalizar" ou "dialogo".
  // A ref segura o segundo toque antes de a tela redesenhar.
  const [enviando, setEnviando] = useState("");
  const envioRef = useRef("");
  const enviar = async (chave, tarefa) => {
    if (envioRef.current) return false;
    envioRef.current = chave; setEnviando(chave);
    try { return await tarefa(); } finally { envioRef.current = ""; setEnviando(""); }
  };
  const envio = (chave, bloqueado = false) => ({
    loading: enviando === chave && "Salvando…",
    disabled: bloqueado || Boolean(enviando) && enviando !== chave,
  });
  const [attendanceSearch,setAttendanceSearch]=useWorkspaceState('ponto','search','',obraIdFixo);

  const activeEmployees = data.employees.filter(e =>
    e.active !== false && isEmployeeEmployedOnDate(e, today(), data)
  );
  const conferenciaRef = useRef(null);
  const dailyCheckPending = selDate === today() && activeEmployees.length > 0 && data.dailyCheckDate !== today();
  const obraName = id => data.obras.find(o => o.id === id)?.name || "-";
  const selectedObra = filterObra !== "all" ? data.obras.find(o => o.id === filterObra) : null;
  const selectedObraLocked = selectedObra ? isAttendanceLocked(data, selectedObra.id, selDate) : false;
  const selectedObraCanEdit = selectedObra ? canEditAttendance(data, selectedObra.id, selDate, currentUser?.id) : true;
  const obraAttendanceSummary = getObraAttendanceSummary(data, selDate);
  const feriadoSelecionado = prIsWeekdayIso(selDate) && getPayrollHolidays(data, Number(String(selDate).slice(0,4))).includes(selDate);
  const attendanceCompletion = getAttendanceCompletionMessage(obraAttendanceSummary);
  const podeMovimentarEquipe=canManageAttendanceWorkforce(currentUser?.role);
  const obraDoPonto = employee => resolveEmployeeAttendanceObraId({
    data,employee,date:selDate,selectedObraId:filterObra,
  });
  const persistAttendanceRecord=async({employee,date=selDate,record,selectedObraId,confirmDailyCheck=false,successMessage=""})=>{
    const result=await enviar("dialogo",()=>dispatchAttendanceCommand({
      action:"attendance-upsert",operationId:pointOperationId(),
      employeeId:employee.id,date,selectedObraId,record,confirmDailyCheck,
    }));
    if(result===false)return false;
    if(!result?.ok){
      showToast(result?.reason||"A alteração de ponto não foi confirmada pelo servidor.","error");
      return false;
    }
    if(successMessage)showToast(successMessage);
    return true;
  };
  const enviarSituacao=async(emp,comando,anterior,mensagem)=>{
    const chave=`${emp.id}::${comando.date}`;
    setFalhasPonto(atual=>({...atual,[chave]:null}));
    setSalvandoPonto(atual=>({...atual,[emp.id]:true}));
    try{
      const result=await dispatchAttendanceCommand(comando);
      if(result?.ok){showToast(mensagem);return true;}
      const motivo=result?.reason||"A alteração de ponto não foi confirmada pelo servidor.";
      showToast(motivo,"error");
      setFalhasPonto(atual=>({...atual,[chave]:{comando,anterior,mensagem,motivo}}));
      return false;
    }finally{setSalvandoPonto(atual=>({...atual,[emp.id]:false}));}
  };
  // Repete o comando original, desde que o dia continue como estava quando falhou.
  const repetirSituacao=(emp,{comando,anterior,mensagem})=>{
    if(salvandoPonto[emp.id]||envioRef.current==="lote"||requireUnlocked(emp))return;
    if(JSON.stringify(getAtt(data,emp.id,comando.date)||null)!==anterior){
      setFalhasPonto(atual=>({...atual,[`${emp.id}::${comando.date}`]:null}));
      showToast("O ponto deste dia mudou depois da falha. Confira antes de marcar de novo.","error");return;
    }
    void enviarSituacao(emp,comando,anterior,mensagem);
  };

  const list = data.employees
    .filter(e=>matchesLaborArea(e,laborGroup))
    .filter(e => employeeRelevantOnDate(data, e, selDate))
    .filter(e => {
      if (filterObra === "all") return true;
      const registro = getAtt(data, e.id, selDate);
      const obraDoDia = resolveEmployeeAttendanceObraId({
        data,employee:e,date:selDate,record:registro,
      });
      return obraDoDia === filterObra;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const loteRef = useRef(null);
  loteRef.current = { data, list };
  const attendancePageSize=isMobile?6:12;
  const semRegistro=e=>!isValidAttendanceStatus(attStatus(data,e.id,selDate));
  const soFaltam=soSemRegistro&&list.some(semRegistro);
  const attendancePage=useRecordPage('ponto',list.filter(e=>(!soFaltam||semRegistro(e))&&[e.name,e.role].join(' ').toLocaleLowerCase('pt-BR').includes(attendanceSearch.trim().toLocaleLowerCase('pt-BR'))),JSON.stringify([filterObra,selDate,laborGroup,attendanceSearch,soFaltam,attendancePageSize]),obraIdFixo,attendancePageSize);
  const requireDailyCheck = () => {
    if (!dailyCheckPending) return false;
    showToast("Antes de lançar o ponto, confirme se a equipe permanece sem alterações ou movimente o trabalhador individualmente.", "warn");
    return true;
  };

  const requireUnlocked = employee => {
    const obraId = obraDoPonto(employee);
    if (!obraId || obraId === "all") return false;
    if (canEditAttendance(data, obraId, selDate, currentUser?.id)) return false;

    setUnlockModal({ obraId, date: selDate, employee: employee || null });
    showToast("Este ponto já foi finalizado. Solicite permissão para alterar.", "warn");
    return true;
  };

  const confirmTeamWithoutChanges = async () => {
    const result=await enviar("equipe",()=>dispatchAttendanceCommand({
      action:"attendance-daily-check",operationId:pointOperationId(),date:today(),
    }));
    if(result===false)return;
    if(!result?.ok){showToast(result?.reason||"A equipe não foi confirmada no servidor.","error");return;}
    showToast("Equipe de hoje confirmada.");
  };

  const finalizeObraAttendance = async () => {
    if(laborGroup!=='all'){showToast('Selecione Todos para finalizar o ponto completo desta obra.','error');return;}
    if (filterObra === "all") {
      showToast("Selecione uma obra específica para finalizar o ponto.", "error");
      return;
    }

    const obra = data.obras.find(o => o.id === filterObra);
    if (!obra) return;

    const obraSummary = getObraAttendanceSummary(data, selDate).find(o => o.obraId === filterObra);
    const faltam = obraSummary?.missingCount || 0;
    if (!await confirmar({ title: `Finalizar o ponto de ${obra.name}?`, confirmLabel: "Finalizar ponto",
      description: `${fmtDateFull(selDate)} · ${registeredCount} de ${list.length} lançados.${faltam ? `\n\n${contar(faltam,"funcionário","funcionários")} sem registro: ${obraSummary.missingEmployees.map(e => e.name).join(", ")}.` : ""}\n\nDepois disso, alterações precisam de permissão.` })) return;

    const result=await enviar("finalizar",()=>dispatchAttendanceCommand({
      action:"attendance-lock",operationId:pointOperationId(),obraId:filterObra,date:selDate,
    }));
    if(result===false)return;
    if(!result?.ok){showToast(result?.reason||"O ponto não foi finalizado no servidor.","error");return;}
    showToast("Ponto da obra finalizado e bloqueado.");
  };

  const setAtt = async (empId, status, certificateWorkId) => {
    const emp = data.employees.find(e => e.id === empId);
    if (!emp||salvandoPonto[empId]||envioRef.current==="lote"||requireUnlocked(emp)) return false;
    // Desmarcar ou trocar por situação sem jornada zera hora extra e horários (attendance-mutations.js).
    const atual=getAtt(data,empId,selDate);
    if(certificateWorkId===undefined&&(Number(atual?.ot)>0||atual?.entrada||atual?.saida)&&(status===atual.status||!["P","M"].includes(status))
      &&!await confirmar({title:`Apagar a jornada de ${emp.name} em ${fmtDateFull(selDate)}?`,
        description:"A hora extra e os horários deste dia são apagados.",confirmLabel:"Apagar jornada",tone:"danger"}))return false;
    // A pergunta não para a tela: o dia pode ter mudado em outro aparelho enquanto ela estava aberta.
    const vigente=loteRef.current.data;
    if(JSON.stringify(getAtt(vigente,empId,selDate)||null)!==JSON.stringify(atual||null)){showToast(`O ponto de ${emp.name} mudou enquanto a pergunta estava aberta. Confira e marque de novo.`,"warn");return false;}
    if(status==="AT"&&certificateWorkId===undefined){
      const original=getAtt(vigente,empId,selDate);
      const obraId=resolveEmployeeAttendanceObraId({data:vigente,employee:emp,date:selDate,record:original});
      setCertificate({employee:emp,date:selDate,obraId,alreadyMarked:original?.status==="AT"});
      return false;
    }

    // Grava EM QUAL OBRA o dia foi trabalhado.
    //
    // Antes, o custo da mão de obra era atribuído pela obra CADASTRADA no
    // funcionário. Se o pedreiro está lotado na Terras Alpha mas passou a
    // semana na Reserva, o custo inteiro dele ia para Terras Alpha - e você
    // cobrava do cliente errado. Numa empresa de administração, onde a mão de
    // obra é o maior custo e é repassada ao cliente, isso é dinheiro real
    // saindo do lugar errado.
    //
    // Agora o dia carrega a obra. Se o ponto está filtrado por uma obra, é
    // essa; senão, a obra de lotação do funcionário.
    // Se o ponto está filtrado por uma obra específica, o dia é dela.
    // Em "todas as obras", cai na lotação do funcionário - que continua sendo
    // o caso comum: cada um no seu canteiro.
    const obraDoDia = certificateWorkId ?? ((filterObra && filterObra !== "all") ? filterObra : (emp?.obra || ""));

    const next=applyAttendanceStatus({
      data:vigente,
      employeeId:empId,
      date:selDate,
      status,
      obraId:obraDoDia,
      currentDate:today(),
    });
    const record=next.attendance?.[empId]?.[selDate];
    const gravou=await enviarSituacao(emp,{
      action:"attendance-upsert",operationId:pointOperationId(),
      employeeId:empId,date:selDate,selectedObraId:obraDoDia,record,confirmDailyCheck:selDate===today(),
    },JSON.stringify(getAtt(vigente,empId,selDate)||null),
      record?.status?`Ponto de ${emp.name}: ${ATTENDANCE_STATUS_LABEL[status]}. Escolha ${ATTENDANCE_STATUS_LABEL[status]} de novo para desmarcar.`:`Ponto de ${emp.name}: sem marcação.`);
    // Com o filtro Sem registro ligado, o cartão marcado sai da lista: o foco vai para quem falta.
    if(gravou&&soFaltam)requestAnimationFrame(()=>{if(document.activeElement===document.body)document.querySelector(".obra-attendance-card__status")?.focus();});
    return gravou;
  };

  const saveNote = async () => {
    const emp = data.employees.find(e => e.id === noteModal);
    if (requireDailyCheck()) return;
    if (requireUnlocked(emp)) return;

    const prev = getAtt(data, noteModal, selDate) || { status: null, ot: 0, note: "" };
    const ok=await persistAttendanceRecord({
      employee:emp,record:{...prev,note:noteText},
      selectedObraId:obraDoPonto(emp),confirmDailyCheck:selDate===today(),
      successMessage:"Observação salva.",
    });
    if(ok)setNoteModal(null);
  };

  // Função exercida NESTE dia. Fica vazia por padrão (usa a função do
  // cadastro do funcionário) - só grava algo quando alguém realmente
  // ajusta, ex.: pedreiro que passou o dia como azulejista.
  const saveRole = async () => {
    const emp = data.employees.find(e => e.id === roleModal);
    if (requireDailyCheck()) return;
    if (requireUnlocked(emp)) return;

    const prev = getAtt(data, roleModal, selDate) || { status: null, ot: 0, note: "" };
    const ok=await persistAttendanceRecord({
      employee:emp,record:{...prev,role:roleText.trim()},
      selectedObraId:obraDoPonto(emp),confirmDailyCheck:selDate===today(),
      successMessage:"Função do dia salva.",
    });
    if(ok)setRoleModal(null);
  };

  const saveOT = async () => {
    const emp = data.employees.find(e => e.id === otModal);
    if (requireDailyCheck()) return;
    if (requireUnlocked(emp)) return;

    const prev = getAtt(data, otModal, selDate) || { status: null, ot: 0, note: "" };
    if (!["P","M"].includes(prev.status)) {
      showToast("Marque presença ou meio dia antes de registrar hora extra.", "error");
      return;
    }
    const horas=Number(otHours);
    if (!Number.isFinite(horas) || horas < 0 || horas > 24) {
      setOtErro("Informe de 0 a 24 horas.");
      focarErro();
      return;
    }
    const ok=await persistAttendanceRecord({
      employee:emp,record:{...prev,ot:horas},
      selectedObraId:obraDoPonto(emp),confirmDailyCheck:selDate===today(),
      successMessage:"Hora extra registrada.",
    });
    if(ok)setOtModal(null);
  };

  const openTimekeeping = employee => {
    if (requireDailyCheck()) return;
    if (requireUnlocked(employee)) return;
    const record=getAtt(data,employee.id,selDate) || {};
    setTimeForm({
      entrada:record.entrada || "",
      intervaloSaida:record.intervaloSaida || "",
      intervaloRetorno:record.intervaloRetorno || "",
      saida:record.saida || "",
    });
    setTimeModal(employee.id);
  };

  const timekeepingPreview = timeModal
    ? calculateTimekeeping({
        ...timeForm,
        jornadaInicio:data.employees.find(e=>e.id===timeModal)?.workStart
          || data.config?.payrollWorkStart
          || "07:00",
      })
    : null;

  const saveTimekeeping = async () => {
    const employee=data.employees.find(e=>e.id===timeModal);
    if (!employee || requireDailyCheck() || requireUnlocked(employee)) return;
    const prev=getAtt(data,timeModal,selDate) || {status:null,ot:0,note:""};
    if (!["P","M"].includes(prev.status)) {
      showToast("Marque presença ou meio dia antes de registrar a jornada.","error");
      return;
    }
    if (!timekeepingPreview?.valid) return;
    const ok=await persistAttendanceRecord({
      employee,selectedObraId:obraDoPonto(employee),confirmDailyCheck:selDate===today(),
      record:{
        ...prev,...timeForm,
        workedMinutes:Number(timekeepingPreview.workedMinutes||0),
        atrasoMin:Number(timekeepingPreview.delayMinutes||0),
      },
      successMessage:"Jornada registrada.",
    });
    if(ok)setTimeModal(null);
  };

  const markAll = async status => {
    if (filterObra === "all") {
      showToast("Selecione uma obra específica para marcar todos.", "error");
      return;
    }
    if (selectedObra && !selectedObraCanEdit) {
      setUnlockModal({ obraId: selectedObra.id, date: selDate, employee: null });
      showToast("Este ponto já foi finalizado. Solicite permissão para alterar.", "warn");
      return;
    }
    // Só pergunta quando alguém perde uma situação já lançada (ou na falta geral).
    // O ponto pode chegar de outro aparelho durante a pergunta: se a lista de
    // trocas mudou, pergunta de novo com os nomes atuais.
    const trocas=()=>loteRef.current.list.flatMap(e=>{
      const atual=attStatus(loteRef.current.data,e.id,selDate);
      return isValidAttendanceStatus(atual)&&atual!==status?[`${e.name} (${ATTENDANCE_STATUS_LABEL[atual]})`]:[];
    });
    const rotulo=ATTENDANCE_STATUS_LABEL[status];
    for(let nomes=trocas(),visto=status==="F"?null:"";nomes.join()!==visto;nomes=trocas()){
      visto=nomes.join();
      if(!await confirmar({title:`Marcar ${rotulo} para todos?`,confirmLabel:`Marcar ${rotulo}`,tone:"danger",
        description:`${contar(loteRef.current.list.length,"funcionário","funcionários")} de ${selectedObra?.name||"esta obra"} em ${fmtDateFull(selDate)}.${nomes.length?`\n\n${contar(nomes.length,"já tem outra situação, que será trocada","já têm outra situação, que será trocada")}: ${nomes.join(", ")}.${status==="F"?" A falta apaga a jornada e a hora extra lançadas.":""}\n\nNão há como desfazer de uma vez.`:""}`}))return;
    }

    const { data, list }=loteRef.current;
    const next=applyAttendanceStatusBatch({
      data,
      employees:list,
      date:selDate,
      status,
      obraId:filterObra,
      currentDate:today(),
    });
    const patches=list.map(employee=>({
      employeeId:employee.id,date:selDate,selectedObraId:filterObra,
      record:next.attendance?.[employee.id]?.[selDate],
    }));
    const result=await enviar("lote",()=>dispatchAttendanceCommand({
      action:"attendance-batch-upsert",operationId:pointOperationId(),patches,
      confirmDailyCheck:selDate===today(),
    }));
    if(result===false)return;
    if(!result?.ok){showToast(result?.reason||"O lote de ponto não foi salvo.","error");return;}
    showToast("Ponto marcado para todos.");
  };

  const counts = { P: 0, M: 0, F: 0 };
  list.forEach(e => {
    const st = attStatus(data, e.id, selDate);
    if (st) counts[st] = (counts[st] || 0) + 1;
  });
  const registeredCount = Object.entries(counts).reduce((total,[st,n])=>total+(isValidAttendanceStatus(st)?n:0),0);
  const semReg = list.length - registeredCount;
  const diaCompleto = list.length > 0 && semReg === 0;
  // Em Todas as obras não há lote nem finalização: a obra completa abre direto daqui.
  const obrasParaFinalizar = filterObra === "all" ? attendanceCompletion.completedObras.filter(o => !isAttendanceLocked(data, o.obraId, selDate)) : [];
  const resumo = [["Presentes", counts.P], ["Sem registro", semReg, "warning"], ["Meio dia", counts.M], ["Faltas", counts.F, "danger"]];
  const filtroFaltam = { "aria-pressed": soFaltam, title: soFaltam ? "Mostrar todos" : "Mostrar só quem está sem registro", onClick: () => setSoSemRegistro(!soFaltam) };
  const fecharLivre = fechar => () => { if (!envioRef.current) fechar(null); };
  const rodape = (fechar, salvar, rotulo = "Salvar", bloqueado = false) => <div className="mt-3 flex gap-2">
    <Btn v="secondary" disabled={Boolean(enviando)} onClick={() => fechar(null)} full>Cancelar</Btn>
    <Btn {...envio("dialogo", bloqueado)} onClick={salvar} full><Ic n="check"/> {rotulo}</Btn>
  </div>;

  return (
    <div className="anim obra-attendance flex flex-col">
      <PageHero
        title="Ponto por obra"
        description={`${selectedObra?.name || "Todas as obras"} · ${fmtDateFull(selDate)} · ${registeredCount} de ${list.length} lançados`}
        actions={["admin","rh"].includes(currentUser?.role)&&<RecordMore label="Mais ações do ponto por obra" text="Mais ações">
          <AttendancePayMode data={data} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast} onTab={onTab}/>
        </RecordMore>}
      />
      <LaborAreaTabs value={laborGroup} onChange={setLaborGroup}/>

      <FilterBar layout="grid" label="Filtros do ponto por obra">
        <DayStep value={selDate} max={today()} onChange={setSelDate}><Inp label="Data" type="date" value={selDate} onChange={setSelDate} max={today()} /></DayStep>
        {obraIdFixo?<Inp label="Obra" value={data.obras.find(o=>o.id===obraIdFixo)?.name||"Obra atual"} onChange={()=>{}} disabled/>:<Sel label="Obra" value={filterObra} onChange={setFilterObra} options={[{ v: "all", l: "Todas as obras" }, ...data.obras.map(o => ({ v: o.id, l: o.name }))]} />}
        {(!isMobile||attendanceSearch||list.length>attendancePageSize)&&<Inp label="Pesquisar no ponto" value={attendanceSearch} onChange={setAttendanceSearch} placeholder="Nome ou função"/>}
      </FilterBar>

      {/* Feriado: o ponto do dia não muda o pagamento - a folha paga o
          feriado pela obra do último dia trabalhado antes dele. */}
      {feriadoSelecionado && (
        <div className="obra-attendance__notice" data-tone="info" role="status">
          <Ic n="info" s={14}/>
          <p>{fmtDateFull(selDate)} é feriado. O feriado é pago na folha pela obra em que cada funcionário trabalhou no último dia antes dele; lançar ponto hoje não muda esse pagamento. {holidayPayRuleSummary(selDate)}</p>
        </div>
      )}

      {/* Pendências: lista enxuta de obras clicáveis. Com tudo pronto, basta o
          "5 de 5 lançados" do cabeçalho. */}
      {attendanceCompletion.pendingObras.length > 0 && (
        <TaskDisclosure enabled={isMobile} summary={`Obras com ponto pendente (${attendanceCompletion.pendingObras.length})`}>
        <section className="obra-attendance__pending" aria-labelledby="attendance-pending-title">
          <p id="attendance-pending-title" className="obra-attendance__pending-title">
            {contar(attendanceCompletion.pendingObras.length,"obra","obras")} com ponto pendente
          </p>
          {attendanceCompletion.pendingObras.map(o => (
            <StandardButton variant="secondary" key={o.obraId} onClick={() => setFilterObra(o.obraId)}
              className="obra-attendance__pending-item"
              data-active={filterObra === o.obraId}
              aria-pressed={filterObra === o.obraId}>
              <span className="obra-attendance__pending-marker" aria-hidden="true"/>
              <span className="obra-attendance__pending-name">{o.obraName}</span>
              <span className="obra-attendance__pending-count">{o.missingCount} sem ponto</span>
            </StandardButton>
          ))}
        </section>
        </TaskDisclosure>
      )}

      {/* No celular a conferência fica recolhida, para Presente, Meio dia e Falta subirem. */}
      {dailyCheckPending && <TaskDisclosure enabled={isMobile} summary={diaCompleto?"Conferência da equipe pendente":"Conferência da equipe de hoje"}>
        <div className="obra-attendance__daily-check" ref={conferenciaRef} tabIndex={-1}>
          <div>
            <p className="obra-attendance__daily-check-title">{diaCompleto?"Tudo lançado. Falta confirmar a equipe.":"Conferência rápida da equipe"}</p>
            <p>{diaCompleto?"Depois disso você lança horas e jornada."
              :"O primeiro ponto já confirma a equipe. Use o botão só se hoje não houver lançamentos."}</p>
          </div>
          {/* Grava só a conferência do dia (nenhum ponto): ninguém entrou, saiu ou mudou de obra. */}
          <Btn v="secondary" size="sm" {...envio("equipe")} onClick={confirmTeamWithoutChanges}>Confirmar equipe sem mudanças</Btn>
        </div>
      </TaskDisclosure>}

      {filterObra === "all" && <TaskDisclosure summary={obrasParaFinalizar.length ? `Finalizar o ponto (${contar(obrasParaFinalizar.length,"obra completa","obras completas")})` : "Marcar todos ou finalizar"}>
        <p className="obra-attendance__helper">
          Aqui cada ponto vai para a obra de lotação. Para quem foi emprestado, marcar todos ou finalizar, selecione a obra.
        </p>
        {obrasParaFinalizar.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Ponto completo:</span>
          {obrasParaFinalizar.map(o => <Btn key={o.obraId} v="secondary" size="sm" onClick={() => setFilterObra(o.obraId)}>Abrir {o.obraName} para finalizar</Btn>)}
        </div>}
      </TaskDisclosure>}

      {selectedObra && (
        <div className="obra-attendance__lock-state" data-locked={selectedObraLocked}>
          <div className="obra-attendance__lock-copy">
            <Ic n={selectedObraLocked ? "lock" : "check"} s={13} color={selectedObraLocked ? C.red : C.green} />
            <span>
              {selectedObraLocked ? "Ponto finalizado e bloqueado" : "Ponto aberto para edição"}
            </span>
          </div>
          {selectedObraLocked ? (
            <Btn v="secondary" size="sm" onClick={() => setUnlockModal({ obraId: selectedObra.id, date: selDate, employee: null })}><Ic n="mail" /> Solicitar permissão</Btn>
          ) : (
            <Btn size="sm" {...envio("finalizar",laborGroup!=='all')} onClick={finalizeObraAttendance}><Ic n="lock" /> Finalizar ponto</Btn>
          )}
        </div>
      )}

      {/* Resumo do dia: uma linha no celular, para a lista começar logo; faixa no computador. */}
      {isMobile ? <p role="group" aria-label="Resumo do ponto" className="text-sm">{resumo.map(([label, n], i) => <Fragment key={label}>{i > 0 && " · "}{i === 1 && n ? <RecordAction className="underline" {...filtroFaltam}>{label} {n}</RecordAction> : `${label} ${n}`}</Fragment>)}</p> : <div role="group" className="mrc-kpi-strip mrc-kpi-strip--summary" aria-label="Resumo do ponto">
        {resumo.map(([label, n, tone], i) => {
          const filtra = i === 1 && n > 0, Item = filtra ? StandardButton : "div";
          return <Item key={label} className={filtra ? "mrc-kpi__action" : "mrc-kpi-strip__item"} data-tone={n ? tone : undefined} {...(filtra ? {...filtroFaltam, variant: "quiet"} : {})}>
            <span className="mrc-kpi__label">{label}</span>
            <strong className="mrc-kpi__value">{n}</strong>
          </Item>;
        })}
      </div>}

      {filterObra !== "all" && list.length > 0 && <TaskDisclosure enabled={isMobile} summary="Ações em lote">
      <ScopeNote title={isMobile?"Alcance do lote":"Ações em lote"}>Valem para {contar(list.length,"funcionário","funcionários")} da obra e do grupo, mesmo com busca ou paginação.</ScopeNote>
      <div className="obra-attendance__bulk">
        <Btn v="secondary" size="sm" {...envio("lote",!selectedObraCanEdit)} onClick={() => markAll("P")}><Ic n="check" /> Todos presentes</Btn>
        <RecordMore label="Mais ações do lote"><Btn v="destructive" size="sm" {...envio("lote",!selectedObraCanEdit)} onClick={()=>markAll("F")}><Ic n="x" /> Todos com falta</Btn></RecordMore>
      </div>
      </TaskDisclosure>}

      {list.length === 0 ? <EmptyState title="Nenhum funcionário ativo nesta seleção" description="Confira a data, a obra e o grupo, ou a lotação em Equipes."
        action={podeMovimentarEquipe&&onTab&&<Btn v="secondary" onClick={()=>onTab("equipe")}>Abrir Equipes</Btn>}/>
        : attendancePage.rows.length ? (attendancePage.pageCount > 1 || attendanceSearch) && <RecordListPagination pagination={attendancePage} label="funcionários no ponto"/>
        : <EmptyState title="Nenhum funcionário com esta busca" action={<Btn v="secondary" onClick={()=>setAttendanceSearch("")}>Limpar busca</Btn>}/>}

      {!isMobile&&list.length>0&&<p className="obra-attendance__helper">Teclado: com um cartão em foco, P, M e F marcam a situação.</p>}
      <div className="obra-attendance__employees">
      {attendancePage.rows.map(e => {
        const att = getAtt(data, e.id, selDate);
        const status = att?.status;
        const ot = Number(att?.ot || 0);
        const note = att?.note || "";
        const roleDoDia = att?.role || "";
        const timekeeping=calculateTimekeeping({
          entrada:att?.entrada,
          intervaloSaida:att?.intervaloSaida,
          intervaloRetorno:att?.intervaloRetorno,
          saida:att?.saida,
          pontoReview:att?.pontoReview,
          jornadaInicio:e.workStart || data.config?.payrollWorkStart || "07:00",
        });
        const obraIdPonto=obraDoPonto(e);
        const falha=falhasPonto[`${e.id}::${selDate}`];
        const cardLocked = isAttendanceLocked(data, obraIdPonto, selDate) && !canEditAttendance(data, obraIdPonto, selDate, currentUser?.id);
        const motivoId = `ponto-conferir-${e.id}`;
        const extra = {v:"secondary",size:"sm",disabled:dailyCheckPending,"aria-describedby":dailyCheckPending?motivoId:undefined};
        // Jornada e hora extra só existem em dia trabalhado.
        const semPresenca = !["P","M"].includes(status);
        const extraTempo = semPresenca ? {...extra,disabled:true,"aria-describedby":motivoId} : extra;
        const botoesTempo = <>
          <Btn {...extraTempo} onClick={() => openTimekeeping(e)}><Ic n="calendar" /> Jornada</Btn>
          <Btn {...extraTempo} onClick={() => { if (requireUnlocked(e)) return; setOtModal(e.id); setOtHours(String(ot)); setOtErro(""); }}><Ic n="clock" /> Hora extra</Btn>
        </>;
        // Liberados, ficam à vista no cartão; bloqueados, no menu com o motivo.
        const tempoNoCartao = !cardLocked && !semPresenca && !dailyCheckPending;
        const marcarPorTecla = event => {
          const st = event.key.toUpperCase();
          if (event.repeat||event.ctrlKey||event.altKey||event.metaKey||!["P","M","F"].includes(st)||st===status||(status&&!["P","M","F"].includes(status))) return;
          event.preventDefault();
          void setAtt(e.id, st);
        };
        const statusChoices=[["P","check","Presente"],["M","half","Meio dia"],["F","x","Falta"],["FE","calendar","Férias"],["AT","file","Atestado"],["FG","clock","Folga"]];
        const statusButton=([st,icon,label])=><RecordAction key={st} type="button" disabled={salvandoPonto[e.id]||enviando==="lote"} onClick={()=>setAtt(e.id,st)} className="obra-attendance-card__status" data-tone={st} data-selected={status===st} aria-pressed={status===st} title={st.length===1?`Tecla ${st}`:undefined}><Ic n={icon} s={14}/> {label}</RecordAction>;

        return (
          <article key={e.id} className="obra-attendance-card" data-status={status||"empty"} data-locked={cardLocked} aria-busy={salvandoPonto[e.id]||undefined}>
            <header className="obra-attendance-card__header">
              <div className="obra-attendance-card__identity">
                <RecordAction className="obra-attendance-card__name" title="Abrir ficha do funcionário" onClick={()=>{if(!['admin','rh'].includes(currentUser?.role)){gerarFichaFuncionarioPDF(data,e,showToast);return;}sessionContext.setItem('arcd_editar_funcionario',e.id);if(navigateEmployee)navigateEmployee('equipe',{obraId:filterObra==='all'?'':filterObra});else onTab?.('equipe');}}>{e.name}</RecordAction>
                <p className="obra-attendance-card__meta">{salvandoPonto[e.id] ? <span role="status">Salvando…</span> : <>{obraName(e.obra)}{(roleDoDia || e.role) ? ` · ${roleDoDia || e.role}` : ""}{roleDoDia && roleDoDia !== e.role ? " (hoje)" : ""}</>}</p>
              <div className="flex flex-wrap">
                {cardLocked && <Badge color={C.red}><Ic n="lock" s={10} /> Bloqueado</Badge>}
                {["FE","AT","FG"].includes(status)&&<Badge color={C.blue}>{ATTENDANCE_STATUS_LABEL[status]}</Badge>}
                {isJustifiedAbsence(att)&&<Badge color={C.blue}>Falta justificada</Badge>}
              </div>
              </div>
              {/* Tudo o que é raro no dia a dia fica num menu só, na linha do nome, sem competir com a presença. */}
              {!cardLocked && <RecordMore label={`Férias e mais ações de ${e.name}`} text="Férias e mais" className="shrink-0">
                <div className="obra-attendance-card__statuses" role="group" aria-label={`Outras situações de ${e.name}`}>{statusChoices.slice(3).map(statusButton)}</div>
                {dailyCheckPending&&<>
                  <p id={motivoId} className="max-w-64 px-2 text-xs text-muted-foreground">Confirme a equipe de hoje para liberar jornada, hora extra, observação e função do dia.</p>
                  <Btn v="quiet" size="sm" onClick={()=>{const recolhida=conferenciaRef.current?.closest("details");if(recolhida)recolhida.open=true;conferenciaRef.current?.scrollIntoView?.({block:"center"});conferenciaRef.current?.focus({preventScroll:true});}}>Ir para a conferência</Btn>
                </>}
                {semPresenca&&!dailyCheckPending&&<p id={motivoId} className="max-w-64 px-2 text-xs text-muted-foreground">Marque Presente ou Meio dia para liberar jornada e hora extra.</p>}
                {!tempoNoCartao && botoesTempo}
                {status==="F"&&["admin","rh"].includes(currentUser?.role)&&<Btn {...extra} onClick={() => { if (requireUnlocked(e)) return; setJustifyModal(e); }}><Ic n="edit" /> {isJustifiedAbsence(att)?"Rever justificativa":"Justificar falta"}</Btn>}
                <Btn {...extra} onClick={() => { if (requireUnlocked(e)) return; setNoteModal(e.id); setNoteText(note); }}><Ic n="edit" /> Observação</Btn>
                <Btn {...extra} onClick={() => { if (requireUnlocked(e)) return; setRoleModal(e.id); setRoleText(roleDoDia || e.role || ""); }}><Ic n="edit" /> Função do dia</Btn>
                {podeMovimentarEquipe && <>
                  <Btn v="secondary" size="sm" onClick={() => setMovementModal({ emp: e, mode: "transfer" })}>Transferir</Btn>
                  <Btn v="destructive" size="sm" onClick={() => setMovementModal({ emp: e, mode: "dismiss" })}>Desligar</Btn>
                </>}
              </RecordMore>}
            </header>
            <div className="mb-2 flex flex-wrap items-center gap-2 empty:hidden">
              {timekeeping.valid&&!timekeeping.empty&&<Badge color={C.blue}>{formatMinutes(timekeeping.workedMinutes)}</Badge>}
              {timekeeping.valid&&timekeeping.delayMinutes>0&&<Badge color={C.orange}>{timekeeping.delayMinutes} min atraso</Badge>}
              {ot > 0 && <Badge color={C.purple}>{String(ot).replace(".", ",")}h extra</Badge>}
              {tempoNoCartao && botoesTempo}
            </div>

            {falha && <Alert variant="destructive" className="mb-2 flex flex-wrap items-center gap-2 text-sm">
              <span>O ponto não foi salvo. {falha.motivo}</span>
              <Btn v="secondary" size="sm" ariaLabel={`Tentar de novo o ponto de ${e.name}`} onClick={() => repetirSituacao(e, falha)}>Tentar de novo</Btn>
            </Alert>}

            {note && <p className="obra-attendance-card__note">“{note}”</p>}
            {isJustifiedAbsence(att) && <p className="obra-attendance-card__note">Motivo da falta: {att.faltaMotivo}</p>}

            {cardLocked ? (
              <Btn v="secondary" size="sm" full onClick={() => setUnlockModal({ obraId: obraIdPonto, date: selDate, employee: e })}><Ic n="mail" /> Solicitar permissão</Btn>
            ) : (
              /* Ação principal: presença. Três botões grandes e claros. */
              <div className="obra-attendance-card__statuses" role="group" aria-label={`Ponto de ${e.name}`} onKeyDown={marcarPorTecla}>
                {statusChoices.slice(0,3).map(statusButton)}
              </div>
            )}
          </article>
        );
      })}
      </div>

      {movementModal && <WorkerMovementModal data={data} showToast={showToast} employee={movementModal.emp} initialMode={movementModal.mode} onClose={() => setMovementModal(null)} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchCommand} />}
      {unlockModal && <UnlockRequestModal currentUser={currentUser} onTab={onTab} data={data} dispatchAttendanceCommand={dispatchAttendanceCommand} showToast={showToast} obraId={unlockModal.obraId} date={unlockModal.date} employee={unlockModal.employee} onClose={() => setUnlockModal(null)} />}

      {certificate&&<AttendanceCertificateDialog {...certificate} onClose={()=>setCertificate(null)}
        onSave={()=>setAtt(certificate.employee.id,"AT",certificate.obraId)}/>}
      {justifyModal && <FaltaJustificadaDialog employee={justifyModal} date={selDate} record={getAtt(data,justifyModal.id,selDate)}
        onClose={()=>setJustifyModal(null)} onSave={patch=>requireDailyCheck()?false:persistAttendanceRecord({
          employee:justifyModal,record:{...getAtt(data,justifyModal.id,selDate),...patch},selectedObraId:obraDoPonto(justifyModal),
          confirmDailyCheck:selDate===today(),successMessage:patch.faltaJustificada?"Falta justificada.":"Justificativa removida.",
        })}/>}
      {noteModal && (
        <Modal title="Observação" guardEdits={!enviando} onClose={fecharLivre(setNoteModal)}>
          <Inp label="Observação" value={noteText} onChange={setNoteText} multiline />
          {rodape(setNoteModal,saveNote)}
        </Modal>
      )}

      {roleModal && (
        <Modal title="Função do dia" guardEdits={!enviando} onClose={fecharLivre(setRoleModal)}>
          <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: -4, marginBottom: "var(--arcd-space-2)" }}>
            Use quando o trabalhador exerceu, NESTE dia, uma função diferente da cadastrada
            (ex.: pedreiro que ajudou como azulejista). Não muda o cadastro do funcionário,
            só este dia.
          </p>
          <Inp label="Função nesta data" value={roleText} onChange={setRoleText} placeholder="Ex.: Azulejista" />
          {rodape(setRoleModal,saveRole)}
        </Modal>
      )}

      {otModal && (
        <Modal title="Horas extras" guardEdits={!enviando} onClose={fecharLivre(setOtModal)}>
          <Inp label="Quantidade de horas" type="number" error={otErro} value={otHours} onChange={v => { setOtHours(v); setOtErro(""); }} />
          {rodape(setOtModal,saveOT,"Registrar")}
        </Modal>
      )}

      {timeModal && (
        <Modal title="Jornada do dia" guardEdits={!enviando} onClose={fecharLivre(setTimeModal)}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
            <Inp label="Entrada" type="time" value={timeForm.entrada} onChange={v=>setTimeForm(f=>({...f,entrada:v}))}/>
            <Inp label="Saída para intervalo" type="time" value={timeForm.intervaloSaida} onChange={v=>setTimeForm(f=>({...f,intervaloSaida:v}))}/>
            <Inp label="Retorno do intervalo" type="time" value={timeForm.intervaloRetorno} onChange={v=>setTimeForm(f=>({...f,intervaloRetorno:v}))}/>
            <Inp label="Saída" type="time" value={timeForm.saida} onChange={v=>setTimeForm(f=>({...f,saida:v}))}/>
          </div>
          <div style={{marginTop:"var(--arcd-space-3)",padding:"var(--arcd-space-2)",border:`var(--arcd-border-width) solid ${timekeepingPreview?.valid?"var(--arcd-border-default)":"var(--arcd-danger-text)"}`,borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-muted)"}}>
            {timekeepingPreview?.valid
              ? <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>
                  Total: {formatMinutes(timekeepingPreview.workedMinutes)}
                  {timekeepingPreview.delayMinutes>0?` · atraso de ${timekeepingPreview.delayMinutes} min`:" · sem atraso"}
                </p>
              : <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-danger-text)"}}>{timekeepingPreview?.error}</p>}
          </div>
          {rodape(setTimeModal,saveTimekeeping,"Salvar jornada",!timekeepingPreview?.valid)}
        </Modal>
      )}
    </div>
  );
}

