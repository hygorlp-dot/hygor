import { expect, it } from "vitest";
import { buildDreBankAudit } from "./dre-bank-audit.js";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";

it("rastreia vínculos exatos, separa aportes e competências e expõe o saldo parcial", () => {
  const month = "2026-11";
  const payments = [
    { id: "current", amount: 100, date: "2026-11-09", competencia: month, categoria: "receita_servicos", efeitoDRE: "receita", transacaoId: "b1" },
    { id: "earlier", amount: 80, date: "2026-11-09", competencia: "2026-10", categoria: "receita_servicos", efeitoDRE: "receita" },
  ];
  const data = {
    payments,
    caixaObra: [{ id: "capital", tipo: "aporte", categoria: "capital_socio", valor: 20, data: "2026-11-09", transacaoId: "b3" }],
    transacoes: [
      { id: "b1", valor: 100, data: "2026-11-09", status: "conciliado" },
      { id: "b2", valor: 70, data: "2026-11-09", status: "parcial" },
      { id: "b3", valor: 20, data: "2026-11-09", status: "conciliado" },
      { id: "b4", valor: -10, data: "2026-11-09", status: "ignorado" },
      { id: "b5", valor: 100, data: "2026-11-09", status: "conciliado" },
    ],
    reconciliationLinks: [{
      kind: "existing_cash_allocation", status: "active", eventId: "recebimento_avulso:earlier:cash",
      transactionId: "b2", amountCents: 6000,
    }],
  };
  const memorial = { receitaCorporativa: payments.map(item => ({ sourceType: "recebimento_avulso", sourceId: item.id })) };
  const result = buildDreBankAudit(data, { events: [] }, 2026, [{ memorial }]);
  expect(result.summary[10]).toEqual({
    movements: 5, explained: 2, pending: 2, ignored: 1, unassigned: 5,
    incomingCents: 29000, outgoingCents: 1000, samePeriodNetCents: 10000,
    otherPeriodNetCents: 6000, outsideDreNetCents: 2000, pendingNetCents: 11000, ignoredNetCents: -1000,
  });
  expect(result.traces['["recebimento_avulso","current"]']).toEqual([
    expect.objectContaining({ id: "b1", cents: 10000 }),
  ]);
  expect(result.traces['["recebimento_avulso","earlier"]']).toEqual([
    expect.objectContaining({ id: "b2", cents: 6000, status: "parcial" }),
  ]);
});

it("rastreia um Pix pago em conjunto por fatura sem contar a entrada novamente",()=>{
  const competence="2026-11";
  const amounts=[18000,20000,20000,25000,35000,118800];
  const rentalInvoices=amounts.map((_,index)=>({
    id:`invoice-${index}`,rentalId:`rental-${index}`,workId:"site",competence,status:"paid",
  }));
  const rentalInvoiceReceipts=rentalInvoices.map((invoice,index)=>({
    id:`receipt-${index}`,invoiceId:invoice.id,rentalId:invoice.rentalId,workId:"site",
    transactionId:"joint-bank",paymentDate:"2026-11-30",amountCents:amounts[index],status:"confirmed",
  }));
  const data={rentalInvoices,rentalInvoiceReceipts,
    pagamentosFolha:[],
    transacoes:[{id:"joint-bank",valor:2368,data:"2026-11-30",status:"conciliado"}],
    payments:[{id:"existing-payment",transacaoId:"joint-bank",date:"2026-11-30",competencia:competence,
      amount:2368,categoria:"receita_locacoes",efeitoDRE:"vinculado",rentalBatchInvoiceIds:rentalInvoices.map(row=>row.id)}],
  };
  const report=buildRequestedDreProjectionRows(data,[{year:2026,month:10,scope:"company_dre",includeMemorial:true}])[0].payload;
  expect(report).toMatchObject({receitaLocacoes:2368,faturamentoTotal:2368,entradasCaixa:2368});
  const result=buildDreBankAudit(data,{events:[]},2026,[report]);
  expect(result.summary[10]).toMatchObject({movements:1,explained:1,samePeriodNetCents:236800,pendingNetCents:0});
  for(const receipt of rentalInvoiceReceipts){
    expect(result.traces[JSON.stringify(["rental_receipt",receipt.id])]).toEqual([
      expect.objectContaining({id:"joint-bank",cents:receipt.amountCents}),
    ]);
  }
});
