import {applyMovementDocument,MOVEMENT_DOCUMENT_COMMAND} from '../conciliacao/movement-documents.js';
import {applyAccountingCommand,ACCOUNTING_COMMAND} from '../financeiro/accounting-indicators.js';
import {applyContractRecordCommand,RECORD_COMMANDS} from '../comercial/contracts/record-commands.js';
import {applyBaselineCommand,BASELINE_COMMAND} from '../planejamento/approved-baseline.js';
import {validateProduction,productionSignature} from '../diario-obra/production.js';
// Comandos operacionais são a fronteira transitória entre o LegacyApp e uma
// persistência por agregado. Eles são puros para poderem ser exercitados sem
// navegador e, principalmente, não fazem "last write wins" para a mesma
// entidade. A migração do endpoint para comandos usa este mesmo contrato.
import {applyCostControlCommand,COST_CONTROL_COMMAND} from '../financeiro/cost-control.js';
import {purchaseWorkflow} from '../compras/workflow-advisories.js';
import {recordCompletedPurchase} from '../compras/completed-purchase.js';
import {applyClosingCorrection,CLOSING_CORRECTION_COMMAND} from '../financeiro/closing-correction.js';
import {
  manterPercentualAnterior,
  normalizeTechnicalMeasurement,
  rebuildTechnicalMeasurementProjection,
  technicalMeasurementAuditEvent,
  validateTechnicalMeasurement,
} from "../medicoes/index.js";
import { inactive } from "../financeiro/workflows.js";
import { cancelProgressRecord, completeWeeklyCommitment, createProgressRecord, createWeeklyCommitment, releaseWeeklyCommitment } from "../producao/mutations.js";
import { buildQualityProjection, canReleaseForMeasurement } from "../qualidade/calculations.js";
import { validateActivitySafety } from "../seguranca/calculations.js";
import { addConstraint, commitWorkPackage, createLookahead, releaseConstraint } from "../lookahead/commands.js";
import { applyEquipmentCommand, EQUIPMENT_COMMAND, EQUIPMENT_COMMAND_TYPES } from "../equipamentos/commands.js";
import { applyPatrimonyCommand, PATRIMONY_COMMAND } from "../patrimonio/commands.js";
import { createManualReceipt, reverseManualReceipt } from "../dre/mutations.js";
import {
  applyClientMeasurementCommand,
  CLIENT_MEASUREMENT_COMMAND,
} from "../financeiro/measurement-commands.js";
import { activateCommercialContract } from "../comercial/contract-activation.js";
import { applyExpenseCommand, EXPENSE_COMMAND } from "../financeiro/expense-commands.js";
import { applyWorkCashCommand, WORK_CASH_COMMAND } from "../financeiro/work-cash-commands.js";
import {
  applyPayablePaymentCommand,
  PAYABLE_PAYMENT_COMMAND,
} from "../financeiro/payable-payment-commands.js";
import {
  applyPurchaseCancellationCommand,
  PURCHASE_CANCELLATION_COMMAND,
} from "../compras/purchase-cancellation-command.js";
import {
  conversionFactorOf,
  purchaseUnitOf,
  referencePricePerPurchaseUnit,
  referenceUnitCostOf,
} from "../compras/unit-conversion.js";
import {
  applyBankTransactionCommand,
  BANK_TRANSACTION_COMMAND,
} from "../conciliacao/transaction-commands.js";
import {
  applyThirdPartyCommand,
  THIRD_PARTY_COMMAND,
} from "../financeiro/third-party-commands.js";
import {
  applyInvoiceCommand,
  INVOICE_COMMAND,
} from "../financeiro/invoice-commands.js";
import {
  applyPurchaseOrderCommand,
  PURCHASE_ORDER_COMMAND,
} from "../compras/purchase-order-commands.js";
import {
  applyPurchaseRequestCommand,
  PURCHASE_REQUEST_COMMAND,
} from "../compras/purchase-request-commands.js";
import {applySupplierCommand,SUPPLIER_COMMAND} from "../compras/supplier-commands.js";
import {applyMaterialCommand,MATERIAL_COMMAND} from "../compras/material-commands.js";
import {
  applyRescissionCommand,
  RESCISSION_COMMAND,
} from "../rh/rescission-commands.js";
import {
  applyEmployeeCommand,
  EMPLOYEE_COMMAND,
} from "../rh/employee-commands.js";
import {
  applyAdvanceCommand,
  ADVANCE_COMMAND,
} from "../rh/advance-commands.js";
import {
  applyPayrollClosingCommand,
  PAYROLL_CLOSING_COMMAND,
} from "../ponto/payroll-closing.js";
import {
  applyAmendmentCommand,
  AMENDMENT_COMMAND,
} from "../obras/contract-amendments.js";
import {
  applyCompanyConfigCommand,
  COMPANY_CONFIG_COMMAND,
} from "../config/company-config-commands.js";
import {
  applyProjectCommand,
  PROJECT_COMMAND,
} from "../obras/project-commands.js";
import { fieldReportCompletion } from "../obras/field-report-workflow.js";
import { appendFieldReportSuggestion } from "../obras/field-report-suggestion.js";
import {
  applyLicensingCommand,
  LICENSING_COMMAND,
} from "../licenciamento/commands.js";
import {
  applyStockCommand,
  STOCK_COMMAND,
} from "../estoque/commands.js";
import { custoMedioPonderado } from "../estoque/calculations.js";
import {
  applyConferenceCommand,
  CONFERENCE_COMMAND,
} from "../qualidade/conference-commands.js";
import {
  applyApprovalCommand,
  APPROVAL_COMMAND,
} from "../aprovacoes/approval-commands.js";
import {
  applySupplyContractCommand,
  SUPPLY_CONTRACT_COMMAND,
} from "../compras/supply-contracts.js";
import { applyEngineeringCommand, ENGINEERING_COMMAND } from "../projetos/commands.js";
import { applyFileCommand, FILE_COMMAND } from "../arquivos/commands.js";
export const OPERATIONAL_COMMAND = Object.freeze({
  ...RECORD_COMMANDS,
  ...ACCOUNTING_COMMAND,
  ...BASELINE_COMMAND,
  ...CLOSING_CORRECTION_COMMAND,
  ...FILE_COMMAND,
  ...ENGINEERING_COMMAND,
  ...COST_CONTROL_COMMAND,
  TECHNICAL_MEASUREMENT_CREATED:"MEDICAO_TECNICA_CRIADA",
  TECHNICAL_MEASUREMENT_CANCELLED:"MEDICAO_TECNICA_CANCELADA",
  FIELD_REPORT_CHANGED:"RDO_CAMPO_ALTERADO",
  FIELD_REPORT_CANCELLED:"RDO_CANCELADO",
  FIELD_REPORT_REOPENED:"RDO_REABERTO",
  PURCHASE_RECEIPT_RECORDED:"PEDIDO_RECEBIMENTO_REGISTRADO",
  COMPLETED_PURCHASE_RECORDED:"COMPRA_REALIZADA_REGISTRADA",
  MANUAL_RECEIPT_CREATED:"RECEBIMENTO_MANUAL_CRIADO",
  MANUAL_RECEIPT_REVERSED:"RECEBIMENTO_MANUAL_ESTORNADO",
  ...CLIENT_MEASUREMENT_COMMAND,
  COMMERCIAL_CONTRACT_ACTIVATED:"CONTRATO_COMERCIAL_ATIVADO",
  ...EXPENSE_COMMAND,
  ...WORK_CASH_COMMAND,
  ...PAYABLE_PAYMENT_COMMAND,
  ...PURCHASE_CANCELLATION_COMMAND,
  ...APPROVAL_COMMAND,
  ...SUPPLY_CONTRACT_COMMAND,
  ...BANK_TRANSACTION_COMMAND,
  MOVEMENT_DOCUMENT_REGISTERED:MOVEMENT_DOCUMENT_COMMAND,
  ...THIRD_PARTY_COMMAND,
  ...INVOICE_COMMAND,
  ...PURCHASE_ORDER_COMMAND,
  ...PURCHASE_REQUEST_COMMAND,
  ...SUPPLIER_COMMAND,
  ...MATERIAL_COMMAND,
  ...RESCISSION_COMMAND,
  ...EMPLOYEE_COMMAND,
  ...ADVANCE_COMMAND,
  ...PAYROLL_CLOSING_COMMAND,
  ...AMENDMENT_COMMAND,
  ...COMPANY_CONFIG_COMMAND,
  ...PROJECT_COMMAND,
  ...LICENSING_COMMAND,
  ...STOCK_COMMAND,
  ...CONFERENCE_COMMAND,
  PROGRESS_RECORD_SAVED:"AVANCO_FISICO_REGISTRADO",
  PROGRESS_RECORD_CANCELLED:"AVANCO_FISICO_CANCELADO",
  WEEKLY_COMMITMENT_COMPLETED:"COMPROMISSO_SEMANAL_CONCLUIDO",
  WEEKLY_COMMITMENT_CREATED:"COMPROMISSO_SEMANAL_CRIADO",
  WEEKLY_COMMITMENT_RELEASED:"COMPROMISSO_SEMANAL_LIBERADO",
  QUALITY_PLAN_GENERATED:"PLANO_QUALIDADE_GERADO",
  QUALITY_ITEM_INSPECTED:"ITEM_QUALIDADE_INSPECIONADO",
  QUALITY_NONCONFORMITY_RESOLVED:"NAO_CONFORMIDADE_RESOLVIDA",
  QUALITY_RECORD_RELEASED:"FICHA_QUALIDADE_LIBERADA",
  QUALITY_RECORD_DETAILS_UPDATED:"FICHA_QUALIDADE_ATUALIZADA",
  SAFETY_RISK_ANALYSIS_SAVED:"APR_SALVA",
  SAFETY_WORK_PERMIT_SAVED:"PERMISSAO_TRABALHO_SALVA",
  LOOKAHEAD_CREATED:"LOOKAHEAD_CRIADO",
  LOOKAHEAD_CONSTRAINT_ADDED:"RESTRICAO_LOOKAHEAD_ADICIONADA",
  LOOKAHEAD_CONSTRAINT_RELEASED:"RESTRICAO_LOOKAHEAD_LIBERADA",
  LOOKAHEAD_PACKAGE_COMMITTED:"PACOTE_LOOKAHEAD_COMPROMETIDO",
  ...EQUIPMENT_COMMAND,
  ...PATRIMONY_COMMAND,
});

const receipts=data=>Array.isArray(data?.operationalCommandReceipts)?data.operationalCommandReceipts:[];
const versionOf=entity=>Number(entity?.version||0);
const fail=reason=>({ok:false,reason});
const appendReceipt=(data,command,entityId,now,summary)=>({
  ...data,
  operationalCommandReceipts:[...receipts(data),{
    idempotencyKey:command.idempotencyKey,type:command.type,entityId,
    appliedAt:now,actorId:command.actorId||"",
    ...(summary?{summary}:{}),
  }].slice(-2000),
});
const commandIsValid=command=>command&&typeof command.type==="string"&&String(command.idempotencyKey||"").length>=8;
const duplicate=(data,key)=>receipts(data).some(item=>item.idempotencyKey===key);
const requiresVersion=(current,expected,label)=>{
  if(expected==null)return "";
  return versionOf(current)===Number(expected)?"":`${label} foi alterado por outra pessoa. Atualize a tela antes de tentar novamente.`;
};
const appendTechnicalMeasurementAudit=(data,event)=>({
  ...data,
  technicalMeasurementAuditEvents:[...(data?.technicalMeasurementAuditEvents||[]),event].slice(-2000),
});
const validateMeasurementQuality=(data={},measurement={})=>{
  if(String(measurement.status||"")!=="aprovada")return "";
  const quality=buildQualityProjection(data);
  for(const item of measurement.itens||[]){
    const release=canReleaseForMeasurement({
      inspections:quality.inspections,nonconformities:quality.nonconformities,
      obraId:measurement.obraId,serviceId:item.tarefaId,
    });
    if(!release.ok)return `A tarefa ${item.tarefaId} não pode ser medida: ${release.reason}`;
  }
  return "";
};
const validateProgressSafety=(data={},record={})=>{
  const source=(data.scheduleActivities||[]).find(item=>String(item.id)===String(record.activityId))||{};
  const critical=Boolean(source.criticalActivity||source.atividadeCritica||record.criticalActivity);
  if(!critical)return "";
  // scheduleActivities é a coleção do motor de cronograma novo (ainda em
  // piloto - ver docs/PLANNING_ENGINE_AUDIT.md), então requiredTrainings de
  // lá só existe para a(s) obra(s) já migradas. Para toda obra no cronograma
  // legado, o mesmo dado chega via o compromisso semanal/avanço (igual já
  // acontece com criticalActivity acima) - se a atividade canônica não tiver
  // a lista, cai para a do registro.
  const requiredTrainings=Array.isArray(source.requiredTrainings)?source.requiredTrainings:(record.requiredTrainings||[]);
  const activity={...source,id:source.id||record.activityId,criticalActivity:true,requiredTrainings};
  const workerIds=new Set(record.workerIds||[]);
  if(!workerIds.size)return "Atividade crítica exige equipe identificada.";
  const workers=(data.employees||[]).filter(item=>workerIds.has(item.id));
  const result=validateActivitySafety({
    activity,workers,
    aprs:(data.jobRiskAnalyses||[]).filter(item=>!item.obraId||String(item.obraId)===String(record.obraId)),
    permits:(data.workPermits||[]).filter(item=>!item.obraId||String(item.obraId)===String(record.obraId)),
    asOf:record.data,
  });
  return result.ok?"":result.reason;
};
const qualityRecords=data=>Array.isArray(data?.qualidadeRegistros)?data.qualidadeRegistros:[];
const replaceQualityRecord=(data,id,record)=>({...data,qualidadeRegistros:qualityRecords(data).map(item=>item.id===id?record:item)});
const qualityKey=record=>`${record.tipo||""}|${record.etapaId||record.materialId||record.itemOrcamentoId||""}`;
const openNonconformity=record=>record?.naoConformidade&&!['encerrada','cancelada'].includes(record.naoConformidade.status);
const qualityRecordVersionError=(record,command)=>requiresVersion(record,command.expectedVersion,"A ficha de qualidade");
const safetyRecords=(data,key)=>Array.isArray(data?.[key])?data[key]:[];
const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||""));
const replaceSafetyRecord=(data,key,id,record)=>({...data,[key]:safetyRecords(data,key).map(item=>item.id===id?record:item)});
const safetyCommandError=(record,command,label)=>requiresVersion(record,command.expectedVersion,label);
const lookaheads=data=>Array.isArray(data?.lookaheadWindows)?data.lookaheadWindows:[];
const replaceLookahead=(data,id,record)=>({...data,lookaheadWindows:lookaheads(data).map(item=>item.id===id?record:item)});

export const applyOperationalCommand=(data,command)=>{
  if(!commandIsValid(command))return fail("Comando operacional sem chave idempotente válida.");
  if(command.type!==OPERATIONAL_COMMAND.BANK_IMPORT_REVERSED&&duplicate(data,command.idempotencyKey)){
    const receipt=receipts(data).find(item=>item.idempotencyKey===command.idempotencyKey);
    return {ok:true,idempotent:true,data,...(receipt?.summary?{summary:receipt.summary}:{})};
  }
  const now=command.now||new Date().toISOString();
  if(command.type===OPERATIONAL_COMMAND.COMPLETED_PURCHASE_RECORDED){
    const result=recordCompletedPurchase(data,command,now,recordPurchaseReceipt);
    if(!result.ok)return result;
    return {...result,data:appendReceipt(result.data,command,result.entityId,now,result.summary)};
  }
  const contractRecordResult=applyContractRecordCommand(data,command,now);
  if(contractRecordResult){if(!contractRecordResult.ok)return contractRecordResult;return {...contractRecordResult,data:appendReceipt(contractRecordResult.data,command,contractRecordResult.entityId,now)};}
  const accountingResult=applyAccountingCommand(data,command,now);
  if(accountingResult){if(!accountingResult.ok)return accountingResult;return {...accountingResult,data:appendReceipt(accountingResult.data,command,accountingResult.entityId,now)};}
  const baselineResult=applyBaselineCommand(data,command,now);
  if(baselineResult){
    if(!baselineResult.ok)return baselineResult;
    return {...baselineResult,data:appendReceipt(baselineResult.data,command,baselineResult.entityId,now)};
  }
  const closingCorrection=applyClosingCorrection(data,command,now);
  if(closingCorrection){
    if(!closingCorrection.ok)return closingCorrection;
    return {ok:true,data:appendReceipt(closingCorrection.data,command,closingCorrection.entityId,now)};
  }
  const fileResult=applyFileCommand(data,command,now);
  if(fileResult){
    if(!fileResult.ok)return fileResult;
    return {...fileResult,data:appendReceipt(fileResult.data,command,fileResult.entityId,now)};
  }
  const engineeringResult=applyEngineeringCommand(data,command,now);
  if(engineeringResult){
    if(!engineeringResult.ok)return engineeringResult;
    return {...engineeringResult,data:appendReceipt(engineeringResult.data,command,engineeringResult.entityId,now)};
  }
  const costControlResult=applyCostControlCommand(data,command,now);
  if(costControlResult){
    if(!costControlResult.ok)return costControlResult;
    return {...costControlResult,data:appendReceipt(costControlResult.data,command,costControlResult.entityId,now,costControlResult.summary)};
  }
  const equipmentResult=EQUIPMENT_COMMAND_TYPES.has(command.type)
    ?applyEquipmentCommand(data,command,now)
    :null;
  if(equipmentResult){
    if(!equipmentResult.ok)return equipmentResult;
    return {ok:true,data:appendReceipt(equipmentResult.data,command,equipmentResult.entityId,now)};
  }
  const patrimonyResult=applyPatrimonyCommand(data,command,now);
  if(patrimonyResult){
    if(!patrimonyResult.ok)return patrimonyResult;
    return {ok:true,data:appendReceipt(patrimonyResult.data,command,patrimonyResult.entityId,now)};
  }
  const financialMeasurementResult=applyClientMeasurementCommand(data,command,now);
  if(financialMeasurementResult){
    if(!financialMeasurementResult.ok)return financialMeasurementResult;
    return {
      ok:true,
      data:appendReceipt(
        financialMeasurementResult.data,command,
        financialMeasurementResult.entityId,now,
      ),
    };
  }
  const expenseResult=applyExpenseCommand(data,command,now);
  if(expenseResult){
    if(!expenseResult.ok)return expenseResult;
    return {
      ok:true,copied:expenseResult.copied,
      data:appendReceipt(expenseResult.data,command,expenseResult.entityId,now),
    };
  }
  const workCashResult=applyWorkCashCommand(data,command,now);
  if(workCashResult){
    if(!workCashResult.ok)return workCashResult;
    return {
      ok:true,
      data:appendReceipt(workCashResult.data,command,workCashResult.entityId,now),
    };
  }
  const payablePaymentResult=applyPayablePaymentCommand(data,command,now);
  if(payablePaymentResult){
    if(!payablePaymentResult.ok)return payablePaymentResult;
    return {
      ok:true,
      summary:payablePaymentResult.summary,
      data:appendReceipt(
        payablePaymentResult.data,command,payablePaymentResult.entityId,now,payablePaymentResult.summary,
      ),
    };
  }
  const purchaseCancellationResult=applyPurchaseCancellationCommand(data,command,now);
  if(purchaseCancellationResult){
    if(!purchaseCancellationResult.ok)return purchaseCancellationResult;
    return {
      ok:true,impact:purchaseCancellationResult.impact,
      data:appendReceipt(
        purchaseCancellationResult.data,command,purchaseCancellationResult.entityId,now,
      ),
    };
  }
  if(command.type===MOVEMENT_DOCUMENT_COMMAND){
    const result=applyMovementDocument(data,command,now);
    if(!result.ok)return result;
    return {ok:true,data:appendReceipt(result.data,command,result.entityId,now)};
  }
  const bankTransactionResult=applyBankTransactionCommand(data,command,now);
  if(bankTransactionResult){
    if(!bankTransactionResult.ok)return bankTransactionResult;
    if(bankTransactionResult.idempotent||bankTransactionResult.summary?.idempotent)return bankTransactionResult;
    return {
      ok:true,summary:bankTransactionResult.summary,
      data:appendReceipt(
        bankTransactionResult.data,command,bankTransactionResult.entityId,now,
      ),
    };
  }
  const thirdPartyResult=applyThirdPartyCommand(data,command,now);
  if(thirdPartyResult){
    if(!thirdPartyResult.ok)return thirdPartyResult;
    return {
      ok:true,summary:thirdPartyResult.summary,
      data:appendReceipt(
        thirdPartyResult.data,command,thirdPartyResult.entityId,now,
      ),
    };
  }
  const invoiceResult=applyInvoiceCommand(data,command,now);
  if(invoiceResult){
    if(!invoiceResult.ok)return invoiceResult;
    return {
      ok:true,summary:invoiceResult.summary,
      data:appendReceipt(invoiceResult.data,command,invoiceResult.entityId,now),
    };
  }
  const purchaseOrderResult=applyPurchaseOrderCommand(data,command,now);
  if(purchaseOrderResult){
    if(!purchaseOrderResult.ok)return purchaseOrderResult;
    return {
      ok:true,
      summary:purchaseOrderResult.summary,
      data:appendReceipt(
        purchaseOrderResult.data,command,purchaseOrderResult.entityId,now,purchaseOrderResult.summary,
      ),
    };
  }
  const supplyContractResult=applySupplyContractCommand(data,command,now);
  if(supplyContractResult){
    if(!supplyContractResult.ok)return supplyContractResult;
    return {ok:true,data:appendReceipt(supplyContractResult.data,command,supplyContractResult.entityId,now)};
  }
  const approvalResult=applyApprovalCommand(data,command,now);
  if(approvalResult){
    if(!approvalResult.ok)return approvalResult;
    return {ok:true,data:appendReceipt(approvalResult.data,command,approvalResult.entityId,now)};
  }
  const purchaseRequestResult=applyPurchaseRequestCommand(data,command,now);
  if(purchaseRequestResult){
    if(!purchaseRequestResult.ok)return purchaseRequestResult;
    return {
      ok:true,
      data:appendReceipt(
        purchaseRequestResult.data,command,purchaseRequestResult.entityId,now,
      ),
    };
  }
  const supplierResult=applySupplierCommand(data,command,now);
  if(supplierResult){
    if(!supplierResult.ok)return supplierResult;
    return {ok:true,data:appendReceipt(supplierResult.data,command,supplierResult.entityId,now)};
  }
  const materialResult=applyMaterialCommand(data,command,now);
  if(materialResult){if(!materialResult.ok)return materialResult;return {ok:true,data:appendReceipt(materialResult.data,command,materialResult.entityId,now)};}
  const rescissionResult=applyRescissionCommand(data,command,now);
  if(rescissionResult){
    if(!rescissionResult.ok)return rescissionResult;
    return {
      ok:true,
      data:appendReceipt(
        rescissionResult.data,command,rescissionResult.entityId,now,
      ),
    };
  }
  const employeeResult=applyEmployeeCommand(data,command,now);
  if(employeeResult){
    if(!employeeResult.ok)return employeeResult;
    return {
      ok:true,
      data:appendReceipt(
        employeeResult.data,command,employeeResult.entityId,now,
      ),
    };
  }
  const advanceResult=applyAdvanceCommand(data,command,now);
  if(advanceResult){
    if(!advanceResult.ok)return advanceResult;
    return {
      ok:true,
      data:appendReceipt(
        advanceResult.data,command,advanceResult.entityId,now,
      ),
    };
  }
  const payrollClosingResult=applyPayrollClosingCommand(data,command,now);
  if(payrollClosingResult){
    if(!payrollClosingResult.ok)return payrollClosingResult;
    return {ok:true,data:appendReceipt(payrollClosingResult.data,command,payrollClosingResult.entityId,now)};
  }
  const amendmentResult=applyAmendmentCommand(data,command,now);
  if(amendmentResult){
    if(!amendmentResult.ok)return amendmentResult;
    return {...amendmentResult,data:appendReceipt(amendmentResult.data,command,amendmentResult.entityId,now,amendmentResult.summary)};
  }
  const companyConfigResult=applyCompanyConfigCommand(data,command,now);
  if(companyConfigResult){
    if(!companyConfigResult.ok)return companyConfigResult;
    return {
      ok:true,
      data:appendReceipt(
        companyConfigResult.data,command,companyConfigResult.entityId,now,
      ),
    };
  }
  const projectResult=applyProjectCommand(data,command,now);
  if(projectResult){
    if(!projectResult.ok)return projectResult;
    return {
      ok:true,
      data:appendReceipt(
        projectResult.data,command,projectResult.entityId,now,
      ),
    };
  }
  const licensingResult=applyLicensingCommand(data,command,now);
  if(licensingResult){
    if(!licensingResult.ok)return licensingResult;
    return {
      ok:true,
      data:appendReceipt(
        licensingResult.data,command,licensingResult.entityId,now,
      ),
    };
  }
  const stockResult=applyStockCommand(data,command,now);
  if(stockResult){
    if(!stockResult.ok)return stockResult;
    return {
      ok:true,
      data:appendReceipt(
        stockResult.data,command,stockResult.entityId,now,
      ),
    };
  }
  const conferenceResult=applyConferenceCommand(data,command,now);
  if(conferenceResult){
    if(!conferenceResult.ok)return conferenceResult;
    return {
      ok:true,
      ...(conferenceResult.score!=null?{score:conferenceResult.score}:{}),
      data:appendReceipt(
        conferenceResult.data,command,conferenceResult.entityId,now,
      ),
    };
  }

  if(command.type===OPERATIONAL_COMMAND.COMMERCIAL_CONTRACT_ACTIVATED){
    const result=activateCommercialContract({
      data,contractId:command.payload?.contractId,obraId:command.payload?.obraId,
      ids:command.payload?.ids,actor:{id:command.actorId,nome:command.actorName},now,
    });
    if(!result.ok)return fail(result.error);
    return {ok:true,data:appendReceipt(result.data,command,result.entityId,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.QUALITY_PLAN_GENERATED){
    const records=Array.isArray(command.payload?.records)?command.payload.records:[];
    if(!records.length||records.length>500)return fail("O plano de qualidade precisa conter entre 1 e 500 fichas.");
    const obraId=String(records[0]?.obraId||"");
    if(!obraId||records.some(record=>String(record?.obraId||"")!==obraId))return fail("Todas as fichas do plano precisam pertencer à mesma obra.");
    const ids=new Set(qualityRecords(data).map(record=>record.id));
    const keys=new Set(qualityRecords(data).filter(record=>String(record.obraId)===obraId).map(qualityKey));
    const created=[];
    for(const raw of records){
      if(!raw?.id||!['fvs','fvm'].includes(raw.tipo)||!String(raw.titulo||"").trim())return fail("Ficha de qualidade inválida.");
      const key=qualityKey(raw);
      if(ids.has(raw.id)||keys.has(key))continue;
      ids.add(raw.id);keys.add(key);
      created.push({...raw,status:'planejada',version:1,criadoEm:raw.criadoEm||now,atualizadoEm:now,criadoPorId:command.actorId||'',criadoPor:command.actorName||''});
    }
    const next={...data,qualidadeRegistros:[...qualityRecords(data),...created]};
    return {ok:true,data:appendReceipt(next,command,`qualidade:${obraId}`,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.QUALITY_ITEM_INSPECTED){
    const recordId=String(command.payload?.recordId||"");
    const itemId=String(command.payload?.itemId||"");
    const result=String(command.payload?.result||"");
    if(!['conforme','nao_conforme','nao_aplicavel'].includes(result))return fail("Resultado de inspeção inválido.");
    const current=qualityRecords(data).find(record=>record.id===recordId);
    if(!current)return fail("Ficha de qualidade não encontrada.");
    const versionError=qualityRecordVersionError(current,command);
    if(versionError)return fail(versionError);
    if(current.status==='aprovada')return fail("Uma ficha liberada não pode receber nova inspeção. Abra uma nova reinspeção.");
    if(!(current.itens||[]).some(item=>item.id===itemId))return fail("Critério de inspeção não encontrado.");
    const items=(current.itens||[]).map(item=>item.id===itemId?{
      ...item,status:result,responsavelId:command.actorId||'',responsavel:command.actorName||'',verificadoEm:now,
      historicoInspecoes:[...(item.historicoInspecoes||[]),{id:`ins_${command.idempotencyKey}`,resultado:result,inspecionadoEm:now,inspecionadoPorId:command.actorId||'',inspecionadoPor:command.actorName||'',tipo:'inspecao'}].slice(-100),
    }:item);
    const nonconformity=result==='nao_conforme'?(openNonconformity(current)?current.naoConformidade:{descricao:'Item(ns) não conforme(s) identificado(s) na inspeção.',disposicao:'Segregar, conter ou suspender a liberação até decisão.',acao:'',responsavelId:current.responsavelId||'',responsavel:current.responsavel||'',prazo:'',status:'aberta',verificacaoEficacia:'',encerradoEm:'',criadaEm:now,criadaPorId:command.actorId||''}):current.naoConformidade;
    const updated={...current,itens:items,status:result==='nao_conforme'?'reprovada':current.status,naoConformidade:nonconformity,version:versionOf(current)+1,atualizadoEm:now};
    return {ok:true,data:appendReceipt(replaceQualityRecord(data,recordId,updated),command,recordId,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.QUALITY_NONCONFORMITY_RESOLVED){
    const recordId=String(command.payload?.recordId||"");
    const current=qualityRecords(data).find(record=>record.id===recordId);
    if(!current)return fail("Ficha de qualidade não encontrada.");
    const versionError=qualityRecordVersionError(current,command);
    if(versionError)return fail(versionError);
    if(!openNonconformity(current))return fail("Não há não conformidade aberta nesta ficha.");
    const action=String(command.payload?.correctiveAction||"").trim();
    const effectiveness=String(command.payload?.effectiveness||"").trim();
    if(!action||!effectiveness)return fail("Registre a ação corretiva e a verificação de eficácia antes da reinspeção.");
    const affected=(current.itens||[]).filter(item=>item.status==='nao_conforme');
    const reinspection={id:`reins_${command.idempotencyKey}`,tipo:'reinspecao',reinspecionadaEm:now,reinspecionadaPorId:command.actorId||'',reinspecionadaPor:command.actorName||'',acaoCorretiva:action,verificacaoEficacia:effectiveness,itens:affected.map(item=>({itemId:item.id,resultadoAnterior:item.status}))};
    const updated={...current,status:'em_inspecao',itens:(current.itens||[]).map(item=>item.status==='nao_conforme'?{
      ...item,status:'conforme',responsavelId:command.actorId||'',responsavel:command.actorName||'',verificadoEm:now,
      historicoInspecoes:[...(item.historicoInspecoes||[]),{id:`ins_${command.idempotencyKey}_${item.id}`,resultado:'conforme',inspecionadoEm:now,inspecionadoPorId:command.actorId||'',inspecionadoPor:command.actorName||'',tipo:'reinspecao',resultadoAnterior:'nao_conforme'}].slice(-100),
    }:item),historicoReinspecoes:[...(current.historicoReinspecoes||[]),reinspection].slice(-100),naoConformidade:{...current.naoConformidade,acao:action,verificacaoEficacia:effectiveness,status:'encerrada',encerradoEm:now,encerradoPorId:command.actorId||''},version:versionOf(current)+1,atualizadoEm:now};
    return {ok:true,data:appendReceipt(replaceQualityRecord(data,recordId,updated),command,recordId,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.QUALITY_RECORD_RELEASED){
    const recordId=String(command.payload?.recordId||"");
    const current=qualityRecords(data).find(record=>record.id===recordId);
    if(!current)return fail("Ficha de qualidade não encontrada.");
    const versionError=qualityRecordVersionError(current,command);
    if(versionError)return fail(versionError);
    if((current.itens||[]).some(item=>item.status==='pendente'))return fail("Conclua todos os critérios antes de liberar a ficha.");
    if((current.itens||[]).some(item=>item.status==='nao_conforme')||openNonconformity(current))return fail("Encerre a não conformidade e verifique a eficácia antes de liberar a ficha.");
    const updated={...current,status:'aprovada',inspetorId:command.actorId||'',inspetor:command.actorName||'',concluidoEm:now,version:versionOf(current)+1,atualizadoEm:now};
    return {ok:true,data:appendReceipt(replaceQualityRecord(data,recordId,updated),command,recordId,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.QUALITY_RECORD_DETAILS_UPDATED){
    const recordId=String(command.payload?.recordId||"");
    const current=qualityRecords(data).find(record=>record.id===recordId);
    if(!current)return fail("Ficha de qualidade não encontrada.");
    const versionError=qualityRecordVersionError(current,command);
    if(versionError)return fail(versionError);
    const patch=command.payload?.patch||{};
    const allowed={};
    if(Object.hasOwn(patch,'responsavelId')){
      const user=(data.usuarios||[]).find(item=>item.id===patch.responsavelId&&item.active!==false);
      if(!user)return fail("Responsável da ficha inválido.");
      allowed.responsavelId=user.id;allowed.responsavel=user.nome||'';
    }
    if(Object.hasOwn(patch,'normaProjeto'))allowed.normaProjeto=String(patch.normaProjeto||'').trim().slice(0,2000);
    if(!Object.keys(allowed).length)return fail("Nenhuma atualização válida foi informada para a ficha.");
    const updated={...current,...allowed,version:versionOf(current)+1,atualizadoEm:now};
    return {ok:true,data:appendReceipt(replaceQualityRecord(data,recordId,updated),command,recordId,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.SAFETY_RISK_ANALYSIS_SAVED){
    const input=command.payload?.analysis||{};
    const id=String(input.id||"");
    const obraId=String(input.obraId||"");
    const activityId=String(input.activityId||"");
    const status=String(input.status||"rascunho");
    if(!id||!obraId||!activityId)return fail("APR exige identificação, obra e atividade.");
    if(!["rascunho","aprovada"].includes(status))return fail("Status da APR inválido.");
    const current=safetyRecords(data,"jobRiskAnalyses").find(item=>item.id===id);
    if(current){
      const versionError=safetyCommandError(current,command,"A APR");
      if(versionError)return fail(versionError);
      if(current.status==="aprovada")return fail("APR aprovada é imutável. Crie uma revisão para alterar riscos ou controles.");
      if(String(current.obraId)!==obraId||String(current.activityId)!==activityId)return fail("A APR não pode ser movida para outra obra ou atividade.");
    }else if(command.expectedVersion!=null&&Number(command.expectedVersion)!==0)return fail("A APR ainda não existe na versão esperada.");
    const risks=Array.isArray(input.risks)?input.risks.filter(Boolean):[];
    const controls=Array.isArray(input.controls)?input.controls.filter(Boolean):[];
    if(status==="aprovada"&&(!risks.length||!controls.length))return fail("APR aprovada exige ao menos um risco e uma medida de controle.");
    const record={...(current||{}),...input,id,obraId,activityId,status,risks,controls,version:versionOf(current)+1,atualizadoEm:now,...(!current?{criadoEm:now,criadoPorId:command.actorId||"",criadoPor:command.actorName||""}:{})};
    const next=current?replaceSafetyRecord(data,"jobRiskAnalyses",id,record):{...data,jobRiskAnalyses:[...safetyRecords(data,"jobRiskAnalyses"),record]};
    return {ok:true,data:appendReceipt(next,command,id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.SAFETY_WORK_PERMIT_SAVED){
    const input=command.payload?.permit||{};
    const id=String(input.id||"");
    const obraId=String(input.obraId||"");
    const activityId=String(input.activityId||"");
    const status=String(input.status||"rascunho");
    if(!id||!obraId||!activityId)return fail("Permissão de trabalho exige identificação, obra e atividade.");
    if(!["rascunho","liberada","suspensa","encerrada"].includes(status))return fail("Status da permissão de trabalho inválido.");
    if(!validDate(input.validFrom)||!validDate(input.validUntil)||String(input.validUntil)<String(input.validFrom))return fail("Informe a vigência válida da permissão de trabalho.");
    const current=safetyRecords(data,"workPermits").find(item=>item.id===id);
    if(current){
      const versionError=safetyCommandError(current,command,"A permissão de trabalho");
      if(versionError)return fail(versionError);
      if(["encerrada"].includes(current.status))return fail("Permissão encerrada é imutável. Crie uma nova permissão.");
      if(String(current.obraId)!==obraId||String(current.activityId)!==activityId)return fail("A permissão não pode ser movida para outra obra ou atividade.");
    }else if(command.expectedVersion!=null&&Number(command.expectedVersion)!==0)return fail("A permissão de trabalho ainda não existe na versão esperada.");
    if(status==="liberada"&&!safetyRecords(data,"jobRiskAnalyses").some(item=>String(item.obraId)===obraId&&String(item.activityId)===activityId&&item.status==="aprovada"))return fail("Libere a permissão somente após a APR aprovada para esta atividade.");
    const record={...(current||{}),...input,id,obraId,activityId,status,version:versionOf(current)+1,atualizadoEm:now,...(!current?{criadoEm:now,criadoPorId:command.actorId||"",criadoPor:command.actorName||""}:{})};
    const next=current?replaceSafetyRecord(data,"workPermits",id,record):{...data,workPermits:[...safetyRecords(data,"workPermits"),record]};
    return {ok:true,data:appendReceipt(next,command,id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.LOOKAHEAD_CREATED){
    const input=command.payload?.lookahead||{};
    if(!input.id)return fail("Lookahead sem identificação.");
    if(lookaheads(data).some(item=>item.id===input.id))return fail("Já existe um Lookahead com esta identificação.");
    if(command.expectedVersion!=null&&Number(command.expectedVersion)!==0)return fail("O Lookahead ainda não existe na versão esperada.");
    const result=createLookahead(input,{actor:{id:command.actorId,nome:command.actorName},now});
    if(!result.ok)return fail(result.error);
    const created={...result.lookahead,version:1,atualizadoEm:now};
    return {ok:true,data:appendReceipt({...data,lookaheadWindows:[...lookaheads(data),created]},command,created.id,now)};
  }

  if([OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_ADDED,OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_RELEASED,OPERATIONAL_COMMAND.LOOKAHEAD_PACKAGE_COMMITTED].includes(command.type)){
    const lookaheadId=String(command.payload?.lookaheadId||"");
    const current=lookaheads(data).find(item=>item.id===lookaheadId);
    if(!current)return fail("Lookahead não encontrado.");
    const versionError=requiresVersion(current,command.expectedVersion,"O Lookahead");
    if(versionError)return fail(versionError);
    let result;
    if(command.type===OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_ADDED)result=addConstraint(current,command.payload?.constraint,{actor:{id:command.actorId,nome:command.actorName},now});
    if(command.type===OPERATIONAL_COMMAND.LOOKAHEAD_CONSTRAINT_RELEASED)result=releaseConstraint(current,command.payload?.constraintId,{evidenceIds:command.payload?.evidenceIds,actor:{id:command.actorId,nome:command.actorName},now});
    if(command.type===OPERATIONAL_COMMAND.LOOKAHEAD_PACKAGE_COMMITTED)result=commitWorkPackage(current,command.payload?.packageId,{exceptionReason:command.payload?.exceptionReason,now});
    if(!result?.ok)return fail(result?.error||"Não foi possível atualizar o Lookahead.");
    const updated={...result.lookahead,version:versionOf(current)+1,atualizadoEm:now};
    return {ok:true,data:appendReceipt(replaceLookahead(data,lookaheadId,updated),command,lookaheadId,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CREATED){
    const measurement=command.payload?.measurement;
    if(!measurement?.id)return fail("Medição técnica sem identificação.");
    if((data?.medicoesObra||[]).some(item=>item.id===measurement.id))return fail("Já existe uma medição técnica com esta identificação.");
    const nextNumber=Math.max(0,...(data?.medicoesObra||[]).filter(item=>item.obraId===measurement.obraId).map(item=>Number(item.numero||0)))+1;
    const created={...normalizeTechnicalMeasurement({...measurement,itens:manterPercentualAnterior(measurement.itens,data?.medicoesObra,measurement.obraId,String(measurement.dataMedicao||measurement.data||"")),numero:nextNumber},{now,nextNumber}),version:1};
    const validation=validateTechnicalMeasurement(created,{requireApprovedItems:true});
    if(!validation.ok)return fail(validation.errors.join(" "));
    const qualityError=validateMeasurementQuality(data,created);
    if(qualityError)return fail(qualityError);
    let next={...data,medicoesObra:[...(data?.medicoesObra||[]),created]};
    next=rebuildTechnicalMeasurementProjection(next,created.obraId,now);
    next=appendTechnicalMeasurementAudit(next,technicalMeasurementAuditEvent({
      type:"MEDICAO_TECNICA_APROVADA",measurement:created,
      actor:{id:command.actorId,nome:command.actorName},occurredAt:now,
    }));
    return {ok:true,data:appendReceipt(next,command,created.id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.TECHNICAL_MEASUREMENT_CANCELLED){
    const id=String(command.payload?.measurementId||"");
    const current=(data?.medicoesObra||[]).find(item=>item.id===id);
    if(!current)return fail("Medição técnica não encontrada.");
    const versionError=requiresVersion(current,command.expectedVersion,"A medição técnica");
    if(versionError)return fail(versionError);
    if(["cancelada","cancelado"].includes(current.status))return fail("A medição técnica já está cancelada.");
    const reason=String(command.payload?.reason||"").trim();
    if(!reason)return fail("Informe o motivo do cancelamento da medição técnica.");
    if((data?.medicoes||[]).some(item=>item.medicaoTecnicaId===id&&!inactive(item))){
      return fail("Cancele primeiro o faturamento vinculado à medição técnica.");
    }
    const herdeiro=(data?.medicoesObra||[]).find(item=>item.id!==id&&!["cancelada","cancelado"].includes(item.status)&&(item.itens||[]).some(i=>i.herdadoDe===id));
    if(herdeiro)return fail(`O boletim nº ${herdeiro.numero||"seguinte"} manteve percentuais deste. Cancele-o primeiro.`);
    const cancelled={...current,status:"cancelada",motivoCancelamento:reason,canceladaEm:now,canceladaPorId:command.actorId||"",canceladaPor:command.actorName||"",updatedAt:now,version:versionOf(current)+1};
    let next={...data,medicoesObra:(data.medicoesObra||[]).map(item=>item.id===id?cancelled:item)};
    next=rebuildTechnicalMeasurementProjection(next,current.obraId,now);
    next=appendTechnicalMeasurementAudit(next,technicalMeasurementAuditEvent({
      type:"MEDICAO_TECNICA_CANCELADA",measurement:cancelled,
      actor:{id:command.actorId,nome:command.actorName},occurredAt:now,reason,
    }));
    return {ok:true,data:appendReceipt(next,command,id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.FIELD_REPORT_CHANGED){
    const report=command.payload?.report;
    if(!report?.id)return fail("Diário de obra sem identificação.");
    const current=(data?.rdos||[]).find(item=>item.id===report.id);
    if(current&&["concluido","cancelado"].includes(current.status))return fail("O diário está encerrado. Somente uma reabertura administrativa permite novas alterações.");
    let effective=current?{...current,...report}:report;
    if(Object.hasOwn(command.payload,"pendingSuggestion")){
      if(!Number.isInteger(command.expectedVersion)||command.expectedVersion<0){
        return fail("A versão do diário é obrigatória para aplicar a sugestão.");
      }
      if(!current||String(current.obraId)!==String(report.obraId)||(current.status||"preparacao")!=="preparacao"){
        return fail("Abra o mesmo diário em preparação para aplicar a sugestão.");
      }
      const pendencias=appendFieldReportSuggestion(current,command.payload.pendingSuggestion);
      if(pendencias===null)return fail("Confira a evidência e a lista de pendências antes de aplicar.");
      effective={...current,pendencias};
    }
    const productionChanged=current&&report.servicos&&productionSignature(current.servicos)!==productionSignature(report.servicos);
    if(productionChanged)effective.revisaoEngenheiro={aprovado:false,engenheiroId:'',engenheiro:'',revisadoEm:'',observacao:''};
    if(!String(effective.obraId||"").trim()||!/^\d{4}-\d{2}-\d{2}$/.test(String(effective.data||"")))return fail("Diário de obra exige obra e data válida.");
    if(effective.status==="concluido"){
      const productionErrors=validateProduction(data,effective);if(productionErrors.length)return fail(productionErrors.join(" "));
      const completion=fieldReportCompletion(effective);
      if(!completion.complete)return fail(`Conclua os requisitos do diário: ${completion.pending.map(item=>item.label).join(", ")}.`);
    }
    if(current){
      const versionError=requiresVersion(current,command.expectedVersion,"O diário de obra");
      if(versionError)return fail(versionError);
      const updated={...current,...effective,id:current.id,createdAt:current.createdAt||current.criadoEm||now,criadoEm:current.criadoEm||current.createdAt||now,updatedAt:now,atualizadoEm:now,version:versionOf(current)+1};
      const next={...data,rdos:(data.rdos||[]).map(item=>item.id===current.id?updated:item)};
      return {ok:true,data:appendReceipt(next,command,current.id,now)};
    }
    if(command.expectedVersion!=null&&Number(command.expectedVersion)!==0)return fail("O diário de obra ainda não existe na versão esperada.");
    const created={...report,version:1,createdAt:report.createdAt||report.criadoEm||now,criadoEm:report.criadoEm||report.createdAt||now,updatedAt:now,atualizadoEm:now};
    const next={...data,rdos:[...(data?.rdos||[]),created]};
    return {ok:true,data:appendReceipt(next,command,created.id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.FIELD_REPORT_CANCELLED){
    const id=String(command.payload?.reportId||"");
    const current=(data?.rdos||[]).find(item=>item.id===id);
    if(!current)return fail("Diário de obra não encontrado.");
    const versionError=requiresVersion(current,command.expectedVersion,"O diário de obra");
    if(versionError)return fail(versionError);
    if(current.status==="cancelado")return fail("O diário de obra já está cancelado.");
    const reason=String(command.payload?.reason||"").trim();
    if(!reason)return fail("Cancelamento do diário de obra exige motivo.");
    const cancelled={...current,status:"cancelado",motivoCancelamento:reason,canceladoEm:now,canceladoPorId:command.actorId||"",canceladoPor:command.actorName||"",updatedAt:now,atualizadoEm:now,version:versionOf(current)+1,operationalHistory:[...(current.operationalHistory||[]),{type:"cancelled",at:now,byId:command.actorId||"",by:command.actorName||"",reason}]};
    const next={...data,rdos:(data.rdos||[]).map(item=>item.id===id?cancelled:item)};
    return {ok:true,data:appendReceipt(next,command,id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.FIELD_REPORT_REOPENED){
    if(command.actorRole!=="admin")return fail("Somente o administrador pode reabrir um Diário de Obra concluído.");
    if(!String(command.actorId||"").trim()||!String(command.actorName||"").trim())return fail("A reabertura administrativa exige autoria identificada.");
    const id=String(command.payload?.reportId||"");
    const current=(data?.rdos||[]).find(item=>item.id===id);
    if(!current)return fail("Diário de obra não encontrado.");
    const versionError=requiresVersion(current,command.expectedVersion,"O diário de obra");
    if(versionError)return fail(versionError);
    if(current.status!=="concluido")return fail("Somente um diário concluído pode ser reaberto.");
    const reason=String(command.payload?.reason||"").trim();
    if(reason.length<8)return fail("A reabertura administrativa exige uma justificativa com pelo menos 8 caracteres.");
    const reopened={...current,status:"preparacao",concluidoEm:"",revisaoEngenheiro:{aprovado:false,engenheiroId:"",engenheiro:"",revisadoEm:"",observacao:""},reabertoEm:now,reabertoPorId:command.actorId||"",reabertoPor:command.actorName||"",motivoReabertura:reason,updatedAt:now,atualizadoEm:now,version:versionOf(current)+1,operationalHistory:[...(current.operationalHistory||[]),{type:"reopened",at:now,byId:command.actorId||"",by:command.actorName||"",reason}]};
    const next={...data,rdos:(data.rdos||[]).map(item=>item.id===id?reopened:item)};
    return {ok:true,data:appendReceipt(next,command,id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.PROGRESS_RECORD_SAVED){
    const record=command.payload?.record;
    if(!record?.id)return fail("Avanço físico sem identificação.");
    const current=(data?.progressRecords||[]).find(item=>item.id===record.id);
    if(current)return fail("Avanço físico já existe. Para corrigir, estorne e registre um novo avanço.");
    if(command.expectedVersion!=null&&Number(command.expectedVersion)!==0)return fail("O avanço físico ainda não existe na versão esperada.");
    const commitment=(data?.weeklyCommitments||[]).find(item=>item.id===record.commitmentId);
    if(commitment?.status==="bloqueado")return fail("O compromisso semanal está bloqueado. Resolva a restrição antes de registrar avanço.");
    const created=createProgressRecord(record,{actor:{id:command.actorId,nome:command.actorName},now});
    if(!created.ok)return fail(created.error);
    const safetyError=validateProgressSafety(data,created.record);
    if(safetyError)return fail(`Avanço físico bloqueado por segurança: ${safetyError}`);
    const next={...data,progressRecords:[...(data?.progressRecords||[]),created.record]};
    return {ok:true,data:appendReceipt(next,command,created.record.id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.PROGRESS_RECORD_CANCELLED){
    const id=String(command.payload?.recordId||"");
    const current=(data?.progressRecords||[]).find(item=>item.id===id);
    if(!current)return fail("Avanço físico não encontrado.");
    const versionError=requiresVersion(current,command.expectedVersion,"O avanço físico");
    if(versionError)return fail(versionError);
    const cancelled=cancelProgressRecord(current,{reason:command.payload?.reason,actor:{id:command.actorId,nome:command.actorName},now});
    if(!cancelled.ok)return fail(cancelled.error);
    const next={...data,progressRecords:(data?.progressRecords||[]).map(item=>item.id===id?cancelled.record:item)};
    return {ok:true,data:appendReceipt(next,command,id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_COMPLETED){
    const id=String(command.payload?.commitmentId||"");
    const current=(data?.weeklyCommitments||[]).find(item=>item.id===id);
    if(!current)return fail("Compromisso semanal não encontrado.");
    const versionError=requiresVersion(current,command.expectedVersion,"O compromisso semanal");
    if(versionError)return fail(versionError);
    if(current.status==="bloqueado")return fail("Resolva a restrição antes de concluir o compromisso semanal.");
    if(["concluido","cancelado"].includes(current.status))return fail("Este compromisso semanal não pode mais ser concluído.");
    const result=completeWeeklyCommitment(current,data?.progressRecords||[],{actor:{id:command.actorId,nome:command.actorName},now,reason:command.payload?.reason});
    if(!result.ok)return fail(result.error);
    const commitment={...result.commitment,version:versionOf(current)+1,completedAt:now,completedById:command.actorId||""};
    const next={...data,weeklyCommitments:(data?.weeklyCommitments||[]).map(item=>item.id===id?commitment:item)};
    return {ok:true,data:appendReceipt(next,command,id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_CREATED){
    const input=command.payload?.commitment;
    if(!input?.id)return fail("Compromisso semanal sem identificação.");
    if((data?.weeklyCommitments||[]).some(item=>item.id===input.id))return fail("Já existe um compromisso semanal com esta identificação.");
    const created=createWeeklyCommitment(input,{actor:{id:command.actorId,nome:command.actorName},now});
    if(!created.ok)return fail(created.error);
    const next={...data,weeklyCommitments:[...(data?.weeklyCommitments||[]),created.commitment]};
    return {ok:true,data:appendReceipt(next,command,created.commitment.id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.WEEKLY_COMMITMENT_RELEASED){
    const id=String(command.payload?.commitmentId||"");
    const current=(data?.weeklyCommitments||[]).find(item=>item.id===id);
    if(!current)return fail("Compromisso semanal não encontrado.");
    const versionError=requiresVersion(current,command.expectedVersion,"O compromisso semanal");
    if(versionError)return fail(versionError);
    const released=releaseWeeklyCommitment(current,{reason:command.payload?.reason,actor:{id:command.actorId,nome:command.actorName},now});
    if(!released.ok)return fail(released.error);
    const next={...data,weeklyCommitments:(data?.weeklyCommitments||[]).map(item=>item.id===id?released.commitment:item)};
    return {ok:true,data:appendReceipt(next,command,id,now)};
  }

  if(command.type===OPERATIONAL_COMMAND.MANUAL_RECEIPT_CREATED){
    const receipt=command.payload?.receipt||{};
    const id=String(receipt.id||"");
    if(!id)return fail("Recebimento manual sem identificação.");
    if(command.expectedVersion!=null&&Number(command.expectedVersion)!==0)return fail("O novo recebimento precisa iniciar na versão zero.");
    if((data?.payments||[]).some(item=>item.id===id))return fail("Este recebimento já foi registrado. Atualize os dados e confira antes de lançar de novo.");
    if(!(data?.obras||[]).some(item=>String(item.id)===String(receipt.obraId||"")))return fail("A obra do recebimento não existe.");
    try{
      const next=createManualReceipt({
        data,receipt,actor:{id:command.actorId,nome:command.actorName},id,now,
      });
      return {ok:true,data:appendReceipt(next,command,id,now)};
    }catch(error){
      return fail(error?.message||"Recebimento manual inválido.");
    }
  }

  if(command.type===OPERATIONAL_COMMAND.MANUAL_RECEIPT_REVERSED){
    const id=String(command.payload?.receiptId||"");
    const current=(data?.payments||[]).find(item=>item.id===id);
    if(!current)return fail("Recebimento não encontrado.");
    const versionError=requiresVersion(current,command.expectedVersion,"O recebimento");
    if(versionError)return fail(versionError);
    try{
      const next=reverseManualReceipt({
        data,receiptId:id,reason:command.payload?.reason,
        actor:{id:command.actorId,nome:command.actorName},now,
      });
      return {ok:true,data:appendReceipt(next,command,id,now)};
    }catch(error){
      return fail(error?.message||"Não foi possível estornar o recebimento.");
    }
  }

  if(command.type===OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED){
    const result=recordPurchaseReceipt(data,command,now);
    if(!result.ok)return result;
    return {ok:true,summary:result.summary,data:appendReceipt(result.data,command,command.payload.pedidoId,now,result.summary)};
  }
  return fail("Tipo de comando operacional não suportado.");
};

function recordPurchaseReceipt(data,command,now){
    const pedidoId=String(command.payload?.pedidoId||"");
    const current=(data?.pedidos||[]).find(item=>item.id===pedidoId);
    if(!current)return fail("Pedido não encontrado.");
    if(current.status==='cancelado'||inactive(current)&&!(current.status==='rascunho'&&current.ativo!==false&&!current.deletedAt)){
      return fail("Este pedido foi cancelado e não recebe mais material.");
    }
    const versionError=requiresVersion(current,command.expectedVersion,"O pedido");
    if(versionError)return fail(versionError);
    const quantities=command.payload?.receivedQuantities;
    // Recebimento só gera entrada de estoque: o tipo é do servidor.
    const entries=Array.isArray(command.payload?.stockEntries)
      ?command.payload.stockEntries.map(entry=>entry&&typeof entry==="object"?{...entry,tipo:"entrada"}:entry):[];
    if(!quantities||!entries.length)return fail("Recebimento de pedido incompleto.");
    const ids=new Set((data?.movEstoque||[]).map(item=>item.id));
    if(entries.some(item=>{if(!item?.id||ids.has(item.id))return true;ids.add(item.id);return false;}))return fail("Há uma entrada de estoque duplicada neste recebimento.");
    const byItem=new Map((current.itens||[]).map(item=>[item.id,item]));
    if(Object.values(quantities).some(value=>!Number.isFinite(Number(value))||Number(value)<0))return fail('Quantidade de recebimento inválida.');
    const materialById=new Map((data.materiais||[]).map(item=>[item.id,item]));
    const canonicalItems=new Map();
    const requested=Object.entries(quantities).filter(([,value])=>Number(value)>0);
    if(!requested.length)return fail("Informe ao menos uma quantidade recebida.");
    for(const [itemId,value] of requested){
      const item=byItem.get(itemId),quantity=Number(value);
      if(!item||!Number.isFinite(quantity)||quantity<=0)return fail("Item de recebimento inválido.");
      const material=materialById.get(item.materialId),catalogUnit=String(material?.unidade||'').trim().toUpperCase(),referenceUnit=String(item.unidadeRef||catalogUnit||item.unidadeCompra||'UN').trim().toUpperCase();
      if(catalogUnit&&referenceUnit!==catalogUnit)return fail('A unidade de referência do pedido difere da unidade do catálogo. Confira o vínculo e a conversão antes de receber.');
      const canonicalItem={...item,unidadeRef:referenceUnit,unidadeCompra:item.unidadeCompra||referenceUnit};
      if(!(conversionFactorOf(canonicalItem)>0))return fail('Informe uma conversão válida entre a unidade de compra e a unidade do estoque.');
      if(!Number.isFinite(quantity*conversionFactorOf(canonicalItem))||!Number.isFinite(Number(item.precoUnit||0))||Number(item.precoUnit||0)<0||!Number.isFinite(referenceUnitCostOf(canonicalItem))||!Number.isFinite(quantity*Number(item.precoUnit||0))||!Number.isFinite(Number(item.qtdRecebida||0)+quantity))return fail('Quantidade convertida ou preço do recebimento inválidos.');
      canonicalItems.set(itemId,canonicalItem);
    }
    const receivedItems=new Set();
    if(entries.length!==requested.length||entries.some(entry=>{
      const item=canonicalItems.get(entry?.pedidoItemId||"");
      if(!item||entry.pedidoId!==current.id||entry.obraId!==current.obraId||entry.materialId!==item.materialId)return true;
      if(receivedItems.has(item.id))return true;
      receivedItems.add(item.id);
      const quantity=Number(quantities[item.id]||0),factor=conversionFactorOf(item);
      if(!Number.isFinite(Number(entry.qtdCompra??entry.qtd??0))||Math.abs(Number(entry.qtdCompra??entry.qtd??0)-quantity)>=1e-6)return true;
      // A quantidade e o custo que entram no estoque vêm do pedido, não do
      // navegador: unidade canônica = quantidade comprada × fator.
      if(entry.qtd!=null&&(!Number.isFinite(Number(entry.qtd))||Math.abs(Number(entry.qtd)-quantity*factor)>=1e-6))return true;
      return entry.valorUnit!=null&&(!Number.isFinite(Number(entry.valorUnit))||Math.abs(Number(entry.valorUnit)-referenceUnitCostOf(item))>=1e-6);
    }))return fail("Entradas de estoque não correspondem ao recebimento informado.");
    // Persist the order's canonical physical basis, never client-calculated units/costs.
    entries.forEach(entry=>{const item=canonicalItems.get(entry.pedidoItemId),quantity=Number(quantities[item.id]);Object.assign(entry,{qtd:quantity*conversionFactorOf(item),qtdCompra:quantity,valorUnit:referenceUnitCostOf(item),unidadeRef:item.unidadeRef,unidadeCompra:purchaseUnitOf(item),fatorConversao:conversionFactorOf(item)});});
    const updated={...current,...(current.status==='rascunho'?{status:'parcial',pedidoNaoEnviadoNoRecebimento:true}:{}),itens:(current.itens||[]).map(item=>{
      const quantity=Number(quantities[item.id]||0);
      return quantity>0?{...item,qtdRecebida:Number(item.qtdRecebida||0)+quantity,recebimentos:[...(item.recebimentos||[]),{id:entries.find(entry=>entry.pedidoItemId===item.id)?.receiptId||`${command.idempotencyKey}:${item.id}`,data:entries.find(entry=>entry.pedidoItemId===item.id)?.data||now.slice(0,10),qtd:quantity,precoUnit:Number(item.precoUnit||0),responsavelId:command.actorId||"",responsavel:command.actorName||"",registradoEm:now}]}:item;
    }),id:current.id,version:versionOf(current)+1,updatedAt:now};
    const receivedMaterialIds=new Set(requested.map(([itemId])=>byItem.get(itemId).materialId));
    const materials=(data?.materiais||[]).map(material=>{
      if(!receivedMaterialIds.has(material.id))return material;
      const sourceItem=(current.itens||[]).find(entry=>entry.materialId===material.id&&Number(quantities[entry.id]||0)>0);
      const item=canonicalItems.get(sourceItem?.id)||sourceItem;
      const factor=conversionFactorOf(item);
      const canonicalPrice=factor>0?Number(item?.precoUnit||0)/factor:Number(item?.precoUnit||0);
      const average=custoMedioPonderado([...(data?.movEstoque||[]),...entries],material.id);
      return {...material,precoMedio:average??(canonicalPrice||Number(material.precoMedio||0)),
        ultimoPrecoCompra:canonicalPrice||Number(material.ultimoPrecoCompra||0),
        ultimaUnidadeCompra:item?.unidadeCompra||item?.unidadeRef||material.unidade||"",
        ultimoFatorConversao:factor||1,
        ultimaReferenciaCompra:referencePricePerPurchaseUnit(item)};
    });
    const next={...data,pedidos:(data.pedidos||[]).map(item=>item.id===pedidoId?updated:item),movEstoque:[...(data?.movEstoque||[]),...entries],materiais:materials};
    const warnings=purchaseWorkflow(next,updated).warnings;
    const audited={...next,pedidos:next.pedidos.map(item=>item.id===pedidoId?{...item,workflowWarnings:warnings}:item)};
    const summary={workflowWarnings:warnings};
    return {ok:true,summary,data:audited};
}
