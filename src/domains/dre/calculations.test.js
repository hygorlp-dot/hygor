import { avancoFisicoOficial, createDreCalculations } from "./calculations";
import { calcEquipFaturamentoEmpresa } from "../equipamentos/calculations.js";

const dias = ["2026-07-06", "2026-07-20"];
const laborForWork = (_data, obraId) => obraId === "obra-1"
  ? { laborCost:600, benefitCost:100 }
  : { laborCost:0, benefitCost:0 };
const regras = createDreCalculations({
  getDays: () => dias,
  getQ: () => ({ q1: dias, q2: dias }),
  monthName: () => "Jul",
  calcObraLaborCost: laborForWork,
  calcObraTercCost: () => 200,
  calcTercEmpresaCost: () => 0,
  calcObraTercEmpresaCost: () => 0,
  calcObraComprasCost: () => 0,
  calcEquipCustoObra: () => 100,
  calcEquipFaturamentoEmpresa: () => ({ receita: 0, lucro: 0 }),
});

const data = {
  obras: [{ id: "obra-1", name: "Obra 1", contractValue: 10000 }],
  medicoes: [{
    obraId: "obra-1",
    competencia: "2026-07",
    valorPrevisto: 5000,
    recebido: true,
    valorRecebido: 3000,
    dataPagamento: "2026-07-10",
  }],
  payments: [],
  rescisoes: [],
  outrasDesp: [{ obraId: "obra-1", competencia: "2026-07", valor: 100 }],
};

describe("domínio do DRE", () => {
  test("fecha faturamento, custos, lucro e caixa da obra", () => {
    const dre = regras.calcDREObra(data, "obra-1", 2026, 6);
    expect(dre.faturamento).toBe(5000);
    expect(dre.totalCustos).toBe(900);
    expect(dre.lucroBruto).toBe(4100);
    expect(dre.saldoCaixa).toBe(3000);
  });

  test("tercPago soma em caixa apenas o pagamento efetivo, sem duplicar o custo por competência", () => {
    const dados = {
      ...data,
      medicoesTerc: [{
        id: "med-terc-1", obraId: "obra-1", tercId: "terc-1",
        data: "2026-07-10", total: 200, status: "aprovada", pagamentoId: "pag-1",
      }],
      pagsTerceiros: [{
        id: "pag-1", tercId: "terc-1", obraId: "obra-1", medicaoTercId: "med-terc-1",
        amount: 150, date: "2026-07-12", status: "ativo",
      }],
    };
    const dre = regras.calcDREObra(dados, "obra-1", 2026, 6);
    expect(dre.tercCost).toBe(200);
    expect(dre.tercPago).toBe(150);
  });

  test("tercEmpresaObra soma só o que a empresa pagou, sem afetar o custo reconhecido nem os demais pagamentos", () => {
    const dados = {
      ...data,
      medicoesTerc: [{
        id: "med-terc-1", obraId: "obra-1", tercId: "terc-1",
        data: "2026-07-10", total: 200, status: "aprovada",
      }],
      pagsTerceiros: [
        {
          id: "pag-empresa", tercId: "terc-1", obraId: "obra-1", medicaoTercId: "med-terc-1",
          amount: 100, date: "2026-07-12", status: "ativo", pagador: "empresa",
        },
        {
          id: "pag-obra", tercId: "terc-1", obraId: "obra-1", medicaoTercId: "med-terc-1",
          amount: 50, date: "2026-07-15", status: "ativo", pagador: "obra",
        },
      ],
    };
    const dre = regras.calcDREObra(dados, "obra-1", 2026, 6);
    expect(dre.tercCost).toBe(200);
    expect(dre.tercPago).toBe(150);
    expect(dre.tercEmpresaObra).toBe(100);
  });

  test("consolidado preserva a soma das obras", () => {
    const dre = regras.calcDREConsolidado(data, 2026, 6);
    expect(dre.faturamento).toBe(5000);
    expect(dre.totalCustos).toBe(900);
    expect(dre.lucroBruto).toBe(4100);
  });

  test("mantém os custos de mão de obra de uma quinzena arquivada", () => {
    const dados = {
      ...data,
      archivedLaborCosts: {
        "2026-07-Q1": {
          byDate: {
            "2026-07-10": {
              "obra-1": { laborCost: 800, benefitCost: 120 },
            },
          },
        },
      },
    };
    const regrasArquivo = createDreCalculations({
      getDays: () => ["2026-07-10"],
      getQ: () => ({ q1: ["2026-07-10"], q2: [] }),
      monthName: () => "Jul",
      calcObraLaborCost: (d, obraId, days) => {
        const custo = d.archivedLaborCosts["2026-07-Q1"].byDate[days[0]]?.[obraId];
        return {
          laborCost: Number(custo?.laborCost || 0),
          benefitCost: Number(custo?.benefitCost || 0),
        };
      },
      calcObraTercCost: () => 0,
      calcTercEmpresaCost: () => 0,
      calcObraTercEmpresaCost: () => 0,
      calcObraComprasCost: () => 0,
      calcEquipCustoObra: () => 0,
      calcEquipFaturamentoEmpresa: () => ({ receita: 0, lucro: 0 }),
    });
    const dre = regrasArquivo.calcDREObra(dados, "obra-1", 2026, 6, "q1");
    expect(dre.moData.laborCost).toBe(800);
    expect(dre.moData.benefitCost).toBe(120);
    expect(dre.totalCustos).toBe(920);
  });

  test("mantém despesa de obra arquivada no total e no detalhamento", () => {
    const dados = {
      ...data,
      outrasDesp:[
        {id:"arq",obraId:"obra-1",competencia:"2026-07",data:"2026-07-10",valor:175,status:"arquivada"},
        {id:"can",obraId:"obra-1",competencia:"2026-07",data:"2026-07-10",valor:90,status:"cancelada"},
      ],
    };
    const dre = regras.calcDREObra(dados,"obra-1",2026,6);
    expect(dre.outrasTotal).toBe(175);
    expect(dre.outrasDesp.map(item=>item.id)).toEqual(["arq"]);
  });

  test("a visão financeira usa as mesmas equações do DRE e separa caixa", () => {
    const dados = {
      ...data,
      payments:[{
        id:"entrada-avulsa",obraId:"obra-1",date:"2026-07-12",amount:250,
        description:"Aporte ainda não alocado",
      }],
    };
    const visao = regras.calcVisaoFinanceira(dados, 2026, 6, "obra-1");
    expect(visao.summary.revenue).toBe(5000);
    expect(visao.summary.costs).toBe(900);
    expect(visao.summary.result).toBe(4100);
    expect(visao.summary.cashIn).toBe(3250);
    expect(visao.summary.unallocatedReceipts).toBe(250);
    expect(visao.rows[0].revenue).toBe(visao.selected.faturamento);
    expect(visao.rows[0].costs).toBe(visao.selected.totalCustos);
    expect(visao.receipts.find(item => item.sourceId === "entrada-avulsa")?.removable).toBe(true);
  });

  test("locação externa separa receita e custo no consolidado", () => {
    const comLocacao = createDreCalculations({
      getDays: () => dias,
      getQ: () => ({ q1: dias, q2: dias }),
      monthName: () => "Jul",
      calcObraLaborCost: laborForWork,
      calcObraTercCost: () => 0,
      calcTercEmpresaCost: () => 0,
      calcObraTercEmpresaCost: () => 0,
      calcObraComprasCost: () => 0,
      calcEquipCustoObra: () => 100,
      calcEquipFaturamentoEmpresa: () => ({
        receita:1000, custoDono:400, manut:200, lucro:400,
      }),
    });
    // Receita de locação pelo recebido: R$ 1.000 da frota própria (sem
    // repasse) e R$ 400 de equipamento de terceiro (repasse integral).
    const comBaixas = {
      ...data,
      equipamentos:[{ id:"eq-proprio" }, { id:"eq-terceiro", proprietarioId:"dono-1" }],
      locacoesEquip:[{ id:"loc-1", equipamentoId:"eq-proprio" }, { id:"loc-2", equipamentoId:"eq-terceiro" }],
      rentalInvoices:[
        { id:"fat-1", rentalId:"loc-1", workId:"cli", competence:"2026-07", status:"paid" },
        { id:"fat-2", rentalId:"loc-2", workId:"cli", competence:"2026-07", status:"paid" },
      ],
      rentalInvoiceReceipts:[
        { id:"bx-1", invoiceId:"fat-1", rentalId:"loc-1", workId:"cli", transactionId:"pix-1", status:"confirmed", amountCents:100000, paymentDate:"2026-07-20" },
        { id:"bx-2", invoiceId:"fat-2", rentalId:"loc-2", workId:"cli", transactionId:"pix-2", status:"confirmed", amountCents:40000, paymentDate:"2026-07-21" },
      ],
    };
    const dre = comLocacao.calcDREConsolidado(comBaixas, 2026, 6);
    expect(dre.equipReceita).toBe(1400);
    expect(dre.equipRepasseTerceiros).toBe(400);
    expect(dre.equipManutencao).toBe(200);
    expect(dre.faturamento).toBe(6400);
    expect(dre.totalCustos).toBe(1500);
    expect(dre.lucroBruto).toBe(4900);
    expect(dre.reconciliation.diferencaCents).toBe(0);
    // Sem baixa, a locação calculada fica só como referência.
    const semBaixa = comLocacao.calcDREConsolidado(data, 2026, 6);
    expect(semBaixa).toMatchObject({ equipReceita:0, equipReceitaCompetencia:1000, equipManutencao:200 });
    expect(semBaixa.faturamento).toBe(5000);
    expect(semBaixa.totalCustos).toBe(1100);
  });

  test("consolidado inclui caixa e obrigações sem obra vinculada", () => {
    const dados = {
      ...data,
      despesasEmpresa:[{
        id:"desp-corp",competencia:"2026-07",data:"2026-07-08",
        valor:50,pago:true,categoria:"administrativo",
      }],
      titulosFolha:[{
        id:"folha-corp",competencia:"2026-07",vencimento:"2026-07-20",
        employeeId:"e1",liquido:300,rateiosPorObra:[],
      }],
    };
    const dre = regras.calcDREConsolidado(dados, 2026, 6);
    expect(dre.saidasCaixa).toBe(50);
    expect(dre.contasPagar).toBe(300);
    expect(dre.totalCustos).toBe(950);
    expect(dre.lucroBruto).toBe(4050);
  });
});

// Regime de competência: o documento entra no mês da competência mesmo quando é
// emitido depois do fim desse mês. Antes, o corte por data (asOfDate) tirava a
// nota do mês da competência e a competência a tirava do mês da emissão, e ela
// não aparecia em DRE nenhuma.
describe("documento emitido depois do mês da competência", () => {
  const atrasados = {
    ...data,
    notasFiscais: [{ id: "nf-atrasada", obraId: "obra-1", numero: "77", valorBruto: 500, competencia: "2026-07", emissao: "2026-08-03" }],
    medicoes: [...data.medicoes, { id: "med-atrasada", obraId: "obra-1", competencia: "2026-07", valorPrevisto: 2000, dataEmissao: "2026-08-02" }],
  };

  test("entra na DRE do mês da competência", () => {
    const julho = regras.calcDREObra(atrasados, "obra-1", 2026, 6);
    expect(julho.totalCustos).toBe(900 + 500);
    expect(julho.faturamento).toBe(5000 + 2000);
  });

  test("não entra na DRE do mês da emissão nem é contado duas vezes", () => {
    const julho = regras.calcDREObra(atrasados, "obra-1", 2026, 6);
    const agosto = regras.calcDREObra(atrasados, "obra-1", 2026, 7);
    const semAtraso = regras.calcDREObra(data, "obra-1", 2026, 7);
    expect(agosto.totalCustos).toBe(semAtraso.totalCustos);
    expect(agosto.faturamento).toBe(semAtraso.faturamento);
    expect(julho.dreEvents.filter(event => event.sourceId === "nf-atrasada")).toHaveLength(1);
  });

  test("detalhamento de outras despesas e faturado acumulado batem com o total do mês", () => {
    const comDespesa = { ...atrasados, outrasDesp: [...data.outrasDesp, { id: "od-atrasada", obraId: "obra-1", competencia: "2026-07", data: "2026-08-05", valor: 300 }] };
    const julho = regras.calcDREObra(comDespesa, "obra-1", 2026, 6);
    const agosto = regras.calcDREObra(comDespesa, "obra-1", 2026, 7);
    expect(julho.outrasDesp.map(item => item.valor)).toEqual([100, 300]);
    expect(agosto.outrasDesp).toEqual([]);
    expect(julho.faturadoAcum).toBe(julho.faturamento);
    expect(julho.conference.ok).toBe(true);
  });

  test("o consolidado da empresa também recebe o documento atrasado", () => {
    expect(regras.calcDREConsolidado(atrasados, 2026, 6).totalCustos)
      .toBe(regras.calcDREConsolidado(data, 2026, 6).totalCustos + 500);
  });
});

describe("calcProjecaoContratoObra — base de administração de materiais", () => {
  const obra = { id: "obra-1", name: "Obra 1", contractType: "admin_only", adminPercentage: 10 };
  const base = { obras: [obra], medicoes: [], payments: [], rescisoes: [] };

  test("despesa de material marcada 'não entra' continua no custo total, mas não aumenta a base de administração", () => {
    const semDespesa = regras.calcProjecaoContratoObra({ ...base, outrasDesp: [] }, "obra-1", 2026, 6);
    const comDespesaExcluida = regras.calcProjecaoContratoObra({ ...base, outrasDesp: [
      { obraId: "obra-1", competencia: "2026-07", valor: 5000, categoria: "material", contaAdmin: false },
    ] }, "obra-1", 2026, 6);
    expect(comDespesaExcluida.materialCost).toBe(semDespesa.materialCost + 5000);
    expect(comDespesaExcluida.adminBase).toBe(semDespesa.adminBase);
  });

  test("despesa de material sem contaAdmin explícito entra na base por padrão", () => {
    const semDespesa = regras.calcProjecaoContratoObra({ ...base, outrasDesp: [] }, "obra-1", 2026, 6);
    const comDespesa = regras.calcProjecaoContratoObra({ ...base, outrasDesp: [
      { obraId: "obra-1", competencia: "2026-07", valor: 5000, categoria: "material" },
    ] }, "obra-1", 2026, 6);
    expect(comDespesa.materialCost).toBe(semDespesa.materialCost + 5000);
    expect(comDespesa.adminBase).toBe(semDespesa.adminBase + 5000);
  });

  test("a diferença de valorAdmin entre os dois casos é exatamente o percentual sobre o material excluído", () => {
    const comAdmin = regras.calcProjecaoContratoObra(
      { ...base, outrasDesp: [{ obraId: "obra-1", competencia: "2026-07", valor: 5000, categoria: "material", contaAdmin: true }] },
      "obra-1", 2026, 6,
    );
    const semAdmin = regras.calcProjecaoContratoObra(
      { ...base, outrasDesp: [{ obraId: "obra-1", competencia: "2026-07", valor: 5000, categoria: "material", contaAdmin: false }] },
      "obra-1", 2026, 6,
    );
    expect(comAdmin.valorAdmin - semAdmin.valorAdmin).toBe(500);
  });

  test("adminEligibleMaterialCost é o material líquido usado pelo relatório de cobrança ao cliente", () => {
    const projecao = regras.calcProjecaoContratoObra({ ...base, outrasDesp: [
      { obraId: "obra-1", competencia: "2026-07", valor: 5000, categoria: "material", contaAdmin: true },
      { obraId: "obra-1", competencia: "2026-07", valor: 2000, categoria: "material", contaAdmin: false },
    ] }, "obra-1", 2026, 6);
    // O bruto (materialCost) inclui os dois lançamentos; o líquido usado na
    // base de administração exclui só o marcado "não entra". O relatório de
    // cobrança ao cliente (RelatorioAdministracao, em LegacyApp.jsx) exibe
    // este valor líquido, não o bruto - senão a soma das linhas "Sim" da
    // composição de custos não bateria com a base de fato cobrada.
    expect(projecao.materialCost).toBe(7000);
    expect(projecao.adminEligibleMaterialCost).toBe(5000);
  });
});

describe("pagamento direto do cliente no DRE da obra (D-C)", () => {
  const comPagamento = origem => ({
    ...data,
    pedidos:[{id:"p1",obraId:"obra-1",numero:"PC-1",status:"enviado",data:"2026-07-01",itens:[{id:"i",qtd:1,precoUnit:800}]}],
    notasFiscais:[{id:"nf1",pedidoId:"p1",obraId:"obra-1",numero:"10",status:"aprovada",emissao:"2026-07-05",valorBruto:800,
      pagamentos:[{id:"pg1",valor:800,data:"2026-07-20",origem}]}],
  });

  test("cliente_direto baixa a conta a pagar sem entrar em saidasCaixa nem reduzir o saldo de caixa", () => {
    const cliente = regras.calcDREObra(comPagamento("cliente_direto"), "obra-1", 2026, 6);
    const empresa = regras.calcDREObra(comPagamento("empresa"), "obra-1", 2026, 6);
    expect(cliente.saidasCaixa).toBe(0);
    expect(cliente.pagoPeloCliente).toBe(800);
    expect(cliente.contasPagar).toBe(0);
    expect(empresa.saidasCaixa).toBe(800);
    expect(empresa.pagoPeloCliente).toBe(0);
    expect(cliente.saldoCaixa - empresa.saldoCaixa).toBe(800);
    // quem pagou não muda o custo reconhecido
    expect(cliente.totalCustos).toBe(empresa.totalCustos);
  });
});

describe("custo acumulado da obra (gestão à vista)", () => {
  const diasDoMes = (y, m) => { const mm = String(m + 1).padStart(2, "0"); return [`${y}-${mm}-06`, `${y}-${mm}-20`]; };
  const motor = createDreCalculations({
    getDays: diasDoMes,
    getQ: (y, m) => ({ q1: diasDoMes(y, m), q2: diasDoMes(y, m) }),
    monthName: () => "Mês",
    calcObraLaborCost: () => ({ laborCost: 600, benefitCost: 100 }),
    calcEquipCustoObra: () => 100,
    calcEquipFaturamentoEmpresa: () => ({ receita: 0, lucro: 0 }),
  });
  const dados = {
    ...data,
    obras: [{ id: "obra-1", name: "Obra 1", contractValue: 10000, startDate: "2026-06-15" }],
    outrasDesp: [
      { obraId: "obra-1", competencia: "2026-06", valor: 250 },
      { obraId: "obra-1", competencia: "2026-07", valor: 100 },
    ],
  };

  test("segue a competência do DRE mensal mesmo com NF emitida em outro mês", () => {
    const comNotas = { ...dados, notasFiscais: [
      { id: "nf-1", obraId: "obra-1", numero: "1", valorBruto: 900, competencia: "2026-06", emissao: "2026-07-03" },
      { id: "nf-2", obraId: "obra-1", numero: "2", valorBruto: 400, emissao: "2026-05-20" },
    ] };
    // nf-2 é compra antecipada (maio, antes do início em junho): também entra.
    const soma = [4, 5, 6].reduce((total, mes) => total + motor.calcDREObra(comNotas, "obra-1", 2026, mes).totalCustos, 0);
    const acumulado = motor.calcCustoAcumuladoObra(comNotas, "obra-1", 2026, 6);
    expect(acumulado).toMatchObject({ inicio: "2026-05", meses: 3 });
    expect(acumulado.custo).toBeCloseTo(soma, 2);
    expect(motor.calcDREObra(comNotas, "obra-1", 2026, 4).totalCustos).toBe(400 + 600 + 100 + 100);
  });

  test("é igual à soma dos DREs mensais desde o início da obra", () => {
    const junho = motor.calcDREObra(dados, "obra-1", 2026, 5).totalCustos;
    const julho = motor.calcDREObra(dados, "obra-1", 2026, 6).totalCustos;
    const acumulado = motor.calcCustoAcumuladoObra(dados, "obra-1", 2026, 6);
    expect(acumulado).toMatchObject({ inicio: "2026-06", fim: "2026-07", meses: 2 });
    expect(acumulado.custo).toBeCloseTo(junho + julho, 2);
    expect(acumulado.custo).toBe(2 * (600 + 100 + 100) + 250 + 100);
  });

  test("sem data de início não presume período; antes do início é zero", () => {
    expect(motor.calcCustoAcumuladoObra({ ...dados, obras: [{ id: "obra-1" }] }, "obra-1", 2026, 6)).toBeNull();
    expect(motor.calcCustoAcumuladoObra(dados, "obra-1", 2026, 4)).toMatchObject({ custo: 0, meses: 0 });
  });
});

describe("avanço físico oficial (regra de 30/10/2026)", () => {
  const obra = extra => ({ medicoesObra: [], medicoes: [], ...extra });
  test("medição técnica aprovada manda sobre a medição de cobrança", () => {
    expect(avancoFisicoOficial(obra({
      medicoesObra: [{ obraId: "o1", status: "aprovada", avancoFisico: 60 }, { obraId: "o1", status: "em_revisao", avancoFisico: 90 }],
      medicoes: [{ obraId: "o1", tipo: "percentual", percentualAcumulado: 40 }],
    }), "o1")).toBe(60);
  });
  test("medição cancelada ou em rascunho não conta", () => {
    expect(avancoFisicoOficial(obra({ medicoes: [
      { obraId: "o1", tipo: "percentual", percentualAcumulado: 80, status: "cancelada" },
      { obraId: "o1", tipo: "percentual", percentualAcumulado: 70, status: "rascunho" },
      { obraId: "o1", tipo: "percentual", percentualAcumulado: 40 },
    ] }), "o1")).toBe(40);
    expect(avancoFisicoOficial(obra({ medicoesObra: [{ obraId: "o1", status: "cancelada", avancoFisico: 90 }],
      medicoes: [{ obraId: "o1", tipo: "percentual", percentualAcumulado: 40 }] }), "o1")).toBe(40);
  });
  test("técnica antiga sem status vale como confirmada; sem medição, null", () => {
    expect(avancoFisicoOficial(obra({ medicoesObra: [{ obraId: "o1", avancoFisico: 55 }] }), "o1")).toBe(55);
    expect(avancoFisicoOficial(obra(), "o1")).toBeNull();
  });
});

// E1.1 — mesmo cenário e mesmos valores de server/dre-projection.test.js:
// 20 sacos comprados na Alameda (NF de R$ 650, custo médio R$ 32,50); 10 sacos
// enviados ao Horizonte em 20/10 e recebidos em 03/11.
const cenarioTransferencia = () => ({
  obras: [{ id: "alameda", name: "Alameda" }, { id: "horizonte", name: "Horizonte" }],
  notasFiscais: [{ id: "nf-cim", obraId: "alameda", numero: "88", status: "aprovada", emissao: "2026-10-05", valorBruto: 650 }],
  movEstoque: [
    { id: "e1", obraId: "alameda", materialId: "cim", tipo: "entrada", qtd: 20, valorUnit: 32.5, data: "2026-10-05" },
    { id: "t1", obraId: "alameda", obraDestinoId: "horizonte", materialId: "cim", tipo: "transferencia_saida", qtd: 10, valorUnit: 32.5, data: "2026-10-20" },
    { id: "t1-chegada", obraId: "horizonte", obraOrigemId: "alameda", transferenciaSaidaId: "t1", materialId: "cim", tipo: "transferencia_entrada", qtd: 10, valorUnit: 32.5, data: "2026-11-03" },
  ],
});

describe("transferência de material entre obras (E1.1)", () => {
  // Calendário real do mês pedido (o `regras` deste arquivo é fixo em julho).
  const diasDoMes = (y, m) => Array.from({ length: new Date(y, m + 1, 0).getDate() },
    (_, i) => `${y}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
  const regras = createDreCalculations({
    getDays: diasDoMes, getQ: (y, m) => ({ q1: diasDoMes(y, m).slice(0, 15), q2: diasDoMes(y, m).slice(15) }),
    monthName: m => String(m + 1),
    calcObraLaborCost: () => ({ laborCost: 0, benefitCost: 0 }), calcObraTercCost: () => 0,
    calcTercEmpresaCost: () => 0, calcObraTercEmpresaCost: () => 0, calcObraComprasCost: () => 0,
    calcEquipCustoObra: () => 0, calcEquipFaturamentoEmpresa: () => ({ receita: 0, lucro: 0 }),
  });
  const transferido = dre => Number(dre.costBySource?.transferencia_estoque || 0);

  test("em trânsito nada muda: em outubro o custo inteiro continua na origem", () => {
    const dados = cenarioTransferencia();
    expect(Number(regras.calcDREObra(dados, "alameda", 2026, 9).costBySource?.nota_fiscal || 0)).toBe(650);
    expect(transferido(regras.calcDREObra(dados, "alameda", 2026, 9))).toBe(0);
    expect(transferido(regras.calcDREObra(dados, "horizonte", 2026, 9))).toBe(0);
  });

  test("no mês da chegada R$ 325 saem da origem e entram no destino; a empresa não muda", () => {
    const dados = cenarioTransferencia();
    const origem = regras.calcDREObra(dados, "alameda", 2026, 10);
    const destino = regras.calcDREObra(dados, "horizonte", 2026, 10);
    expect(transferido(origem)).toBe(-325);
    expect(transferido(destino)).toBe(325);
    expect(Number(origem.costByCategory?.material || 0)).toBe(-325);
    expect(Number(destino.costByCategory?.material || 0)).toBe(325);
    const semTransferencia = { ...dados, movEstoque: dados.movEstoque.filter(m => m.tipo === "entrada") };
    expect(regras.calcDREConsolidado(dados, 2026, 10).totalCustos).toBe(regras.calcDREConsolidado(semTransferencia, 2026, 10).totalCustos);
  });

  test("as linhas da DRE somam o total: NF + material transferido", () => {
    const dados = cenarioTransferencia();
    const origem = regras.calcDREObra(dados, "alameda", 2026, 10);
    const destino = regras.calcDREObra(dados, "horizonte", 2026, 10);
    expect([origem.transferCost, destino.transferCost]).toEqual([-325, 325]);
    for (const dre of [origem, destino]) {
      expect(dre.comprasCost + dre.transferCost + dre.outrasTotal + dre.tercCost + dre.rescTotal + dre.equipCost).toBe(dre.totalCustos);
    }
    expect(regras.calcDREConsolidado(dados, 2026, 10).transferCost).toBe(0);
  });

  test("material enviado a outra obra reduz custo, mas não aparece como estorno", () => {
    const visao = regras.calcVisaoFinanceira(cenarioTransferencia(), 2026, 10, "alameda");
    const totais = Object.values(visao).find(valor => valor && typeof valor === "object" && "reversalCount" in valor) || visao;
    expect(totais.reversalCount).toBe(0);
    expect(totais.reversals).toBe(0);
  });

  test("chegada estornada não move custo; e o material transferido entra na base da taxa de administração", () => {
    const dados = cenarioTransferencia();
    const estornada = { ...dados, movEstoque: dados.movEstoque.map(m => m.id === "t1-chegada" ? { ...m, status: "estornado" } : m) };
    expect(transferido(regras.calcDREObra(estornada, "horizonte", 2026, 10))).toBe(0);
    const comTaxa = { ...dados, obras: dados.obras.map(o => ({ ...o, adminPercentage: 10 })) };
    expect(regras.calcProjecaoContratoObra(comTaxa, "horizonte", 2026, 10).materialCost).toBe(325);
    expect(regras.calcProjecaoContratoObra(comTaxa, "alameda", 2026, 10).materialCost).toBe(-325);
  });
});

// Mesmo cenário e valores de server/dre-projection.test.js (corte de novembro
// das locações da MRC).
describe("corte de novembro das locações da MRC", () => {
  const diasDoMes = (y, m) => Array.from({ length: new Date(y, m + 1, 0).getDate() },
    (_, i) => `${y}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
  const motor = createDreCalculations({
    getDays: diasDoMes,
    getQ: (y, m) => ({ q1: diasDoMes(y, m).slice(0, 15), q2: diasDoMes(y, m).slice(15) }),
    monthName: m => String(m + 1),
    calcObraLaborCost: () => ({ laborCost: 0, benefitCost: 0 }),
    calcObraTercCost: () => 0,
    calcTercEmpresaCost: () => 0,
    calcObraTercEmpresaCost: () => 0,
    calcObraComprasCost: () => 0,
    calcEquipCustoObra: () => 0,
    calcEquipFaturamentoEmpresa,
  });
  const transfer = { status: "active", role: "destination", sourceCompanyId: "arcd", destinationCompanyId: "mrc" };
  const cenario = () => ({
    obras: [],
    rentalCompanyTransfer: transfer,
    equipamentos: [
      { id: "fleet", nome: "Equipamento", tarifas: { dia: 100 } },
      { id: "third", nome: "Equipamento terceiro", proprietarioId: "owner-1", tarifas: { dia: 80 } },
    ],
    locacoesEquip: [
      { id: "spanning", equipamentoId: "fleet", inicio: "2026-10-31", fim: "2026-11-01", quantidade: 1, status: "ativa", descontoPct: 10 },
      { id: "third-spanning", equipamentoId: "third", inicio: "2026-10-31", fim: "2026-11-01", quantidade: 1, status: "ativa" },
    ],
    rentalInvoices: [
      { id: "inv-oct", rentalId: "third-spanning", workId: "w1", competence: "2026-10", status: "paid", netAmountCents: 8000 },
      { id: "inv-nov", rentalId: "third-spanning", workId: "w1", competence: "2026-11", status: "paid", netAmountCents: 8000 },
    ],
    rentalInvoiceReceipts: [
      { id: "rec-oct", invoiceId: "inv-oct", rentalId: "third-spanning", workId: "w1", transactionId: "pix-oct", status: "confirmed", amountCents: 8000, paymentDate: "2026-11-05" },
      { id: "rec-nov", invoiceId: "inv-nov", rentalId: "third-spanning", workId: "w1", transactionId: "pix-nov", status: "confirmed", amountCents: 8000, paymentDate: "2026-11-10" },
    ],
    transacoes: [
      { id: "pix-oct", valor: 80, status: "conciliado" },
      { id: "pix-nov", valor: 80, status: "conciliado" },
    ],
    manutencoesEquip: [{ id: "maintenance", equipamentoId: "fleet", data: "2026-10-31", custo: 30 }],
    payments: [{ id: "registered", date: "2026-10-31", competencia: "2026-10", amount: 50, categoria: "receita_locacoes", efeitoDRE: "vinculado" }],
  });

  // A receita de locação entra pelo recebido (baixa confirmada da fatura da
  // competência): R$ 80 da fatura do terceiro, com repasse integral. A locação
  // da frota própria sem fatura recebida fica só como referência (170 em nov.).
  test("MRC exclui receita e repasse antes de 11/2026 e preserva manutenção e caixa", () => {
    const october = motor.calcDREConsolidado(cenario(), 2026, 9);
    const november = motor.calcDREConsolidado(cenario(), 2026, 10);
    expect(october).toMatchObject({
      equipReceita: 0, equipReceitaCompetencia: 0,
      equipRepasseTerceiros: 0, equipManutencao: 30, equipCustoEmpresa: 30,
      equipLucro: -30, faturamento: 0, totalCustos: 30, recebido: 50, lucroBruto: -30,
    });
    expect(october.reconciliation.diferencaCents).toBe(0);
    expect(november).toMatchObject({
      equipReceita: 80, equipReceitaCompetencia: 170,
      equipRepasseTerceiros: 80, equipManutencao: 0, equipCustoEmpresa: 80,
      equipLucro: 0, faturamento: 80, totalCustos: 80, recebido: 0, lucroBruto: 0,
    });
    expect(november.reconciliation.diferencaCents).toBe(0);
  });

  test("ARCD, transferência inativa e base sem transferência preservam outubro inteiro", () => {
    const base = cenario();
    for (const override of [
      { rentalCompanyTransfer: { ...transfer, role: "source" } },
      { rentalCompanyTransfer: { ...transfer, status: "inactive" } },
      { rentalCompanyTransfer: undefined },
    ]) {
      expect(motor.calcDREConsolidado({ ...base, ...override }, 2026, 9)).toMatchObject({
        equipReceita: 80, equipReceitaCompetencia: 170,
        equipRepasseTerceiros: 80, equipManutencao: 30, equipCustoEmpresa: 110,
        equipLucro: -30, faturamento: 80, totalCustos: 110, recebido: 50, lucroBruto: -30,
      });
    }
  });

  test("histórico consolidado da MRC aplica o corte em outubro e mantém novembro", () => {
    const hist = motor.calcDREHistorico(cenario(), 2026, 10, 2);
    expect(hist.map(row => row.equipReceita)).toEqual([0, 80]);
    expect(hist.map(row => row.equipRepasseTerceiros)).toEqual([0, 80]);
    expect(hist.map(row => row.equipManutencao)).toEqual([30, 0]);
  });
});
