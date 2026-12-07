import { describe, expect, it } from "vitest";
import { checkMrcOwnershipDre, prepareMrcEquipmentOwnership } from "./20261201-mrc-equipment-ownership.mjs";

const options={companyId:"mrc",transferOwnerIds:["hygor","arcd"],protectedOwnerIds:["gustavo"],at:"2026-12-01T20:00:00Z"};
const frozen={faturamentoTotal:1480,receitaLocacoes:1480,repasseEquipamentosTerceiros:500,lucroLiquido:980};
const closing=competencia=>({id:competencia,competencia,status:"fechado",snapshot:{canonicalDre:{payload:frozen}}});
const fixture=()=>{
  const equipamentos=["hygor","arcd","gustavo","outro"].map(id=>({id,proprietarioId:id,version:2,tarifas:{mes:200}}));
  const rentalInvoices=equipamentos.map(({id})=>({id:`invoice-${id}`,rentalId:id,workId:"client",competence:"2026-11",status:"paid"}));
  return {equipamentos,rentalInvoices,fechamentosFinanceiros:[closing("2026-10")],
    proprietariosEquip:equipamentos.map(({id})=>({id})),
    equipmentUnits:equipamentos.map(({id})=>({id:`unit-${id}`,ownerId:id,legacySourceId:id})),
    locacoesEquip:equipamentos.map(({id})=>({id,equipamentoId:id,obraId:"client",inicio:"2026-11-01"})),
    rentalInvoiceReceipts:rentalInvoices.filter(invoice=>invoice.rentalId!=="outro").map(({id,rentalId,workId},index)=>({
      id:`receipt-${id}`,invoiceId:id,rentalId,workId,status:"confirmed",transactionId:`bank-${id}`,
      paymentDate:"2026-11-30",amountCents:[118800,118000,66000][index],
    })),
  };
};

describe("correção local de titularidade da MRC",()=>{
  it("corrige somente os vínculos autorizados, preserva Gustavo e recalcula só o repasse aplicável",()=>{
    const data=fixture();
    const original=structuredClone(data);
    const plan=prepareMrcEquipmentOwnership(data,options);
    expect(plan.changes.map(change=>change.id)).toEqual(["hygor","arcd","unit-hygor","unit-arcd"]);
    expect(plan.after.equipamentos[0]).toMatchObject({id:"hygor",proprietarioId:"",version:3,tarifas:{mes:200}});
    expect(plan.after.equipamentos[2]).toEqual(original.equipamentos[2]);
    expect(plan.after.equipamentos[3]).toEqual(original.equipamentos[3]);
    expect(plan.after.equipmentUnits[0]).toMatchObject({id:"unit-hygor",ownerId:"",version:1});
    expect(data).toEqual(original);
    expect(plan.after.rentalInvoices).toEqual(original.rentalInvoices);
    expect(prepareMrcEquipmentOwnership(plan.after,options).changes).toEqual([]);
    const report=checkMrcOwnershipDre(data,plan.after);
    expect(report).toMatchObject({closedMonths:1,novemberClosed:false,
      before:{rentalRevenue:3028,repasses:3028},after:{rentalRevenue:3028,repasses:660}});
  });

  it("mantém o valor publicado no relatório fechado mesmo após corrigir o cadastro",()=>{
    const data=fixture();
    data.fechamentosFinanceiros.push(closing("2026-11"));
    const {after}=prepareMrcEquipmentOwnership(data,options);
    expect(after.fechamentosFinanceiros).toEqual(data.fechamentosFinanceiros);
    const report=checkMrcOwnershipDre(data,after);
    expect(report).toMatchObject({closedMonths:2,novemberClosed:true});
    expect(report.after).toEqual(report.before);
    expect(report.after.repasses).toBe(500);
  });

  it("rejeita empresa diferente, proprietário desconhecido ou protegido",()=>{
    const data=fixture();
    for(const invalid of [{companyId:"arcd"},{transferOwnerIds:["não-conferido"]},{transferOwnerIds:["gustavo"]}]){
      expect(()=>prepareMrcEquipmentOwnership(data,{...options,...invalid})).toThrow();
    }
  });
});
