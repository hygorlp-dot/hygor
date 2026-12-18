import { describe,expect,it } from "vitest";
import { projectDataForUser, publicUser } from "./data-projection.js";

it('projeta somente o nome da empresa para o PDF do orçamento',()=>{
  const data={config:{companyName:'Empresa sintética',cnpj:'somente administração',approverEmail:'privado'}};
  const engineer={id:'e',role:'engenheiro',obraId:'a'};
  expect(projectDataForUser(data,engineer).config).toEqual({companyName:'Empresa sintética'});
  expect(projectDataForUser(data,{...engineer,accessTabs:[]}).config).toBeUndefined();
  expect(projectDataForUser({},engineer).config).toEqual({companyName:''});
});

it('entrega ao financeiro autorizado apenas os metadados bancários necessários ao DRE',()=>{
 const data={contasBancarias:[{id:'a',nome:'Corrente',pixKey:'privado',conta:'000'}],extratos:[{id:'x',status:'arquivado',conta:'000'}],fechamentosBancarios:[{contaBancariaId:'a',saldoBancoCentavos:0,fechadoPor:'privado'}]};
 const finance={id:'f',role:'financeiro'};
 const source=projectDataForUser(data,finance).dreBankSource;
 expect(source.contasBancarias).toEqual([{id:'a',nome:'Corrente',ativa:undefined}]);
 expect(source.extratos[0]).not.toHaveProperty('conta');
 expect(source.fechamentosBancarios[0]).not.toHaveProperty('fechadoPor');
 expect(projectDataForUser(data,{...finance,obraId:'obra'}).dreBankSource).toBeUndefined();
 expect(projectDataForUser(data,{...finance,accessTabs:['dre_emp']}).dreBankSource).toBeUndefined();
 expect(projectDataForUser(data,{role:'rh'}).dreBankSource).toBeUndefined();
});

it('financeiro consulta cobertura com catálogo comum e movimentos/reservas somente da sua obra',()=>{
 const data={materiais:[{id:'m',codigo:'M',descricao:'Bloco',unidade:'UN',precoMedio:10,notaInterna:'privada'}],movEstoque:[{id:'a',obraId:'a'},{id:'b',obraId:'b'}],reservasEstoque:[{id:'ra',obraId:'a'},{id:'rb',obraId:'b'}]};
 const projected=projectDataForUser(data,{id:'f',role:'financeiro',obraId:'a'});
 expect(projected.materiais).toEqual([expect.objectContaining({id:'m',unidade:'UN'})]);expect(projected.materiais[0]).not.toHaveProperty('notaInterna');
 expect(projected.movEstoque.map(m=>m.id)).toEqual(['a']);expect(projected.reservasEstoque.map(r=>r.id)).toEqual(['ra']);
 const blocked=projectDataForUser(data,{id:'f',role:'financeiro',obraId:'a',accessTabs:[]});
 expect(blocked.movEstoque).toBeUndefined();expect(blocked.reservasEstoque).toBeUndefined();
});

const payload={
  usuarios:[
    {id:"u-a",nome:"Operador A",obraId:"obra-a",email:"a@arcd.com",pin:"hash-a",authUserId:"auth-a"},
    {id:"u-b",nome:"Operador B",obraId:"obra-b",email:"b@arcd.com",pin:"hash-b",authUserId:"auth-b"},
  ],
  obras:[
    {id:"obra-a",name:"Obra A",oneDriveDriveId:"drive-a",oneDriveFolderId:"folder-a",portalCliente:{token:"segredo"}},
    {id:"obra-b",name:"Obra B",oneDriveDriveId:"drive-b"},
  ],
  // dailyRate/vtDaily/vrDaily/overtimeAdditionalPercent são os campos reais
  // de remuneração gravados hoje (src/domains/rh/employee-commands.js) -
  // salario/valorHora são nomes legados mantidos só para não reabrir uma
  // projeção antiga em sombra. Achado de segurança de 18/08/2026:
  // sanitizeEmployee só removia os nomes legados, vazando os reais para
  // engenheiro/compras/financeiro - corrigido, e este fixture agora usa os
  // nomes reais para que o teste abaixo (toEqual, forma exata) pegue uma
  // regressão de verdade, não só a dos nomes antigos que nunca existiram.
  employees:[{id:"e-a",obra:"obra-a",name:"Equipe A",cpf:"111.111.111-11",conta:"0001",pixChave:"cpf@pix",salario:2400,valorHora:18,dailyRate:120,vtDaily:8,vrDaily:22,overtimeAdditionalPercent:50},{id:"e-b",obra:"obra-b",name:"Equipe B",cpf:"222.222.222-22"}],
  attendance:{
    "e-a":{"2026-07-01":{status:"P",obraId:"obra-a"},"2026-07-02":{status:"P",obraId:"obra-b"}},
    "e-b":{"2026-07-01":{status:"P",obraId:"obra-b"}},
  },
  attendanceLocks:{
    "2026-07-27__obra-a":{id:"2026-07-27__obra-a",obraId:"obra-a",locked:true},
    "2026-07-27__obra-b":{id:"2026-07-27__obra-b",obraId:"obra-b",locked:true},
  },
  dailyCheckDate:"2026-07-27",
  pedidos:[{id:"p-a",obraId:"obra-a"},{id:"p-b",obraId:"obra-b"}],
  companyAssets:[{id:"asset-1",assetTag:"PAT-001",name:"Notebook",location:{type:"empresa",label:"Sede"},active:true}],
  orcamentos:[{id:"orc-a",obraId:"obra-a",versionStatus:"rascunho"},{id:"orc-b",obraId:"obra-b",versionStatus:"rascunho"}],
  budgetBaselines:[{id:"base-a",obraId:"obra-a",budgetId:"orc-a"},{id:"base-b",obraId:"obra-b",budgetId:"orc-b"}],
  terceirizados:[{id:"t-a",obraId:"obra-a",name:"Prestador A"},{id:"t-b",obraId:"obra-b",name:"Prestador B"}],
  medicoesTerc:[
    {id:"mt-a",obraId:"obra-a",tercId:"t-a",total:500},
    {id:"mt-b",obraId:"obra-b",tercId:"t-b",total:700},
  ],
  pagsTerceiros:[{id:"pg-a",obraId:"obra-a",tercId:"t-a",amount:100}],
  transacoes:[
    {id:"pix-a",obraId:"obra-a",data:"2026-07-01",valor:-1000,status:"pendente",descricao:"Pix enviado para Equipe A"},
    {id:"pix-b",data:"2026-07-01",valor:-900,status:"pendente",descricao:"Pix enviado para Fornecedor B"},
    {id:"entrada",data:"2026-07-01",valor:3000,status:"pendente",descricao:"Pix recebido do Cliente"},
  ],
  historicoConc:[
    {id:"h-a",transacaoId:"pix-a"},
    {id:"h-b",transacaoId:"pix-b"},
  ],
  reconciliationCommandLog:[
    {id:"c-a",transactionId:"pix-a"},
    {id:"c-b",transactionId:"pix-b"},
  ],
  rescisoes:[
    {id:"r-a",obraId:"obra-a",empId:"e-a",empName:"Equipe A",empCPF:"111.111.111-11",totalLiquido:1200,status:"ativa"},
  ],
};

describe("SEC-001 · projeção de leitura por obra",()=>{
  it("entrega a Suprimentos os contratos de terceiros da obra, sem medições nem pagamentos",()=>{
    const contrato=id=>({id,obraId:id==="t-a"?"obra-a":"obra-b",name:"Prestador",contractValue:1000});
    const data={...payload,terceirizados:[contrato("t-a"),contrato("t-b")],
      medicoesTerc:[{id:"m-a",obraId:"obra-a",tercId:"t-a"}],pagsTerceiros:[{id:"p-a",obraId:"obra-a",tercId:"t-a"}]};
    const empresa=projectDataForUser(data,{id:"compras",role:"compras"});
    expect(empresa.terceirizados.map(item=>item.id)).toEqual(["t-a","t-b"]);
    expect(empresa.medicoesTerc).toBeUndefined();
    expect(empresa.pagsTerceiros).toBeUndefined();
    const obra=projectDataForUser(data,{id:"compras-a",role:"compras",obraId:"obra-a"});
    expect(obra.terceirizados.map(item=>item.id)).toEqual(["t-a"]);
    expect(projectDataForUser(data,{id:"compras",role:"compras",accessTabs:["cmp"]}).terceirizados).toBeUndefined();
  });
  it("entrega a Suprimentos somente as despesas manuais da obra autorizada",()=>{
    const expense={id:"d-a",obraId:"obra-a",valor:100};
    const data={...payload,outrasDesp:[expense,{id:"d-b",obraId:"obra-b",valor:200}],
      despesasEmpresa:[{id:"corporativa"}],categoriasDesp:[{v:"sondagem",l:"Sondagem"}]};
    const buyer={id:"compras",role:"compras",obraId:"obra-a"};
    const projection=projectDataForUser(data,buyer);
    expect(projection.outrasDesp).toEqual([expense]);
    expect(projection.categoriasDesp).toEqual(data.categoriasDesp);
    expect(projection.despesasEmpresa).toBeUndefined();
    expect(projection.transacoes).toBeUndefined();
    expect(projectDataForUser(data,{...buyer,accessTabs:["cmp"]}).outrasDesp).toBeUndefined();
  });
  it("o Financeiro consulta o mesmo catálogo personalizado de categorias do DRE, inclusive por obra",()=>{
    const data={...payload,categoriasDesp:[{v:"sondagem",l:"Sondagem do solo"}]};
    for(const obraId of ["","obra-a"]){
      expect(projectDataForUser(data,{id:"fin",role:"financeiro",obraId}).categoriasDesp).toEqual(data.categoriasDesp);
    }
    expect(projectDataForUser(data,{id:"view",role:"visualizador"}).categoriasDesp).toBeUndefined();
  });
  it("entrega somente obra, fatos e presença do escopo",()=>{
    const projected=projectDataForUser(payload,{id:"u-a",role:"engenheiro",obraId:"obra-a"});
    expect(projected.obras).toEqual([{id:"obra-a",name:"Obra A"}]);
    expect(projected.pedidos).toEqual([{id:"p-a",obraId:"obra-a"}]);
    expect(projected.attendance).toEqual({"e-a":{"2026-07-01":{status:"P",obraId:"obra-a"}}});
    expect(projected.attendanceLocks).toEqual({
      "2026-07-27__obra-a":{id:"2026-07-27__obra-a",obraId:"obra-a",locked:true},
    });
    expect(projected.dailyCheckDate).toBe("2026-07-27");
    expect(projected.employees).toEqual([{id:"e-a",obra:"obra-a",name:"Equipe A"}]);
    expect(projected.medicoesTerc).toEqual([{id:"mt-a",obraId:"obra-a",tercId:"t-a",total:500}]);
    expect(projected.usuarios).toEqual([{id:"u-a",nome:"Operador A",obraId:"obra-a",email:"a@arcd.com",maxDesconto:0}]);
  });

  it("não entrega seções fora da permissão do papel",()=>{
    const projected=projectDataForUser(payload,{id:"u-a",role:"visualizador",obraId:"obra-a"});
    expect(projected).toEqual(expect.objectContaining({obras:[{id:"obra-a",name:"Obra A"}]}));
    expect(projected.pedidos).toBeUndefined();
    expect(projected.attendance).toBeUndefined();
  });

  it("patrimônio corporativo só é projetado para perfil sem restrição de obra",()=>{
    const comprasEmpresa=projectDataForUser(payload,{id:"compras",role:"compras"});
    const financeiroEmpresa=projectDataForUser(payload,{id:"fin",role:"financeiro"});
    const comprasObra=projectDataForUser(payload,{id:"compras-a",role:"compras",obraId:"obra-a"});
    const financeiroObra=projectDataForUser(payload,{id:"fin-a",role:"financeiro",obraId:"obra-a"});
    expect(comprasEmpresa.companyAssets).toEqual(payload.companyAssets);
    expect(financeiroEmpresa.companyAssets).toEqual(payload.companyAssets);
    expect(comprasObra.companyAssets).toEqual([]);
    expect(financeiroObra.companyAssets).toEqual([]);
  });

  it("entrega ao setor de Compras o orçamento necessário à apropriação da sua obra",()=>{
    const projected=projectDataForUser(payload,{id:"compras-a",role:"compras",obraId:"obra-a"});
    expect(projected.orcamentos).toEqual([{id:"orc-a",obraId:"obra-a",versionStatus:"rascunho"}]);
    expect(projected.budgetBaselines).toEqual([{id:"base-a",obraId:"obra-a",budgetId:"orc-a"}]);
  });

  it("nunca vaza remuneração real (dailyRate/vtDaily/vrDaily) para papéis fora de RH/admin",()=>{
    for(const role of ["engenheiro","engenheiro_auditor","compras","financeiro"]){
      const projected=projectDataForUser(payload,{id:"u-x",role,obraId:role==="compras"||role==="financeiro"?undefined:"obra-a"});
      const employeeA=(projected.employees||[]).find(item=>item.id==="e-a");
      if(!employeeA)continue;
      expect(employeeA).not.toHaveProperty("dailyRate");
      expect(employeeA).not.toHaveProperty("vtDaily");
      expect(employeeA).not.toHaveProperty("vrDaily");
      expect(employeeA).not.toHaveProperty("overtimeAdditionalPercent");
      expect(employeeA).not.toHaveProperty("salario");
      expect(employeeA).not.toHaveProperty("valorHora");
    }
  });

  it("mantém os dados pessoais apenas na projeção de RH",()=>{
    const projected=projectDataForUser(payload,{id:"rh",role:"rh",obraId:"obra-a"});
    expect(projected.employees).toMatchObject([{id:"e-a",cpf:"111.111.111-11",conta:"0001"}]);
    expect(projected.terceirizados).toEqual([{id:"t-a",obraId:"obra-a",name:"Prestador A"}]);
    expect(projected.pagsTerceiros).toBeUndefined();
    expect(projected.transacoes.map(item=>item.id)).toEqual(["pix-a"]);
    expect(projected.historicoConc.map(item=>item.id)).toEqual(["h-a"]);
    expect(projected.reconciliationCommandLog.map(item=>item.id)).toEqual(["c-a"]);
  });

  it("não entrega PIX ou remuneração a quem não é do RH",()=>{
    const projected=projectDataForUser(payload,{id:"u-a",role:"financeiro",obraId:"obra-a"});
    expect(projected.employees).toEqual([{id:"e-a",obra:"obra-a",name:"Equipe A"}]);
    expect(projected.medicoesTerc).toEqual([{id:"mt-a",obraId:"obra-a",tercId:"t-a",total:500}]);
  });

  it("não entrega o CPF da rescisão a quem não é do RH, mas mantém os valores financeiros",()=>{
    const projected=projectDataForUser(payload,{id:"fin-a",role:"financeiro"});
    expect(projected.rescisoes).toEqual([
      {id:"r-a",obraId:"obra-a",empId:"e-a",empName:"Equipe A",totalLiquido:1200,status:"ativa"},
    ]);
  });

  it("mantém o CPF da rescisão para o RH", () => {
    const projected=projectDataForUser(payload,{id:"rh",role:"rh",obraId:"obra-a"});
    expect(projected.rescisoes).toEqual([
      {id:"r-a",obraId:"obra-a",empId:"e-a",empName:"Equipe A",empCPF:"111.111.111-11",totalLiquido:1200,status:"ativa"},
    ]);
  });

  it("preserva o apontamento histórico na obra antiga após transferência",()=>{
    const transferred={
      ...payload,
      employees:[{
        id:"e-a",name:"Equipe A",obra:"obra-b",
        obraHistory:[{date:"2026-07-15",fromObraId:"obra-a",toObraId:"obra-b"}],
      }],
      attendance:{
        "e-a":{
          "2026-07-10":{status:"P"},
          "2026-07-20":{status:"P"},
        },
      },
    };
    const oldObra=projectDataForUser(transferred,{id:"eng-a",role:"engenheiro",obraId:"obra-a"});
    const newObra=projectDataForUser(transferred,{id:"eng-b",role:"engenheiro",obraId:"obra-b"});
    expect(oldObra.employees).toHaveLength(1);
    expect(oldObra.attendance).toEqual({
      "e-a":{"2026-07-10":{status:"P",obraId:"obra-a",obraIdInferred:true}},
    });
    expect(newObra.attendance).toEqual({
      "e-a":{"2026-07-20":{status:"P",obraId:"obra-b",obraIdInferred:true}},
    });
  });

  it("não entrega ponto, bloqueios ou liberações ao engenheiro auditor",()=>{
    const projected=projectDataForUser(payload,{id:"u-a",role:"engenheiro_auditor",obraId:"obra-a"});
    expect(projected.attendance).toBeUndefined();
    expect(projected.attendanceLocks).toBeUndefined();
    expect(projected.unlockRequests).toBeUndefined();
    expect(projected.dailyCheckDate).toBeUndefined();
    expect(projected.medicoesTerc).toEqual([{id:"mt-a",obraId:"obra-a",tercId:"t-a",total:500}]);
  });

  it("remove abas personalizadas de ponto do perfil auditor",()=>{
    expect(publicUser({
      id:"auditor",nome:"Auditor",role:"engenheiro_auditor",
      accessTabs:["home","ponto","ponto_geral","conferencia"],
    }).accessTabs).toEqual(["home","conferencia"]);
  });

  it("projeta frota, manutenção e transferências relacionadas à obra atribuída",()=>{
    const equipmentPayload={
      ...payload,
      equipamentos:[
        {id:"eq-a",obraAtualId:"obra-a",nome:"Betoneira"},
        {id:"eq-b",obraAtualId:"obra-b",nome:"Guincho"},
      ],
      locacoesEquip:[{id:"loc-a",obraId:"obra-a"},{id:"loc-b",obraId:"obra-b"}],
      manutencoesEquip:[{id:"man-a",obraId:"obra-a"},{id:"man-b",obraId:"obra-b"}],
      transferenciasEquip:[
        {id:"tr-a",deObraId:"obra-b",paraObraId:"obra-a"},
        {id:"tr-b",deObraId:"obra-b",paraObraId:"obra-c"},
      ],
    };
    const projected=projectDataForUser(equipmentPayload,{id:"u-a",role:"engenheiro",obraId:"obra-a"});
    expect(projected.equipamentos.map(item=>item.id)).toEqual(["eq-a"]);
    expect(projected.locacoesEquip.map(item=>item.id)).toEqual(["loc-a"]);
    expect(projected.manutencoesEquip.map(item=>item.id)).toEqual(["man-a"]);
    expect(projected.transferenciasEquip.map(item=>item.id)).toEqual(["tr-a"]);
  });
});

describe('projeção de faturas e recebimentos de locação',()=>{
 const invoiceA={id:'invoice-a',workId:'work-a'};
 const invoiceB={id:'invoice-b',workId:'work-b'};
 const data={
  rentalInvoices:[invoiceA,invoiceB],
  rentalInvoiceReceipts:[{id:'receipt-a',invoiceId:invoiceA.id},{id:'receipt-b',invoiceId:invoiceB.id}],
 };
 const finance={id:'f',role:'financeiro'};

 it('entrega faturas e recebimentos ao Financeiro geral com Conciliação',()=>{
  expect(projectDataForUser(data,finance)).toMatchObject(data);
 });

 it('mantém a consulta às faturas pela aba de Locações herdada sem fornecer recebimentos',()=>{
  const projected=projectDataForUser(data,{...finance,accessTabs:['dre_emp']});
  expect(projected.rentalInvoices).toEqual(data.rentalInvoices);
  expect(projected.rentalInvoiceReceipts).toBeUndefined();
 });

 it.each([
  ['work-a',[invoiceA]],
  ['work-b',[invoiceB]],
  ['work-without-invoice',[]],
 ])('limita faturas à obra %s e omite recebimentos bancários', (obraId,invoices)=>{
  const projected=projectDataForUser(data,{...finance,obraId});
  expect(projected.rentalInvoices).toEqual(invoices);
  expect(projected.rentalInvoiceReceipts).toBeUndefined();
 });

 it.each(['rh','engenheiro'])('omite faturas e recebimentos para %s',role=>{
  const projected=projectDataForUser(data,{role});
  expect(projected.rentalInvoices).toBeUndefined();
  expect(projected.rentalInvoiceReceipts).toBeUndefined();
 });
});

// E1.1: engenheiro restrito a uma obra recebe as duas pontas da transferência,
// para confirmar a chegada e para a DRE da tela bater com a do servidor.
describe("transferência de material entre obras na projeção por obra", () => {
  it("o engenheiro do destino vê a saída da origem e o da origem vê a chegada no destino", () => {
    const payload = {
      obras: [{ id: "obra-a" }, { id: "obra-b" }, { id: "obra-c" }],
      movEstoque: [
        { id: "e1", obraId: "obra-a", tipo: "entrada", qtd: 20 },
        { id: "t1", obraId: "obra-a", obraDestinoId: "obra-b", tipo: "transferencia_saida", qtd: 10 },
        { id: "t1c", obraId: "obra-b", obraOrigemId: "obra-a", transferenciaSaidaId: "t1", tipo: "transferencia_entrada", qtd: 10 },
        { id: "x", obraId: "obra-c", tipo: "entrada", qtd: 5 },
      ],
    };
    const ids = user => projectDataForUser(payload, user).movEstoque.map(m => m.id);
    expect(ids({ id: "u-b", role: "engenheiro", obraId: "obra-b" })).toEqual(["t1", "t1c"]);
    expect(ids({ id: "u-a", role: "engenheiro", obraId: "obra-a" })).toEqual(["e1", "t1", "t1c"]);
    expect(ids({ id: "u-c", role: "engenheiro", obraId: "obra-c" })).toEqual(["x"]);
  });

  it("financeiro com DRE e sem a aba fin recebe movEstoque; sem DRE, não", () => {
    const payload = { obras: [{ id: "obra-a" }], movEstoque: [{ id: "t1", obraId: "obra-a", tipo: "transferencia_saida" }] };
    expect(projectDataForUser(payload, { id: "f1", role: "financeiro", accessTabs: ["dre"] }).movEstoque).toHaveLength(1);
    expect(projectDataForUser(payload, { id: "f2", role: "financeiro", accessTabs: ["conc"] }).movEstoque).toBeUndefined();
  });
});
