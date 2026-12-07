import { RECONCILIATION_COMMAND, isD4ReconciliationRestricted } from "./reconciliation-command.js";
import { podeAcessarAba } from "../src/domains/administracao/abas-acesso.js";
import { comandoAutomaticoSeguro, criarFilaAutomatica } from "../src/domains/conciliacao/automation.js";
import { validateExistingPaymentLink } from "../src/domains/conciliacao/existing-payment-link.js";
import {canUseCompanyReceivables} from '../src/domains/financeiro/company-receivables.js';

const findById=(items,id)=>(items||[]).find(item=>String(item?.id||"")===String(id||""));
const normalize=value=>String(value||"").trim().toLowerCase();
const recordWork=item=>String(item?.obraId||item?.obra||"");
const targetCollections={
  medicao:"medicoes",nota:"notasFiscais",nota_fiscal:"notasFiscais",pagamentoNota:"notasFiscais",
  pedido:"pedidos",pagamentoPedido:"pedidos",medicaoTerc:"medicoesTerc",terceiro:"terceirizados",
  funcionario:"employees",tituloFolha:"titulosFolha",caixaObra:"caixaObra",pagsTerceiros:"pagsTerceiros",
  outrasDesp:"outrasDesp",payments:"payments",
};

function financialTargetInWork(data,type,id,work){
  const target=type==="entradaContrato"?findById(data.comercial?.contratos,id):findById(data[targetCollections[type]],id);
  if(!target)return false;
  if(type==="tituloFolha"){
    const allocations=target.rateiosPorObra||[];
    if(allocations.length)return allocations.every(item=>recordWork(item)===work);
    if(!recordWork(target))return recordWork(findById(data.employees,target.employeeId))===work;
  }
  if((target.rateios||[]).some(item=>recordWork(item)&&recordWork(item)!==work))return false;
  return recordWork(target)===work;
}

function scopedBankMovement(data,id,work){
  const movement=findById(data.transacoes,id);
  if(!movement||recordWork(movement)!==work)return null;
  if((movement.rateios||[]).some(item=>item.destino==='empresa'||(recordWork(item)&&recordWork(item)!==work)))return null;
  if(movement.vinculo?.obraId&&recordWork(movement.vinculo)!==work)return null;
  return movement;
}

function scopedFinancialCommandAllowed(data,command,work){
  const payload=command.payload||{},type=command.type,cmd=RECONCILIATION_COMMAND;
  const movement=scopedBankMovement(data,payload.transactionId,work);
  if(!movement)return false;
  if(type===cmd.AUTO_MATCH){
    if(movement.status==="conciliado"&&movement.vinculo){
      return financialTargetInWork(data,movement.vinculo.tipo,movement.vinculo.id,work);
    }
    const match=comandoAutomaticoSeguro(criarFilaAutomatica(data).find(row=>String(row.tr.id)===String(movement.id)));
    return Boolean(match&&match.type!==cmd.AUTO_MATCH&&scopedFinancialCommandAllowed(data,match,work));
  }
  if([cmd.CONFIRM_RECEIPT,cmd.CONFIRM_PAYMENT,cmd.LINK_EXISTING_PAYMENT].includes(type)){
    const {targetType,targetId,targetObraId,paymentId}=payload;
    if(targetObraId&&String(targetObraId)!==work)return false;
    if(!financialTargetInWork(data,targetType,targetId,work))return false;
    if(type!==cmd.LINK_EXISTING_PAYMENT)return true;
    const {payment}=validateExistingPaymentLink(data,{transaction:movement,tipo:targetType,entidadeId:targetId,pagamentoId:paymentId});
    if(!payment||(recordWork(payment)&&recordWork(payment)!==work))return false;
    return [...(data.notasFiscais||[]),...(data.pedidos||[])].every(parent=>
      !(parent.pagamentos||[]).some(item=>item.id===payment.id)||recordWork(parent)===work);
  }
  if(type===cmd.CONFIRM_ALLOCATION){
    return Array.isArray(payload.allocations)&&payload.allocations.length>0&&
      payload.allocations.every(item=>item.destination==='obra'&&recordWork(item)===work)&&
      (!payload.measurementId||financialTargetInWork(data,"medicao",payload.measurementId,work))&&
      (!payload.worker?.employeeId||financialTargetInWork(data,"funcionario",payload.worker.employeeId,work));
  }
  if(type===cmd.CONFIRM_MANUAL_ENTRY){
    return ["recebimento_administracao","recebimento_avulso","entrada_caixa_obra"].includes(payload.entryType)&&String(payload.obraId)===work;
  }
  if(type===cmd.CONFIRM_TRANSFER){
    return payload.workCashObraId?String(payload.workCashObraId)===work:Boolean(scopedBankMovement(data,payload.counterpartyTransactionId,work));
  }
  if(type===cmd.CONFIRM_REVERSAL){
    return !payload.originalTransactionId||Boolean(scopedBankMovement(data,payload.originalTransactionId,work));
  }
  if(type===cmd.REVERSE_RECONCILIATION&&movement.vinculo){
    return financialTargetInWork(data,movement.vinculo.tipo,movement.vinculo.id,work);
  }
  return false;
}

const allowedRhPaymentTarget=(data,payload,actor)=>{
  const actorWorkId=String(actor?.obraId||"");
  if(payload?.targetType==="funcionario"){
    const employee=findById(data?.employees,payload.targetId);
    return Boolean(employee&&(!actorWorkId||String(employee.obraId||employee.obra||"")===actorWorkId));
  }
  if(payload?.targetType==="tituloFolha"){
    const title=findById(data?.titulosFolha,payload.targetId);
    if(!title)return false;
    const employee=findById(data?.employees,title.employeeId||title.funcionarioId||title.employee?.id);
    return !actorWorkId||String(title.obraId||employee?.obraId||employee?.obra||"")===actorWorkId;
  }
  return false;
};

const rhAllocationError=(data,payload,actor)=>{
  const transaction=findById(data?.transacoes,payload?.transactionId);
  if(!transaction||Number(transaction.valor||0)>=0)return "O RH só pode conciliar saídas bancárias de mão de obra.";
  const employee=findById(data?.employees,payload?.worker?.employeeId);
  if(!employee)return "Selecione um funcionário cadastrado para confirmar o pagamento.";
  const allocations=Array.isArray(payload?.allocations)?payload.allocations:[];
  if(!allocations.length)return "Informe a obra do pagamento de mão de obra.";
  const employeeWorkId=String(employee.obraId||employee.obra||"");
  const actorWorkId=String(actor?.obraId||"");
  for(const allocation of allocations){
    if(allocation?.destination!=="obra"||normalize(allocation?.category)!=="mao_obra"){
      return "O RH só pode apropriar pagamentos na categoria Mão de obra de uma obra.";
    }
    const workId=String(allocation?.obraId||"");
    if(!findById(data?.obras,workId))return "A obra selecionada não existe mais.";
    if(actorWorkId&&workId!==actorWorkId)return "Seu perfil não pode conciliar pagamentos de outra obra.";
    if(employeeWorkId&&workId!==employeeWorkId)return "O pagamento deve ser vinculado à obra atual do funcionário.";
  }
  return "";
};

// Política de comando aplicada no servidor. O RH recebe uma capacidade
// estreita: confirmar somente saídas de folha/mão de obra. Entradas,
// fornecedores, transferências, estornos e reversões continuam financeiras.
export const authorizeReconciliationCommand=(data,command={},actor={})=>{
  const currentProfile=data.usuarios?.find(item=>item.id===actor.id);
  const profile=currentProfile||actor;
  if(currentProfile&&currentProfile.role!==actor.role){
    return {ok:false,error:"Seu perfil mudou durante a operação. Atualize a sessão e confira o movimento."};
  }
  if([RECONCILIATION_COMMAND.CREATE_COMPANY_RECEIVABLE,RECONCILIATION_COMMAND.SETTLE_COMPANY_RECEIVABLE].includes(command.type)){
    const tab=command.type===RECONCILIATION_COMMAND.CREATE_COMPANY_RECEIVABLE?'fin':'conc';
    return [actor,profile].every(user=>canUseCompanyReceivables(user,tab)&&!isD4ReconciliationRestricted(data,command,user))
      ?{ok:true}:{ok:false,error:'Esta ação exige acesso financeiro da empresa.'};
  }
  if([actor,profile].some(user=>user.active===false||!podeAcessarAba(user,"conc"))){
    return {ok:false,error:"Seu perfil não pode acessar a Conciliação."};
  }
  if(isD4ReconciliationRestricted(data,command,profile))return {ok:false,error:'Seu perfil possui restrição para esta ação de conciliação.'};
  if(command.type===RECONCILIATION_COMMAND.REPAIR_COMPANY_EXPENSE_DUPLICATE&&
    (!currentProfile||[actor,currentProfile].some(user=>user.role!=="admin"||user.active===false||user.obraId||!podeAcessarAba(user,"conc")))){
    return {ok:false,error:"Somente o administrador com acesso geral na empresa pode corrigir duplicidades de despesas."};
  }
  if([RECONCILIATION_COMMAND.EDIT_CLASSIFICATION,RECONCILIATION_COMMAND.CONFIRM_RENTAL_RECEIPT,RECONCILIATION_COMMAND.LINK_RENTAL_COLLECTION].includes(command.type)&&
    (actor.active===false||actor.obraId||!podeAcessarAba(actor,'conc')||!['admin','financeiro'].includes(actor.role)))return {ok:false,error:'Esta operação exige perfil financeiro sem restrição de obra.'};
  if(command.type===RECONCILIATION_COMMAND.CONFIRM_TRANSFER&&command.payload?.workCashObraId){
    if(!["admin","financeiro"].includes(actor.role)||actor.active===false||!podeAcessarAba(actor,"conc")||!podeAcessarAba(actor,"caixa")||
      (actor.obraId&&String(actor.obraId)!==String(command.payload.workCashObraId))){
      return {ok:false,error:"Seu perfil não pode transferir recursos para este caixa de obra."};
    }
  }
  if([RECONCILIATION_COMMAND.LINK_PARTIAL_CASH,RECONCILIATION_COMMAND.REVERSE_PARTIAL_CASH].includes(command.type)&&actor.obraId)return {ok:false,error:"A gestão de vínculos entre contas exige um perfil financeiro sem restrição de obra."};
  if(["admin","financeiro"].includes(actor?.role)){
    const works=[...new Set([actor.obraId,profile.obraId].filter(Boolean).map(String))];
    return works.every(work=>scopedFinancialCommandAllowed(data,command,work))
      ?{ok:true}:{ok:false,error:"O movimento ou o destino da conciliação está fora do escopo da sua obra."};
  }
  if(actor?.role!=="rh")return {ok:false,error:"Seu perfil não pode operar a conciliação."};

  const payload=command.payload||{};
  if(command.type===RECONCILIATION_COMMAND.CONFIRM_ALLOCATION){
    const error=rhAllocationError(data,payload,actor);
    return error?{ok:false,error}:{ok:true};
  }
  if([RECONCILIATION_COMMAND.CONFIRM_PAYMENT,RECONCILIATION_COMMAND.LINK_EXISTING_PAYMENT].includes(command.type)){
    return allowedRhPaymentTarget(data,payload,actor)
      ?{ok:true}
      :{ok:false,error:"O RH só pode conciliar pagamentos de funcionários ou títulos da folha."};
  }
  return {ok:false,error:"Esta operação exige o perfil Financeiro ou Administrador."};
};
