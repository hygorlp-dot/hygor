import {createHash} from 'node:crypto';
import {accountMoneyCents} from '../src/domains/financeiro/account-cash.js';
import {BANK_TRANSACTION_COMMAND,prepareBankImport} from '../src/domains/conciliacao/transaction-commands.js';
import {readInterBankStatement} from './inter-bank-balance.js';
import {readAttestedInterOfxDays} from './inter-ofx-overlap-proof.js';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const short=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
export const identity=value=>typeof value==='string'&&/^[a-zA-Z0-9_./:+=-]{1,200}$/.test(value)?value:'';
const pixKey=value=>{
  const key=short(value,160);
  return /^(?:[^\s@]+@[^\s@]+|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i.test(key)?key:'';
};

export function buildInterStatementImport({company,account,start,end,rows}){
  const keys=new Set(),pixIds=new Set();
  const transactions=rows.map(row=>{
    const id=identity(row?.idTransacao),date=row?.dataTransacao;
    const cents=accountMoneyCents(row?.valor),direction=row?.tipoOperacao;
    const endToEndId=identity(row?.detalhes?.endToEndId);
    const parsed=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)?Date.parse(date):NaN;
    if(!id||keys.has(id)||!Number.isFinite(parsed)||new Date(parsed).toISOString().slice(0,10)!==date||
      date<start||date>end||!cents||!['C','D'].includes(direction)||
      (direction==='C'&&cents<0)||(endToEndId&&pixIds.has(endToEndId))){
      throw new Error('O extrato do Inter contém identidade, data ou valor conflitante.');
    }
    keys.add(id);
    if(endToEndId)pixIds.add(endToEndId);
    const fingerprint=digest([company,String(account.id),id]);
    return {
      id:`inter-${fingerprint}`,chave:`inter:${fingerprint}`,contaBancariaId:String(account.id),
      interTransactionId:id,endToEndId,data:date,valor:(direction==='D'?-Math.abs(cents):cents)/100,
      descricao:short(row.descricao,500)||short(row.titulo,500)||'Movimento do Banco Inter',
      contraparteNome:short(direction==='C'?row.detalhes?.nomePagador:row.detalhes?.nomeRecebedor,160),
      chavePix:direction==='D'?pixKey(row.detalhes?.chavePixRecebedor):'',
    };
  });
  const fingerprint=digest([company,String(account.id),start,end,
    transactions.map(row=>[row.chave,row.endToEndId,row.data,row.valor,row.descricao,row.contraparteNome,row.chavePix])
      .sort((a,b)=>a[0].localeCompare(b[0]))]);
  return {
    type:BANK_TRANSACTION_COMMAND.BANK_TRANSACTIONS_IMPORTED,idempotencyKey:`bank-inter-${fingerprint}`,
    payload:{statement:{id:`inter-statement-${fingerprint}`,arquivo:'Extrato do Banco Inter (API)',
      banco:account.banco,conta:account.conta,contaBancariaId:String(account.id),bankSource:'inter',
      hashArquivo:fingerprint,dataInicio:start,dataFim:end},transactions},
  };
}

export async function prepareInterStatement({company,user,data,accountId,start,end,overlapProof},read=readInterBankStatement){
  const source=await read({company,user,data,accountId,start,end});
  if(source.status!==200)return source;
  let command;
  try{
    command=buildInterStatementImport({company,account:source.account,start,end,rows:source.rows});
  }catch{
    return {status:502,body:{error:'O extrato do Inter retornou movimentos inválidos. Nenhum movimento foi importado.'}};
  }
  let verified;
  try{
    verified=new Set(readAttestedInterOfxDays(overlapProof,{company,accountId,start,end,data,
      transactions:command.payload.transactions}));
  }catch{
    return {status:409,body:{error:'A evidência do dia bancário confirmado mudou. Confira os originais antes de continuar.'}};
  }
  const transactions=command.payload.transactions.filter(row=>!verified.has(row));
  const unchanged=()=>({status:200,body:{checked:source.rows.length,imported:0,duplicates:source.rows.length}});
  if(!transactions.length)return unchanged();
  const remaining={...command,payload:{...command.payload,transactions}};
  const plan=prepareBankImport(data,remaining.payload);
  if(!plan.ok)return {status:409,body:{error:plan.reason}};
  if(!plan.imported.length)return unchanged();
  return {status:200,command:remaining,body:{checked:source.rows.length,imported:plan.imported.length,
    duplicates:plan.duplicates+verified.size,fingerprint:remaining.payload.statement.hashArquivo}};
}
