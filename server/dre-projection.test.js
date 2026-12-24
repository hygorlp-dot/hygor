import {describe,expect,it} from "vitest";
import {buildDreProjectionRows,buildRequestedDreProjectionRows} from "./dre-projection.js";

// Mesmo cenário e valores de src/domains/dre/calculations.test.js:
// MRC só inclui receita e repasse de locação recebidos (scope "empresa" e
// "company_dre", mesma base) a partir de 11/2026; manutenção e caixa
// permanecem em outubro, e a ARCD (origem) continua enxergando o mês inteiro.
describe("buildRequestedDreProjectionRows — corte de novembro das locações da MRC", () => {
  it("separa a locação calculada e as faturas da MRC no corte de novembro sem mover manutenção nem caixa", () => {
    const transfer = {status: "active", role: "destination", sourceCompanyId: "arcd", destinationCompanyId: "mrc"};
    const data = {
      obras: [],
      rentalCompanyTransfer: transfer,
      equipamentos: [
        {id: "fleet", nome: "Equipamento", tarifas: {dia: 100}},
        {id: "third", nome: "Equipamento terceiro", proprietarioId: "owner-1", tarifas: {dia: 80}},
      ],
      locacoesEquip: [
        {id: "spanning", equipamentoId: "fleet", inicio: "2026-10-31", fim: "2026-11-01", quantidade: 1, status: "ativa", descontoPct: 10},
        {id: "third-spanning", equipamentoId: "third", inicio: "2026-10-31", fim: "2026-11-01", quantidade: 1, status: "ativa"},
      ],
      rentalInvoices: [
        {id: "inv-oct", rentalId: "third-spanning", workId: "w1", competence: "2026-10", status: "paid", netAmountCents: 8000},
        {id: "inv-nov", rentalId: "third-spanning", workId: "w1", competence: "2026-11", status: "paid", netAmountCents: 8000},
      ],
      rentalInvoiceReceipts: [
        // Baixa de fatura 2026-10 paga em 2026-11: segue fora da DRE da MRC pela competência da fatura.
        {id: "rec-oct", invoiceId: "inv-oct", rentalId: "third-spanning", workId: "w1", transactionId: "pix-oct", status: "confirmed", amountCents: 8000, paymentDate: "2026-11-05"},
        {id: "rec-nov", invoiceId: "inv-nov", rentalId: "third-spanning", workId: "w1", transactionId: "pix-nov", status: "confirmed", amountCents: 8000, paymentDate: "2026-11-10"},
      ],
      transacoes: [
        {id: "pix-oct", valor: 80, status: "conciliado"},
        {id: "pix-nov", valor: 80, status: "conciliado"},
      ],
      manutencoesEquip: [{id: "maintenance", equipamentoId: "fleet", data: "2026-10-31", custo: 30}],
      payments: [{id: "registered", date: "2026-10-31", competencia: "2026-10", amount: 50, categoria: "receita_locacoes", efeitoDRE: "vinculado"}],
    };
    const requests = [9, 10].map(month => ({year: 2026, month, scope: "empresa"}));
    const [october, november] = buildRequestedDreProjectionRows(data, requests).map(row => row.payload);
    // Receita de locação pelo recebido, igual à DRE da empresa abaixo.
    expect(october).toMatchObject({
      equipReceita: 0, equipReceitaCompetencia: 0,
      equipRepasseTerceiros: 0, equipManutencao: 30, equipCustoEmpresa: 30,
      equipLucro: -30, faturamento: 0, totalCustos: 30, recebido: 50, lucroBruto: -30,
    });
    expect(november).toMatchObject({
      equipReceita: 80, equipReceitaCompetencia: 170,
      equipRepasseTerceiros: 80, equipManutencao: 0, equipCustoEmpresa: 80,
      equipLucro: 0, faturamento: 80, totalCustos: 80, recebido: 0, lucroBruto: 0,
    });
    const [arcdOctober] = buildRequestedDreProjectionRows({...data, rentalCompanyTransfer: {...transfer, role: "source"}}, requests);
    expect(arcdOctober.payload).toMatchObject({
      equipReceita: 80, equipReceitaCompetencia: 170,
      equipRepasseTerceiros: 80, equipManutencao: 30, equipCustoEmpresa: 110,
      equipLucro: -30, faturamento: 80, totalCustos: 110, recebido: 50, lucroBruto: -30,
    });
    const [companyOctober, companyNovember] = buildRequestedDreProjectionRows(data, [
      {year: 2026, month: 9, scope: "company_dre"},
      {year: 2026, month: 10, scope: "company_dre"},
    ]).map(row => row.payload);
    expect(companyOctober).toMatchObject({
      receitaLocacoes: 0, repasseEquipamentosTerceiros: 0, manutencaoLocacoes: 30, entradasCaixa: 50,
    });
    expect(companyNovember).toMatchObject({
      receitaLocacoes: 80, repasseEquipamentosTerceiros: 80, manutencaoLocacoes: 0,
    });
    const [arcdCompanyOctober] = buildRequestedDreProjectionRows(
      {...data, rentalCompanyTransfer: {...transfer, role: "source"}},
      [{year: 2026, month: 9, scope: "company_dre"}],
    );
    expect(arcdCompanyOctober.payload).toMatchObject({
      receitaLocacoes: 80, repasseEquipamentosTerceiros: 80, manutencaoLocacoes: 30, entradasCaixa: 50,
    });
  });

  it("impede que espelho de pagamento da mesma baixa de outubro vaze como receita avulsa na MRC", () => {
    const data = {
      obras: [],
      rentalCompanyTransfer: {status: "active", role: "destination", sourceCompanyId: "arcd", destinationCompanyId: "mrc"},
      equipamentos: [{id: "third", nome: "Equipamento terceiro", proprietarioId: "owner-1", tarifas: {dia: 80}}],
      locacoesEquip: [{id: "r1", equipamentoId: "third", inicio: "2026-10-01", fim: "2026-10-01", status: "encerrada"}],
      rentalInvoices: [{id: "inv-oct", rentalId: "r1", workId: "w1", competence: "2026-10", status: "paid", netAmountCents: 8000}],
      rentalInvoiceReceipts: [{id: "rec-oct", invoiceId: "inv-oct", rentalId: "r1", workId: "w1", transactionId: "pix-oct", status: "confirmed", amountCents: 8000, paymentDate: "2026-11-05"}],
      transacoes: [{id: "pix-oct", valor: 80, status: "conciliado"}],
      payments: [{id: "mirror-oct", transacaoId: "pix-oct", date: "2026-11-05", competencia: "2026-10", amount: 80, categoria: "receita_locacoes", efeitoDRE: "receita", conciliado: true}],
    };
    const [companyOctober] = buildRequestedDreProjectionRows(data, [{year: 2026, month: 9, scope: "company_dre"}]);
    expect(companyOctober.payload).toMatchObject({receitaLocacoes: 0, repasseEquipamentosTerceiros: 0});
  });
});

// Regressão: `yearsInData` usava uma regex com barra invertida duplicada
// (`/^(20\\d{2})-\\d{2}/`), que nunca casa com uma data real. Isso fazia a
// materialização integral do DRE (usada na sincronização/homologação da
// sombra financeira) ignorar todo ano anterior ao ano corrente, mesmo
// havendo pedidos, medições, despesas ou ponto lançados em anos passados.
describe("buildDreProjectionRows — cobertura de anos anteriores", () => {
  it("inclui competências de um ano anterior quando há pedidos datados nele", () => {
    const previousYear = new Date().getFullYear() - 1;
    const data = {
      obras: [],
      pedidos: [
        {id: "p1", obraId: "obra-1", status: "aprovado", data: `${previousYear}-03-10`, valor: 1000},
      ],
    };
    const rows = buildDreProjectionRows(data);
    const hasPreviousYearRow = rows.some(row => row.year === previousYear);
    expect(hasPreviousYearRow).toBe(true);
  });
});

describe("buildDreProjectionRows — pagamento direto do cliente (D-C)", () => {
  it("a DRE do servidor também deixa o cliente_direto fora das saídas de caixa", () => {
    const year = new Date().getFullYear() - 1;
    const build = origem => buildDreProjectionRows({
      obras: [{id: "obra-1", name: "Obra 1"}],
      pedidos: [{id: "p1", obraId: "obra-1", numero: "PC-1", status: "enviado", data: `${year}-03-01`, itens: [{id: "i", qtd: 1, precoUnit: 800}]}],
      notasFiscais: [{id: "nf1", pedidoId: "p1", obraId: "obra-1", numero: "10", status: "aprovada", emissao: `${year}-03-05`, valorBruto: 800,
        pagamentos: [{id: "pg1", valor: 800, data: `${year}-03-20`, origem}]}],
    });
    const saidas = rows => rows.filter(row => row.year === year).reduce((soma, row) => soma + JSON.stringify(row).split('"saidasCaixa":').slice(1).reduce((s, trecho) => s + Number(trecho.match(/^-?[\d.]+/)?.[0] || 0), 0), 0);
    expect(saidas(build("cliente_direto"))).toBe(0);
    expect(saidas(build("empresa"))).toBeGreaterThan(0);
  });
});

// Mesmo cenário de src/domains/dre/calculations.test.js (avanço físico oficial):
// a DRE gravada pelo servidor usa a medição técnica aprovada e ignora canceladas.
describe("buildRequestedDreProjectionRows — avanço físico oficial", () => {
  it("medição técnica aprovada manda e a medição cancelada não conta", () => {
    const [row] = buildRequestedDreProjectionRows({
      obras: [{id: "o1", name: "Obra 1"}],
      medicoesObra: [{id: "t1", obraId: "o1", status: "aprovada", avancoFisico: 60}, {id: "t2", obraId: "o1", status: "cancelada", avancoFisico: 95}],
      medicoes: [{id: "m1", obraId: "o1", tipo: "percentual", percentualAcumulado: 80, status: "cancelada"}],
    }, [{year: 2026, month: 8, period: "mes", scope: "o1"}]);
    expect(row.payload.pctAvanco).toBe(60);
  });
});

// Mesmo cenário de src/domains/dre/calculations.test.js ("documento emitido
// depois do mês da competência"): a DRE gravada pelo servidor também põe a NF e
// a medição no mês da competência, e não no mês da emissão.
describe("buildRequestedDreProjectionRows — documento emitido depois da competência", () => {
  it("NF e medição de competência julho emitidas em agosto entram em julho", () => {
    const dados = {
      obras: [{id: "obra-1", name: "Obra 1"}],
      notasFiscais: [{id: "nf-atrasada", obraId: "obra-1", numero: "77", valorBruto: 500, competencia: "2026-07", emissao: "2026-08-03"}],
      medicoes: [{id: "med-atrasada", obraId: "obra-1", competencia: "2026-07", valorPrevisto: 2000, dataEmissao: "2026-08-02"}],
    };
    const [julho, agosto] = buildRequestedDreProjectionRows(dados, [
      {year: 2026, month: 6, period: "mes", scope: "obra-1"},
      {year: 2026, month: 7, period: "mes", scope: "obra-1"},
    ]);
    expect(julho.payload).toMatchObject({totalCustos: 500, faturamento: 2000});
    expect(agosto.payload).toMatchObject({totalCustos: 0, faturamento: 0});
  });
});

// E1.1 — mesmo cenário e mesmos valores de src/domains/dre/calculations.test.js
// ("transferência de material entre obras"): a DRE gravada pelo servidor move
// R$ 325 da Alameda para o Horizonte no mês da chegada, e não no do envio.
describe("buildRequestedDreProjectionRows — transferência de material entre obras", () => {
  const cenario = () => ({
    obras: [{id: "alameda", name: "Alameda"}, {id: "horizonte", name: "Horizonte"}],
    notasFiscais: [{id: "nf-cim", obraId: "alameda", numero: "88", status: "aprovada", emissao: "2026-10-05", valorBruto: 650}],
    movEstoque: [
      {id: "e1", obraId: "alameda", materialId: "cim", tipo: "entrada", qtd: 20, valorUnit: 32.5, data: "2026-10-05"},
      {id: "t1", obraId: "alameda", obraDestinoId: "horizonte", materialId: "cim", tipo: "transferencia_saida", qtd: 10, valorUnit: 32.5, data: "2026-10-20"},
      {id: "t1-chegada", obraId: "horizonte", obraOrigemId: "alameda", transferenciaSaidaId: "t1", materialId: "cim", tipo: "transferencia_entrada", qtd: 10, valorUnit: 32.5, data: "2026-11-03"},
    ],
  });
  it("outubro: custo todo na origem; novembro: −325 na origem e +325 no destino", () => {
    const [outAlameda, outHorizonte, novAlameda, novHorizonte, novEmpresa] = buildRequestedDreProjectionRows(cenario(), [
      {year: 2026, month: 9, period: "mes", scope: "alameda"},
      {year: 2026, month: 9, period: "mes", scope: "horizonte"},
      {year: 2026, month: 10, period: "mes", scope: "alameda"},
      {year: 2026, month: 10, period: "mes", scope: "horizonte"},
      {year: 2026, month: 10, period: "mes", scope: "empresa"},
    ]);
    expect(outAlameda.payload.totalCustos).toBe(650);
    expect(outHorizonte.payload.totalCustos).toBe(0);
    expect(novAlameda.payload.totalCustos).toBe(-325);
    expect(novHorizonte.payload.totalCustos).toBe(325);
    expect(novEmpresa.payload.totalCustos).toBe(0);
  });
});
