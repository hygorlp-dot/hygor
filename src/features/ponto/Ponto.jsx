import { Suspense, useEffect, useRef, useState } from "react";
import { arquivarQuinzena, carregarQuinzenaArquivada, restaurarQuinzena } from "../../api";
import { Button as StandardButton } from "../../components/ui/button.jsx";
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
import { ConfirmDialog } from "../../design-system/patterns/ConfirmDialog.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { Select as DesignSystemSelect, SelectControl } from "../../design-system/primitives/Select.jsx";
import { attStatus, buildPermissionEmail, canEditAttendance, employeeRelevantInPeriod, employeeRelevantOnDate, getAtt, getAttendanceCompletionMessage, getObraAttendanceSummary, getPayrollHolidays, getPlanningHolidays, getQ, isAttendanceLocked, isEmployeeEmployedOnDate, prIsWeekdayIso, prParseIso, prUniqueDates } from "../../domains/ponto/attendance-engine";
import { applyAttendanceStatus, applyAttendanceStatusBatch } from "../../domains/ponto/attendance-mutations";
import { ATTENDANCE_STATUSES, ATTENDANCE_STATUS_LABEL, isLeaveStatus, isValidAttendanceStatus } from "../../domains/ponto/attendance-status";
import { AttendanceCertificateDialog } from "../../domains/ponto/components/AttendanceCertificateDialog.jsx";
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
import { Badge, Btn, Ic, Inp, LoadingState, Modal, PageHero, Sel } from "../../legacy/ui.jsx";
import { sessionContext } from "../../lib/session-context.js";
import { gerarFichaFuncionarioPDF } from "../../reports/legacy-standard.js";
import { lazyWithCssRetry as lazy } from "../../lib/lazy-with-css-retry.js";

const ImportarDoREP = lazy(() => import("../../domains/ponto-eletronico/components/ImportarDoREP.jsx").then(module => ({ default: module.ImportarDoREP })));
export const pointOperationId=()=>crypto.randomUUID();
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

  const activeObras = data.obras.filter(o => o.status !== "done");
  const obraName = id => data.obras.find(o => o.id === id)?.name || "-";

  const saveTransfer = async () => {
    if (!newObra) {
      showToast("Selecione a nova obra.", "error");
      return;
    }
    if (!employee.obra) {
      showToast("Este trabalhador não tem obra atual definida. Edite o cadastro dele em Equipes.", "error");
      return;
    }
    if (newObra === employee.obra) {
      showToast("Selecione uma obra diferente da atual.", "error");
      return;
    }
    const obraDestino = data.obras.find(o => o.id === newObra);
    if (!obraDestino) {
      showToast("Obra de destino não encontrada. Atualize a página.", "error");
      return;
    }

    const to = obraName(newObra);
    const saved=await dispatchCommand(atual=>{
      const vigente=(atual.employees||[]).find(item=>item.id===employee.id);
      return {
        type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
        idempotencyKey:`funcionario-transferir-${employee.id}-${uid()}`,
        expectedVersion:Number(employee.version||0),
        payload:{employee:{
          ...vigente,
          obra:newObra,
          lastObra:vigente?.obra||vigente?.lastObra||"",
          obraHistory:[...(vigente?.obraHistory||[]),{
            date:today(),fromObraId:vigente?.obra||"",toObraId:newObra,
          }],
          active:true,
          endDate:"",
          terminationReason:"",
        }},
      };
    });
    if(!saved?.ok){showToast(saved?.reason||"A transferência não foi confirmada pelo servidor.","error");return;}
    const checked=await dispatchAttendanceCommand({
      action:"attendance-daily-check",operationId:pointOperationId(),date:today(),
    });
    if(!checked?.ok){showToast(checked?.reason||"A transferência foi salva, mas a conferência diária não foi confirmada.","error");return;}
    showToast(`${employee.name} transferido para ${to}.`);
    onClose();
  };

  const saveDismissal = async () => {
    if (!endDate) {
      showToast("Informe a data de término.", "error");
      return;
    }

    if(endDate<employee.startDate){showToast("O último dia não pode anteceder a admissão.","error");return;}
    const scheduled=endDate>today();
    const saved=await dispatchCommand(atual=>{
      const vigente=(atual.employees||[]).find(item=>item.id===employee.id);
      return {
        type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
        idempotencyKey:`funcionario-demitir-${employee.id}-${uid()}`,
        expectedVersion:Number(employee.version||0),
        payload:{employee:{
          ...vigente,
          active:scheduled,
          status:scheduled?"desligamento_agendado":"desligado",
          endDate,
          terminationReason:reason||"Demitido",
          lastObra:vigente?.obra||vigente?.lastObra||"",
        }},
      };
    },{isolateEquipmentFailure:true});
    if(!saved?.ok){showToast(saved?.reason||"A demissão não foi confirmada pelo servidor.","error");return;}
    const checked=await dispatchAttendanceCommand({
      action:"attendance-daily-check",operationId:pointOperationId(),date:today(),
    });
    if(!checked?.ok){showToast(checked?.reason||"A demissão foi salva, mas a conferência diária não foi confirmada.","error");return;}
    showToast(scheduled?`Desligamento agendado. Último dia trabalhado: ${fmtDateFull(endDate)}.`:`${employee.name} desligado. Último dia trabalhado: ${fmtDateFull(endDate)}.`);
    onClose();
  };

  const enviar = async () => {
    if (saving) return;
    setSaving(true);
    try { await (mode === "transfer" ? saveTransfer() : saveDismissal()); } finally { setSaving(false); }
  };

  return (
    <Modal title={mode === "transfer" ? "Transferir trabalhador" : "Registrar desligamento"} guardEdits={!saving} onClose={() => { if (!saving) onClose(); }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderLeft: `var(--arcd-border-width) solid ${mode === "transfer" ? "var(--arcd-action-primary)" : "var(--arcd-danger-text)"}`, padding: "var(--arcd-space-3)" }}>
          <p style={{ fontFamily:"var(--arcd-font-sans)", fontWeight:"var(--arcd-font-weight-semibold)", fontSize: "var(--arcd-type-section-title)" }}>{employee.name}</p>
          <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Obra atual: {obraName(employee.obra)}{employee.role ? `  ${employee.role}` : ""}</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-2)" }}>
          <Btn v={mode === "transfer" ? "warning" : "ghost"} disabled={saving} onClick={() => setMode("transfer")} full>Transferir</Btn>
          <Btn v={mode === "dismiss" ? "danger" : "ghost"} disabled={saving} onClick={() => setMode("dismiss")} full>Desligar</Btn>
        </div>
        {mode === "transfer" ? (
          <Sel label="Nova obra *" value={newObra} onChange={setNewObra} options={[{ v: "", l: "Selecione" }, ...activeObras.filter(o => o.id !== employee.obra).map(o => ({ v: o.id, l: o.name }))]} />
        ) : (
          <>
            <Inp label="Último dia trabalhado *" type="date" value={endDate} onChange={setEndDate} />
            <Inp label="Motivo" value={reason} onChange={setReason} />
          </>
        )}
        <div style={{ display: "flex", gap: "var(--arcd-space-2)" }}>
          <Btn v="secondary" disabled={saving} onClick={onClose} full>Cancelar</Btn>
          <Btn v={mode === "transfer" ? "warning" : "danger"} loading={saving} onClick={enviar} full>
            <Ic n="check" /> {mode === "transfer" ? "Confirmar transferência" : "Confirmar desligamento"}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}

export function UnlockRequestModal({ data, dispatchAttendanceCommand, showToast, obraId, date, employee, onClose, currentUser = null, onTab }) {
  const [reason, setReason] = useState("");
  const obra = (data.obras || []).find(o => o.id === obraId);
  const obraName = obra?.name || "-";
  const { email: approverEmail, source: approverSource } = resolveApproverEmail(data);
  const canOpenSettings = Boolean(onTab) && podeAcessarAba(currentUser, "config");

  const sendRequest = async () => {
    if (!reason.trim()) {
      showToast("Informe o motivo da solicitação.", "error");
      return;
    }

    const requestId = pointOperationId();
    const approvalLink = `${window.location.origin}${window.location.pathname}?approve_unlock=${encodeURIComponent(requestId)}`;
    const result=await dispatchAttendanceCommand({
      action:"attendance-unlock-request",operationId:requestId,requestId,obraId,date,
      employeeId:employee?.id||"",reason,
    });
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
    <Modal title="Solicitar permissão" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
        <div style={{ background: "var(--arcd-surface-card)", border: "var(--arcd-border-width) solid var(--arcd-border-default)", borderLeft: "var(--arcd-border-width) solid var(--arcd-action-primary)", padding: "var(--arcd-space-3)" }}>
          <p style={{ fontFamily:"var(--arcd-font-sans)", fontWeight:"var(--arcd-font-weight-semibold)", fontSize: "var(--arcd-type-section-title)" }}>{obraName}</p>
          <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Data bloqueada: {fmtDateFull(date)}</p>
          {employee?.name && <p style={{ color: "var(--arcd-text-secondary)", fontSize: "var(--arcd-type-body)" }}>Trabalhador: {employee.name}</p>}
          {approverEmail && <p style={{ color: "var(--arcd-text-muted)", fontSize: "var(--arcd-type-body)", marginTop: "var(--arcd-space-1)" }}>
            A solicitação será enviada para {approverEmail}{approverSource === "admin" ? " (administrador cadastrado, porque o e-mail aprovador não foi configurado)" : ""}.
          </p>}
        </div>
        {!approverEmail && <div role="status" className="flex flex-col items-start gap-2">
          <ScopeNote title="Sem envio de e-mail">
            o pedido fica registrado no sistema e o administrador verá o pedido em Ajustes › Liberações do ponto. Nenhum e-mail será preparado.
          </ScopeNote>
          {canOpenSettings && <Btn v="secondary" onClick={() => { onClose(); onTab("config"); }}><Ic n="sliders" /> Configurar e-mail aprovador</Btn>}
        </div>}
        <Inp label="Motivo da alteração *" value={reason} onChange={setReason} multiline placeholder="Ex.: ponto lançado errado, funcionário em obra diferente, ajuste solicitado pelo responsável..." />
        <div style={{ display: "flex", gap: "var(--arcd-space-2)" }}>
          <Btn v="secondary" onClick={onClose} full>Cancelar</Btn>
          <Btn v="primary" onClick={sendRequest} full><Ic n="mail" /> Enviar solicitação</Btn>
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
  const pendingCellsRef=useRef(new Map());
  const [,setPendingCellsRevision]=useState(0);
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

  const salvarCelula=async(emp,date,patch)=>{
    if(bloqueadoPorArquivo())return;
    const anterior=attendanceFor(emp.id,date)||{status:null,ot:0,note:"",obraId:""};
    const novo={...anterior,...patch};
    const obraId=obraDoRegistro(emp,date,novo,patch.obraId);
    if(obraId&&!canEditAttendance(data,obraId,date,currentUser?.id)){
      showToast(`O ponto de ${obraName(obraId)} em ${fmtDateFull(date)} está bloqueado. Libere-o em Ponto por obra.`,"error");return;
    }
    const operationId=pointOperationId();
    const patches=[{employeeId:emp.id,date,record:{...novo,obraId}}];
    markPending(operationId,patches);
    const result=await dispatchAttendanceCommand({
      action:"attendance-upsert",operationId,employeeId:emp.id,date,
      selectedObraId:patch.obraId||obraId,
      record:{...novo,obraId},
    });
    clearPending(operationId,patches);
    if(!result?.ok)showToast(result?.reason||"O ponto não foi salvo.","error");
    return Boolean(result?.ok);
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
  const situacaoDoMenu=menu&&(attendanceFor(menu.employee.id,menu.date)?.status||null);
  const diasTexto=n=>n.toLocaleString("pt-BR",{maximumFractionDigits:1});
  const larguraNome=isMobile?128:220,larguraDias=isMobile?48:64;

  // Sem preenchimento automático de presença: cada dia é marcado manualmente,
  // no menu da própria célula - evita presença lançada sem verificação real.
  const periodo=`${fmtDateFull(diasCiclo[0])} a ${fmtDateFull(diasCiclo[diasCiclo.length-1])}`;
  const rotuloCurto=st=>st==="M"?"½":isValidAttendanceStatus(st)?st:"·";
  const salvandoCorrecao=correcaoAtestado&&pendingCellsRef.current.has(cellKeyFor(correcaoAtestado.employee.id,correcaoAtestado.date));
  return <div className="anim ponto-geral" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
    <PageHero
      title="Gestão do ponto"
      description={`${periodo} · ${filterObra==="all"?"Todas as obras":obraName(filterObra)} · ${contar(employees.length,"funcionário","funcionários")}`}
    />
    <LaborAreaTabs value={laborGroup} onChange={setLaborGroup}/>

    <div className="ponto-geral-controls">
      <FilterBar layout="grid" label="Filtros da gestão do ponto" className="ponto-geral-filters">
        <Sel label="Ciclo" value={q} onChange={setQ} options={[{v:"1",l:"1ª quinzena · 06 a 20"},{v:"2",l:"2ª quinzena · 21 a 05"}]}/>
        <Sel label="Mês" value={String(month)} onChange={v=>setMonth(Number(v))} options={MONTHS.map((m,i)=>({v:String(i),l:m}))}/>
        <Inp label="Ano" type="number" value={year} onChange={v=>setYear(Number(v)||agora.getFullYear())}/>
        <Sel label="Obra" value={filterObra} onChange={setFilterObra} options={[{v:"all",l:"Todas as obras"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
        <Inp label="Buscar funcionário" value={busca} onChange={setBusca} placeholder="Nome, cargo ou obra..."/>
      </FilterBar>
      {!arqMeta&&["admin","rh"].includes(currentUser?.role)&&<Suspense fallback={<LoadingState label="importação de ponto"/>}><ImportarDoREP data={data} employees={employees} days={days}
        getRecord={attendanceFor} canEdit={(obraId,date)=>canEditAttendance(data,obraId,date,currentUser?.id)} obraName={obraName}
        dispatchAttendanceCommand={dispatchAttendanceCommand} newOperationId={pointOperationId} showToast={showToast}/></Suspense>}
    </div>
    <AttendancePayMode data={data} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast} onTab={onTab}/>

    {arqMeta ? (
      <div className="ponto-geral-archive" style={{background:"color-mix(in srgb, var(--arcd-action-primary) 6%, transparent)",border:"var(--arcd-border-width) solid var(--arcd-action-primary)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
        <div>
          <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-body)",color:"var(--arcd-action-primary)",display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}><Ic n="lock"/> Quinzena finalizada e arquivada</p>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
            {contar(arqMeta.totalLancamentos,"lançamento","lançamentos")} de {contar(arqMeta.funcionarios,"funcionário","funcionários")} · arquivada por {arqMeta.archivedBy?.nome||"-"} em {fmtDateFull(String(arqMeta.archivedAt||"").slice(0,10))}. Edição bloqueada.
          </p>
        </div>
        {podeArquivar&&<div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap"}}>
          <Btn v="secondary" size="sm" onClick={verArquivo} disabled={arqBusy}><Ic n="calendar"/> Ver arquivo</Btn>
          {currentUser?.role==="admin"&&<Btn v="secondary" size="sm" onClick={restaurarArquivo} disabled={arqBusy}><Ic n="unlock"/> Restaurar</Btn>}
        </div>}
      </div>
    ) : podeArquivar ? (
      <div className="ponto-geral-archive" style={{background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
          {quinzenaEncerrada
            ? "Após conferir e pagar a folha, selecione Todos e Todas as obras para arquivar e bloquear a edição da quinzena."
            : "A quinzena ainda está em andamento. Finalize somente após o último dia do ciclo e o pagamento da folha."}
        </p>
        <Btn v="secondary" size="sm" onClick={finalizarQuinzena} aria-label="Finalizar e arquivar quinzena" disabled={arqBusy||!quinzenaEncerrada||laborGroup!=='all'||filterObra!=='all'}
          title={laborGroup!=='all'||filterObra!=='all'?'Selecione Todos e Todas as obras':quinzenaEncerrada?"":"Disponível após o fim da quinzena"}>
          <Ic n="lock"/> {arqBusy?"Arquivando...":"Finalizar e arquivar quinzena"}
        </Btn>
      </div>
    ) : null}

    <div className="ponto-feriados-ciclo" aria-label="Feriados do ciclo">
      <strong>Feriados do ciclo</strong>
      {feriadosDoCiclo.length ? feriadosDoCiclo.map(date=><span key={date}>{diaLabel(date)} · {nomesFeriados.get(date)||"Feriado"}{!prIsWeekdayIso(date)?` (${semana(date)})`:""}</span>) : <span>Nenhum feriado neste ciclo.</span>}
    </div>

    {employees.length ? <><div className="ponto-geral-legend">
      <span className="ponto-legend-title">Selecione a célula para escolher a situação</span>
      {ATTENDANCE_STATUSES.map(st=><span className="ponto-legend-chip" key={st}><span aria-hidden="true" data-record-status-tone={tomStatus(st)}/>{isLeaveStatus(st)?`${st} · `:""}{ATTENDANCE_STATUS_LABEL[st]}</span>)}
      <span className="ponto-legend-chip"><span aria-hidden="true"/>Sem registro (·)</span>
      <span className="ponto-legend-chip"><span aria-hidden="true" style={{background:"var(--arcd-surface-inverse)"}}/>Feriado</span>
      <span className="ponto-legend-help">A grade vai de segunda a sexta. Para mudar a obra do dia, abra a célula e escolha Trocar obra.</span>
    </div>

    <div className="ponto-geral-table-wrap" role="region" aria-label="Registros de ponto da quinzena" tabIndex={0} style={{overflow:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",background:"var(--arcd-surface-card)",maxHeight:"70vh"}}>
      <table className="arcd-data-table__table ponto-geral-table" data-table-layout="matrix" style={{borderCollapse:"separate",borderSpacing:0,minWidth:Math.max(isMobile?0:900,larguraNome+larguraDias+days.length*64),width:"100%",fontSize:"var(--arcd-type-label)"}}>
        <thead className="arcd-sticky-table-header-cells"><tr>
          <th className="ponto-col-funcionario" style={{left:0,zIndex:7,width:larguraNome,minWidth:larguraNome,background:"var(--arcd-surface-muted)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2) var(--arcd-space-3)",textAlign:"left",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",letterSpacing:"var(--arcd-letter-spacing-body)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>Funcionário</th>
          <th className="ponto-col-total" style={{width:larguraDias,minWidth:larguraDias,background:"var(--arcd-surface-muted)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2) var(--arcd-space-1)",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>Dias</th>
          {days.map(date=>{const feriado=feriados.includes(date);return <th className={`ponto-col-dia${feriado?" ponto-feriado":""}`} key={date} title={feriado?(nomesFeriados.get(date)||"Feriado"):""} style={{minWidth:64,background:feriado?"color-mix(in srgb, var(--arcd-danger-text) 8%, transparent)":"var(--arcd-surface-muted)",color:feriado?"var(--arcd-danger-text)":"var(--arcd-text-primary)",padding:"var(--arcd-space-1)",borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><div style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{diaLabel(date)}</div><div style={{fontSize:"var(--arcd-type-caption)",fontWeight:feriado?600:600,opacity:1}}>{semana(date)}</div>{feriado&&<span className="ponto-feriado-label">Feriado</span>}</th>;})}
        </tr></thead>
        <tbody>{employees.map(emp=>{const equivalentes=days.reduce((s,d)=>{const st=attendanceFor(emp.id,d)?.status;return s+(st==="P"?1:st==="M"?.5:0);},0);return <tr key={emp.id} style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
          <td className="ponto-col-funcionario" style={{position:"sticky",left:0,zIndex:2,background:"var(--arcd-surface-card)",padding:isMobile?"var(--arcd-space-2)":"var(--arcd-space-2) var(--arcd-space-3)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",minWidth:larguraNome}}>
            <RecordAction className="ponto-employee-name" type="button" onClick={()=>{if(!['admin','rh'].includes(currentUser?.role)){gerarFichaFuncionarioPDF(data,emp,showToast);return;}sessionContext.setItem("arcd_editar_funcionario",emp.id);if(navigateEmployee)navigateEmployee('equipe',{year,month,obraId:filterObra==='all'?'':filterObra});else onTab?.("equipe");}} title="Abrir ficha do funcionário">{emp.name}</RecordAction>
            <div className="ponto-employee-role">{emp.active===false&&'Desligado · '}{emp.role||'Funcionário'} · {obraName(emp.obra)}</div>
          </td>
          <td className="ponto-col-total" style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-table)",color:"var(--arcd-action-primary)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",fontFamily:"var(--arcd-font-sans)"}}>{diasTexto(equivalentes)}</td>
          {days.map(date=>{
            const cellKey=cellKeyFor(emp.id,date),pending=pendingCellsRef.current.has(cellKey);
            const att=attendanceFor(emp.id,date),st=att?.status,obraId=obraDoRegistro(emp,date,att),fora=!employeeRelevantOnDate(data,emp,date),feriado=feriados.includes(date);
            const foraDeLotacao=st&&obraId&&obraId!==emp.obra;   // trabalhou em obra diferente da lotação
            const aberto=obraCell===cellKey;
            return <td className={`ponto-dia-cell${feriado?" ponto-feriado":""}`} key={date} style={{padding:"var(--arcd-space-1)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)",background:feriado?"color-mix(in srgb, var(--arcd-danger-text) 2%, transparent)":fora?"var(--arcd-surface-muted)":"var(--arcd-surface-card)",verticalAlign:"top"}}>
              {fora?<div style={{textAlign:"center",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)"}}>—</div>:<>
                {/* O toque só abre o menu; nada é gravado antes da escolha. O atestado já
                    confirmado mantém a correção própria, em diálogo. */}
                <RecordAction layout="cell" onClick={event=>{
                  if(pending||bloqueadoPorArquivo())return;
                  if(st==="AT"){setCorrecaoAtestado({employee:emp,date,status:""});return;}
                  celulaRef.current=event.currentTarget;
                  setMenu({employee:emp,date});
                }}
                  aria-busy={pending}
                  data-record-status-tone={tomStatus(st)}
                  aria-haspopup="dialog"
                  aria-expanded={menu?.employee.id===emp.id&&menu.date===date}
                  title={pending?"Salvando...":ATTENDANCE_STATUS_LABEL[st]||"Sem registro"}>
                  {st?rotuloCurto(st):feriado?"Feriado":rotuloCurto(st)}
                </RecordAction>
                {st==="AT"&&<RecordAction title="Anexar atestado" onClick={()=>openCertificate(emp,date,true)}>Anexar atestado</RecordAction>}
                {/* Obra: a troca fica no menu da célula. Mostra um chip discreto só
                    quando a obra do dia difere da lotação; toque abre a troca. */}
                {aberto ? (
                  <SelectControl autoFocus aria-label="Obra do dia" value={obraId} onChange={e=>{salvarCelula(emp,date,{obraId:e.target.value});setObraCell(null);}} onBlur={()=>setObraCell(null)}
                    className="mt-[var(--arcd-space-half)]">
                    <option value="">Sem obra</option>
                    {(data.obras||[]).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
                  </SelectControl>
                ) : foraDeLotacao ? (
                  <RecordAction layout="cell" data-cell-action="link" data-cell-tone="warning"
                    onClick={()=>setObraCell(cellKey)} title={`Obra do dia: ${obraName(obraId)}`}>
                    {obraName(obraId)}
                  </RecordAction>
                ) : st==="AT" ? (
                  <RecordAction layout="cell" data-cell-action="link" onClick={()=>setObraCell(cellKey)} title="Trocar a obra deste dia">
                    Trocar obra
                  </RecordAction>
                ) : null}
              </>}
            </td>;})}
        </tr>;})}</tbody>
      </table>
    </div></> : <EmptyState title="Nenhum funcionário neste recorte" description="Confira o grupo, o período, a obra e a busca para localizar os registros de ponto."
      action={busca?<Btn v="secondary" onClick={()=>setBusca("")}>Limpar busca</Btn>:onTab&&["admin","rh"].includes(currentUser?.role)&&<Btn v="secondary" onClick={()=>onTab("equipe")}>Abrir Equipes</Btn>}/>}

    {menu&&<Popover open onOpenChange={aberto=>{if(!aberto)setMenu(null);}}>
      <PopoverAnchor virtualRef={celulaRef}/>
      <PopoverContent className="w-56 p-1" aria-label={`Situação de ${menu.employee.name} em ${fmtDateFull(menu.date)}`}
        onEscapeKeyDown={()=>celulaRef.current?.focus()} onCloseAutoFocus={event=>event.preventDefault()}>
        <p className="p-2 text-xs text-muted-foreground">{menu.employee.name} · {fmtDateFull(menu.date)}</p>
        {[...ATTENDANCE_STATUSES,...(situacaoDoMenu?[null]:[])].map(status=><RecordAction key={status||"sem"} layout="row"
          aria-pressed={situacaoDoMenu===status} onClick={()=>escolherSituacao(status)}>
          <span>{ATTENDANCE_STATUS_LABEL[status]||"Sem marcação"}{situacaoDoMenu===status&&<> <Ic n="check" s={14}/></>}</span>
        </RecordAction>)}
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
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-2)"}}>
          Período {fmtDateFull(arqView.meta?.inicio)} a {fmtDateFull(arqView.meta?.fim)} · arquivado por {arqView.meta?.archivedBy?.nome||"-"}. Valores calculados com a diária da época (congelada no arquivo).
        </p>
        <div style={{overflow:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)"}}>
          <table className="arcd-data-table__table" style={{borderCollapse:"collapse",width:"100%"}}>
            <thead><tr style={{background:"var(--arcd-surface-muted)"}}>
              {["Funcionário","P","½","F","HE","Dias","Diária","Custo"].map(h=><th key={h} style={{padding:"var(--arcd-space-2)",textAlign:h==="Funcionário"?"left":"center",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{h}</th>)}
            </tr></thead>
            <tbody>
              {linhas.map(l=><tr key={l.id} style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                <td style={{padding:"var(--arcd-space-2)"}}><b>{l.name}</b><div style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{l.role||"Funcionário"}</div></td>
                <td style={{textAlign:"center",color:"var(--arcd-success-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.p}</td>
                <td style={{textAlign:"center",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.m}</td>
                <td style={{textAlign:"center",color:"var(--arcd-danger-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.f}</td>
                <td style={{textAlign:"center",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{l.he}h</td>
                <td style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)"}}>{diasTexto(l.dias)}</td>
                <td style={{textAlign:"center",color:"var(--arcd-text-secondary)"}}>{fmt(l.dailyRate)}</td>
                <td style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{fmt(l.custo)}</td>
              </tr>)}
            </tbody>
            <tfoot><tr style={{background:"var(--arcd-surface-muted)",borderTop:"2px solid var(--arcd-border-default)"}}>
              <td style={{padding:"var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)"}}>TOTAL · {contar(linhas.length,"funcionário","funcionários")}</td>
              <td colSpan={4}></td>
              <td style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)"}}>{diasTexto(totDias)}</td>
              <td></td>
              <td style={{textAlign:"center",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{fmt(totCusto)}</td>
            </tr></tfoot>
          </table>
        </div>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-2)"}}>Custo em diárias e horas extras, sem VT/VR e adiantamentos — valores congelados no arquivo.</p>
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
  const [noteModal, setNoteModal] = useState(null);
  const [certificate,setCertificate]=useState(null);
  const [noteText, setNoteText] = useState("");
  const [roleModal, setRoleModal] = useState(null);
  const [roleText, setRoleText] = useState("");
  const [otModal, setOtModal] = useState(null);
  const [otHours, setOtHours] = useState("0");
  const [timeModal, setTimeModal] = useState(null);
  const [timeForm, setTimeForm] = useState({
    entrada:"", intervaloSaida:"", intervaloRetorno:"", saida:"",
  });
  const [movementModal, setMovementModal] = useState(null);
  const [faltaLote, setFaltaLote] = useState(false);
  const [unlockModal, setUnlockModal] = useState(null);
  const [salvandoPonto, setSalvandoPonto] = useState({});   // funcionários com a situação em gravação
  const [expandedCard, setExpandedCard] = useState(null);   // card com "mais opções" aberto
  const [attendanceSearch,setAttendanceSearch]=useWorkspaceState('ponto','search','',obraIdFixo);

  const activeEmployees = data.employees.filter(e =>
    e.active !== false && isEmployeeEmployedOnDate(e, today())
  );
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
    const result=await dispatchAttendanceCommand({
      action:"attendance-upsert",operationId:pointOperationId(),
      employeeId:employee.id,date,selectedObraId,record,confirmDailyCheck,
    });
    if(!result?.ok){
      showToast(result?.reason||"A alteração de ponto não foi confirmada pelo servidor.","error");
      return false;
    }
    if(successMessage)showToast(successMessage);
    return true;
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

  const attendancePageSize=isMobile?6:12;
  const attendancePage=useRecordPage('ponto',list.filter(e=>[e.name,e.role].join(' ').toLocaleLowerCase('pt-BR').includes(attendanceSearch.trim().toLocaleLowerCase('pt-BR'))),JSON.stringify([filterObra,selDate,laborGroup,attendanceSearch,attendancePageSize]),obraIdFixo,attendancePageSize);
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
    const result=await dispatchAttendanceCommand({
      action:"attendance-daily-check",operationId:pointOperationId(),date:today(),
    });
    if(!result?.ok){showToast(result?.reason||"A equipe não foi confirmada no servidor.","error");return;}
    showToast("Equipe confirmada sem alterações.");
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

    const result=await dispatchAttendanceCommand({
      action:"attendance-lock",operationId:pointOperationId(),obraId:filterObra,date:selDate,
    });
    if(!result?.ok){showToast(result?.reason||"O ponto não foi finalizado no servidor.","error");return;}
    showToast("Ponto da obra finalizado e bloqueado.");
  };

  const setAtt = async (empId, status, certificateWorkId) => {
    const emp = data.employees.find(e => e.id === empId);
    if (!emp||salvandoPonto[empId]||requireUnlocked(emp)) return false;
    if(status==="AT"&&certificateWorkId===undefined){
      const original=getAtt(data,empId,selDate);
      const obraId=resolveEmployeeAttendanceObraId({data,employee:emp,date:selDate,record:original});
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
      data,
      employeeId:empId,
      date:selDate,
      status,
      obraId:obraDoDia,
      currentDate:today(),
    });
    setSalvandoPonto(atual=>({...atual,[empId]:true}));
    try{
      return await persistAttendanceRecord({
        employee:emp,date:selDate,record:next.attendance?.[empId]?.[selDate],
        selectedObraId:obraDoDia,confirmDailyCheck:selDate===today(),
      });
    }finally{setSalvandoPonto(atual=>({...atual,[empId]:false}));}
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
      showToast("Informe uma quantidade de horas extras entre 0 e 24.", "error");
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
    if (!timekeepingPreview?.valid) {
      showToast(timekeepingPreview?.error || "Confira os horários informados.","error");
      return;
    }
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

  const markAll = async (status, confirmado = false) => {
    if (filterObra === "all") {
      showToast("Selecione uma obra específica para marcar todos.", "error");
      return;
    }
    if (selectedObra && !selectedObraCanEdit) {
      setUnlockModal({ obraId: selectedObra.id, date: selDate, employee: null });
      showToast("Este ponto já foi finalizado. Solicite permissão para alterar.", "warn");
      return;
    }
    if (status === "F" && !confirmado) { setFaltaLote(true); return; }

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
    const result=await dispatchAttendanceCommand({
      action:"attendance-batch-upsert",operationId:pointOperationId(),patches,
      confirmDailyCheck:selDate===today(),
    });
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

  return (
    <div className="anim obra-attendance flex flex-col">
      <PageHero
        title="Ponto por obra"
        description={`${selectedObra?.name || "Todas as obras"} · ${fmtDateFull(selDate)} · ${registeredCount} de ${list.length} lançados`}
      />
      <LaborAreaTabs value={laborGroup} onChange={setLaborGroup}/>
      <AttendancePayMode data={data} currentUser={currentUser} dispatchCommand={dispatchCommand} showToast={showToast} onTab={onTab}/>

      {/* Data e obra lado a lado: a primeira decisão de quem vai lançar. */}
      <div className="obra-attendance__toolbar">
        <Inp label="Data" type="date" value={selDate} onChange={setSelDate} max={today()} />
        {obraIdFixo?<Inp label="Obra" value={data.obras.find(o=>o.id===obraIdFixo)?.name||"Obra atual"} onChange={()=>{}} disabled/>:<Sel label="Obra" value={filterObra} onChange={setFilterObra} options={[{ v: "all", l: "Todas as obras" }, ...data.obras.map(o => ({ v: o.id, l: o.name }))]} />}
      </div>

      {/* Feriado: o ponto do dia não muda o pagamento - a folha paga o
          feriado pela obra do último dia trabalhado antes dele. */}
      {feriadoSelecionado && (
        <div className="obra-attendance__notice" data-tone="info" role="status">
          <Ic n="info" s={14}/>
          <p>{fmtDateFull(selDate)} é feriado. O feriado é pago na folha pela obra em que cada funcionário trabalhou no último dia antes dele; lançar ponto hoje não muda esse pagamento.</p>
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

      {dailyCheckPending && (
        <div className="obra-attendance__daily-check">
          <div>
            <p className="obra-attendance__daily-check-title">Conferência rápida da equipe</p>
            <p>O primeiro ponto confirma a equipe automaticamente. Use esta ação somente quando não houver lançamentos hoje.</p>
          </div>
          <Btn v="quiet" size="sm" onClick={confirmTeamWithoutChanges}>Confirmar equipe sem alterações</Btn>
        </div>
      )}

      {filterObra === "all" && (
        <p className="obra-attendance__helper">
          Aqui cada ponto vai para a obra de lotação. Para quem foi emprestado, marcar todos ou finalizar, selecione a obra.
        </p>
      )}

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
            <Btn size="sm" onClick={finalizeObraAttendance} disabled={laborGroup!=='all'}><Ic n="lock" /> Finalizar ponto</Btn>
          )}
        </div>
      )}

      {/* Resumo do dia: contadores compactos numa faixa única. */}
      <dl className="mrc-kpi-strip mrc-kpi-strip--summary" aria-label="Resumo do ponto">
        {[
          ["Presentes", counts.P],
          ["Sem registro", semReg, "warning"],
          ["Meio dia", counts.M],
          ["Faltas", counts.F, "danger"],
        ].map(([label, n, tone]) => (
          <div key={label} className="mrc-kpi-strip__item" data-tone={n ? tone : undefined}>
            <dt className="mrc-kpi__label">{label}</dt>
            <dd className="mrc-kpi__value">{n}</dd>
          </div>
        ))}
      </dl>

      {filterObra !== "all" && list.length > 0 && <TaskDisclosure enabled={isMobile} summary="Ações em lote">
      <ScopeNote title={isMobile?"Alcance do lote":"Ações em lote"}>Valem para {contar(list.length,"funcionário","funcionários")} da obra e do grupo, mesmo com busca ou paginação.</ScopeNote>
      <div className="obra-attendance__bulk">
        <Btn v="secondary" size="sm" onClick={() => markAll("P")} disabled={!selectedObraCanEdit}><Ic n="check" /> Todos presentes</Btn>
        <RecordMore label="Mais ações do lote"><Btn v="destructive" size="sm" onClick={()=>markAll("F")} disabled={!selectedObraCanEdit}><Ic n="x" /> Todos com falta</Btn></RecordMore>
      </div>
      </TaskDisclosure>}
      <ConfirmDialog open={faltaLote} onOpenChange={setFaltaLote} tone="danger" title="Marcar falta para todos?"
        description={`${contar(list.length,"funcionário","funcionários")} de ${selectedObra?.name || "esta obra"} ficam com falta em ${fmtDateFull(selDate)}.`}
        confirmLabel="Marcar falta" onConfirm={() => { setFaltaLote(false); markAll("F", true); }}/>

      {list.length === 0 ? <EmptyState title="Nenhum funcionário ativo nesta seleção" description="Confira a data, a obra e o grupo, ou a lotação em Equipes."
        action={podeMovimentarEquipe&&onTab&&<Btn v="secondary" onClick={()=>onTab("equipe")}>Abrir Equipes</Btn>}/> : <>
        <Inp label="Pesquisar no ponto" value={attendanceSearch} onChange={setAttendanceSearch} placeholder="Nome ou função"/>
        {attendancePage.rows.length ? <RecordListPagination pagination={attendancePage} label="funcionários no ponto"/>
          : <EmptyState title="Nenhum funcionário com esta busca" action={<Btn v="secondary" onClick={()=>setAttendanceSearch("")}>Limpar busca</Btn>}/>}
      </>}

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
        const cardLocked = isAttendanceLocked(data, obraIdPonto, selDate) && !canEditAttendance(data, obraIdPonto, selDate, currentUser?.id);
        const aberto = expandedCard === e.id;
        const statusChoices=[["P","check","Presente"],["M","half","Meio dia"],["F","x","Falta"],["FE","calendar","Férias"],["AT","file","Atestado"],["FG","clock","Folga"]];
        const statusButton=([st,icon,label])=><RecordAction key={st} type="button" disabled={salvandoPonto[e.id]} onClick={()=>setAtt(e.id,st)} className="obra-attendance-card__status" data-tone={st} data-selected={status===st} aria-pressed={status===st}><Ic n={icon} s={14}/> {label}</RecordAction>;

        return (
          <article key={e.id} className="obra-attendance-card" data-status={status||"empty"} data-locked={cardLocked} aria-busy={salvandoPonto[e.id]||undefined}>
            <header className="obra-attendance-card__header">
              <div className="obra-attendance-card__identity">
                <RecordAction className="obra-attendance-card__name" title="Abrir ficha do funcionário" onClick={()=>{if(!['admin','rh'].includes(currentUser?.role)){gerarFichaFuncionarioPDF(data,e,showToast);return;}sessionContext.setItem('arcd_editar_funcionario',e.id);if(navigateEmployee)navigateEmployee('equipe',{obraId:filterObra==='all'?'':filterObra});else onTab?.('equipe');}}>{e.name}</RecordAction>
                <p className="obra-attendance-card__meta">{obraName(e.obra)}{(roleDoDia || e.role) ? ` · ${roleDoDia || e.role}` : ""}{roleDoDia && roleDoDia !== e.role ? " (hoje)" : ""}</p>
              </div>
              <div className="obra-attendance-card__badges">
                {salvandoPonto[e.id] && <span role="status"><Badge tone="neutral">Salvando…</Badge></span>}
                {cardLocked && <Badge color={C.red}><Ic n="lock" s={10} /> Bloqueado</Badge>}
                {["FE","AT","FG"].includes(status)&&<Badge color={C.blue}>{ATTENDANCE_STATUS_LABEL[status]}</Badge>}
                {timekeeping.valid&&!timekeeping.empty&&<Badge color={C.blue}>{formatMinutes(timekeeping.workedMinutes)}</Badge>}
                {timekeeping.valid&&timekeeping.delayMinutes>0&&<Badge color={C.orange}>{timekeeping.delayMinutes} min atraso</Badge>}
                {ot > 0 && <Badge color={C.purple}>{ot}h extra</Badge>}
              </div>
            </header>

            {note && <p className="obra-attendance-card__note">“{note}”</p>}

            {cardLocked ? (
              <Btn v="secondary" size="sm" full onClick={() => setUnlockModal({ obraId: obraIdPonto, date: selDate, employee: e })}><Ic n="mail" /> Solicitar permissão</Btn>
            ) : (
              <>
                {/* Ação principal: presença. Três botões grandes e claros. */}
                <div className="obra-attendance-card__statuses" role="group" aria-label={`Ponto de ${e.name}`}>
                  {statusChoices.slice(0,3).map(statusButton)}
                </div>

                {/* Ações secundárias recolhidas: raras no dia a dia, não competem
                    com a marcação de presença. */}
                <RecordAction onClick={() => setExpandedCard(aberto ? null : e.id)}
                  type="button"
                  className="obra-attendance-card__more"
                  aria-expanded={aberto}>
                  {aberto ? "Menos opções" : "Mais opções"} <span aria-hidden="true">{aberto ? "▲" : "▼"}</span>
                </RecordAction>
                {aberto && (
                  <div className="obra-attendance-card__details">
                    <div className="obra-attendance-card__statuses" role="group" aria-label={`Outras situações de ${e.name}`}>{statusChoices.slice(3).map(statusButton)}</div>
                    {dailyCheckPending&&<ScopeNote title="Jornada, hora extra, observação e função">confirme a equipe de hoje, na Conferência rápida da equipe, para liberar.</ScopeNote>}
                    <div className="obra-attendance-card__secondary">
                      <Btn v="secondary" size="sm" full onClick={() => openTimekeeping(e)}><Ic n="calendar" /> Jornada</Btn>
                      <Btn v="secondary" size="sm" full onClick={() => { if (requireDailyCheck()) return; if (requireUnlocked(e)) return; setOtModal(e.id); setOtHours(String(ot)); }}><Ic n="clock" /> Hora extra</Btn>
                      <Btn v="secondary" size="sm" full onClick={() => { if (requireDailyCheck()) return; if (requireUnlocked(e)) return; setNoteModal(e.id); setNoteText(note); }}><Ic n="edit" /> Observação</Btn>
                      <Btn v="secondary" size="sm" full onClick={() => { if (requireDailyCheck()) return; if (requireUnlocked(e)) return; setRoleModal(e.id); setRoleText(roleDoDia || e.role || ""); }}><Ic n="edit" /> Função do dia</Btn>
                    </div>
                  </div>
                )}
                {podeMovimentarEquipe && <div className="obra-attendance-card__workforce">
                  <Btn v="secondary" size="sm" full onClick={() => setMovementModal({ emp: e, mode: "transfer" })}>Transferir</Btn>
                  <RecordMore label={`Mais ações de ${e.name}`}><Btn v="destructive" size="sm" onClick={() => setMovementModal({ emp: e, mode: "dismiss" })}>Desligar</Btn></RecordMore>
                </div>}
              </>
            )}
          </article>
        );
      })}
      </div>

      {movementModal && <WorkerMovementModal data={data} showToast={showToast} employee={movementModal.emp} initialMode={movementModal.mode} onClose={() => setMovementModal(null)} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchCommand} />}
      {unlockModal && <UnlockRequestModal currentUser={currentUser} onTab={onTab} data={data} dispatchAttendanceCommand={dispatchAttendanceCommand} showToast={showToast} obraId={unlockModal.obraId} date={unlockModal.date} employee={unlockModal.employee} onClose={() => setUnlockModal(null)} />}

      {certificate&&<AttendanceCertificateDialog {...certificate} onClose={()=>setCertificate(null)}
        onSave={()=>setAtt(certificate.employee.id,"AT",certificate.obraId)}/>}
      {noteModal && (
        <Modal title="Observação" onClose={() => setNoteModal(null)}>
          <Inp label="Observação" value={noteText} onChange={setNoteText} multiline />
          <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-3)" }}>
            <Btn v="secondary" onClick={() => setNoteModal(null)} full>Cancelar</Btn>
            <Btn onClick={saveNote} full><Ic n="check" /> Salvar</Btn>
          </div>
        </Modal>
      )}

      {roleModal && (
        <Modal title="Função do dia" onClose={() => setRoleModal(null)}>
          <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: -4, marginBottom: "var(--arcd-space-2)" }}>
            Use quando o trabalhador exerceu, NESTE dia, uma função diferente da cadastrada
            (ex.: pedreiro que ajudou como azulejista). Não muda o cadastro do funcionário,
            só este dia.
          </p>
          <Inp label="Função nesta data" value={roleText} onChange={setRoleText} placeholder="Ex.: Azulejista" />
          <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-3)" }}>
            <Btn v="secondary" onClick={() => setRoleModal(null)} full>Cancelar</Btn>
            <Btn onClick={saveRole} full><Ic n="check" /> Salvar</Btn>
          </div>
        </Modal>
      )}

      {otModal && (
        <Modal title="Horas extras" onClose={() => setOtModal(null)}>
          <Inp label="Quantidade de horas" type="number" value={otHours} onChange={setOtHours} />
          <div style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-3)" }}>
            <Btn v="secondary" onClick={() => setOtModal(null)} full>Cancelar</Btn>
            <Btn v="primary" onClick={saveOT} full><Ic n="check" /> Registrar</Btn>
          </div>
        </Modal>
      )}

      {timeModal && (
        <Modal title="Jornada do dia" onClose={() => setTimeModal(null)}>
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
          <div style={{display:"flex",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-3)"}}>
            <Btn v="secondary" onClick={()=>setTimeModal(null)} full>Cancelar</Btn>
            <Btn onClick={saveTimekeeping} full><Ic n="check"/> Salvar jornada</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

