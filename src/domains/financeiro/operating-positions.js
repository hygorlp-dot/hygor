import {isIssuedRentalInvoice,rentalInvoiceDiscountPosition} from '../equipamentos/rental-invoices.js';
import {active,toCents} from './facts.js';
import {isFinancialDate} from './dates.js';

export const isUnpaidExpense=expense=>active(expense)&&!(expense.pago===true||expense.dataPagamento||expense.pagamentoId||expense.transacaoId||expense.caixaObraId||expense.notaFiscalId||expense.pedidoId);

const dateOf=value=>String(value||'').slice(0,10);
const asDueDate=value=>isFinancialDate(value)?value:'';

export function openRentalPosition(invoice, receipts, asOf){
  const matching=receipts.filter(receipt=>String(receipt.invoiceId)===String(invoice.id)&&active(receipt));
  const revisions=(invoice.discountRevisions||[]).filter(revision=>!revision.at||dateOf(revision.at)<=asOf);
  // Keep migrated/legacy receipts already reflected in the original balance;
  // remove only explicitly linked receipts occurring after the reference.
  const recorded=Number(invoice.receivedAmountCents??Math.max(0,Number(invoice.netAmountCents||0)-Number(invoice.openAmountCents??invoice.netAmountCents??0)));
  const linked=matching.reduce((sum,receipt)=>sum+Number(receipt.amountCents||0),0);
  const linkedAsOf=matching.filter(receipt=>isFinancialDate(receipt.paymentDate)&&receipt.paymentDate<=asOf)
    .reduce((sum,receipt)=>sum+Number(receipt.amountCents||0),0);
  const legacy=invoice.paidAt&&dateOf(invoice.paidAt)>asOf?0:Math.max(0,recorded-linked);
  const receivedAmountCents=legacy+linkedAsOf;
  const position=rentalInvoiceDiscountPosition({...invoice,discountRevisions:revisions,receivedAmountCents});
  return {...position,openCents:Math.max(0,position.netCents-receivedAmountCents)};
}

export function rentalOperatingRows(data, obraId, asOf, toEntry){
  const works=new Set((data.obras||[]).map(work=>String(work.id)));
  return (data.rentalInvoices||[]).flatMap(invoice=>{
    if(!invoice.id||invoice.monthlyClose!==true||!isIssuedRentalInvoice(invoice)||dateOf(invoice.issueDate||invoice.createdAt)>asOf)return [];
    const workId=String(invoice.workId||'');
    if(obraId!=='all'&&workId!==String(obraId))return [];
    const {openCents,netCents,receivedCents}=openRentalPosition(invoice,data.rentalInvoiceReceipts||[],asOf);
    if(!Number.isSafeInteger(openCents)||openCents<=0)return [];
    if(invoice.status==='paid'&&!invoice.discountRevisions?.length&&!(invoice.paidAt&&dateOf(invoice.paidAt)>asOf))return [];
    const customer=invoice.billingCustomer||invoice.customer;
    return [{...toEntry({id:'fatura_locacao|'+invoice.id+'|'+workId,sourceId:invoice.id,sourceType:'fatura_locacao',
      amountCents:openCents,description:invoice.number?'Locação · '+invoice.number:'Fatura de locação',
      counterparty:customer,documentNumber:invoice.number,obraId:workId,
      date:invoice.issueDate,competence:invoice.competence}),record:invoice,
      ...(!works.has(workId)?{obra:invoice.workName||customer?.siteName||(typeof customer==='string'?customer:'Locação de cliente')}:{}),
      dueDate:asDueDate(invoice.dueDate),status:receivedCents>0?'parcial':'aberto',metadata:{valorOriginal:netCents/100,liquidado:receivedCents/100,saldo:openCents/100}}];
  });
}

export function expenseOperatingRows(data, existing, obraId, asOf, toEntry){
  const accounted=new Set(existing.map(item=>item.sourceType+'|'+item.sourceId));
  return [['outra_despesa',data.outrasDesp],['despesa_empresa',data.despesasEmpresa]].flatMap(([sourceType,records])=>(records||[]).flatMap(expense=>{
    const workId=String(expense.obraId||'');
    const date=expense.data||(expense.competencia?expense.competencia+'-01':'');
    const amountCents=toCents(expense.valor);
    if(!expense.id||!isUnpaidExpense(expense)||amountCents<=0||!Number.isSafeInteger(amountCents)||date>asOf||
      (accounted.has(sourceType+'|'+expense.id)||(sourceType==='outra_despesa'&&accounted.has('despesa_obra|'+expense.id)))||(obraId!=='all'&&workId!==String(obraId)))return [];
    return [{...toEntry({id:sourceType+'|'+expense.id+'|'+workId,sourceId:expense.id,sourceType,amountCents,obraId:workId,date}),
      dueDate:asDueDate(expense.vencimento||expense.dataVencimento),status:'aberto',metadata:{saldo:amountCents/100}}];
  }));
}

export function rentalCollectionByWork(receivable){
  const groups=new Map(),other=[];
  for(const item of receivable){
    if(item.sourceType!=='fatura_locacao'||!item.record?.workId){other.push(item);continue;}
    const key=String(item.record.workId);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  for(const [workId,invoices] of groups){
    const first=invoices[0];
    const dates=[...new Set(invoices.map(item=>item.dueDate))].sort();
    other.push({
      id:'locacoes-obra|'+workId,sourceType:'locacoes_obra',sourceId:workId,
      description:'Locações de equipamentos',obra:first.obra,obraId:first.obraId,
      dueDate:dates.find(Boolean)||'',differentDueDates:dates.length>1,
      amountCents:invoices.reduce((total,item)=>total+item.amountCents,0),
      rentalInvoices:invoices,
    });
  }
  return other;
}
