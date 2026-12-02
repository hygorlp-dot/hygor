import {describe,expect,it} from "vitest";
import {dreEquipmentDetailRows} from "./equipment-detail.js";

describe("detalhamento de equipamentos do DRE",()=>{
  it("expõe somente as parcelas que já compõem o consolidado, preservando competência e centavos",()=>{
    const rows=dreEquipmentDetailRows({per0:"2026-11-01",equipReceita:10225,equipRepasseTerceiros:450,
      equipManutencao:209.99,equipCustoEmpresa:660});
    expect(rows.map(row=>[row.natureza,row.valor])).toEqual([
      ["faturamento",10225],["custo",450],["custo",209.99],["custo",0.01],
    ]);
    expect(rows.every(row=>row.competencia==="2026-11"&&row.obraId===""&&row.data==="")).toBe(true);
  });

  it("mantém o sinal dos ajustes e omite parcelas zeradas",()=>{
    expect(dreEquipmentDetailRows({ym:"2026-12",equipReceita:230,equipCustoEmpresa:0})
      .map(row=>[row.natureza,row.valor])).toEqual([["faturamento",230]]);
    expect(dreEquipmentDetailRows({ym:"2026-12",equipCustoEmpresa:-15,equipManutencao:-15})
      .map(row=>[row.natureza,row.valor])).toEqual([["custo",-15]]);
    expect(dreEquipmentDetailRows({})).toEqual([]);
  });
});
