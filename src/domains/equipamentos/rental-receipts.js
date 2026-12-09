import { isValidIsoDate } from "./date.js";
import { hasOpenRentalInvoice, rentalInvoiceOpenCents,rentalReceiptWork } from "./rental-invoices.js";
import {buildFinancialLedger} from '../financeiro/ledger.js';

const text=value=>String(value||"").trim();
export const validateRentalInvoiceReceipt=(invoice={},transaction={},input={},existing=[],data={})=>{
  if(transaction.importReversal||(transaction.status&&transaction.status!=='pendente'))return {ok:false,reason:'Selecione um movimento bancário pendente e não revertido.'};
  if(buildFinancialLedger(data).events.some(event=>event.transactionId===transaction.id&&['cash_in','cash_out'].includes(event.effect)))return {ok:false,reason:'O movimento já representa um pagamento ou recebimento no financeiro.'};
  if((data.payments||[]).some(item=>item.transacaoId===transaction.id&&!['cancelado','estornado'].includes(item.status))||
    (data.reconciliationLinks||[]).some(item=>item.transactionId===transaction.id&&item.status==='active'))return {ok:false,reason:'O movimento já está vinculado no financeiro. Confira a conciliação existente.'};
  if(!hasOpenRentalInvoice(invoice))return {ok:false,reason:"A fatura não possui saldo recebível."};
  const transactionId=text(input.transactionId),paymentDate=text(input.paymentDate||transaction.data);
  if(!transactionId||String(transaction.id)!==transactionId)return {ok:false,reason:"Selecione uma transação bancária existente."};
  if(existing.some(item=>item.transactionId===transactionId&&item.status!=="cancelled"))return {ok:false,reason:"Esta transação bancária já foi vinculada a um recebimento."};
  const transactionAmountCents=Math.round(Number(transaction.valor||transaction.amount||0)*100);
  if(!Number.isSafeInteger(transactionAmountCents)||transactionAmountCents<=0)return {ok:false,reason:"O recebimento exige uma entrada bancária positiva."};
  if(!isValidIsoDate(paymentDate))return {ok:false,reason:"Informe uma data válida para o recebimento."};
  const amountCents=Number(input.amountCents||0);
  if(!Number.isSafeInteger(amountCents)||amountCents<=0)return {ok:false,reason:"Informe um valor de recebimento válido."};
  if(amountCents>transactionAmountCents)return {ok:false,reason:"O valor recebido não pode superar a transação bancária."};
  if(amountCents>rentalInvoiceOpenCents(invoice))return {ok:false,reason:"O valor recebido não pode superar o saldo aberto da fatura."};
  return {ok:true,record:{invoiceId:String(invoice.id),rentalId:String(invoice.rentalId),...rentalReceiptWork(invoice),
    transactionId,paymentDate,amountCents,status:"confirmed",source:"bank_reconciliation",notes:text(input.notes)}};
};
