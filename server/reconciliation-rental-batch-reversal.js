import {isIssuedRentalInvoice,rentalInvoiceDiscountPosition,rentalWorkId} from '../src/domains/equipamentos/rental-invoices.js';
import {active,toCents} from '../src/domains/financeiro/facts.js';
import {isBankMovementInClosedPeriod,isFinancialDate} from '../src/domains/financeiro/dates.js';
import {isCompetenceInClosedPeriod,isDateInClosedPeriod} from '../src/domains/financeiro/workflows.js';

// Executado com a linha financeira e a de equipamentos travadas. Nenhum campo
// da empresa é alterado até todas as baixas terem sido conferidas.
export function reverseRentalCollection(data, movement, payload, actor) {
  const fail=motivo=>({data,resumo:{ok:false,motivo}});
  const conflict=()=>fail('Os vínculos ou valores das faturas mudaram. Atualize a Conciliação e confira a cobrança.');
  const link=movement.vinculo;
  if(!Array.isArray(link.invoiceIds))return conflict();
  const ids=new Set(link.invoiceIds);
  if(actor.role!=='admin'||!actor.id||actor.active===false||actor.obraId)return fail('O estorno exige um administrador com acesso à empresa.');
  if(!String(payload.reason||'').trim()||movement.status!=='conciliado'||
    payload.expectedBatchVersion!==Number(movement.version||0))return fail('Confira a versão atual do lote e informe o motivo do estorno.');
  if(link.id!==movement.id||!ids.size||ids.size!==link.invoiceIds.length||
    !link.invoiceIds.every(id=>typeof id==='string'&&id.trim())||!link.paymentId||!isFinancialDate(movement.data))return conflict();
  const cashCents=toCents(movement.valor);
  const payments=(data.payments||[]).filter(p=>active(p)&&(p.transacaoId===movement.id||p.rentalBatchTransactionId===movement.id||p.id===link.paymentId));
  const [payment]=payments;
  if(!Number.isSafeInteger(cashCents)||cashCents<=0||Math.abs(Number(movement.valor)*100-cashCents)>0.000001||
    payments.length!==1||payment.id!==link.paymentId||payment.conciliado===false||
    payment.transacaoId!==movement.id||payment.rentalBatchTransactionId!==movement.id||
    payment.efeitoDRE!=='vinculado'||payment.categoria!=='receita_locacoes'||toCents(payment.amount)!==cashCents||
    payment.date!==movement.data||!isFinancialDate(payment.competencia+'-01')||!Array.isArray(payment.rentalBatchInvoiceIds)||
    new Set(payment.rentalBatchInvoiceIds).size!==ids.size||payment.rentalBatchInvoiceIds.length!==ids.size||
    !payment.rentalBatchInvoiceIds.every(id=>ids.has(id)))return conflict();
  const generated=movement.gerados??[];
  if(!Array.isArray(generated))return conflict();
  // Lotes antigos podem ter somente o histórico da vinculação. Ele deve
  // comprovar o mesmo Pix além das referências cruzadas no recebimento.
  const owned=generated.length===0
    ?(data.historicoConc||[]).some(h=>h.id==='joint-settlement:'+movement.id&&h.transacaoId===movement.id&&
      h.acao==='recebimento_locacao_conjunto'&&h.statusNovo==='conciliado'&&toCents(h.valor)===cashCents)
    :generated.length===1&&generated[0]?.tipo==='payments'&&(generated[0].entidadeId||generated[0].id)===payment.id&&
      (!generated[0].id||generated[0].id===payment.id);
  if(!owned||(data.transacoes||[]).some(t=>t.id!==movement.id&&(t.vinculo?.paymentId===payment.id||
    t.gerados?.some(g=>g.tipo==='payments'&&(g.entidadeId||g.id)===payment.id))))return conflict();
  if(isBankMovementInClosedPeriod(data,movement)||isDateInClosedPeriod(data,movement.data)||isCompetenceInClosedPeriod(data,movement.data.slice(0,7))||
    isCompetenceInClosedPeriod(data,payment.competencia))
    return fail('O período bancário ou a competência das faturas está fechado.');
  if((data.reconciliationLinks||[]).some(r=>active(r)&&(r.transactionId===movement.id||r.sourceId===payment.id)))return conflict();

  const allReceipts=data.rentalInvoiceReceipts||[];
  const receipts=allReceipts.filter(r=>active(r)&&r.transactionId===movement.id);
  const byInvoice=new Map(receipts.map(r=>[r.invoiceId,r]));
  const receiptIds=new Set(receipts.map(r=>r.id));
  const invoices=(data.rentalInvoices||[]).filter(i=>ids.has(i.id));
  if(receipts.length!==ids.size||byInvoice.size!==ids.size||receiptIds.size!==ids.size||
    allReceipts.filter(r=>receiptIds.has(r.id)).length!==ids.size||invoices.length!==ids.size||
    new Set(invoices.map(i=>i.id)).size!==ids.size||new Set(invoices.map(rentalWorkId)).size!==1||
    receipts.reduce((sum,r)=>sum+r.amountCents,0)!==cashCents)return conflict();
  const reopened=new Map(), now=new Date().toISOString();
  for(const invoice of invoices){
    const r=byInvoice.get(invoice.id);
    if(!r?.id||!rentalWorkId(invoice)||!active(invoice)||!isIssuedRentalInvoice(invoice)||invoice.competence!==payment.competencia||
      r.status!=='confirmed'||r.source!=='bank_reconciliation'||r.paymentDate!==movement.data||
      !r.rentalId||r.rentalId!==invoice.rentalId||rentalWorkId(r)!==rentalWorkId(invoice)||
      !Number.isSafeInteger(r.amountCents)||r.amountCents<=0)return conflict();
    const {receivedCents,netCents,openCents}=rentalInvoiceDiscountPosition(invoice);
    const remaining=receivedCents-r.amountCents;
    const other=allReceipts.filter(row=>row.invoiceId===invoice.id&&active(row)&&row.id!==r.id);
    if(!Number.isSafeInteger(netCents)||!Number.isSafeInteger(remaining)||remaining<0||netCents<receivedCents||
      openCents!==netCents-receivedCents||other.some(row=>row.status!=='confirmed'||!Number.isSafeInteger(row.amountCents)||row.amountCents<=0)||
      other.reduce((sum,row)=>sum+row.amountCents,0)!==remaining)return conflict();
    reopened.set(invoice.id,{...invoice,receivedAmountCents:remaining,openAmountCents:netCents-remaining,
      status:remaining?'partially_paid':'issued',paidAt:'',version:Number(invoice.version||0)+1,updatedAt:now});
  }
  const reason=payload.reason.trim().slice(0,500), name=actor.nome||actor.email||actor.id;
  const details={paymentId:payment.id,invoiceIds:[...ids],receiptIds:[...receiptIds]};
  return {data:{...data,
    rentalInvoices:data.rentalInvoices.map(i=>reopened.get(i.id)||i),
    rentalInvoiceReceipts:allReceipts.map(r=>receiptIds.has(r.id)?{...r,status:'cancelled',reversalType:'rentalInvoiceBatch',cancelledAt:now,cancelledById:actor.id,cancellationReason:reason}:r),
    payments:data.payments.map(p=>p===payment?{...p,status:'estornado',conciliado:false,motivoEstorno:reason,
      estornadoEm:now,estornadoPorId:actor.id,estornadoPor:name,version:Number(p.version||0)+1,updatedAt:now}:p),
    transacoes:data.transacoes.map(t=>t!==movement?t:{...t,status:'pendente',vinculo:null,gerados:[],rateios:[],automacaoConciliacao:null,
      saldoNaoVinculado:movement.valor,valorVinculado:0,version:Number(t.version||0)+1,updatedAt:now,
      statusAtualizadoEm:now,statusAtualizadoPorId:actor.id,statusAtualizadoPor:name}),
    historicoConc:[...(data.historicoConc||[]),{id:crypto.randomUUID(),criadoEm:now,transacaoId:movement.id,extratoId:movement.extratoId,
      acao:'desfeito',statusAnterior:'conciliado',statusNovo:'pendente',descricao:reason,valor:movement.valor,operadorId:actor.id,operador:name,detalhes:details}],
  },resumo:{ok:true,...details}};
}
