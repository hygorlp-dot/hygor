import { describe,expect,it } from "vitest";
import {
  ADVANCE_COMMAND,advanceBalance,advanceDeductionForPeriod,applyAdvanceCommand,buildAdvanceInstallments,
} from "./advance-commands.js";
import { isDateInClosedPeriod } from "../financeiro/workflows.js";

describe("adiantamentos parcelados",()=>{
  it("divide os centavos sem perder o total e alterna as quinzenas",()=>{
    const rows=buildAdvanceInstallments({
      advanceId:"a1",amount:1000,installmentCount:3,
      firstDueDate:"2026-08-05",frequency:"quinzenal",
    });
    expect(rows).toEqual([
      {id:"a1:parcela:1",number:1,dueDate:"2026-08-05",amount:333.33,status:"programada"},
      {id:"a1:parcela:2",number:2,dueDate:"2026-08-20",amount:333.33,status:"programada"},
      {id:"a1:parcela:3",number:3,dueDate:"2026-09-05",amount:333.34,status:"programada"},
    ]);
    expect(rows.reduce((sum,item)=>sum+item.amount,0)).toBe(1000);
  });

  it("aceita funcionário administrativo sem obra e desconta só a parcela do período",()=>{
    const command={
      type:ADVANCE_COMMAND.PAYROLL_ADVANCE_CREATED,
      idempotencyKey:"advance-admin-0001",expectedVersion:0,
      actorId:"rh-1",actorName:"RH",
      payload:{advance:{
        id:"a1",empId:"e1",date:"2026-07-29",amount:600,
        installmentCount:3,firstDueDate:"2026-08-05",frequency:"quinzenal",
      }},
    };
    const result=applyAdvanceCommand({
      employees:[{id:"e1",name:"Administrativo",workArea:"administrativo",obra:"",active:true}],
      advances:[],
    },command,"2026-07-29T12:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.data.advances[0]).toMatchObject({
      empId:"e1",amount:600,installmentCount:3,status:"ativo",
    });
    expect(advanceDeductionForPeriod(result.data.advances[0],"2026-07-21","2026-08-05")).toBe(200);
    expect(advanceDeductionForPeriod(result.data.advances[0],"2026-08-06","2026-08-20")).toBe(200);
  });

  it("cancelamento preserva o registro e zera descontos futuros",()=>{
    const created=applyAdvanceCommand({
      employees:[{id:"e1",name:"Campo",obra:"o1",active:true}],advances:[],
    },{
      type:ADVANCE_COMMAND.PAYROLL_ADVANCE_CREATED,actorId:"rh",actorName:"RH",
      payload:{advance:{id:"a1",empId:"e1",date:"2026-07-29",amount:100,
        installmentCount:1,firstDueDate:"2026-08-05"}},expectedVersion:0,
    },"2026-07-29T12:00:00.000Z");
    const cancelled=applyAdvanceCommand(created.data,{
      type:ADVANCE_COMMAND.PAYROLL_ADVANCE_CANCELLED,actorId:"rh",actorName:"RH",
      payload:{advanceId:"a1",reason:"Lançamento incorreto"},expectedVersion:1,
    },"2026-07-29T13:00:00.000Z");
    expect(cancelled.data.advances).toMatchObject([{
      id:"a1",status:"cancelado",motivoCancelamento:"Lançamento incorreto",
    }]);
    expect(advanceDeductionForPeriod(cancelled.data.advances[0],"2026-07-21","2026-08-05")).toBe(0);
  });
});

describe("D01: adiantamento e descontos em períodos fechados",()=>{
  const base=()=>({employees:[{id:"e1",name:"Campo",obra:"o1",active:true}],advances:[],titulosFolha:[],fechamentosFinanceiros:[]});
  const create=(data,overrides={})=>applyAdvanceCommand(data,{
    type:ADVANCE_COMMAND.PAYROLL_ADVANCE_CREATED,actorId:"rh",actorName:"RH",
    payload:{advance:{id:"a1",empId:"e1",date:"2026-06-29",amount:300,
      installmentCount:1,firstDueDate:"2026-07-05",...overrides}},
  },"2026-06-29T12:00:00.000Z");
  const cancel=data=>applyAdvanceCommand(data,{
    type:ADVANCE_COMMAND.PAYROLL_ADVANCE_CANCELLED,actorId:"rh",actorName:"RH",expectedVersion:1,
    payload:{advanceId:"a1",reason:"Lançamento incorreto"},
  },"2026-08-01T12:00:00.000Z");
  const title={id:"t1",employeeId:"e1",status:"em_aberto",periodoInicio:"2026-06-21",periodoFim:"2026-07-05"};
  const closed={competencia:"2026-07",status:"fechado",dataInicio:"2026-07-01",dataFim:"2026-07-31"};
  it("cancela somente desconto de período aberto, preservando a origem",()=>{
    const created=create(base());expect(advanceDeductionForPeriod(created.data.advances[0],"2026-06-21","2026-07-05")).toBe(300);
    const cancelled=cancel(created.data);expect(cancelled.ok).toBe(true);
    expect(cancelled.data.advances[0]).toMatchObject({id:"a1",amount:300,status:"cancelado"});
  });
  it("bloqueia o cancelamento quando uma parcela cai em competência financeira fechada",()=>{
    const created=create(base()),data={...created.data,fechamentosFinanceiros:[closed]};
    expect(isDateInClosedPeriod(data,"2026-07-05")).toBe(true);
    expect(cancel(data)).toMatchObject({ok:false,reason:expect.stringMatching(/período financeiro fechado/)});
    expect(advanceDeductionForPeriod(data.advances[0],"2026-06-21","2026-07-05")).toBe(300);
  });
  it.each(["em_aberto","parcial","pago"])("bloqueia cancelamento com título de folha %s",status=>{
    const data={...create(base()).data,titulosFolha:[{...title,status}]};
    expect(cancel(data)).toMatchObject({ok:false,reason:expect.stringMatching(/quinzena fechada/)});
  });
  it("bloqueia criação retroativa quando a quinzena já está congelada",()=>{
    expect(create({...base(),titulosFolha:[title]}).ok).toBe(false);
  });
  it("bloqueia criação em competência financeira fechada, mesmo com desconto futuro",()=>{
    expect(create({...base(),fechamentosFinanceiros:[closed]},{date:"2026-07-10",firstDueDate:"2026-08-05"}).ok).toBe(false);
  });
  it("libera o adiantamento após reabertura da quinzena, sem título ativo",()=>{
    expect(cancel({...create(base()).data,titulosFolha:[{...title,status:"cancelado"}]}).ok).toBe(true);
  });
  it("não bloqueia por título de outro funcionário nem por parcela de outro período",()=>{
    expect(cancel({...create(base()).data,titulosFolha:[{...title,employeeId:"outro"}]}).ok).toBe(true);
    expect(cancel({...create(base()).data,titulosFolha:[{...title,periodoInicio:"2026-08-06",periodoFim:"2026-08-20"}]}).ok).toBe(true);
  });
  it("protege também adiantamento legado sem parcelas",()=>{
    const data={...base(),advances:[{id:"a1",empId:"e1",date:"2026-07-05",amount:300,status:"ativo",version:1}],titulosFolha:[title]};
    expect(cancel(data).ok).toBe(false);
  });
  it("não ignora parcela fechada posterior em parcelamento",()=>{
    const created=create(base(),{installmentCount:3});
    expect(cancel({...created.data,titulosFolha:[{...title,periodoInicio:"2026-08-01",periodoFim:"2026-08-05"}]}).ok).toBe(false);
  });
});

// Decisão do responsável em 26/12/2026: a rescisão sugere o saldo do adiantamento.
describe("advanceBalance: saldo do adiantamento depois das folhas fechadas",()=>{
  const parcelas=buildAdvanceInstallments({advanceId:"a1",amount:900,installmentCount:3,firstDueDate:"2026-08-05",frequency:"quinzenal"});
  const adiantamento={id:"a1",empId:"e1",date:"2026-07-28",amount:900,status:"ativo",installments:parcelas};
  const folha=(periodoInicio,periodoFim,extra)=>({id:`t-${periodoInicio}`,employeeId:"e1",periodoInicio,periodoFim,status:"em_aberto",...extra});
  const saldo=data=>advanceBalance({advances:[adiantamento],...data},"e1");
  it("sem folha fechada, o saldo é o valor original",()=>{
    expect(saldo({})).toEqual({original:900,descontado:0,saldo:900});
  });
  it("abate só as parcelas vencidas em folha fechada da própria pessoa",()=>{
    const titulosFolha=[folha("2026-07-21","2026-08-05"),folha("2026-08-06","2026-08-20",{employeeId:"outro"})];
    expect(saldo({titulosFolha})).toEqual({original:900,descontado:300,saldo:600});
  });
  it("quitado: todas as parcelas em folhas fechadas zeram o saldo",()=>{
    const titulosFolha=[folha("2026-07-21","2026-08-05"),folha("2026-08-06","2026-08-20"),folha("2026-08-21","2026-09-05")];
    expect(saldo({titulosFolha})).toEqual({original:900,descontado:900,saldo:0});
  });
  it("folha cancelada ou reaberta não conta como desconto",()=>{
    expect(saldo({titulosFolha:[folha("2026-07-21","2026-08-05",{status:"cancelado"})]}).saldo).toBe(900);
  });
  it("adiantamento legado sem parcelas vence na própria data",()=>{
    const legado={id:"a2",empId:"e1",date:"2026-07-05",amount:300,status:"ativo"};
    expect(advanceBalance({advances:[legado]},"e1").saldo).toBe(300);
    expect(advanceBalance({advances:[legado],titulosFolha:[folha("2026-06-21","2026-07-05")]},"e1")).toEqual({original:300,descontado:300,saldo:0});
  });
  it("ignora adiantamento cancelado e o de outra pessoa",()=>{
    const advances=[{...adiantamento,status:"cancelado"},{...adiantamento,id:"a3",empId:"outro"}];
    expect(advanceBalance({advances},"e1")).toEqual({original:0,descontado:0,saldo:0});
  });
  it("no holerite CLT só abate o adiantamento incluído no título",()=>{
    const clt=ids=>[folha("2026-08-01","2026-08-31",{origem:"holerite_clt",adiantamentoIds:ids})];
    expect(saldo({titulosFolha:clt([])}).descontado).toBe(0);
    expect(saldo({titulosFolha:clt(["a1"])}).descontado).toBe(600);
  });
});
