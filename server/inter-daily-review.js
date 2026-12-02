import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {assertCompanyReady,runWithCompany} from './company-context.js';
import {decodeAppData} from './data-codec.js';
import {mergeFinancialSourceRows} from './financial-source-snapshot.js';
import {createArchivedLaborReader} from './financial-archived-costs-reader.js';
import {closedCompanyDreFor} from './financial-closing-read.js';
import {loadCanonicalDre} from './financial-dre-integration.js';
import {buildRequestedDreProjectionRows} from './dre-projection.js';
import {interMrcAccount,interMrcSettings,readInterMrcBalance,readInterMrcReviewStatement} from './inter-mrc-read.js';
import {interStatementLinks} from './inter-mrc-sync.js';
import {readAttestedInterOfxDays} from './inter-ofx-overlap-proof.js';
import {accountMoneyCents} from '../src/domains/financeiro/account-cash.js';
import {isFinancialDate} from '../src/domains/financeiro/dates.js';

const company='mrc',coreKey='arced_ponto_v1',dayMs=86400000;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const fingerprint=value=>sha(JSON.stringify(value));
const problem=(code,message)=>Object.assign(new Error(message),{status:code});
const moveDay=(day,delta)=>new Date(Date.parse(day)+delta*dayMs).toISOString().slice(0,10);

export function interDailyRange({start,end}={},now=new Date()){
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bahia'}).format(now);
  if(start===undefined&&end===undefined)return {start:moveDay(today,-2),end:moveDay(today,-1)};
  if(!isFinancialDate(start)||!isFinancialDate(end)||start>end||end>today||Date.parse(end)-Date.parse(start)>=31*dayMs){
    throw problem(400,'Use um intervalo válido de até 31 dias, sem datas futuras.');
  }
  return {start,end};
}

export function readOnlyInterDatabaseFetch(origin,fetchImpl=fetch){
  return (input,options={})=>{
    const address=new URL(input?.url||input);
    const method=String(options.method||input?.method||'GET').toUpperCase();
    if(address.origin!==origin||!address.pathname.startsWith('/rest/v1/')||address.pathname.startsWith('/rest/v1/rpc/')||
      !['GET','HEAD'].includes(method))throw problem(503,'A conferência do Inter permite apenas leituras da base.');
    return fetchImpl(input,{...options,redirect:'error',signal:options.signal||AbortSignal.timeout(20000)});
  };
}

export function interDailyProof(value){
  const match=typeof value==='string'?value.match(/^([a-f0-9]{64})\.([a-zA-Z0-9_-]{1,16384})$/):null;
  if(match){
    try{
      const raw=Buffer.from(match[2],'base64url');
      const proof=JSON.parse(raw);
      if(sha(raw)===match[1]&&proof.version===1&&proof.company===company&&typeof proof.accountId==='string'&&
        isFinancialDate(proof.date)&&Array.isArray(proof.pairs)&&proof.pairs.length&&
        proof.pairs.every(pair=>Array.isArray(pair)&&pair.length===4&&pair.every(hash=>/^[a-f0-9]{64}$/.test(hash))))return proof;
    }catch{/* Invalid evidence must fail closed. */}
  }
  throw problem(503,'A evidência canônica do Inter está ausente ou inválida.');
}

export function interDailyProofs(env){
  const december=interDailyProof(env.MRC_INTER_OVERLAP_PROOF);
  const november=interDailyProof(env.MRC_INTER_NOV30_OVERLAP_PROOF);
  if(december.accountId!==november.accountId||december.date!=='2026-12-01'||november.date!=='2026-11-30'||
    december.pairs.length!==3||november.pairs.length!==5){
    throw problem(503,'As evidências canônicas do Inter divergem da conta ou dos dias autorizados.');
  }
  return [november,december];
}

function reviewStatement(data,account,range,proofs,raw){
  const identity=value=>typeof value==='string'&&/^[a-zA-Z0-9_./:+=-]{1,200}$/.test(value)?value:'';
  const rows=raw.map(item=>{
    const date=item?.dataTransacao;
    const cents=accountMoneyCents(item?.valor);
    const id=identity(item?.idTransacao),endToEndId=identity(item?.detalhes?.endToEndId);
    const debit=item?.tipoOperacao==='D';
    if(!id||!isFinancialDate(date)||date<range.start||date>range.end||!cents||
      !['C','D'].includes(item.tipoOperacao)||(!debit&&cents<0))throw problem(502,'O extrato do Inter contém movimentos inválidos.');
    const amountCents=debit?-Math.abs(cents):cents;
    const name=debit?item.detalhes?.nomeRecebedor:item.detalhes?.nomePagador;
    return {date,amountCents,bankId:id,endToEndId,
      data:date,valor:amountCents/100,interTransactionId:id,contraparteNome:typeof name==='string'?name.trim().slice(0,160):''};
  });
  let attested;
  try{
    attested=new Set(readAttestedInterOfxDays(proofs,{...range,company,accountId:String(account.id),data,transactions:rows}));
  }catch{
    return {checked:rows.length,alreadyRegistered:0,new:0,blocked:rows.length,reason:'A evidência canônica do dia confirmado divergiu.'};
  }
  const links=interStatementLinks(rows,{accountId:account.id,transactions:data.transacoes,statements:data.extratos,exactOnly:true});
  const observed={checked:rows.length,alreadyRegistered:0,new:0,blocked:0};
  rows.forEach((row,index)=>{
    if(attested.has(row)||links[index].state==='linked')observed.alreadyRegistered++;
    else if(links[index].state==='not-imported')observed.new++;
    else observed.blocked++;
  });
  const attestedByDay=proofs.filter(proof=>range.start<=proof.date&&proof.date<=range.end)
    .map(proof=>({date:proof.date,alreadyRegistered:[...attested].filter(row=>row.date===proof.date).length}));
  return {...observed,attestedByDay};
}

async function readSources(db){
  const rows=[],pageSize=100;
  for(let offset=0;;offset+=pageSize){
    const {data,error}=await db.from('company_app_data').select('key,value,updated_at').eq('company_id',company)
      .like('key',coreKey+'%').not('key','like',coreKey+'__arq__%').order('key').range(offset,offset+pageSize-1);
    if(error||!data)throw problem(503,'Não foi possível ler a base da MRC.');
    rows.push(...data);
    if(data.length<pageSize)break;
  }
  const core=rows.find(row=>row.key===coreKey);
  if(!core)throw problem(503,'A base da MRC não está disponível.');
  return mergeFinancialSourceRows(decodeAppData(core.value),rows,coreKey);
}

function monthsOf(range){
  const requests=new Map();
  for(let day=range.start;day<=range.end;day=moveDay(day,1)){
    const competence=day.slice(0,7);
    requests.set(competence,{competence,year:Number(day.slice(0,4)),month:Number(day.slice(5,7))-1,scope:'company_dre'});
  }
  return [...requests.values()];
}

export async function runInterDailyReview(query,{env=process.env,
  settings=interMrcSettings,statement=readInterMrcReviewStatement,balance=readInterMrcBalance,fetchImpl=fetch}={}){
  const range=interDailyRange(query);
  const proofs=interDailyProofs(env);
  const config=settings(env);
  if(!config)throw problem(503,'A conexão de leitura com o Inter está indisponível.');
  const origin=new URL(env.SUPABASE_URL).origin;
  const db=createClient(origin,env.SUPABASE_SERVICE_ROLE_KEY,{
    auth:{persistSession:false,autoRefreshToken:false},global:{fetch:readOnlyInterDatabaseFetch(origin,fetchImpl)},
  });
  return runWithCompany(company,async()=>{
    await assertCompanyReady(company,db);
    const data=await readSources(db),original=fingerprint(data);
    const account=interMrcAccount(data.contasBancarias,config);
    if(!account||String(account.id)!==proofs[0].accountId)throw problem(409,'A conta do Inter diverge da evidência canônica.');
    const months=monthsOf(range);
    const closed=months.map(({year,month})=>closedCompanyDreFor(data,year,month));
    const open=months.filter((_,index)=>!closed[index]);
    const [raw,{events},financial]=await Promise.all([
      statement(config,range),
      open.length?loadCanonicalDre(db,company):{events:[]},
      open.length?createArchivedLaborReader({db,key:coreKey}).exigirCustosArquivados(data):data,
    ]);
    const position=await balance(config,{start:range.end.slice(0,7)+'-01',end:range.end});
    const project=()=>{
      const projections=buildRequestedDreProjectionRows(financial,open,events);
      return months.map(({competence,year,month},index)=>{
        const payload=closed[index]?.payload||projections.find(row=>row.year===year&&row.month===month)?.payload;
        if(!payload)throw problem(503,'O DRE da MRC ficou indisponível na conferência.');
        return {competence,closed:!!closed[index],payload};
      });
    };
    const before=project();
    const checked=reviewStatement(data,account,range,proofs,raw);
    const after=project();
    if(original!==fingerprint(data)||fingerprint(before)!==fingerprint(after))throw problem(503,'A fotografia de revisão sofreu uma alteração.');
    return {status:checked.reason||checked.blocked?'bloqueado':checked.new?'revisar':'ok',range,...checked,
      created:0,dreUnchanged:true,balance:position,dre:after.map(({competence,closed,payload})=>({
        competence,closed,receitaLiquida:payload.receitaLiquida,ebitda:payload.ebitda,lucroLiquido:payload.lucroLiquido,
      }))};
  });
}
