import {getAtt,getHolidayPayRule,isEmployeeEmployedOnDate} from "./attendance-engine.js";
import {calculateAttendanceDayCost} from "./payroll.js";
import {ATTENDANCE_STATUS,isLeaveStatus} from "./attendance-status.js";
import {resolveHolidayObraId} from "./permissions.js";
import {allocateAdvancesByWork} from "./advance-allocation.js";
import {allocateUnionDueByWork,calculatePayrollSettlement,calculateUnionDue,UNION_DUE_GROUP} from "./union-dues.js";
import {advanceDeductionForPeriod} from "../rh/advance-commands.js";
import {remunerationModeOnDate} from "../rh/remuneration-mode.js";
import {meiFortnightAllocation} from "./mei-payroll.js";

export function payrollRowCalculator(data,{days,diasCiclo,holidaysInPeriod,paymentHolidays,waiveDelayDeduction,q,unionPeriodKey,getEmpObraIdOnDate}){
  return employee => {
    let gross = 0;
    let presentes = 0;
    let meiodia = 0;
    let faltas = 0;
    let semRegistro = 0;
    let afastamentos = 0;
    let ot = 0;
    let overtimePay = 0;
    let vt = 0;
    let vr = 0;
    // Mapa por obra efetivamente registrada no ponto. Alem dos dias, guarda
    // os valores que podem ser atribuidos com seguranca a cada canteiro.
    const obrasPorDia = {};

    const addToObra = (obraId, tipo, valores = {}) => {
      const chave = obraId || "__sem_obra__";
      if (!obrasPorDia[chave]) obrasPorDia[chave] = {
        obraId: obraId || "", presentes: 0, meiodia: 0, faltas: 0,
        semRegistro: 0, afastamentos: 0, feriadosPagos: 0, feriadosPerdidos: 0,
        valorDias: 0, valorFeriados: 0, overtimePay:0, vt: 0, vr: 0, ot: 0,
        valorTrabalho:0, atestados:[], valorAtestados:0, valorOutrosAfastamentos:0, diasMei:0, valorMei:0,
      };
      const o = obrasPorDia[chave];
      if (tipo === "P") o.presentes++;
      else if (tipo === "M") o.meiodia++;
      else if (tipo === "F") o.faltas++;
      else if (tipo === "S") o.semRegistro++;
      else if (tipo === "L") o.afastamentos++;
      else if (tipo === "HP") o.feriadosPagos++;
      else if (tipo === "HD") o.feriadosPerdidos++;
      if (tipo === "P" || tipo === "M") o.valorTrabalho += valores.valorDias;
      if (tipo === "L") {
        if (valores.atestado) {
          o.atestados.push(valores.atestado);
          o.valorAtestados += valores.valorDias;
        } else {
          o.valorOutrosAfastamentos += valores.valorDias;
        }
      }
      if (tipo === "MEI") {
        o.diasMei += valores.diasMei;
        o.valorMei += valores.valorDias;
      }
      o.valorDias += Number(valores.valorDias || 0);
      o.valorFeriados += Number(valores.valorFeriados || 0);
      o.overtimePay += Number(valores.overtimePay || 0);
      o.vt += Number(valores.vt || 0);
      o.vr += Number(valores.vr || 0);
      o.ot += Number(valores.ot || 0);
    };

    days.forEach(d => {
      if (!isEmployeeEmployedOnDate(employee, d, data)) return;
      if (remunerationModeOnDate(employee,d)!=="daily") return;
      if (holidaysInPeriod.includes(d)) return;

      const a = getAtt(data, employee.id, d);
      const st = a?.status;
      const extra = Number(a?.ot || 0);
      // Registro novo: usa a obra carimbada no proprio ponto. Registro antigo:
      // reconstrucao por lotacao/transferencia preserva o historico.
      const obraId = a?.obraId || getEmpObraIdOnDate(employee, d);

      if (st === "P") {
        const custo=calculateAttendanceDayCost({employee,record:a,config:data.config,waiveDelayDeduction});
        gross += custo.laborCost;
        overtimePay += custo.overtimePay;
        presentes++;
        ot += extra;
        vt += Number(employee.vtDaily || 0);
        vr += Number(employee.vrDaily || 0);
        addToObra(obraId, "P", { valorDias:custo.basePay-custo.delayDeduction, overtimePay:custo.overtimePay,
          vt:Number(employee.vtDaily||0), vr:Number(employee.vrDaily||0), ot:extra });
      } else if (st === "M") {
        const custo=calculateAttendanceDayCost({employee,record:a,config:data.config,waiveDelayDeduction});
        gross += custo.laborCost;
        overtimePay += custo.overtimePay;
        meiodia++;
        ot += extra;
        vt += Number(employee.vtDaily || 0) * 0.5;
        vr += Number(employee.vrDaily || 0) * 0.5;
        addToObra(obraId, "M", { valorDias:custo.basePay-custo.delayDeduction, overtimePay:custo.overtimePay,
          vt:Number(employee.vtDaily||0)*0.5, vr:Number(employee.vrDaily||0)*0.5, ot:extra });
      } else if (st === "F") {
        faltas++;
        addToObra(obraId, "F");
      } else if (isLeaveStatus(st)) {
        // Férias/atestado/folga: paga a diária pelo fator do afastamento,
        // sem VT/VR e sem hora extra (calculateAttendanceDayCost).
        const custo=calculateAttendanceDayCost({employee,record:a,config:data.config});
        gross += custo.laborCost;
        afastamentos++;
        addToObra(obraId, "L", { valorDias:custo.laborCost, atestado:st===ATTENDANCE_STATUS.MEDICAL_LEAVE?d:null });
      } else {
        semRegistro++;
        addToObra(obraId, "S");
      }
    });

    // MEI: metade do valor mensal por quinzena, rateada pela lotação de cada dia.
    const mei=meiFortnightAllocation({employee,cycleDays:diasCiclo,isEmployed:(person,date)=>isEmployeeEmployedOnDate(person,date,data),obraOf:getEmpObraIdOnDate});
    mei.byObra.forEach(item=>addToObra(item.obraId,"MEI",{valorDias:item.amount,diasMei:item.days}));
    gross += mei.total;

    const employeeHolidays = holidaysInPeriod.filter(h => isEmployeeEmployedOnDate(employee, h, data)&&remunerationModeOnDate(employee,h)==="daily");
    const holidayRules = employeeHolidays.map(h => getHolidayPayRule(data, employee, h, paymentHolidays));
    const feriadosPagos = holidayRules.filter(h => !h.losesHoliday).length;
    const feriadosPerdidos = holidayRules.filter(h => h.losesHoliday).length;
    const holidayPay = holidayRules.reduce((s, h) => s + h.amount, 0);
    gross += holidayPay;
    holidayRules.forEach(h => {
      // Feriado é pago pela obra do último dia trabalhado antes dele.
      const obraId = resolveHolidayObraId({ data, employee, holidayIso: h.holidayIso });
      addToObra(obraId, h.losesHoliday ? "HD" : "HP", {
        valorFeriados: Number(h.amount || 0),
      });
    });

    const periIni = diasCiclo.length > 0 ? diasCiclo[0] : "";
    const periFim = diasCiclo.length > 0 ? diasCiclo[diasCiclo.length - 1] : "";
    const dailyDates=diasCiclo.filter(d=>remunerationModeOnDate(employee,d)!=="clt");
    const advTotal = (data.advances||[])
      .filter(a => a.empId === employee.id)
      .reduce((sum,advance)=>sum+(dailyDates.length===diasCiclo.length?advanceDeductionForPeriod(advance,periIni,periFim):dailyDates.reduce((total,d)=>total+advanceDeductionForPeriod(advance,d,d),0)),0);
    const unionResult=calculateUnionDue({employee,config:data.config?.unionDues,payrollCycle:q,periodEnd:periFim,periodKey:unionPeriodKey,hasPayrollMovement:(gross-mei.total>0||advTotal>0)&&diasCiclo.some(d=>remunerationModeOnDate(employee,d)==="daily")});

    // Converte mapa para array ordenado por dias trabalhados desc
    const obrasPorDiaArr = Object.values(obrasPorDia)
      .map(v => ({
        ...v,
        obraName: data.obras.find(o => o.id === v.obraId)?.name || "Sem obra identificada",
        // Dia trabalhado equivalente: meio periodo vale 0,5; falta nao conta.
        diasTrabalhados: v.presentes + (v.meiodia * 0.5),
        totalRegistros: v.presentes + v.meiodia + v.faltas,
        bruto: v.valorDias + v.valorFeriados + v.overtimePay,
        custoDireto: v.valorDias + v.valorFeriados + v.overtimePay + v.vt + v.vr,
      }))
      .sort((a, b) => b.diasTrabalhados - a.diasTrabalhados || a.obraName.localeCompare(b.obraName));

    const obrasComAdiantamentos=allocateAdvancesByWork(obrasPorDiaArr,advTotal);
    const settlement=calculatePayrollSettlement({gross,benefits:vt+vr,advances:advTotal,unionDue:unionResult.amount});
    const netBeforeUnion = settlement.netBeforeUnion;
    const obrasLiquidas=allocateUnionDueByWork(obrasComAdiantamentos,settlement.appliedUnionDue);

    return {
      ...employee,
      gross,
      meiTotal:mei.total,
      meiDays:mei.days,
      presentes,
      meiodia,
      faltas,
      semRegistro,
      afastamentos,
      ot,
      overtimePay,
      vt,
      vr,
      feriadosPagos,
      feriadosPerdidos,
      holidayPay,
      holidayRules,
      advances: advTotal,
      unionDue:settlement.appliedUnionDue,
      requestedUnionDue:settlement.requestedUnionDue,
      unionDueGroup:unionResult.exempted?UNION_DUE_GROUP.EXEMPT:unionResult.group,
      netBeforeUnion,
      net: settlement.netPayable,
      days: days.length,
      obrasPorDia: obrasLiquidas,
    };
  };
}
