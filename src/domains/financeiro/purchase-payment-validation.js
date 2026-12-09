import {availableOrderPayments} from './order-payment-links.js';
import {active,toCents} from "./facts.js";
import {saldoPagamentoPedido} from "../compras/calculations.js";
import {invoiceFiscalPending,saldoPagamentoNotaCentavos} from "./payables.js";
import {avaliarPagamentoPedido} from "../compras/payment-conference.js";
import {operationalWarning} from '../compras/workflow-advisories.js';
import {technicalRetentionCents,retentionInvoiceMeasurement,RETENTION_PAYMENT_GUIDANCE} from '../terceirizados/technical-retention.js';

export const validatePurchasePayment=(data,{type,target,value,adiantamento,motivo,actorRole})=>{
  if(type==='nota'&&technicalRetentionCents(retentionInvoiceMeasurement(data,target)))return {error:RETENTION_PAYMENT_GUIDANCE};
  if(!target||!active(target)&&!(type==='pedido'&&target.status==='rascunho'&&target.ativo!==false&&!target.deletedAt))return {error:"A obrigação está cancelada ou inativa."};
  if(!(value>0)||!Number.isFinite(value))return {error:"Informe um valor positivo para o pagamento."};
  if(type==='pedido'){
    if(value>saldoPagamentoPedido(target)+0.01)return {error:"O pagamento supera o saldo da obrigação."};
    return avaliarPagamentoPedido(data,{pedidoId:target.id,valor:value,adiantamento,motivo,actorRole});
  }
  const cents=toCents(value);
  if(!Number.isSafeInteger(cents)||cents<=0||Math.abs(value-cents/100)>0.000001){
    return {error:"Informe o valor do pagamento em reais e centavos."};
  }
  if(cents>saldoPagamentoNotaCentavos(target))return {error:"O pagamento supera o saldo da obrigação."};
  const pending=invoiceFiscalPending(target);
  const warnings=pending?[operationalWarning('INVOICE_REVIEW_PENDING','documento','Financeiro / conferência fiscal','Pagamento com conferência fiscal pendente.','Revise a ficha fiscal e registre a decisão. Pagar não aprova a nota automaticamente.')]:[];
  if(availableOrderPayments(data,target).length)warnings.push(operationalWarning('ORDER_PAYMENTS_TO_REVIEW','pagamento','Financeiro','O pedido já tem pagamentos que não estão vinculados a esta nota.','Confira os adiantamentos antes de registrar outro pagamento real. Não repita o mesmo fato nem associe apenas por valor ou descrição.'));
  return {campos:{conferenciaFiscalPendente:pending,workflowWarnings:warnings},warnings};
};
