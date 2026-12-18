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
import { getAtt,getDays,getPayrollHolidays,getHolidayPayRule,getQ,isEmployeeEmployedOnDate,prIsWeekdayIso } from "./attendance-engine.js";
import { hasWaivedDelayDeduction } from "./payroll.js";
import { reviewMonthlyPayslip } from "./clt-payroll-review.js";
import { payrollPayerForWork } from "./payroll-responsibility.js";
import { remunerationModeOnDate } from "../rh/remuneration-mode.js";
import { createLaborCostEngine } from "../financeiro/labor-cost-engine.js";
import { isFinancialDate } from "../financeiro/dates.js";

export const PAYROLL_CLOSING_COMMAND = Object.freeze({
  PAYROLL_FORTNIGHT_CLOSED:"QUINZENA_FOLHA_FECHADA",
  PAYROLL_FORTNIGHT_REOPENED:"QUINZENA_FOLHA_REABERTA",
  CLT_PAYROLL_TITLE_CREATED:"TITULO_FOLHA_CLT_CRIADO",
  CLT_PAYROLL_TITLE_CANCELLED:"TITULO_FOLHA_CLT_CANCELADO",
});

export const PAYROLL_CLOSING_COMMAND_TYPES = new Set(Object.values(PAYROLL_CLOSING_COMMAND));

const fail=reason=>({ok:false,reason});
const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||""));
const toCents=value=>Math.round(Number(value||0)*100);
const versionOf=item=>Number(item?.version||0);
const positiveMoneyCents=value=>{
  if(!["string","number"].includes(typeof value))return null;
  const amount=Number(value),cents=toCents(value);
  return Number.isSafeInteger(cents)&&cents>0&&Math.abs(amount*100-cents)<0.000001?cents:null;
};

export const payrollPeriodKey=(year,monthIndex,cycle)=>
  `${year}-${String(Number(monthIndex)+1).padStart(2,"0")}-Q${cycle==="1"?"1":"2"}`;
export const isPayrollPeriodKey=value=>/^\d{4}-(0[1-9]|1[0-2])-Q[12]$/.test(String(value||""));

const isCancelled=title=>String(title?.status||"").toLowerCase()==="cancelado";
export const activePayrollTitlesForPeriod=(data={},periodKey="")=>
  (data.titulosFolha||[]).filter(title=>title?.periodKey===periodKey&&!isCancelled(title));

export const activeCltPayrollTitle=(data,employeeId,competence)=>
  activePayrollTitlesForPeriod(data,`clt:${competence}`)
    .find(title=>String(title.employeeId)===String(employeeId));

// Distribui o líquido (em centavos) entre as obras na proporção do líquido de
// cada uma, pelo maior resto: a soma do rateio fecha exatamente com o título,
// exigência conferida ao fechar. O razão ainda lê os títulos históricos.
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
  const closed=new Map(titles.map(title=>[String(title.employeeId),toCents(title.liquido)]));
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

export const payrollClosingCommandObraId=()=>"";

const cltLaborCost=createLaborCostEngine({
  getPayrollHolidays,isWeekdayIso:prIsWeekdayIso,isEmployeeEmployedOnDate,getAttendance:getAtt,getHolidayPayRule,
});

function createCltPayrollTitle(data,command,now){
  const {employeeId,competence,id}=command.payload||{};
  const employee=(data.employees||[]).find(item=>String(item.id)===String(employeeId));
  if(!employee||!/^\d{4}-(0[1-9]|1[0-2])$/.test(competence))return fail("Confira funcionário e competência do holerite.");
  if(!command.actorId||command.expectedVersion==null||versionOf(employee)!==Number(command.expectedVersion)){
    return fail("O holerite foi alterado. Atualize e confira o demonstrativo salvo.");
  }
  if(activeCltPayrollTitle(data,employeeId,competence))return fail("Já existe um título ativo para este funcionário e competência.");
  if(typeof id!=="string"||!id.trim()||(data.titulosFolha||[]).some(item=>item.id===id))return fail("Identificação do título inválida ou já utilizada.");
  const saved=employee.cltPayroll?.drafts?.[competence];
  if(saved?.competence!==competence||!saved.rules)return fail("Confirme e salve um demonstrativo válido para esta competência.");
  const {draft,result,errors}=reviewMonthlyPayslip(data,employee,competence);
  if(errors.length)return fail(errors[0]);
  if(!isFinancialDate(draft.paymentDate)||positiveMoneyCents(result.net)===null)return fail("Confira o vencimento e o líquido do holerite.");
  if(isCompetenceInClosedPeriod(data,competence)||isDateInClosedPeriod(data,draft.paymentDate)){
    return fail("A competência ou a data de vencimento da folha está em período financeiro fechado.");
  }
  const [year,month]=competence.split("-").map(Number),days=getDays(year,month-1);
  const laborDays=days.filter(date=>remunerationModeOnDate(employee,date)==="clt");
  const costs=cltLaborCost.calculateCurrentCostsByWork({...data,employees:[{...employee,monthlySalary:draft.salary}]},laborDays);
  if(!costs.length)return fail("Não foi possível apurar a lotação do funcionário nesta competência.");
  const works=costs.map(cost=>({
    obraId:cost.obraId,netObra:cost.laborCost-cost.chargesCost,
    obraName:(data.obras||[]).find(work=>String(work.id)===cost.obraId)?.name||"",
  }));
  const advances=result.rows.find(row=>row.code==="210")?.amount||0;
  const [title]=buildPayrollTitles({
    rows:[{id:employee.id,name:employee.name,gross:result.gross,net:result.net,advances,
      unionDue:(toCents(result.deductions)-toCents(advances))/100,obrasPorDia:works}],
    closingId:id,periodKey:`clt:${competence}`,periodoInicio:days[0],periodoFim:days.at(-1),vencimento:draft.paymentDate,
    payerForWork:workId=>payrollPayerForWork((data.obras||[]).find(work=>String(work.id)===workId)),
  });
  const record={...title,id,origem:"holerite_clt",holeriteAtualizadoEm:draft.updatedAt||"",
    adiantamentoIds:[...new Set(draft.advanceIds||[])],status:"em_aberto",liquidacoes:[],valorPago:0,saldo:title.liquido,
    version:1,fechadoFolhaEm:now,fechadoFolhaPorId:String(command.actorId),fechadoFolhaPor:String(command.actorName||"")};
  return {ok:true,entityId:id,data:{...data,titulosFolha:[...(data.titulosFolha||[]),record]}};
}

function cancelCltPayrollTitle(data,command,now){
  const {id,reason}=command.payload||{};
  const title=(data.titulosFolha||[]).find(item=>item.id===id&&item.origem==="holerite_clt"&&!isCancelled(item));
  if(!title||!command.actorId||command.expectedVersion==null||versionOf(title)!==Number(command.expectedVersion)){
    return fail("O título já mudou. Atualize a folha antes de cancelar.");
  }
  const motivoCancelamento=String(reason||"").trim();
  if(!motivoCancelamento)return fail("Informe o motivo do cancelamento do título.");
  if(totalLiquidadoFolha(title)>0)return fail("Desfaça a conciliação da folha antes de cancelar o título.");
  if(isCompetenceInClosedPeriod(data,title.competencia)||isDateInClosedPeriod(data,title.vencimento)){
    return fail("A competência ou a data de vencimento da folha está em período financeiro fechado.");
  }
  const cancelled={...title,status:"cancelado",motivoCancelamento,canceladoEm:now,
    canceladoPorId:String(command.actorId),canceladoPor:String(command.actorName||""),version:versionOf(title)+1};
  return {ok:true,entityId:id,data:{...data,titulosFolha:data.titulosFolha.map(item=>item.id===id?cancelled:item)}};
}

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
    const liquidoCents=positiveMoneyCents(raw.liquido);
    if(liquidoCents===null)return fail("O líquido do título precisa ser positivo e expresso em centavos.");
    const rateio=Array.isArray(raw.rateiosPorObra)?raw.rateiosPorObra:[];
    const valoresRateados=rateio.map(item=>positiveMoneyCents(item?.valor));
    if(valoresRateados.some(value=>value===null))return fail("O rateio por obra exige valores positivos e expressos em centavos.");
    const rateioCents=valoresRateados.reduce((sum,value)=>sum+value,0);
    if(rateioCents!==liquidoCents)return fail(`O rateio por obra de ${raw.funcionarioNome||employeeId} não fecha com o líquido.`);
    if(!validDate(raw.vencimento)||!validDate(raw.periodoInicio)||!validDate(raw.periodoFim))return fail("Informe período e vencimento válidos.");
    if(isDateInClosedPeriod(data,raw.vencimento))return fail("O vencimento da folha cai em período financeiro fechado.");
    existingIds.add(id);
    normalized.push({
      ...raw,id,employeeId,waiveDelayDeduction,status:"em_aberto",liquidacoes:[],valorPago:0,saldo:liquidoCents/100,
      version:1,fechadoFolhaEm:now,fechadoFolhaPorId:String(command.actorId||""),
      fechadoFolhaPor:String(command.actorName||""),
    });
  }
  return {ok:true,entityId:closingId,data:{...data,titulosFolha:[...(data.titulosFolha||[]),...normalized]}};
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
  if(command.type===PAYROLL_CLOSING_COMMAND.CLT_PAYROLL_TITLE_CREATED)return createCltPayrollTitle(data,command,now);
  if(command.type===PAYROLL_CLOSING_COMMAND.CLT_PAYROLL_TITLE_CANCELLED)return cancelCltPayrollTitle(data,command,now);
  return command.type===PAYROLL_CLOSING_COMMAND.PAYROLL_FORTNIGHT_CLOSED
    ? closeFortnight(data,command,now)
    : reopenFortnight(data,command,now);
};
