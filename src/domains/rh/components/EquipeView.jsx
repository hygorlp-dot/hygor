import {buildEmployeeDirectory,EMPLOYEE_STATUS_LABELS as lifecycleLabel} from '../employee-directory.js';
import {EmployeeDirectory,EmployeeDirectoryDetails} from './EmployeeDirectory.jsx';
import { contar } from "../../../design-system/copy.js";
import {Badge as StatusBadge} from '../../../design-system/primitives/Badge.jsx';
import {sessionContext} from '../../../lib/session-context.js';
import {useRecordPage} from '../../../design-system/data/useRecordPage.js';
import {useWorkspaceState,useWorkspaceScroll} from '../../../navigation/workspace-session.jsx';
import {useWorkflow} from '../../../features/workflow/WorkflowNavigation.jsx';
import {podeAcessarAba} from '../../administracao/abas-acesso.js';
import { PageHeader } from "../../../design-system/patterns/PageHeader";
import { WorkScopeNote, companyScope } from "../../../design-system/patterns/WorkScopeNote.jsx";
import { Input } from "../../../design-system/primitives/Input.jsx";
import { laborArea } from "../labor-area.js";
import WorkScheduleFields from "./WorkScheduleFields.jsx";
import "../../ponto-eletronico/components/conferencia-batidas.css";
// ===================================================================
// EquipeView — tela "Equipes" (cadastro/gestão de funcionários),
// extraída de src/LegacyApp.jsx em 2026-08-20, mesma técnica já usada
// para os módulos anteriores (verbatim, mesma camada de dados, sem
// nova migration/RLS). Ver docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md.
// ===================================================================

import { useEffect, useRef, useState } from "react";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import {Badge, Btn, Ic, Inp, Modal, Sel} from "../../../legacy/ui.jsx";
import {C, TYPO} from "../../../legacy/palette.js";
import {fmt, fmtDate, fmtDateFull, today, uid} from "../../../legacy/format.js";
import {gerarFichaFuncionarioPDF} from "../../../reports/legacy-standard.js";
import { overdue } from "../../seguranca/calculations";
import { WORKER_TRAINING_TYPES } from "../../seguranca/constants";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { buildAdvanceInstallments, isAdvanceActive } from "../advance-commands";
import {avisoCPF,employeeEditDraft} from '../employee-edit-draft.js';
import {formatBrazilianDocument} from '../../data/brazilian-documents';
import './employee-edit.css';
import { employeeLifecycleStatus, needsInitialEmployeeLink } from "../employee-commands";
import { confirmar } from "../../../design-system/confirmacao.js";
import { chaveDaTentativa } from "../../../lib/tentativa.js";

// Estado inicial dos documentos/certificações de cada funcionário: um mapa
// key->{expiresAt} com uma entrada por NR do catálogo (ver
// domains/seguranca/constants.js). Compartilhado como referência inicial
// (nunca mutado in-place; toda edição gera um objeto novo via spread) e
// usado também para preencher NRs que um cadastro antigo ainda não tinha.
const EMPTY_TRAININGS = Object.fromEntries(WORKER_TRAINING_TYPES.map(t => [t.key, { expiresAt: "" }]));

const fmtPhone = value => {
  const v = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (v.length <= 10) return v.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3").replace(/-$/, "");
  return v.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3").replace(/-$/, "");
};

// Mapa Equipe -> Rescisão: o motivo de desligamento registrado em Equipe usa
// um vocabulário próprio (5 opções) que precisa ser traduzido para o
// vocabulário de RESCISSION_TYPES (6 opções) usado em Rescisão, para poder
// ser herdado sem inventar um terceiro vocabulário. "outro" não tem
// equivalente direto e cai no mesmo padrão que Rescisão já usa
// (sem_justa_causa).
const DISMISSAL_TO_RESCISSION_TYPE = {
  demissao_sem_justa_causa: "sem_justa_causa",
  demissao_justa_causa: "justa_causa",
  pedido_demissao: "pedido_demissao",
  termino_contrato: "termino_contrato",
  outro: "sem_justa_causa",
};
const MOTIVOS_DESLIGAMENTO=[
  {v:"demissao_sem_justa_causa",l:"Demissão sem justa causa"},
  {v:"pedido_demissao",l:"Pedido de demissão"},
  {v:"demissao_justa_causa",l:"Demissão por justa causa"},
  {v:"termino_contrato",l:"Término de contrato"},
  {v:"outro",l:"Outro motivo"},
];
// Inverso, para reabrir o desligamento salvo; acordos só existem na Rescisão e caem em "outro".
const motivoDaRescisao=tipo=>Object.keys(DISMISSAL_TO_RESCISSION_TYPE).find(motivo=>DISMISSAL_TO_RESCISSION_TYPE[motivo]===tipo)||"outro";

function Equipe({ data, update, showToast, obraIdFixo="", dispatchCommand, currentUser=null, onTab=null }) {
  const {navigate,intent}=useWorkflow();
  useWorkspaceScroll('equipe',obraIdFixo);
  const { formGrid } = useBreakpoint();
  const podeGerenciarEquipe=["admin","rh"].includes(currentUser?.role);
  const emptyEmp = {
    id: "",
    name: "",
    role: "",
    workArea: "campo",
    cpf: "",
    phone: "",
    pixKey: "",
    pixType: "",
    pixHolder: "",
    dailyRate: "",
    remunerationMode: "daily",
    monthlySalary: "",
    remunerationEffectiveFrom: "",
    vtDaily: "",
    vrDaily: "",
    workdayHours: "8",
    workStart: "07:00",
    overtimeAdditionalPercent: "50",
    obra: "",
    active: true,
    startDate: "",
    endDate: "",
    terminationReason: "",
    lastObra: "",
    examExpiresAt: "",
    trainings: EMPTY_TRAININGS,
  };
  const setTraining = key => value => setForm(f => ({ ...f, trainings: { ...(f.trainings || EMPTY_TRAININGS), [key]: { expiresAt: value } } }));

  const [modal, setModal] = useState(false);
  const [advModal, setAdvModal] = useState(null);
  const [form, setForm] = useState(emptyEmp);
  const [search, setSearch] = useWorkspaceState('equipe','search','',obraIdFixo);
  const [filterObra, setFilterObra] = useWorkspaceState('equipe','work',obraIdFixo||'all',obraIdFixo);
  const [statusFilter, setStatusFilter] = useWorkspaceState('equipe','status','ativo',obraIdFixo);
  const [pendingFilter,setPendingFilter]=useWorkspaceState('equipe','pending','all',obraIdFixo);
  const [modeFilter,setModeFilter]=useWorkspaceState('equipe','mode','all',obraIdFixo);
  const [ordem,setOrdem]=useWorkspaceState('equipe','sort',['name',1],obraIdFixo);
  const [expandedId, setExpandedId] = useWorkspaceState('equipe','selectedEmployee',null,obraIdFixo);
  const [dismissalModal, setDismissalModal] = useState(null);
  const [dismissalForm, setDismissalForm] = useState({ endDate:today(), reason:"demissao_sem_justa_causa", notes:"" });
  const [archiveModal, setArchiveModal] = useState(null);
  const [archiveReason, setArchiveReason] = useState("");
  const [unlinkModal, setUnlinkModal] = useState(null);
  const [advCancelModal, setAdvCancelModal] = useState(null);
  const [advCancelReason, setAdvCancelReason] = useState("");
  const [pendingAction, setPendingAction] = useState("");
  const [formErrors, setFormErrors] = useState({});
  const [savingAdv, setSavingAdv] = useState(false);
  const [savingEmployee,setSavingEmployee]=useState(false);
  const [employeeSaveError,setEmployeeSaveError]=useState('');
  // Erro dos diálogos curtos: um campo por vez, com foco nele.
  const [erro,setErro]=useState({});
  const apontar=(campo,texto)=>{setErro({[campo]:texto});window.setTimeout(()=>{const invalidos=document.querySelectorAll('[role="dialog"] [aria-invalid="true"]');/** @type {HTMLElement|undefined} */(invalidos[invalidos.length-1])?.focus();},0);};
  const nameInputRef = useRef(null);
  // O id nasce com a janela: corrigir e repetir troca só a chave, e o servidor recusa o segundo registro.
  const novoAdiantamento=()=>({id:uid(),amount:"",description:"",date:today(),installmentCount:"1",frequency:"quinzenal",firstDueDate:today()});
  const [advForm, setAdvForm] = useState(novoAdiantamento);

  // Repetir o mesmo cadastro (resposta perdida) reenvia o mesmo id e a mesma chave: não cria outra pessoa.
  const tentativa=useRef(null),novoId=useRef("");
  const openEmployee=employee=>{tentativa.current=null;setForm({...employeeEditDraft(employee),trainings:{...EMPTY_TRAININGS,...(employee.trainings||{})}});setFormErrors({});setEmployeeSaveError('');setModal(true);};
  useEffect(() => {
    const empId = sessionContext.getItem("arcd_editar_funcionario");
    if (!empId) return;
    const employee = (data.employees || []).find(e => e.id === empId);
    sessionContext.removeItem("arcd_editar_funcionario");
    if (!employee) return;
    setStatusFilter(employeeLifecycleStatus(employee, today()));
    openEmployee(employee);
  }, [data.employees]);

  const savedEmployee=data.employees.find(e=>e.id===form.id);
  const savedLifecycle=savedEmployee?employeeLifecycleStatus(savedEmployee,today()):'ativo';
  const pendingAdmission=useRef(null);
  const retryingAdmission=Boolean(pendingAdmission.current);
  const initialAdmission=retryingAdmission||needsInitialEmployeeLink(savedEmployee);
  const closeEmployee=()=>{if(!savingEmployee&&!pendingAdmission.current)setModal(false);};
  const F = key => value => {
    setForm(f => ({ ...f, [key]: value }));
    if(formErrors[key]){setFormErrors(e=>({...e,[key]:""}));setEmployeeSaveError('');}
  };
  const obraName = id => data.obras.find(o => o.id === id)?.name || "-";
  const empAdvances = id => (data.advances||[]).filter(a => a.empId === id)
    .sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));

  const saveEmp = async () => {
    if(savingEmployee)return;
    setEmployeeSaveError('');
    const errors={};
    if (!form.name.trim()) errors.name="Informe o nome completo.";
    if (form.remunerationMode!=="mei"&&!(Number(form.dailyRate)>0)) errors.dailyRate="Informe uma diária positiva para o custeio do ponto.";
    if (form.remunerationMode==="mei"&&!(Number(form.meiMonthlyValue)>0)) errors.meiMonthlyValue="Informe o valor mensal do contrato MEI.";
    if (form.remunerationMode==="mei"&&form.meiCnpj&&String(form.meiCnpj).replace(/\D/g,"").length!==14) errors.meiCnpj="O CNPJ precisa ter 14 dígitos.";
    if (form.remunerationMode==="clt"&&!(Number(form.monthlySalary)>0)) errors.monthlySalary="Informe o salário contratual mensal.";
    if (!form.startDate) errors.startDate="Informe a admissão.";
    if (form.workArea!=="administrativo"&&form.obra===null&&!form.id) errors.obra="Escolha a obra ou “Sem obra”.";
    setFormErrors(errors);
    if (Object.keys(errors).length) {
      setEmployeeSaveError('Confira os campos marcados.');
      window.setTimeout(()=>(document.querySelector('[role="dialog"] [aria-invalid="true"]')||nameInputRef.current)?.focus(),0);
      return;
    }

    const before = data.employees.find(e => e.id === form.id);
    const payload = {
      ...form,
      id: form.id || novoId.current,
      dailyRate: Number(form.dailyRate || 0),
      remunerationMode: ["clt","mei"].includes(form.remunerationMode)?form.remunerationMode:"daily",
      meiMonthlyValue: Number(form.meiMonthlyValue || 0),
      monthlySalary: Number(form.monthlySalary || 0),
      vtDaily: Number(form.vtDaily || 0),
      vrDaily: Number(form.vrDaily || 0),
      workdayHours: Math.max(1, Number(form.workdayHours || 8)),
      workStart: form.workStart || "07:00",
      overtimeAdditionalPercent: Math.max(0, Number(form.overtimeAdditionalPercent ?? 50)),
      examExpiresAt: form.examExpiresAt || "",
      trainings: form.trainings || EMPTY_TRAININGS,
      active: initialAdmission || before?.active !== false,
      workArea:form.workArea==="administrativo"?"administrativo":"campo",
      obra:form.workArea==="administrativo"?"":form.obra,
      status:initialAdmission ? "ativo" : before?.status || "ativo",
      endDate: initialAdmission ? "" : before?.endDate || "",
      terminationReason: initialAdmission ? "" : before?.terminationReason || "",
      remunerationEffectiveFrom: initialAdmission ? form.startDate : form.remunerationEffectiveFrom,
      lastObra: form.lastObra || before?.lastObra || "",
    };

    const chave=chaveDaTentativa(tentativa,`funcionario-salvar-${payload.id}`,payload);
    const unconfirmedAdmission="A admissão ainda não foi confirmada. Use Tentar novamente para conferir o mesmo envio.";
    setSavingEmployee(true);
    try{
      const result=await dispatchCommand(pendingAdmission.current||(atual=>{
        const vigente=(atual.employees||[]).find(item=>item.id===payload.id);
        const command={
          type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
          idempotencyKey:chave,
          expectedVersion:Number(form.version??before?.version??0),
          payload:{employee:{...(vigente||{}),...payload}},
        };
        if(initialAdmission)pendingAdmission.current=command;
        return command;
      }));
      if(!result?.ok){
        const status=Number(result?.status||0);
        const rejectedBeforeSave=["CLOSED_DRE_TRANSACTION_REQUIRED","SESSION_CHANGED"].includes(result?.code);
        if(pendingAdmission.current&&!rejectedBeforeSave&&(status===0||status===429||status>=500)){
          setEmployeeSaveError(unconfirmedAdmission);
          return;
        }
        pendingAdmission.current=null;
        setEmployeeSaveError(result?.reason||result?.error||"O funcionário não foi confirmado pelo servidor.");
        return;
      }
      pendingAdmission.current=null;
      setModal(false);
      setFormErrors({});
      if(initialAdmission){
        setStatusFilter("ativo");
        showToast("Admissão registrada. Funcionário ativo.");
      }else{
        showToast(`Cadastro de ${form.name.trim()} ${form.id?"atualizado":"criado"}.`);
      }
    }catch(error){
      setEmployeeSaveError(pendingAdmission.current
        ? unconfirmedAdmission
        : error?.message||"Falha ao salvar. Seus dados continuam no formulário.");
    }finally{
      setSavingEmployee(false);
    }
  };

  const mudarFuncionario=async(emp,acao,pendente,mudar,falha,opcoes=undefined)=>{
    setPendingAction(pendente);
    const result=await dispatchCommand(atual=>{
      const vigente=(atual.employees||[]).find(item=>item.id===emp.id);
      return {
        type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
        idempotencyKey:`funcionario-${acao}-${emp.id}-${uid()}`,
        expectedVersion:Number(emp.version||0),
        payload:{employee:{...vigente,...mudar(vigente)}},
      };
    },opcoes);
    setPendingAction("");
    if(!result?.ok)showToast(result?.reason||falha,"error");
    return Boolean(result?.ok);
  };

  const archiveEmp = id => {
    const emp = data.employees.find(e => e.id === id);
    if (!emp) return;
    setErro({}); setDismissalModal(emp);
    setDismissalForm(emp.endDate?{endDate:emp.endDate,reason:motivoDaRescisao(emp.terminationType),notes:emp.terminationNotes||""}:{endDate:today(),reason:"demissao_sem_justa_causa",notes:""});
  };

  const confirmDismissal = async () => {
    const emp=dismissalModal;
    if(!emp)return;
    if (!dismissalForm.endDate) { apontar("endDate","Informe a data do desligamento."); return; }
    if(dismissalForm.endDate<emp.startDate){apontar("endDate","O último dia não pode anteceder a admissão.");return;}
    if(dismissalForm.reason==="outro"&&!String(dismissalForm.notes||"").trim()){
      apontar("notes","Descreva o motivo quando selecionar Outro motivo.");return;
    }
    const terminationReason=MOTIVOS_DESLIGAMENTO.find(motivo=>motivo.v===dismissalForm.reason)?.l||"Desligamento";

    const scheduled=dismissalForm.endDate>today();
    if(!await mudarFuncionario(emp,"demitir","dismissal",vigente=>({
      active:scheduled,status:scheduled?"desligamento_agendado":"desligado",endDate:dismissalForm.endDate,
      terminationReason,terminationType:DISMISSAL_TO_RESCISSION_TYPE[dismissalForm.reason]||"sem_justa_causa",
      terminationNotes:String(dismissalForm.notes||"").trim(),
      lastObra:vigente?.obra||vigente?.lastObra||"",
      terminationRegisteredBy:currentUser?.nome||"Usuário autenticado",
      terminationRegisteredAt:new Date().toISOString(),
    }),"O desligamento não foi confirmado pelo servidor.",{isolateEquipmentFailure:true}))return;
    setDismissalModal(null);
    setModal(false);
    setExpandedId(null);
    setStatusFilter(scheduled?"desligamento_agendado":"desligado");
    showToast(scheduled?`Desligamento de ${emp.name} agendado. Último dia: ${fmtDateFull(dismissalForm.endDate)}.`:`${emp.name} desligado. Último dia trabalhado: ${fmtDateFull(dismissalForm.endDate)}.`);
  };

  // Mesmo cadastros indevidos podem já ter sido referenciados por ponto,
  // pagamentos ou conciliação. Arquivar substitui a exclusão física.
  const deleteEmp = async () => {
    const emp = archiveModal;
    if (!emp) return;
    if(!archiveReason.trim()){apontar("archive","Informe o motivo do arquivamento.");return;}
    if(!await mudarFuncionario(emp,"arquivar","archive",vigente=>({
      status:"arquivado",active:false,
      endDate:vigente?.endDate||today(),
      terminationReason:archiveReason.trim(),
      motivoCancelamento:archiveReason.trim(),
      lastObra:vigente?.obra||vigente?.lastObra||"",
    }),"O cadastro não foi arquivado."))return;
    setArchiveModal(null); setArchiveReason(""); setStatusFilter("arquivado");
    setExpandedId(null);
    showToast(`${emp.name} arquivado com histórico preservado.`);
  };

  // Desvincula da obra sem mexer em mais nada: o funcionario fica "Sem obra"
  // e some das listas por obra, mas continua no cadastro e no historico.
  const desvincularObra = async () => {
    const emp = unlinkModal;
    if (!emp || !emp.obra) return;
    if(!await mudarFuncionario(emp,"desvincular","unlink",vigente=>({obra:"",lastObra:vigente?.obra||vigente?.lastObra||""}),"O funcionário não foi desvinculado."))return;
    setUnlinkModal(null);
    showToast(`${emp.name} desvinculado da obra.`);
  };

  const reactivateEmp=async emp=>{
    if(!await confirmar({title:`Reativar ${emp.name}?`,confirmLabel:"Reativar",
      description:`Apaga os dados do desligamento: último dia${emp.endDate?` (${fmtDateFull(emp.endDate)})`:""}, motivo, tipo e observações.`}))return;
    if(!await mudarFuncionario(emp,"reativar",`reactivate-${emp.id}`,()=>({active:true,status:"ativo",endDate:"",terminationReason:"",terminationType:"",terminationNotes:""}),"A reativação não foi confirmada."))return;
    setStatusFilter("ativo"); setExpandedId(emp.id); showToast(`${emp.name} reativado com histórico preservado.`);
  };

  const saveAdv = async () => {
    if (savingAdv) return;
    if (!(Number(advForm.amount)>0)) {
      apontar("amount","Informe um valor maior que zero.");
      return;
    }
    const installmentCount=Number(advForm.installmentCount||1);
    if(!Number.isInteger(installmentCount)||installmentCount<1||installmentCount>24){
      apontar("installments","Informe entre 1 e 24 parcelas.");
      return;
    }
    const advance={
      id:advForm.id,empId:advModal,date:advForm.date||today(),
      amount:Number(advForm.amount),description:advForm.description||"Adiantamento",
      installmentCount,frequency:advForm.frequency,
      firstDueDate:advForm.firstDueDate||advForm.date||today(),
    };
    setSavingAdv(true);
    const result=await dispatchCommand({
      type:OPERATIONAL_COMMAND.PAYROLL_ADVANCE_CREATED,
      idempotencyKey:chaveDaTentativa(tentativa,`adiantamento-criar-${advance.id}`,advance),
      expectedVersion:0,
      payload:{advance},
    }).finally(()=>setSavingAdv(false));
    if(!result?.ok){
      showToast(result?.reason||"O adiantamento não foi confirmado pelo servidor.","error");
      return;
    }
    setAdvModal(null);
    showToast(`Adiantamento registrado em ${contar(installmentCount,"parcela","parcelas")}.`);
  };

  const removeAdv = advance => { setErro({}); setAdvCancelModal(advance); setAdvCancelReason(""); };

  const confirmRemoveAdv = async () => {
    const advance = advCancelModal;
    if (!advance) return;
    if(!advCancelReason.trim()){apontar("advCancel","Informe o motivo do cancelamento.");return;}
    setPendingAction("advCancel");
    const result=await dispatchCommand({
      type:OPERATIONAL_COMMAND.PAYROLL_ADVANCE_CANCELLED,
      idempotencyKey:`adiantamento-cancelar-${advance.id}-${uid()}`,
      expectedVersion:Number(advance.version||0),
      payload:{advanceId:advance.id,reason:advCancelReason.trim()},
    });
    setPendingAction("");
    if(!result?.ok){
      showToast(result?.reason||"O cancelamento não foi confirmado pelo servidor.","error");
      return;
    }
    setAdvCancelModal(null); setAdvCancelReason("");
    showToast("Adiantamento cancelado e preservado para auditoria.");
  };

  const directory=buildEmployeeDirectory(data,{asOf:today(),canReadPay:podeGerenciarEquipe,search,work:filterObra,status:statusFilter,pending:pendingFilter,mode:modeFilter});
  const chaveOrdem=row=>String({work:row.workLabel,start:row.employee.startDate}[ordem[0]]??row.employee.name??'');
  const ordenados=[...directory.rows].sort((a,b)=>chaveOrdem(a).localeCompare(chaveOrdem(b),'pt-BR')*ordem[1]);
  const teamPage=useRecordPage('equipe',ordenados,JSON.stringify([search,filterObra,statusFilter,pendingFilter,modeFilter,ordem]),obraIdFixo);
  const clearFilters=()=>{setSearch("");setFilterObra(obraIdFixo||"all");setStatusFilter("ativo");setPendingFilter('all');setModeFilter('all');};
  const directoryFilter=(key,value)=>({search:setSearch,work:setFilterObra,status:setStatusFilter,pending:setPendingFilter,mode:setModeFilter}[key]?.(value));
  const directoryEmployee=directory.all.find(row=>row.employee.id===expandedId);

  const novoFuncionario=()=>{tentativa.current=null;novoId.current=uid();setForm({...emptyEmp,obra:obraIdFixo||null});setFormErrors({});setEmployeeSaveError('');setModal(true);};
  return (
    <div className="anim people-workspace" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHeader headingLevel={obraIdFixo?2:1} className="workspace-header"
        title="Equipes"
        description="Confira vínculos, remuneração, lotação e pendências antes de agir."
        primaryAction={podeGerenciarEquipe?<Btn onClick={novoFuncionario}><Ic n="plus" /> Cadastrar funcionário</Btn>:null}
      />

      <EmployeeDirectory directory={directory} pagination={teamPage} sort={ordem} onSort={setOrdem} works={data.obras||[]}
        filters={{search,work:filterObra,status:statusFilter,pending:pendingFilter,mode:modeFilter}} onFilter={directoryFilter} onClear={clearFilters}
        canManage={podeGerenciarEquipe} workLocked={obraIdFixo} pendingAction={pendingAction} headingLevel={obraIdFixo?3:2}
        onOpen={employee=>podeGerenciarEquipe?openEmployee(employee):setExpandedId(employee.id)}
        onDismiss={archiveEmp} onCreate={novoFuncionario} selectedId={expandedId} onDetails={setExpandedId}
        scope={<WorkScopeNote id="equipe-escopo" source={obraIdFixo?"fixa":"local"} {...(filterObra==="all"?(currentUser?.obraId?companyScope(currentUser,data.obras):{kind:"recorte",name:"Todas as lotações"})
          :{kind:filterObra.startsWith("__")?"recorte":"obra",name:(data.obras||[]).find(o=>o.id===filterObra)?.name||{__administrativo__:"Administrativo",__sem_obra__:"Sem lotação"}[filterObra]})}/>}/>
      {expandedId&&<EmployeeDirectoryDetails row={directoryEmployee} data={data} advances={podeGerenciarEquipe?empAdvances(expandedId):[]} canManage={podeGerenciarEquipe} pendingAction={pendingAction}
        onBank={navigate&&podeAcessarAba(currentUser,'conc')?payment=>navigate('conc',{}, {action:'review-financial-origin',record:{transactionIds:[payment.transactionId],accountId:(data.transacoes||[]).find(item=>String(item.id)===String(payment.transactionId))?.contaBancariaId||'',label:`Pagamento de ${directoryEmployee?.employee.name||'funcionário'}`}}):undefined}
        onClose={()=>setExpandedId(null)} onOpen={openEmployee} onPdf={employee=>gerarFichaFuncionarioPDF(data,employee,showToast)} onDismiss={archiveEmp}
        onArchive={employee=>{setErro({});setArchiveModal(employee);setArchiveReason("");}} onReactivate={reactivateEmp} onUnlink={setUnlinkModal} onAdvance={id=>{setErro({});setAdvForm(novoAdiantamento());setAdvModal(id);}} onCancelAdvance={removeAdv}/>}

      {modal && (
        <Modal title={initialAdmission ? "Registrar admissão" : form.id ? "Editar funcionário" : "Cadastrar funcionário"} onClose={closeEmployee} wide panelClass="employee-edit-modal" footer={<><p className="employee-edit-feedback" role={employeeSaveError?'alert':'status'}>{employeeSaveError||(savingEmployee?'Salvando funcionário…':'')}</p><div className="employee-edit-actions"><Btn v="ghost" disabled={savingEmployee||retryingAdmission} onClick={closeEmployee}>Cancelar</Btn><Btn disabled={savingEmployee} onClick={saveEmp}><Ic n="check"/> {savingEmployee?'Salvando…':retryingAdmission?'Tentar novamente':initialAdmission?'Confirmar admissão':'Salvar'}</Btn></div></>}>
          {initialAdmission&&<p className="employee-edit-hint">Informe a data de admissão na MRC e confira a lotação e a remuneração. Ao confirmar, o funcionário ficará ativo no mesmo cadastro.</p>}
          {savedEmployee&&!initialAdmission&&<section className="employee-employment" aria-label="Vínculo e desligamento">
            <header><h3>Vínculo e desligamento</h3><StatusBadge tone={savedLifecycle==='ativo'?'success':savedLifecycle==='desligamento_agendado'?'warning':'neutral'}>{lifecycleLabel[savedLifecycle]}</StatusBadge></header>
            <dl><div><dt>Último dia trabalhado</dt><dd>{savedEmployee.endDate?fmtDateFull(savedEmployee.endDate):'Sem desligamento registrado'}</dd></div><div><dt>Motivo do desligamento</dt><dd>{savedEmployee.terminationReason||'Não informado'}</dd></div></dl>
            {savedEmployee.terminationNotes&&<p>{savedEmployee.terminationNotes}</p>}
            <div className="employee-employment__actions">{podeGerenciarEquipe&&savedLifecycle==='ativo'&&<Btn v="danger" disabled={savingEmployee} onClick={()=>archiveEmp(savedEmployee.id)}>Registrar desligamento</Btn>}<Btn v="secondary" disabled={savingEmployee} onClick={()=>gerarFichaFuncionarioPDF(data,savedEmployee,showToast)}>Ficha em PDF</Btn></div>
          </section>}
          <fieldset disabled={savingEmployee||retryingAdmission} style={{border:0,padding:0,margin:0,minWidth:0}} aria-label="Dados do funcionário">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p style={TYPO.eyebrow}>Identificação</p>
              <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-3)" }}>
                <div style={{ gridColumn: "1/-1" }}><Inp label="Nome completo *" value={form.name} onChange={F("name")} inputRef={nameInputRef} error={formErrors.name}/></div>
                <Input fieldClassName="arcd-legacy-field" className="arcd-field-control" label="Função" list="funcoes-em-uso" value={form.role} onChange={event => F("role")(event.target.value)} />
                <datalist id="funcoes-em-uso">{[...new Set((data.employees||[]).map(e => e.role?.trim()).filter(Boolean))].sort().map(funcao => <option key={funcao} value={funcao}/>)}</datalist>
                <Inp label="CPF" value={form.cpf} onChange={v => F("cpf")(formatBrazilianDocument(v,"PF"))} description={avisoCPF(form.cpf,data.employees,form.id)} />
                <Inp label="Telefone" value={form.phone} onChange={v => F("phone")(fmtPhone(v))} />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <p style={TYPO.eyebrow}>Lotação</p>
              <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-3)" }}>
                <Sel label="Área de atuação" value={form.workArea||"campo"} onChange={value=>setForm(current=>({...current,workArea:value,...(value==="administrativo"?{obra:""}:{})}))} options={[{v:"campo",l:"Campo / obra"},{v:"administrativo",l:"Administração Central"}]}/>
                <Inp label="Admissão *" type="date" value={form.startDate} onChange={F("startDate")} error={formErrors.startDate}/>
                {form.workArea!=="administrativo"
                  ?<Sel label="Obra" value={form.obra??(form.id?"":"escolher")} error={formErrors.obra} onChange={F("obra")} options={[...(form.obra===null&&!form.id?[{ v: "escolher", l: "Selecione a obra" }]:[]), { v: "", l: "Sem obra (desvinculado)" }, ...data.obras.map(o => ({ v: o.id, l: o.name }))]} />
                  :<Inp label="Lotação" value="Administração Central" onChange={()=>{}} disabled/>}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <p style={TYPO.eyebrow}>Remuneração</p><p className="employee-edit-hint">Valores cadastrados são mantidos, inclusive zero. Dados salvos no perfil do holerite são reaproveitados. Salário mensal, matrícula e CBO sem registro ficam em branco; a diária não é convertida em salário mensal.</p>
              <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-3)" }}>
                <Sel label="Modalidade de remuneração" value={form.remunerationMode||"daily"} onChange={v=>setForm(f=>({...f,remunerationMode:v,remunerationEffectiveFrom:today()}))} options={[{v:"daily",l:"Diária"},{v:"clt",l:"CLT mensal"},{v:"mei",l:"MEI · valor fixo mensal"}]}/>
                {initialAdmission
                  ? <p className="employee-edit-hint">A modalidade de remuneração vale a partir da admissão.</p>
                  : (!form.id||(form.remunerationMode||"daily")!==(savedEmployee?.remunerationMode||"daily"))
                    ? <Inp label="Modalidade válida a partir de" type="date" value={form.remunerationEffectiveFrom||""} onChange={F("remunerationEffectiveFrom")}/>
                    : <p className="employee-edit-hint">Modalidade atual preservada. Para mudar, selecione outra modalidade e informe a vigência.</p>}
                {form.remunerationMode==="mei"?<>
                <Inp label="Valor mensal do contrato MEI *" type="number" min="0" value={String(form.meiMonthlyValue||"")} onChange={F("meiMonthlyValue")} error={formErrors.meiMonthlyValue}/>
                <Inp label="CNPJ do MEI" value={form.meiCnpj||""} onChange={F("meiCnpj")} error={formErrors.meiCnpj}/>
                </>:<>
                <Inp label={form.remunerationMode==="clt"?"Salário contratual mensal *":"Salário mensal para opção CLT"} type="number" value={String(form.monthlySalary||"")} onChange={F("monthlySalary")} error={formErrors.monthlySalary}/>
                <Inp label="Matrícula do funcionário" value={form.cltPayroll?.profile?.registration||""} onChange={v=>setForm(f=>({...f,cltPayroll:{...f.cltPayroll,profile:{...f.cltPayroll?.profile,registration:v}}}))}/>
                <Inp label="CBO do funcionário" description="Código da profissão no Ministério do Trabalho." value={form.cltPayroll?.profile?.cbo||""} onChange={v=>setForm(f=>({...f,cltPayroll:{...f.cltPayroll,profile:{...f.cltPayroll?.profile,cbo:v}}}))}/>
                <Sel label="Categoria contratual na CCT" description="CCT é a convenção coletiva da categoria." value={form.cltPayroll?.profile?.category||""} onChange={v=>setForm(f=>({...f,cltPayroll:{...f.cltPayroll,profile:{...f.cltPayroll?.profile,category:v}}}))} options={[{v:"",l:"Selecione"},{v:"professional",l:"Profissional"},{v:"helper",l:"Servente / ajudante"}]}/>
                <Inp label={form.remunerationMode==="clt"?"Diária de referência para custeio do ponto *":"Diária *"} type="number" value={form.dailyRate} onChange={F("dailyRate")} error={formErrors.dailyRate}/>
                <Inp label="VT diário" type="number" value={form.vtDaily} onChange={F("vtDaily")} />
                <Inp label="VR diário" type="number" value={form.vrDaily} onChange={F("vrDaily")} />
                <WorkScheduleFields employee={form} onChange={F("workScheduleDraft")} />
                <Inp label="Jornada de referência sem escala (horas)" type="number" min="1" max="24" value={form.workdayHours} onChange={F("workdayHours")} />
                <Inp label="Início de referência sem escala" type="time" value={form.workStart} onChange={F("workStart")} />
                <Inp label="Adicional de hora extra (%)" type="number" min="0" value={form.overtimeAdditionalPercent} onChange={F("overtimeAdditionalPercent")} />
                </>}
              </div>
              {form.remunerationMode==="mei"&&<p style={{color:"var(--arcd-text-muted)",fontSize:"var(--arcd-type-label)"}}>O MEI recebe metade do valor mensal em cada quinzena, junto com a folha, proporcional aos dias de contrato. Não bate ponto, não tem encargos, VT ou VR, e o custo vai para a obra de lotação.</p>}
              {form.remunerationMode==="clt"&&<p style={{color:"var(--arcd-text-muted)",fontSize:"var(--arcd-type-label)"}}>O salário contratual alimenta o holerite mensal. A diária de referência mantém o custeio dos apontamentos no DRE; não define o salário CLT nem representa um novo pagamento. Alterar a modalidade não recalcula folhas anteriores.</p>}
            </div>
            <div className="flex flex-col gap-2">
              <p style={TYPO.eyebrow}>PIX</p>
              <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-3)" }}>
                <Inp label="Instruções de pagamento (se não usar PIX)" value={form.paymentInstructions||""} onChange={F("paymentInstructions")}/>
                <Sel label="Tipo PIX" value={form.pixType||""} onChange={F("pixType")} options={[{v:"",l:"Não informado"},...[...new Set(["CPF","CNPJ","Celular","E-mail","Aleatória",form.pixType])].filter(Boolean).map(v=>({v,l:v}))]}/>
                <Inp label="Titular PIX" value={form.pixHolder} onChange={F("pixHolder")} />
                <div style={{ gridColumn: "1/-1" }}><Inp label="Chave PIX" value={form.pixKey} onChange={F("pixKey")} /></div>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <p style={TYPO.eyebrow}>Documentos e certificações</p>
              <div style={{ display: "grid", gridTemplateColumns:formGrid(2), gap: "var(--arcd-space-3)" }}>
                <Inp label="Validade do ASO (exame ocupacional)" type="date" value={form.examExpiresAt} onChange={F("examExpiresAt")} />
                {WORKER_TRAINING_TYPES.map(t => (
                  <Inp key={t.key} label={`Validade ${t.label}`} type="date" value={form.trainings?.[t.key]?.expiresAt || ""} onChange={setTraining(t.key)} />
                ))}
              </div>
            </div>
          </div>
          </fieldset>
        </Modal>
      )}

      {dismissalModal && (()=>{
        const openAdvances=empAdvances(dismissalModal.id).filter(isAdvanceActive);
        const openAdvanceTotal=openAdvances.reduce((sum,item)=>sum+Number(item.amount||0),0);
        return <Modal title={dismissalModal.status==="desligamento_agendado"?"Corrigir desligamento":"Registrar desligamento"} onClose={()=>setDismissalModal(null)}>
          <div className="flex flex-col gap-3">
            <div className="arcd-tint is-danger">
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{dismissalModal.name}</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{dismissalModal.role||"Função não informada"} · {dismissalModal.workArea==="administrativo"?"Administração Central":obraName(dismissalModal.obra)}</p>
            </div>
            {modal&&<p>O desligamento usa os dados salvos. Outras alterações deste cadastro não serão salvas ao confirmar.</p>}
            <Inp label="Último dia trabalhado *" type="date" min={dismissalModal.startDate} value={dismissalForm.endDate} error={erro.endDate} onChange={value=>{setErro({});setDismissalForm(form=>({...form,endDate:value}));}}/>
            <Sel label="Tipo de desligamento *" value={dismissalForm.reason} onChange={value=>{setErro({});setDismissalForm(form=>({...form,reason:value}));}} options={MOTIVOS_DESLIGAMENTO}/>
            <Inp label={dismissalForm.reason==="outro"?"Observações *":"Observações"} value={dismissalForm.notes} error={erro.notes} onChange={value=>{setErro({});setDismissalForm(form=>({...form,notes:value}));}} multiline placeholder="Aviso-prévio, documentos pendentes ou referência interna"/>
            {openAdvanceTotal>0&&<div className="arcd-tint is-warning">
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-warning-text)"}}>Atenção: existem {contar(openAdvances.length,"adiantamento","adiantamentos")}, totalizando {fmt(openAdvanceTotal)}.</p>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Os lançamentos serão preservados para conferência no acerto da rescisão.</p>{onTab&&<Btn v="ghost" size="sm" onClick={()=>{setDismissalModal(null);onTab("resc");}}>Ir para Rescisões</Btn>}
            </div>}
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>A data informada é inclusiva. O funcionário permanece na folha e no ponto até o último dia trabalhado e sai a partir do dia seguinte. Datas futuras ficam agendadas. Todo o histórico é preservado.</p>
            <div className="flex gap-2"><Btn v="ghost" full onClick={()=>setDismissalModal(null)}>Cancelar</Btn><Btn v="danger" full loading={pendingAction==="dismissal"} onClick={confirmDismissal}><Ic n="check"/> Confirmar desligamento</Btn></div>
          </div>
        </Modal>;
      })()}

      {unlinkModal&&<Modal title="Desvincular da obra" onClose={()=>setUnlinkModal(null)}><div className="team-confirm"><p><strong>{unlinkModal.name}</strong> será removido da obra {obraName(unlinkModal.obra)}, mas continuará ativo e disponível para nova lotação.</p><div><Btn v="ghost" full onClick={()=>setUnlinkModal(null)}>Cancelar</Btn><Btn v="warning" full loading={pendingAction==="unlink"} onClick={desvincularObra}>Confirmar desvinculação</Btn></div></div></Modal>}

      {archiveModal&&<Modal title="Arquivar cadastro" onClose={()=>setArchiveModal(null)}><div className="team-confirm"><p>Arquive <strong>{archiveModal.name}</strong> somente em caso de cadastro duplicado ou indevido. Frequência, pagamentos e auditoria serão preservados. Esta tela não reativa cadastro arquivado; para quem saiu da empresa, use Desligar.</p><Inp label="Motivo do arquivamento *" value={archiveReason} error={archiveReason.trim()?"":erro.archive} onChange={setArchiveReason} multiline placeholder="Explique por que este cadastro não deve permanecer nas listas"/><div><Btn v="ghost" full onClick={()=>setArchiveModal(null)}>Cancelar</Btn><Btn v="danger" full loading={pendingAction==="archive"} onClick={deleteEmp}>Arquivar cadastro</Btn></div></div></Modal>}

      {advCancelModal&&<Modal title="Cancelar adiantamento" onClose={()=>setAdvCancelModal(null)}><div className="team-confirm"><p>Cancele o adiantamento de <strong>{fmt(Number(advCancelModal.amount||0))}</strong>{advCancelModal.description?` (${advCancelModal.description})`:""}. O lançamento é preservado para auditoria.</p><Inp label="Motivo do cancelamento *" value={advCancelReason} error={advCancelReason.trim()?"":erro.advCancel} onChange={setAdvCancelReason} multiline placeholder="Explique por que este adiantamento está sendo cancelado"/><div><Btn v="ghost" full onClick={()=>setAdvCancelModal(null)}>Cancelar</Btn><Btn v="danger" full loading={pendingAction==="advCancel"} onClick={confirmRemoveAdv}>Confirmar cancelamento</Btn></div></div></Modal>}

      {advModal && (
        <Modal title="Registrar adiantamento" guardEdits={!savingAdv} onClose={() => { if (!savingAdv) setAdvModal(null); }}>
          <div className="flex flex-col gap-3">
            <Inp label="Valor *" type="number" value={advForm.amount} error={erro.amount} onChange={v => { setErro({}); setAdvForm(f => ({ ...f, amount: v })); }} />
            <Inp label="Descrição" value={advForm.description} onChange={v => setAdvForm(f => ({ ...f, description: v }))} />
            <Inp label="Data da solicitação/liberação" type="date" value={advForm.date} onChange={v => setAdvForm(f => ({ ...f, date: v }))} />
            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
              <Inp label="Quantidade de parcelas" type="number" min="1" max="24" value={advForm.installmentCount} error={erro.installments} onChange={v=>{setErro({});setAdvForm(f=>({...f,installmentCount:v}));}}/>
              <Sel label="Frequência do desconto" value={advForm.frequency} onChange={v=>setAdvForm(f=>({...f,frequency:v}))} options={[{v:"quinzenal",l:"A cada quinzena"},{v:"mensal",l:"Uma vez por mês"}]}/>
              <Inp label="Primeiro desconto na folha" type="date" value={advForm.firstDueDate} onChange={v=>setAdvForm(f=>({...f,firstDueDate:v}))}/>
            </div>
            {Number(advForm.amount)>0&&Number(advForm.installmentCount)>0&&<div style={{padding:"var(--arcd-space-2)",background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}>
              <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>Programação dos descontos</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-1)",lineHeight:"var(--arcd-line-height-normal)"}}>{buildAdvanceInstallments({
                advanceId:"previa",amount:Number(advForm.amount),installmentCount:Number(advForm.installmentCount),
                firstDueDate:advForm.firstDueDate,frequency:advForm.frequency,
              }).map(item=>`${item.number}ª ${fmt(item.amount)} · ${fmtDate(item.dueDate)}`).join("  |  ")||"Informe uma data válida."}</p>
            </div>}
            <div className="flex gap-2">
              <Btn v="ghost" disabled={savingAdv} onClick={() => setAdvModal(null)} full>Cancelar</Btn>
              <Btn v="warning" loading={savingAdv} onClick={saveAdv} full><Ic n="check" /> Registrar adiantamento</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default Equipe;
