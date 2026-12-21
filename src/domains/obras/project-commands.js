import { validateProjectForm } from "./project-validation.js";
import {isFinancialDate} from '../financeiro/dates.js';
import {workExpenseCategories} from '../dre/work-expense-categories.js';

export const PROJECT_COMMAND = Object.freeze({
  PROJECT_SAVED:"OBRA_SALVA",
  PROJECT_COVER_REMOVED:"CAPA_OBRA_REMOVIDA",
  PROJECT_DELETED:"OBRA_EXCLUIDA",
  PROJECT_PHASES_SAVED:"FASES_OBRA_SALVAS",
});

export const PROJECT_COMMAND_TYPES = new Set(Object.values(PROJECT_COMMAND));
// Decisão do responsável em 15/12/2026: engenharia edita o cadastro da obra.
// Contrato, cobrança e pastas (receita prevista da DRE) continuam do administrador.
// Cliente também: para usuário preso a uma obra, o cliente da obra define o
// que ele lê no Comercial (server/data-projection.js).
export const PROJECT_EDIT_ROLES = Object.freeze(["admin","engenheiro","engenheiro_auditor"]);
export const canEditProject = (user, projectId = "", granted = false) =>
  user?.active !== false && (granted || PROJECT_EDIT_ROLES.includes(user?.role))
  && (user.role === "admin" || !user.obraId || !projectId || String(user.obraId) === String(projectId));
const registrationFields = [
  "id","name","address","condominioId","condominioNome",
  "quadra","lote","engineerId","engineer","startDate","faseId","status","areaM2",
];

const fail = reason => ({ ok:false, reason });
const versionOf = item => Number(item?.version || 0);
const projectById = (data, id) =>
  (data?.obras || []).find(item => String(item?.id || "") === String(id || ""));
const validDate = value =>
  !String(value || "") || isFinancialDate(value);
const nonNegative = value =>
  Number.isFinite(Number(value || 0)) && Number(value || 0) >= 0;

const financialNumbers = [
  "contractValue", "adminPercentage", "parcelaMensal", "totalParcelas",
  "diaVenc1", "diaVenc2", "entrada",
];
const editableFields = [
  "id","name","clienteId","cliente","address","condominioId",
  "condominioNome","quadra","lote","engineerId","engineer","startDate",
  "faseId","status","areaM2","oneDriveUrl","contractType","contractValue",
  "adminPercentage","adminBaseMateriais","adminBaseMaoDeObra",
  "adminBaseTerceirizados","adminBaseEquipamentos","adminBaseEngenhariaCampo","adminFieldEngineeringCategoryId","billingType","parcelaMensal","contractStart",
  "contractEnd","totalParcelas","billingFrequency","diaVenc1","diaVenc2",
  "entrada","entradaDate","hasCaixa",
  "oneDriveDriveId","oneDriveFolderId","oneDriveFolders",
  "oneDriveStructureVersion","oneDriveStructureSyncedAt",
];
const editablePatch = raw => Object.fromEntries(
  editableFields
    .filter(field => Object.prototype.hasOwnProperty.call(raw, field))
    .map(field => [field, raw[field]]),
);

const projectHasDependencies = (data, projectId) => {
  const id = String(projectId || "");
  // Referências são independentes: a lotação atual não oculta a anterior,
  // e um rateio ou lançamento de ponto pode estar aninhado em outra origem.
  const referenceKeys=new Set(['obraId','obra','lastObra','workId','obraAtualId','fromObraId','toObraId','origemObraId','destinoObraId','obraOrigemId','obraDestinoId']);
  const referenceLists=new Set(['obraIds','workIds','projectIds']);
  const metadata=new Set(['obras','changeLog','operationalCommandReceipts','attendanceOperationReceipts']);
  const seen=new WeakSet();
  const references=value=>{
    if(!value||typeof value!=='object'||seen.has(value))return false;
    seen.add(value);
    return Object.entries(value).some(([key,child])=>
      (referenceKeys.has(key)&&typeof child!=='object'&&String(child||'')===id)
      ||(referenceLists.has(key)&&Array.isArray(child)&&child.some(target=>String(target)===id))
      ||references(child));
  };
  return Object.entries(data||{}).some(([key,value])=>!metadata.has(key)&&references(value));
};

export const projectCommandObraId = (data = {}, command = {}) => {
  const payload = command?.payload || {};
  return String(
    payload?.project?.id
    || payload?.projectId
    || projectById(data, payload?.projectId)?.id
    || "",
  );
};

export const applyProjectCommand = (
  data = {},
  command = {},
  now = new Date().toISOString(),
) => {
  if (!PROJECT_COMMAND_TYPES.has(command.type)) return null;
  const actorId = String(command.actorId || "");
  const actorName = String(command.actorName || "").trim() || "Administrador";
  if (!actorId) return fail("Sessão do administrador indisponível.");

  if (command.type === PROJECT_COMMAND.PROJECT_COVER_REMOVED) {
    const { projectId, expectedCover } = command.payload || {};
    const project = projectById(data, projectId);
    if (!project?.id || !project.capaUrl || project.capaUrl !== expectedCover) {
      return fail("A capa mudou. Abra a obra para conferir a imagem atual.");
    }
    return {
      ok: true,
      entityId: project.id,
      data: { ...data, obras: data.obras.map(item => item === project ? { ...item, capaUrl: "" } : item) },
    };
  }

  if(command.type===PROJECT_COMMAND.PROJECT_PHASES_SAVED){
    const phases=Array.isArray(command.payload?.phases)?command.payload.phases:[];
    const currentVersion=Number(data?.fasesVersion||0);
    if(currentVersion!==Number(command.expectedVersion||0))return fail("As fases foram alteradas por outra pessoa. Atualize a tela.");
    if(!phases.length)return fail("O fluxo precisa de ao menos uma fase.");
    if(phases.some(item=>!String(item?.id||"").trim()||!String(item?.nome||"").trim()))return fail("Todas as fases precisam de identificação e nome.");
    const ids=new Set(phases.map(item=>String(item.id)));
    if(ids.size!==phases.length)return fail("Existem fases duplicadas no fluxo.");
    const normalized=phases.map((item,index)=>({...item,nome:String(item.nome).trim(),ordem:index,updatedAt:now,updatedById:actorId,updatedBy:actorName}));
    const fallback=normalized[0].id;
    return {ok:true,entityId:"project-phases",data:{...data,fases:normalized,fasesVersion:currentVersion+1,obras:(data.obras||[]).map(project=>ids.has(String(project.faseId||""))?project:{...project,faseId:fallback}),projectPhaseAudit:[...(data.projectPhaseAudit||[]),{at:now,byId:actorId,by:actorName,phases:normalized.map(item=>({id:item.id,nome:item.nome,ordem:item.ordem}))}].slice(-500)}};
  }

  if (command.type === PROJECT_COMMAND.PROJECT_DELETED) {
    const id = String(command.payload?.projectId || "").trim();
    const current = projectById(data, id);
    if (!current) return fail("Obra não encontrada.");
    if (versionOf(current) !== Number(command.expectedVersion)) {
      return fail("A obra foi alterada por outra pessoa. Atualize a tela.");
    }
    if (projectHasDependencies(data, id)) {
      return fail("A obra possui histórico operacional ou financeiro e não pode ser excluída.");
    }
    return {
      ok:true,
      entityId:id,
      data:{
        ...data,
        obras:(data.obras || []).filter(item => String(item?.id || "") !== id),
      },
    };
  }

  const sent = command.payload?.project || {};
  const id = String(sent.id || "").trim();
  const current = projectById(data, id);
  const restricted = Boolean(command.actorRole) && command.actorRole !== "admin";
  if (restricted && !current) return fail("Somente o administrador pode cadastrar uma obra.");
  // Perfil restrito: os dados de contrato vêm do registro vigente, nunca do formulário.
  const raw = restricted
    ? { ...current, ...Object.fromEntries(registrationFields.filter(field => Object.prototype.hasOwnProperty.call(sent, field)).map(field => [field, sent[field]])) }
    : sent;
  const patch = editablePatch(raw);
  if (!id) return fail("A obra precisa de uma identificação única.");
  if (current && versionOf(current) !== Number(command.expectedVersion)) {
    return fail("A obra foi alterada por outra pessoa. Atualize a tela.");
  }
  if (!current && Number(command.expectedVersion || 0) !== 0) {
    return fail("A versão inicial da obra é inválida.");
  }
  const name = String(raw.name || "").trim();
  if (!name) return fail("Informe o nome da obra.");
  if ((data.obras || []).some(item =>
    String(item?.id || "") !== id
    && String(item?.name || "").trim().toLocaleLowerCase("pt-BR")
      === name.toLocaleLowerCase("pt-BR")
  )) return fail("Já existe uma obra com este nome.");
  if (financialNumbers.some(field => !nonNegative(raw[field]))) {
    return fail("Valores contratuais, parcelas e percentuais não podem ser negativos.");
  }
  if (Number(raw.adminPercentage || 0) > 100) {
    return fail("O percentual de administração não pode superar 100%.");
  }
  if (!validDate(raw.contractStart) || !validDate(raw.contractEnd)
      || !validDate(raw.entradaDate) || !validDate(raw.startDate)) {
    return fail("A obra contém uma data inválida.");
  }
  if (raw.contractStart && raw.contractEnd
      && String(raw.contractEnd) < String(raw.contractStart)) {
    return fail("O término do contrato não pode anteceder o início.");
  }
  const validationErrors=validateProjectForm(raw,{requireComplete:false});
  if(raw.adminFieldEngineeringCategoryId&&!workExpenseCategories(data).some(category=>category.v===raw.adminFieldEngineeringCategoryId))return fail('A categoria de engenharia de campo não existe no cadastro de despesas. Confira a origem.');
  if(Object.keys(validationErrors).length){
    return fail(Object.values(validationErrors)[0]);
  }
  const project = {
    ...(current || {}),
    ...patch,
    // Aditivos só mudam pelos comandos próprios (contract-amendments.js):
    // um formulário de obra aberto com dados antigos não pode apagá-los.
    aditivosContrato:Array.isArray(current?.aditivosContrato) ? current.aditivosContrato : [],
    id,
    name,
    contractValue:Number(raw.contractValue || 0),
    adminPercentage:Number(raw.adminPercentage || 0),
    parcelaMensal:Number(raw.parcelaMensal || 0),
    totalParcelas:Number(raw.totalParcelas || 0),
    diaVenc1:Number(raw.diaVenc1 || 0),
    diaVenc2:Number(raw.diaVenc2 || 0),
    entrada:Number(raw.entrada || 0),
    hasCaixa:!!raw.hasCaixa,
    version:versionOf(current) + 1,
    createdAt:current?.createdAt || now,
    createdById:current?.createdById || actorId,
    createdBy:current?.createdBy || actorName,
    updatedAt:now,
    updatedById:actorId,
    updatedBy:actorName,
    operationalHistory:[...(current?.operationalHistory||[]),...(current&&String(current.faseId||"")!==String(patch.faseId||current.faseId||"")?[{type:"phase_changed",from:current.faseId||"",to:patch.faseId||"",at:now,byId:actorId,by:actorName}]:[])].slice(-500),
  };
  return {
    ok:true,
    entityId:id,
    data:{
      ...data,
      obras:current
        ? (data.obras || []).map(item => String(item?.id || "") === id ? project : item)
        : [...(data.obras || []), project],
    },
  };
};
