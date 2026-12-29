import { toLocalISODate } from "../ponto/attendance-engine.js";
import { normalizeRemunerationMode, REMUNERATION_MODES } from "./remuneration-mode.js";
import { validDate } from "./date-validation.js";
import {attendanceImportIssues} from '../ponto/clt-attendance.js';
import {attendancePayModeDecision} from './attendance-pay-mode.js';
import { appendWorkSchedule } from "./work-schedule.js";

export const EMPLOYEE_COMMAND = Object.freeze({
  EMPLOYEE_SAVED:"FUNCIONARIO_SALVO",
  EMPLOYEE_PAY_MODE_SET:'FUNCIONARIO_MODALIDADE_DEFINIDA',
});

export const EMPLOYEE_COMMAND_TYPES = new Set(Object.values(EMPLOYEE_COMMAND));

// Campos sensíveis ocultados fora de RH/admin em server/data-projection.js.
// Compartilhado para evitar divergência entre projeção e preservação no save.
export const EMPLOYEE_SENSITIVE_FIELDS = Object.freeze([
  "cpf","rg","pis","ctps","email","telefone","phone","celular","endereco","address",
  "banco","agencia","conta","contaBancaria","bankAccount","bankAgency",
  "pix","pixKey","pixChave","chavePix","pixTipo","pixType","pixHolder",
  "salario","salarioBase","valorHora","valorDia","valorDiaria","remuneracao",
  "custoHora","custoDia","custoMensal","valorFolha",
  "dailyRate","vtDaily","vrDaily","overtimeAdditionalPercent",
  "monthlySalary","meiMonthlyValue","meiCnpj","cltPayroll","remunerationHistory","payModeDecisions","paymentInstructions",
  "laborProvisions","payModeSimulations",
]);
const EMPLOYEE_PRESERVED_ON_NON_RH_EDIT = Object.freeze([
  ...EMPLOYEE_SENSITIVE_FIELDS,
  "remunerationMode",
  "remunerationEffectiveFrom",
]);

const fail = reason => ({ ok:false, reason });
const versionOf = item => Number(item?.version || 0);
const employeeById = (data, id) => {
  const target = String(id || "").trim();
  return (data.employees || []).find(item => String(item.id || "").trim() === target);
};
const obraName = (data, id) =>
  (data.obras || []).find(item => String(item.id) === String(id))?.name || "Sem obra";
const finiteNonNegative = value => Number.isFinite(Number(value)) && Number(value) >= 0;

export const employeeLifecycleStatus = (employee, referenceDate = toLocalISODate(new Date())) => {
  if (employee?.status === "arquivado") return "arquivado";
  const endDate = String(employee?.endDate || "");
  if (endDate && endDate >= String(referenceDate || "")) return "desligamento_agendado";
  if (employee?.active === false || endDate) return "desligado";
  return "ativo";
};

// A importação da ARCD marcou os cadastros sem vínculo na MRC com este motivo.
export const needsInitialEmployeeLink = employee => employee?.active === false
  && employee.status === "desligado"
  && !employee.startDate
  && !employee.endDate
  && employee.terminationReason === "Cadastro copiado da ARCD, sem vínculo na MRC";

// A modalidade é aplicada por payload.employeeId; o cadastro, por payload.employee.
// Escopo e gravação precisam ler o mesmo identificador.
export const employeeCommandTarget = (data = {}, command = {}) => {
  const payMode = command.type === EMPLOYEE_COMMAND.EMPLOYEE_PAY_MODE_SET;
  const raw = payMode ? {} : command.payload?.employee || {};
  return { payMode, raw, current:employeeById(data, payMode ? command.payload?.employeeId : raw.id) };
};
export const employeeCommandObraId = (data = {}, command = {}) => {
  const { raw, current } = employeeCommandTarget(data, command);
  return String(current?.obra || raw.obra || "").trim();
};

const appendChange = (events, event) => {
  // One save can produce a transfer, a dismissal and a salary change.
  // They are distinct audit events even when actor and timestamp coincide.
  if (event) events.push({...event,id:`${event.id}-${event.type}`});
};

const employeeChangeLog = ({ data, before, employee, actorName, now }) => {
  const events = [...(data.changeLog || [])];
  const common = {
    id:`employee-${employee.id}-${now}-${events.length}`,
    date:String(now).slice(0, 10),
    empId:employee.id,
    empName:employee.name,
    operador:actorName || "Usuário autenticado",
  };
  if (!before) {
    appendChange(events, {
      ...common,
      type:"created",
      message:`Funcionário cadastrado: ${employee.name}`,
    });
    return events;
  }
  const firstLink = needsInitialEmployeeLink(before) && employee.status === "ativo"
    ? { date:employee.startDate, registeredAt:now }
    : {};
  if (String(before.obra || "") !== String(employee.obra || "")) {
    appendChange(events, {
      ...common,
      ...firstLink,
      type:"transfer",
      from:obraName(data, before.obra),
      to:obraName(data, employee.obra),
      fromId:String(before.obra || ""),
      toId:String(employee.obra || ""),
      message:employee.obra
        ? `${employee.name} transferido de ${obraName(data, before.obra)} para ${obraName(data, employee.obra)}`
        : `${employee.name} desvinculado da obra ${obraName(data, before.obra)}`,
    });
  }
  const scheduledNow = employee.status === "desligamento_agendado";
  const scheduledBefore = before.status === "desligamento_agendado";
  if (!scheduledBefore && scheduledNow) {
    appendChange(events, {
      ...common,
      date:employee.endDate || common.date,
      type:"dismissal_scheduled",
      from:obraName(data, before.obra),
      motivo:employee.terminationReason || "",
      message:`Desligamento de ${employee.name} agendado; último dia trabalhado em ${employee.endDate}.`,
    });
  } else if (before.active !== false && employee.active === false) {
    appendChange(events, {
      ...common,
      date:employee.endDate || common.date,
      type:employee.status === "arquivado" ? "employee_archived" : "dismissal",
      from:obraName(data, before.obra),
      motivo:employee.terminationReason || employee.motivoCancelamento || "",
      message:employee.status === "arquivado"
        ? `${employee.name} arquivado; ponto e histórico foram preservados.`
        : `${employee.name} inativado/demitido em ${employee.endDate}`,
    });
  }
  if ((before.active === false || scheduledBefore) && employee.active !== false && !scheduledNow) {
    appendChange(events, {
      ...common,
      ...firstLink,
      type:"reactivation",
      message:`${employee.name} reativado.`,
    });
  }
  if (String(before.role || "") !== String(employee.role || "")) {
    appendChange(events, {
      ...common,
      type:"promotion",
      from:before.role || "Sem função registrada",
      to:employee.role || "Sem função registrada",
      message:`${employee.name} mudou de função: ${before.role || "sem função"} → ${employee.role || "sem função"}`,
    });
  }
  if (Number(before.dailyRate || 0) !== Number(employee.dailyRate || 0)) {
    appendChange(events, {
      ...common,
      type:"salary_change",
      from:Number(before.dailyRate || 0),
      to:Number(employee.dailyRate || 0),
      message:`${employee.name} teve a diária alterada.`,
    });
  }
  if((before.remunerationMode||"daily")!==employee.remunerationMode||Number(before.monthlySalary||0)!==Number(employee.monthlySalary||0)||Number(before.meiMonthlyValue||0)!==Number(employee.meiMonthlyValue||0))appendChange(events,{...common,type:"remuneration_change",message:`Modalidade/salário contratual de ${employee.name} alterado. Vigência: ${employee.remunerationEffectiveFrom||employee.startDate}.`,from:before.remunerationMode||"daily",to:employee.remunerationMode});
  return events;
};

export const applyEmployeeCommand = (
  data = {},
  command = {},
  now = new Date().toISOString(),
) => {
  if (!EMPLOYEE_COMMAND_TYPES.has(command.type)) return null;
  const decision=command.type===EMPLOYEE_COMMAND.EMPLOYEE_PAY_MODE_SET?attendancePayModeDecision(data,command,now):null;
  if(decision&&!decision.ok)return fail(decision.reason);
  if(decision&&!["admin","rh"].includes(command.actorRole))return fail("Só RH ou administrador pode definir a modalidade de pagamento.");
  const inputRaw = decision?.employee||command.payload?.employee || {};
  const id = String(inputRaw.id || "").trim();
  const before = employeeById(data, id);
  if (!id) return fail("O funcionário precisa de uma identificação única.");
  const preserveSensitive = Boolean(before && !["admin", "rh"].includes(command.actorRole));
  const raw = preserveSensitive
    ? EMPLOYEE_PRESERVED_ON_NON_RH_EDIT.reduce((acc, field) => {
      if (Object.hasOwn(before, field)) acc[field] = before[field];
      else delete acc[field];
      return acc;
    }, { ...inputRaw })
    : inputRaw;
  if (before && versionOf(before) !== Number(command.expectedVersion)) {
    return fail("O funcionário foi alterado por outra pessoa. Atualize a tela.");
  }
  if (!before && Number(command.expectedVersion || 0) !== 0) {
    return fail("A versão inicial do funcionário é inválida.");
  }
  const name = String(raw.name || "").trim();
  for(const [period,draft] of Object.entries(raw.cltPayroll?.drafts||{})){
    if(JSON.stringify(draft)===JSON.stringify(before?.cltPayroll?.drafts?.[period]))continue;
    const issues=attendanceImportIssues(data,{...before,...raw},draft);
    if(issues.length)return fail(issues[0]);
    if(draft.attendanceSource?.manualReason&&String(draft.attendanceSource.manualReason).trim().length<10)return fail('Justifique o ajuste manual dos eventos importados.');
  }
  if (!name) return fail("Informe o nome do funcionário.");
  // Permite encerrar um vínculo legado sem inventar sua admissão. A exceção
  // aceita somente campos do desligamento; correções e reativações continuam
  // exigindo uma admissão válida.
  const terminationFields = new Set(["active", "status", "endDate", "terminationReason", "lastObra", "terminationRegisteredBy", "terminationRegisteredAt"]);
  const legacyTermination = before && before.active !== false && !before.endDate
    && !validDate(before.startDate) && raw.startDate === before.startDate
    && raw.active === false && raw.status === "desligado"
    && validDate(raw.endDate) && raw.endDate <= String(now).slice(0, 10)
    && [...new Set([...Object.keys(before), ...Object.keys(raw)])].every(field =>
      terminationFields.has(field) || JSON.stringify(raw[field]) === JSON.stringify(before[field]));
  if (!validDate(raw.startDate) && !legacyTermination) return fail("Informe uma data de admissão válida.");
  const dailyRate = Number(raw.dailyRate || 0);
  if(raw.remunerationMode&&!REMUNERATION_MODES.includes(raw.remunerationMode))return fail("Modalidade de remuneração inválida.");
  if(raw.remunerationMode==="mei"&&!(Number.isFinite(Number(raw.meiMonthlyValue))&&Number(raw.meiMonthlyValue)>0))return fail("Informe o valor mensal do contrato MEI.");
  if(raw.meiCnpj&&String(raw.meiCnpj).replace(/\D/g,"").length!==14)return fail("O CNPJ do MEI precisa ter 14 dígitos.");
  if(raw.remunerationMode==="clt"&&!(Number.isFinite(Number(raw.monthlySalary))&&Number(raw.monthlySalary)>0))return fail("Informe o salário contratual mensal para a modalidade CLT.");
  // MEI recebe valor fixo e não tem diária; as demais modalidades precisam dela.
  if (!Number.isFinite(dailyRate) || dailyRate < 0 || (dailyRate === 0 && raw.remunerationMode !== "mei")) {
    return fail("Informe uma diária positiva para o funcionário.");
  }
  const scheduled = raw.status === "desligamento_agendado";
  const active = scheduled ? true : raw.active !== false;
  const endDate = active && !scheduled ? "" : String(raw.endDate || "");
  if ((!active || scheduled) && !validDate(endDate)) {
    return fail("Informe uma data de término válida para inativar o funcionário.");
  }
  if (endDate && validDate(raw.startDate) && String(endDate) < String(raw.startDate)) {
    return fail("A data de término não pode anteceder a admissão.");
  }
  const obraId = String(raw.obra || "");
  const workArea = ["campo","administrativo"].includes(raw.workArea)
    ? raw.workArea
    : (obraId || raw.lastObra ? "campo" : "administrativo");
  if (workArea === "administrativo" && obraId) {
    return fail("Funcionário administrativo não deve possuir lotação fixa em uma obra.");
  }
  if (obraId && !(data.obras || []).some(item => String(item.id) === obraId)) {
    return fail("A obra informada para o funcionário não existe.");
  }
  const numericFields = ["vtDaily", "vrDaily", "overtimeAdditionalPercent"];
  if (numericFields.some(field => !finiteNonNegative(raw[field] || 0))) {
    return fail("Os valores de benefícios e adicionais não podem ser negativos.");
  }
  const workdayHours = Number(raw.workdayHours || 8);
  if (!Number.isFinite(workdayHours) || workdayHours < 1 || workdayHours > 24) {
    return fail("A jornada padrão precisa estar entre 1 e 24 horas.");
  }
  const actorId = String(command.actorId || "");
  const actorName = String(command.actorName || "").trim() || "Usuário autenticado";
  if (!actorId) return fail("Sessão do usuário indisponível para salvar o funcionário.");
  const mode=normalizeRemunerationMode(raw.remunerationMode);
  const previousMode=normalizeRemunerationMode(before?.remunerationMode);
  const modeChanged=mode!==previousMode;
  const modeDate=String(raw.remunerationEffectiveFrom||raw.startDate);
  if(modeChanged&&(!validDate(modeDate)||modeDate<raw.startDate))return fail("Informe uma vigência da modalidade igual ou posterior à admissão.");
  const baseHistory=before?.remunerationHistory?.length?before.remunerationHistory:[{date:before?.remunerationEffectiveFrom||before?.startDate||raw.startDate,mode:previousMode}];
  const remunerationHistory=modeChanged?[...baseHistory,{date:modeDate,mode,changedAt:now,changedBy:actorId}]:before?.remunerationHistory||[];
  const schedule = appendWorkSchedule(before, raw.workScheduleDraft, actorId, now);
  if (!schedule.ok) return fail(schedule.reason);
  if (raw.workScheduleDraft?.effectiveFrom < raw.startDate) return fail("A escala não pode começar antes da admissão.");
  const employee = {
    ...raw,
    id,
    name,
    role:String(raw.role || "").trim(),
    workArea,
    obra:obraId,
    dailyRate,
    remunerationMode:mode,
    meiMonthlyValue:Number(raw.meiMonthlyValue||0),
    meiCnpj:String(raw.meiCnpj||"").replace(/\D/g,""),
    remunerationEffectiveFrom:modeChanged?modeDate:before?.remunerationEffectiveFrom||raw.remunerationEffectiveFrom||"",
    remunerationHistory,
    payModeDecisions:decision?raw.payModeDecisions:before?.payModeDecisions||[],
    vtDaily:Number(raw.vtDaily || 0),
    vrDaily:Number(raw.vrDaily || 0),
    workdayHours,
    workStart:String(raw.workStart || "07:00"),
    overtimeAdditionalPercent:Number(raw.overtimeAdditionalPercent ?? 50),
    active,
    startDate:String(raw.startDate),
    endDate,
    status:scheduled ? "desligamento_agendado" : (raw.status === "arquivado" ? "arquivado" : (active ? "ativo" : "desligado")),
    terminationReason:active && !scheduled ? "" : String(raw.terminationReason || "Inativado").trim(),
    lastObra:active && !scheduled
      ? String(raw.lastObra || before?.lastObra || "")
      : String(raw.lastObra || before?.obra || before?.lastObra || obraId),
    version:versionOf(before) + 1,
    createdAt:before?.createdAt || now,
    createdById:before?.createdById || actorId,
    createdBy:before?.createdBy || actorName,
    updatedAt:now,
    updatedById:actorId,
    updatedBy:actorName,
    workSchedules:schedule.history,
  };
  delete employee.workScheduleDraft;
  const employees = before
    ? (data.employees || []).map(item => String(item.id) === id ? employee : item)
    : [...(data.employees || []), employee];
  return {
    ok:true,
    entityId:id,
    data:{
      ...data,
      employees,
      changeLog:employeeChangeLog({ data, before, employee, actorName, now }),
    },
  };
};
