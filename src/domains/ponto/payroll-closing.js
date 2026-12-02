// Fechamento da quinzena da folha (diaristas).
//
// Fechar = congelar o que a Folha calculou e transformar cada líquido em uma
// obrigação financeira (`titulosFolha`), já rateada por obra. O razão
// (financeiro/ledger.js) e a conciliação (conciliacao/mutations.js) já leem
// esse formato; até aqui ninguém o gravava, e todo pagamento de folha caía
// como "pagamento sem título vinculado".
//
// O título é só a obrigação: o custo de mão de obra continua sendo
// reconhecido pelo ponto (payrollCostRecognizedByAttendance no ledger).
import { isCompetenceInClosedPeriod, isDateInClosedPeriod } from "../financeiro/workflows.js";
import { totalLiquidadoFolha } from "../conciliacao/payroll.js";
import { getAtt, getPayrollHolidays, getQ, isEmployeeEmployedOnDate, prIsWeekdayIso } from "./attendance-engine.js";
import { isValidAttendanceStatus } from "./attendance-status.js";
import { remunerationModeOnDate } from "../rh/remuneration-mode.js";
import { hasWaivedDelayDeduction } from "./payroll.js";
import { payrollRowCalculator } from "./payroll-rows.js";
import { resolveHistoricalEmployeeObraId } from "./permissions.js";
import { payrollPayerForWork } from "./payroll-responsibility.js";

export const PAYROLL_CLOSING_COMMAND = Object.freeze({
  PAYROLL_FORTNIGHT_CLOSED:"QUINZENA_FOLHA_FECHADA",
  PAYROLL_FORTNIGHT_REOPENED:"QUINZENA_FOLHA_REABERTA",
  PAYROLL_CERTIFICATE_COMPLEMENTED:"FOLHA_ATESTADO_COMPLEMENTADO",
});

export const PAYROLL_CLOSING_COMMAND_TYPES = new Set(Object.values(PAYROLL_CLOSING_COMMAND));

const fail=reason=>({ok:false,reason});
const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||""));
const toCents=value=>Math.round(Number(value||0)*100);
const versionOf=item=>Number(item?.version||0);

export const payrollPeriodKey=(year,monthIndex,cycle)=>
  `${year}-${String(Number(monthIndex)+1).padStart(2,"0")}-Q${cycle==="1"?"1":"2"}`;
export const isPayrollPeriodKey=value=>/^\d{4}-(0[1-9]|1[0-2])-Q[12]$/.test(String(value||""));

const isCancelled=title=>String(title?.status||"").toLowerCase()==="cancelado";
export const activePayrollTitlesForPeriod=(data={},periodKey="")=>
  (data.titulosFolha||[]).filter(title=>title?.periodKey===periodKey&&!isCancelled(title));

// Distribui o líquido (em centavos) entre as obras na proporção do líquido de
// cada uma, pelo maior resto: a soma do rateio fecha exatamente com o título,
// que é o que o ledger confere (PAYROLL_ALLOCATION_MISMATCH tolera 1 centavo).
export const allocateNetByWork=(netCents,works=[])=>{
  const weights=works.map(work=>Math.max(0,Number(work.netObra||0)));
  const totalWeight=weights.reduce((sum,value)=>sum+value,0);
  if(netCents<=0||!works.length)return [];
  if(totalWeight<=0)return [{...works[0],cents:netCents}];
  const raw=weights.map(weight=>netCents*weight/totalWeight);
  const rows=works.map((work,index)=>({...work,cents:Math.floor(raw[index]),rest:raw[index]-Math.floor(raw[index])}));
  let missing=netCents-rows.reduce((sum,row)=>sum+row.cents,0);
  [...rows].sort((a,b)=>b.rest-a.rest).forEach(row=>{if(missing>0){row.cents+=1;missing-=1;}});
  return rows.filter(row=>row.cents>0).map(({rest,...row})=>row);
};

// rows: linhas calculadas pela Folha (calcRow) SEM filtro de obra.
// payerForWork: devolve quem paga a parcela da obra (payrollPayerForWork).
export const buildPayrollTitles=({
  rows=[],closingId,periodKey,periodoInicio,periodoFim,vencimento,payerForWork=()=>"",
})=>rows.filter(row=>toCents(row.net)>0).map(row=>{
  const netCents=toCents(row.net);
  const rateio=allocateNetByWork(netCents,row.obrasPorDia||[]);
  return {
    id:`${closingId}:${row.id}`,
    closingId,periodKey,
    employeeId:String(row.id),
    funcionarioNome:row.name||row.nome||"",
    documentoFuncionario:row.cpf||"",
    competencia:String(periodoFim||"").slice(0,7),
    periodoInicio,periodoFim,vencimento,
    bruto:toCents(row.gross)/100,
    beneficios:toCents(Number(row.vt||0)+Number(row.vr||0))/100,
    adiantamentos:toCents(row.advances)/100,
    descontos:toCents(row.unionDue)/100,
    liquido:netCents/100,
    rateiosPorObra:rateio.map(work=>({
      obraId:work.obraId||"",obraNome:work.obraName||"",
      valor:work.cents/100,pagador:payerForWork(work.obraId)||"",
    })),
  };
});

// Divergência entre o que foi fechado e o que a Folha calcula agora (ponto,
// adiantamento ou feriado alterados depois do fechamento).
export const payrollClosingDivergences=(titles=[],rows=[])=>{
  const current=new Map(rows.map(row=>[String(row.id),toCents(row.net)]));
  const closed=new Map();
  for(const title of titles){
    const id=String(title.employeeId);
    closed.set(id,(closed.get(id)||0)+toCents(title.liquido));
  }
  const ids=new Set([...current.keys(),...closed.keys()]);
  return [...ids].map(employeeId=>({
    employeeId,fechadoCents:closed.get(employeeId)||0,atualCents:current.get(employeeId)||0,
  })).filter(item=>Math.abs(item.fechadoCents-item.atualCents)>1);
};

// Bloqueios para fechar a quinzena, a partir da conferência que a Folha já faz
// (pendenciasRelatorio: dias sem registro e cadastros sem PIX/obra/diária).
// Devolve a lista de motivos; lista vazia = pode fechar.
export const payrollClosingBlockers=({pendencias=[],rows=[]}={})=>{
  const blockers=[];
  const semRegistro=pendencias.filter(item=>(item.semRegistro||[]).length>0);
  if(semRegistro.length)blockers.push(`${semRegistro.length} ${semRegistro.length===1?"funcionário":"funcionários"} com dia sem registro de ponto.`);
  const semPix=rows.filter(row=>toCents(row.net)>0&&!String(row.pixKey||"").trim());
  if(semPix.length)blockers.push(`${semPix.length} ${semPix.length===1?"funcionário":"funcionários"} com valor a receber e sem chave PIX.`);
  return blockers;
};

export const payrollExpectedDates = (employee, days, holidays, today) =>
  days.filter(date=>date<=today && isEmployeeEmployedOnDate(employee,date)
    && !holidays.includes(date) && remunerationModeOnDate(employee,date)==="daily");

export const payrollMissingDates = (data, employee, expected) =>
  expected.filter(date=>!isValidAttendanceStatus(getAtt(data,employee.id,date)?.status));

export function payrollMissingEmployees(data, days, today) {
  const holidays = [...new Set(days.map(date=>Number(date.slice(0,4))))]
    .flatMap(year=>getPayrollHolidays(data,year));
  const weekdays = days.filter(prIsWeekdayIso);
  return (data.employees||[]).filter(employee=>employee.active!==false
    || (employee.endDate && employee.endDate>=weekdays[0])
    || weekdays.some(date=>{
      const record=getAtt(data,employee.id,date);
      return record?.status || record?.ot || record?.note;
    })).filter(employee=>payrollMissingDates(data,employee,
      payrollExpectedDates(employee,weekdays,holidays,today)).length>0).length;
}

export const payrollClosingCommandObraId=()=>"";

export function delayWaiverBlocker(data,periodKey){
  if(data.quinzenasArquivadas?.[periodKey])return "Restaure o ponto arquivado para alterar os descontos por atraso desta quinzena.";
  const [year,month,cycle]=periodKey.split("-");
  const days=getQ(Number(year),Number(month)-1)[cycle.toLowerCase()];
  if(days.some(date=>isCompetenceInClosedPeriod(data,date.slice(0,7)))){
    return "O desconto por atraso só pode mudar enquanto as competências financeiras da quinzena estiverem abertas.";
  }
  return "";
}

const closeFortnight=(data,command,now)=>{
  const payload=command.payload||{};
  const periodKey=String(payload.periodKey||"");
  const closingId=String(payload.closingId||"").trim();
  const titles=Array.isArray(payload.titles)?payload.titles:[];
  if(!isPayrollPeriodKey(periodKey))return fail("Quinzena inválida para fechamento.");
  if(closingId.length<8)return fail("Fechamento sem identificação.");
  if(activePayrollTitlesForPeriod(data,periodKey).length)return fail("Esta quinzena já está fechada. Reabra antes de fechar de novo.");
  if(!titles.length)return fail("Não há valor a pagar nesta quinzena.");
  if(payload.waiveDelayDeduction!=null&&typeof payload.waiveDelayDeduction!=="boolean")return fail("Opção de desconto por atraso inválida.");
  const waiveDelayDeduction=payload.waiveDelayDeduction===true;
  if(waiveDelayDeduction){
    const blocker=delayWaiverBlocker(data,periodKey);
    if(blocker)return fail(blocker);
    const [year,month,cycle]=periodKey.split("-");
    const days=getQ(Number(year),Number(month)-1)[cycle.toLowerCase()];
    if(titles.some(title=>title?.periodoInicio!==days[0]||title?.periodoFim!==days.at(-1))){
      return fail("O período dos pagamentos precisa corresponder à quinzena sem desconto por atraso.");
    }
  }
  const existingIds=new Set((data.titulosFolha||[]).map(title=>String(title.id)));
  const employees=new Map((data.employees||[]).map(employee=>[String(employee.id),employee]));
  const normalized=[];
  for(const raw of titles){
    const employeeId=String(raw?.employeeId||"");
    const id=`${closingId}:${employeeId}`;
    if(!employees.has(employeeId))return fail("O fechamento contém funcionário inexistente.");
    if(String(raw.id)!==id||existingIds.has(id))return fail("Título de folha duplicado no fechamento.");
    if(raw.periodKey!==periodKey||raw.closingId!==closingId)return fail("Título de folha de outra quinzena.");
    const liquidoCents=toCents(raw.liquido);
    if(liquidoCents<=0)return fail("Título de folha sem valor líquido.");
    const rateio=Array.isArray(raw.rateiosPorObra)?raw.rateiosPorObra:[];
    const rateioCents=rateio.reduce((sum,item)=>sum+toCents(item.valor),0);
    if(!rateio.length||Math.abs(rateioCents-liquidoCents)>1)return fail(`O rateio por obra de ${raw.funcionarioNome||employeeId} não fecha com o líquido.`);
    if(!validDate(raw.vencimento)||!validDate(raw.periodoInicio)||!validDate(raw.periodoFim))return fail("Informe período e vencimento válidos.");
    if(isDateInClosedPeriod(data,raw.vencimento))return fail("O vencimento da folha cai em período financeiro fechado.");
    normalized.push({
      ...raw,id,employeeId,waiveDelayDeduction,status:"em_aberto",liquidacoes:[],valorPago:0,saldo:liquidoCents/100,
      version:1,fechadoFolhaEm:now,fechadoFolhaPorId:String(command.actorId||""),
      fechadoFolhaPor:String(command.actorName||""),
    });
  }
  return {ok:true,entityId:closingId,data:{...data,titulosFolha:[...(data.titulosFolha||[]),...normalized]}};
};

const datesForPeriod = periodKey => {
  if(!isPayrollPeriodKey(periodKey))return [];
  const [year,month,cycle]=periodKey.split("-");
  return getQ(Number(year),Number(month)-1)[cycle.toLowerCase()];
};

function calculateCertificateDifference(data, employee, periodKey, titles, selectedDates, candidates) {
  const period=datesForPeriod(periodKey);
  const days=period.filter(prIsWeekdayIso);
  const holidays=[...new Set(period.map(date=>Number(date.slice(0,4))))].flatMap(year=>getPayrollHolidays(data,year));
  const options={days,diasCiclo:period,holidaysInPeriod:days.filter(date=>holidays.includes(date)),paymentHolidays:holidays,
    waiveDelayDeduction:titles.some(hasWaivedDelayDeduction),q:periodKey.at(-1),unionPeriodKey:periodKey,
    getEmpObraIdOnDate:(person,date)=>resolveHistoricalEmployeeObraId({employee:person,date,
      transferEvents:data.changeLog,obras:data.obras})};
  const previousAttendance={...data.attendance?.[employee.id]};
  for(const date of candidates)previousAttendance[date]={...getAtt(data,employee.id,date),status:"F"};
  const calc=records=>payrollRowCalculator({...data,attendance:{...data.attendance,[employee.id]:records}},options)(employee);
  const before=calc(previousAttendance);
  const after=calc({...previousAttendance,...Object.fromEntries(selectedDates.map(date=>[date,getAtt(data,employee.id,date)]))});
  const booked=titles.filter(title=>String(title.employeeId)===String(employee.id))
    .reduce((sum,title)=>sum+toCents(title.liquido),0);
  const cents=Math.max(0,Math.min(toCents(after.net)-toCents(before.net),toCents(after.net)-booked));
  const previousWorks=new Map(before.obrasPorDia.map(work=>[work.obraId,toCents(work.netObra)]));
  return {cents, row:{...after,net:cents/100,gross:Math.max(0,after.gross-before.gross),
    vt:Math.max(0,after.vt-before.vt),vr:Math.max(0,after.vr-before.vr),advances:0,
    unionDue:Math.max(0,after.unionDue-before.unionDue),
    obrasPorDia:after.obrasPorDia.map(work=>({...work,
      netObra:Math.max(0,toCents(work.netObra)-(previousWorks.get(work.obraId)||0))/100,
    })).filter(work=>work.netObra>0),
  }};
}

function uncreditedCertificateDates(data,employee,period,titles) {
  const closedAt=titles.find(title=>!title.complementoAtestadoDatas)?.fechadoFolhaEm;
  if(!closedAt)return [];
  return period.filter(date=>{
    const record=getAtt(data,employee.id,date);
    return record?.status==="AT"&&record.certificateCorrectionAt>closedAt
      && !titles.some(title=>String(title.employeeId)===String(employee.id)&&title.complementoAtestadoDatas?.includes(date));
  });
}

export function payrollCertificateComplements(data,periodKey,titles) {
  if(!titles.length||data.quinzenasArquivadas?.[periodKey])return [];
  const period=datesForPeriod(periodKey);
  return (data.employees||[]).flatMap(employee=>{
    const pending=uncreditedCertificateDates(data,employee,period,titles);
    if(!pending.length)return [];
    const {cents}=calculateCertificateDifference(data,employee,periodKey,titles,pending,pending);
    return cents>0?[{employeeId:String(employee.id),name:employee.name,dates:pending,value:cents/100}]:[];
  });
}

const complementCertificate=(data,command,now)=>{
  const {periodKey,dates,employeeId}=command.payload||{};
  const period=datesForPeriod(periodKey);
  if(!Array.isArray(dates)||!dates.length||new Set(dates).size!==dates.length||dates.some(date=>!period.includes(date))){
    return fail("Confira as datas dos atestados da quinzena.");
  }
  if(data.quinzenasArquivadas?.[periodKey])return fail("Restaure o ponto arquivado antes de gerar o complemento.");
  const titles=activePayrollTitlesForPeriod(data,periodKey);
  if(!titles.length)return fail("A quinzena precisa estar fechada para gerar um complemento.");
  const origin=titles.find(title=>!title.complementoAtestadoDatas)?.closingId;
  if(!origin)return fail("O fechamento original da quinzena está indisponível.");
  const id=`folha-atestado:${origin}:${employeeId}:${[...dates].sort().join(",")}`;
  if(titles.some(title=>title.id===id))return {ok:true,idempotent:true,data,entityId:id};
  const employee=(data.employees||[]).find(item=>String(item.id)===String(employeeId));
  if(!employee)return fail("Funcionário não encontrado.");
  const pending=uncreditedCertificateDates(data,employee,period,titles);
  if(dates.some(date=>!pending.includes(date)))return fail("Confira as correções de falta para atestado no ponto antes de gerar o complemento.");
  if(!String(employee.pixKey||"").trim())return fail("Cadastre a chave PIX do funcionário antes de gerar o complemento.");
  const {cents,row}=calculateCertificateDifference(data,employee,periodKey,titles,dates,pending);
  if(cents<=0||!row.obrasPorDia.length)return fail("O atestado não tem diferença líquida a pagar.");
  const due=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bahia",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
  if(isDateInClosedPeriod(data,due))return fail("O vencimento do complemento cai em período financeiro fechado.");
  const [title]=buildPayrollTitles({rows:[row],closingId:id,periodKey,periodoInicio:period[0],
    periodoFim:period.at(-1),vencimento:due,payerForWork:obraId=>
      payrollPayerForWork((data.obras||[]).find(work=>work.id===obraId))});
  return {ok:true,entityId:id,data:{...data,titulosFolha:[...(data.titulosFolha||[]),{
    ...title,id,complementoAtestadoDatas:[...dates].sort(),waiveDelayDeduction:titles.some(hasWaivedDelayDeduction),
    status:"em_aberto",liquidacoes:[],valorPago:0,saldo:cents/100,version:1,
    fechadoFolhaEm:now,fechadoFolhaPorId:String(command.actorId||""),fechadoFolhaPor:String(command.actorName||""),
  }]}};
};

const reopenFortnight=(data,command,now)=>{
  const payload=command.payload||{};
  const periodKey=String(payload.periodKey||"");
  const reason=String(payload.reason||"").trim();
  if(!isPayrollPeriodKey(periodKey))return fail("Quinzena inválida para reabertura.");
  if(!reason)return fail("Informe o motivo da reabertura da quinzena.");
  const open=activePayrollTitlesForPeriod(data,periodKey);
  if(!open.length)return fail("Esta quinzena não está fechada.");
  if(open.some(hasWaivedDelayDeduction)){
    const blocker=delayWaiverBlocker(data,periodKey);
    if(blocker)return fail(blocker);
  }
  const expected=payload.expectedVersions||{};
  if(open.some(title=>expected[title.id]!=null&&Number(expected[title.id])!==versionOf(title))){
    return fail("A folha foi alterada por outra pessoa. Atualize a tela.");
  }
  const paid=open.filter(title=>totalLiquidadoFolha(title)>0);
  if(paid.length)return fail(`${paid.length} título(s) desta quinzena já têm pagamento conciliado. Desfaça a conciliação antes de reabrir.`);
  if(open.some(title=>isDateInClosedPeriod(data,title.vencimento)))return fail("O vencimento da folha cai em período financeiro fechado.");
  const ids=new Set(open.map(title=>title.id));
  return {
    ok:true,entityId:periodKey,
    data:{...data,titulosFolha:(data.titulosFolha||[]).map(title=>ids.has(title.id)?{
      ...title,status:"cancelado",motivoCancelamento:reason,canceladoEm:now,
      canceladoPorId:String(command.actorId||""),canceladoPor:String(command.actorName||""),
      version:versionOf(title)+1,
    }:title)},
  };
};

export const applyPayrollClosingCommand=(data={},command={},now=new Date().toISOString())=>{
  if(!PAYROLL_CLOSING_COMMAND_TYPES.has(command.type))return null;
  if(command.type===PAYROLL_CLOSING_COMMAND.PAYROLL_CERTIFICATE_COMPLEMENTED)return complementCertificate(data,command,now);
  return command.type===PAYROLL_CLOSING_COMMAND.PAYROLL_FORTNIGHT_CLOSED
    ? closeFortnight(data,command,now)
    : reopenFortnight(data,command,now);
};
