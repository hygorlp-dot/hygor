import {existingRentalCredit,suggestRentalCollections} from '../src/domains/conciliacao/rental-collection.js';
import {active,toCents} from '../src/domains/financeiro/facts.js';
import {buildFinancialLedger,selectCashFlow} from '../src/domains/financeiro/ledger.js';
import {isDateInClosedPeriod,isCompetenceInClosedPeriod} from '../src/domains/financeiro/workflows.js';
import {validateClosedCompanyDreMutation} from './closed-dre-mutation-guard.js';
import {isBankMovementInClosedPeriod,isFinancialDate} from '../src/domains/financeiro/dates.js';
import {rentalReceiptWork,rentalWorkId} from '../src/domains/equipamentos/rental-invoices.js';

export function linkExistingRentalCollection(data,movement,payload,actor) {
  const fail=motivo=>({data,resumo:{ok:false,motivo}});
  const pending=payload.expectedStatus==='pendente';
  if(pending&&(!movement||movement.status!=='pendente'||movement.vinculo||movement.gerados?.length||movement.obraId||
    movement.importReversal||!isFinancialDate(movement.data)||!(movement.valor>0)||
    !Number.isSafeInteger(toCents(movement.valor))||Math.abs(Number(movement.valor)*100-toCents(movement.valor))>0.000001||
    payload.paymentId!=null||payload.paymentVersion!=null||
    (data.payments||[]).some(row=>active(row)&&row.transacaoId===movement.id))){
    return fail('O crédito mudou ou já possui um recebimento. Atualize a conciliação.');
  }
  // Uma nova conciliação após estorno tem baixas próprias. O replay da mesma
  // solicitação é tratado pelo recibo idempotente antes de chegar aqui.
  const previousCycle=(data.rentalInvoiceReceipts||[]).some(r=>movement&&r.transactionId===movement.id&&r.status==='cancelled');
  const suffix=previousCycle?`:${crypto.randomUUID()}`:'';
  const payment=pending?{id:`rental_bank_batch:${movement.id}${suffix}`,transacaoId:movement.id,date:movement.data,
    amount:Number(movement.valor),categoria:'receita_locacoes',origem:'conciliacao_locacao',conciliado:true,
    description:movement.descricao,obraId:'',registradoPorId:actor?.id}:existingRentalCredit(data,movement);
  if(!payment||!actor?.id)return fail('A classificação do crédito mudou. Atualize para conferir a origem.');
  if(pending&&(data.payments||[]).some(row=>row.id===payment.id))return fail('O identificador do recebimento já foi usado.');
  const group=suggestRentalCollections(data,movement).find(item=>item.key===payload.groupKey);
  if(!group||payload.confirmed!==true||JSON.stringify(group.invoices)!==JSON.stringify(payload.invoices)||
    (!pending&&(payment.id!==payload.paymentId||Number(payment.version||0)!==payload.paymentVersion))){
    return fail('O crédito ou as faturas mudaram. Confira novamente antes de vincular.');
  }
  if(isBankMovementInClosedPeriod(data,movement)||isDateInClosedPeriod(data,movement.data)||
    isCompetenceInClosedPeriod(data,movement.data.slice(0,7))||isCompetenceInClosedPeriod(data,payment.competencia)||
    isCompetenceInClosedPeriod(data,group.competence))return fail('Há uma competência fechada. Revise o fechamento antes de vincular.');
  if((data.rentalInvoiceReceipts||[]).some(row=>row.transactionId===movement.id&&active(row))||
    (data.reconciliationLinks||[]).some(row=>active(row)&&(row.transactionId===movement.id||row.sourceId===payment.id))){
    return fail('O Pix já possui uma baixa ou alocação ativa.');
  }
  const selected=new Map(group.invoices.map(row=>[row.id,row]));
  const original=data.rentalInvoices.filter(row=>selected.has(row.id));
  const rentals=new Map((data.locacoesEquip||[]).map(row=>[row.id,row]));
  if(original.length!==selected.size||original.some(row=>{
    const rental=rentals.get(row.rentalId);
    return !rental||!active(rental)||['cancelada','cancelled'].includes(rental.status)||
      rentalWorkId(rental)!==rentalWorkId(row);
  }))return fail('Uma locação mudou ou pertence a outra obra.');
  const now=new Date().toISOString(),ids=[...selected.keys()];
  const settledPayment={...payment,efeitoDRE:'vinculado',competencia:group.competence,
    rentalBatchInvoiceIds:ids,rentalBatchTransactionId:movement.id,version:Number(payment.version||0)+1,updatedAt:now};
  const receipts=original.map(invoice=>({
    id:`joint-receipt:${movement.id}:${invoice.id}${suffix}`,invoiceId:invoice.id,rentalId:invoice.rentalId,...rentalReceiptWork(invoice),
    transactionId:movement.id,paymentDate:movement.data,amountCents:selected.get(invoice.id).cents,
    status:'confirmed',source:'bank_reconciliation',createdAt:now,createdById:actor.id,
  }));
  const link={tipo:'rentalInvoiceBatch',id:movement.id,invoiceIds:ids,paymentId:payment.id};
  const next={...data,
    rentalInvoiceReceipts:[...(data.rentalInvoiceReceipts||[]),...receipts],
    rentalInvoices:data.rentalInvoices.map(invoice=>!selected.has(invoice.id)?invoice:{
      ...invoice,receivedAmountCents:Number(invoice.receivedAmountCents||0)+selected.get(invoice.id).cents,
      openAmountCents:0,paidAt:movement.data,status:'paid',version:Number(invoice.version||0)+1,updatedAt:now,
    }),
    payments:pending?[...(data.payments||[]),settledPayment]:data.payments.map(row=>row.id===payment.id?settledPayment:row),
    transacoes:data.transacoes.map(row=>row.id!==movement.id?row:{...row,vinculo:link,version:Number(row.version||0)+1,
      ...(pending?{status:'conciliado',gerados:[{tipo:'payments',id:payment.id,entidadeId:payment.id}],valorVinculado:payment.amount,saldoNaoVinculado:0}:{}),
      rateios:[{destino:'empresa',obraId:'',categoria:'receita_locacoes',valor:movement.valor,competencia:group.competence}]}),
    historicoConc:[...(data.historicoConc||[]),{id:`joint-settlement:${movement.id}${suffix}`,criadoEm:now,transacaoId:movement.id,
      acao:'recebimento_locacao_conjunto',descricao:'Crédito conciliado vinculado a faturas existentes',valor:movement.valor,
      operadorId:actor.id,statusAnterior:movement.status,statusNovo:'conciliado'}],
  };
  const beforeCash=selectCashFlow(buildFinancialLedger(data)),afterCash=selectCashFlow(buildFinancialLedger(next));
  const cash=afterCash.events.filter(event=>event.transactionId===movement.id&&event.effect==='cash_in');
  if(beforeCash.cashInCents+(pending?toCents(movement.valor):0)!==afterCash.cashInCents||beforeCash.cashOutCents!==afterCash.cashOutCents||
    cash.length!==1||cash[0].amountCents!==toCents(movement.valor))return fail('O caixa mudaria com a vinculação. Confira a origem.');
  const guard=validateClosedCompanyDreMutation({before:data,after:next});
  if(!guard.ok)return fail(guard.error||'O vínculo alteraria um período fechado.');
  return {data:next,resumo:{ok:true,vinculo:link,criados:[]}};
}
