import {readFile} from 'node:fs/promises';
import {request} from 'node:https';
import {podeAcessarAba} from '../src/domains/administracao/abas-acesso.js';
import {canUseCompanyAccounting} from '../src/domains/financeiro/accounting-indicators.js';
import {OPERATIONAL_COMMAND} from '../src/domains/sync/operational-commands.js';
import {hasGrantedOperationalCommand} from './command-role-policy.js';
import {accountMoneyCents} from '../src/domains/financeiro/account-cash.js';
import {dreBankPeriod} from '../src/domains/financeiro/dre-bank-position.js';
import {unzipSync} from 'fflate';

const host='cdpj.partners.bancointer.com.br';
const accountNumber=value=>{
  const text=String(value??'').trim();
  return /^\d+(?:-\d)?$/.test(text)?text.replace('-',''):'';
};
const previousDay=date=>new Date(Date.parse(`${date}T00:00:00Z`)-86400000).toISOString().slice(0,10);
const bahiaDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bahia'}).format(new Date());

async function readInterTls(env,read){
  if(env.INTER_CERT_PATH&&env.INTER_KEY_PATH){
    const [cert,key]=await Promise.all([read(env.INTER_CERT_PATH),read(env.INTER_KEY_PATH)]);
    return {cert,key};
  }
  const archive=await read(env.INTER_TLS_ARCHIVE_PATH);
  if(archive.byteLength>65536)throw new Error('Arquivo do certificado excedeu o limite.');
  const entries=Object.entries(unzipSync(archive,{filter:entry=>entry.originalSize<=32768&&/\.(crt|key)$/i.test(entry.name)}));
  const certs=entries.filter(([name])=>/\.crt$/i.test(name));
  const keys=entries.filter(([name])=>/\.key$/i.test(name));
  if(certs.length!==1||keys.length!==1)throw new Error('Arquivo deve conter um certificado e uma chave.');
  return {cert:Buffer.from(certs[0][1]),key:Buffer.from(keys[0][1])};
}

function requestJson(path,{method='GET',headers={},body,cert,key,maxBytes=65536}){
  return new Promise((resolve,reject)=>{
    const req=request({hostname:host,path,method,headers,cert,key,signal:AbortSignal.timeout(5000)},res=>{
      if(res.statusCode!==200){
        res.resume();
        reject(new Error('Resposta bancária indisponível.'));
        return;
      }
      let size=0;
      const chunks=[];
      res.on('data',chunk=>{
        size+=chunk.length;
        if(size>maxBytes){req.destroy(new Error('Resposta bancária excedeu o limite.'));return;}
        chunks.push(chunk);
      });
      res.on('error',reject);
      res.on('end',()=>{
        try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}
        catch{reject(new Error('Resposta bancária inválida.'));}
      });
    });
    req.on('error',reject);
    req.end(body);
  });
}

export function createInterBankReader({env=process.env,transport=requestJson,read=readFile,today=bahiaDate,now=Date.now}={}){
  let token,tokenRequest;
  const positions=new Map();
  function getToken(tls){
    if(token?.expires>now())return Promise.resolve(token.value);
    if(tokenRequest)return tokenRequest;
    const body=new URLSearchParams({client_id:env.INTER_CLIENT_ID,client_secret:env.INTER_CLIENT_SECRET,
      grant_type:'client_credentials',scope:'extrato.read'}).toString();
    tokenRequest=transport('/oauth/v2/token',{...tls,method:'POST',body,headers:{
      'Content-Type':'application/x-www-form-urlencoded','Content-Length':Buffer.byteLength(body),
    }}).then(response=>{
      const seconds=Number(response.expires_in);
      if(typeof response.access_token!=='string'||!response.access_token.trim()||!Number.isFinite(seconds)||seconds<=0){
        throw new Error('Token do Inter inválido.');
      }
      token={value:response.access_token,expires:now()+Math.max(0,seconds-30)*1000};
      return token.value;
    }).finally(()=>{tokenRequest=undefined;});
    return tokenRequest;
  }

  function configuredAccount(company,data,accountId){
    const account=(data.contasBancarias||[]).find(row=>String(row.id)===accountId);
    const number=accountNumber(account?.conta);
    return company===env.INTER_COMPANY_ID&&accountId===env.INTER_ERP_ACCOUNT_ID&&number&&
      number===accountNumber(env.INTER_ACCOUNT_NUMBER)&&env.INTER_CLIENT_ID&&env.INTER_CLIENT_SECRET&&
      ((env.INTER_CERT_PATH&&env.INTER_KEY_PATH)||env.INTER_TLS_ARCHIVE_PATH)?{account,number}:null;
  }

  async function bankingRequest(account){
    const tls=await readInterTls(env,read),accessToken=await getToken(tls);
    return (path,maxBytes)=>transport(path,{...tls,maxBytes,headers:{
      Authorization:`Bearer ${accessToken}`,'x-conta-corrente':account,Accept:'application/json',
    }});
  }

  async function readPosition(account,start,end){
    const get=await bankingRequest(account);
    const at=async date=>{
      const response=await get(`/banking/v2/saldo?dataSaldo=${date}`);
      const cents=accountMoneyCents(response.disponivel);
      if(cents===null)throw new Error('Saldo disponível do Inter inválido.');
      return cents;
    };
    const [opening,ending]=await Promise.all([at(previousDay(start)),at(end)]);
    return {start,end,opening,ending,source:'inter',balanceKind:'available',checkedAt:new Date(now()).toISOString()};
  }

  const balance=async ({company,user,data,accountId,year,month})=>{
    if(!canUseCompanyAccounting(user)||!podeAcessarAba(user,'dre_emp')||!podeAcessarAba(user,'conc')){
      return {status:403,body:{error:'Este perfil não tem acesso à posição bancária da empresa.'}};
    }
    if(typeof accountId!=='string'||!accountId||!Number.isInteger(year)||year<2000||year>2100||!Number.isInteger(month)||month<0||month>11){
      return {status:400,body:{error:'Conta ou período inválido.'}};
    }
    const {start,end}=dreBankPeriod(year,month,today());
    const configured=configuredAccount(company,data,accountId);
    if(!configured||start>end)return {status:200,body:{position:null}};
    const cacheKey=`${start}:${end}`;
    let entry=positions.get(cacheKey);
    if(!entry||(!entry.pending&&entry.expires<=now())){
      if(positions.size>=24)positions.delete(positions.keys().next().value);
      entry={pending:true,expires:0,promise:null};
      entry.promise=readPosition(configured.number,start,end).catch(()=>null).finally(()=>{
        entry.pending=false;
        entry.expires=now()+60000;
      });
      positions.set(cacheKey,entry);
    }
    const position=await entry.promise;
    return {status:200,body:{position:position?{...position,accountId}:null,...(!position&&{unavailable:true})}};
  };
  const statement=async ({company,user,data,accountId,start,end})=>{
    const freshProfile=user?.id&&Array.isArray(data?.usuarios)
      ?data.usuarios.find(item=>item.id===user.id)
      :null;
    const hasGrantedInterRead=Boolean(
      user?.active!==false&&
      freshProfile&&
      freshProfile.active!==false&&
      !user?.obraId&&
      !freshProfile.obraId&&
      podeAcessarAba(freshProfile,'conc')&&
      hasGrantedOperationalCommand(OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED,freshProfile),
    );
    if(!(canUseCompanyAccounting(user)&&podeAcessarAba(user,'conc'))&&!hasGrantedInterRead){
      return {status:403,body:{error:'Este perfil não tem acesso ao extrato do Inter.'}};
    }
    const date=value=>{
      if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
      const parsed=Date.parse(value);
      return Number.isFinite(parsed)&&new Date(parsed).toISOString().slice(0,10)===value?parsed:NaN;
    };
    const days=(date(end)-date(start))/86400000;
    if(!Number.isFinite(days)||days<0||days>=31||end>today()){
      return {status:400,body:{error:'Informe um período de até 31 dias, sem datas futuras.'}};
    }
    const configured=configuredAccount(company,data,accountId);
    if(!configured||configured.account.ativa===false||configured.account.tipo==='caixa'){
      return {status:409,body:{error:'Selecione a conta ativa configurada para o Banco Inter.'}};
    }
    try{
      const get=await bankingRequest(configured.number);
      const rows=[];
      let expected;
      for(let page=0;page<20;page++){
        const query=new URLSearchParams({dataInicio:start,dataFim:end,pagina:String(page),tamanhoPagina:'100'});
        const response=await get(`/banking/v2/extrato/completo?${query}`,1024*1024);
        expected??=response.totalElementos;
        if(!Array.isArray(response.transacoes)||!Number.isInteger(expected)||expected<0||
          response.totalElementos!==expected||response.transacoes.length!==response.numeroDeElementos||
          typeof response.ultimaPagina!=='boolean')throw new Error('Paginação inconsistente');
        rows.push(...response.transacoes);
        if(response.ultimaPagina&&expected===rows.length)return {status:200,account:configured.account,rows};
        if(response.ultimaPagina||rows.length>=expected||!response.transacoes.length)break;
      }
    }catch{
      return {status:502,body:{error:'O Inter não confirmou um extrato completo. Consulte novamente.'}};
    }
    return {status:502,body:{error:'O Inter não confirmou um extrato completo. Consulte um período menor.'}};
  };
  return {balance,statement};
}

export const createInterBalanceReader=options=>createInterBankReader(options).balance;
export const {balance:readInterBankBalance,statement:readInterBankStatement}=createInterBankReader();
