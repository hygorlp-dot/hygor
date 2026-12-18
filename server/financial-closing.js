import {createMonthlyClosingSnapshot} from "../src/domains/financeiro/workflows.js";
import {monthlyClosingControls} from "../src/domains/financeiro/monthly-closing-controls.js";
import {verifiedOfxEvidence} from "./dre-ofx-evidence.js";
import {buildMonthlyClosingLedger} from "./dre-projection.js";

const iso=value=>String(value||"").slice(0,10);
const controlsFor=(data,period,exception)=>monthlyClosingControls(
  {...data,dreOfxEvidence:verifiedOfxEvidence(data)},
  {start:period.startsOn,end:period.endsOn},exception,
);

export const monthlyClosingPeriodFromCommand=command=>{
  const payload=command?.payload||{};
  const startsOn=iso(payload.startsOn);
  const endsOn=iso(payload.endsOn);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(startsOn)||!/^\d{4}-\d{2}-\d{2}$/.test(endsOn)){
    return{ok:false,error:"Informe início e fim válidos para a competência."};
  }
  const competencia=startsOn.slice(0,7);
  if(startsOn!==`${competencia}-01`||!/-(0[1-9]|1[0-2])$/.test(competencia)){
    return{ok:false,error:"O fechamento contábil deve começar no primeiro dia da competência."};
  }
  const [year,month]=competencia.split("-").map(Number);
  const expectedEnd=new Date(year,month,0).toISOString().slice(0,10);
  if(endsOn!==expectedEnd){
    return{ok:false,error:"O fechamento contábil deve terminar no último dia da competência."};
  }
  return{ok:true,competencia,startsOn,endsOn};
};

export const canReopenMonthlyClosing = actor => actor?.role==="financeiro" && !actor.obraId && actor.active!==false;

export function prepareMonthlyClosingRevision(data, { closingId, reason }, actor, now = new Date().toISOString()) {
  if (!canReopenMonthlyClosing(actor)) return {ok:false,status:403,error:"A reabertura exige um perfil Financeiro sem restrição de obra."};
  if (typeof reason!=="string" || reason.trim().length<15 || reason.length>1000) {
    return {ok:false,status:400,error:"Informe o motivo da revisão, com 15 a 1.000 caracteres."};
  }
  const records=data.fechamentosFinanceiros||[];
  const closing=records.find(item=>item.id===closingId && item.status==="fechado");
  if (!closing?.snapshot?.canonicalDre?.payload) {
    return {ok:false,status:409,error:"O fechamento mudou ou não possui uma versão auditável. Atualize a consulta."};
  }
  const period=monthlyClosingPeriodFromCommand({payload:{startsOn:closing.dataInicio,endsOn:closing.dataFim}});
  if (!period.ok || closing.competencia!==period.competencia) {
    return {ok:false,status:409,error:"As datas do fechamento não conferem com a competência. Confira a origem."};
  }
  const revision={authorId:String(actor.id),author:actor.nome||actor.email||"Financeiro",date:now,reason:reason.trim()};
  const reopened={...closing,status:"reaberto",revision};
  return {ok:true,period,closing:reopened,data:{...data,
    fechamentosFinanceiros:records.map(item=>item===closing?reopened:item),
  }};
}

export const previewMonthlyFinancialClosing=({
  data={},
  command={},
  actor={},
  supplementalEvents=[],
  canonicalDreSnapshot=null,
  requireCanonicalDre=false,
  now=new Date().toISOString(),
}={})=>{
  if(command?.type!=="CLOSE_ACCOUNTING_PERIOD")return null;
  const period=monthlyClosingPeriodFromCommand(command);
  if(!period.ok)return period;

  const existing=(data?.fechamentosFinanceiros||[])
    .find(item=>String(item?.competencia||"")===period.competencia&&item?.status==="fechado");
  if(existing){
    return{
      ok:true,alreadyClosed:true,period,closing:existing,
      conference:existing.conference||{checks:[]},
    };
  }
  if(requireCanonicalDre&&!canonicalDreSnapshot){
    return{ok:false,error:"A projeção canônica do DRE é obrigatória para a prévia.",period};
  }

  const prepared=createMonthlyClosingSnapshot(data,{
    competencia:period.competencia,
    actor,
    closedAt:now,
    closingLedger:buildMonthlyClosingLedger(data,period.competencia,supplementalEvents),
    canonicalDreSnapshot,
  });
  if(!prepared.ok)return{...prepared,period};

  const controls=controlsFor(data,period);
  return{
    ok:true,alreadyClosed:false,period,
    closing:{
      ...prepared.closing,
      idempotencyKey:"",
      canonicalCommand:"CLOSE_ACCOUNTING_PERIOD",
    },
    conference:prepared.closing.conference,
    controls:{ok:controls.ok,blockers:controls.blockers,documentExceptionRequired:controls.exceptions.length>0},
  };
};

export const prepareMonthlyFinancialClosing=({
  data={},
  command={},
  actor={},
  supplementalEvents=[],
  canonicalDreSnapshot=null,
  requireCanonicalDre=false,
  now=new Date().toISOString(),
}={})=>{
  if(command?.type!=="CLOSE_ACCOUNTING_PERIOD")return null;
  const period=monthlyClosingPeriodFromCommand(command);
  if(!period.ok)return period;

  const records=data?.fechamentosFinanceiros||[];
  if(records.some(item=>item.competencia===period.competencia&&item.status==="reaberto"
    &&item.idempotencyKey&&item.idempotencyKey===command.idempotencyKey)){
    return {ok:false,staleAttempt:true,error:"Esta tentativa pertence à versão anterior. Atualize a competência antes de fechar novamente.",period};
  }
  const existing=records
    .find(item=>String(item?.competencia||"")===period.competencia&&item?.status==="fechado");
  if(existing){
    if(String(existing.idempotencyKey||"")===String(command.idempotencyKey||"")){
      return{ok:true,idempotent:true,period,closing:existing,data};
    }
    return{ok:false,error:"A competência já possui fechamento auditável registrado.",period};
  }
  if(requireCanonicalDre&&!canonicalDreSnapshot){
    return{ok:false,error:"A projeção canônica do DRE é obrigatória para o fechamento.",period};
  }

  const prepared=createMonthlyClosingSnapshot(data,{
    competencia:period.competencia,
    actor,
    closedAt:now,
    closingLedger:buildMonthlyClosingLedger(data,period.competencia,supplementalEvents),
    canonicalDreSnapshot,
  });
  if(!prepared.ok)return{...prepared,period};

  const controls=controlsFor(data,period,command.payload?.documentException);
  if(!controls.ok)return {
    ok:false,period,conference:prepared.closing.conference,
    error:controls.blockers[0]?.reason||"Confira os documentos ou registre a justificativa das exceções documentais.",
  };
  const prior=records.filter(item=>item.competencia===period.competencia&&item.status==="reaberto"&&item.revision)
    .sort((a,b)=>b.revision.date.localeCompare(a.revision.date))[0];
  const closing={
    ...prepared.closing,
    ...(records.some(item=>item.id===prepared.closing.id)?{
      id:`${prepared.closing.id}-${command.idempotencyKey}`,
    }:{}),
    ...(prior?{revisesClosingId:prior.id}:{}),
    idempotencyKey:String(command.idempotencyKey||""),
    canonicalCommand:"CLOSE_ACCOUNTING_PERIOD",
    ...(controls.approval?{documentException:{
      ...controls.approval,approvedById:String(actor.id||""),approvedBy:String(actor.nome||""),approvedAt:now,
    }}:{}),
  };
  return{
    ok:true,
    idempotent:false,
    period,
    closing,
    data:{
      ...data,
      fechamentosFinanceiros:[...records,closing],
    },
  };
};
