import { describe, expect, it, vi } from "vitest";
import { createLaborCostEngine } from "./labor-cost-engine.js";
import { archivedCltScenario } from "../../fixtures/archived-clt.js";
import { payrollDelayWaiverScenario, waivedDelayPayrollTitle } from "../../fixtures/payroll-delay-waiver.js";
import { unlinkedPayrollScenario } from "../../fixtures/payroll-unlinked-work.js";
import { rebuildArchivedLaborCosts } from "../../../server/financial-archived-costs-source.js";
import { getQ,getPayrollHolidays,getHolidayPayRule,getAtt,isEmployeeEmployedOnDate,prIsWeekdayIso } from "../ponto/attendance-engine.js";
import { cltPayrollExpected,cltPayrollTitleScenario } from "../../fixtures/clt-payroll-title.js";
import { laborByEmployeeScenario } from "../../fixtures/labor-by-employee.js";
import { yearTurnFortnightExpected,yearTurnFortnightScenario } from "../../fixtures/year-turn-fortnight.js";
import { WITHOUT_LINK_PERIOD,withoutLinkAdmittedScenario,withoutLinkExpected,withoutLinkNoteScenario,withoutLinkScenario } from "../../fixtures/employee-without-link.js";
import { previousRuleHolidayCases,weeklyHolidayCases,WEEKLY_HOLIDAY_PERIOD } from "../../fixtures/holiday-weekly-rule.js";
import { HOLIDAY_WEEKLY_RULE } from "../ponto/holiday-rule-config.js";
import { getDays } from "../ponto/attendance-engine.js";

// A regra semanal fica travada em produção (holiday-rule-config.js). Aqui ela é
// ligada com a mesma data de corte para provar a regra já codificada.
vi.mock("../ponto/holiday-rule-config.js",()=>({HOLIDAY_WEEKLY_RULE:{lastHolidayOnPreviousRule:"2027-01-01",active:true}}));


const dependencies = overrides => ({
  getPayrollHolidays:() => [],
  isWeekdayIso:() => true,
  isEmployeeEmployedOnDate:() => true,
  getAttendance:(data, employeeId, date) => data.attendance?.[employeeId]?.[date] || null,
  getHolidayPayRule:() => ({ amount:0 }),
  ...overrides,
});

describe("motor financeiro de mão de obra", () => {
  it("abre por pessoa o mesmo custo com encargos e feriado, e a soma bate com o custo por obra",()=>{
    const data=laborByEmployeeScenario();
    const engine=createLaborCostEngine({getPayrollHolidays,getHolidayPayRule,getAttendance:getAtt,
      isEmployeeEmployedOnDate,isWeekdayIso:prIsWeekdayIso});
    const days=Array.from({length:30},(_,index)=>`2026-11-${String(index+1).padStart(2,"0")}`);
    const total=obraId=>[...engine.calculateLaborCostByEmployee(data,days,obraId).values()].reduce((a,b)=>a+b,0);
    expect(engine.calculateLaborCostByEmployee(data,days).get("e1")).toBeCloseTo(480,2);
    expect(engine.calculateLaborCostByEmployee(data,days,"o2").get("e1")).toBeCloseTo(240,2);
    expect(engine.calculateLaborCostByEmployee(data,days).get("e2")).toBeCloseTo(3366.18,2);
    for(const obraId of ["o1","o2"])expect(total(obraId)).toBeCloseTo(engine.calculateWorkLaborCost(data,obraId,days).laborCost,6);
    expect(total()).toBeCloseTo(3846.18,2);
  });
  it("usa bruto e encargos por competência no mesmo CLT de R$ 5.500 líquidos",()=>{
    const data=cltPayrollTitleScenario();
    const engine=createLaborCostEngine({getPayrollHolidays,getHolidayPayRule,getAttendance:getAtt,
      isEmployeeEmployedOnDate,isWeekdayIso:prIsWeekdayIso});
    const days=Array.from({length:31},(_,index)=>`2026-07-${String(index+1).padStart(2,"0")}`);
    const cost=engine.calculateWorkLaborCost(data,"work-qa",days);
    expect(cost.chargesCost).toBeCloseTo(cltPayrollExpected.charges,2);
    expect(cost.totalCost).toBeCloseTo(cltPayrollExpected.cost,2);
  });
  it("mantém os R$ 200 do feriado sem obra quando a última obra ficou no cadastro após o desvínculo",()=>{
    const data=unlinkedPayrollScenario();
    const engine=createLaborCostEngine({getPayrollHolidays,getHolidayPayRule,getAttendance:getAtt,
      isEmployeeEmployedOnDate,isWeekdayIso:prIsWeekdayIso});
    const days=getQ(2026,10).q1;
    expect(engine.calculateWorkLaborCost(data,"base",days).laborCost).toBe(0);
    expect(engine.calculateWorkLaborCost(data,"",days).laborCost).toBe(200);
  });

  it("reconhece R$ 100 na obra quando a folha foi fechada sem desconto por atraso",()=>{
    const data=payrollDelayWaiverScenario();
    const engine=createLaborCostEngine(dependencies());
    const cost=source=>engine.calculateWorkLaborCost(source,"obra",["2026-11-06"]).laborCost;
    expect(cost(data)).toBe(90);
    expect(cost({...data,titulosFolha:[waivedDelayPayrollTitle]})).toBe(100);
    expect(cost({...data,titulosFolha:[{...waivedDelayPayrollTitle,status:"cancelado"}]})).toBe(90);
  });

  it("mantém R$ 2.300 de salário e R$ 25 de benefícios após arquivar CLT antigo",()=>{
    const {data,archiveRows,live}=archivedCltScenario();
    const archived=rebuildArchivedLaborCosts({data,archiveRows}).data;
    const engine=createLaborCostEngine({getPayrollHolidays,getHolidayPayRule,getAttendance:getAtt,
      isEmployeeEmployedOnDate,isWeekdayIso:prIsWeekdayIso});
    const days=Array.from({length:31},(_,i)=>`2026-07-${String(i+1).padStart(2,"0")}`);
    for(const source of [live,archived]){
      expect(engine.calculateWorkLaborCost(source,"o1",days)).toEqual({
        laborCost:2200,benefitCost:0,chargesCost:0,totalCost:2200,
      });
      expect(engine.calculateWorkLaborCost(source,"o2",days)).toEqual({
        laborCost:100,benefitCost:25,chargesCost:0,totalCost:125,
      });
    }
  });

  // O detalhamento por função (relatório por obra) é só uma leitura do mesmo
  // cálculo: folha e DRE continuam chamando sem includeRoles e não podem mudar.
  it("detalhamento por função não altera o total e fecha com ele", () => {
    const engine = createLaborCostEngine(dependencies());
    const data = {
      config:{},
      employees:[
        { id:"e1", obra:"o1", role:"Pedreiro", dailyRate:100, vtDaily:10 },
        { id:"e2", obra:"o1", role:"Servente", dailyRate:80, vtDaily:8 },
        { id:"e3", obra:"o1", dailyRate:60 },
      ],
      attendance:{
        e1:{ "2026-07-01":{ status:"P", obraId:"o1" }, "2026-07-02":{ status:"P", obraId:"o1" } },
        e2:{ "2026-07-01":{ status:"P", obraId:"o1" } },
        e3:{ "2026-07-02":{ status:"P", obraId:"o1" } },
      },
      archivedLaborCosts:{ q1:{ byDate:{ "2026-07-01":{ o1:{ laborCost:50, benefitCost:5 } } } } },
    };
    const days = ["2026-07-01", "2026-07-02"];
    const plain = engine.calculateWorkLaborCost(data, "o1", days);
    const detailed = engine.calculateWorkLaborCost(data, "o1", days, { includeRoles:true });
    expect(plain).toEqual({ laborCost:390, benefitCost:33, chargesCost:0, totalCost:423 });
    expect(plain).not.toHaveProperty("roleCosts");
    const { roleCosts, ...totals } = detailed;
    expect(totals).toEqual(plain);
    const sum = roleCosts.reduce((acc, row) => ({ laborCost:acc.laborCost + row.laborCost, benefitCost:acc.benefitCost + row.benefitCost }), { laborCost:0, benefitCost:0 });
    expect(sum).toEqual({ laborCost:plain.laborCost, benefitCost:plain.benefitCost });
    expect(roleCosts.map(row => row.role).sort()).toEqual(["Histórico sem função", "função não informada", "pedreiro", "servente"]);
    // A chamada sem detalhamento depois da detalhada não recebe o cache dela.
    expect(engine.calculateWorkLaborCost(data, "o1", days)).toEqual(plain);
  });

  it("separa custo corrente por obra e soma arquivo histórico sem duplicar", () => {
    const engine = createLaborCostEngine(dependencies());
    const data = {
      config:{},
      employees:[
        { id:"e1", obra:"o1", dailyRate:100, vtDaily:10 },
        { id:"e2", obra:"o2", dailyRate:200, vtDaily:20 },
      ],
      attendance:{
        e1:{ "2026-07-01":{ status:"P", obraId:"o1" } },
        e2:{ "2026-07-01":{ status:"P", obraId:"o2" } },
      },
      archivedLaborCosts:{
        q1:{ byDate:{ "2026-07-01":{ o1:{ laborCost:50, benefitCost:5 } } } },
      },
    };

    expect(engine.calculateWorkLaborCost(data, "o1", ["2026-07-01"])).toEqual({
      chargesCost:0,
      laborCost:150,
      benefitCost:15,
      totalCost:165,
    });
  });

  it("preserva feriado remunerado e reutiliza o resultado em cache", () => {
    const holidayPay = vi.fn(() => ({ amount:100 }));
    const engine = createLaborCostEngine(dependencies({
      getPayrollHolidays:() => ["2026-07-06"],
      getHolidayPayRule:holidayPay,
    }));
    const data = {
      config:{},
      employees:[{ id:"e1", obra:"o1", dailyRate:100 }],
      attendance:{ e1:{ "2026-07-06":null } },
    };
    const days = ["2026-07-06"];

    const first = engine.calculateWorkLaborCost(data, "o1", days);
    const second = engine.calculateWorkLaborCost(data, "o1", days);

    expect(first).toEqual({ chargesCost:0, laborCost:100, benefitCost:0, totalCost:100 });
    expect(second).toBe(first);
    expect(holidayPay).toHaveBeenCalledTimes(1);
  });

  it("CLT mensal mantém o mesmo rateio e benefícios depois de arquivar o ponto",()=>{
    const engine=createLaborCostEngine(dependencies());
    const employee={
      id:"e1",obra:"o1",monthlySalary:3100,
      remunerationMode:"clt",remunerationEffectiveFrom:"2026-01-01",
      dailyRate:100,vtDaily:10,vrDaily:15,startDate:"2026-01-01",
    };
    const days=["2026-07-10"];
    const live={
      config:{},employees:[employee],
      attendance:{e1:{"2026-07-10":{status:"P",obraId:"o2"}}},
      archivedLaborCosts:{},
    };
    const archived={
      config:{},employees:[employee],attendance:{},
      archivedLaborCosts:{
        q1:{
          byDate:{"2026-07-10":{o2:{laborCost:0,benefitCost:25}}},
          cltAllocationByDate:{"2026-07-10":{e1:{obraId:"o2",status:"P"}}},
        },
      },
    };

    expect(engine.calculateWorkLaborCost(live,"o2",days))
      .toEqual(engine.calculateWorkLaborCost(archived,"o2",days));
    expect(engine.calculateWorkLaborCost(archived,"o1",days)).toMatchObject({
      laborCost:0,benefitCost:0,totalCost:0,
    });
  });

  it("feriado CLT usa o último dia trabalhado arquivado para escolher a obra",()=>{
    const engine=createLaborCostEngine(dependencies({
      getPayrollHolidays:()=>["2026-07-11"],
    }));
    const employee={
      id:"e1",obra:"o1",monthlySalary:3100,
      remunerationMode:"clt",remunerationEffectiveFrom:"2026-01-01",
      startDate:"2026-01-01",
    };
    const data={
      config:{},employees:[employee],attendance:{},
      archivedLaborCosts:{
        q1:{
          byDate:{},
          cltAllocationByDate:{"2026-07-10":{e1:{obraId:"o2",status:"P"}}},
        },
      },
    };
    const result=engine.calculateWorkLaborCost(data,"o2",["2026-07-11"]);
    expect(result.laborCost).toBeGreaterThan(0);
    expect(engine.calculateWorkLaborCost(data,"o1",["2026-07-11"]).laborCost).toBe(0);
  });

  it("não transfere o custo histórico para a lotação nova do funcionário",()=>{
    const engine=createLaborCostEngine(dependencies());
    const data={
      config:{},obras:[{id:"o1",name:"Obra antiga"},{id:"o2",name:"Obra nova"}],
      employees:[{
        id:"e1",obra:"o2",dailyRate:100,
        obraHistory:[{date:"2026-07-15",fromObraId:"o1",toObraId:"o2"}],
      }],
      attendance:{e1:{
        "2026-07-10":{status:"P"},
        "2026-07-20":{status:"P"},
      }},
    };
    expect(engine.calculateCurrentCost(data,"o1",["2026-07-10"])).toMatchObject({laborCost:100});
    expect(engine.calculateCurrentCost(data,"o2",["2026-07-10"])).toMatchObject({laborCost:0});
    expect(engine.calculateCurrentCost(data,"o2",["2026-07-20"])).toMatchObject({laborCost:100});
  });

  it("MEI: valor mensal pelos dias úteis, na obra da lotação, sem encargos nem benefícios",()=>{
    const engine=createLaborCostEngine({getPayrollHolidays,getHolidayPayRule,getAttendance:getAtt,isEmployeeEmployedOnDate,isWeekdayIso:prIsWeekdayIso});
    const data={obras:[{id:"o1"},{id:"o2"}],attendance:{},changeLog:[],
      config:{laborCharges:{diaristaPercent:10,inssPatronalPercent:20,ratPercent:3,fap:1,terceirosPercent:5.8,fgtsPercent:8,multaFgtsPercent:40,provisionar13Ferias:true}},
      employees:[{id:"m",name:"MEI",obra:"o2",startDate:"2026-01-01",active:true,remunerationMode:"mei",meiMonthlyValue:4400,dailyRate:0,vtDaily:10,vrDaily:20,
        obraHistory:[{date:"2026-07-16",fromObraId:"o1",toObraId:"o2"}]}]};
    const days=Array.from({length:31},(_,i)=>`2026-07-${String(i+1).padStart(2,"0")}`);
    const uteis=days.filter(prIsWeekdayIso),antes=uteis.filter(date=>date<"2026-07-16").length;
    const o1=engine.calculateWorkLaborCost(data,"o1",days),o2=engine.calculateWorkLaborCost(data,"o2",days);
    expect(o1.laborCost+o2.laborCost).toBeCloseTo(4400,6);
    expect(o1.laborCost).toBeCloseTo(4400/uteis.length*antes,6);
    expect(o1.chargesCost+o2.chargesCost).toBe(0);
    expect(o1.benefitCost+o2.benefitCost).toBe(0);
  });
});


// Regra semanal do feriado: mesmos cenários e valores da Folha e do DRE do servidor.
describe("regra semanal do feriado no custo de mão de obra",()=>{
  const engine=()=>createLaborCostEngine({getPayrollHolidays,getHolidayPayRule,getAttendance:getAtt,isEmployeeEmployedOnDate,isWeekdayIso:prIsWeekdayIso});
  const total=(data,days)=>engine().calculateCurrentCostsByWork(data,days).reduce((sum,item)=>sum+item.laborCost,0);
  const quinzena=getQ(WEEKLY_HOLIDAY_PERIOD.year,WEEKLY_HOLIDAY_PERIOD.month).q1;
  const mes=getDays(WEEKLY_HOLIDAY_PERIOD.year,WEEKLY_HOLIDAY_PERIOD.month);

  it.each(weeklyHolidayCases)("item $item: $name (R$ $total)",({data,total:expected,byWork})=>{
    expect(total(data(),quinzena)).toBe(expected);
    expect(total(data(),mes)).toBe(expected);
    expect(engine().calculateLaborCostByEmployee(data(),mes).get("e1")||0).toBe(expected);
    if(byWork)for(const [obraId,value] of Object.entries(byWork))expect(engine().calculateCurrentCost(data(),obraId,mes).laborCost).toBe(value);
  });

  it.each(previousRuleHolidayCases)("$name dá o mesmo valor de antes, com a regra semanal ligada ou travada",({data,month})=>{
    try{
      for(const active of [true,false]){
        HOLIDAY_WEEKLY_RULE.active=active;
        expect(total(data(),getDays(month.year,month.month))).toBe(month.total);
      }
    }finally{HOLIDAY_WEEKLY_RULE.active=true;}
  });

  it("com a trava desligada, o feriado posterior à data de corte continua pago pela regra anterior",()=>{
    try{
      HOLIDAY_WEEKLY_RULE.active=false;
      expect(total(weeklyHolidayCases[0].data(),mes)).toBe(400);
    }finally{HOLIDAY_WEEKLY_RULE.active=true;}
  });
});

// Mesmo cenário e valores da Folha, do DRE do servidor e da Conciliação.
describe("2ª quinzena de dezembro: o feriado de 01/01 do ano seguinte entra no custo",()=>{
  const engine=()=>createLaborCostEngine({getPayrollHolidays,getHolidayPayRule,getAttendance:getAtt,isEmployeeEmployedOnDate,isWeekdayIso:prIsWeekdayIso});
  const custo=days=>engine().calculateWorkLaborCost(yearTurnFortnightScenario(),"o1",days).laborCost;
  it("a quinzena de 21/12/2026 a 05/01/2027 custa R$ 500, como a Folha paga",()=>{
    expect(custo(getQ(2026,11).q2)).toBe(yearTurnFortnightExpected.fortnight);
    expect(engine().calculateLaborCostByEmployee(yearTurnFortnightScenario(),getQ(2026,11).q2).get("e1")).toBe(yearTurnFortnightExpected.fortnight);
  });
  it("por mês nada muda: dezembro R$ 300 e janeiro R$ 200",()=>{
    expect(custo(getDays(2026,11))).toBe(yearTurnFortnightExpected.december);
    expect(custo(getDays(2027,0))).toBe(yearTurnFortnightExpected.january);
  });
  it("ponto lançado em 01/01 não vira dia comum na quinzena: continua só a diária do feriado",()=>{
    const data=yearTurnFortnightScenario();
    data.employees[0].vtDaily=10;
    data.attendance.e1["2027-01-01"]={status:"P",obraId:"o1"};
    expect(engine().calculateWorkLaborCost(data,"o1",getQ(2026,11).q2)).toMatchObject({laborCost:500,benefitCost:30});
  });
});

// Cadastro sem vínculo registrado (29/12/2026): mesmo cenário e valores da Folha e do DRE do servidor.
describe("cadastro copiado sem vínculo não gera custo nem feriado",()=>{
  const engine=()=>createLaborCostEngine({getPayrollHolidays,getHolidayPayRule,getAttendance:getAtt,isEmployeeEmployedOnDate,isWeekdayIso:prIsWeekdayIso});
  const quinzena=getQ(WITHOUT_LINK_PERIOD.year,WITHOUT_LINK_PERIOD.month).q2;
  const porPessoa=(data,days=quinzena)=>Object.fromEntries(engine().calculateLaborCostByEmployee(data,days));
  const porObra=(data,days=quinzena)=>engine().calculateCurrentCostsByWork(data,days).map(row=>[row.obraId,row.laborCost]);

  it.each([["sem ponto",withoutLinkScenario],["com uma observação no ponto",withoutLinkNoteScenario]])(
    "%s: a quinzena custa R$ 1.920, toda na obra, e o copiado fica com R$ 0",(_,scenario)=>{
    const {byEmployee,fortnight,december,january}=withoutLinkExpected;
    expect(porPessoa(scenario())).toEqual({saida:byEmployee.saida,ativa:byEmployee.ativa});
    expect(porObra(scenario())).toEqual([["o1",fortnight]]);
    expect(porObra(scenario(),getDays(2026,11))).toEqual([["o1",december]]);
    expect(porObra(scenario(),getDays(2027,0))).toEqual([["o1",january]]);
  });

  it("copiado com salário mensal (CLT ou MEI) também não gera custo",()=>{
    for(const extra of [{remunerationMode:"clt",monthlySalary:3000},{remunerationMode:"mei",meiMonthlyValue:3000,dailyRate:0}]){
      const data=withoutLinkScenario();
      Object.assign(data.employees[0],extra);
      expect(porObra(data,getDays(2026,11))).toEqual([["o1",withoutLinkExpected.december]]);
    }
  });

  it("depois de Registrar admissão, conta os dias a partir da admissão e não o feriado anterior",()=>{
    const {afterAdmission,byEmployee}=withoutLinkExpected;
    expect(porPessoa(withoutLinkAdmittedScenario())).toEqual({copiado:afterAdmission.copiado,saida:byEmployee.saida,ativa:byEmployee.ativa});
    expect(porObra(withoutLinkAdmittedScenario())).toEqual([["o1",afterAdmission.fortnight]]);
    expect(porObra(withoutLinkAdmittedScenario(),getDays(2027,0))).toEqual([["o1",afterAdmission.january]]);
  });
});
