import {describe,it,expect} from "vitest";
import {buildRequestedDreProjectionRows} from "./dre-projection.js";
import {annualSourceValues} from "../src/domains/dre/annual-statement.js";
import {canonicalDreEvents} from "./financial-dre-integration.js";
import {dreNumericPayroll} from "../src/fixtures/dre-numeric-payroll.js";

const project=(data,events=[])=>buildRequestedDreProjectionRows(data,[{year:2026,month:6,scope:"company_dre",includeMemorial:true}],events)[0].payload;
describe("memorial do DRE",()=>{
  it("rastreia R$ 12.000 de folha administrativa no memorial da projeção empresarial",()=>{
    const report=project(dreNumericPayroll());
    expect(report).toMatchObject({laborTotal:12000,totalCSP:12000,lucroLiquido:-12000});
    expect(report.memorial.laborTotal).toEqual([expect.objectContaining({amountCents:1200000,obraId:"",sourceType:"ponto",competence:"2026-07"})]);
  });
  it("exclui manutenções canceladas do memorial sem alterar o resultado do DRE",()=>{
    const data={equipamentos:[{id:"e1"}],manutencoesEquip:[
      {id:"cancelada",equipamentoId:"e1",data:"2026-07-02",custo:70,status:"cancelada",pagoPor:"empresa"},
      {id:"ativa",equipamentoId:"e1",data:"2026-07-03",custo:100,status:"programada",pagoPor:"empresa"},
      {id:"dono",equipamentoId:"e1",data:"2026-07-03",custo:30,pagoPor:"proprietario"},
    ]};
    const untouched=structuredClone(data),report=project(data);
    expect(report.memorial.manutencaoLocacoes.map(item=>item.sourceId)).toEqual(["ativa"]);
    expect(report.memorial.manutencaoLocacoes.reduce((sum,item)=>sum+item.amountCents,0)).toBe(annualSourceValues(report).manutencaoLocacoes);
    expect(report.manutencaoLocacoes).toBe(100);
    expect(data).toEqual(untouched);
  });
  it("manutenção de equipamento só referenciado por locação antiga, de inativo e sem cadastro: memorial e DRE usam o mesmo critério",()=>{
    const data={
      equipamentos:[{id:"inativo",ativo:false}],
      locacoesEquip:[{id:"antiga",equipamentoId:"orfao",inicio:"2026-01-01",fim:"2026-01-31",status:"encerrada"}],
      manutencoesEquip:[
        {id:"m-orfao",equipamentoId:"orfao",data:"2026-07-04",custo:40,pagoPor:"empresa"},
        {id:"m-inativo",equipamentoId:"inativo",data:"2026-07-05",custo:60,pagoPor:"empresa"},
        {id:"m-desconhecido",equipamentoId:"nunca-existiu",data:"2026-07-06",custo:500,pagoPor:"empresa"},
      ],
    };
    const report=project(data);
    expect(report.memorial.manutencaoLocacoes.map(item=>item.sourceId).sort()).toEqual(["m-inativo","m-orfao"]);
    expect(report.manutencaoLocacoes).toBe(100);
    expect(report.memorial.manutencaoLocacoes.reduce((sum,item)=>sum+item.amountCents,0)).toBe(annualSourceValues(report).manutencaoLocacoes);
  });
  it("rastreia medição, nota, anexos e estorno sem contar pagamentos novamente",()=>{
    const doc={url:"https://example.com/nota.pdf",nome:"NF 20"};
    const data={obras:[{id:"o1",name:"Obra A"}],config:{},
      medicoes:[{id:"m1",obraId:"o1",competencia:"2026-07",valorPrevisto:1000,documentos:[doc]}],
      notasFiscais:[{id:"n1",obraId:"o1",status:"aprovada",emissao:"2026-07-12",valorBruto:200,numero:"20",documentos:[doc],pagamentos:[{id:"pg",valor:200,data:"2026-07-15"}]}],
      despesasEmpresa:[{id:"d1",categoria:"aluguel",competencia:"2026-07",valor:-30,descricao:"Estorno"}],
      documentosMovimentacoes:[{movimentoId:"medicao:m1:revenue",documentos:[doc]}]};
    const report=project(data),values=annualSourceValues(report);
    expect(report.memorial.faturamentoObras).toHaveLength(1);
    expect(report.memorial.faturamentoObras[0]).toMatchObject({obra:"Obra A",amountCents:100000,record:{id:"m1",documentos:[doc]},documents:[doc]});
    expect(report.memorial.outrasDiretas).toHaveLength(1);
    expect(report.memorial.outrasDiretas[0]).toMatchObject({documentNumber:"20",date:"2026-07-12",record:{pagamentos:[{id:"pg"}]}});
    for(const source of ["faturamentoObras","outrasDiretas","category:aluguel"]){
      expect(report.memorial[source].reduce((sum,item)=>sum+item.amountCents,0)).toBe(values[source]);
    }
    expect(report.memorial["category:aluguel"][0].amountCents).toBe(-3000);
  });
  it("transferência entre obras entra nas outras diretas com sinal e aponta para o movimento de cada ponta (E1.1)",()=>{
    const data={obras:[{id:"a",name:"Alameda"},{id:"b",name:"Horizonte"}],config:{},
      movEstoque:[
        {id:"t1",obraId:"a",obraDestinoId:"b",materialId:"cim",tipo:"transferencia_saida",qtd:10,valorUnit:32.5,data:"2026-07-02"},
        {id:"t1c",obraId:"b",obraOrigemId:"a",transferenciaSaidaId:"t1",materialId:"cim",tipo:"transferencia_entrada",qtd:10,valorUnit:32.5,data:"2026-07-05"},
      ]};
    const report=project(data),values=annualSourceValues(report);
    const itens=report.memorial.outrasDiretas.map(item=>[item.obra,item.amountCents,item.record?.id]);
    expect(itens).toEqual(expect.arrayContaining([["Alameda",-32500,"t1"],["Horizonte",32500,"t1c"]]));
    expect(report.memorial.costResidual||[]).toEqual([]);
    expect(report.memorial.outrasDiretas.reduce((sum,item)=>sum+item.amountCents,0)).toBe(values.outrasDiretas);
  });
  it("mantém o valor apropriado da nota em cada obra",()=>{
    const report=project({obras:[{id:"a",name:"A"},{id:"b",name:"B"}],notasFiscais:[{id:"n",status:"aprovada",emissao:"2026-07-10",valorBruto:100,rateios:[{id:"r1",obraId:"a",valor:40},{id:"r2",obraId:"b",valor:60}]}]});
    expect(report.memorial.outrasDiretas.map(item=>item.amountCents).sort()).toEqual([4000,6000]);
  });
  it("preserva detalhes e documentos dos títulos canônicos",()=>{
    const title={id:"t1",direction:"receivable",competence:"2026-07-01",original_amount:70,status:"open",metadata:{financialKind:"revenue",description:"Receita nativa",documentos:[{url:"https://example.com/native.pdf"}]}};
    const report=project({},canonicalDreEvents({titles:[title]}).events);
    expect(report.memorial.receitaCorporativa[0].record).toEqual(title);
  });
  it("rastreia a baixa, o repasse calculado e a manutenção, excluindo valor ainda a receber",()=>{
    const paid={id:"rc1",invoiceId:"f1",rentalId:"l1",workId:"o1",transactionId:"bank",status:"confirmed",amountCents:1200,paymentDate:"2026-08-01"};
    const report=project({equipamentos:[{id:"e1",nome:"Betoneira",proprietarioId:"p1",tarifas:{dia:10}}],
      locacoesEquip:[{id:"l1",equipamentoId:"e1",obraId:"o1",inicio:"2026-07-01",fim:"2026-07-03",descontoPct:10}],
      rentalInvoices:[{id:"f1",number:"FAT-1",rentalId:"l1",workId:"o1",competence:"2026-07",status:"partially_paid",netAmountCents:2700,discountAmountCents:300}],
      rentalInvoiceReceipts:[paid,paid,{...paid,id:"estornado",status:"cancelled"},{...paid,id:"sem-vinculo",transactionId:""}],
      manutencoesEquip:[{id:"mt",equipamentoId:"e1",data:"2026-07-02",custo:5}]});
    const values=annualSourceValues(report);
    expect(report).toMatchObject({receitaLocacoes:12,descontoLocacoes:0,repasseEquipamentosTerceiros:12,manutencaoLocacoes:5});
    expect(report.memorial.receitaLocacoes).toEqual([expect.objectContaining({documentNumber:"FAT-1",amountCents:1200,date:"2026-08-01",competence:"2026-07"})]);
    for(const source of ["receitaLocacoes","repasseEquipamentosTerceiros","manutencaoLocacoes"]){
      expect(report.memorial[source].reduce((sum,item)=>sum+item.amountCents,0)).toBe(values[source]);
    }
  });

  it("mantém um único crédito rateado e não trata o vínculo antigo de Hygor como terceiro na MRC",()=>{
    const invoice=(id,competence="2026-11")=>({id,rentalId:id,workId:"p1",competence,status:"paid"});
    const receipt=(id,invoiceId,amountCents,transactionId="pix")=>({id,invoiceId,rentalId:invoiceId,workId:"p1",transactionId,
      status:"confirmed",amountCents,paymentDate:"2026-11-30"});
    const rentalPayment=(id,transacaoId,amount,competencia="2026-11")=>({id,transacaoId,amount,competencia,date:"2026-11-30",
      categoria:"receita_locacoes",efeitoDRE:"receita",conciliado:true});
    const data={
      rentalCompanyTransfer:{sourceCompanyId:"arcd",destinationCompanyId:"mrc",role:"destination",status:"active"},
      equipamentos:[{id:"serra",proprietarioId:"e9jbl0l6ybsa"},{id:"andaime",proprietarioId:""},{id:"furadeira",proprietarioId:"gustavo"}],
      locacoesEquip:["serra","andaime","furadeira"].map(id=>({id,equipamentoId:id,obraId:"p1"})),
      rentalInvoices:[invoice("serra"),invoice("andaime"),invoice("furadeira"),invoice("oct","2026-10")],
      rentalInvoiceReceipts:[receipt("a","serra",18000),receipt("a-copia","serra",18000),
        receipt("b","andaime",218800),receipt("c","furadeira",5000,"pix-gustavo"),
        receipt("d","oct",9000,"pix-oct")],
      transacoes:[{id:"pix",valor:2368,status:"conciliado"},{id:"pix-gustavo",valor:50,status:"conciliado"},
        {id:"pix-avulso",valor:400,status:"conciliado"},{id:"pix-oct",valor:90,status:"conciliado"}],
      payments:[rentalPayment("espelho","pix",2368),rentalPayment("avulso","pix-avulso",400),
        rentalPayment("espelho-outra-competencia","pix","2368","2026-12")],
    };
    const original=structuredClone(data);
    const report=buildRequestedDreProjectionRows(data,[{year:2026,month:10,scope:"company_dre",includeMemorial:true}])[0].payload;
    expect(report).toMatchObject({receitaLocacoes:2818,repasseEquipamentosTerceiros:50});
    expect(report.memorial.receitaLocacoes.map(row=>row.amountCents).sort((a,b)=>a-b)).toEqual([5000,18000,40000,218800]);
    expect(report.memorial.repasseEquipamentosTerceiros.map(row=>row.sourceId)).toEqual(["c"]);
    const october=buildRequestedDreProjectionRows(data,[{year:2026,month:9,scope:"company_dre",includeMemorial:true}])[0].payload;
    expect(october).toMatchObject({receitaLocacoes:0,repasseEquipamentosTerceiros:0});
    const december=buildRequestedDreProjectionRows(data,[{year:2026,month:11,scope:"company_dre",includeMemorial:true}])[0].payload;
    expect(december.receitaLocacoes).toBe(0);
    expect(data).toEqual(original);
  });

  it("preserva pagamentos parciais distintos e trata um rateio acima do crédito como divergente",()=>{
    const f={id:"f",rentalId:"l",workId:"p1",competence:"2026-07",status:"paid"};
    const r={invoiceId:"f",rentalId:"l",workId:"p1",status:"confirmed",paymentDate:"2026-07-30"};
    const report=project({
      rentalInvoices:[f,{...f,id:"g",rentalId:"g"}],
      rentalInvoiceReceipts:[{...r,id:"a",transactionId:"pix-1",amountCents:4000},
        {...r,id:"b",transactionId:"pix-2",amountCents:6000},
        {...r,id:"c",invoiceId:"g",rentalId:"g",transactionId:"pix-2",amountCents:1000}],
      transacoes:[{id:"pix-1",valor:40,status:"conciliado"},{id:"pix-2",valor:60,status:"conciliado"}],
    });
    expect(report.receitaLocacoes).toBe(40);
    expect(report.memorial.receitaLocacoes.map(row=>row.sourceId)).toEqual(["a"]);
  });


  it("aceita o saldo avulso do crédito e mantém pagamentos parciais de Pix distintos",()=>{
    const invoice={id:"f",rentalId:"l",workId:"p1",competence:"2026-07",status:"paid"};
    const receipt={invoiceId:"f",rentalId:"l",workId:"p1",status:"confirmed",paymentDate:"2026-07-30"};
    const data={
      rentalInvoices:[invoice],
      rentalInvoiceReceipts:[{...receipt,id:"a",transactionId:"pix-1",amountCents:2000},
        {...receipt,id:"b",transactionId:"pix-2",amountCents:6000}],
      transacoes:[{id:"pix-1",valor:40,status:"conciliado"},{id:"pix-2",valor:60,status:"conciliado"}],
      payments:[{id:"saldo",transacaoId:"pix-1",amount:20,date:"2026-07-30",categoria:"receita_locacoes",efeitoDRE:"receita"}],
    };
    expect(project(data).receitaLocacoes).toBe(100);
    const replay={...data,payments:[{...data.payments[0],amount:40}]};
    expect(project(replay).receitaLocacoes).toBe(80);
  });

});
