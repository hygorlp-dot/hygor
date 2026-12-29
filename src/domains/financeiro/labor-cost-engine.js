import { calculateAttendanceDayCost, waivedDelayDeductionDates } from "../ponto/payroll.js";
import { resolveEmployeeAttendanceObraId, resolveHolidayObraId } from "../ponto/permissions.js";
import { remunerationModeOnDate } from "../rh/remuneration-mode.js";
import { laborChargeFactor } from "./labor-charges.js";

const requiredFunction = (value, name) => {
  if (typeof value !== "function") {
    throw new TypeError(`Motor de mão de obra requer ${name}.`);
  }
  return value;
};

// Traduz o domínio operacional de Ponto em custo de competência. As regras de
// calendário continuam injetadas porque pertencem ao contexto de RH; o motor
// financeiro recebe somente os resultados necessários e não conhece a UI.
export const createLaborCostEngine = ({
  getPayrollHolidays,
  isWeekdayIso,
  isEmployeeEmployedOnDate,
  getAttendance,
  getHolidayPayRule,
} = {}) => {
  const holidaysForYear = requiredFunction(getPayrollHolidays, "getPayrollHolidays");
  const weekday = requiredFunction(isWeekdayIso, "isWeekdayIso");
  const employedOnDate = requiredFunction(isEmployeeEmployedOnDate, "isEmployeeEmployedOnDate");
  const attendanceForDate = requiredFunction(getAttendance, "getAttendance");
  const holidayPayRule = requiredFunction(getHolidayPayRule, "getHolidayPayRule");

  let cachedData = null;
  let cache = new Map();

  // Uma passada por funcionário/dia distribui o custo de TODAS as obras do
  // período (antes: a lista inteira era refeita para cada obra - 20 obras =
  // 20 passadas). O resultado fica em cache por período enquanto o objeto
  // `data` for o mesmo (o dataset é imutável entre renders/requisições).
  let periodCache = new WeakMap();
  const archivedCltIndexCache=new WeakMap();
  const archivedCltIndex=data=>{
    if(!data||typeof data!=="object")return new Map();
    const cached=archivedCltIndexCache.get(data);
    if(cached)return cached;
    const index=new Map();
    for(const archive of Object.values(data?.archivedLaborCosts||{})){
      for(const [date,employees] of Object.entries(archive?.cltAllocationByDate||{})){
        for(const [employeeId,allocation] of Object.entries(employees||{})){
          index.set(`${employeeId}|${date}`,allocation);
        }
      }
    }
    archivedCltIndexCache.set(data,index);
    return index;
  };
  const archivedCltAllocation=(data,employeeId,date)=>
    archivedCltIndex(data).get(`${String(employeeId||"")}|${date}`)||null;
  const statusOf=record=>(typeof record==="string"?record:record?.status)||"";
  const previousIso=value=>{
    const [year,month,day]=String(value||"").split("-").map(Number);
    if(!year||!month||!day)return "";
    const date=new Date(Date.UTC(year,month-1,day-1));
    return date.toISOString().slice(0,10);
  };
  const salaryHolidayObraId=(data,employee,date)=>{
    let cursor=date;
    for(let index=0;index<31;index+=1){
      cursor=previousIso(cursor);
      if(!cursor)break;
      const archived=archivedCltAllocation(data,employee?.id,cursor);
      if(archived&&["P","M"].includes(statusOf(archived))){
        return String(archived.obraId||"");
      }
      const live=attendanceForDate(data,employee?.id,cursor);
      if(["P","M"].includes(statusOf(live))){
        return resolveEmployeeAttendanceObraId({data,employee,date:cursor,record:live});
      }
    }
    return resolveHolidayObraId({data,employee,holidayIso:date});
  };

  const costsByWorkForPeriod = (data, days = []) => {
    const key = `${days[0] || ""}|${days[days.length - 1] || ""}|${days.length}`;
    const cacheable = data !== null && typeof data === "object";
    let byPeriod = cacheable ? periodCache.get(data) : null;
    if (!byPeriod) { byPeriod = new Map(); if (cacheable) periodCache.set(data, byPeriod); }
    const cached = byPeriod.get(key);
    if (cached) return cached;

    // Feriados de todos os anos que o período toca: a 2ª quinzena de dezembro
    // (21/12 a 05/01) inclui o feriado de 01/01 do ano seguinte.
    const holidays = [...new Set(days.map(date => date.slice(0, 4)))].flatMap(year => holidaysForYear(data, Number(year)));
    const holidaysInPeriod = days.filter(date =>
      holidays.includes(date) && weekday(date));
    const holidaySet = new Set(holidaysInPeriod);
    const byWork = new Map();
    const bucket = obraId => {
      let item = byWork.get(obraId);
      if (!item) { item = { laborCost:0, benefitCost:0, chargesCost:0, roles:new Map(), people:new Map() }; byWork.set(obraId, item); }
      return item;
    };
    const roleBucket=(item,employee,date)=>{
      const role=String(archivedCltAllocation(data,employee.id,date)?.role||attendanceForDate(data,employee.id,date)?.role||employee.role||'Função não informada').trim().normalize('NFC').toLocaleLowerCase('pt-BR')||'função não informada';
      if(!item.roles.has(role))item.roles.set(role,{role,laborCost:0,benefitCost:0,source:'Ponto / cadastro'});
      return item.roles.get(role);
    };
    const addBenefits=(item,employee,date,amount)=>{item.benefitCost+=amount;roleBucket(item,employee,date).benefitCost+=amount;};

    // Encargos e provisões (labor-charges.js) entram no custo de mão de obra
    // da competência: CLT pelo fator de encargos, diarista pelo percentual
    // configurado (0 por padrão). VT/VR não são base de encargo.
    const factorByMode = { clt:laborChargeFactor("clt", data?.config), daily:laborChargeFactor("daily", data?.config), mei:laborChargeFactor("mei", data?.config) };
    const addLabor = (item, employee, date, amount) => {
      const charges = amount * (factorByMode[remunerationModeOnDate(employee, date)] || 0);
      item.laborCost += amount + charges;
      item.chargesCost += charges;
      item.people.set(employee.id, (item.people.get(employee.id) || 0) + amount + charges);
      roleBucket(item,employee,date).laborCost+=amount+charges;
    };
    // CLT com salário mensal no cadastro (decisão do dono, 28/10/2026): o
    // custo é o salário, não a diária × presença. Cada dia útil do mês (com
    // feriado) recebe salário ÷ dias úteis do mês e vai para a obra do dia
    // (a do ponto, ou a lotação); assim o mês fecha no salário e o rateio
    // entre obras segue os dias apontados. Falta não reduz: o desconto é
    // tratado no holerite. Sem salário cadastrado, vale a diária como antes.
    const diasUteisNoMes = new Map();
    const diasUteisDoMes = date => {
      const mes = date.slice(0, 7);
      if (!diasUteisNoMes.has(mes)) {
        const ultimo = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
        let total = 0;
        for (let dia = 1; dia <= ultimo; dia += 1) if (weekday(`${mes}-${String(dia).padStart(2, "0")}`)) total += 1;
        diasUteisNoMes.set(mes, total || 1);
      }
      return diasUteisNoMes.get(mes);
    };
    // MEI (29/10/2026): valor fixo mensal do contrato, rateado da mesma forma
    // pelos dias úteis e pela obra do dia (lotação, já que MEI não bate ponto).
    const salarioMensal = (employee, date) => {
      const mode = remunerationModeOnDate(employee, date);
      if (mode === "clt") return Math.max(0, Number(employee?.monthlySalary || 0));
      if (mode === "mei") return Math.max(0, Number(employee?.meiMonthlyValue || 0));
      return 0;
    };

    const datesWithoutDelayDeduction = waivedDelayDeductionDates(data?.titulosFolha, days);
    (data?.employees || []).forEach(employee => {
      days.forEach(date => {
        const salario = salarioMensal(employee, date);
        if (salario > 0) {
          if (!weekday(date) || !employedOnDate(employee, date, data)) return;
          const feriado = holidaySet.has(date);
          const archived=archivedCltAllocation(data,employee.id,date);
          const obraId = feriado
            ? salaryHolidayObraId(data,employee,date)
            : String(archived?.obraId||resolveEmployeeAttendanceObraId({ data, employee, date }));
          const item = bucket(obraId);
          addLabor(item, employee, date, salario / diasUteisDoMes(date));
          if (!feriado&&!archived&&remunerationModeOnDate(employee, date) !== "mei") {
            const record = attendanceForDate(data, employee.id, date);
            addBenefits(item,employee,date,calculateAttendanceDayCost({ employee, record, config:data?.config }).benefitCost);
          }
          return;
        }
        if (holidaySet.has(date)) return;
        if (!employedOnDate(employee, date, data)) return;
        const record = attendanceForDate(data, employee.id, date);
        const cost = calculateAttendanceDayCost({
          employee,
          record,
          config:data?.config,
          waiveDelayDeduction:datesWithoutDelayDeduction.has(date) && remunerationModeOnDate(employee,date)==="daily",
        });
        if (!cost.laborCost && !cost.benefitCost) return;
        const item = bucket(resolveEmployeeAttendanceObraId({ data, employee, date }));
        addLabor(item, employee, date, cost.laborCost);
        addBenefits(item,employee,date,cost.benefitCost);
      });

      // Feriado: paga a obra do último dia trabalhado antes dele.
      holidaysInPeriod.forEach(date => {
        if (!employedOnDate(employee, date, data)) return;
        if (salarioMensal(employee, date) > 0) return; // já coberto pelo salário
        const amount = Number(holidayPayRule(data, employee, date, holidays).amount || 0);
        if (!amount) return;
        addLabor(bucket(resolveHolidayObraId({ data, employee, holidayIso:date })), employee, date, amount);
      });
    });

    byPeriod.set(key, byWork);
    return byWork;
  };

  const calculateCurrentCost = (data, obraId, days = [], {includeRoles=false}={}) => {
    const item = costsByWorkForPeriod(data, days).get(String(obraId ?? "")) || { laborCost:0, benefitCost:0, chargesCost:0 };
    return { laborCost:item.laborCost, benefitCost:item.benefitCost, chargesCost:item.chargesCost, totalCost:item.laborCost + item.benefitCost,...(includeRoles?{roleCosts:[...(item.roles?.values()||[])]}: {}) };
  };

  const calculateWorkLaborCost = (data, obraId, days = [], {includeRoles=false}={}) => {
    if (cachedData !== data) {
      cachedData = data;
      cache = new Map();
    }
    const key = `${obraId}|${days[0] || ""}|${days[days.length - 1] || ""}|${days.length}|${includeRoles}`;
    const cached = cache.get(key);
    if (cached) return cached;

    const current = calculateCurrentCost(data, obraId, days,{includeRoles});
    const selectedDates = new Set(days);
    let archivedLabor = 0;
    let archivedBenefits = 0;
    Object.values(data?.archivedLaborCosts || {}).forEach(archive => {
      Object.entries(archive?.byDate || {}).forEach(([date, works]) => {
        if (!selectedDates.has(date)) return;
        const cost = works?.[obraId];
        archivedLabor += Number(cost?.laborCost || 0);
        archivedBenefits += Number(cost?.benefitCost || 0);
      });
    });

    const result = {
      chargesCost:current.chargesCost,
      laborCost:current.laborCost + archivedLabor,
      benefitCost:current.benefitCost + archivedBenefits,
      totalCost:current.totalCost + archivedLabor + archivedBenefits,
      ...(includeRoles?{roleCosts:[...current.roleCosts,...(archivedLabor||archivedBenefits?[{role:'Histórico sem função',laborCost:archivedLabor,benefitCost:archivedBenefits,source:'Arquivo sem discriminação por função'}]:[])]}:{}),
    };
    cache.set(key, result);
    return result;
  };

  return {
    calculateCurrentCostsByWork:(data,days=[])=>[...costsByWorkForPeriod(data,days)].map(([obraId,item])=>({obraId,laborCost:item.laborCost,benefitCost:item.benefitCost,chargesCost:item.chargesCost,totalCost:item.laborCost+item.benefitCost})),
    calculateCurrentCost,
    calculateWorkLaborCost,
    // Mesmo custo (com encargos e provisões, sem VT/VR) aberto por pessoa.
    // Não inclui custo arquivado, que não guarda o nome de quem trabalhou.
    calculateLaborCostByEmployee:(data,days=[],obraId="")=>{
      const total=new Map();
      for(const [id,item] of costsByWorkForPeriod(data,days)){
        if(obraId&&id!==String(obraId))continue;
        for(const [employeeId,cost] of item.people)total.set(employeeId,(total.get(employeeId)||0)+cost);
      }
      return total;
    },
  };
};
