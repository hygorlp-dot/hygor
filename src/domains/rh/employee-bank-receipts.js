import {active,toCents} from '../financeiro/facts.js';
import {activeCashAllocations} from '../conciliacao/cash-allocations.js';
import {buildFinancialLedger} from '../financeiro/ledger.js';

const validBankDate=value=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return false;
  const parsed=new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
};
const candidateKey=item=>`${item.source}|${item.sourceId}|${item.payment.id||`${item.payment.transacaoId}|${item.payment.data}|${item.payment.valor}`}`;

// Consulta de caixa, sem escrita e sem reconhecimento de custo. As origens
// são as mesmas liquidações e pagamentos usados pelo razão; nunca nomes/PIX
// sugeridos pelo motor de conciliação. Rateios de obra não multiplicam o pago.
export function employeeBankReceipts(data,employeeId){
  const transactions=new Map((data.transacoes||[]).map(item=>[String(item.id),item]));
  const titles=(data.titulosFolha||[]).filter(active);
  const titleTransactions=new Set(titles.flatMap(title=>(title.liquidacoes||[]).filter(active).map(item=>String(item.transacaoId||''))).filter(Boolean));
  const candidates=titles.flatMap(title=>(title.liquidacoes||[]).filter(active).map(payment=>({
    payment,employeeId:title.employeeId,source:'Título de folha',sourceId:title.id,competence:title.competencia||'',
  })));
  for(const payment of (data.pagamentosFolha||[]).filter(active)){
    // O registro avulso pode espelhar uma liquidação. O razão também dá
    // precedência ao título para a mesma transação, inclusive nos rateios.
    if(payment.transacaoId&&titleTransactions.has(String(payment.transacaoId)))continue;
    candidates.push({payment,employeeId:payment.employeeId||payment.funcionarioId,source:'Pagamento de folha',sourceId:payment.id,competence:''});
  }
  const seen=new Set(),groups=new Map();
  for(const candidate of candidates){
    const key=candidateKey(candidate);
    if(seen.has(key))continue;
    seen.add(key);
    const id=String(candidate.payment.transacaoId||'');
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(candidate);
  }
  // Vínculos parciais do caixa usam IDs canônicos dos eventos do razão.
  const events=new Map(buildFinancialLedger(data).events.filter(item=>item.sourceType==='pagamento_folha'&&item.effect==='cash_out').map(item=>[item.id,item]));
  const paymentOwners=new Map((data.pagamentosFolha||[]).filter(active).map(item=>[String(item.id),item.employeeId||item.funcionarioId]));
  const titleOwners=new Map(titles.map(item=>[String(item.id),item.employeeId]));
  let conflicting=0;
  for(const link of activeCashAllocations(data)){
    const event=events.get(link.eventId);
    if(!event||event.transactionId)continue;
    const owner=event.settlesSourceType==='titulo_folha'?titleOwners.get(String(event.sourceId)):paymentOwners.get(String(event.sourceId));
    if(!owner)continue;
    const id=String(link.transactionId);
    if(!groups.has(id))groups.set(id,[]);
    const origin=candidates.find(item=>String(item.sourceId)===String(event.sourceId)&&(event.settlesSourceType!=='titulo_folha'||(item.payment.id&&event.sourceSubId?.startsWith(`${item.payment.id}-rateio-`))));
    // Só a primeira parcela do rateio carrega transactionId no razão.
    // A liquidação inteira já foi contada quando a origem tem vínculo direto.
    if(origin?.payment.transacaoId){if(String(owner)===String(employeeId))conflicting++;continue;}
    groups.get(id).push({payment:{id:link.id,valor:link.amountCents/100},employeeId:owner,source:'Vínculo parcial de folha',sourceId:event.sourceId,competence:event.competence||'',partial:true,originKey:origin?candidateKey(origin):''});
  }
  const reversals=new Set((data.transacoes||[]).filter(item=>active(item)&&item.status==='conciliado'&&Number(item.valor)>0&&item.vinculo?.tipo==='estorno').map(item=>String(item.vinculo.id)));
  const payments=[],withoutBank=[];let unconfirmed=conflicting,reversed=0;
  for(const [transactionId,items] of groups){
    const transaction=transactions.get(transactionId);
    const bankCents=toCents(transaction?.valor);
    const total=items.reduce((sum,item)=>sum+toCents(item.payment.valor),0);
    const valid=transaction&&active(transaction)&&(transaction.status==='conciliado'||(transaction.status==='parcial'&&items.every(item=>item.partial)))&&bankCents<0&&validBankDate(transaction.data)
      &&Number.isFinite(total)&&total>0&&total<=Math.abs(bankCents)+1
      &&items.every(item=>item.employeeId&&Number.isFinite(toCents(item.payment.valor))&&toCents(item.payment.valor)>0);
    for(const item of items.filter(entry=>String(entry.employeeId)===String(employeeId))){
      if(reversals.has(transactionId)){reversed++;continue;}
      if(!valid){if(!transactionId)withoutBank.push(item);else unconfirmed++;continue;}
      payments.push({id:`${item.source}:${item.sourceId}:${item.payment.id}`,transactionId,
        date:transaction.data,month:transaction.data.slice(0,7),amountCents:toCents(item.payment.valor),
        source:item.source,sourceId:item.sourceId,competence:item.competence,originKey:item.originKey||candidateKey(item),
        description:transaction.descricao||'Movimento bancário conciliado'});
    }
  }
  for(const item of withoutBank){
    const confirmed=payments.filter(payment=>payment.originKey===candidateKey(item)).reduce((sum,payment)=>sum+payment.amountCents,0);
    if(confirmed<toCents(item.payment.valor))unconfirmed++;
  }
  payments.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  const monthly=new Map();
  for(const payment of payments){
    const row=monthly.get(payment.month)||{month:payment.month,amountCents:0,payments:[]};
    row.amountCents+=payment.amountCents;row.payments.push(payment);monthly.set(row.month,row);
  }
  return {months:[...monthly.values()],unconfirmed,reversed};
}
