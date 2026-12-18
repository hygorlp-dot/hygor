import {timingSafeEqual} from 'node:crypto';
import {runInterDailyReview} from '../server/inter-daily-review.js';

function authorized(header,secret){
  if(typeof header!=='string'||!secret)return false;
  const given=Buffer.from(header),expected=Buffer.from(`Bearer ${secret}`);
  return given.length===expected.length&&timingSafeEqual(given,expected);
}

export function createInterDailyHandler({run=runInterDailyReview,env=process.env}={}){
  return async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if(req.method!=='GET')return res.status(405).json({error:'Método não permitido.'});
    if(!authorized(req.headers.authorization,env.CRON_SECRET))return res.status(401).json({error:'Não autorizado.'});
    try{
      const {start,end}=req.query||{};
      const result=await run({start,end},{env});
      console.info('[INTER_DAILY_REVIEW]',JSON.stringify({status:result.status,range:result.range,
        checked:result.checked,alreadyRegistered:result.alreadyRegistered,new:result.new,blocked:result.blocked,
        created:result.created,dreUnchanged:result.dreUnchanged,attestedByDay:result.attestedByDay}));
      return res.status(result.status==='bloqueado'?409:200).json(result);
    }catch(error){
      const status=[400,409,429,502,503].includes(error?.status)?error.status:503;
      console.warn('[INTER_DAILY_REVIEW]',JSON.stringify({status:'erro',httpStatus:status}));
      return res.status(status).json({error:'A conferência do Banco Inter não pôde ser concluída.'});
    }
  };
}

export default createInterDailyHandler();
