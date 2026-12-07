import {createHash} from 'node:crypto';
import {parseOFX} from '../src/domains/conciliacao/calculations.js';
import {accountMoneyCents} from '../src/domains/financeiro/account-cash.js';
import {active} from '../src/domains/financeiro/facts.js';
import {verifiedOfxEvidence} from './dre-ofx-evidence.js';

const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const name=value=>String(value??'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR');
const signedCents=row=>row.tipoOperacao==='D'?-Math.abs(accountMoneyCents(row.valor)):accountMoneyCents(row.valor);
const bankHash=row=>hash([row.interTransactionId,row.endToEndId,row.data,accountMoneyCents(row.valor),name(row.contraparteNome)]);
const bankName=row=>name(row.tipoOperacao==='D'?row.detalhes?.nomeRecebedor:row.detalhes?.nomePagador);
const id=value=>String(value??'');

function rentalBatchWitness(data,row,link,payment,cents){
  const batch=row.vinculo;
  const ids=batch.invoiceIds;
  if(cents<=0||link.tipo!=='payments'||batch.id!==row.id||batch.paymentId!==payment.id||
    !active(payment)||payment.rentalBatchTransactionId!==row.id||payment.efeitoDRE!=='vinculado'||
    payment.categoria!=='receita_locacoes'||payment.date!==row.data||payment.competencia!==row.data.slice(0,7)||
    !Array.isArray(ids)||ids.length<2||new Set(ids).size!==ids.length||
    !Array.isArray(payment.rentalBatchInvoiceIds)||payment.rentalBatchInvoiceIds.length!==ids.length||
    !ids.every(invoiceId=>payment.rentalBatchInvoiceIds.includes(invoiceId)))return null;
  const receipts=(data.rentalInvoiceReceipts||[]).filter(receipt=>receipt.transactionId===row.id&&active(receipt));
  if(receipts.length!==ids.length||receipts.some(receipt=>!receipt.id)||
    new Set(receipts.map(receipt=>receipt.id)).size!==receipts.length)return null;
  const breakdown=[];
  for(const invoiceId of [...ids].sort()){
    const matchingReceipts=receipts.filter(receipt=>receipt.invoiceId===invoiceId);
    const invoices=(data.rentalInvoices||[]).filter(invoice=>invoice.id===invoiceId);
    if(matchingReceipts.length!==1||invoices.length!==1)return null;
    const [receipt]=matchingReceipts,[invoice]=invoices;
    if(!active(invoice)||!invoice.rentalId||invoice.rentalId!==receipt.rentalId||invoice.workId!==receipt.workId||
      invoice.competence!==payment.competencia||invoice.status!=='paid'||invoice.paidAt!==row.data||
      invoice.openAmountCents!==0||invoice.receivedAmountCents!==invoice.netAmountCents||
      receipt.status!=='confirmed'||receipt.source!=='bank_reconciliation'||receipt.paymentDate!==row.data||
      !Number.isSafeInteger(receipt.amountCents)||receipt.amountCents<=0||receipt.amountCents!==invoice.netAmountCents)return null;
    breakdown.push([invoiceId,receipt.id,invoice.rentalId,invoice.workId,receipt.amountCents]);
  }
  if(breakdown.reduce((total,entry)=>total+entry[4],0)!==cents)return null;
  return [payment.efeitoDRE,payment.competencia,payment.date,breakdown];
}

function localWitnesses(data,accountId,date){
  const evidence=verifiedOfxEvidence(data).filter(row=>Number.isSafeInteger(row.balanceCents)&&row.accountId===accountId&&row.start<=date&&date<=row.end);
  const originals=new Map(evidence.map(e=>{
    const statement=data.extratos.find(row=>id(row.id)===e.id);
    const contents=statement.originalFile.dataUrl;
    return [e.id,{evidence:e,digest:hash(contents),rows:parseOFX(Buffer.from(contents.split(',')[1],'base64').toString('latin1')).trans}];
  }));
  const witnesses=(data.transacoes||[]).filter(row=>id(row.contaBancariaId)===accountId&&row.data===date).map(row=>{
    const source=originals.get(id(row.extratoId));
    const cents=accountMoneyCents(row.valor);
    const matches=source?.rows.filter(record=>row.fitid&&record.fitid===row.fitid&&record.data===date&&accountMoneyCents(record.valor)===cents)||[];
    const links=row.gerados?.length?row.gerados:row.vinculo?[row.vinculo]:[];
    if(matches.length!==1||row.status!=='conciliado'||row.importReversal||links.length!==1||!cents)return null;
    const [link]=links;
    if(!['payments','despesasEmpresa'].includes(link.tipo))return null;
    const linked=(data[link.tipo]||[]).filter(record=>id(record.id)===id(link.id)&&id(record.transacaoId)===id(row.id));
    if(linked.length!==1||Math.abs(cents)!==accountMoneyCents(linked[0].valor??linked[0].amount))return null;
    const [fact]=linked;
    const batch=row.vinculo?.tipo==='rentalInvoiceBatch'?rentalBatchWitness(data,row,link,fact,cents):undefined;
    if(batch===null)return null;
    const [ofx]=matches;
    const payee=name(ofx.contraparteNome);
    if(!payee||!row.id)return null;
    const stamp=hash([accountId,row.id,row.fitid,date,cents,source.digest,row.status,row.competencia,
      (row.rateios||[]).map(r=>[r.destino,r.obraId,r.categoria,r.valor,r.competencia]),link.tipo,link.id,link.pagamentoId,
      fact.transacaoId,fact.valor,fact.amount,fact.status,fact.pago,fact.origem,fact.categoria,fact.competencia,
      fact.tipo,fact.obraId,fact.data,fact.dataPagamento,fact.reconhecidoDre,
      ...(batch?[batch]:[]),
    ]);
    return {row,cents,payee,stamp,source};
  });
  return {witnesses,originals};
}

function coversDay(original,date,ending,witnesses){
  const dayRows=original.rows.filter(row=>row.data===date);
  const laterTotal=original.rows.filter(row=>row.data>date).reduce((sum,row)=>sum+accountMoneyCents(row.valor),0);
  return Number.isSafeInteger(laterTotal)&&original.evidence.balanceCents-laterTotal===ending&&
    dayRows.length===witnesses.length&&witnesses.every(witness=>
      (witness.source===original||original.evidence.sharedMovementIds?.includes(id(witness.row.id)))&&
      dayRows.some(row=>row.fitid===witness.row.fitid&&accountMoneyCents(row.valor)===witness.cents));
}

// An operator explicitly attests a complete historical day. A name match
// never extends the ordinary import rule or proves a different day's overlap.
export function sealInterOfxDay({company,accountId,date,data,raw,interRows,opening,ending}){
  const {witnesses,originals}=localWitnesses(data,accountId,date);
  const balance=ending-opening;
  if(!raw.length||raw.length!==interRows.length||raw.length!==witnesses.length||
    witnesses.some(row=>!row)||![opening,ending].every(Number.isSafeInteger)||
    raw.some(row=>row.dataTransacao!==date)||raw.reduce((sum,row)=>sum+signedCents(row),0)!==balance||
    witnesses.reduce((sum,row)=>sum+row.cents,0)!==balance){
    throw new Error('O dia bancário não foi comprovado integralmente.');
  }
  const complete=[...originals.values()].filter(original=>coversDay(original,date,ending,witnesses));
  if(complete.length!==1){
    throw new Error('O original OFX não comprova o mesmo conjunto de movimentos e o saldo.');
  }
  const pairs=interRows.map((row,i)=>{
    const matches=witnesses.filter(item=>item.cents===signedCents(raw[i])&&item.payee===bankName(raw[i]));
    if(matches.length!==1||!row.interTransactionId||!row.endToEndId||row.data!==date||
      bankHash(row)!==hash([row.interTransactionId,row.endToEndId,date,matches[0].cents,matches[0].payee])){
      throw new Error('Identidade documental divergente no dia bancário.');
    }
    return [bankHash(row),matches[0].stamp,hash(row.interTransactionId),hash(row.endToEndId)];
  });
  if(new Set(pairs.map(pair=>pair[0])).size!==pairs.length||new Set(pairs.map(pair=>pair[1])).size!==pairs.length){
    throw new Error('A correspondência do dia bancário não é única.');
  }
  return {version:1,company,accountId,date,opening,ending,ofxDigest:complete[0].digest,
    pairs:pairs.sort(([left],[right])=>left.localeCompare(right))};
}

export function readAttestedInterOfxDay(proof,{company,accountId,start,end,data,transactions}){
  if(!proof||proof.company!==company||proof.accountId!==accountId)return [];
  if(proof.version!==1||!Array.isArray(proof.pairs)||!proof.pairs.length)throw new Error('Evidência bancária inválida.');
  const bankIds=new Set(proof.pairs.map(pair=>pair[2])),pixIds=new Set(proof.pairs.map(pair=>pair[3]));
  if(transactions.some(row=>row.data!==proof.date&&(bankIds.has(hash(row.interTransactionId))||pixIds.has(hash(row.endToEndId))))){
    throw new Error('O banco mudou a data de um movimento já confirmado.');
  }
  if(proof.date<start||proof.date>end)return [];
  const {witnesses,originals}=localWitnesses(data,accountId,proof.date);
  const rows=transactions.filter(row=>row.data===proof.date);
  if(witnesses.some(row=>!row)||rows.length!==proof.pairs.length||witnesses.length!==rows.length||
    ![...originals.values()].some(original=>original.digest===proof.ofxDigest&&coversDay(original,proof.date,proof.ending,witnesses))){
    throw new Error('O dia bancário confirmado mudou.');
  }
  const pairs=new Map(proof.pairs);
  const used=new Set();
  const duplicates=[];
  for(const row of rows){
    const stamp=pairs.get(bankHash(row));
    const matches=witnesses.filter(witness=>witness.stamp===stamp);
    if(matches.length!==1||used.has(stamp))throw new Error('O vínculo bancário confirmado mudou.');
    used.add(stamp);
    duplicates.push(row);
  }
  return duplicates;
}

export function readAttestedInterOfxDays(proofs,query){
  const scoped=(Array.isArray(proofs)?proofs:proofs?[proofs]:[])
    .filter(proof=>proof.company===query.company&&proof.accountId===query.accountId);
  if(new Set(scoped.map(proof=>proof.date)).size!==scoped.length)throw new Error('Evidências concorrentes para o mesmo dia.');
  return scoped.flatMap(proof=>readAttestedInterOfxDay(proof,query));
}
