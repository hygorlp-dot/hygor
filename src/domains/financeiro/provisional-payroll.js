import {getAtt,getPayrollHolidays,getPayrollPaymentCalendar,getQ,prIsWeekdayIso} from '../ponto/attendance-engine.js';
import {activePayrollTitlesForPeriod,buildPayrollTitles,payrollPeriodKey} from '../ponto/payroll-closing.js';
import {payrollRowCalculator} from '../ponto/payroll-rows.js';
import {resolveHistoricalEmployeeObraId} from '../ponto/permissions.js';
import {buildUnionDuePeriodKey} from '../ponto/union-dues.js';

export function provisionalPayroll(data, asOf) {
  const [year,month]=asOf.split('-').map(Number);
  const works=data.obras||[];
  const rows=[];
  // A segunda quinzena cruza o mês. Inclua também as quinzenas do
  // mês anterior ainda abertas, preservando o vencimento original.
  for(const offset of [-1,0]){
    const date=new Date(Date.UTC(year,month-1+offset,15));
    const y=date.getUTCFullYear(),m=date.getUTCMonth();
    const {q1,q2}=getQ(y,m);
    for(const [q,daysInCycle] of [['1',q1],['2',q2]]){
      const periodKey=payrollPeriodKey(y,m,q);
      if(daysInCycle[0]>asOf||data.quinzenasArquivadas?.[periodKey]||activePayrollTitlesForPeriod(data,periodKey).length)continue;
      const days=daysInCycle.filter(day=>day<=asOf&&prIsWeekdayIso(day));
      const paymentHolidays=[...new Set(daysInCycle.map(day=>Number(day.slice(0,4))))].flatMap(y=>getPayrollHolidays(data,y));
      const calculator=payrollRowCalculator({...data,obras:works},{
        days,diasCiclo:daysInCycle,holidaysInPeriod:days.filter(day=>paymentHolidays.includes(day)),
        paymentHolidays,waiveDelayDeduction:false,q,unionPeriodKey:buildUnionDuePeriodKey(y,m,q),
        getEmpObraIdOnDate:(employee,date)=>resolveHistoricalEmployeeObraId({employee,date,transferEvents:data.changeLog||[],obras:works}),
      });
      const dueDate=getPayrollPaymentCalendar(y,m,q,data).paymentDate;
      const allocations=new Map();
      const titles=buildPayrollTitles({rows:(data.employees||[]).filter(employee=>days.some(day=>getAtt(data,employee.id,day)?.status)).map(calculator),
        closingId:periodKey,periodKey,periodoInicio:daysInCycle[0],periodoFim:daysInCycle.at(-1),vencimento:dueDate});
      for(const title of titles){
        for(const allocation of title.rateiosPorObra){
          const id=allocation.obraId;
          allocations.set(id,(allocations.get(id)||0)+Math.round(allocation.valor*100));
        }
      }
      for(const [obraId,amountCents] of allocations){
        const sourceId=periodKey+'|'+obraId;
        rows.push({id:'folha_provisoria|'+sourceId,sourceType:'folha_provisoria',sourceId,
          description:'Folha provisória · '+periodKey,obraId,obra:works.find(work=>work.id===obraId)?.name||'Sem obra identificada',
          dueDate,amountCents,metadata:{provisional:true}});
      }
    }
  }
  return rows;
}
