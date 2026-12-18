import {describe, expect, it} from "vitest";
import {applyOperationalCommand, OPERATIONAL_COMMAND} from "../src/domains/sync/operational-commands.js";
import {prepareCumulativeRevenueAdjustment} from "../src/domains/financeiro/contract-revenue-adjustment.js";
import {buildFinancialLedger,selectAccountsReceivable,selectCashFlow,selectDRE} from "../src/domains/financeiro/ledger.js";
import {applyReconciliationCommand} from "./reconciliation-command.js";
import {buildRequestedDreProjectionRows} from "./dre-projection.js";
import {canonicalDreEvents} from "./financial-dre-integration.js";
import {buildClientContractPosition} from "./client-portal-contract.js";

const actor={id:"finance-qa",role:"financeiro"};
const run=(data,type,idempotencyKey,payload,expectedVersion)=>{
  const result=applyOperationalCommand(data,{type,idempotencyKey,payload,expectedVersion,actorId:actor.id});
  expect(result.ok,result.reason).toBe(true);
  return result;
};
const work={id:"obra-qa",contractType:"fixed_labor",contractValue:1000};

describe("candidata de reconhecimento contratual",()=>{
  it.each([false,true])("separa previsão, exigibilidade, baixa bancária e passivo (baixa antes da cobrança: %s)", early=>{
    const generate={obraId:work.id,measurements:[{
      id:"entrada",numeroParcela:"E",competencia:"2026-02",dataVencimento:"2026-03-15",valorPrevisto:200,
    }]};
    let {data}=run({obras:[work]},OPERATIONAL_COMMAND.CLIENT_MEASUREMENTS_GENERATED,"gerar-entrada",generate);
    expect(run(data,OPERATIONAL_COMMAND.CLIENT_MEASUREMENTS_GENERATED,"gerar-entrada",generate).idempotent).toBe(true);
    const regenerate = overwrite => applyOperationalCommand(data,{
      type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENTS_GENERATED,idempotencyKey:`gerar-${overwrite}`,actorId:actor.id,
      payload:{...generate,overwrite,measurements:[{...generate.measurements[0],id:"nova-entrada"}]},
    });
    expect(regenerate(false)).toMatchObject({ok:false,reason:expect.stringContaining("Já existe")});
    const balances=()=>{
      const ledger=buildFinancialLedger(data);
      return {
        revenue:selectDRE(ledger).revenueCents,cash:selectCashFlow(ledger).cashInCents,
        receivable:selectAccountsReceivable(ledger).balanceCents,
        liability:ledger.events.filter(event=>event.effect==="contract_liability_increase").reduce((sum,event)=>sum+event.amountCents,0),
      };
    };
    expect(balances()).toEqual({revenue:0,cash:0,receivable:0,liability:0});
    const bill=()=>{
      ({data}=run(data,OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,"fatura-entrada",{measurement:{
        id:"entrada",obraId:work.id,billingDetails:{documento:"COB-01",emissao:"2026-03-05",vencimento:"2026-03-15"},
      }},data.medicoes[0].version));
    };
    const bankImport={statement:{id:"extrato",arquivo:"qa.ofx",contaBancariaId:"qa"},transactions:[{
      id:"pix",fitid:"pix-qa",chave:"fit:pix-qa",contaBancariaId:"qa",
      data:early?"2026-03-01":"2026-03-10",descricao:"Entrada contratual de teste",valor:200,
    }]};
    if(!early){
      bill();
      expect(balances()).toEqual({revenue:0,cash:0,receivable:20000,liability:20000});
      expect(regenerate(true)).toMatchObject({ok:false,reason:expect.stringContaining("Cancele a cobrança")});
      const erased=applyOperationalCommand(data,{
        type:OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_SAVED,idempotencyKey:"apagar-emissao",actorId:actor.id,
        expectedVersion:data.medicoes[0].version,
        payload:{measurement:{id:"entrada",obraId:work.id,billingDetails:{documento:"",emissao:""}}},
      });
      expect(erased).toMatchObject({ok:false,reason:expect.stringContaining("Cancele a cobrança")});
      const position = asOf => buildClientContractPosition({data,projectId:work.id,asOf}).payload;
      expect(position("2026-02-28").openInstallments).toEqual([]);
      expect(position("2026-03-05").openInstallments).toMatchObject([{id:"entrada",amount:200,paid:0,balance:200}]);
    }
    ({data}=run(data,OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED,"importar-01",bankImport));
    const command={type:"CONFIRM_RECEIPT",payload:{transactionId:"pix",targetType:"medicao",targetId:"entrada"}};
    const confirmed=applyReconciliationCommand(data,command,actor);
    expect(confirmed.resumo.ok,confirmed.resumo.motivo).toBe(true);
    data=confirmed.data;
    expect(applyReconciliationCommand(data,command,actor).resumo.ok).toBe(false);
    if(early){
      expect(balances()).toEqual({revenue:0,cash:20000,receivable:0,liability:20000});
      bill();
    }
    ({data}=run(data,OPERATIONAL_COMMAND.BANK_TRANSACTIONS_IMPORTED,"reimportar-01",{
      statement:{...bankImport.statement,id:"extrato-2"},
      transactions:[{...bankImport.transactions[0],id:"pix-2"}],
    }));
    expect(data.transacoes).toHaveLength(1);
    expect(data.medicoes[0].recebimentos).toHaveLength(1);
    expect(balances()).toEqual({revenue:0,cash:20000,receivable:0,liability:20000});
    expect(buildClientContractPosition({data,projectId:work.id,asOf:"2026-03-10"}).payload.openInstallments).toEqual([]);
    const [before,after]=buildRequestedDreProjectionRows(data,[
      {year:2026,month:1,scope:"company_dre"},{year:2026,month:2,scope:"company_dre"},
    ]);
    expect([before.payload.faturamentoTotal,after.payload.faturamentoTotal,after.payload.entradasCaixa]).toEqual([0,0,200]);
  });

  const assessment={
    method:"ajuste_cumulativo",obraId:work.id,contractId:"CTR-1",contractRevisionId:"REV-2",
    obligationId:"entrega-integrada",amendmentId:"ADT-1",effectiveDate:"2026-03-05",progressDate:"2026-03-05",
    progressBps:4000,revisedPriceCents:120000,previouslyRecognizedCents:40000,
    approvalEvidenceId:"TERMO-01",progressEvidenceId:"BOLETIM-40",rationale:"Preço alterado na mesma obrigação, com 40% reconfirmados.",
  };
  it("calcula ajuste cumulativo isolado com trilha e aceita recomposição sem caixa ou cobrança novos",()=>{
    const result=prepareCumulativeRevenueAdjustment(assessment);
    expect(result).toMatchObject({ok:true,cumulativeCents:48000,deltaCents:8000});
    const data={obras:[work],medicoes:[{id:"original",obraId:work.id,competencia:"2026-02",valorPrevisto:400}]};
    const events=[result.event,prepareCumulativeRevenueAdjustment(assessment).event];
    const ledger=buildFinancialLedger(data,{supplementalEvents:events});
    expect(selectDRE(ledger).revenueCents).toBe(48000);
    expect(selectCashFlow(ledger).cashInCents).toBe(0);
    expect(selectAccountsReceivable(ledger).balanceCents).toBe(40000);
    const [march]=buildRequestedDreProjectionRows(data,[{year:2026,month:2,scope:"company_dre",includeMemorial:true}],[result.event]);
    expect(march.payload.faturamentoTotal).toBe(80);
    expect(march.payload.memorial.faturamentoObras).toMatchObject([{amountCents:8000,date:"2026-03-05",sourceId:"ADT-1",
      metadata:{contractRevisionId:"REV-2",progressEvidenceId:"BOLETIM-40",rationale:assessment.rationale}}]);
  });
  it.each([
    {method:"prospectivo"}, {method:"contrato_separado"}, {progressDate:"2026-03-04"}, {progressEvidenceId:""},
  ])("requer suporte ao ajuste cumulativo explícito (%j)", patch=>{
    expect(prepareCumulativeRevenueAdjustment({...assessment,...patch}).ok).toBe(false);
  });
  it("prepara supressão com efeito negativo em receita e conserva centavos",()=>{
    const result=prepareCumulativeRevenueAdjustment({...assessment,revisedPriceCents:95001});
    expect(result).toMatchObject({cumulativeCents:38000,deltaCents:-2000,event:{effect:"revenue_reversal",amountCents:2000}});
  });

  it("reconhece a obrigação entregue de R$ 1.000 pelo boletim comprovado, separada da baixa e dos espelhos",()=>{
    const data={
      obras:[{...work,contractValue:2500}],
      comercial:{contratos:[{id:"ctr-assinado",obraId:work.id,valor:2500,status:"assinado"}]},
      medicoesObra:[{id:"aceite-40",obraId:work.id,status:"aprovada",data:"2026-02-20",avancoFisico:40}],
    };
    const billed=run(data,OPERATIONAL_COMMAND.CLIENT_MEASUREMENT_BILLED,"cobrar-boletim",{medicaoTecnicaId:"aceite-40"}).data;
    const [measurement]=billed.medicoes;
    expect(measurement.snapshotTecnico).toMatchObject({medicaoId:"aceite-40",avancoFisico:40,contrato:{sourceId:"ctr-assinado"}});
    const canonical=canonicalDreEvents({titles:[{id:"mirror",obra_id:work.id,original_amount:1000,
      direction:"receivable",competence:"2026-02-20",metadata:{legacyId:measurement.id,financialKind:"revenue"}}]});
    const legacyAfterReversal={...measurement,valorRecebido:400,dataPagamento:"2026-03-02",
      recebimentos:[{id:"baixa",valor:400,data:"2026-03-02",status:"estornado"}]};
    const rebuilt=buildFinancialLedger({...billed,medicoes:[legacyAfterReversal]},{supplementalEvents:canonical.events});
    expect(selectDRE(rebuilt,{competence:"2026-02"}).revenueCents).toBe(100000);
    expect(selectDRE(rebuilt,{competence:"2026-03"}).revenueCents).toBe(0);
    expect(selectCashFlow(rebuilt).cashInCents).toBe(0);
    expect(selectAccountsReceivable(rebuilt).balanceCents).toBe(100000);
  });
});
