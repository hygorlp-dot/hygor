import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {loadEnv} from 'vite';
import {createClient} from '@supabase/supabase-js';
import {localInterEnvironment} from './local-inter-credentials.mjs';
import {loadLocalInterOverlapProofs} from './local-inter-overlap-proof.mjs';
import {readOnlyDatabaseFetch} from './client-portal-real-source.mjs';
import {decodeAppData} from '../server/data-codec.js';
import {mergeFinancialSourceRows} from '../server/financial-source-snapshot.js';
import {runWithCompany} from '../server/company-context.js';
import {createArchivedLaborReader} from '../server/financial-archived-costs-reader.js';
import {closedCompanyDreFor} from '../server/financial-closing-read.js';
import {loadCanonicalDre} from '../server/financial-dre-integration.js';
import {buildRequestedDreProjectionRows} from '../server/dre-projection.js';
import {createInterBankReader} from '../server/inter-bank-balance.js';
import {prepareInterStatement} from '../server/inter-bank-statement.js';
import {isFinancialDate} from '../src/domains/financeiro/dates.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const sourceKey='arced_ponto_v1';
const dayMs=86400000;
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const bankDay=now=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bahia'}).format(now);
const shiftDay=(date,days)=>new Date(Date.parse(date)+days*dayMs).toISOString().slice(0,10);

export function interDailyRange({start,end}={},now=new Date()){
  const today=bankDay(now);
  if(start===undefined&&end===undefined)return {start:shiftDay(today,-2),end:shiftDay(today,-1)};
  if(!isFinancialDate(start)||!isFinancialDate(end)||start>end||end>today||
    Date.parse(end)-Date.parse(start)>=31*dayMs){
    throw new Error('Informe --start e --end no formato AAAA-MM-DD, até 31 dias, sem datas futuras.');
  }
  return {start,end};
}

function reportMonths({start,end}){
  const months=new Set();
  for(let date=start;date<=end;date=shiftDay(date,1))months.add(date.slice(0,7));
  return [...months].map(competence=>({
    competence,year:Number(competence.slice(0,4)),month:Number(competence.slice(5,7))-1,scope:'company_dre',
    includeMemorial:true,
  }));
}

async function run(options){
  const range=interDailyRange(options);
  Object.assign(process.env,loadEnv('development',root,''),localInterEnvironment());
  const overlapProof=loadLocalInterOverlapProofs();
  const company=process.env.INTER_COMPANY_ID;
  const accountId=process.env.INTER_ERP_ACCOUNT_ID;
  if(!overlapProof.length||overlapProof.some(proof=>proof.company!==company||proof.accountId!==accountId)){
    throw new Error('A evidência canônica da conta do Inter está ausente ou divergente.');
  }
  const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{
    auth:{persistSession:false,autoRefreshToken:false},global:{fetch:readOnlyDatabaseFetch()},
  });
  return runWithCompany(company,async()=>{
    const rows=[];
    const pageSize=100;
    for(let offset=0;;offset+=pageSize){
      const {data:page,error}=await db.from('company_app_data').select('key,value,updated_at')
        .eq('company_id',company).like('key',sourceKey+'%').not('key','like',sourceKey+'__arq__%')
        .order('key').range(offset,offset+pageSize-1);
      if(error||!page)throw new Error('Não foi possível ler a base do ERP.');
      rows.push(...page);
      if(page.length<pageSize)break;
    }
    const core=rows.find(row=>row.key===sourceKey);
    if(!core)throw new Error('Não foi possível ler a base do ERP.');
    const data=mergeFinancialSourceRows(decodeAppData(core.value),rows);
    const original=digest(data);
    const requests=reportMonths(range);
    const frozen=requests.map(request=>closedCompanyDreFor(data,request.year,request.month));
    const open=requests.filter((_,index)=>!frozen[index]);
    const [{events},financial]=open.length?await Promise.all([
      loadCanonicalDre(db,company),createArchivedLaborReader({db,key:sourceKey}).exigirCustosArquivados(data),
    ]):[{events:[]},data];
    const project=()=>{
      const byMonth=new Map(buildRequestedDreProjectionRows(financial,open,events)
        .map(row=>[`${row.year}-${String(row.month+1).padStart(2,'0')}`,row.payload]));
      return requests.map(({competence},index)=>({competence,closed:!!frozen[index],
        payload:frozen[index]?.payload||byMonth.get(competence)}));
    };
    const before=project();
    const user={role:'admin'};
    const bank=createInterBankReader({today:()=>range.end});
    const query={...range,company,accountId,user,data};
    const {year,month}=requests.at(-1);
    const [plan,balance]=await Promise.all([
      prepareInterStatement({...query,overlapProof},bank.statement),
      bank.balance({company,accountId,user,data,year,month}),
    ]);
    const after=project();
    if(original!==digest(data)||digest(before)!==digest(after)||after.some(row=>!row.payload)){
      throw new Error('A conferência alterou a fotografia ou não conseguiu validar o DRE.');
    }
    const position=balance.body.position;
    const status=plan.status>=500?'extrato_indisponivel':plan.status!==200?'bloqueado':
      !position?'saldo_indisponivel':plan.body.imported?'revisar':'ok';
    return {status,range,checked:plan.body.checked??null,alreadyRegistered:plan.body.duplicates??null,
      pendingReview:plan.body.imported??null,reason:plan.body.error??null,created:0,
      balance:position?{start:position.start,end:position.end,openingCents:position.opening,endingCents:position.ending}:null,
      dreUnchanged:true,dre:after.map(({competence,closed,payload})=>({competence,closed,
        receitaLiquida:payload.receitaLiquida,ebitda:payload.ebitda,lucroLiquido:payload.lucroLiquido}))};
  });
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const {values}=parseArgs({options:{start:{type:'string'},end:{type:'string'}}});
    const result=await run(values);
    console.log(JSON.stringify(result));
    if(result.status!=='ok')process.exitCode=1;
  }catch(error){
    const reason=error instanceof Error?error.message:'Falha ao conferir extrato e DRE.';
    console.error(JSON.stringify({status:'erro',reason}));
    process.exitCode=1;
  }
}
