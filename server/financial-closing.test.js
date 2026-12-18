import {describe,expect,it} from "vitest";
import {
  monthlyClosingPeriodFromCommand,
  prepareMonthlyClosingRevision,
  prepareMonthlyFinancialClosing,
  previewMonthlyFinancialClosing,
} from "./financial-closing.js";
import { readCompanyDreRevisions } from "./financial-closing-read.js";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import { dreNumericPayroll } from "../src/fixtures/dre-numeric-payroll.js";

const command=(key="close-2026-07-abcdef")=>({
  type:"CLOSE_ACCOUNTING_PERIOD",
  idempotencyKey:key,
  payload:{startsOn:"2026-07-01",endsOn:"2026-07-31"},
});

it("congela a origem e o custo de R$ 12.000 exibido na prévia da folha administrativa",()=>{
  const data=dreNumericPayroll();
  const row=buildRequestedDreProjectionRows(data,[{year:2026,month:6,scope:"company_dre",includeMemorial:true}])[0];
  const parameters={data,command:command(),canonicalDreSnapshot:row,now:"2026-08-01T10:00:00Z"};
  const preview=previewMonthlyFinancialClosing(parameters);
  const closed=prepareMonthlyFinancialClosing(parameters);
  expect(preview.ok).toBe(true);
  expect(closed.ok).toBe(true);
  expect(preview.closing.snapshot).toMatchObject({costCents:1200000,resultCents:-1200000,cashOutCents:0,
    eventIds:["ponto::2026-07-01:2026-07-31:labor"],canonicalDre:{payload:{totalCSP:12000}}});
  expect(closed.closing.snapshot).toEqual(preview.closing.snapshot);
});

it("reabre com autor e motivo, preserva a versão anterior e impede reenvio do fechamento antigo",()=>{
  const actor={id:"finance",nome:"Operadora de teste",role:"financeiro"};
  const reopener={closingId:"fechamento-2026-07",reason:"Corrigir documento de origem."};
  const version={payload:{lucroLiquido:120}};
  const initial=prepareMonthlyFinancialClosing({data:{},command:command(),canonicalDreSnapshot:version,now:"2026-08-01T10:00:00Z"});
  expect(initial.ok).toBe(true);
  expect(prepareMonthlyClosingRevision(initial.data,reopener,{role:"admin"})).toMatchObject({ok:false,status:403});
  expect(prepareMonthlyClosingRevision(initial.data,reopener,{...actor,obraId:"one"})).toMatchObject({ok:false,status:403});
  expect(prepareMonthlyClosingRevision(initial.data,{...reopener,reason:"Curto"},actor)).toMatchObject({ok:false,status:400});
  const changed=prepareMonthlyClosingRevision(initial.data,reopener,actor,"2026-08-02T10:00:00Z");
  expect(changed.closing).toMatchObject({status:"reaberto",revision:{authorId:actor.id,author:actor.nome,reason:reopener.reason},snapshot:initial.closing.snapshot});
  expect(prepareMonthlyClosingRevision(changed.data,reopener,actor)).toMatchObject({ok:false,status:409});
  expect(prepareMonthlyFinancialClosing({data:changed.data,command:command()})).toMatchObject({ok:false,staleAttempt:true});
  const newClose=prepareMonthlyFinancialClosing({data:changed.data,command:command("close-2026-07-new-version"),
    actor:{id:"admin",nome:"Revisor de teste"},canonicalDreSnapshot:{payload:{lucroLiquido:110}},now:"2026-08-03T10:00:00Z"});
  expect(newClose.ok).toBe(true);
  expect(newClose.data.fechamentosFinanceiros[0]).toEqual(changed.closing);
  expect(newClose.closing.id).not.toBe(initial.closing.id);
  expect(readCompanyDreRevisions(newClose.data,2026)).toEqual([expect.objectContaining({
    previousResult:120,revisedResult:110,author:actor.nome,closedBy:"Revisor de teste",reason:reopener.reason,
  })]);
});

it("bloqueia movimentos sem conta e só congela a exceção documental identificada",()=>{
  const actor={id:"admin",nome:"Operadora QA"};
  const now="2026-08-01T09:00:00Z";
  const data={despesasEmpresa:[{id:"d",categoria:"outros",data:"2026-07-18",valor:25}],
    transacoes:[{id:"t",status:"conciliado",data:"2026-07-18",valor:-25}]};
  const params={data,actor,command:command(),now};
  expect(previewMonthlyFinancialClosing(params).controls).toMatchObject({
    ok:false,documentExceptionRequired:true,blockers:[{code:"BANK_UNASSIGNED"}],
  });
  expect(prepareMonthlyFinancialClosing(params)).toMatchObject({ok:false,error:expect.stringContaining("sem conta")});
  data.transacoes[0].contaBancariaId="bank";
  data.contasBancarias=[{id:"bank",nome:"Banco QA"}];
  expect(prepareMonthlyFinancialClosing(params)).toMatchObject({ok:false,error:expect.stringContaining("último dia")});
  data.fechamentosBancarios=[{status:"fechado",contaBancariaId:"bank",dataInicio:"2026-07-01",dataFim:"2026-07-31",
    saldoInicialCentavos:4000,saldoBancoCentavos:1500,saldoCalculadoCentavos:1500,creditosCentavos:0,debitosCentavos:2500}];
  expect(prepareMonthlyFinancialClosing(params)).toMatchObject({ok:false,error:expect.stringContaining("justificativa")});
  params.command.payload.documentException={reason:"O documento foi solicitado ao fornecedor.",
    documents:[JSON.stringify(["despesa_empresa:d",null,2500,"2026-07-18",["missing"]])]};
  const closed=prepareMonthlyFinancialClosing(params);
  expect(closed.closing?.documentException).toEqual({
    reason:params.command.payload.documentException.reason,documentIds:["despesa_empresa:d"],
    approvedById:"admin",approvedBy:"Operadora QA",approvedAt:now,
  });
  expect(data.fechamentosFinanceiros).toBeUndefined();
  data.despesasEmpresa[0].valor=26;
  expect(prepareMonthlyFinancialClosing(params).ok).toBe(false);
});

describe("FIN 9.6 — fechamento mensal auditável",()=>{
  it("aceita somente o mês civil completo",()=>{
    expect(monthlyClosingPeriodFromCommand(command())).toEqual({
      ok:true,competencia:"2026-07",startsOn:"2026-07-01",endsOn:"2026-07-31",
    });
    expect(monthlyClosingPeriodFromCommand({
      ...command(),payload:{startsOn:"2026-07-02",endsOn:"2026-07-31"},
    })).toMatchObject({ok:false});
    expect(monthlyClosingPeriodFromCommand({
      ...command(),payload:{startsOn:"2026-07-01",endsOn:"2026-07-30"},
    })).toMatchObject({ok:false});
    expect(monthlyClosingPeriodFromCommand({
      ...command(),payload:{startsOn:"2028-02-01",endsOn:"2028-02-29"},
    })).toMatchObject({ok:true,competencia:"2028-02"});
  });

  it("congela a conferência incluindo fatos canônicos suplementares",()=>{
    const data={
      obras:[{id:"o1"}],
      medicoes:[{
        id:"m1",obraId:"o1",competencia:"2026-07",valorPrevisto:1000,
        dataEmissao:"2026-07-05",
      }],
      outrasDesp:[{
        id:"d1",obraId:"o1",competencia:"2026-07",valor:200,data:"2026-07-10",
        categoria:"outros",documentos:[{url:"https://docs.example.test/expense.pdf"}],
      }],
    };
    const supplementalEvents=[{
      id:"canonical_title:n1:cost",effect:"cost",amountCents:5000,
      date:"2026-07-12",competence:"2026-07",obraId:"o1",category:"outros",
      description:"Custo nativo",sourceType:"canonical_title",sourceId:"n1",
    }];

    const canonicalDreSnapshot={
      sourceId:"2026-07:mes:company_dre",
      canonicalRevision:"rev-canonical",
      sourceRevision:"rev-data",
      projectionVersion:"v-test",
      payload:{ym:"2026-07",laborTotal:300,custoLocacoes:50,lucroLiquido:450},
    };
    const result=prepareMonthlyFinancialClosing({
      data,command:command(),actor:{id:"admin-1",nome:"Administrador"},
      supplementalEvents,canonicalDreSnapshot,requireCanonicalDre:true,
      now:"2026-08-01T09:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    expect(result.idempotent).toBe(false);
    expect(result.closing).toMatchObject({
      id:"fechamento-2026-07",
      competencia:"2026-07",
      status:"fechado",
      fechadoPorId:"admin-1",
      idempotencyKey:"close-2026-07-abcdef",
      canonicalCommand:"CLOSE_ACCOUNTING_PERIOD",
      snapshot:{
        revenueCents:100000,
        costCents:25000,
        resultCents:75000,
      },
    });
    expect(result.closing.snapshot.eventIds).toContain("canonical_title:n1:cost");
    expect(result.closing.snapshot.canonicalDre).toMatchObject({
      sourceId:"2026-07:mes:company_dre",
      canonicalRevision:"rev-canonical",
      payload:{laborTotal:300,custoLocacoes:50,lucroLiquido:450},
    });
    expect(result.closing.conference.checks.every(check=>check.ok)).toBe(true);
    expect(result.data.fechamentosFinanceiros).toHaveLength(1);
  });

  it("caminho autoritativo recusa fechamento sem projeção DRE canônica",()=>{
    const result=prepareMonthlyFinancialClosing({
      data:{},command:command(),actor:{id:"admin"},requireCanonicalDre:true,
    });
    expect(result).toMatchObject({ok:false});
    expect(result.error).toMatch(/projeção canônica do DRE é obrigatória/i);
  });

  it("prévia usa a mesma conferência sem mutar o dataset",()=>{
    const data={
      medicoes:[{
        id:"m1",obraId:"o1",competencia:"2026-07",valorPrevisto:500,
        dataEmissao:"2026-07-05",
      }],
      fechamentosFinanceiros:[],
    };
    const before=structuredClone(data);
    const preview=previewMonthlyFinancialClosing({
      data,command:command(),actor:{id:"admin"},
      canonicalDreSnapshot:{
        sourceId:"2026-07:mes:company_dre",
        canonicalRevision:"rev-1",sourceRevision:"src-1",
        projectionVersion:"v1",payload:{lucroLiquido:500},
      },
      requireCanonicalDre:true,
      now:"2026-08-01T08:00:00.000Z",
    });

    expect(preview).toMatchObject({
      ok:true,alreadyClosed:false,
      period:{competencia:"2026-07"},
      closing:{
        status:"fechado",
        snapshot:{revenueCents:50000,canonicalDre:{canonicalRevision:"rev-1"}},
      },
    });
    expect(data).toEqual(before);
    expect(data.fechamentosFinanceiros).toHaveLength(0);
  });

  it("prévia de competência já fechada devolve o registro existente sem recriar",()=>{
    const existing={
      id:"fechamento-2026-07",competencia:"2026-07",status:"fechado",
      fechadoEm:"2026-08-01T07:00:00.000Z",snapshot:{resultCents:123},
      conference:{checks:[{code:"ok",ok:true}]},
    };
    const preview=previewMonthlyFinancialClosing({
      data:{fechamentosFinanceiros:[existing]},
      command:command(),actor:{id:"admin"},requireCanonicalDre:true,
    });
    expect(preview).toMatchObject({ok:true,alreadyClosed:true,closing:existing});
  });

  it("mesma chave é idempotente e chave diferente não duplica a competência",()=>{
    const first=prepareMonthlyFinancialClosing({
      data:{},command:command(),actor:{id:"admin"},
      now:"2026-08-01T09:00:00.000Z",
    });
    expect(first.ok).toBe(true);

    const replay=prepareMonthlyFinancialClosing({
      data:first.data,command:command(),actor:{id:"admin"},
      now:"2026-08-01T10:00:00.000Z",
    });
    expect(replay).toMatchObject({ok:true,idempotent:true});
    expect(replay.data.fechamentosFinanceiros).toHaveLength(1);
    expect(replay.closing.fechadoEm).toBe("2026-08-01T09:00:00.000Z");

    const duplicate=prepareMonthlyFinancialClosing({
      data:first.data,command:command("close-2026-07-other-key"),actor:{id:"admin"},
    });
    expect(duplicate).toMatchObject({ok:false});
    expect(duplicate.error).toMatch(/já possui fechamento/i);
  });

  it("não prepara fechamento quando o razão derivado possui erro de conferência",()=>{
    const data={
      medicoes:[{
        id:"m1",obraId:"o1",competencia:"2026-07",valorPrevisto:100,
        recebimentos:[
          {id:"r1",valor:100,data:"2026-07-10"},
          {id:"r2",valor:10,data:"2026-07-11"},
        ],
      }],
    };
    const result=prepareMonthlyFinancialClosing({data,command:command(),actor:{id:"admin"}});
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/pendências financeiras/i);
    expect(result.conference.ok).toBe(false);
  });
});
