import {accountCashPosition,accountMoneyCents} from './account-cash.js';
import {isFinancialDate} from './dates.js';
import {active} from './facts.js';

const sameAccount=(item,id)=>String(item.contaBancariaId||'')===id;
const isAporte=value=>['capital_socio','aporte_socio'].includes(value);
const previousDay=date=>new Date(Date.parse(`${date}T00:00:00Z`)-86400000).toISOString().slice(0,10);
const nextDay=date=>new Date(Date.parse(`${date}T00:00:00Z`)+86400000).toISOString().slice(0,10);

export function dreBankPeriod(year,month,today){
  const start=`${year}-${String(month+1).padStart(2,'0')}-01`;
  const monthEnd=new Date(Date.UTC(year,month+1,0)).toISOString().slice(0,10);
  return {start,end:today<monthEnd?today:monthEnd};
}

function bankFigures(data,accountId,start,end){
  const summary=accountCashPosition(data,{accountId,opening:0,openingDate:start,referenceDate:end});
  const identities=new Set();
  const duplicate=summary.movements.some(({transaction})=>{
    const identity=transaction.fitid?`fitid:${transaction.fitid}`:transaction.chave;
    if(!identity)return false;
    if(identities.has(identity))return true;
    identities.add(identity);
    return false;
  });
  return {...summary,complete:summary.canCalculate&&!duplicate};
}

function shareholderContributions(movements,records){
  const byTransaction=new Map();
  for(const record of records){
    if(!active(record)||!record.transacaoId||(!isAporte(record.categoria)&&!isAporte(record.naturezaEntrada)))continue;
    const key=String(record.transacaoId);
    const list=byTransaction.get(key)||[];
    list.push(record);
    byTransaction.set(key,list);
  }
  let total=0;
  for(const {transaction,cents} of movements){
    if(cents<=0||transaction.vinculo?.tipo==='transferencia_interna')continue;
    const allocations=transaction.rateios||[];
    const linked=byTransaction.get(String(transaction.id))||[];
    const classified=allocations.length
      ? allocations.filter(row=>isAporte(row.categoria||row.category))
      : linked;
    if(!classified.length){
      if(!allocations.length&&isAporte(transaction.categoria))total+=cents;
      continue;
    }
    const amounts=classified.map(record=>accountMoneyCents(record.valor??record.value));
    const amount=amounts.reduce((sum,value)=>sum+value,0);
    if(amounts.some(value=>value===null||value<=0)||!Number.isSafeInteger(amount)||amount>cents)return null;
    total+=amount;
  }
  return Number.isSafeInteger(total)?total:null;
}

export function dreBankPosition(data,accountId,{start,end}){
  const unavailable={opening:null,ending:null,asOf:null,state:'missing'};
  if(!isFinancialDate(start)||!isFinancialDate(end)||start>end)return {...unavailable,state:'future'};

  const archived=new Set((data.extratos||[]).filter(statement=>['arquivado','archived'].includes(statement.status)).map(statement=>String(statement.id)));
  // Arquivar tira da fila de trabalho. Só a reversão invalida o movimento bancário.
  const bankData={transacoes:(data.transacoes||[]).filter(transaction=>!transaction.importReversal)};
  const figures=bankFigures(bankData,accountId,start,end);
  const result={...unavailable,incoming:figures.complete?figures.incoming:null,outgoing:figures.complete?figures.outgoing:null,
    contributions:figures.complete?shareholderContributions(figures.movements,data.caixaObra||[]):null,
    movements:figures.movements.length,pending:figures.pending.filter(({transaction})=>!archived.has(String(transaction.extratoId))).length,
    archived:figures.movements.filter(({transaction})=>archived.has(String(transaction.extratoId))).length};
  if(!figures.complete)return {...result,state:'invalid'};

  // Só fechamentos com saldo informado pelo banco podem servir de referência.
  const closing=(data.fechamentosBancarios||[]).filter(item=>sameAccount(item,accountId)&&item.status==='fechado'
    &&isFinancialDate(item.dataInicio)&&isFinancialDate(item.dataFim)&&item.dataInicio<=item.dataFim);
  const anchors=closing.filter(item=>Number.isSafeInteger(item.saldoBancoCentavos));
  const endAnchors=anchors.filter(item=>item.dataFim===end);
  const balanceAtEnd=new Set(endAnchors.map(item=>item.saldoBancoCentavos));
  if(balanceAtEnd.size>1||endAnchors.some(item=>item.saldoCalculadoCentavos!==item.saldoBancoCentavos))return {...result,state:'divergent'};
  const samePeriod=endAnchors.filter(item=>item.dataInicio===start);
  if(samePeriod.length){
    const openingValues=new Set(samePeriod.map(item=>item.saldoInicialCentavos));
    const [opening]=openingValues, [ending]=balanceAtEnd;
    const adjacent=anchors.filter(item=>item.dataFim===previousDay(start));
    if(openingValues.size!==1||!Number.isSafeInteger(opening)||opening+figures.balanceCents!==ending
      ||adjacent.some(item=>item.saldoBancoCentavos!==opening||item.saldoCalculadoCentavos!==opening)
      ||samePeriod.some(item=>item.creditosCentavos!==figures.incoming||item.debitosCentavos!==figures.outgoing))return {...result,state:'divergent'};
    return {...result,opening,ending,asOf:end,state:'checked'};
  }

  const openingDate=anchors.filter(item=>item.dataFim<start).map(item=>item.dataFim).sort().at(-1);
  if(!openingDate)return result;
  const openingAnchors=anchors.filter(item=>item.dataFim===openingDate);
  const openingBalances=new Set(openingAnchors.map(item=>item.saldoBancoCentavos));
  if(openingBalances.size!==1||openingAnchors.some(item=>item.saldoCalculadoCentavos!==item.saldoBancoCentavos))return {...result,state:'divergent'};
  const [base]=openingBalances;
  const beforePeriod=openingDate===previousDay(start)?0:bankFigures(bankData,accountId,nextDay(openingDate),previousDay(start));
  const fullWindow=bankFigures(bankData,accountId,nextDay(openingDate),end);
  if(!fullWindow.complete||beforePeriod!==0&&!beforePeriod.complete)return {...result,state:'invalid'};
  const opening=base+(beforePeriod===0?0:beforePeriod.balanceCents),ending=base+fullWindow.balanceCents;
  if(!Number.isSafeInteger(opening)||!Number.isSafeInteger(ending))return {...result,state:'invalid'};
  if(balanceAtEnd.size&&!balanceAtEnd.has(ending))return {...result,state:'divergent'};
  return {...result,opening,ending,asOf:balanceAtEnd.size?end:openingDate,
    state:balanceAtEnd.size&&openingDate===previousDay(start)?'checked':'estimated'};
}

const belongsToOfx=(item,evidence,shared)=>String(item.extratoId)===evidence.id||shared.has(String(item.id));

function ofxRows(data,evidence){
  const shared=new Set(evidence.sharedMovementIds||[]);
  const rows=(data.transacoes||[]).filter(item=>belongsToOfx(item,evidence,shared)&&String(item.contaBancariaId||'')===String(evidence.accountId||'')&&active(item)&&!item.importReversal);
  const ids=new Set(rows.map(item=>String(item.id||'')));
  if(ids.has('')||rows.length!==ids.size||rows.length!==evidence.count||[...shared].some(id=>!ids.has(id))||
    rows.some(item=>!isFinancialDate(item.data)||item.data<evidence.start||item.data>evidence.end))return null;
  return rows;
}

export function dreOfxPosition(data,evidence,{start,end}){
  const reference=end<evidence.end?end:evidence.end;
  const statementRows=ofxRows(data,evidence);
  if(!statementRows||!Number.isSafeInteger(evidence.balanceCents))return {ending:null,state:'invalid'};
  const transacoes=statementRows.map(item=>({...item,contaBancariaId:'unassigned'}));
  const result=dreBankPosition({...data,transacoes,fechamentosBancarios:[]},'unassigned',{start,end:reference});
  if(result.state!=='missing')return result;
  const after=reference===evidence.end?null:bankFigures({transacoes},'unassigned',nextDay(reference),evidence.end);
  const ending=evidence.balanceCents-(after?.balanceCents??0);
  const opening=ending-result.incoming+result.outgoing;
  if((after&&!after.complete)||!Number.isSafeInteger(ending)||!Number.isSafeInteger(opening))return {...result,state:'invalid'};
  return {...result,opening,ending,reference,asOf:evidence.end,state:after?'statement-calculated':'statement'};
}

function combinedOfxPosition(data,accountId,period,evidence,position,first){
  const {start,end}=period;
  const statements=evidence.filter(row=>row.start<=end&&row.end>=start)
    .map(row=>({row,rows:ofxRows(data,row)})).filter(item=>item.rows);
  if(!statements.some(({row})=>row.start<=end&&row.end>=end&&Number.isSafeInteger(row.balanceCents)))return null;
  const covered=new Set(statements.flatMap(({rows})=>rows.map(row=>String(row.id))));
  const accountData={transacoes:(data.transacoes||[]).filter(row=>!row.importReversal)};
  const figures=bankFigures(accountData,accountId,start,end);
  if(!figures.complete||figures.movements.some(({transaction})=>!covered.has(String(transaction.id))))return null;
  const balanceAt=date=>{
    if(date<start)return first.opening;
    const totals=bankFigures(accountData,accountId,start,date);
    return totals.complete?first.opening+totals.balanceCents:null;
  };
  const anchors=statements.filter(({row})=>Number.isSafeInteger(row.balanceCents)).map(({row})=>{
    const from=row.start>start?row.start:start;
    return {from,proof:dreOfxPosition(data,row,{start:from,end})};
  });
  if(anchors.some(({from,proof})=>proof.ending===null||proof.opening!==balanceAt(previousDay(from))||proof.ending!==balanceAt(proof.reference))){
    return {...position,state:'divergent',opening:null,ending:null};
  }
  const ending=balanceAt(end);
  if(!Number.isSafeInteger(ending))return null;
  const last=anchors.filter(({proof})=>proof.reference===end).sort((a,b)=>a.proof.asOf.localeCompare(b.proof.asOf))[0];
  return {...position,state:'statement-calculated',opening:first.opening,ending,asOf:last.proof.asOf,reference:end};
}

export function dreAccountPosition(data,accountId,period,evidence=[],{preferBankStatement=false,interPosition}={}){
  const position=dreBankPosition(data,accountId,period);
  if(position.state!=='future'&&interPosition?.source==='inter'&&interPosition.balanceKind==='available'&&
    interPosition.accountId===accountId&&interPosition.start===period.start&&interPosition.end===period.end&&
    Number.isSafeInteger(interPosition.opening)&&Number.isSafeInteger(interPosition.ending)){
    return {...position,opening:interPosition.opening,ending:interPosition.ending,
      asOf:period.end,reference:period.end,state:'inter'};
  }
  if(position.state==='future'||(!preferBankStatement&&!['missing','estimated','checked'].includes(position.state)))return position;
  const accountEvidence=evidence.filter(row=>row.accountId===accountId);
  const candidates=accountEvidence.filter(row=>Number.isSafeInteger(row.balanceCents)&&row.start<=period.start&&row.end>=period.start)
    .sort((a,b)=>b.end.localeCompare(a.end));
  if(preferBankStatement){
    const proofs=candidates.map(row=>({row,proof:dreOfxPosition(data,row,period)}))
      .filter(({proof})=>proof.ending!==null);
    const selected=proofs[0];
    if(!selected)return position;
    const {row,proof}=selected;
    if(position.state==='checked'&&proof.reference<period.end)return position;
    if(proofs.some(other=>other.row.end===row.end&&
      (other.proof.opening!==proof.opening||other.proof.ending!==proof.ending))){
      return {...position,state:'divergent',opening:null,ending:null};
    }
    if(proof.reference<period.end){
      const combined=combinedOfxPosition(data,accountId,period,accountEvidence,position,proof);
      if(combined)return combined;
    }
    const shared=new Set(row.sharedMovementIds||[]);
    const outsideStatement=(data.transacoes||[]).filter(item=>sameAccount(item,accountId)&&active(item)&&
      !item.importReversal&&item.data>=period.start&&item.data<=period.end&&
      (item.data>proof.reference||!belongsToOfx(item,row,shared))).length;
    return {...proof,outsideStatement};
  }
  for(const row of candidates){
    const reference=period.end<row.end?period.end:row.end;
    const shared=new Set(row.sharedMovementIds||[]);
    const overlap=(data.transacoes||[]).some(t=>sameAccount(t,accountId)&&active(t)&&!t.importReversal
      &&t.data>=period.start&&t.data<=row.end&&!belongsToOfx(t,row,shared));
    if(overlap)continue;
    if(row.end<period.end&&(data.transacoes||[]).some(t=>sameAccount(t,accountId)&&active(t)&&!t.importReversal&&t.data>row.end&&t.data<=period.end))continue;
    const proof=dreOfxPosition(data,row,{...period,end:reference});
    if(proof.ending==null)continue;
    if(position.state==='checked')return reference===period.end&&proof.ending!==position.ending
      ?{...position,state:'divergent',opening:null,ending:null}:position;
    return proof;
  }
  return position;
}
