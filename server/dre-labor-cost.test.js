import { describe, expect, it, vi } from "vitest";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import { rebuildArchivedLaborCosts } from "./financial-archived-costs-source.js";
import { archivedCltScenario } from "../src/fixtures/archived-clt.js";
import { payrollDelayWaiverScenario, waivedDelayPayrollTitle } from "../src/fixtures/payroll-delay-waiver.js";
import { unlinkedPayrollScenario } from "../src/fixtures/payroll-unlinked-work.js";
import { cltPayrollExpected,cltPayrollTitleArgs,cltPayrollTitleScenario } from "../src/fixtures/clt-payroll-title.js";
import { laborByEmployeeScenario } from "../src/fixtures/labor-by-employee.js";
import { yearTurnFortnightExpected,yearTurnFortnightScenario } from "../src/fixtures/year-turn-fortnight.js";
import { WITHOUT_LINK_PERIOD,withoutLinkAdmittedScenario,withoutLinkExpected,withoutLinkNoteScenario,withoutLinkScenario } from "../src/fixtures/employee-without-link.js";
import { previousRuleHolidayCases,weeklyHolidayCases,WEEKLY_HOLIDAY_PERIOD } from "../src/fixtures/holiday-weekly-rule.js";
import { HOLIDAY_WEEKLY_RULE } from "../src/domains/ponto/holiday-rule-config.js";

// A regra semanal fica travada em produção (holiday-rule-config.js). Aqui ela é
// ligada com a mesma data de corte para provar a regra já codificada.
vi.mock("../src/domains/ponto/holiday-rule-config.js",()=>({HOLIDAY_WEEKLY_RULE:{lastHolidayOnPreviousRule:"2027-01-01",active:true}}));

import { applyOperationalCommand,OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { applyReconciliationCommand } from "./reconciliation-command.js";
import { buildFinancialLedger,selectAccountsPayable,selectCashFlow } from "../src/domains/financeiro/ledger.js";

it("CLT mantém custo de R$ 12.000 quando gera e baixa R$ 5.500 de líquido e concilia R$ 3.000 de adiantamento",()=>{
  const data=cltPayrollTitleScenario();
  const created=applyOperationalCommand(data,{type:OPERATIONAL_COMMAND.CLT_PAYROLL_TITLE_CREATED,
    actorId:"rh",expectedVersion:1,idempotencyKey:"clt-proof-title-created",payload:cltPayrollTitleArgs});
  expect(created.ok,created.reason).toBe(true);
  const actor={id:"finance",role:"financeiro"};
  const advanceCommand={type:"CONFIRM_ALLOCATION",payload:{transactionId:"bank-advance",worker:{employeeId:"employee-qa",advanceId:"advance-qa"},
    allocations:[{destination:"obra",obraId:"work-qa",category:"mao_obra",value:3000}]}};
  const advanced=applyReconciliationCommand(created.data,advanceCommand,actor);
  expect(advanced.resumo.ok,advanced.resumo.motivo).toBe(true);
  expect(applyReconciliationCommand(advanced.data,advanceCommand,actor).resumo.ok).toBe(false);
  const alternate={...advanced.data,transacoes:[...advanced.data.transacoes,{...data.transacoes[0],id:"bank-other"}]};
  expect(applyReconciliationCommand(alternate,{...advanceCommand,payload:{...advanceCommand.payload,transactionId:"bank-other"}},actor).resumo.ok).toBe(false);
  expect(advanced.data.pagamentosFolha).toMatchObject([{adiantamentoId:"advance-qa",valor:cltPayrollExpected.advance}]);
  const paid=applyReconciliationCommand(advanced.data,{type:"CONFIRM_PAYMENT",payload:{transactionId:"bank-salary",
    targetType:"tituloFolha",targetId:cltPayrollTitleArgs.id}},actor);
  expect(paid.resumo.ok,paid.resumo.motivo).toBe(true);
  expect(paid.data.titulosFolha[0]).toMatchObject({status:"pago",saldo:0,valorPago:cltPayrollExpected.net});
  const ledger=buildFinancialLedger(paid.data);
  expect(selectAccountsPayable(ledger).balanceCents).toBe(0);
  expect(selectCashFlow(ledger,{startDate:"2026-07-01",endDate:"2026-07-31"}).cashOutCents).toBe(300000);
  expect(selectCashFlow(ledger,{startDate:"2026-08-01",endDate:"2026-08-31"}).cashOutCents).toBe(550000);
  expect(ledger.issues.some(issue=>issue.code==="PAYROLL_PAYMENT_WITHOUT_TITLE")).toBe(false);
  const result=source=>buildRequestedDreProjectionRows(source,[{year:2026,month:6,scope:"company_dre"},
    {year:2026,month:7,scope:"company_dre"}]).map(item=>item.payload.totalCSP);
  expect(result(data)).toEqual([cltPayrollExpected.cost,0]);
  expect(result(paid.data)).toEqual([cltPayrollExpected.cost,0]);
  const undone=applyReconciliationCommand(paid.data,{type:"REVERSE_RECONCILIATION",payload:{transactionId:"bank-salary",reason:"Revisar a baixa original"}},actor);
  expect(undone.resumo.ok,undone.resumo.motivo).toBe(true);
  expect(undone.data.titulosFolha[0].liquidacoes[0].status).toBe("estornado");
  const otherDebit={id:"bank-partial",data:"2026-08-08",valor:-2000,descricao:"Parcela do líquido QA",status:"pendente"};
  const partial=applyReconciliationCommand({...undone.data,transacoes:[...undone.data.transacoes,otherDebit]},
    {type:"CONFIRM_PAYMENT",payload:{transactionId:otherDebit.id,targetType:"tituloFolha",targetId:cltPayrollTitleArgs.id}},actor);
  expect(partial.resumo.ok,partial.resumo.motivo).toBe(true);
  expect(partial.data.titulosFolha[0]).toMatchObject({status:"parcial",saldo:3500,valorPago:2000});
  expect(result(partial.data)).toEqual([cltPayrollExpected.cost,0]);
});

it("preserva R$ 200 de mão de obra sem lotação no consolidado e no DRE empresarial",()=>{
  const data=unlinkedPayrollScenario();
  const [work,company,companyDre]=buildRequestedDreProjectionRows(data,[
    {year:2026,month:10,period:"q1",scope:"base"},
    {year:2026,month:10,period:"q1",scope:"empresa"},
    {year:2026,month:10,period:"mes",scope:"company_dre"},
  ]);
  expect(work.payload.moData.laborCost).toBe(0);
  expect(company.payload).toMatchObject({laborCost:200,totalCustos:200});
  // Em novembro, a projeção mensal também inclui o feriado de 02/11.
  expect(companyDre.payload).toMatchObject({laborTotal:400,totalCSP:400});
});

it("DRE reconhece os mesmos R$ 100 da folha fechada sem desconto, inclusive após arquivar",()=>{
  const data=payrollDelayWaiverScenario();
  const closed={...data,titulosFolha:[waivedDelayPayrollTitle]};
  const archived=rebuildArchivedLaborCosts({
    data:{...closed,attendance:{},quinzenasArquivadas:{"2026-11-Q1":{}}},
    archiveRows:[{key:"arced_ponto_v1__arq__2026-11-Q1",value:{
      attendance:data.attendance,employeesSnapshot:data.employees,
    }}],
  }).data;
  const cost=source=>buildRequestedDreProjectionRows(source,[{year:2026,month:10,period:"mes",scope:"obra"}])[0].payload.moData.laborCost;
  expect(cost(data)).toBe(90);
  expect(cost(closed)).toBe(100);
  expect(cost(archived)).toBe(100);
});

it("DRE preserva R$ 2.300 de salário CLT e R$ 25 de benefícios históricos por obra",()=>{
  const {data,archiveRows,live}=archivedCltScenario();
  const archived=rebuildArchivedLaborCosts({data,archiveRows}).data;
  for(const source of [live,archived]){
    const rows=buildRequestedDreProjectionRows(source,[
      {year:2026,month:6,period:"mes",scope:"o1"},
      {year:2026,month:6,period:"mes",scope:"o2"},
    ]);
    expect(rows[0].payload.moData).toMatchObject({laborCost:2200,benefitCost:0,totalCost:2200});
    expect(rows[1].payload.moData).toMatchObject({laborCost:100,benefitCost:25,totalCost:125});
    expect(rows.reduce((sum,row)=>sum+row.payload.moData.laborCost,0)).toBe(2300);
  }
});

// Regressão: server/dre-projection.js reimplementava o cálculo de mão de obra
// do zero (função `laborCost` local) e ignorava `employee.obraHistory` /
// `data.changeLog`, atribuindo o custo do funcionário sempre à obra atual —
// mesmo em datas anteriores a uma transferência. O DRE do servidor divergia
// do motor canônico do cliente (src/domains/financeiro/labor-cost-engine.js),
// que já respeitava o histórico. Corrigido reusando o mesmo motor no servidor.
describe("DRE do servidor — mão de obra após transferência de obra", () => {
  it("atribui o custo à obra correta antes e depois da transferência do funcionário", () => {
    const data = {
      config: {},
      obras: [
        { id: "o1", name: "Obra antiga" },
        { id: "o2", name: "Obra nova" },
      ],
      employees: [{
        id: "e1", obra: "o2", dailyRate: 100,
        obraHistory: [{ date: "2026-07-15", fromObraId: "o1", toObraId: "o2" }],
      }],
      attendance: { e1: {
        "2026-07-10": { status: "P" },
        "2026-07-20": { status: "P" },
      } },
    };

    const [oldWorkRow] = buildRequestedDreProjectionRows(data, [
      { year: 2026, month: 6, period: "mes", scope: "o1" },
    ]);
    const [newWorkRow] = buildRequestedDreProjectionRows(data, [
      { year: 2026, month: 6, period: "mes", scope: "o2" },
    ]);

    // Antes da transferência (10/07): custo pertence à obra antiga.
    expect(oldWorkRow.payload.moData.laborCost).toBe(100);
    // Depois da transferência (20/07): custo pertence à obra nova.
    expect(newWorkRow.payload.moData.laborCost).toBe(100);
  });
});

describe("DRE do servidor — feriado pago pela obra do último dia trabalhado", () => {
  it("o feriado entra na obra onde o funcionário trabalhou no dia anterior, não na lotação", () => {
    const data = {
      config: {},
      obras: [
        { id: "adm", name: "Obra por administração", contractType: "admin_only", adminPercentage: 15 },
        { id: "fixa", name: "Obra de lotação", contractType: "fixed_labor" },
      ],
      employees: [{ id: "e1", obra: "fixa", dailyRate: 100 }],
      attendance: { e1: { "2026-10-09": { status: "P", obraId: "adm" } } },
    };
    const linha = scope => buildRequestedDreProjectionRows(data, [{ year: 2026, month: 9, period: "q1", scope }])[0].payload.moData.laborCost;
    expect(linha("adm")).toBe(200);                                 // 09/10 + feriado de 12/10
    expect(linha("fixa")).toBe(0);
  });
});

// L2 (26/12/2026): mesmo cenário e mesmos valores da lista por profissional de Relatórios.
it("DRE do servidor reconhece os mesmos R$ 3.846,18 que a lista por profissional soma",()=>{
  const rows=buildRequestedDreProjectionRows(laborByEmployeeScenario(),["o1","o2","empresa"]
    .map(scope=>({year:2026,month:10,period:"mes",scope})));
  expect(rows[0].payload.moData.laborCost).toBe(240);
  expect(rows[1].payload.moData.laborCost).toBe(3606.18);
  expect(rows[2].payload.laborCost).toBe(3846.18);
});

// Regra semanal do feriado (27/12/2026): mesmos cenários e valores da Folha e do motor.
describe("regra semanal do feriado no DRE do servidor",()=>{
  const custo=(data,year,month,period)=>buildRequestedDreProjectionRows(data,["o1","o2","empresa"]
    .map(scope=>({year,month,period,scope}))).map((row,index)=>index<2?row.payload.moData.laborCost:row.payload.laborCost);

  it.each(weeklyHolidayCases)("item $item: $name (R$ $total)",({data,total,byWork})=>{
    const {year,month}=WEEKLY_HOLIDAY_PERIOD;
    for(const period of ["q1","mes"]){
      const [o1,o2,empresa]=custo(data(),year,month,period);
      expect(empresa).toBe(total);
      expect(o1+o2).toBe(total);
      if(byWork)expect({o1,o2}).toEqual(byWork);
    }
  });

  it.each(previousRuleHolidayCases)("$name dá o mesmo valor de antes, com a regra semanal ligada ou travada",({data,month})=>{
    try{
      for(const active of [true,false]){
        HOLIDAY_WEEKLY_RULE.active=active;
        expect(custo(data(),month.year,month.month,"mes")[2]).toBe(month.total);
      }
    }finally{HOLIDAY_WEEKLY_RULE.active=true;}
  });

  it("com a trava desligada, o feriado posterior à data de corte continua pago pela regra anterior",()=>{
    try{
      HOLIDAY_WEEKLY_RULE.active=false;
      expect(custo(weeklyHolidayCases[0].data(),2027,9,"mes")[2]).toBe(400);
    }finally{HOLIDAY_WEEKLY_RULE.active=true;}
  });
});

// Mesmo cenário e valores da Folha, do motor e da Conciliação.
describe("DRE do servidor — 2ª quinzena de dezembro com o feriado de 01/01",()=>{
  const projetar=requests=>buildRequestedDreProjectionRows(yearTurnFortnightScenario(),requests);
  it("a quinzena de 21/12/2026 a 05/01/2027 reconhece os R$ 500 que a Folha paga",()=>{
    const [obra,empresa]=projetar(["o1","empresa"].map(scope=>({year:2026,month:11,period:"q2",scope})));
    expect(obra.payload.moData.laborCost).toBe(yearTurnFortnightExpected.fortnight);
    expect(empresa.payload.laborCost).toBe(yearTurnFortnightExpected.fortnight);
  });
  it("o DRE mensal não muda: dezembro R$ 300 e janeiro R$ 200",()=>{
    const rows=projetar([[2026,11],[2027,0]].flatMap(([year,month])=>["o1","empresa","company_dre"].map(scope=>({year,month,period:"mes",scope}))));
    const valores=rows.map(row=>row.payload.moData?.laborCost??row.payload.laborCost??row.payload.laborTotal);
    const {december,january}=yearTurnFortnightExpected;
    expect(valores).toEqual([december,december,december,january,january,january]);
  });
});

// Cadastro sem vínculo registrado (29/12/2026): mesmo cenário e valores da Folha e do motor.
describe("DRE do servidor — cadastro copiado sem vínculo não entra no custo",()=>{
  const {year,month}=WITHOUT_LINK_PERIOD;
  const valor=row=>row.payload.moData?.laborCost??row.payload.laborCost??row.payload.laborTotal;
  const quinzena=data=>buildRequestedDreProjectionRows(data,["o1","empresa"].map(scope=>({year,month,period:"q2",scope}))).map(valor);
  const meses=data=>buildRequestedDreProjectionRows(data,[[2026,11],[2027,0]].flatMap(([y,m])=>
    ["o1","empresa","company_dre"].map(scope=>({year:y,month:m,period:"mes",scope})))).map(valor);

  it.each([["sem ponto",withoutLinkScenario],["com uma observação no ponto",withoutLinkNoteScenario]])(
    "%s: obra e empresa reconhecem os mesmos R$ 1.920 da Folha",(_,scenario)=>{
    const {fortnight,december,january}=withoutLinkExpected;
    expect(quinzena(scenario())).toEqual([fortnight,fortnight]);
    expect(meses(scenario())).toEqual([december,december,december,january,january,january]);
  });

  it("depois de Registrar admissão, a empresa reconhece os dias a partir da admissão",()=>{
    const {afterAdmission,december}=withoutLinkExpected;
    expect(quinzena(withoutLinkAdmittedScenario())).toEqual([afterAdmission.fortnight,afterAdmission.fortnight]);
    expect(meses(withoutLinkAdmittedScenario())).toEqual([december,december,december,afterAdmission.january,afterAdmission.january,afterAdmission.january]);
  });
});
