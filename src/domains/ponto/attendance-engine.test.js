import { afterEach,describe,expect,it,vi } from "vitest";
import { HOLIDAY_WEEKLY_RULE } from "./holiday-rule-config.js";
import { previousRuleHolidayCases,weeklyHolidayCases,WEEKLY_HOLIDAY } from "../../fixtures/holiday-weekly-rule.js";
import { WITHOUT_LINK_PERIOD,withoutLinkAdmittedScenario,withoutLinkNoteScenario,withoutLinkScenario } from "../../fixtures/employee-without-link.js";
import {
  attStatus,
  describeHolidayPayRule,
  getPayrollHolidays,
  holidayPayRuleSummary,
  buildPermissionEmail,
  canEditAttendance,
  employeeRelevantInPeriod,
  employeeRelevantOnDate,
  hasNoRegisteredEmploymentLink,
  isEmployeeEmployedOnDate,
  getAtt,
  getDays,
  getHolidayPayRule,
  getObraAttendanceSummary,
  getOfficialHolidaysCaruaruPE,
  getPayrollPaymentCalendar,
  getPlanningHolidays,
  getQ,
  hasApprovedUnlock,
  toLocalISODate,
} from "./attendance-engine.js";

// A regra semanal fica travada em produção (holiday-rule-config.js). Aqui ela é
// ligada com a mesma data de corte para provar a regra já codificada.
vi.mock("./holiday-rule-config.js",()=>({HOLIDAY_WEEKLY_RULE:{lastHolidayOnPreviousRule:"2027-01-01",active:true}}));

describe("motor operacional do ponto",()=>{
  it("gera o calendário local e as quinzenas reais sem perder a virada do ano",()=>{
    expect(toLocalISODate(new Date(2026,6,28,12))).toBe("2026-07-28");
    expect(getDays(2026,1)).toHaveLength(28);
    expect(getQ(2026,11).q1).toEqual([
      "2026-12-06","2026-12-07","2026-12-08","2026-12-09","2026-12-10",
      "2026-12-11","2026-12-12","2026-12-13","2026-12-14","2026-12-15",
      "2026-12-16","2026-12-17","2026-12-18","2026-12-19","2026-12-20",
    ]);
    expect(getQ(2026,11).q2.at(-1)).toBe("2027-01-05");
  });

  it("normaliza registros legados e preserva funcionários no período histórico",()=>{
    const data={attendance:{e1:{"2026-07-05":"P","2026-07-08":{status:null,ot:2,note:"apoio"}}}};
    expect(getAtt(data,"e1","2026-07-05")).toEqual({
      status:"P",ot:0,note:"",obraId:"",role:"",
    });
    expect(attStatus(data,"e1","2026-07-05")).toBe("P");
    expect(employeeRelevantInPeriod(data,{
      id:"e1",startDate:"2026-01-01",endDate:"2026-06-30",
    },["2026-07-05","2026-07-08"])).toBe(true);
  });

  it("mantém feriados de Caruaru e inclui os feriados cadastrados no planejamento",()=>{
    const official=getOfficialHolidaysCaruaruPE(2026);
    expect(official).toContain("2026-06-24");
    expect(official).toContain("2026-09-15");
    expect(getPlanningHolidays({
      config:{paymentHolidays:[{date:"2026-07-29",name:"Feriado da obra"}]},
    },[2026])).toContainEqual({
      data:"2026-07-29",
      nome:"Feriado da obra",
    });
  });

  it("antecipa sábado e posterga domingo no calendário de pagamento",()=>{
    expect(getPayrollPaymentCalendar(2026,5,"1",{})).toEqual({
      baseDate:"2026-06-20",
      paymentDate:"2026-06-19",
      adjusted:true,
    });
    expect(getPayrollPaymentCalendar(2026,6,"2",{})).toEqual({
      baseDate:"2026-08-05",
      paymentDate:"2026-08-05",
      adjusted:false,
    });
  });

  it("zera o feriado quando há falta no dia útil imediatamente anterior",()=>{
    const data={attendance:{e1:{"2026-06-23":{status:"F"}}}};
    expect(getHolidayPayRule(data,{id:"e1",dailyRate:150},"2026-06-24",
      getOfficialHolidaysCaruaruPE(2026))).toMatchObject({
      before:"2026-06-23",
      after:"2026-06-25",
      missedBefore:true,
      losesHoliday:true,
      amount:0,
    });
  });

  it("libera um ponto bloqueado somente para o solicitante e dentro da validade",()=>{
    const data={
      attendanceLocks:{"2026-07-28__obra-1":{locked:true}},
      unlockRequests:[{
        obraId:"obra-1",
        date:"2026-07-28",
        requestedById:"engenheira-1",
        status:"approved",
        validUntil:"2026-07-28T15:30:00.000Z",
      }],
    };
    const now=new Date("2026-07-28T15:00:00.000Z");
    expect(hasApprovedUnlock(data,"obra-1","2026-07-28","engenheira-1",now)).toBe(true);
    expect(hasApprovedUnlock(data,"obra-1","2026-07-28","engenheira-2",now)).toBe(false);
    expect(canEditAttendance(data,"obra-1","2026-07-28","engenheira-2")).toBe(false);
  });

  it("resume a conclusão por obra sem considerar funcionário inativo",()=>{
    const data={
      obras:[
        {id:"obra-1",name:"H-02",status:"active"},
        {id:"obra-2",name:"B2-04",status:"active"},
      ],
      employees:[
        {id:"e1",obra:"obra-1",active:true},
        {id:"e2",obra:"obra-1",active:true},
        {id:"e3",obra:"obra-2",active:false},
      ],
      attendance:{e1:{"2026-07-28":{status:"P"}}},
    };
    expect(getObraAttendanceSummary(data,"2026-07-28")).toEqual([
      expect.objectContaining({
        obraId:"obra-1",
        registeredCount:1,
        missingCount:1,
        completed:false,
      }),
      expect.objectContaining({
        obraId:"obra-2",
        totalEmployees:0,
        hasTeam:false,
      }),
    ]);
  });

  it("gera a solicitação por e-mail com os dados auditáveis da alteração",()=>{
    const link=buildPermissionEmail({
      to:"admin@arcd.com",
      obraName:"H-02",
      date:"2026-07-28",
      employeeName:"Maria",
      reason:"Correção de lançamento",
      approvalLink:"https://app.exemplo/aprovar",
    });
    expect(decodeURIComponent(link)).toContain("Data do ponto: 28/07/2026");
    expect(decodeURIComponent(link)).toContain("Trabalhador: Maria");
    expect(decodeURIComponent(link)).toContain("Correção de lançamento");
  });
});

describe("regra semanal do feriado (feriados depois de 01/01/2027)",()=>{
  afterEach(()=>{HOLIDAY_WEEKLY_RULE.active=true;});
  const rule=(data,holiday)=>getHolidayPayRule(data,data.employees[0],holiday,
    getPayrollHolidays(data,Number(holiday.slice(0,4))));

  it.each(weeklyHolidayCases)("item $item: $name",({data,holiday,reason,absenceDates})=>{
    const result=rule(data(),holiday);
    expect(result).toMatchObject({weeklyRule:true,lostReason:reason,losesHoliday:Boolean(reason),amount:reason?0:100});
    if(absenceDates)expect(result.absenceDates).toEqual(absenceDates);
  });

  it("a semana vai de segunda a sábado e o dia sem registro fica como pendência, sem virar falta",()=>{
    const data=weeklyHolidayCases[0].data();
    data.attendance.e1={"2027-10-11":{status:"P"}};
    expect(rule(data,WEEKLY_HOLIDAY)).toMatchObject({
      weekStart:"2027-10-11",weekEnd:"2027-10-16",losesHoliday:false,
      pendingDates:["2027-10-13","2027-10-14","2027-10-15"],
    });
    data.attendance.e1["2027-10-16"]={status:"F"};
    expect(rule(data,WEEKLY_HOLIDAY)).toMatchObject({lostReason:"absence",absenceDates:["2027-10-16"]});
  });

  it("a semana que cruza a virada do ano usa o calendário dos dois anos",()=>{
    // Feriado extra em 30/12/2027 (quinta); 31/12 é ponto facultativo da empresa
    // e 01/01/2028 cai no sábado. O dia útil posterior é 03/01/2028.
    const data=weeklyHolidayCases[0].data();
    data.config.paymentHolidays=["2027-12-30","2027-12-31"];
    data.attendance.e1={"2027-12-27":{status:"P"},"2028-01-03":{status:"F"}};
    const result=getHolidayPayRule(data,data.employees[0],"2027-12-30",getPayrollHolidays(data,2027));
    expect(result).toMatchObject({after:"2028-01-03",weekEnd:"2028-01-01",lostReason:"absence",absenceDates:["2028-01-03"]});
  });

  it("só vale para diarista: CLT continua na regra anterior",()=>{
    const data=weeklyHolidayCases[0].data();
    const clt={...data.employees[0],remunerationMode:"clt",remunerationEffectiveFrom:"2027-01-01"};
    const result=getHolidayPayRule(data,clt,WEEKLY_HOLIDAY,getPayrollHolidays(data,2027));
    expect(result).toEqual({holidayIso:WEEKLY_HOLIDAY,before:"2027-10-11",after:"2027-10-13",
      missedBefore:false,missedAfter:false,losesHoliday:false,amount:100});
  });

  it.each(previousRuleHolidayCases)("$name segue a regra anterior, com a regra semanal ligada ou travada",({data,holiday})=>{
    const expected=expect.objectContaining({losesHoliday:false,amount:100});
    for(const active of [true,false]){
      HOLIDAY_WEEKLY_RULE.active=active;
      const result=rule(data(),holiday);
      expect(result).toEqual(expected);
      expect(result).not.toHaveProperty("weeklyRule");
    }
  });

  it("na regra anterior, a falta justificada no dia vizinho continua tirando o feriado",()=>{
    const data={attendance:{e1:{"2026-06-23":{status:"F",faltaJustificada:true,faltaMotivo:"Consulta"}}}};
    expect(getHolidayPayRule(data,{id:"e1",dailyRate:150},"2026-06-24",getOfficialHolidaysCaruaruPE(2026)))
      .toMatchObject({missedBefore:true,losesHoliday:true,amount:0});
  });

  it("com a trava desligada, o feriado posterior à data de corte segue a regra anterior",()=>{
    HOLIDAY_WEEKLY_RULE.active=false;
    const {data,holiday}=weeklyHolidayCases[0];
    expect(rule(data(),holiday)).toEqual({holidayIso:holiday,before:"2027-10-11",after:"2027-10-13",
      missedBefore:false,missedAfter:false,losesHoliday:false,amount:100});
    expect(holidayPayRuleSummary(holiday)).toBe("O diarista perde o feriado se tiver falta no dia útil anterior ou no posterior.");
  });

  it("explica por que o feriado foi pago ou perdido",()=>{
    const texto=index=>describeHolidayPayRule(rule(weeklyHolidayCases[index].data(),weeklyHolidayCases[index].holiday));
    expect(texto(0)).toBe("Perdido por falta sem justificativa em 15/10. Semana do feriado: 11/10 a 16/10.");
    expect(texto(5)).toBe("Perdido: sem dia trabalhado nem ausência justificada na semana de 11/10 a 16/10.");
    expect(texto(10)).toBe("Sem falta sem justificativa na semana de 11/10 a 16/10. Há 2 dias sem registro (14/10 e 15/10): confira o ponto.");
    const anterior={attendance:{e1:{"2026-06-23":{status:"F"}}}};
    expect(describeHolidayPayRule(getHolidayPayRule(anterior,{id:"e1",dailyRate:150},"2026-06-24",getOfficialHolidaysCaruaruPE(2026))))
      .toBe("Perdido por falta em 23/06 (dia útil anterior).");
    expect(holidayPayRuleSummary(WEEKLY_HOLIDAY)).toContain("falta sem justificativa na semana dele (segunda a sábado)");
  });
});

// Cadastro sem vínculo registrado (29/12/2026): mesma fixture da Folha, do motor e do DRE do servidor.
describe("vínculo de quem não tem admissão nem desligamento no cadastro",()=>{
  const quinzena=getQ(WITHOUT_LINK_PERIOD.year,WITHOUT_LINK_PERIOD.month).q2;
  const [copiado,saida,ativa]=withoutLinkScenario().employees;

  it("cadastro copiado, inativo e sem datas não está empregado em dia nenhum e sai da quinzena",()=>{
    const data=withoutLinkScenario();
    expect(hasNoRegisteredEmploymentLink(copiado)).toBe(true);
    expect(quinzena.filter(date=>isEmployeeEmployedOnDate(copiado,date,data))).toEqual([]);
    expect(isEmployeeEmployedOnDate(copiado,"2026-12-25")).toBe(false);
    expect(employeeRelevantInPeriod(data,copiado,quinzena)).toBe(false);
    expect(employeeRelevantOnDate(data,copiado,"2026-12-22")).toBe(false);
  });

  it("quem tem data ou está ativo segue só as datas, como antes",()=>{
    const data=withoutLinkScenario();
    expect(hasNoRegisteredEmploymentLink(saida)).toBe(false);
    expect(quinzena.filter(date=>isEmployeeEmployedOnDate(saida,date,data)).at(-1)).toBe("2026-12-28");
    expect(employeeRelevantInPeriod(data,saida,quinzena)).toBe(true);
    expect(quinzena.every(date=>isEmployeeEmployedOnDate(ativa,date,data))).toBe(true);
    for(const antigo of [
      {id:"a",active:true},{id:"b"},{id:"c",active:false,endDate:"2026-12-31"},
{id:"e",active:true,status:"desligamento_agendado",endDate:"2027-01-10"},
    ]){
      expect(hasNoRegisteredEmploymentLink(antigo)).toBe(false);
      expect(isEmployeeEmployedOnDate(antigo,"2026-12-25",data)).toBe(true);
      expect(isEmployeeEmployedOnDate(antigo,"2026-12-25")).toBe(true);
    }
  });

  it("admissão não é critério: inativo com admissão e sem data de saída também fica fora",()=>{
    const data=withoutLinkScenario(),semSaida={id:"d",active:false,startDate:"2026-01-01",dailyRate:100};
    expect(hasNoRegisteredEmploymentLink(semSaida)).toBe(true);
    expect(isEmployeeEmployedOnDate(semSaida,"2026-12-25",data)).toBe(false);
    expect(employeeRelevantInPeriod(data,semSaida,quinzena)).toBe(false);
    const comPonto={attendance:{d:{"2025-12-30":"P","2026-12-23":"P"}}};
    expect(isEmployeeEmployedOnDate(semSaida,"2025-12-30",comPonto)).toBe(false);
    expect(isEmployeeEmployedOnDate(semSaida,"2026-12-23",comPonto)).toBe(true);
  });

  it("inativo antigo sem datas mas com ponto mantém o vínculo do primeiro ao último dia marcado",()=>{
    const antigo={id:"antigo",active:false,status:"desligado",startDate:"",endDate:"",dailyRate:100};
    const data={attendance:{antigo:{"2026-12-23":"P","2026-12-24":{status:"F"},"2026-12-28":{status:"P",obraId:"o1"},"2026-12-30":{note:"só observação"}}}};
    expect(quinzena.filter(date=>isEmployeeEmployedOnDate(antigo,date,data)))
      .toEqual(["2026-12-23","2026-12-24","2026-12-25","2026-12-26","2026-12-27","2026-12-28"]);
    expect(getHolidayPayRule(data,antigo,"2026-12-25",getPayrollHolidays(data,2026)).amount).toBe(0);
    data.attendance.antigo["2026-12-24"]={status:"P"};
    expect(getHolidayPayRule(data,antigo,"2026-12-25",getPayrollHolidays(data,2026)).amount).toBe(100);
    expect(isEmployeeEmployedOnDate(antigo,"2027-01-01",data)).toBe(false);
    // O custo dos dias marcados fica; a tela não mostra desligado sem data de saída.
    expect(employeeRelevantInPeriod(data,antigo,quinzena)).toBe(false);
  });

  it("regra canônica: desligado não aparece na Gestão do ponto, nem com lançamento ou observação",()=>{
    const data=withoutLinkNoteScenario();
    expect(employeeRelevantInPeriod(data,copiado,quinzena)).toBe(false);
    const antes={id:"x",active:false,status:"desligado",startDate:"2026-01-05",endDate:"2026-12-10"};
    const comPonto={attendance:{x:{"2026-12-22":"P","2026-12-23":{note:"voltou um dia"}}}};
    expect(employeeRelevantInPeriod(comPonto,antes,quinzena)).toBe(false);
    expect(employeeRelevantOnDate(comPonto,antes,"2026-12-22")).toBe(false);
  });

  it("quem saiu com data dentro da quinzena fica até ela acabar; na lista do dia, até o dia da saída",()=>{
    const data=withoutLinkScenario();
    expect(employeeRelevantInPeriod(data,saida,quinzena)).toBe(true);
    expect(employeeRelevantOnDate(data,saida,"2026-12-28")).toBe(true);
    expect(employeeRelevantOnDate(data,saida,"2026-12-29")).toBe(false);
    const seguinte=getQ(2027,0).q1.filter(d=>d>quinzena.at(-1));
    expect(employeeRelevantInPeriod(data,saida,seguinte)).toBe(false);
    expect(employeeRelevantInPeriod(data,ativa,quinzena)).toBe(true);
    expect(employeeRelevantInPeriod({attendance:{}},{id:"semdata",active:true},quinzena)).toBe(true);
  });

  it("depois de Registrar admissão, conta a partir da admissão",()=>{
    const data=withoutLinkAdmittedScenario(),admitido=data.employees[0];
    expect(hasNoRegisteredEmploymentLink(admitido)).toBe(false);
    expect(quinzena.filter(date=>isEmployeeEmployedOnDate(admitido,date,data))).toEqual(["2027-01-04","2027-01-05"]);
    expect(employeeRelevantInPeriod(data,admitido,quinzena)).toBe(true);
  });
});
