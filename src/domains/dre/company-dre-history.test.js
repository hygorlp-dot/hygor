import { describe, expect, it } from "vitest";
import { companyDreHistory } from "./company-dre-history.js";

const snapshot=(faturamentoTotal,lucroBruto,lucroLiquido)=>({faturamentoTotal,lucroBruto,lucroLiquido});

describe("histórico do DRE da empresa",()=>{
  it("mostra zero apurado, lacuna e mês de dezembro parcial",()=>{
    const report={source:"canonical_ledger",history:[snapshot(0,0,0),null],current:snapshot(430,200,200)};
    const series=companyDreHistory({year:2026,month:11,report,currentMonth:"2026-12"});
    expect(series[0]).toMatchObject({mes:"Jul/26",available:true,lucroLiquido:0});
    expect(series[1]).toMatchObject({mes:"Ago/26",available:false,faturamentoTotal:null,lucroLiquido:null});
    expect(series[5]).toMatchObject({mes:"Dez/26",partial:true,faturamentoTotal:430,lucroLiquido:200});
  });
  it("preserva o fechamento selecionado e os meses anteriores informados pelo servidor",()=>{
    const report={source:"closed_snapshot",history:[snapshot(550,200,-100)],current:snapshot(1000,300,200)};
    const series=companyDreHistory({year:2026,month:0,report,currentMonth:"2026-01"});
    expect(series[0]).toMatchObject({mes:"Ago/25",lucroLiquido:-100,partial:false});
    expect(series[5]).toMatchObject({mes:"Jan/26",lucroLiquido:200,partial:false});
  });
});
