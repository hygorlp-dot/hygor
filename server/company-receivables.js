import {receivableKinds,openCompanyReceivables,monthlyDueDate} from '../src/domains/financeiro/company-receivables.js';
import {isFinancialDate} from '../src/domains/financeiro/dates.js';
import {active,toCents} from '../src/domains/financeiro/facts.js';
import {recebimentosDaMedicao} from '../src/domains/financeiro/ledger.js';

const reject = (data,motivo) => ({data,resumo:{ok:false,motivo}});

export function createCompanyReceivable(data, command, actor) {
  const {kind,payer,amountCents,dueDate,description='',occurrences=1} = command.payload || {};
  const id = command.idempotencyKey;
  if (typeof kind!=='string' || !Object.hasOwn(receivableKinds,kind) || typeof payer !== 'string' || !payer.trim() || payer.length > 120 ||
      typeof description!=='string' || description.length>160 || (kind==='servico'&&!description.trim()) ||
      !Number.isInteger(occurrences) || occurrences<1 || occurrences>120 || !Number.isSafeInteger(amountCents*occurrences) ||
      !Number.isSafeInteger(amountCents) || amountCents <= 0 || !isFinancialDate(dueDate) || !isFinancialDate(monthlyDueDate(dueDate,occurrences-1))) {
    return reject(data,'Confira o tipo, quem vai pagar, o valor e o vencimento.');
  }
  const titles = data.companyReceivables || [];
  if (titles.some(title => title.id === id)) return reject(data,'Este cadastro já foi processado. Confira o título em A receber.');
  const now = new Date();
  const base = {kind, payer:payer.trim(), description:description.trim(), amountCents, createdBy:actor.id,
    createdAt:now.toISOString(), createdDate:now.toLocaleDateString('sv-SE',{timeZone:'America/Bahia'})};
  const series = Array.from({length:occurrences},(_,i)=>({...base,id:i===0?id:id+'/'+(i+1),
    dueDate:monthlyDueDate(dueDate,i),...(occurrences>1?{seriesId:id,installment:i+1,occurrences}:{})}));
  return {data:{...data,companyReceivables:[...titles,...series]},resumo:{ok:true,titleId:id,occurrences}};
}

export function settleCompanyReceivable(data, transaction, titleId, actor, allocate) {
  const usesCredit=item=>active(item)&&item.transacaoId===transaction.id;
  if(transaction.vinculo||transaction.gerados?.length||
    [data.payments,data.caixaObra].some(records=>(records||[]).some(usesCredit))||
    (data.medicoes||[]).some(measurement=>recebimentosDaMedicao(measurement).some(usesCredit))||
    (data.comercial?.contratos||[]).some(contract=>(contract.recebimentosEntrada||[]).some(usesCredit))){
    return reject(data,'Este crédito já possui um lançamento. Confira o vínculo existente.');
  }
  const entry = openCompanyReceivables(data).find(item => item.sourceId === titleId);
  if (!entry) return reject(data,'Selecione um valor a receber que ainda tenha saldo.');
  const cents = toCents(transaction.valor);
  if (!isFinancialDate(transaction.data) || !Number.isSafeInteger(cents) || cents <= 0 || cents > entry.amountCents) {
    return reject(data,'Confira a data e o valor do crédito. A baixa precisa caber no saldo do título.');
  }
  const category = {aporte_socio:'capital_socio',rateio_sala:'outros_recursos',servico:'receita_servicos'}[entry.record.kind];
  const result = allocate(data,transaction,{
    allocations:[{destination:'empresa',category,value:transaction.valor}],
  },actor);
  if (!result.resumo.ok) return result;
  const receiptId = result.resumo.criados[0].id;
  return {data:{...data, historicoConc:result.data.historicoConc, payments:result.data.payments.map(item =>
    item.id === receiptId ? {...item,companyReceivableId:titleId,description:entry.description+' · '+entry.counterparty} : item),
    transacoes:result.data.transacoes.map(item=>item.id===transaction.id?{...item,vinculo:{tipo:'companyReceivable',id:titleId}}:item)},
    resumo:{...result.resumo,titleId,balanceCents:entry.amountCents-cents}};
}
