import {selectDRE,selectCashFlow,selectAccountsPayable,selectAccountsReceivable,selectCommitments} from './ledger.js';
import {expenseOperatingRows,rentalOperatingRows,rentalCollectionByWork} from './operating-positions.js';
import {provisionalPayroll} from './provisional-payroll.js';
import {isFinancialDate} from './dates.js';
import {openCompanyReceivables} from './company-receivables.js';

const collections={medicao:'medicoes',nota_fiscal:'notasFiscais',pagamento_nota:'notasFiscais',pedido:'pedidos',medicao_terceiro:'medicoesTerc',garantia_terceiro:'medicoesTerc',pagamento_garantia_terceiro:'medicoesTerc',pagamento_terceiro:'medicoesTerc',pagamento_terceiro_legado:'pagsTerceiros',outra_despesa:'outrasDesp',despesa_empresa:'despesasEmpresa',rescisao:'rescisoes',recebimento_avulso:'payments',caixa_obra:'caixaObra',titulo_folha:'titulosFolha',pagamento_folha:'titulosFolha',transferencia_estoque:'movEstoque'};
export function financialEntry(data,event){
  const type=event.sourceType||event.origem;
  const record=(data[collections[type]]||[]).find(r=>String(r.id)===String(event.sourceId))||event.metadata?.titleDetails||null;
  const obraId=event.obraId||record?.obraId||'';
  const work=(data.obras||[]).find(o=>String(o.id)===String(obraId));
  const partyName=value=>typeof value==='string'?value:value?.nome||value?.name||'';
  const supplier=record?.fornecedorId?(data.fornecedores||[]).find(f=>String(f.id)===String(record.fornecedorId)):null;
  const customerSource=['medicao','recebimento_avulso'].includes(type);
  const counterparty=partyName(event.counterparty)||partyName(record?.fornecedorNome)||partyName(record?.fornecedor)||partyName(supplier)||partyName(record?.cliente)||(customerSource?partyName(work?.cliente):'');
  const invoices=(data.notasFiscais||[]).filter(n=>(record?.notaFiscalId&&n.id===record.notaFiscalId)||(type==='pedido'&&n.pedidoId===event.sourceId)||(type==='medicao_terceiro'&&n.medicaoTercId===event.sourceId)
    ||(type==='retencao_nota'&&String(n.id)===String(event.sourceId)));
  const transaction=(data.transacoes||[]).find(t=>t.id===(event.transactionId||record?.transacaoId));
  return {...event,sourceType:type,documentNumber:event.documentNumber||event.documento||record?.numero||record?.numeroParcela||record?.documento,counterparty,description:event.description||event.descricao||record?.descricao||record?.numero||'Lançamento',
    amountCents:event.amountCents??event.valorCents??0,date:event.date||event.data||record?.emissao||record?.dataEmissao||record?.data,competence:event.competence||event.competencia||record?.competencia,
    obraId,obra:work?.name||obraId||'Empresa (sem obra)',record,invoices,
    metadata:{...event.metadata,...(transaction?{movimentoBancario:transaction}:{})},
    documents:(data.documentosMovimentacoes||[]).filter(d=>d.movimentoId===event.id).flatMap(d=>d.documentos||[])};
}
export function positionEntries(data,position){
  return position.items.filter(p=>p.balanceCents>0).map(p=>{
    const entry=financialEntry(data,{...p.events[0],...p,id:p.key,amountCents:p.balanceCents});
    const originalDueDate=p.sourceType==='garantia_terceiro'?(p.dueDate||''):(p.sourceType==='outra_despesa'?entry.record?.vencimento||p.dueDate:p.dueDate)||entry.record?.dataVencimento||entry.record?.vencimento||entry.record?.previsao||'';
    const dueDate=isFinancialDate(originalDueDate)?originalDueDate:'';
    return {...entry,dueDate,metadata:{...entry.metadata,vencimento:originalDueDate,...(originalDueDate&&!dueDate?{vencimentoInvalido:true}:{}),valorOriginal:p.increaseCents/100,liquidado:p.decreaseCents/100,saldo:p.balanceCents/100,historico:p.events.map(e=>({data:e.date,descricao:e.description,valor:e.amountCents/100,tipo:e.effect,origem:e.sourceType,documento:e.documentNumber,transacaoId:e.transactionId}))}};
  });
}
export function operatingPositions(data,ledger,obraId,today,{includeProvisional=false}={}){
  const filters={...(obraId==='all'?{}:{obraId}),asOfDate:today};
  const payablePosition=selectAccountsPayable(ledger,filters);
  const payable=positionEntries(data,payablePosition);
  const receivable=positionEntries(data,selectAccountsReceivable(ledger,filters));
  const invoiceIds=new Set((data.rentalInvoices||[]).map(invoice=>String(invoice.id)));
  const toEntry=event=>financialEntry(data,event);
  const payroll=includeProvisional?(data.financePayrollEstimate
    ?data.financePayrollEstimate.asOf===today?data.financePayrollEstimate.rows:[]
    :provisionalPayroll(data,today)):[];
  return {payable:[...payable,...expenseOperatingRows(data,payablePosition.items,obraId,today,toEntry),
      ...payroll.filter(item=>obraId==='all'||item.obraId===obraId)],
    receivable:[...receivable.filter(item=>item.sourceType!=='fatura_locacao'||!invoiceIds.has(String(item.sourceId))),
      ...rentalOperatingRows(data,obraId,today,toEntry),...(obraId==='all'?openCompanyReceivables(data,today):[])]};
}
export function todayQueues(data,ledger,obraId,today,options){
  const positions=operatingPositions(data,ledger,obraId,today,options);
  const range=options?.dueRange;
  const inPeriod=item=>!range||(item.dueDate>=range.start&&item.dueDate<=range.end);
  const payable=positions.payable.filter(inPeriod).map(item=>({...item,metadata:{...item.metadata,pagamentoPedidoNaoAlocado:item.record?.obraId===item.obraId&&hasUnallocatedOrderPayment(ledger,item.record,today)}}));
  const receivable=rentalCollectionByWork(positions.receivable.filter(inPeriod));
  const end=new Date(`${today}T12:00:00`);end.setDate(end.getDate()+7);
  const until=`${end.getFullYear()}-${String(end.getMonth()+1).padStart(2,'0')}-${String(end.getDate()).padStart(2,'0')}`;
  const all=[...payable.map(p=>({...p,direction:'A pagar'})),...receivable.map(p=>({...p,direction:'A receber'}))];
  return [
    {id:'payToday',label:'Pagar hoje',items:all.filter(p=>p.direction==='A pagar'&&p.dueDate===today)},
    {id:'receiveToday',label:'Receber hoje',items:all.filter(p=>p.direction==='A receber'&&p.dueDate===today)},
    {id:'overdue',label:'Vencidos',items:all.filter(p=>p.dueDate&&p.dueDate<today)},
    {id:'nextWeek',label:'Próximos 7 dias',items:all.filter(p=>p.dueDate>today&&p.dueDate<=until)},
    {id:'undated',label:'Sem vencimento',items:all.filter(p=>!p.dueDate)},
    {id:'later',label:'Depois',items:all.filter(p=>p.dueDate>until)},
  ].map(q=>({...q,items:q.items.sort((a,b)=>String(a.dueDate).localeCompare(String(b.dueDate))),amountCents:q.items.reduce((s,p)=>s+p.amountCents,0)}));
}
// Receita de locação sem obra no razão: no consolidado, só o recebimento avulso
// reconhecido por recognizeRentalRevenue conta (os espelhos de baixa já estão
// na receita das faturas). Devolve os ids que não podem ser somados de novo.
export function rentalRevenueExcludedEventIds(selected){
  const standalone=new Set((selected?.rentalRecognition?.standalone||[]).map(event=>event.id));
  return new Set((selected?.ledger?.events||[]).filter(event=>!event.obraId&&event.effect==='revenue'
    &&event.category==='receita_locacoes'&&!standalone.has(event.id)).map(event=>event.id));
}
const RENTAL_RECEIPTS_NOTE='Locação de equipamentos recebida: baixas confirmadas das faturas de locação da competência. Recebimentos avulsos de locação aparecem como lançamentos próprios.';
const RENTAL_COSTS_NOTE='Repasse a donos de equipamentos de terceiros, calculado sobre as baixas, e manutenção paga pela empresa no mês.';
export function overviewEntries(data,selected,obraId,key){
  const filters={...(obraId==='all'?{}:{obraId}),startDate:selected.per0,endDate:selected.perF,competence:selected.per0.slice(0,7)};
  const positionFilters={...(obraId==='all'?{}:{obraId}),asOfDate:selected.perF};
  if(['payable','receivable','committed'].includes(key))return positionEntries(data,({payable:selectAccountsPayable,receivable:selectAccountsReceivable,committed:selectCommitments}[key])(selected.ledger,positionFilters));
  const cash=key==='cashIn'||key==='cashOut';
  const events=cash?selectCashFlow(selected.ledger,{...filters,competence:undefined}).events:selectDRE(selected.ledger,filters).events;
  const excluded=obraId==='all'&&!cash?rentalRevenueExcludedEventIds(selected):new Set();
  const filtered=events.filter(e=>!excluded.has(e.id)).filter(e=>key==='result'||(key==='revenue'?e.effect.startsWith('revenue'):key==='costs'?e.effect.startsWith('cost'):e.effect===(key==='cashIn'?'cash_in':'cash_out')));
  const entries=filtered.map(e=>({...financialEntry(data,e),amountCents:e.amountCents*(e.effect.endsWith('_reversal')?-1:1)*(key==='result'&&e.effect.startsWith('cost')?-1:1)}));
  if(obraId==='all'&&!cash){
    // Receita das baixas (o avulso já veio do razão acima) e custo da frota.
    const receiptsRevenue=selected.rentalRecognition?Number(selected.equipReceitaBaixas||0):Number(selected.equipReceita||0);
    const receipts=(selected.rentalRecognition?.receipts||[]).map(({invoice,receipt,repasseCents})=>({invoiceId:invoice.id,rentalId:invoice.rentalId,workId:invoice.workId,receiptId:receipt.id,paymentDate:receipt.paymentDate,amountCents:receipt.amountCents,repasseCents,transactionId:receipt.transactionId}));
    for(const [kind,value] of [['revenue',receiptsRevenue],['costs',selected.equipCustoEmpresa]]){
      if((key===kind||key==='result')&&value)entries.push({id:`equipment:${kind}`,description:kind==='revenue'?'Locação de equipamentos recebida':'Repasse e manutenção de equipamentos',amountCents:Math.round(value*100)*(key==='result'&&kind==='costs'?-1:1),obra:'Empresa',competence:filters.competence,sourceType:'equipamentos',record:{baixas:receipts,...(kind==='costs'?{manutencoes:(data.manutencoesEquip||[]).filter(r=>String(r.data||'').slice(0,7)===filters.competence)}:{})},note:kind==='revenue'?RENTAL_RECEIPTS_NOTE:RENTAL_COSTS_NOTE});
    }
  }
  return entries;
}

export const UNALLOCATED_ORDER_PAYMENT='Há pagamento no pedido ainda sem vínculo com a nota. Confira o histórico antes de pagar novamente; esse valor não foi descontado do saldo.';
export const hasUnallocatedOrderPayment=(ledger,record,today)=>!!record?.pedidoId&&(ledger.events||[]).some(event=>event.unallocated&&event.amountCents>0&&event.sourceType==='pedido'&&String(event.sourceId)===String(record.pedidoId)&&event.obraId===record.obraId&&(!event.date||event.date<=today));
