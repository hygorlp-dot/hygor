import {
  analyzePurchaseThreeWayMatch,
  createBillingFromTechnicalMeasurement,
  createMonthlyClosingSnapshot,
  isDateInClosedPeriod,
  linkThirdPartyInvoice,
} from "./workflows.js";
import {
  buildFinancialLedger,
  selectAccountsPayable,
  selectCashFlow,
  selectDRE,
  toCents,
} from "./ledger.js";

describe("cadeia pedido → recebimento físico → NF",()=>{
  test("concilia as três pontas sem usar pagamento",()=>{
    const data={
      pedidos:[{id:"p1",status:"enviado",itens:[{qtd:10,qtdRecebida:10,precoUnit:100}]}],
      notasFiscais:[{id:"nf1",pedidoId:"p1",status:"aprovada",valorBruto:1000}],
    };
    expect(analyzePurchaseThreeWayMatch(data,"p1")).toMatchObject({
      ok:true,status:"conciliado",orderedCents:100000,receivedCents:100000,invoicedCents:100000,
    });
  });

  test("sinaliza NF acima do recebimento físico",()=>{
    const data={
      pedidos:[{id:"p1",status:"enviado",itens:[{qtd:10,qtdRecebida:6,precoUnit:100}]}],
      notasFiscais:[{id:"nf1",pedidoId:"p1",status:"aprovada",valorBruto:1000}],
    };
    const match=analyzePurchaseThreeWayMatch(data,"p1");
    expect(match.status).toBe("nf_acima_recebimento");
    expect(match.issues.find(issue=>issue.code==="INVOICE_EXCEEDS_PHYSICAL_RECEIPT")?.differenceCents).toBe(40000);
  });
});

describe("medição técnica → faturamento",()=>{
  test("gera uma medição financeira rastreável e bloqueia duplicidade",()=>{
    const data={medicoesObra:[{
      id:"mt1",obraId:"o1",status:"confirmada",data:"2026-07-20",numero:2,avancoFisico:35,
      itens:[{tarefaId:"t1",nome:"Estrutura",pctConfirmado:35}],
    }],obras:[{id:"o1",contractValue:100000}],medicoes:[]};
    const created=createBillingFromTechnicalMeasurement(data,{
      medicaoTecnicaId:"mt1",valor:1,competencia:"2026-07",dataVencimento:"2026-08-10",
    });
    expect(created.ok).toBe(true);
    expect(created.measurement).toMatchObject({
      id:"fat-mt1",obraId:"o1",medicaoTecnicaId:"mt1",valorPrevisto:35000,competencia:"2026-07",
    });
    expect(created.measurement.snapshotTecnico.faturamento).toMatchObject({cumulativeAmountCents:3500000,alreadyBilledCents:0,incrementalAmountCents:3500000});
    expect(createBillingFromTechnicalMeasurement(
      {...data,medicoes:[created.measurement]},
      {medicaoTecnicaId:"mt1",competencia:"2026-07"},
    ).ok).toBe(false);
  });

  test("fatura apenas o incremento contratual e nunca aceita valor digitado",()=>{
    const data={
      obras:[{id:"o1",contractValue:100000}],
      medicoesObra:[{id:"mt2",obraId:"o1",status:"aprovada",data:"2026-07-31",numero:2,avancoFisico:55,itens:[{tarefaId:"t1",pctConfirmado:55}]}],
      medicoes:[{id:"fat-anterior",obraId:"o1",medicaoTecnicaId:"mt1",tipo:"medicao_tecnica",valorPrevisto:35000,status:"emitida"}],
    };
    const result=createBillingFromTechnicalMeasurement(data,{medicaoTecnicaId:"mt2",valor:999999,competencia:"2026-07"});
    expect(result.ok).toBe(true);
    expect(result.measurement.valorPrevisto).toBe(20000);
    expect(result.measurement.snapshotTecnico.faturamento.incrementalAmountCents).toBe(2000000);
  });
});

describe("folha → título → pagamento",()=>{
  test("reconhece obrigação e caixa sem duplicar o custo do ponto",()=>{
    const data={
      titulosFolha:[{
        id:"tf1",employeeId:"e1",funcionarioNome:"Operador",competencia:"2026-07",
        vencimento:"2026-07-31",liquido:2000,rateiosPorObra:[{obraId:"o1",valor:2000}],
        liquidacoes:[{id:"l1",valor:800,data:"2026-07-30",transacaoId:"tx1"}],
      }],
      pagamentosFolha:[{id:"espelho",employeeId:"e1",valor:800,data:"2026-07-30",transacaoId:"tx1"}],
      transacoes:[{id:"tx1",data:"2026-07-30",valor:-800,status:"conciliado"}],
    };
    const ledger=buildFinancialLedger(data);
    expect(selectAccountsPayable(ledger,{obraId:"o1",asOfDate:"2026-07-31"}).balanceCents).toBe(toCents(1200));
    expect(selectCashFlow(ledger,{obraId:"o1",startDate:"2026-07-01",endDate:"2026-07-31"}).cashOutCents).toBe(toCents(800));
    expect(selectDRE(ledger,{obraId:"o1",competence:"2026-07"}).costCents).toBe(0);
  });
});

describe("terceiro → medição → NF",()=>{
  test("NF vinculada documenta a medição sem duplicar custo e obrigação",()=>{
    const linked=linkThirdPartyInvoice({
      medicoesTerc:[{id:"m1",obraId:"o1",total:5000,status:"aprovada",data:"2026-07-10"}],
      notasFiscais:[{id:"nf1",obraId:"o1",valorBruto:5000,status:"aprovada",emissao:"2026-07-12"}],
    },{medicaoTercId:"m1",notaFiscalId:"nf1"});
    expect(linked.ok).toBe(true);
    const ledger=buildFinancialLedger({
      medicoesTerc:linked.medicoesTerc,notasFiscais:linked.notasFiscais,
    });
    expect(selectDRE(ledger,{obraId:"o1",competence:"2026-07"}).costCents).toBe(toCents(5000));
    expect(selectAccountsPayable(ledger,{obraId:"o1",asOfDate:"2026-07-31"}).balanceCents).toBe(toCents(5000));
  });
});

describe("fechamento mensal imutável",()=>{
  test("confere caixa pela data do pagamento mesmo quando a competência é anterior",()=>{
    const data={
      obras:[{id:"o1"}],
      medicoes:[{id:"m1",obraId:"o1",competencia:"2026-06",valorPrevisto:500,
        recebimentos:[{id:"r1",valor:500,data:"2026-07-24"}]}],
      pedidos:[{id:"p1",obraId:"o1",data:"2026-06-25",status:"enviado",
        itens:[{qtd:1,precoUnit:275}],
        pagamentos:[{id:"pg1",valor:275,data:"2026-07-24",origem:"empresa"}]}],
    };
    const june=createMonthlyClosingSnapshot(data,{competencia:"2026-06"});
    const july=createMonthlyClosingSnapshot(data,{competencia:"2026-07"});
    expect(june.ok).toBe(true);expect(july.ok).toBe(true);
    expect(june.closing.snapshot).toMatchObject({revenueCents:50000,cashInCents:0,cashOutCents:0});
    expect(july.closing.snapshot).toMatchObject({revenueCents:0,cashInCents:50000,cashOutCents:27500,cashBalanceCents:22500});
    expect(july.closing.conference.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({code:"CASH_IN_DETAIL_MATCH",expectedCents:50000,actualCents:50000,ok:true}),
      expect.objectContaining({code:"CASH_OUT_DETAIL_MATCH",expectedCents:27500,actualCents:27500,ok:true}),
      expect.objectContaining({code:"CASH_BALANCE_EQUATION",expectedCents:22500,actualCents:22500,ok:true}),
    ]));
  });

  test("eventIds respeitam a data de corte e não carregam fatos futuros",()=>{
    const supplementalEvents=[
      {
        id:"canonical-july",effect:"cost",amountCents:1000,
        date:"2026-07-31",competence:"2026-07",obraId:"o1",
        category:"outros",description:"Custo de julho",
        sourceType:"canonical_title",sourceId:"july",
      },
      {
        id:"canonical-august",effect:"cost",amountCents:2000,
        date:"2026-08-01",competence:"2026-08",obraId:"o1",
        category:"outros",description:"Custo futuro",
        sourceType:"canonical_title",sourceId:"august",
      },
    ];
    const result=createMonthlyClosingSnapshot(
      {obras:[{id:"o1"}]},
      {competencia:"2026-07",supplementalEvents},
    );
    expect(result.ok).toBe(true);
    expect(result.closing.snapshot.eventIds).toContain("canonical-july");
    expect(result.closing.snapshot.eventIds).not.toContain("canonical-august");
    expect(result.closing.snapshot.eventCount).toBe(
      result.closing.snapshot.eventIds.length,
    );
  });

  test("congela IDs e saldos conferidos e impede segundo fechamento",()=>{
    const data={
      obras:[{id:"o1"}],
      medicoes:[{id:"m1",obraId:"o1",competencia:"2026-07",valorPrevisto:1000}],
      outrasDesp:[{id:"d1",obraId:"o1",competencia:"2026-07",valor:200}],
    };
    const result=createMonthlyClosingSnapshot(data,{
      competencia:"2026-07",actor:{id:"admin",nome:"Administrador"},closedAt:"2026-08-01T10:00:00.000Z",
    });
    expect(result.ok).toBe(true);
    expect(result.closing.snapshot).toMatchObject({
      revenueCents:100000,costCents:20000,resultCents:80000,
    });
    expect(isDateInClosedPeriod(
      {...data,fechamentosFinanceiros:[result.closing]},"2026-07-15",
    )).toBe(true);
    expect(createMonthlyClosingSnapshot(
      {...data,fechamentosFinanceiros:[result.closing]},
      {competencia:"2026-07"},
    ).ok).toBe(false);
  });

  test("rateio inválido comprovadamente posterior não impede fechar a competência anterior",()=>{
    const notasFiscais=[{
      id:"nf-agosto",obraId:"o1",status:"aprovada",emissao:"2026-08-10",competencia:"2026-08",
      valorBruto:100,rateios:[{id:"r1",obraId:"o1",valor:90}],
    }];
    const data={obras:[{id:"o1"}],notasFiscais};
    const july=createMonthlyClosingSnapshot(data,{competencia:"2026-07"});
    expect(july.ok).toBe(true);
    expect(july.closing.snapshot).toMatchObject({costCents:0,payableCents:0,eventCount:0});
    const august=createMonthlyClosingSnapshot(data,{competencia:"2026-08"});
    expect(august.ok).toBe(false);
    expect(august.conference.errors).toMatchObject([{code:"NF_ALLOCATION_MISMATCH",sourceId:"nf-agosto"}]);
  });

  test.each([
    {emissao:"2026-08-10",competencia:"2026-07"},
    {emissao:"2026-07-20",competencia:"2026-08"},
    {competencia:"2026-08"},
    {},
  ])("mantém bloqueio quando a nota pode afetar a posição do fechamento · %j", dates => {
    const data={notasFiscais:[{
      id:"nf",obraId:"o1",status:"aprovada",valorBruto:100,rateios:[{id:"r1",obraId:"o1",valor:90}],
      ...dates,
    }]};
    const result=createMonthlyClosingSnapshot(data,{competencia:"2026-07"});
    expect(result.ok).toBe(false);
    expect(result.conference.errors).toMatchObject([{code:"NF_ALLOCATION_MISMATCH",sourceId:"nf"}]);
  });

  test.each([
    [{pedidoId:"p1"},{pedidos:[{id:"p1",obraId:"o1",status:"enviado",data:"2026-07-10",valorTotal:100}]}],
    [{medicaoTercId:"m1"},{medicoesTerc:[{id:"m1",obraId:"o1",status:"aprovada",data:"2026-07-10",total:100}]}],
    [{pagamentos:[{id:"baixa",data:"2026-07-10",valor:90,origem:"empresa"}]},{}],
  ])("nota posterior com dependência anterior continua em conferência · %j",(link, source)=>{
    const result=createMonthlyClosingSnapshot({
      ...source,notasFiscais:[{
        id:"nf",obraId:"o1",status:"aprovada",valorBruto:100,emissao:"2026-08-10",competencia:"2026-08",
        rateios:[{id:"r1",obraId:"o1",valor:90}],...link,
      }],
    },{competencia:"2026-07"});
    expect(result.ok).toBe(false);
    expect(result.conference.errors.some(issue=>issue.code==="NF_ALLOCATION_MISMATCH")).toBe(true);
  });
});
