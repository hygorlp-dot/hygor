import {hasOpenRentalInvoice,rentalInvoiceOpenCents,rentalWorkId} from '../equipamentos/rental-invoices.js';
import {active,toCents} from '../financeiro/facts.js';

export function existingRentalCredit(data, movement) {
  if(movement?.status!=='conciliado'||movement.vinculo||movement.importReversal||movement.obraId||!(movement.valor>0))return null;
  const payments=(data.payments||[]).filter(row=>row.transacaoId===movement.id&&active(row));
  const payment=payments[0],references=movement.gerados||[];
  if(payments.length!==1||references.length!==1||references[0].tipo!=='payments'||
    (references[0].entidadeId||references[0].id)!==payment.id||payment.categoria!=='receita_locacoes'||
    payment.efeitoDRE!=='receita'||payment.obraId||payment.locacaoId||payment.medicaoId||payment.contratoId||
    payment.rentalInvoiceId||payment.rentalReceiptId||payment.rentalBatchInvoiceIds?.length||
    payment.date!==movement.data||toCents(payment.amount)!==toCents(movement.valor))return null;
  return payment;
}

export function suggestRentalCollections(data, movement) {
  const cash=toCents(movement?.valor);
  if(!cash||!movement?.data)return [];
  const sites=new Map([...(data.obras||[]),...[...(data.rentalClientSites||[]),...(data.rentalClientWorks||[]),...(data.rentalExternalClients||[])].filter(site=>site.active!==false&&active(site))].map(site=>[site.id,site.name||site.label]));
  const groups=new Map();
  for(const invoice of data.rentalInvoices||[]){
    const workId=rentalWorkId(invoice);
    if(!workId||!sites.has(workId)||!hasOpenRentalInvoice(invoice)||!invoice.competence||
      invoice.competence>movement.data.slice(0,7))continue;
    const key=JSON.stringify([workId,invoice.competence]);
    if(!groups.has(key))groups.set(key,{key,label:sites.get(workId),competence:invoice.competence,invoices:[],cents:0});
    const group=groups.get(key),cents=rentalInvoiceOpenCents(invoice);
    group.invoices.push({id:invoice.id,number:invoice.number||invoice.id,version:Number(invoice.version||0),cents});
    group.cents+=cents;
  }
  return [...groups.values()].filter(group=>group.cents===cash)
    .map(group=>({...group,invoices:group.invoices.sort((a,b)=>a.id.localeCompare(b.id))}));
}
