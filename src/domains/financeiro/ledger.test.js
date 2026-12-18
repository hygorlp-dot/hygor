import {
  buildFinancialLedger, selectDRE, selectCashFlow, selectAccountsReceivable, selectCorporateOperatingCosts,
  selectAccountsPayable, selectCommitments, validateFinancialReconciliation,
  recebimentosDaMedicao, toCents,
} from "./ledger";

test("caixa com corte por data inclui liquidações de outra competência e respeita a obra",()=>{
  const ledger=buildFinancialLedger({
    obras:[{id:"o1"},{id:"o2"}],
    medicoes:[
      {id:"m1",obraId:"o1",competencia:"2026-06",valorPrevisto:600,recebimentos:[
        {id:"r1",valor:500,data:"2026-07-24"},{id:"r2",valor:100,data:"2026-08-01"}]},
      {id:"m2",obraId:"o2",competencia:"2026-06",valorPrevisto:800,
        recebimentos:[{id:"r3",valor:800,data:"2026-07-24"}]},
    ],
    pedidos:[{id:"p1",obraId:"o1",data:"2026-06-25",status:"enviado",itens:[{qtd:1,precoUnit:275}],
      pagamentos:[{id:"pg1",valor:275,data:"2026-07-24",origem:"empresa"}]}],
  });
  const cash=selectCashFlow(ledger,{obraId:"o1",competence:"2026-07",startDate:"2026-07-01",endDate:"2026-07-31"});
  expect(cash).toMatchObject({cashInCents:50000,cashOutCents:27500,balanceCents:22500});
  expect(selectDRE(ledger,{obraId:"o1",competence:"2026-07"}).revenueCents).toBe(0);
  expect(selectCashFlow(ledger,{obraId:"o1",competence:"2026-07",asOfDate:"2026-07-31"}).cashInCents).toBe(50000);
});

const julyFixture = () => ({
  obras:[{id:"obra-1",name:"B2-04",cliente:"Cliente"}],
  medicoes:[{
    id:"med-1",obraId:"obra-1",competencia:"2026-07",valorPrevisto:100000,
    recebido:false,valorRecebido:55000,dataVencimento:"2026-07-31",
    recebimentos:[
      {id:"rec-1",valor:40000,data:"2026-07-10"},
      {id:"rec-2",valor:15000,data:"2026-08-05"},
    ],
  }],
  payments:[{id:"av-1",obraId:"obra-1",date:"2026-07-15",amount:5000,description:"Recebimento direto"}],
  pedidos:[
    {id:"ped-1",obraId:"obra-1",numero:"1",status:"aprovado",data:"2026-07-01",valorTotal:30000},
    {id:"ped-cancelado",obraId:"obra-1",status:"cancelado",data:"2026-07-01",valorTotal:7000},
  ],
  notasFiscais:[{
    id:"nf-1",pedidoId:"ped-1",obraId:"obra-1",numero:"10",status:"aprovada",
    emissao:"2026-07-05",valorBruto:24000,
    pagamentos:[
      {id:"pgnf-1",valor:10000,data:"2026-07-20",transacaoId:"tx-1"},
      {id:"pgnf-2",valor:6000,data:"2026-08-10"},
    ],
  }],
  outrasDesp:[{id:"od-1",obraId:"obra-1",competencia:"2026-07",valor:2000,descricao:"Despesa sem pagamento"}],
  medicoesTerc:[{id:"mt-1",obraId:"obra-1",status:"aprovada",data:"2026-07-08",total:8000}],
  pagsTerceiros:[{id:"pgt-1",medicaoTercId:"mt-1",obraId:"obra-1",date:"2026-07-25",amount:3000}],
  transacoes:[{id:"tx-1",data:"2026-07-20",valor:-10000,status:"conciliado",vinculo:{tipo:"nota",id:"nf-1"}}],
  despesasEmpresa:[],rescisoes:[],
});

const supplementalLabor = [
  {id:"labor:obra-1:2026-07",effect:"cost",amountCents:toCents(12000),date:"2026-07-31",competence:"2026-07",obraId:"obra-1",category:"mao_obra",description:"Mão de obra",sourceType:"ponto",sourceId:"obra-1:2026-07"},
  {id:"benefit:obra-1:2026-07",effect:"cost",amountCents:toCents(1500),date:"2026-07-31",competence:"2026-07",obraId:"obra-1",category:"beneficios",description:"Benefícios",sourceType:"ponto",sourceId:"obra-1:2026-07"},
];

describe("razão financeiro único — fixture julho/2026", () => {
  const ledger = buildFinancialLedger(julyFixture(), { supplementalEvents: supplementalLabor });
  const period = { obraId:"obra-1", competence:"2026-07", startDate:"2026-07-01", endDate:"2026-07-31", asOfDate:"2026-07-31" };

  test("fecha DRE por competência", () => {
    const dre = selectDRE(ledger, period);
    expect(dre.revenueCents).toBe(toCents(100000));
    expect(dre.costCents).toBe(toCents(47500));
    expect(dre.resultCents).toBe(toCents(52500));
    expect(dre.margin).toBe(52.5);
    expect(dre.costByCategory.mao_obra).toBe(12000);
    expect(dre.costBySource.nota_fiscal).toBe(24000);
  });

  test("fecha caixa sem duplicar transação bancária nem campo espelho", () => {
    const cash = selectCashFlow(ledger, period);
    expect(cash.cashInCents).toBe(toCents(45000));
    expect(cash.cashOutCents).toBe(toCents(13000));
    expect(cash.balanceCents).toBe(toCents(32000));
  });

  test("fecha posições e compromisso", () => {
    expect(selectAccountsReceivable(ledger, period).balanceCents).toBe(toCents(60000));
    expect(selectAccountsPayable(ledger, period).balanceCents).toBe(toCents(19000));
    expect(selectCommitments(ledger, period).balanceCents).toBe(toCents(6000));
    expect(ledger.events.filter(event => event.unallocated && event.effect === "cash_in").reduce((sum,event)=>sum+event.amountCents,0)).toBe(toCents(5000));
  });

  test("payments é somente entrada avulsa, nunca custo ou saída", () => {
    const events = ledger.events.filter(event => event.sourceType === "recebimento_avulso");
    expect(events.map(event => event.effect)).toEqual(["cash_in"]);
  });

  test("despesa administrativa é selecionada pelo razão, com estorno líquido", () => {
    const ledger=buildFinancialLedger({despesasEmpresa:[
      {id:"sede",competencia:"2026-07",categoria:"aluguel",valor:900},
      {id:"estorno",competencia:"2026-07",categoria:"aluguel",valor:-150},
    ]});
    const selected=selectCorporateOperatingCosts(ledger,{competence:"2026-07"});
    expect(selected.costCents).toBe(toCents(750));
    expect(selected.costs).toBe(750);
    expect(selected.events).toHaveLength(2);
  });

  test("pedido não entra no DRE e NF não duplica custo no pagamento", () => {
    const dre = selectDRE(ledger, period);
    expect(dre.events.some(event => event.sourceType === "pedido")).toBe(false);
    expect(dre.events.filter(event => event.sourceType === "nota_fiscal").reduce((sum,event)=>sum+event.amountCents,0)).toBe(toCents(24000));
  });

  test("conferência automática fecha cards e detalhes", () => {
    const conference = validateFinancialReconciliation(ledger, period);
    expect(conference.ok).toBe(true);
    expect(conference.checks.every(check => check.ok)).toBe(true);
  });
});

// Achado de 25/08/2026 (ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): despesa
// lançada direto no caixa da obra (material, mão de obra ou terceirizado
// pago com dinheiro da obra) só gerava efeito de caixa - nunca virava custo
// no DRE, mesmo o campo efeitoDRE já dizendo "custo_obra" (ficava preso em
// metadata, nunca lido). Confirmado com o usuário: despesa do caixa da obra
// deve virar custo (de qualquer categoria); aporte nunca vira receita da
// empresa - é aporte de capital na obra, não faturamento.
describe("caixa da obra - despesa vira custo, aporte nunca vira receita", () => {
  test("despesa sem nota/pedido/medição vinculada gera custo E saída de caixa, sem duplicar", () => {
    const ledger = buildFinancialLedger({ caixaObra: [
      { id: "cx-1", obraId: "obra-1", tipo: "despesa", categoria: "mao_obra", data: "2026-07-10", valor: 400, descricao: "Diarista" },
    ] });
    const custo = ledger.events.filter(e => e.sourceType === "caixa_obra" && e.effect === "cost");
    const saida = ledger.events.filter(e => e.sourceType === "caixa_obra" && e.effect === "cash_out");
    expect(custo).toHaveLength(1);
    expect(custo[0]).toMatchObject({ amountCents: toCents(400), obraId: "obra-1", category: "mao_obra" });
    expect(saida).toHaveLength(1);
    expect(saida[0].amountCents).toBe(toCents(400));
    expect(ledger.issues.some(i => i.code === "WORK_CASH_EXPENSE_WITHOUT_DOCUMENT")).toBe(true);
  });

  test("despesa JÁ vinculada a um pagamento existente não duplica o custo (já reconhecido pela nota/pedido)", () => {
    const ledger = buildFinancialLedger({ caixaObra: [
      { id: "cx-2", obraId: "obra-1", tipo: "despesa", categoria: "material", data: "2026-07-10", valor: 500, descricao: "Pagamento nota X", pagamentoId: "pgnf-1", notaFiscalId: "nf-1" },
    ] });
    expect(ledger.events.filter(e => e.sourceType === "caixa_obra" && e.effect === "cost")).toHaveLength(0);
    expect(ledger.events.filter(e => e.sourceType === "caixa_obra" && e.effect === "cash_out")).toHaveLength(1);
    expect(ledger.issues.some(i => i.code === "WORK_CASH_EXPENSE_WITHOUT_DOCUMENT")).toBe(false);
  });

  test("aporte nunca vira receita nem custo - só entrada de caixa", () => {
    const ledger = buildFinancialLedger({ caixaObra: [
      { id: "cx-3", obraId: "obra-1", tipo: "aporte", data: "2026-07-05", valor: 5000, descricao: "Aporte do cliente" },
    ] });
    const eventos = ledger.events.filter(e => e.sourceType === "caixa_obra");
    expect(eventos.map(e => e.effect)).toEqual(["cash_in"]);
  });
});

describe("status econômicos do razão", () => {
  test("arquivamento preserva o compromisso econômico", () => {
    const ledger=buildFinancialLedger({pedidos:[{
      id:"ped-arquivado",obraId:"obra-1",numero:"ARQ-01",status:"arquivado",data:"2026-07-10",valorTotal:1250,
    }]});
    expect(ledger.events).toEqual(expect.arrayContaining([
      expect.objectContaining({effect:"commitment_increase",amountCents:125000,sourceId:"ped-arquivado"}),
    ]));
  });

  // Regressão: purchase-order-commands.js só grava status "rascunho" ou
  // "enviado" para um pedido ativo (nunca "aprovado"/"emitido"). Sem
  // "enviado" em APPROVED_ORDER, todo pedido de compra real ficava
  // permanentemente invisível em "comprometido".
  test("pedido enviado (status real gravado pelo comando de compras) gera compromisso econômico", () => {
    const ledger=buildFinancialLedger({pedidos:[{
      id:"ped-enviado",obraId:"obra-1",numero:"1",status:"enviado",data:"2026-07-10",valorTotal:1250,
    }]});
    expect(ledger.events).toEqual(expect.arrayContaining([
      expect.objectContaining({effect:"commitment_increase",amountCents:125000,sourceId:"ped-enviado"}),
    ]));
  });

  test.each(["estornada","ESTORNADA","reversed","cancelled","rejeitado"]) (
    "status %s não deixa uma despesa produzir custo",status=>{
      const ledger=buildFinancialLedger({outrasDesp:[{
        id:"desp-inativa",obraId:"obra-1",competencia:"2026-07",valor:500,status,
      }]});
      expect(ledger.events.filter(event=>event.sourceId==="desp-inativa")).toEqual([]);
    },
  );

  // Achado de 18/09/2026: medição de terceiro pendente de aprovação do
  // financeiro ("rascunho") ou rejeitada não pode virar custo/obrigação no
  // DRE - só "aprovada" reconhece. Esta exclusão já existia no código antes
  // de qualquer comando gravar esses status de verdade (server/... a
  // aprovação do financeiro só passou a usá-la em 18/09/2026); este teste
  // fecha a lacuna.
  test.each(["rascunho","rejeitada"])(
    "medição de terceiro com status %s não produz custo nem obrigação a pagar no DRE",status=>{
      const ledger=buildFinancialLedger({medicoesTerc:[{
        id:"mt-pendente",obraId:"obra-1",tercId:"t-1",data:"2026-07-08",total:8000,status,
      }]});
      expect(ledger.events.filter(event=>event.sourceId==="mt-pendente")).toEqual([]);
    },
  );
});

describe("compatibilidade e pendências financeiras", () => {
  test("recebimento parcial vale mesmo com booleano falso", () => {
    const data={obras:[{id:"o"}],medicoes:[{id:"m",obraId:"o",competencia:"2026-07",valorPrevisto:1000,recebido:false,recebimentos:[{id:"r",valor:400,data:"2026-07-10"}]}]};
    const ledger=buildFinancialLedger(data);
    expect(selectCashFlow(ledger,{obraId:"o",startDate:"2026-07-01",endDate:"2026-07-31"}).cashInCents).toBe(toCents(400));
    const receivable=selectAccountsReceivable(ledger,{obraId:"o",asOfDate:"2026-07-31"});
    expect(receivable.balanceCents).toBe(toCents(600));
    expect(receivable.items[0].status).toBe("parcial");
  });

  test("campo espelho gera um único recebimento legado", () => {
    const measurement={id:"m",valorPrevisto:1000,valorRecebido:400,dataPagamento:"2026-07-10",recebimentos:[]};
    expect(recebimentosDaMedicao(measurement)).toHaveLength(1);
    const mirrored={...measurement,recebimentos:[{id:"r",valor:400,data:"2026-07-10"}]};
    expect(recebimentosDaMedicao(mirrored)).toHaveLength(1);
  });

  test("pagamento maior que obrigação é rastreado e impede conferência OK", () => {
    const data={notasFiscais:[{id:"nf",obraId:"o",status:"aprovada",emissao:"2026-07-01",valorBruto:100,pagamentos:[{id:"p",valor:120,data:"2026-07-02"}]}]};
    const ledger=buildFinancialLedger(data);
    expect(selectAccountsPayable(ledger,{obraId:"o",asOfDate:"2026-07-31"}).overpaidCents).toBe(toCents(20));
    expect(ledger.issues.find(issue=>issue.code==="PAYABLE_OVERPAID")?.differenceCents).toBe(toCents(20));
    expect(validateFinancialReconciliation(ledger,{obraId:"o",asOfDate:"2026-07-31"}).ok).toBe(false);
  });

  test("rateio divergente registra diferença exata", () => {
    const ledger=buildFinancialLedger({notasFiscais:[{id:"nf",status:"aprovada",emissao:"2026-07-01",valorBruto:10000,rateios:[{id:"r",obraId:"o",valor:9500}]}]});
    expect(ledger.issues.find(issue=>issue.code==="NF_ALLOCATION_MISMATCH")?.differenceCents).toBe(toCents(-500));
    expect(validateFinancialReconciliation(ledger,{obraId:"o"}).ok).toBe(false);
  });
});

describe("posição da nota fiscal rateada entre obras", () => {
  const input = pagamentos => ({
    obras: [{ id: "a" }, { id: "b" }],
    notasFiscais: [{
      id: "rateada", obraId: "a", status: "aprovada", emissao: "2026-01-10",
      valorBruto: 100.01,
      rateios: [
        { id: "a-estrutura", obraId: "a", valor: 30 },
        { id: "a-acabamento", obraId: "a", valor: 20.01 },
        { id: "b-estrutura", obraId: "b", valor: 50 },
      ],
      pagamentos,
    }],
  });

  test("baixas parciais e integral respeitam os rateios, o corte e o centavo residual", () => {
    const data = input([
      { id: "final", valor: 50, data: "2026-03-12", origem: "cliente_direto" },
      { id: "parcial", valor: 50.01, data: "2026-02-12", origem: "empresa", transacaoId: "debito" },
    ]);
    const ledger = buildFinancialLedger(data);
    const asOfDate = "2026-02-28";
    expect(selectDRE(ledger, { obraId: "a", competence: "2026-01" }).costCents).toBe(5001);
    expect(selectDRE(ledger, { obraId: "b", competence: "2026-01" }).costCents).toBe(5000);
    expect(selectAccountsPayable(ledger, { obraId: "a", asOfDate }).balanceCents).toBe(2500);
    expect(selectAccountsPayable(ledger, { obraId: "b", asOfDate }).balanceCents).toBe(2500);
    expect(selectAccountsPayable(ledger, { asOfDate }).balanceCents).toBe(5000);
    expect(selectAccountsPayable(ledger)).toMatchObject({ balanceCents: 0, overpaidCents: 0 });
    expect(ledger.events.filter(item => item.sourceSubId === "parcial").map(item =>
      [item.effect, item.obraId, item.amountCents, item.transactionId])).toEqual([
      ["cash_out", "a", 5001, "debito"],
      ["payable_decrease", "a", 2501, "debito"],
      ["payable_decrease", "b", 2500, "debito"],
    ]);
    expect(selectCashFlow(ledger)).toMatchObject({ cashOutCents: 5001, thirdPartyPaidCents: 5000 });
    expect(ledger.issues.filter(item => item.code === "PAYABLE_OVERPAID")).toHaveLength(0);
  });

  test("preserva a baixa com obra explícita e desconsidera o estorno ao recompor saldos", () => {
    const ledger = buildFinancialLedger(input([
      { id: "b-explicita", obraId: "b", valor: 50, data: "2026-02-01", origem: "empresa" },
      { id: "estornada", valor: 50.01, data: "2026-02-01", origem: "empresa", status: "estornado" },
    ]));
    expect(selectAccountsPayable(ledger, { obraId: "a" }).balanceCents).toBe(5001);
    expect(selectAccountsPayable(ledger, { obraId: "b" }).balanceCents).toBe(0);
    expect(ledger.events.filter(item => item.sourceSubId === "b-explicita").map(item =>
      [item.effect, item.obraId, item.amountCents])).toEqual([
      ["cash_out", "b", 5000], ["payable_decrease", "b", 5000],
    ]);
    expect(ledger.events.some(item => item.sourceSubId === "estornada")).toBe(false);
  });

  test.each([false, true])("prioriza a obra explícita para baixas no mesmo dia · ordem inversa %s", reverse => {
    const payments = [
      { id: "generica", valor: 50.01, data: "2026-02-01", origem: "empresa" },
      { id: "b-explicita", obraId: "b", valor: 50, data: "2026-02-01", origem: "cliente_direto" },
    ];
    const ledger = buildFinancialLedger(input(reverse ? [...payments].reverse() : payments));
    expect(selectAccountsPayable(ledger)).toMatchObject({ balanceCents: 0, overpaidCents: 0 });
    expect(ledger.events.filter(item => item.effect === "payable_decrease")
      .map(item => [item.sourceSubId, item.obraId, item.amountCents]).sort()).toEqual([
      ["b-explicita", "b", 5000], ["generica", "a", 5001],
    ]);
    expect(selectCashFlow(ledger)).toMatchObject({ cashOutCents: 5001, thirdPartyPaidCents: 5000 });
  });

  test("baixa no único rateio mesmo quando a obra principal identifica outro contexto", () => {
    const data = input([{ id: "pg", valor: 100.01, data: "2026-02-01", origem: "empresa" }]);
    data.notasFiscais[0].rateios = [{ id: "b-estrutura", obraId: "b", valor: 100.01 }];
    const ledger = buildFinancialLedger(data);
    expect(selectAccountsPayable(ledger)).toMatchObject({ balanceCents: 0, overpaidCents: 0 });
    expect(ledger.events.filter(item => item.sourceSubId === "pg").map(item =>
      [item.effect, item.obraId, item.amountCents])).toEqual([
      ["cash_out", "a", 10001], ["payable_decrease", "b", 10001],
    ]);
  });
});

describe("retenções explicitamente registradas na nota fiscal", () => {
  const nota = {
    id:"nf-iss",obraId:"a",status:"aprovada",emissao:"2026-07-01",vencimento:"2026-07-20",
    fornecedorNome:"Fornecedor fictício",valorBruto:100,valorLiquido:95,retencoes:{iss:5},
  };

  test("reconhece o bruto e separa o fornecedor da retenção sem duplicar caixa ou custo",()=>{
    const ledger=buildFinancialLedger({notasFiscais:[{
      ...nota,pagamentos:[{id:"fornecedor",valor:95,data:"2026-07-15",origem:"empresa"}],
    }]});
    expect(selectDRE(ledger,{competence:"2026-07"}).costCents).toBe(10000);
    expect(selectCashFlow(ledger).cashOutCents).toBe(9500);
    const {items,balanceCents,overpaidCents}=selectAccountsPayable(ledger);
    expect({balanceCents,overpaidCents}).toEqual({balanceCents:500,overpaidCents:0});
    expect(items).toMatchObject([
      {sourceType:"nota_fiscal",sourceId:"nf-iss",increaseCents:9500,decreaseCents:9500,balanceCents:0},
      {sourceType:"retencao_nota",sourceId:"nf-iss",increaseCents:500,decreaseCents:0,balanceCents:500,dueDate:"",
        events:[{counterparty:"",description:"Retenções da NF nf-iss",metadata:{retentionTypes:["iss"]}}]},
    ]);
  });

  test("preserva o centavo de retenção em rateio com resto e aceita líquido zero",()=>{
    let ledger=buildFinancialLedger({notasFiscais:[{
      ...nota,valorLiquido:99.99,retencoes:{iss:0.01},
      rateios:[{id:"r-a",obraId:"a",valor:50},{id:"r-b",obraId:"b",valor:50}],
      pagamentos:[{id:"parcial",valor:99.99,data:"2026-07-15",origem:"empresa"}],
    }]});
    expect(selectAccountsPayable(ledger,{obraId:"a"}).balanceCents).toBe(1);
    expect(selectAccountsPayable(ledger,{obraId:"b"}).balanceCents).toBe(0);
    expect(selectAccountsPayable(ledger)).toMatchObject({balanceCents:1,overpaidCents:0});
    ledger=buildFinancialLedger({notasFiscais:[{...nota,valorLiquido:0,retencoes:{iss:100}}]});
    expect(selectAccountsPayable(ledger).items).toMatchObject([{sourceType:"retencao_nota",balanceCents:10000}]);
    expect(ledger.issues).toEqual([]);
  });

  test("preserva valor legado inconsistente e sinaliza a retenção sem inferir um título",()=>{
    const ledger=buildFinancialLedger({notasFiscais:[{...nota,retencoes:{iss:4}}]});
    expect(selectAccountsPayable(ledger).items).toMatchObject([{sourceType:"nota_fiscal",balanceCents:10000}]);
    expect(ledger.issues).toMatchObject([{code:"NF_RETENTION_UNRECONCILED",retainedCents:400,netCents:9500}]);
  });
});

describe("pagamento direto do cliente ao fornecedor (D-C)", () => {
  const compra = origem => ({
    obras:[{id:"o",name:"Obra"}],
    pedidos:[{id:"p",obraId:"o",numero:"PC-1",status:"enviado",data:"2026-07-01",origemPagamento:origem,
      itens:[{id:"i",qtd:10,precoUnit:100}]}],
    notasFiscais:[{id:"nf",pedidoId:"p",obraId:"o",numero:"10",status:"aprovada",emissao:"2026-07-05",valorBruto:1000,
      pagamentos:[{id:"pg",valor:1000,data:"2026-07-20",origem}]}],
  });

  test("baixa a conta a pagar, mas não é saída de caixa da empresa", () => {
    const ledger = buildFinancialLedger(compra("cliente_direto"));
    const pagamento = ledger.events.filter(event => event.sourceType === "pagamento_nota");
    expect(pagamento.map(event => event.effect).sort()).toEqual(["payable_decrease", "third_party_payment"]);
    const caixa = selectCashFlow(ledger, {obraId:"o"});
    expect(caixa.cashOutCents).toBe(0);
    expect(caixa.balanceCents).toBe(0);
    expect(caixa.thirdPartyPaidCents).toBe(toCents(1000));
    expect(selectAccountsPayable(ledger, {obraId:"o"}).balanceCents).toBe(0);
    // o custo continua o mesmo: quem pagou não muda a competência
    expect(selectDRE(ledger, {obraId:"o", competence:"2026-07"}).costs).toBe(1000);
  });

  test("pagamento da empresa segue como saída de caixa", () => {
    const ledger = buildFinancialLedger(compra("empresa"));
    const caixa = selectCashFlow(ledger, {obraId:"o"});
    expect(caixa.cashOutCents).toBe(toCents(1000));
    expect(caixa.thirdPartyPaidCents).toBe(0);
  });

  test("pagamento de pedido sem nota, feito pelo cliente, também fica fora do caixa", () => {
    const data = {
      obras:[{id:"o"}],
      pedidos:[{id:"p",obraId:"o",numero:"PC-1",status:"enviado",data:"2026-07-01",itens:[{id:"i",qtd:10,precoUnit:100}],
        pagamentos:[{id:"pg",valor:400,data:"2026-07-10",origem:"cliente_direto"}]}],
    };
    const ledger = buildFinancialLedger(data);
    expect(selectCashFlow(ledger, {obraId:"o"}).cashOutCents).toBe(0);
    expect(selectCashFlow(ledger, {obraId:"o"}).thirdPartyPaidCents).toBe(toCents(400));
  });
});
