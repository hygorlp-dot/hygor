import {canReadMovementDocument,canDocumentMovement,movementDocumentTransaction} from '../src/domains/conciliacao/movement-documents.js';
import {canApprovePayableInvoice,canRecordPayable} from '../src/domains/financeiro/payable-access.js';
import {canManageCompanyPayroll} from '../src/domains/ponto/permissions.js';
import {contractCommandScope,RECORD_COMMAND_TYPES} from '../src/domains/comercial/contracts/record-commands.js';
import {thirdPartyInvoiceLinkWork} from '../src/domains/financeiro/workflows.js';
import {folderAccess} from '../src/domains/arquivos/access.js';
import {ACCOUNTING_COMMAND_TYPES,canUseCompanyAccounting} from '../src/domains/financeiro/accounting-indicators.js';
import {BASELINE_COMMAND,BASELINE_COMMAND_TYPES} from '../src/domains/planejamento/approved-baseline.js';
import {closingCorrectionScope} from "../src/domains/financeiro/closing-correction.js";
import { OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import {COST_CONTROL_COMMAND_TYPES,costControlWorkId} from '../src/domains/financeiro/cost-control.js';
import { canOperateTechnicalMeasurement } from "../src/domains/medicoes/permissions.js";
import { EQUIPMENT_COMMAND_TYPES, equipmentCommandObraId, equipmentCommandStoredObraIds } from "../src/domains/equipamentos/commands.js";
import { PATRIMONY_COMMAND_TYPES } from "../src/domains/patrimonio/commands.js";
import {
  CLIENT_MEASUREMENT_COMMAND_TYPES,
  clientMeasurementCommandObraId,
} from "../src/domains/financeiro/measurement-commands.js";
import {
  COMPANY_EXPENSE_COMMAND_TYPES,
  EXPENSE_COMMAND_TYPES,
  expenseCommandObraId,
} from "../src/domains/financeiro/expense-commands.js";
import {
  WORK_CASH_COMMAND_TYPES,
  workCashCommandObraId,
} from "../src/domains/financeiro/work-cash-commands.js";
import {
  PAYABLE_PAYMENT_COMMAND_TYPES,
  payablePaymentCommandObraId,
  paymentProofTouchesInvoice,
} from "../src/domains/financeiro/payable-payment-commands.js";
import {
  PURCHASE_CANCELLATION_COMMAND_TYPES,
  purchaseCancellationCommandObraId,
} from "../src/domains/compras/purchase-cancellation-command.js";
import {
  BANK_TRANSACTION_COMMAND_TYPES,
} from "../src/domains/conciliacao/transaction-commands.js";
import {
  THIRD_PARTY_COMMAND_TYPES,
  thirdPartyCommandObraId,
} from "../src/domains/financeiro/third-party-commands.js";
import {
  INVOICE_COMMAND_TYPES,
  invoiceCommandObraId,
} from "../src/domains/financeiro/invoice-commands.js";
import {
  PURCHASE_ORDER_COMMAND_TYPES,
  purchaseOrderCommandObraId,
} from "../src/domains/compras/purchase-order-commands.js";
import {
  PURCHASE_REQUEST_COMMAND_TYPES,
  purchaseRequestCommandObraId,
} from "../src/domains/compras/purchase-request-commands.js";
import {SUPPLIER_COMMAND_TYPES,supplierCommandObraId} from "../src/domains/compras/supplier-commands.js";
import {MATERIAL_COMMAND_TYPES,materialCommandObraId} from "../src/domains/compras/material-commands.js";
import {
  RESCISSION_COMMAND_TYPES,
  rescissionCommandObraId,
} from "../src/domains/rh/rescission-commands.js";
import {
  EMPLOYEE_COMMAND_TYPES,
  employeeCommandObraId,
  employeeCommandTarget,
} from "../src/domains/rh/employee-commands.js";
import {
  ADVANCE_COMMAND_TYPES,
  advanceCommandObraId,
} from "../src/domains/rh/advance-commands.js";
import {
  PAYROLL_CLOSING_COMMAND_TYPES,
  payrollClosingCommandObraId,
} from "../src/domains/ponto/payroll-closing.js";
import {
  AMENDMENT_COMMAND_TYPES,
  amendmentCommandObraId,
} from "../src/domains/obras/contract-amendments.js";
import {
  COMPANY_CONFIG_COMMAND_TYPES,
} from "../src/domains/config/company-config-commands.js";
import {
  PROJECT_COMMAND_TYPES,
  canEditProject,
  projectCommandObraId,
} from "../src/domains/obras/project-commands.js";
import {
  CONFERENCE_COMMAND_TYPES,
  conferenceCommandObraId,
} from "../src/domains/qualidade/conference-commands.js";
import {
  LICENSING_COMMAND_TYPES,
  LICENSING_COMPANY_COMMAND_TYPES,
  licensingCommandObraId,
} from "../src/domains/licenciamento/commands.js";
import {
  APPROVAL_COMMAND_TYPES,
  approvalCommandObraId,
} from "../src/domains/aprovacoes/approval-commands.js";
import {
  PAPEIS_CONTRATO_FORNECIMENTO,
  SUPPLY_CONTRACT_COMMAND_TYPES,
} from "../src/domains/compras/supply-contracts.js";
import {
  STOCK_COMMAND_TYPES,
  STOCK_COMPANY_COMMAND_TYPES,
  stockCommandObraId,
} from "../src/domains/estoque/commands.js";

import { ENGINEERING_COMMAND_TYPES } from "../src/domains/projetos/commands.js";
import { FILE_COMMAND_TYPES, FILE_BATCH_COMMAND } from "../src/domains/arquivos/commands.js";
import { podeAcessarAba } from '../src/domains/administracao/abas-acesso.js';
import { D4_ACTION, isD4Restricted } from '../src/domains/administracao/d4-action-restrictions.js';
import { hasGrantedOperationalCommand } from "./command-role-policy.js";
import { validateFileCabinetScope } from "./work-file-cabinet-policy.js";
import { validateEngineeringScope } from "./engineering-project-policy.js";

const operationalCommandObraId=(data={},command={})=>{
  if(COST_CONTROL_COMMAND_TYPES.has(command.type))return costControlWorkId(data,command);
  const payload=command?.payload||{};
  if(command.type===OPERATIONAL_COMMAND.COMPLETED_PURCHASE_RECORDED)return String(payload.obraId||'');
  if(PATRIMONY_COMMAND_TYPES.has(command?.type))return "";
  if(EQUIPMENT_COMMAND_TYPES.has(command?.type))return equipmentCommandObraId(data,command);
  if(CLIENT_MEASUREMENT_COMMAND_TYPES.has(command?.type))return clientMeasurementCommandObraId(data,command);
  if(EXPENSE_COMMAND_TYPES.has(command?.type))return expenseCommandObraId(data,command);
  if(WORK_CASH_COMMAND_TYPES.has(command?.type))return workCashCommandObraId(data,command);
  if(PAYABLE_PAYMENT_COMMAND_TYPES.has(command?.type))return payablePaymentCommandObraId(data,command);
  if(PURCHASE_CANCELLATION_COMMAND_TYPES.has(command?.type))return purchaseCancellationCommandObraId(data,command);
  if(THIRD_PARTY_COMMAND_TYPES.has(command?.type))return thirdPartyCommandObraId(data,command);
  if(INVOICE_COMMAND_TYPES.has(command?.type))return invoiceCommandObraId(data,command);
  if(PURCHASE_ORDER_COMMAND_TYPES.has(command?.type))return purchaseOrderCommandObraId(data,command);
  if(PURCHASE_REQUEST_COMMAND_TYPES.has(command?.type))return purchaseRequestCommandObraId(data,command);
  if(SUPPLIER_COMMAND_TYPES.has(command?.type))return supplierCommandObraId(data,command);
  if(MATERIAL_COMMAND_TYPES.has(command?.type))return materialCommandObraId(data,command);
  if(RESCISSION_COMMAND_TYPES.has(command?.type))return rescissionCommandObraId(data,command);
  if(EMPLOYEE_COMMAND_TYPES.has(command?.type))return employeeCommandObraId(data,command);
  if(ADVANCE_COMMAND_TYPES.has(command?.type))return advanceCommandObraId(data,command);
  if(PAYROLL_CLOSING_COMMAND_TYPES.has(command?.type))return payrollClosingCommandObraId(data,command);
  if(AMENDMENT_COMMAND_TYPES.has(command?.type))return amendmentCommandObraId(data,command);
  if(PROJECT_COMMAND_TYPES.has(command?.type))return projectCommandObraId(data,command);
  if(CONFERENCE_COMMAND_TYPES.has(command?.type))return conferenceCommandObraId(data,command);
  if(LICENSING_COMMAND_TYPES.has(command?.type))return licensingCommandObraId(data,command);
  if(STOCK_COMMAND_TYPES.has(command?.type))return stockCommandObraId(data,command);
  if(APPROVAL_COMMAND_TYPES.has(command?.type))return approvalCommandObraId(data,command);
  if(command?.type===OPERATIONAL_COMMAND.COMMERCIAL_CONTRACT_ACTIVATED)return String(payload?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED)return String(payload?.measurement?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED)return String((data?.medicoesObra||[]).find(item=>item.id===payload?.measurementId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED)return String(payload?.report?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.FIELD_REPORT_CANCELLED)return String((data?.rdos||[]).find(item=>item.id===payload?.reportId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED)return String((data?.rdos||[]).find(item=>item.id===payload?.reportId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED)return String(payload?.record?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.PROGRESS_RECORD_CANCELLED)return String((data?.progressRecords||[]).find(item=>item.id===payload?.recordId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_COMPLETED)return String((data?.weeklyCommitments||[]).find(item=>item.id===payload?.commitmentId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_RELEASED)return String((data?.weeklyCommitments||[]).find(item=>item.id===payload?.commitmentId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_CREATED)return String(payload?.commitment?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED)return String((data?.pedidos||[]).find(item=>item.id===payload?.pedidoId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.MANUAL_RECEIPT_CREATED)return String(payload?.receipt?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.MANUAL_RECEIPT_REVERSED)return String((data?.payments||[]).find(item=>item.id===payload?.receiptId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.QUALITY_PLAN_GENERATED)return String(payload?.records?.[0]?.obraId||"");
  if([OPERATIONAL_COMMAND.QUALITY_ITEM_INSPECTED,OPERATIONAL_COMMAND.QUALITY_NONCONFORMITY_RESOLVED,OPERATIONAL_COMMAND.QUALITY_RECORD_RELEASED,OPERATIONAL_COMMAND.QUALITY_RECORD_DETAILS_UPDATED].includes(command?.type))return String((data?.qualidadeRegistros||[]).find(item=>item.id===payload?.recordId)?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED)return String(payload?.analysis?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.SAFETY_WORK_PERMIT_SAVED)return String(payload?.permit?.obraId||"");
  if(command?.type===OPERATIONAL_COMMAND.LOOKAHEAD_CREATED)return String(payload?.lookahead?.obraId||"");
  if([OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_ADDED,OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_RELEASED,OPERATIONAL_COMMAND.LOOKAHEAD_PACKAGE_COMMITTED].includes(command?.type))return String((data?.lookaheadWindows||[]).find(item=>item.id===payload?.lookaheadId)?.obraId||"");
  return "";
};

export const validateOperationalCommandScope=({user={},data={},command={}}={})=>{
  const payload=command.payload;
  const profile=data.usuarios?.find(item=>item.id===user.id)||user;
  const granted=user.active!==false&&profile.active!==false&&hasGrantedOperationalCommand(command.type,profile);
  const roleOrGranted=roles=>roles.includes(user.role)||granted;
  const companyRoleOrGranted=roles=>roles.includes(user.role)||(granted&&!user.obraId&&!profile.obraId);
  if(command.type===OPERATIONAL_COMMAND.COMPLETED_PURCHASE_RECORDED){
    const work=String(payload?.obraId||'');
    if(!roleOrGranted(['admin','compras'])||user.active===false||profile.active===false||
      !podeAcessarAba(user,'cmp')||!work||!(data.obras||[]).some(item=>item.id===work)||
      (user.obraId&&user.obraId!==work))return {ok:false,error:'Sem acesso para registrar compras nesta obra.'};
    if(payload.pagamento&&(isD4Restricted(profile,D4_ACTION.REGISTER_PAYMENT)||
      !canRecordPayable(user,user.role==='admin'?'nota':'pedido',work)||
      (payload.pagamento.transacaoId&&(!podeAcessarAba(user,'conc')||user.obraId)))){
      return {ok:false,error:'Seu perfil não pode registrar esta baixa ou vincular o extrato.'};
    }
    return {ok:true,obraId:work,scope:'work'};
  }
  if(command.type===OPERATIONAL_COMMAND.MOVEMENT_DOCUMENT_REGISTERED){
    const transaction=movementDocumentTransaction(data,payload?.transactionId);
    const allowed=canReadMovementDocument({...user,d4ActionRestrictions:profile.d4ActionRestrictions},payload?.kind,granted)&&canDocumentMovement(transaction);
    return allowed?{ok:true,obraId:'',scope:'company'}:{ok:false,error:'Seu perfil não pode registrar documentos neste movimento.'};
  }
  if(command.type===OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED&&Array.isArray(payload?.changes)&&
    payload.changes.some(change=>isD4Restricted(profile,change?.action==='receive'?D4_ACTION.REGISTER_RECEIPT:
      change?.action==='reverse_all'?D4_ACTION.REVERSE_RECEIPT:undefined))){
    return {ok:false,error:'Seu perfil possui restrição para alterar este recebimento.'};
  }
  const invoiceAction=command.type===OPERATIONAL_COMMAND.INVOICE_APPROVED?D4_ACTION.APPROVE_INVOICE:
    payload?.targetType==='nota'&&command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED?D4_ACTION.REGISTER_PAYMENT:
    payload?.targetType==='nota'&&command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_REVERSED?D4_ACTION.REVERSE_PAYMENT:undefined;
  if(isD4Restricted(profile,invoiceAction))return {ok:false,error:'Seu perfil possui restrição para esta ação na nota fiscal.'};
  if(command.type===OPERATIONAL_COMMAND.THIRD_PARTY_INVOICE_LINKED){
    const work=thirdPartyInvoiceLinkWork(data,{medicaoTercId:command.payload?.measurementId,notaFiscalId:command.payload?.invoiceId});
    if(!work.ok)return work;
    if(user.active===false||(user.obraId&&String(user.obraId)!==work.obraId))return {ok:false,error:'Esta obra não está disponível no seu escopo operacional.'};
  }
  if(command.type===OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED)return user.active!==false&&user.role==='admin'&&!user.obraId&&podeAcessarAba(user,'conc')?{ok:true,obraId:'',scope:'company'}:{ok:false,error:'A reversão bancária exige administrador sem restrição de obra e acesso à Conciliação.'};
  if(['GARANTIA_TERCEIRO_DEFINIDA','GARANTIA_TERCEIRO_LIBERADA','GARANTIA_TERCEIRO_PAGA'].includes(command.type)){
    const obraId=thirdPartyCommandObraId(data,command);
    return user.active!==false&&roleOrGranted(['admin','financeiro'])&&(podeAcessarAba(user,'fin')||podeAcessarAba(user,'terc'))&&Boolean(obraId)&&(!user.obraId||String(user.obraId)===obraId)?{ok:true,obraId,scope:'work'}:{ok:false,error:'Seu perfil não pode operar a garantia desta obra.'};
  }
  if(RECORD_COMMAND_TYPES.has(command.type)){
    if(!podeAcessarAba(user,'com_deals')&&!podeAcessarAba(user,'com_contratos'))return {ok:false,error:'Seu perfil não possui acesso aos contratos comerciais.'};
    const access=contractCommandScope(data,command,user,granted);
    if(!access.ok)return {ok:false,error:access.reason};
    const current=(data.commercialContractRecords||[]).find(r=>r.id===command.payload?.id);
    const workId=command.payload?.record?.obraId||current?.obraId||'';
    const refs=[...(command.payload?.files||[]),...(command.payload?.signed?[command.payload.signed]:[])];
    for(const ref of refs){
      const cabinet=(data.workFileCabinets||[]).find(c=>c.obraId===workId&&(c.documents||[]).some(d=>d.id===ref.documentId&&(d.revisions||[]).some(r=>r.id===ref.revisionId)));
      const document=cabinet?.documents.find(d=>d.id===ref.documentId);
      if(!cabinet||document.deletedAt||document.trash||!folderAccess(cabinet,document.folderId,user))return {ok:false,error:'Documento indisponível ou fora do seu acesso nos Arquivos da obra.'};
    }
    return access;
  }
  if(ACCOUNTING_COMMAND_TYPES.has(command.type))return canUseCompanyAccounting(user,granted)&&podeAcessarAba(user,'fin')?{ok:true,scope:'company',obraId:''}:{ok:false,error:'A base contábil da empresa exige administrador ou financeiro com acesso geral, sem vínculo restrito a uma obra.'};
  if(BASELINE_COMMAND_TYPES.has(command.type)){
    const obraId=String(command.payload?.obraId||'');
    const roles=command.type===BASELINE_COMMAND.SCHEDULE_BASELINE_APPROVED?['admin','diretoria']:['admin','diretoria','engenheiro','engenheiro_auditor','planejamento'];
    return user.active!==false&&roleOrGranted(roles)&&podeAcessarAba(user,'plan')&&(!user.obraId||String(user.obraId)===obraId)&&(data.obras||[]).some(row=>row.id===obraId)?{ok:true,obraId,scope:'work'}:{ok:false,error:'Seu perfil não pode operar a linha de base desta obra.'};
  }
  if(command.type===OPERATIONAL_COMMAND.CLOSING_SOURCE_CORRECTED)return closingCorrectionScope({user,data,command,granted});
  if(command.type?.startsWith('DOSSIE_')){
    const obraId=String(command.payload?.obraId||'');
    return user.active!==false&&roleOrGranted(['admin','engenheiro'])&&podeAcessarAba(user,'licenca')&&(!user.obraId||user.obraId===obraId)&&(data.obras||[]).some(item=>item.id===obraId)?{ok:true,obraId,scope:'work'}:{ok:false,error:'Seu perfil não pode alterar o licenciamento desta obra.'};
  }
  if(ENGINEERING_COMMAND_TYPES.has(command.type))return validateEngineeringScope({user,data,command});
  if(FILE_COMMAND_TYPES.has(command.type))return validateFileCabinetScope({user,data,command,granted});
  if(command.type===OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED&&Object.hasOwn(command.payload||{},"pendingSuggestion")&&!podeAcessarAba(user,"rdo")){
    return {ok:false,error:"Seu perfil não possui acesso ao Diário de Obra."};
  }
  if(command.type===OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED&&!podeAcessarAba(user,"medicoes")){
    return {ok:false,error:"Seu perfil não tem acesso a Medições a faturar."};
  }
  const obraId=operationalCommandObraId(data,command);
  if(command.type===OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_DISCOUNT_REVISED){
    return user.active!==false&&roleOrGranted(['admin','financeiro'])&&podeAcessarAba(user,'equip_fin')&&Boolean(obraId)
      &&(user.role==='admin'||!user.obraId||String(user.obraId)===obraId)
      ?{ok:true,obraId,scope:'work'}:{ok:false,error:'Seu perfil não pode revisar o desconto desta fatura.'};
  }
  if(command.type===OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_RECEIPTS_CHANGED&&user.obraId&&user.role!=="admin"){
    const ids=new Set((data.medicoes||[]).filter(item=>String(item.obraId)===String(user.obraId)).map(item=>item.id));
    const changes=command.payload?.changes;
    if(!Array.isArray(changes)||changes.some(change=>!ids.has(change?.measurementId))){
      return {ok:false,error:"Há parcelas fora do seu escopo de obra."};
    }
  }
  if(command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED&&
    !canRecordPayable(user,command.payload?.targetType,obraId,undefined,granted)){
    return {ok:false,error:"Seu perfil não pode registrar pagamentos desta obrigação."};
  }
  // Anexar comprovante segue a mesma permissão de quem registra a baixa.
  if(command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED&&
    (!canRecordPayable(user,command.payload?.targetType||"pedido",obraId,undefined,granted)||
      (paymentProofTouchesInvoice(data,command.payload)&&
        (!canRecordPayable(user,"nota",obraId,undefined,granted)||isD4Restricted(profile,D4_ACTION.REGISTER_PAYMENT))))){
    return {ok:false,error:"Seu perfil não pode anexar comprovantes a esta baixa."};
  }
  if(command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_REVERSED&&command.payload?.targetType==="nota"&&
    !canRecordPayable(user,"nota",obraId,undefined,granted)){
    return {ok:false,error:"Seu perfil não pode estornar pagamentos desta nota."};
  }
  if(command.type===OPERATIONAL_COMMAND.INVOICE_APPROVED&&!canApprovePayableInvoice(user,obraId,granted)){
    return {ok:false,error:"Seu perfil não pode aprovar esta nota fiscal."};
  }
  if(COST_CONTROL_COMMAND_TYPES.has(command.type)){
    if(command.type===OPERATIONAL_COMMAND.SERVICE_COMMITMENT_LINK_SAVED&&(user.active===false||!podeAcessarAba(user,'fin')))return {ok:false,error:'Seu perfil não pode vincular compromissos à previsão.'};
    const allowed=roleOrGranted(['admin','financeiro'])&&(user.role==='admin'||!user.obraId||String(user.obraId)===obraId);
    return allowed&&Boolean(obraId)&&Boolean((data.obras||[]).find(w=>w.id===obraId))?{ok:true,obraId,scope:'work'}:{ok:false,error:'Seu perfil não pode revisar custos desta obra.'};
  }
  if(command.type===OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED){
    return user?.role==="admin"
      ?{ok:true,obraId,scope:"work"}
      :{ok:false,error:"Somente o administrador pode reabrir um Diário de Obra concluído."};
  }
  if([OPERATIONAL_COMMAND.EQUIPMENT_REGISTRY_MIGRATED,OPERATIONAL_COMMAND.EQUIPMENT_REGISTRY_CLASSIFIED].includes(command.type)){
    return user?.role==="admin"
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Somente o administrador pode iniciar a migração do cadastro físico de equipamentos."};
  }
  if(command.type===OPERATIONAL_COMMAND.BANK_STATEMENT_ACCOUNT_LINKED){
    return user?.role==="admin"&&!user.obraId&&user.active!==false&&podeAcessarAba(user,"conc")
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode associar extratos a contas da empresa."};
  }
  if(BANK_TRANSACTION_COMMAND_TYPES.has(command.type)){
    return companyRoleOrGranted(["admin","financeiro"])
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode alterar transações bancárias da empresa."};
  }
  if(command.type===OPERATIONAL_COMMAND.PROJECT_EXPENSE_DUE_DATE_SET){
    const allowed=user.active!==false&&roleOrGranted(["admin","financeiro"])&&podeAcessarAba(user,"fin")&&
      (!user.obraId||String(user.obraId)===obraId)&&(data.obras||[]).some(work=>String(work.id)===obraId);
    return allowed?{ok:true,obraId,scope:"work"}:{ok:false,error:"Seu perfil não pode alterar o vencimento desta despesa."};
  }
  if(COMPANY_EXPENSE_COMMAND_TYPES.has(command.type)){
    return companyRoleOrGranted(["admin","financeiro"])
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode alterar despesas corporativas."};
  }
  if(EXPENSE_COMMAND_TYPES.has(command.type)&&user?.role==="compras"&&
    (user.active===false||!podeAcessarAba(user,"dre")||!(data.obras||[]).some(work=>String(work.id)===obraId))){
    return {ok:false,error:"Suprimentos precisa de acesso ao DRE por obra para alterar esta despesa."};
  }
  if(COMPANY_CONFIG_COMMAND_TYPES.has(command.type)){
    return user?.role==="admin"
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Somente o administrador pode alterar as configurações da empresa."};
  }
  if(SUPPLY_CONTRACT_COMMAND_TYPES.has(command.type)){
    return companyRoleOrGranted(PAPEIS_CONTRATO_FORNECIMENTO)
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode alterar contratos de fornecimento."};
  }
  if(SUPPLIER_COMMAND_TYPES.has(command.type)){
    return companyRoleOrGranted(["admin","compras","financeiro"])
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode alterar fornecedores da empresa."};
  }
  if(MATERIAL_COMMAND_TYPES.has(command.type)){
    return companyRoleOrGranted(["admin","compras","engenheiro","engenheiro_auditor"])
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode alterar o catálogo de insumos."};
  }
  if(LICENSING_COMPANY_COMMAND_TYPES.has(command.type)){
    return companyRoleOrGranted(["admin","engenheiro"])
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode alterar o cadastro de condomínios."};
  }
  if(STOCK_COMPANY_COMMAND_TYPES.has(command.type)){
    return companyRoleOrGranted(["admin","compras","engenheiro","engenheiro_auditor"])
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode alterar as composições de serviço."};
  }
  if(PROJECT_COMMAND_TYPES.has(command.type)){
    if(user?.role==="admin")return {ok:true,obraId,scope:"company"};
    // Engenharia só edita obra existente e dentro da obra atribuída.
    return command.type===OPERATIONAL_COMMAND.PROJECT_SAVED&&Boolean(obraId)&&canEditProject(user,obraId,granted)&&(data.obras||[]).some(item=>String(item?.id||"")===obraId)
      ?{ok:true,obraId,scope:"work"}
      :{ok:false,error:"Seu perfil só pode editar o cadastro de uma obra existente do seu escopo."};
  }
  if(RESCISSION_COMMAND_TYPES.has(command.type)&&!obraId){
    return companyRoleOrGranted(["admin","rh"])
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Seu perfil não pode alterar rescisões sem vínculo de obra."};
  }
  if(EMPLOYEE_COMMAND_TYPES.has(command.type)){
    const { payMode, raw: rawEmployee, current: currentEmployee } = employeeCommandTarget(data, command);
    if (payMode && (!currentEmployee || Object.hasOwn(command.payload || {}, "employee"))) {
      return { ok:false, error:"Selecione um funcionário cadastrado para definir a modalidade." };
    }
    const currentObraId = String(currentEmployee?.obra || "").trim();
    const nextObraId = payMode ? currentObraId : String(rawEmployee.obra || "").trim();
    const targetObra = nextObraId || currentObraId;
    if (user?.role !== "admin" && user?.obraId) {
      const scopeObra = String(user.obraId).trim();
      if ((currentEmployee && currentObraId !== scopeObra) || nextObraId !== scopeObra) {
        return { ok:false, error:"Esta obra não está disponível no seu escopo operacional." };
      }
    }
    return (targetObra?roleOrGranted(["admin","rh"]):companyRoleOrGranted(["admin","rh"]))
      ?{ok:true,obraId:targetObra,scope:targetObra?"work":"company"}
      :{ok:false,error:"Seu perfil não pode alterar cadastros de funcionários."};
  }
  if(command.type===OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED&&user?.role!=="admin"&&user?.obraId){
    const report=(data?.rdos||[]).find(item=>String(item.id)===String(payload?.report?.id||""));
    if(report&&String(report.obraId||"")!==String(user.obraId))return {ok:false,error:"Este diário pertence a outra obra."};
  }
  if(ADVANCE_COMMAND_TYPES.has(command.type)){
    if(user?.role!=="admin"&&user?.obraId&&obraId!==String(user.obraId)){
      return {ok:false,error:"Esta obra não está disponível no seu escopo operacional."};
    }
    return (obraId?roleOrGranted(["admin","rh"]):companyRoleOrGranted(["admin","rh"]))
      ?{ok:true,obraId,scope:obraId?"work":"company"}
      :{ok:false,error:"Seu perfil não pode alterar adiantamentos de funcionários."};
  }
  // Fechar/reabrir a quinzena cria e cancela obrigações de toda a empresa
  // (um título por funcionário, rateado entre obras): escopo corporativo.
  if(PAYROLL_CLOSING_COMMAND_TYPES.has(command.type)){
    return canManageCompanyPayroll(user,granted)
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"Para alterar títulos da folha, é preciso acesso à Folha da empresa inteira."};
  }
  if(PATRIMONY_COMMAND_TYPES.has(command.type)){
    const roleAllowed=companyRoleOrGranted(["admin","financeiro","compras"]);
    const companyScope=user?.role==="admin"||!user?.obraId;
    return roleAllowed&&companyScope
      ?{ok:true,obraId:"",scope:"company"}
      :{ok:false,error:"O patrimônio da empresa exige perfil administrativo, financeiro ou compras sem restrição de obra."};
  }
  if(EQUIPMENT_COMMAND_TYPES.has(command.type)&&!obraId){
    return user?.role==="admin"||!user?.obraId
      ? {ok:true,obraId:"",scope:"company"}
      : {ok:false,error:"Um perfil vinculado a obra não pode alterar um equipamento corporativo sem lotação."};
  }
  if(EQUIPMENT_COMMAND_TYPES.has(command.type)&&user?.role!=="admin"&&user?.obraId&&
    equipmentCommandStoredObraIds(data,command).some(id=>id!==String(user.obraId))){
    return {ok:false,error:"Não é permitido alterar um registro de equipamento de outra obra ou da empresa."};
  }
  if(command.type===OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_SAVED&&user?.role!=="admin"&&user?.obraId){
    const targetObraId=String(payload?.rental?.obraId||"").trim();
    // workId e rentalSiteReferences enviados pela tela são descartados pelo comando.
    if(targetObraId&&targetObraId!==String(user.obraId)){
      return {ok:false,error:"Não é permitido mover uma locação para outra obra fora do seu escopo."};
    }
  }
  if(!obraId)return {ok:false,error:"O comando operacional precisa estar vinculado a uma obra existente."};
  const isMeasurement=[OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED,OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED].includes(command.type);
  const allowed=isMeasurement
    ? canOperateTechnicalMeasurement(user,obraId,granted)
    // Liberar anexo ao cliente segue o cadastro de acessos: quem administra uma obra só não libera o de outra.
    : command.type===OPERATIONAL_COMMAND.INVOICE_DOCUMENT_PUBLICATION_SET?!user?.obraId||String(user.obraId)===obraId
    : user?.role==="admin"||!user?.obraId||String(user.obraId)===obraId;
  return allowed?{ok:true,obraId}:{ok:false,error:"Esta obra não está disponível no seu escopo operacional."};
};

// Compatibility for batches already uploaded by an open pre-fix browser.
// Only the exact historical UUID format is canonicalized; other keys retain validation.
export function operationalIdempotencyKey(command){
  const key=String(command?.idempotencyKey||'');
  return command?.type===FILE_BATCH_COMMAND&&/^files-batch:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)
    ?key.replace('files-batch:','files-batch-'):key;
}
