import {linkExistingRentalCollection} from './reconciliation-rental-collection.js';
import {reverseRentalCollection} from './reconciliation-rental-batch-reversal.js';
import { criarFilaAutomatica, comandoAutomaticoSeguro, REGRA_AUTOMATICA } from "../src/domains/conciliacao/automation.js";
// Comandos de conciliação executados exclusivamente sobre a fotografia
// autoritativa do servidor. O navegador informa a intenção e os IDs; ele não
// envia nem recompõe o blob financeiro inteiro.
import {
  criarLancamentoPelaTransacao,
  conciliarTransferenciaCaixaObra,
  desfazerConciliacao,
  marcarEstorno,
  marcarTransferenciaInterna,
  registrarPagamentoEConciliar,
  vincularPagamentoExistente,
} from "../src/domains/conciliacao/mutations.js";
import { aplicarRecebimentoMedicao, totalRecebidoMedicao } from "../src/domains/conciliacao/calculations.js";
import { active } from "../src/domains/financeiro/ledger.js";
import { activeCashAllocations, applyCashAllocation, reconciliationHold } from "../src/domains/conciliacao/cash-allocations.js";
import { findReconciliationCategory } from "../src/domains/conciliacao/categories.js";
import {editReconciliationClassification} from '../src/domains/conciliacao/classification-edit.js';
import {confirmRentalReceipt} from './reconciliation-rental.js';
import { isCompetenceInClosedPeriod, isDateInClosedPeriod } from "../src/domains/financeiro/workflows.js";
import { saldoTituloFolha } from "../src/domains/conciliacao/payroll.js";
import { EXISTING_MEASUREMENT_RECEIPT, needsMeasurementReceiptReview } from "../src/domains/financeiro/client-measurement-bank.js";
import { D4_ACTION, isD4BankUnlinkRestricted, isD4Restricted } from "../src/domains/administracao/d4-action-restrictions.js";
import { inspectCompanyExpenseDuplicates } from "../src/domains/conciliacao/company-expense-duplicates.js";
import { eligiblePayrollAdvancesForDebit } from "../src/domains/rh/advance-commands.js";
import {FUTURE_PAYMENT_DATE_ERROR,isFuturePaymentDate} from '../src/domains/financeiro/dates.js';

import {createCompanyReceivable,settleCompanyReceivable} from './company-receivables.js';

export const RECONCILIATION_COMMAND = Object.freeze({
  CREATE_COMPANY_RECEIVABLE: 'CREATE_COMPANY_RECEIVABLE',
  SETTLE_COMPANY_RECEIVABLE: 'SETTLE_COMPANY_RECEIVABLE',
  EDIT_CLASSIFICATION: 'EDIT_CLASSIFICATION',
  CONFIRM_RENTAL_RECEIPT: 'CONFIRM_RENTAL_RECEIPT',
  LINK_RENTAL_COLLECTION: 'LINK_RENTAL_COLLECTION',
  AUTO_MATCH: "AUTO_MATCH",
  CONFIRM_RECEIPT: "CONFIRM_RECEIPT",
  CONFIRM_MANUAL_ENTRY: "CONFIRM_MANUAL_ENTRY",
  CONFIRM_PAYMENT: "CONFIRM_PAYMENT",
  LINK_EXISTING_PAYMENT: "LINK_EXISTING_PAYMENT",
  CONFIRM_TRANSFER: "CONFIRM_TRANSFER",
  CONFIRM_REVERSAL: "CONFIRM_REVERSAL",
  CONFIRM_ALLOCATION: "CONFIRM_ALLOCATION",
  REVERSE_RECONCILIATION: "REVERSE_RECONCILIATION",
  REPAIR_COMPANY_EXPENSE_DUPLICATE: "REPAIR_COMPANY_EXPENSE_DUPLICATE",
  LINK_PARTIAL_CASH: "LINK_PARTIAL_CASH",
  REVERSE_PARTIAL_CASH: "REVERSE_PARTIAL_CASH",
});

const findTransaction = (data, id) => (data?.transacoes || []).find(item => String(item.id) === String(id));
const positiveId = value => typeof value === "string" && value.trim().length > 0 && value.trim().length <= 200;
const text = value => String(value || "").trim().slice(0, 500);

const invalid = (data, motivo) => ({ data, resumo: { ok:false, motivo } });

export function isD4ReconciliationRestricted(data, command, actor) {
  const {type,payload={}}=command;
  const cmd=RECONCILIATION_COMMAND;
  if(type===cmd.SETTLE_COMPANY_RECEIVABLE)return isD4Restricted(actor,D4_ACTION.REGISTER_RECEIPT);
  if(type===cmd.CONFIRM_RECEIPT&&payload.targetType==='medicao')return isD4Restricted(actor,D4_ACTION.REGISTER_RECEIPT);
  if(type===cmd.CONFIRM_PAYMENT&&payload.targetType==='nota')return isD4Restricted(actor,D4_ACTION.REGISTER_PAYMENT);
  if(type===cmd.REVERSE_PARTIAL_CASH){
    const link=activeCashAllocations(data).find(item=>item.id===payload.allocationId&&item.transactionId===payload.transactionId);
    return isD4Restricted(actor,link?.sourceType==='medicao'?D4_ACTION.UNLINK_RECEIPT:
      link?.sourceType==='nota_fiscal'?D4_ACTION.UNLINK_PAYMENT:undefined);
  }
  if([cmd.REVERSE_RECONCILIATION,cmd.REPAIR_COMPANY_EXPENSE_DUPLICATE].includes(type)){
    return isD4BankUnlinkRestricted(actor,findTransaction(data,payload.transactionId));
  }
  if(type===cmd.AUTO_MATCH&&(
    isD4Restricted(actor,D4_ACTION.REGISTER_RECEIPT)||isD4Restricted(actor,D4_ACTION.REGISTER_PAYMENT))){
    const row=criarFilaAutomatica(data).find(item=>String(item.tr.id)===String(payload.transactionId));
    const automatic=comandoAutomaticoSeguro(row);
    return Boolean(automatic&&automatic.type!==cmd.AUTO_MATCH&&isD4ReconciliationRestricted(data,automatic,actor));
  }
  return false;
}

const mustBePending = (data, transactionId, sign) => {
  const transaction=findTransaction(data, transactionId);
  if(!transaction)return { error:"Transação não encontrada." };
  if(transaction.status!=="pendente")return { error:"A transação já não está pendente para conciliação." };
  if(sign && Math.sign(Number(transaction.valor||0))!==sign)return { error:sign>0?"Esta ação exige uma entrada bancária.":"Esta ação exige uma saída bancária." };
  return { transaction };
};

// Todas as liquidações simples usam o valor integral do movimento importado.
// Um rateio parcial deve passar pelo comando N:N, que confere os centavos e
// mantém saldo explícito — nunca por um campo numérico livre na interface.
const transactionAmount = transaction => Math.abs(Number(transaction?.valor || 0));
const commandId = prefix => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,10)}`;

const allocateTransaction = (data, transaction, payload, actor) => {
  const allocations=Array.isArray(payload.allocations)?payload.allocations:[];
  if(!allocations.length)return invalid(data,"Informe ao menos um destino para o rateio.");
  const isIncome=Number(transaction.valor)>0;
  const direction=isIncome?"entrada":"saida";
  const competence=String(payload.competence||transaction.data?.slice(0,7)||"");
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(competence))return invalid(data,"Informe uma competência válida para o lançamento.");
  if(isDateInClosedPeriod(data,transaction.data))return invalid(data,"O período da data bancária está fechado. Reabra o fechamento antes de conciliar.");
  if(allocations.some(item=>!item||!["obra","empresa"].includes(item.destination)))return invalid(data,"Selecione um destino válido para cada rateio.");
  const normalized=allocations.map(item=>({
    destination:item.destination,obraId:item.destination==="obra"?String(item.obraId||""):"",
    category:isIncome&&["aporte","outros"].includes(item.category)?(item.category==="aporte"?"aporte_cliente":"outros_recursos"):(text(item.category)||(isIncome?"receita":"outros")),value:Number(item.value||0),
  }));
  if(normalized.some(item=>!(item.value>0)||!Number.isFinite(item.value)||!Number.isSafeInteger(Math.round(item.value*100))||Math.abs(item.value*100-Math.round(item.value*100))>0.000001))return invalid(data,"Todo rateio precisa ter valor válido, maior que zero e com até dois decimais.");
  const categories=normalized.map(item=>findReconciliationCategory(data,{direction,destination:item.destination,category:item.category}));
  if(categories.some(category=>!category))return invalid(data,"Selecione uma categoria válida para a direção e o destino do movimento.");
  if(normalized.some(item=>item.destination==="obra"&&!positiveId(item.obraId)))return invalid(data,"Selecione a obra de cada rateio.");
  const amountInCents=Math.round(transactionAmount(transaction)*100);
  if(!Number.isSafeInteger(amountInCents)||amountInCents<=0)return invalid(data,"O valor bancário é inválido.");
  const allocatedInCents=normalized.reduce((sum,item)=>sum+Math.round(item.value*100),0);
  if(allocatedInCents!==amountInCents)return invalid(data,"O rateio não fecha exatamente o valor do extrato.");
  const knownWorks=new Set((data.obras||[]).map(work=>String(work.id)));
  if(normalized.some(item=>item.destination==="obra"&&!knownWorks.has(item.obraId)))return invalid(data,"Uma obra selecionada não existe mais no servidor.");

  if(payload.worker?.employeeId){
    const employee=(data.employees||[]).find(item=>String(item.id)===String(payload.worker.employeeId));
    if(!employee||!active(employee)||employee.active===false)return invalid(data,"Selecione um funcionário cadastrado e ativo para confirmar o pagamento.");
    if(isIncome||normalized.length!==1||normalized[0].destination!=="obra"||normalized[0].category!=="mao_obra")return invalid(data,"Para um funcionário, use um único pagamento de mão de obra ou vincule o título da folha com seu rateio original.");
    const advanceId=String(payload.worker.advanceId||"");
    const advance=advanceId&&eligiblePayrollAdvancesForDebit(data,employee.id,transaction).find(item=>item.id===advanceId);
    if(advanceId&&!advance)return invalid(data,"O adiantamento não corresponde ao funcionário, à data e ao valor do débito ou já foi conciliado.");
    const relatedTitle=(data.titulosFolha||[]).find(title=>String(title.employeeId)===String(employee.id)&&active(title)
      &&(saldoTituloFolha(title)>0.01||String(title.competencia||title.periodoFim?.slice(0,7)||"")===competence));
    if(relatedTitle&&!advance)return invalid(data,"Já existe título de folha para este funcionário no período ou com saldo em aberto. Vincule o pagamento ao título da folha para não duplicar o custo no DRE.");
    // O ponto já reconheceu o salário. O cartão PIX registra apenas o caixa,
    // reutilizando a mutação de folha, inclusive antes do fechamento do título.
    const result=registrarPagamentoEConciliar(data,{transacaoId:transaction.id,tipo:"funcionario",entidadeId:employee.id,
      valor:transactionAmount(transaction),dataPagamento:transaction.data,obraId:normalized[0].obraId,operador:actor,
      ...(advance?{adiantamentoId:advance.id}:{})});
    if(!result.resumo.ok)return result;
    return {...result,data:{...result.data,transacoes:result.data.transacoes.map(item=>item.id===transaction.id?{...item,
      rateios:[{destino:"obra",obraId:normalized[0].obraId,categoria:"mao_obra",valor:transactionAmount(transaction),competencia:competence}],
      recebedorMaoObra:{employeeId:employee.id,employeeName:employee.name||employee.nome||"",pixHolder:employee.pixHolder||"",valorPago:transactionAmount(transaction),
        confirmadoEm:new Date().toISOString(),confirmadoPorId:actor?.id||"",confirmadoPor:actor?.nome||actor?.email||"Operador"},
    }:item)}};
  }
  if(categories.some(category=>["cost","revenue"].includes(category.effect))&&isCompetenceInClosedPeriod(data,competence))return invalid(data,"A competência do lançamento está fechada. Reabra o período antes de conciliar.");
  let reviewedExpenseIds=[];
  if(!isIncome&&categories.some(category=>category.effect==="cost")){
    const {blocked,candidates}=inspectCompanyExpenseDuplicates(data,transaction);
    if(candidates.length&&actor.obraId){
      return invalid(data,"Este movimento exige conferência pela equipe financeira com acesso geral à empresa.");
    }
    if(blocked)return invalid(data,"Este pagamento já está identificado em uma despesa da empresa. Confira o lançamento existente antes de conciliar.");
    if(candidates.length){
      const reviewed=new Set(Array.isArray(payload.duplicateReviewIds)?payload.duplicateReviewIds:[]);
      if(reviewed.size!==candidates.length||candidates.some(({expense})=>!reviewed.has(expense.id))){
        return invalid(data,"Confira os pagamentos existentes antes de registrar outra despesa. Vincule o original ou confirme que são pagamentos diferentes.");
      }
      reviewedExpenseIds=candidates.map(({expense})=>expense.id);
    }
  }

  const measurementId=String(payload.measurementId||"");
  const measurement=measurementId?(data.medicoes||[]).find(item=>String(item.id)===measurementId):null;
  if(measurementId&&!measurement)return invalid(data,"A medição selecionada não existe mais.");
  if(measurement&&(!normalized.some(item=>item.destination==="obra"&&item.obraId===String(measurement.obraId))))return invalid(data,"A medição deve ser rateada para a própria obra.");
  const measurementAmount=measurement?normalized.filter(item=>item.destination==="obra"&&item.obraId===String(measurement.obraId)).reduce((sum,item)=>sum+item.value,0):0;
  if(measurement&&(!isIncome||!active(measurement)))return invalid(data,"A medição deve estar ativa e receber uma entrada bancária.");
  if(measurement&&normalized.some(item=>item.destination==="obra"&&item.obraId===String(measurement.obraId)&&item.category!=="receita"))return invalid(data,"Use a categoria Recebimento de cliente a vincular para liquidar a medição existente sem reconhecer nova receita.");
  if(measurement&&needsMeasurementReceiptReview(data,measurement,transaction.id))return invalid(data,EXISTING_MEASUREMENT_RECEIPT);
  if(measurement&&measurementAmount>Number(measurement.valorPrevisto||0)-totalRecebidoMedicao(measurement)+0.01)return invalid(data,"O recebimento supera o saldo da medição.");

  const newOtherExpenses=[];const newCompanyExpenses=[];const newReceipts=[];const generated=[];
  const recognitionDate=String(transaction.data||"").startsWith(competence)?transaction.data:`${competence}-01`;
  normalized.forEach((item,index)=>{
    if(isIncome&&measurement&&item.destination==="obra"&&item.obraId===String(measurement.obraId))return;
    const id=commandId("alloc");
    if(isIncome){
      const effect=categories[index].effect;
      newReceipts.push({id,obraId:item.obraId,date:transaction.data,amount:item.value,description:`[Extrato] ${text(transaction.descricao)}`.slice(0,120),
        categoria:item.category,competencia:competence,dataReconhecimento:recognitionDate,
        efeitoDRE:effect==="revenue"?"receita":effect==="unallocated"?"a_classificar":"sem_efeito",
        naturezaEntrada:effect,tipo:"recebimento_avulso",origem:"conciliacao_bancaria",transacaoId:transaction.id,conciliado:true,
        registradoPorId:actor?.id||"",registradoPor:actor?.nome||actor?.email||"Operador",registradoEm:new Date().toISOString()});
      generated.push({tipo:"payments",id,entidadeId:id});
    }else{
      const expense={id,competencia:competence,data:recognitionDate,dataPagamento:transaction.data,pago:true,categoria:item.category,descricao:`[Extrato] ${text(transaction.descricao)}`.slice(0,120),valor:item.value,transacaoId:transaction.id};
      if(item.destination==="obra"){
        newOtherExpenses.push({...expense,obraId:item.obraId});generated.push({tipo:"outrasDesp",id,entidadeId:id});
      }else{
        newCompanyExpenses.push({...expense,recorrente:false});generated.push({tipo:"despesasEmpresa",id,entidadeId:id});
      }
    }
  });
  const receiptId=measurement?commandId("rec"):"";
  const medicoes=measurement?(data.medicoes||[]).map(item=>String(item.id)===measurementId
    ?aplicarRecebimentoMedicao(item,{id:receiptId,valor:measurementAmount,data:transaction.data,origem:"conciliacao_bancaria",transacaoId:transaction.id,actor})
    :item):(data.medicoes||[]);
  if(measurement)generated.push({tipo:"recebimentoMedicao",id:receiptId,entidadeId:measurement.id});
  const worker=payload.worker&&positiveId(payload.worker.employeeId)?{
    employeeId:String(payload.worker.employeeId),employeeName:text(payload.worker.employeeName),pixHolder:text(payload.worker.pixHolder),valorPago:transactionAmount(transaction),
    confirmadoEm:new Date().toISOString(),confirmadoPorId:actor?.id||"",confirmadoPor:actor?.nome||actor?.email||"Operador",
  }:null;
  const automaticRule=payload.autoRule&&normalized.length===1&&text(payload.autoRule.pattern)?{
    id:commandId("rule"),nome:text(payload.autoRule.name)||`Regra ${text(payload.autoRule.pattern)}`,
    padrao:text(payload.autoRule.pattern),destino:normalized[0].destination,obraId:normalized[0].obraId,
    categoria:normalized[0].category,ativa:true,criadoPorId:actor?.id||"",criadoPor:actor?.nome||actor?.email||"Operador",criadoEm:new Date().toISOString(),
    direction,
  }:null;
  const transactions=(data.transacoes||[]).map(item=>String(item.id)===String(transaction.id)?{
    ...item,status:"conciliado",rateios:normalized.map(row=>({destino:row.destination,obraId:row.obraId,categoria:row.category,valor:row.value,competencia:competence})),gerados:generated,vinculo:measurement?{tipo:"medicao",id:measurement.id}:null,recebedorMaoObra:worker,
    statusAtualizadoEm:new Date().toISOString(),statusAtualizadoPorId:actor?.id||"",statusAtualizadoPor:actor?.nome||actor?.email||"Operador",
  }:item);
  const historico=[...(data.historicoConc||[]),{id:commandId("hist"),criadoEm:new Date().toISOString(),transacaoId:transaction.id,extratoId:transaction.extratoId,acao:"conciliada",statusAnterior:transaction.status,statusNovo:"conciliado",descricao:measurement?`Medição ${measurement.descricao||measurement.id} conciliada`:`${normalized.length} rateio(s) confirmado(s)`,valor:transaction.valor,operadorId:actor?.id||"",operador:actor?.nome||actor?.email||"Operador"}];
  return {data:{...data,transacoes:transactions,medicoes,outrasDesp:[...(data.outrasDesp||[]),...newOtherExpenses],despesasEmpresa:[...(data.despesasEmpresa||[]),...newCompanyExpenses],payments:[...(data.payments||[]),...newReceipts],regrasConc:automaticRule?[...(data.regrasConc||[]),automaticRule]:(data.regrasConc||[]),historicoConc:historico},resumo:{ok:true,criados:generated,vinculo:measurement?{tipo:"medicao",id:measurement.id}:null,
    ...(reviewedExpenseIds.length?{reviewedExpenseIds}:{}),
  }};
};

function repairCompanyExpenseDuplicate(data, transaction, payload, actor) {
  if(actor.role!=="admin"||actor.active===false||actor.obraId){
    return invalid(data,"Somente administrador com acesso geral à empresa pode corrigir a duplicidade.");
  }
  const reason=text(payload.reason);
  if(!reason)return invalid(data,"Informe o motivo da correção.");
  const {generated,candidates,closed}=inspectCompanyExpenseDuplicates(data,transaction);
  const target=candidates.find(({expense})=>expense.id===payload.targetId);
  if(!generated||generated.id!==payload.generatedId||!target){
    return invalid(data,"Os lançamentos mudaram ou não podem ser corrigidos por esta revisão. Confira novamente.");
  }
  if(closed||target.closed)return invalid(data,"A competência está fechada. Reabra o período antes de corrigir.");
  const expenseIds=new Set([generated.id,target.expense.id]);
  if(activeCashAllocations(data).some(link=>expenseIds.has(link.sourceId)||expenseIds.has(link.sourceSubId))){
    return invalid(data,"Há vínculos parciais nesses lançamentos. Confira os vínculos no DRE antes de corrigir.");
  }
  const reversed=desfazerConciliacao(data,transaction.id,actor,reason);
  if(!reversed.resumo.ok)return reversed;
  const linked=vincularPagamentoExistente(reversed.data,{
    transacaoId:transaction.id,tipo:"despesasEmpresa",entidadeId:target.expense.id,
    pagamentoId:target.expense.id,operador:actor,observacao:reason,
  });
  if(!linked.resumo.ok)return invalid(data,linked.resumo.motivo);
  return {
    data:{...linked.data,transacoes:linked.data.transacoes.map(item=>
      item.id===transaction.id?{...item,rateios:[]}:item)},
    resumo:{...linked.resumo,generatedId:generated.id,targetId:target.expense.id},
  };
}

export const applyReconciliationCommand = (data, command = {}, actor = {}) => {
  const payload=command.payload || {};
  if(command.type===RECONCILIATION_COMMAND.CREATE_COMPANY_RECEIVABLE)return createCompanyReceivable(data,command,actor);
  const transactionId=String(payload.transactionId || "");
  if((data.transacoes||[]).some(t=>t.importReversal&&[transactionId,payload.originalTransactionId,payload.counterpartyTransactionId].includes(String(t.id))))return invalid(data,'Movimento de importação revertida: somente consulta e auditoria.');
  if(!positiveId(transactionId))return invalid(data,"Identificador da transação inválido.");
  const rentalUsesBank=id=>(data.rentalInvoiceReceipts||[]).some(receipt=>String(receipt.transactionId)===String(id)&&receipt.status!=='cancelled');
  const rentalBridge=command.type===RECONCILIATION_COMMAND.CONFIRM_RENTAL_RECEIPT;
  const rentalUndo=command.type===RECONCILIATION_COMMAND.REVERSE_RECONCILIATION&&['rentalInvoice','rentalInvoiceBatch'].includes(findTransaction(data,transactionId)?.vinculo?.tipo);
  if((rentalUsesBank(transactionId)&&!rentalBridge&&!rentalUndo)||
    [payload.originalTransactionId,payload.counterpartyTransactionId].filter(Boolean).some(rentalUsesBank))return invalid(data,'Este movimento já está registrado em uma locação. Vincule a fatura existente para não duplicar a receita.');
  const hold = reconciliationHold(findTransaction(data, transactionId));
  if(hold)return invalid(data,hold);
  if([RECONCILIATION_COMMAND.LINK_PARTIAL_CASH,RECONCILIATION_COMMAND.REVERSE_PARTIAL_CASH].includes(command.type)){
    return applyCashAllocation(data,{...payload,idempotencyKey:command.idempotencyKey},actor,command.type===RECONCILIATION_COMMAND.REVERSE_PARTIAL_CASH);
  }
  const partialLinks=activeCashAllocations(data);
  if(partialLinks.some(link=>link.transactionId===transactionId))return invalid(data,"Este movimento possui vínculos parciais. Desfaça os vínculos pelo gestor do DRE antes de reclassificá-lo.");
  if(command.type===RECONCILIATION_COMMAND.SETTLE_COMPANY_RECEIVABLE){
    const checked=mustBePending(data,transactionId,1);
    return checked.error?invalid(data,checked.error):settleCompanyReceivable(data,checked.transaction,payload.titleId,actor,allocateTransaction);
  }
  if(command.type===RECONCILIATION_COMMAND.EDIT_CLASSIFICATION)return editReconciliationClassification(data,findTransaction(data,transactionId),payload,actor);
  if(command.type===RECONCILIATION_COMMAND.LINK_RENTAL_COLLECTION){
    return linkExistingRentalCollection(data,findTransaction(data,transactionId),payload,actor);
  }
  if(command.type===RECONCILIATION_COMMAND.CONFIRM_RENTAL_RECEIPT){
    const checked=mustBePending(data,transactionId,1);
    if(checked.error)return invalid(data,checked.error);
    return confirmRentalReceipt(data,checked.transaction,payload,actor,command.idempotencyKey);
  }
  if(command.type===RECONCILIATION_COMMAND.LINK_EXISTING_PAYMENT&&partialLinks.some(link=>[link.sourceId,link.sourceSubId].filter(Boolean).includes(String(payload.paymentId||payload.targetId))))return invalid(data,"O pagamento já possui vínculos parciais no DRE.");
  if(command.type===RECONCILIATION_COMMAND.CONFIRM_TRANSFER&&reconciliationHold(findTransaction(data,payload.counterpartyTransactionId)))return invalid(data,"A outra ponta está bloqueada para conferência da composição do aporte.");
  if(command.type===RECONCILIATION_COMMAND.CONFIRM_TRANSFER&&partialLinks.some(link=>link.transactionId===payload.counterpartyTransactionId))return invalid(data,"A outra ponta possui vínculos parciais no DRE.");

  if(command.type===RECONCILIATION_COMMAND.AUTO_MATCH){
    if(!["admin", "financeiro"].includes(actor.role))return invalid(data,"A automação exige perfil Financeiro ou Administrador.");
    const row=criarFilaAutomatica(data).find(item=>String(item.tr.id)===transactionId);
    const automatic=comandoAutomaticoSeguro(row);
    if(!automatic)return invalid(data,row?.motivo||"Movimento indisponível para conciliação automática.");
    if(automatic.type===RECONCILIATION_COMMAND.CONFIRM_RENTAL_RECEIPT&&actor.obraId)return invalid(data,"O recebimento de locação exige acesso financeiro geral.");
    const result=applyReconciliationCommand(data,{...automatic,idempotencyKey:command.idempotencyKey},actor);
    if(!result.resumo.ok)return result;
    const auditoria={regra:REGRA_AUTOMATICA,evidencias:row.analise.melhorCandidata.motivos,contraparte:row.analise.identidadeProvavel,executadaEm:new Date().toISOString()};
    return {...result,data:{...result.data,transacoes:result.data.transacoes.map(tr=>String(tr.id)===transactionId?{...tr,automacaoConciliacao:auditoria}:tr)},resumo:{...result.resumo,automatica:true,regra:REGRA_AUTOMATICA}};
  }

  if(command.type===RECONCILIATION_COMMAND.CONFIRM_RECEIPT){
    const checked=mustBePending(data,transactionId,1);
    if(checked.error)return invalid(data,checked.error);
    if(!["medicao","entradaContrato"].includes(payload.targetType))return invalid(data,"Origem de recebimento inválida.");
    if(!positiveId(payload.targetId))return invalid(data,"Selecione a parcela, medição ou contrato.");
    return registrarPagamentoEConciliar(data,{
      transacaoId:transactionId,tipo:payload.targetType,entidadeId:payload.targetId,
      valor:transactionAmount(checked.transaction),dataPagamento:checked.transaction.data,
      observacao:text(payload.observacao),operador:actor,
    });
  }

  if(command.type===RECONCILIATION_COMMAND.CONFIRM_MANUAL_ENTRY){
    const checked=mustBePending(data,transactionId,1);
    if(checked.error)return invalid(data,checked.error);
    const allowed=new Set(["recebimento_administracao","recebimento_avulso","adiantamento","entrada_caixa_obra","aporte_socio","emprestimo","outra_entrada"]);
    if(!allowed.has(payload.entryType))return invalid(data,"Tipo de entrada manual inválido.");
    if(["recebimento_administracao","entrada_caixa_obra"].includes(payload.entryType)&&!positiveId(payload.obraId))return invalid(data,"Selecione a obra que recebeu o valor.");
    return criarLancamentoPelaTransacao(data,{
      transacaoId:transactionId,tipoLancamento:payload.entryType,obraId:payload.obraId||"",
      categoria:text(payload.categoria)||"outros",descricao:text(payload.descricao),operador:actor,duplicidadeRevisada:true,
    });
  }

  if(command.type===RECONCILIATION_COMMAND.CONFIRM_PAYMENT){
    const checked=mustBePending(data,transactionId,-1);
    if(checked.error)return invalid(data,checked.error);
    if(!["nota","pedido","medicaoTerc","terceiro","funcionario","tituloFolha"].includes(payload.targetType))return invalid(data,"Origem de pagamento inválida.");
    if(!positiveId(payload.targetId))return invalid(data,"Selecione a obrigação a pagar.");
    if(['nota','pedido'].includes(payload.targetType)&&isFuturePaymentDate(checked.transaction.data))return invalid(data,FUTURE_PAYMENT_DATE_ERROR);
    // Só usada por tipo==="terceiro" (o único destino sem obra própria já
    // cadastrada) - achado de 25/08/2026: sem isso, pagamento direto a
    // terceiro sem medição sempre caía como custo da empresa no DRE, mesmo
    // a candidata do motor já sabendo a obra certa (ver selectors.js).
    // Validada contra data.obras para nunca persistir um id inventado -
    // mesmo padrão de knownWorks em allocateTransaction (acima).
    const knownWorks=new Set((data.obras||[]).map(work=>String(work.id)));
    const targetObraId=positiveId(payload.targetObraId)&&knownWorks.has(String(payload.targetObraId))?String(payload.targetObraId):"";
    return registrarPagamentoEConciliar(data,{
      transacaoId:transactionId,tipo:payload.targetType,entidadeId:payload.targetId,
      valor:transactionAmount(checked.transaction),dataPagamento:checked.transaction.data,
      obraId:targetObraId,observacao:text(payload.observacao),operador:actor,
      adiantamento:payload.adiantamento,motivoAdiantamento:text(payload.motivoAdiantamento),
    });
  }

  if(command.type===RECONCILIATION_COMMAND.LINK_EXISTING_PAYMENT){
    const checked=mustBePending(data,transactionId);
    if(checked.error)return invalid(data,checked.error);
    if(!positiveId(payload.targetType)||!positiveId(payload.targetId))return invalid(data,"Vínculo financeiro inválido.");
    return vincularPagamentoExistente(data,{transacaoId:transactionId,tipo:payload.targetType,entidadeId:payload.targetId,pagamentoId:payload.paymentId||"",observacao:text(payload.observacao),operador:actor});
  }

  if(command.type===RECONCILIATION_COMMAND.CONFIRM_TRANSFER){
    const origin=mustBePending(data,transactionId);
    if(origin.error)return invalid(data,origin.error);
    if(payload.workCashObraId){
      if(payload.counterpartyTransactionId||!positiveId(payload.workCashObraId))return invalid(data,"Selecione somente o caixa de destino ou origem.");
      return conciliarTransferenciaCaixaObra(data,{transacaoId:transactionId,obraId:String(payload.workCashObraId),operador:actor});
    }
    if(!positiveId(payload.counterpartyTransactionId))return invalid(data,"Selecione a outra ponta da transferência.");
    return marcarTransferenciaInterna(data,{transacaoOrigemId:transactionId,transacaoDestinoId:payload.counterpartyTransactionId,operador:actor});
  }

  if(command.type===RECONCILIATION_COMMAND.CONFIRM_REVERSAL){
    const checked=mustBePending(data,transactionId);
    if(checked.error)return invalid(data,checked.error);
    return marcarEstorno(data,{transacaoId:transactionId,transacaoOrigemId:payload.originalTransactionId||"",operador:actor});
  }

  if(command.type===RECONCILIATION_COMMAND.CONFIRM_ALLOCATION){
    const checked=mustBePending(data,transactionId);
    if(checked.error)return invalid(data,checked.error);
    return allocateTransaction(data,checked.transaction,payload,actor);
  }

  if(command.type===RECONCILIATION_COMMAND.REPAIR_COMPANY_EXPENSE_DUPLICATE){
    return repairCompanyExpenseDuplicate(data,findTransaction(data,transactionId),payload,actor);
  }

  if(command.type===RECONCILIATION_COMMAND.REVERSE_RECONCILIATION){
    const transaction=findTransaction(data,transactionId);
    if(!transaction)return invalid(data,"Transação não encontrada.");
    const reason=text(payload.reason);
    if(!reason)return invalid(data,"Informe o motivo do estorno da conciliação.");
    if(transaction.vinculo?.tipo==='rentalInvoiceBatch')return reverseRentalCollection(data,transaction,{...payload,reason},actor);
    if(payload.expectedBatchVersion!==undefined)return invalid(data,'O vínculo das faturas mudou. Atualize a Conciliação.');
    return desfazerConciliacao(data,transactionId,actor,reason);
  }

  return invalid(data,"Comando de conciliação inválido.");
};
