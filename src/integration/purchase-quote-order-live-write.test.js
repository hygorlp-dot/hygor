import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from "vitest";
import {assemblePurchaseOrders} from "../../server/procurement-registry-shadow.js";

// Escrita ao vivo de cotação/pedido (31/08/2026, ver
// docs/BLUEPRINT_CONCORRENCIA_TRAVA.md): QUOTATION_SAVED e
// PURCHASE_ORDER_SAVED, além de gravar o blob como sempre (o caminho
// existente, inalterado), também gravam ao vivo em core_quotations/
// core_purchase_orders (migration 014, CORE-003) como efeito colateral de
// melhor esforço. Desde a migration 026 o pedido vai pela RPC
// core_purchase_orders_apply; o mock registra a linha que ela gravaria
// (pedido montado de volta com os pagamentos) em upsertCalls, para as
// asserções de conteúdo continuarem as mesmas. Mesmo padrão de mock de
// src/integration/purchase-request-live-write.test.js.

const CORE_KEY="arced_ponto_v1";

const testState=vi.hoisted(()=>({
  rows:{},
  upsertCalls:[],
  upsertShouldFail:false,
  financialCalls:[],
}));

const queryFor=table=>{
  const filters={};
  const query={
    select(){return query;},
    eq(key,value){filters[key]=value;return query;},
    in(){return query;},
    like(){return query;},
    order(){return query;},
    range(){return query;},
    upsert(row,options){
      testState.upsertCalls.push({table,row,options});
      return Promise.resolve(
        testState.upsertShouldFail
          ? {error:{message:"upsert falhou (simulado)"}}
          : {error:null},
      );
    },
    maybeSingle:async()=>{
      if(table!=="company_app_data")return{data:null,error:null};
      const row=testState.rows[filters.key];
      if(!row||(filters.company_id&&filters.company_id!==row.company_id))return{data:null,error:null};
      return{data:{value:row.value,updated_at:row.updated_at},error:null};
    },
    then(resolve,reject){
      return Promise.resolve({data:[],error:null}).then(resolve,reject);
    },
  };
  return query;
};

const fakeDb=vi.hoisted(()=>({
  auth:{getUser:vi.fn(async token=>({data:{user:{id:token==="valid-second-token"?"auth-compras-b":"auth-compras"}},error:null}))},
  from:vi.fn(table=>queryFor(table)),
  rpc:vi.fn(async(name,args)=>{
    if(name.startsWith("auth_rate_limit_"))return{data:null,error:null};
    if(name==="core_purchase_orders_apply"){
      args.p_orders.forEach(order=>testState.upsertCalls.push({
        table:"core_purchase_orders",
        options:{rpc:name,complete:args.p_complete},
        row:{
          company_id:args.p_company_id,id:order.id,project_id:order.projectId,supplier_id:order.supplierId,
          quote_id:order.quoteId,request_id:order.requestId,numero:order.numero,status:order.status,
          active:order.active,source_version:order.sourceVersion,source_hash:order.sourceHash,
          position:order.position,
          payload:assemblePurchaseOrders([{...order,has_payments:order.hasPayments}],args.p_payments)[0],
        },
      }));
      return testState.upsertShouldFail?{data:null,error:{message:"rpc falhou (simulado)"}}:{data:{},error:null};
    }
    return{data:null,error:{code:"PGRST202",message:`Unexpected RPC ${name}`}};
  }),
}));

vi.mock("@supabase/supabase-js",()=>({
  createClient:()=>fakeDb,
}));

const bumpUpdatedAt=isoString=>new Date(new Date(isoString).getTime()+1000).toISOString();

// Fiel ao driver `postgres`: tx.json(x) grava o objeto; um texto interpolado
// num parâmetro jsonb seria gravado como TEXTO, e o teste precisa enxergar
// isso (era o que fazia a base ser regravada a cada leitura).
const PG_JSON=Symbol("pg-json");
const valorJsonb=value=>value&&typeof value==="object"&&PG_JSON in value?value[PG_JSON]:value;
const comJson=tx=>Object.assign(tx,{json:value=>({[PG_JSON]:value})});
const makeTransaction=()=>comJson(async(strings,...values)=>{
  const sql=strings.join("?");
  if(sql.includes("financial_guard_source_reconciliation")||sql.includes("financial_sync_dre_allocations")){
    testState.financialCalls.push({sql,values:values.map(valorJsonb)});
    return[];
  }
  if(sql.includes("for update")){
    const [,key]=values;
    const row=testState.rows[key];
    if(!row)return[];
    return[{value:row.value,updated_at:row.updated_at}];
  }
  if(sql.includes("update company_app_data")&&sql.includes("returning updated_at")){
    const [value,companyId,key]=values;
    const row=testState.rows[key];
    const updatedAt=bumpUpdatedAt(row?.updated_at||new Date(0).toISOString());
    testState.rows[key]={...row,company_id:companyId,key,value:valorJsonb(value),updated_at:updatedAt};
    return[{updated_at:updatedAt}];
  }
  if(sql.includes("insert into company_app_data")&&sql.includes("on conflict (company_id,key)")){
    const [companyId,key,value]=values;
    const row=testState.rows[key];
    testState.rows[key]={...row,company_id:companyId,key,value:valorJsonb(value),updated_at:bumpUpdatedAt(row?.updated_at||new Date(0).toISOString())};
    return[];
  }
  if(sql.includes("insert into audit_events"))return[];
  throw new Error(`Query inesperada no mock de postgres: ${sql.slice(0,80)}`);
});

vi.mock("postgres",()=>({
  default:vi.fn(()=>({
    begin:async callback=>callback(makeTransaction()),
    end:async()=>{},
  })),
}));

let handler;
const callApi=async(body,method="POST")=>{
  let statusCode=200;
  let payload;
  const req={method,body,query:{},headers:{"x-forwarded-for":"127.0.0.1"}};
  const res={
    status(code){statusCode=code;return res;},
    json(value){payload=value;return value;},
  };
  await handler(req,res);
  return{status:statusCode,body:payload};
};

const initialData=()=>({
  usuarios:[{id:"admin-a",nome:"Administradora A",role:"admin",authUserId:"auth-compras",active:true}],
  obras:[{id:"obra-1",name:"Obra 1"}],
  materiais:[{id:"mat-1",descricao:"Cimento",unidade:"SC"}],
  fornecedores:[
    {id:"forn-1",nome:"Fornecedor A",ativo:true},
    {id:"forn-2",nome:"Fornecedor B",ativo:true},
  ],
  cotacoes:[],pedidos:[],solicitacoesCompra:[],changeLog:[],
});

const quotationCommand=(overrides={})=>({
  action:"operational-command",accessToken:"valid-token",
  command:{
    type:"COTACAO_COMPRA_SALVA",
    payload:{
      quote:{
        id:"cot-1",obraId:"obra-1",materialId:"mat-1",qtd:10,
        unidadeRef:"SC",unidadeCompra:"SC",
        propostas:[
          {id:"prop-1",fornecedorId:"forn-1",precoUnit:25},
          {id:"prop-2",fornecedorId:"forn-2",precoUnit:27},
        ],
      },
    },
    expectedVersion:0,idempotencyKey:"test-idem-key-quotation-1",
    ...overrides,
  },
});

const orderCommand=(overrides={})=>({
  action:"operational-command",accessToken:"valid-token",
  command:{
    type:"PEDIDO_COMPRA_SALVO",
    payload:{
      order:{
        id:"ped-1",obraId:"obra-1",fornecedorId:"forn-1",data:"2026-08-31",
        numero:"PED-001",
        itens:[{id:"item-1",materialId:"mat-1",qtd:10,precoUnit:25,unidadeRef:"SC",unidadeCompra:"SC"}],
      },
    },
    expectedVersion:0,idempotencyKey:"test-idem-key-order-1",
    ...overrides,
  },
});

describe("/api/data · QUOTATION_SAVED e PURCHASE_ORDER_SAVED gravam ao vivo em core_quotations/core_purchase_orders",()=>{
  beforeAll(()=>{process.env.PURCHASE_REQUESTS_LIVE_SYNC="1";process.env.QUOTATIONS_LIVE_SYNC="1";});
  afterAll(()=>{delete process.env.PURCHASE_REQUESTS_LIVE_SYNC;delete process.env.QUOTATIONS_LIVE_SYNC;});
  beforeAll(async()=>{
    process.env.SUPABASE_URL="https://purchase-live.test";
    process.env.SUPABASE_SERVICE_ROLE_KEY="service-role-test";
    process.env.POSTGRES_URL_NON_POOLING="postgres://user:pass@localhost:5432/app";
    vi.resetModules();
    ({default:handler}=await import("../../api/data.js"));
  },120000);

  afterAll(()=>{delete process.env.POSTGRES_URL_NON_POOLING;});

  beforeEach(()=>{
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-31T12:00:00.000Z"));
    testState.upsertCalls.length=0;
    testState.upsertShouldFail=false;
    testState.rows={
      [CORE_KEY]:{company_id:"arcd",key:CORE_KEY,value:initialData(),updated_at:"2026-08-31T10:00:00.000Z"},
    };
    fakeDb.from.mockClear();
  });
  afterAll(()=>vi.useRealTimers());

  it("grava a cotação em core_quotations depois do comando ser aplicado com sucesso",async()=>{
    const result=await callApi(quotationCommand());
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.upsertCalls).toHaveLength(1);
    const [{table,row,options}]=testState.upsertCalls;
    expect(table).toBe("core_quotations");
    expect(options).toEqual({onConflict:"company_id,id"});
    expect(row).toMatchObject({
      company_id:"arcd",id:"cot-1",project_id:"obra-1",material_id:"mat-1",
      status:"aberta",active:true,quantity:10,source_version:1,request_id:null,
    });
    expect(row.source_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.payload.propostas).toHaveLength(2);
  });

  it("grava o pedido em core_purchase_orders depois do comando ser aplicado com sucesso",async()=>{
    const result=await callApi(orderCommand());
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.upsertCalls).toHaveLength(1);
    const [{table,row,options}]=testState.upsertCalls;
    expect(table).toBe("core_purchase_orders");
    expect(options).toEqual({rpc:"core_purchase_orders_apply",complete:false});
    expect(row).toMatchObject({
      company_id:"arcd",id:"ped-1",project_id:"obra-1",supplier_id:"forn-1",
      numero:"PED-001",status:"enviado",active:true,source_version:1,
      quote_id:null,request_id:null,
    });
    expect(row.source_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.payload.itens).toHaveLength(1);
  });

  it("repetição idempotente repara o espelho sem repetir a cotação",async()=>{
    const command=quotationCommand();
    await callApi(command);
    testState.upsertCalls.length=0;
    const repeated=await callApi(command);
    expect(repeated.body.idempotent).toBe(true);
    expect(testState.upsertCalls).toHaveLength(1);
    expect(testState.rows[CORE_KEY].value.cotacoes).toHaveLength(1);
    expect(testState.upsertCalls[0].row.source_version).toBe(1);
  });

  it("se a escrita em core_quotations falhar, a resposta ao usuário continua ok",async()=>{
    testState.upsertShouldFail=true;
    const result=await callApi(quotationCommand());
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.upsertCalls).toHaveLength(1);
    // O blob foi gravado normalmente, mesmo com a escrita ao vivo falhando.
    expect(testState.rows[CORE_KEY].value.cotacoes).toHaveLength(1);
  });
  it("recebimento físico atualiza o payload relacional e uma repetição não duplica estoque",async()=>{
    await callApi(orderCommand());testState.upsertCalls.length=0;
    const request={action:"operational-command",accessToken:"valid-token",command:{
      type:"PEDIDO_RECEBIMENTO_REGISTRADO",expectedVersion:1,idempotencyKey:"test-receipt-projection-001",
      payload:{pedidoId:"ped-1",receivedQuantities:{"item-1":4},stockEntries:[{
        id:"stock-1",pedidoItemId:"item-1",pedidoId:"ped-1",obraId:"obra-1",materialId:"mat-1",qtd:4,data:"2026-08-31",
      }]}}};
    const result=await callApi(request);
    expect(result.body.ok).toBe(true);
    expect(testState.upsertCalls).toHaveLength(1);
    expect(testState.upsertCalls[0].row.payload.itens[0].qtdRecebida).toBe(4);
    expect((await callApi(request)).body.idempotent).toBe(true);
    expect(testState.rows[CORE_KEY].value.movEstoque).toHaveLength(1);
  });
  it("pagamento do pedido atualiza o espelho e preserva um único registro",async()=>{
    await callApi(orderCommand());testState.upsertCalls.length=0;
    const request={action:"operational-command",accessToken:"valid-token",command:{
      type:"PAGAMENTO_OBRIGACAO_REGISTRADO",expectedVersion:1,idempotencyKey:"test-payment-projection-001",
      payload:{targetType:"pedido",targetId:"ped-1",payment:{id:"pg-1",valor:40,data:"2026-08-31",origem:"empresa"}},
    }};
    const result=await callApi(request);
    expect(result.body.ok,result.body.error).toBe(true);
    expect(testState.upsertCalls).toHaveLength(1);
    expect(testState.upsertCalls[0].row.payload.pagamentos[0]).toMatchObject({id:"pg-1",valor:40});
    expect((await callApi(request)).body.idempotent).toBe(true);
    expect(testState.rows[CORE_KEY].value.pedidos[0].pagamentos).toHaveLength(1);
  });
  it("cotar e gerar pedido atualiza também a solicitação de origem",async()=>{
    testState.rows[CORE_KEY].value.solicitacoesCompra=[{id:"req-1",obraId:"obra-1",status:"enviada",version:1,cotacaoIds:[],
      itens:[{id:"ri-1",materialId:"mat-1",descricaoRef:"Cimento",quantidade:10}]}];
    const quote=quotationCommand();quote.command.payload.quote.solicitacaoId="req-1";
    expect((await callApi(quote)).body.ok).toBe(true);
    expect(testState.upsertCalls.find(call=>call.table==="purchase_requests").row.payload.status).toBe("em_analise");
    testState.upsertCalls.length=0;
    const generate={action:"operational-command",accessToken:"valid-token",command:{
      type:"PEDIDO_COMPRA_GERADO_COTACAO",expectedVersion:0,idempotencyKey:"request-order-projection-001",
      payload:{quoteId:"cot-1",proposalId:"prop-1",orderId:"ped-1",number:"PC-001",itemId:"item-1"},
    }};
    const result=await callApi(generate);
    expect(result.body.ok,result.body.error).toBe(true);
    expect(testState.upsertCalls.find(call=>call.table==="purchase_requests").row.payload.status).toBe("pedido_gerado");
    testState.upsertCalls.length=0;
    const cancel=await callApi({action:"operational-command",accessToken:"valid-token",command:{
      type:"COMPRA_CANCELADA",expectedVersion:1,idempotencyKey:"request-cancel-projection-001",
      payload:{orderId:"ped-1",reason:"Compra cancelada pelo solicitante"},
    }});
    expect(cancel.body.ok,cancel.body.error).toBe(true);
    expect(testState.upsertCalls.find(call=>call.table==="purchase_requests").row.payload.status).toBe("enviada");
    expect(testState.upsertCalls.find(call=>call.table==="core_quotations").row.status).toBe("aberta");
    expect(testState.upsertCalls.find(call=>call.table==="core_purchase_orders").row.status).toBe("cancelado");
  });

  it("não grava em core_quotations/core_purchase_orders para comandos de outros domínios",async()=>{
    await callApi({
      action:"operational-command",accessToken:"valid-token",
      command:{
        type:"EMPLOYEE_SAVED",payload:{employee:{id:"emp-1",name:"Funcionário Teste"}},
        expectedVersion:0,idempotencyKey:"test-idem-key-employee-1",
      },
    });
    expect(testState.upsertCalls).toHaveLength(0);
  });

  // Ampliação (01/09/2026, ver docs/BLUEPRINT_CONCORRENCIA_TRAVA.md):
  // decidir cotação, os dois cancelamentos e anexação de documento - a
  // parte que tinha ficado de fora por decisão de escopo na primeira
  // rodada. Mesmas duas funções de sincronização reaproveitadas, só muda
  // qual linha cada comando precisa ressincronizar.
  describe("comandos ampliados nesta rodada",()=>{
    it("PEDIDO_COMPRA_GERADO_COTACAO (decidir cotação) grava o pedido novo E a cotação (agora 'decidida')",async()=>{
      await callApi(quotationCommand());
      testState.upsertCalls.length=0;
      const result=await callApi({
        action:"operational-command",accessToken:"valid-token",
        command:{
          type:"PEDIDO_COMPRA_GERADO_COTACAO",
          payload:{quoteId:"cot-1",proposalId:"prop-1",orderId:"ped-from-quote-1",number:"PED-002",itemId:"item-2"},
          expectedVersion:0,idempotencyKey:"test-idem-key-from-quote-1",
        },
      });
      expect(result.body.ok).toBe(true);
      const tables=testState.upsertCalls.map(c=>c.table).sort();
      expect(tables).toEqual(["core_purchase_orders","core_quotations"]);
      const pedido=testState.upsertCalls.find(c=>c.table==="core_purchase_orders").row;
      expect(pedido).toMatchObject({id:"ped-from-quote-1",project_id:"obra-1",supplier_id:"forn-1",quote_id:"cot-1"});
      const cotacao=testState.upsertCalls.find(c=>c.table==="core_quotations").row;
      expect(cotacao).toMatchObject({id:"cot-1",status:"decidida"});
    });

    it("COTACAO_COMPRA_CANCELADA grava a cotação cancelada E o pedido que ela desvinculou",async()=>{
      await callApi(quotationCommand());
      await callApi({
        action:"operational-command",accessToken:"valid-token",
        command:{
          type:"PEDIDO_COMPRA_GERADO_COTACAO",
          payload:{quoteId:"cot-1",proposalId:"prop-1",orderId:"ped-from-quote-1",number:"PED-002",itemId:"item-2"},
          expectedVersion:0,idempotencyKey:"test-idem-key-from-quote-2",
        },
      });
      testState.upsertCalls.length=0;
      const result=await callApi({
        action:"operational-command",accessToken:"valid-token",
        command:{
          type:"COTACAO_COMPRA_CANCELADA",
          payload:{quoteId:"cot-1",reason:"Cadastro duplicado"},
          expectedVersion:2,idempotencyKey:"test-idem-key-cancel-quote-1",
        },
      });
      expect(result.body.ok).toBe(true);
      const tables=testState.upsertCalls.map(c=>c.table).sort();
      expect(tables).toEqual(["core_purchase_orders","core_quotations"]);
      const cotacao=testState.upsertCalls.find(c=>c.table==="core_quotations").row;
      expect(cotacao).toMatchObject({id:"cot-1",status:"cancelada",active:false});
      const pedido=testState.upsertCalls.find(c=>c.table==="core_purchase_orders").row;
      expect(pedido).toMatchObject({id:"ped-from-quote-1",quote_id:null});
    });

    it("COMPRA_CANCELADA grava o pedido cancelado",async()=>{
      await callApi(orderCommand());
      testState.upsertCalls.length=0;
      const result=await callApi({
        action:"operational-command",accessToken:"valid-token",
        command:{
          type:"COMPRA_CANCELADA",
          payload:{orderId:"ped-1",reason:"Cadastro duplicado"},
          expectedVersion:1,idempotencyKey:"test-idem-key-cancel-order-1",
        },
      });
      expect(result.body.ok).toBe(true);
      expect(testState.upsertCalls).toHaveLength(1);
      const [{table,row}]=testState.upsertCalls;
      expect(table).toBe("core_purchase_orders");
      expect(row).toMatchObject({id:"ped-1",status:"cancelado",active:false});
    });

    it("DOCUMENTO_COTACAO_COMPRA_ANEXADO grava a cotação (payload atualizado)",async()=>{
      await callApi(quotationCommand());
      testState.upsertCalls.length=0;
      const result=await callApi({
        action:"operational-command",accessToken:"valid-token",
        command:{
          type:"DOCUMENTO_COTACAO_COMPRA_ANEXADO",
          payload:{quoteId:"cot-1",proposalId:"prop-1",document:{id:"doc-1",nome:"Proposta.pdf",url:"https://exemplo.test/doc-1"}},
          expectedVersion:1,idempotencyKey:"test-idem-key-quote-doc-1",
        },
      });
      expect(result.body.ok).toBe(true);
      expect(testState.upsertCalls).toHaveLength(1);
      const [{table,row}]=testState.upsertCalls;
      expect(table).toBe("core_quotations");
      expect(row.id).toBe("cot-1");
      expect(row.payload.propostas.find(p=>p.id==="prop-1").documentos).toHaveLength(1);
    });

    it("DOCUMENTO_PEDIDO_COMPRA_ANEXADO grava o pedido (payload atualizado)",async()=>{
      await callApi(orderCommand());
      testState.upsertCalls.length=0;
      const result=await callApi({
        action:"operational-command",accessToken:"valid-token",
        command:{
          type:"DOCUMENTO_PEDIDO_COMPRA_ANEXADO",
          payload:{orderId:"ped-1",document:{id:"doc-2",nome:"NF.pdf",url:"https://exemplo.test/doc-2"}},
          expectedVersion:1,idempotencyKey:"test-idem-key-order-doc-1",
        },
      });
      expect(result.body.ok).toBe(true);
      expect(testState.upsertCalls).toHaveLength(1);
      const [{table,row}]=testState.upsertCalls;
      expect(table).toBe("core_purchase_orders");
      expect(row.id).toBe("ped-1");
      expect(row.payload.documentos).toHaveLength(1);
    });
  });
  it("concilia pagamento de nota, sincroniza pedido e recupera projeção na repetição sem duplicar",async()=>{
    const data=testState.rows[CORE_KEY].value;
    data.usuarios.push({id:"admin-b",nome:"Administradora B",role:"admin",authUserId:"auth-compras-b",active:true});
    data.pedidos=[{id:"p1",obraId:"obra-1",fornecedorId:"forn-1",status:"enviado",version:2,itens:[{qtd:1,precoUnit:100}],pagamentos:[]}];
    data.notasFiscais=[{id:"nf1",pedidoId:"p1",obraId:"obra-1",status:"aprovada",valorLiquido:100,pagamentos:[]}];
    data.transacoes=[{id:"bank1",data:"2026-08-31",valor:-40,status:"pendente",gerados:[]}];
    const request={action:"reconciliation-command",accessToken:"valid-token",command:{type:"CONFIRM_PAYMENT",idempotencyKey:"reconcile-payment-note-001",payload:{transactionId:"bank1",targetType:"nota",targetId:"nf1"}}};
    const result=await callApi(request);
    expect(result.status).toBe(200);
    const writes=()=>testState.upsertCalls.filter(item=>item.table==="core_purchase_orders");
    expect(writes()).toHaveLength(1);
    expect(writes()[0].row.payload.pagamentos).toHaveLength(1);
    expect(writes()[0].row.payload.pagamentos[0]).toMatchObject({valor:40,transacaoId:"bank1"});
    expect(writes()[0].row.source_version).toBe(3);
    testState.upsertCalls=[];
    const replay=await callApi({...request,command:{...request.command,payload:{targetId:"nf1",targetType:"nota",transactionId:"bank1"}}});
    expect(replay.body.idempotent).toBe(true);
    expect(writes()).toHaveLength(1);
    expect(testState.rows[CORE_KEY].value.pedidos[0].pagamentos).toHaveLength(1);
    testState.upsertCalls=[];
    const before=structuredClone(testState.rows[CORE_KEY]);
    const wrongActor=await callApi({...request,accessToken:"valid-second-token"});
    const wrongPayload=await callApi({...request,command:{...request.command,payload:{...request.command.payload,targetId:"nf2"}}});
    const wrongContent=await callApi({...request,command:{...request.command,payload:{...request.command.payload,observacao:"outro pagamento"}}});
    const wrongType=await callApi({...request,command:{...request.command,type:"AUTO_MATCH"}});
    for(const conflict of [wrongActor,wrongPayload,wrongContent,wrongType]){
      expect(conflict).toMatchObject({status:409,body:{code:"RECONCILIATION_COMMAND_CONFLICT"}});
      expect(conflict.body).not.toHaveProperty("resumo");
    }
    expect(testState.rows[CORE_KEY]).toEqual(before);
    expect(writes()).toHaveLength(0);
    const connection=process.env.POSTGRES_URL_NON_POOLING;
    try{
      process.env.POSTGRES_URL_NON_POOLING="";
      expect(await callApi(request)).toMatchObject({status:200,body:{idempotent:true}});
      expect(writes().map(item=>item.row.id)).toEqual(["p1"]);
      expect(testState.rows[CORE_KEY]).toEqual(before);
    }finally{
      process.env.POSTGRES_URL_NON_POOLING=connection;
    }
    testState.upsertCalls=[];
    const undo=await callApi({...request,command:{type:"REVERSE_RECONCILIATION",idempotencyKey:"reconcile-payment-undo-001",payload:{transactionId:"bank1",reason:"Vínculo incorreto"}}});
    expect(undo.status).toBe(200);
    expect(writes()).toHaveLength(1);
    expect(writes()[0].row.payload.pagamentos[0]).toMatchObject({valor:40,status:"estornado"});
  });

  it("preserva recibo legado e bloqueia reapresentação sem conteúdo verificável",async()=>{
    const command={type:"CONFIRM_PAYMENT",idempotencyKey:"reconcile-legacy-receipt",payload:{transactionId:"bank1",targetType:"pedido",targetId:"p1"}};
    const data=testState.rows[CORE_KEY].value;
    data.pedidos=[{id:"p1",obraId:"obra-1",fornecedorId:"forn-1",status:"enviado",version:2,itens:[{qtd:1,precoUnit:100}],pagamentos:[]}];
    data.transacoes=[{id:"bank1",data:"2026-08-31",valor:-40,status:"pendente",gerados:[]}];
    data.reconciliationCommandLog=[{
      actorId:"admin-a",type:command.type,transactionId:"bank1",idempotencyKey:command.idempotencyKey,
      purchaseOrderIds:["p1"],resumo:{ok:true},
    }];
    const before=structuredClone(testState.rows[CORE_KEY]);
    const replay=await callApi({action:"reconciliation-command",accessToken:"valid-token",command});
    expect(replay).toMatchObject({status:409,body:{code:"RECONCILIATION_LEGACY_RECEIPT"}});
    expect(replay.body).not.toHaveProperty("resumo");
    expect(testState.rows[CORE_KEY]).toEqual(before);
    expect(testState.upsertCalls).toHaveLength(0);
  });

  it("recusa GET para gravações antes de alterar banco ou projeções",async()=>{
    const before=structuredClone(testState.rows);
    expect((await callApi(orderCommand(),"GET")).status).toBe(405);
    expect(testState.rows).toEqual(before);
    expect(testState.upsertCalls).toHaveLength(0);
  });

  it("API associa parcialmente caixa existente, relê saldos e desfaz somente a associação",async()=>{
    const data=testState.rows[CORE_KEY].value;
    data.caixaObra=[{id:"fund",obraId:"obra-1",tipo:"aporte",valor:150,data:"2026-10-20"}];
    data.transacoes=[{id:"bank",valor:100,status:"pendente",data:"2026-10-20"},{id:"mt7l9lt5xrta",valor:7160,status:"pendente",data:"2026-07-21"}];
    data.payments=[{id:"real-existing",amount:10,date:"2026-10-20"}];
    const protectedRows=JSON.stringify([data.payments,data.caixaObra,data.notasFiscais]);
    const request={action:"reconciliation-command",accessToken:"valid-token",command:{type:"LINK_PARTIAL_CASH",idempotencyKey:"api-partial-existing-001",payload:{transactionId:"bank",eventId:"caixa_obra:fund:cash_in",amount:60}}};
    const report=await callApi({action:"financial-management-report",accessToken:"valid-token"});
    expect(report.status).toBe(200);
    expect(report.body.entries.find(item=>item.id==="caixa_obra:fund:cash_in").remainingCents).toBe(15000);
    const result=await callApi(request);
    expect(result.status).toBe(200);expect(result.body.resumo).toMatchObject({status:"parcial",remainingCents:4000,preservedPayments:true});
    expect(testState.financialCalls.at(-1).sql).toContain("financial_sync_dre_allocations");
    const replay=await callApi(request);expect(replay.body.idempotent).toBe(true);
    const excess=await callApi({...request,command:{...request.command,idempotencyKey:"api-partial-existing-002",payload:{...request.command.payload,amount:70}}});
    expect(excess.status).toBe(409);
    const current=testState.rows[CORE_KEY].value;
    const allocation=current.reconciliationLinks[0];
    const undo=await callApi({...request,command:{type:"REVERSE_PARTIAL_CASH",idempotencyKey:"api-partial-reverse-001",payload:{transactionId:"bank",allocationId:allocation.id,reason:"Composição incorreta"}}});
    expect(undo.status).toBe(200);
    const saved=testState.rows[CORE_KEY].value;
    expect(saved.reconciliationLinks[0].status).toBe("reversed");
    expect(saved.transacoes.find(item=>item.id==="mt7l9lt5xrta").status).toBe("pendente");
    expect(JSON.stringify([saved.payments,saved.caixaObra,saved.notasFiscais])).toBe(protectedRows);
  });

});
