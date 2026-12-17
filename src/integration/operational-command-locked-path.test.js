import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from "vitest";
import {attendanceObraKey} from "../../server/attendance-obra-routing.js";
import {interMovementKey} from "../../server/inter-mrc-sync.js";
import {buildFinancialLedger} from "../domains/financeiro/ledger.js";
import {buildRequestedDreProjectionRows} from "../../server/dre-projection.js";

// Achado de 21/08/2026: o caminho travado (executarMutacaoEmpresaBloqueada/
// gravarMutacaoNaTransacao, ativo em produção sempre que
// POSTGRES_URL_NON_POOLING está configurado) travava e gravava SEMPRE a
// linha core, ignorando o roteamento por domínio inteiramente - mesmo
// depois de Ponto/Lookahead/Config/Equipamentos/RDO ganharem linha própria.
// Esse caminho nunca tinha teste algum (nenhum arquivo mockava o pacote
// "postgres" antes deste) - é exatamente por isso que a regressão passou
// despercebida. Este arquivo mocka tanto @supabase/supabase-js (usado por
// lerLinha(), a leitura sem lock antes da transação) quanto o pacote
// "postgres" (usado só dentro de executarMutacaoEmpresaBloqueada), para
// exercitar de ponta a ponta o caminho que roda de verdade em produção.

const CORE_KEY="arced_ponto_v1";
const PONTO_KEY="arced_ponto_v1__ponto";
const LOOKAHEAD_KEY="arced_ponto_v1__lookahead";
const CONFIG_KEY="arced_ponto_v1__config";
const EQUIPAMENTOS_KEY="arced_ponto_v1__equipamentos";
const RDO_KEY="arced_ponto_v1__rdo";

const testState=vi.hoisted(()=>({
  rows:{},
  transactionCalls:[],
}));

const queryFor=table=>{
  const filters={};
  let inFilter=null;
  let likeFilter=null;
  let orderFilter=null;
  const query={
    select(){return query;},
    eq(key,value){filters[key]=value;return query;},
    in(key,values){inFilter={key,values};return query;},
    // lerLinha() usa .like("key", `${prefix}%`) para descobrir as linhas de
    // Ponto por obra (número dinâmico, ver server/attendance-obra-routing.js)
    // - o mock só precisa entender o padrão de prefixo simples usado ali.
    like(key,pattern){likeFilter={key,prefix:String(pattern||"").replace(/%$/,"")};return query;},
    order(field,opts){orderFilter={field,ascending:opts?.ascending!==false};return query;},
    maybeSingle:async()=>{
      if(table!=="company_app_data")return{data:null,error:null};
      const row=testState.rows[filters.key];
      if(!row||(filters.company_id&&filters.company_id!==row.company_id))return{data:null,error:null};
      return{data:{value:row.value,updated_at:row.updated_at},error:null};
    },
    then(resolve,reject){
      let result;
      if(inFilter){
        const matches=(inFilter.values||[])
          .map(key=>testState.rows[key])
          .filter(Boolean)
          .map(row=>({key:row.key,value:row.value,updated_at:row.updated_at}));
        result={data:matches,error:null};
      }else if(likeFilter){
        const matches=Object.values(testState.rows)
          .filter(row=>String(row[likeFilter.key]||"").startsWith(likeFilter.prefix))
          .filter(row=>!filters.company_id||filters.company_id===row.company_id)
          .map(row=>({key:row.key,value:row.value,updated_at:row.updated_at}));
        if(orderFilter){
          const direction=orderFilter.ascending?1:-1;
          matches.sort((a,b)=>direction*String(a[orderFilter.field]||"").localeCompare(String(b[orderFilter.field]||"")));
        }
        result={data:matches,error:null};
      }else{
        result={data:[],error:null};
      }
      return Promise.resolve(result).then(resolve,reject);
    },
  };
  return query;
};

const fakeDb=vi.hoisted(()=>({
  auth:{getUser:vi.fn(async()=>({data:{user:{id:"auth-admin"}},error:null}))},
  from:vi.fn(table=>queryFor(table)),
  rpc:vi.fn(async name=>{
    if(name.startsWith("auth_rate_limit_"))return{data:null,error:null};
    return{data:null,error:{code:"PGRST202",message:`Unexpected RPC ${name}`}};
  }),
}));

vi.mock("@supabase/supabase-js",()=>({
  createClient:()=>fakeDb,
}));

// Mock mínimo do pacote "postgres" - só o suficiente para
// executarMutacaoEmpresaBloqueada/gravarMutacaoNaTransacao funcionarem: um
// SELECT...FOR UPDATE, um UPDATE de company_app_data e um INSERT em
// audit_events (o branch financeiro não é exercitado aqui, já tem
// cobertura própria via a suíte de FINANCIAL_ENGINE_ENFORCE).
const bumpUpdatedAt=isoString=>new Date(new Date(isoString).getTime()+1000).toISOString();

// Fiel ao driver `postgres`: tx.json(x) grava o objeto; um texto interpolado
// num parâmetro jsonb seria gravado como TEXTO, e o teste precisa enxergar
// isso (era o que fazia a base ser regravada a cada leitura).
const PG_JSON=Symbol("pg-json");
const valorJsonb=value=>value&&typeof value==="object"&&PG_JSON in value?value[PG_JSON]:value;
const comJson=tx=>Object.assign(tx,{json:value=>({[PG_JSON]:value})});
const makeTransaction=()=>comJson(async(strings,...values)=>{
  const sql=strings.join("?");
  testState.transactionCalls.push(sql.slice(0,40));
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
    // `value` chega como JSON.stringify(encodeAppData(...)) - a mesma coisa
    // que o driver real manda para uma coluna jsonb. O Supabase client
    // devolve jsonb já desserializado num read normal, então o mock precisa
    // fazer o parse aqui para simular o mesmo formato no próximo lerLinha().
    testState.rows[key]={...row,company_id:companyId,key,value:valorJsonb(value),updated_at:updatedAt};
    return[{updated_at:updatedAt}];
  }
  if(sql.includes("insert into audit_events")){
    return[];
  }
  if(sql.includes("financial_guard_source_reconciliation"))return [];
  throw new Error(`Query inesperada no mock de postgres: ${sql.slice(0,80)}`);
});

vi.mock("postgres",()=>({
  default:vi.fn(()=>({
    begin:async callback=>callback(makeTransaction()),
    end:async()=>{},
  })),
}));

vi.mock("../../server/inter-mrc-read.js",async importOriginal=>{
  const original=await importOriginal();
  return {...original,interMrcReadAction:context=>original.interMrcReadAction({...context,
    settings:()=>({account:"987654"}),
    read:async()=>({rows:context.body?.date==="2026-08-21"?
      [{date:"2026-08-21",bankId:"selected-bank-reference",amountCents:12500,title:"Pix recebido"},
        {date:"2026-08-21",bankId:"other-bank-reference",amountCents:12500,title:"Outro Pix"}]:
      [{date:"2026-08-20",bankId:"bank-reference",amountCents:236800,title:"Pix"}],balanceCents:9500}),
  })};
});

let handler;
const callApi=async body=>{
  let statusCode=200;
  let payload;
  const req={body,query:{},headers:{"x-forwarded-for":"127.0.0.1"}};
  const res={
    setHeader(){},
    status(code){statusCode=code;return res;},
    json(value){payload=value;return value;},
  };
  await handler(req,res);
  return{status:statusCode,body:payload};
};

const initialData=()=>({
  usuarios:[{id:"admin-a",nome:"Administradora A",role:"admin",authUserId:"auth-admin",active:true}],
  obras:[],employees:[],changeLog:[],
});

const opCommand=(type,payload,extra={})=>({
  action:"operational-command",accessToken:"valid-token",
  command:{type,payload,expectedVersion:0,idempotencyKey:`test-idem-key-${type.toLowerCase()}`,...extra},
});

describe("/api/data · caminho travado (executarMutacaoEmpresaBloqueada) roteia por domínio de verdade",()=>{
  beforeAll(async()=>{
    process.env.SUPABASE_URL="https://locked.test";
    process.env.SUPABASE_SERVICE_ROLE_KEY="service-role-test";
    process.env.POSTGRES_URL_NON_POOLING="postgres://user:pass@localhost:5432/app";
    vi.resetModules();
    ({default:handler}=await import("../../api/data.js"));
  },30000);

  afterAll(()=>{delete process.env.POSTGRES_URL_NON_POOLING;});

  beforeEach(()=>{
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-21T12:00:00.000Z"));
    testState.transactionCalls.length=0;
    testState.rows={
      [CORE_KEY]:{company_id:"arcd",key:CORE_KEY,value:initialData(),updated_at:"2026-08-21T10:00:00.000Z"},
      [PONTO_KEY]:{company_id:"arcd",key:PONTO_KEY,value:{attendance:{}},updated_at:"2026-08-21T10:00:00.000Z"},
      [LOOKAHEAD_KEY]:{company_id:"arcd",key:LOOKAHEAD_KEY,value:{lookaheadWindows:[]},updated_at:"2026-08-21T10:00:00.000Z"},
      [CONFIG_KEY]:{company_id:"arcd",key:CONFIG_KEY,value:{config:{}},updated_at:"2026-08-21T10:00:00.000Z"},
      [EQUIPAMENTOS_KEY]:{company_id:"arcd",key:EQUIPAMENTOS_KEY,value:{equipamentos:[]},updated_at:"2026-08-21T10:00:00.000Z"},
      [RDO_KEY]:{company_id:"arcd",key:RDO_KEY,value:{rdos:[]},updated_at:"2026-08-21T10:00:00.000Z"},
    };
    fakeDb.from.mockClear();
  });
  afterAll(()=>vi.useRealTimers());

  it("protege o Pix já pago na MRC e bloqueia conciliação Inter na ARCD",async()=>{
    const account={id:"bank-inter",conta:"987654",banco:"Banco Intermedium",ativa:true};
    const row={id:"imported-ofx",contaBancariaId:account.id,data:"2026-08-20",valor:2368,
      fitid:"old-ofx-reference",status:"conciliado"};
    const previousCompany=process.env.COMPANY_ID;
    try{
      for(const company of ["mrc","arcd"]){
        process.env.COMPANY_ID=company;
        const initial={...initialData(),contasBancarias:[account],transacoes:[row]};
        testState.rows={[CORE_KEY]:{company_id:company,key:CORE_KEY,value:initial,updated_at:"2026-08-21T10:00:00Z"}};
        testState.transactionCalls.length=0;
        const response=await callApi({accessToken:"valid-token",action:"inter-mrc-sync"});
        if(company==="mrc"){
          expect(response.status).toBe(200);
          expect(response.body).toMatchObject({ok:true,summary:{imported:0,possibleDuplicates:1},inter:{checked:1}});
          expect(testState.transactionCalls.some(sql=>sql.includes("select value"))).toBe(true);
        }else{
          expect(response.status).toBe(403);
          expect(testState.transactionCalls).toHaveLength(0);
        }
        expect(testState.rows[CORE_KEY].value).toEqual(initial);
        expect(testState.transactionCalls.some(sql=>sql.includes("update company_app_data"))).toBe(false);
      }
    }finally{
      if(previousCompany===undefined)delete process.env.COMPANY_ID;
      else process.env.COMPANY_ID=previousCompany;
    }
  });

  it("confirma a correspondência sob bloqueio uma vez e impede o mesmo comando na ARCD",async()=>{
    const account={id:"bank-inter",conta:"987654",banco:"Banco Intermedium",ativa:true};
    const bank={date:"2026-08-20",bankId:"bank-reference",amountCents:236800};
    const row={id:"imported-ofx",contaBancariaId:account.id,data:bank.date,valor:2368,fitid:bank.bankId,status:"conciliado"};
    const request={action:"inter-mrc-match",accessToken:"valid-token",date:bank.date,amountCents:bank.amountCents,
      movementKey:interMovementKey(bank),reference:bank.bankId,transactionId:row.id};
    const previousCompany=process.env.COMPANY_ID;
    try{
      for(const company of ["mrc","arcd"]){
        process.env.COMPANY_ID=company;
        const initial={...initialData(),contasBancarias:[account],transacoes:[row]};
        testState.rows={[CORE_KEY]:{company_id:company,key:CORE_KEY,value:initial,updated_at:"2026-08-21T10:00:00Z"}};
        testState.transactionCalls.length=0;
        const first=await callApi(request);
        if(company==="mrc"){
          expect(first.status).toBe(200);
          expect(first.body.match).toMatchObject({transactionId:row.id,confirmed:true,status:"conciliado"});
          expect(first.body.sections.transacoes[0].metadadosImportacao.interMatch.evidence).toBe("shared-reference");
          expect((await callApi(request)).status).toBe(200);
          expect(testState.transactionCalls.filter(sql=>sql.includes("update company_app_data"))).toHaveLength(1);
          expect(testState.transactionCalls.filter(sql=>sql.includes("insert into audit_events"))).toHaveLength(1);
        }else{
          expect(first.status).toBe(403);
          expect(testState.transactionCalls).toHaveLength(0);
        }
      }
    }finally{
      if(previousCompany===undefined)delete process.env.COMPANY_ID;
      else process.env.COMPANY_ID=previousCompany;
    }
  });

  it("importa só o movimento selecionado como pendente e reaproveita o mesmo registro no reenvio",async()=>{
    const company=process.env.COMPANY_ID;
    try{
      process.env.COMPANY_ID="mrc";
      const bank={date:"2026-08-21",bankId:"selected-bank-reference",amountCents:12500};
      const initial={...initialData(),contasBancarias:[{id:"inter",conta:"987654",banco:"Banco Intermedium",ativa:true}],transacoes:[]};
      testState.rows={[CORE_KEY]:{company_id:"mrc",key:CORE_KEY,value:initial,updated_at:"2026-08-21T10:00:00Z"}};
      const request={action:"inter-mrc-import-one",accessToken:"valid-token",date:bank.date,movementKey:interMovementKey(bank)};
      const first=await callApi(request);
      expect(first).toMatchObject({status:200,body:{ok:true,idempotent:false,link:{status:"pendente"}}});
      expect(first.body.sections.transacoes).toMatchObject([{status:"pendente",fitid:bank.bankId,valor:125,vinculo:null}]);
      const second=await callApi(request);
      expect(second).toMatchObject({status:200,body:{ok:true,idempotent:true,link:{transactionId:first.body.link.transactionId}}});
      expect(testState.transactionCalls.filter(sql=>sql.includes("update company_app_data"))).toHaveLength(1);
      process.env.COMPANY_ID="arcd";
      testState.rows={[CORE_KEY]:{company_id:"arcd",key:CORE_KEY,value:initial,updated_at:"2026-08-21T10:00:00Z"}};
      expect((await callApi(request)).status).toBe(403);
    }finally{
      if(company===undefined)delete process.env.COMPANY_ID;
      else process.env.COMPANY_ID=company;
    }
  });

  it("edita apenas a descrição de conciliação e registra o histórico sem mudar o caixa ou o DRE",async()=>{
    const transaction={id:"bank-row",status:"conciliado",data:"2026-08-21",valor:125,descricao:"Pix original",descricaoOriginal:"Pix original",fitid:"bank-reference",vinculo:{tipo:"pagamento",id:"existing"}};
    const initial={...initialData(),transacoes:[transaction],payments:[{id:"existing",date:transaction.data,amount:125,transacaoId:transaction.id}]};
    testState.rows[CORE_KEY].value=initial;
    const type="DESCRICAO_CONCILIACAO_EDITADA";
    const payload={id:transaction.id,description:"Locação de equipamento",expectedDescription:transaction.descricao};
    const edited=await callApi(opCommand(type,payload));
    expect(edited).toMatchObject({status:200,body:{ok:true,sections:{transacoes:[{...transaction,descricaoLancamento:payload.description}],
      historicoConc:[{acao:"descricao_editada",detalhes:"Pix original → Locação de equipamento"}]}}});
    const result={...initial,...edited.body.sections};
    expect(buildFinancialLedger(result).events).toEqual(buildFinancialLedger(initial).events);
    const request=[{year:2026,month:7,scope:"company_dre"}];
    expect(buildRequestedDreProjectionRows(result,request)).toEqual(buildRequestedDreProjectionRows(initial,request));
    const stale=await callApi(opCommand(type,{...payload,description:"Edição concorrente"},{idempotencyKey:"stale-bank-description-edit"}));
    expect(stale.status).toBe(409);
    testState.rows[CORE_KEY].value={...initial,usuarios:[{...initial.usuarios[0],obraId:"work"}]};
    expect((await callApi(opCommand(type,payload))).status).toBe(403);
  });

  it("persiste projeto e cronômetro com identidade e horário do servidor, deduplicando reenvio",async()=>{
    const form={name:"Projeto de arquitetura",obraId:"",responsibleId:"admin-a",discipline:"Arquitetura",stage:"Executivo",status:"ativo",plannedHours:20,deadline:"2026-11-30"};
    const created=await callApi(opCommand("PROJETO_ENGENHARIA_SALVO",{projectId:"eng-api",project:form}));
    expect(created.status).toBe(200);
    expect(created.body.sections.engineeringProjects[0]).toMatchObject({id:"eng-api",version:1});
    const startRequest=opCommand("PROJETO_CRONOMETRO_INICIADO",{projectId:"eng-api"},{actorId:"forged-user",actorRole:"admin",now:"1990-01-01T00:00:00Z"});
    const started=await callApi(startRequest);
    expect(started.status).toBe(200);
    const session=started.body.sections.engineeringProjects[0].sessions[0];
    expect(session).toMatchObject({userId:"admin-a",startedAt:"2026-08-21T12:00:00.000Z"});
    const retry=await callApi(startRequest);
    expect(retry.body.idempotent).toBe(true);
    expect(retry.body.data.engineeringProjects[0].sessions).toHaveLength(1);
    const duplicate=await callApi(opCommand("PROJETO_CRONOMETRO_INICIADO",{projectId:"eng-api"},{idempotencyKey:"second-start-other-tab-123"}));
    expect(duplicate.status).toBe(409);
    vi.setSystemTime(new Date("2026-08-21T13:30:00.000Z"));
    const stopped=await callApi(opCommand("PROJETO_CRONOMETRO_PAUSADO",{projectId:"eng-api",sessionId:session.id},{now:"2050-01-01T00:00:00Z"}));
    expect(stopped.status).toBe(200);
    expect(stopped.body.sections.engineeringProjects[0].sessions[0].endedAt).toBe("2026-08-21T13:30:00.000Z");
    const loaded=await callApi({action:"load",accessToken:"valid-token"});
    expect(loaded.status).toBe(200);
    expect(loaded.body.data.engineeringProjects[0].sessions).toEqual(stopped.body.sections.engineeringProjects[0].sessions);
  });

  it("não permite falsificar horas ou revisões por snapshot ou delta",async()=>{
    const result=await callApi({action:"save-sections",accessToken:"valid-token",sections:{engineeringProjects:[{id:"forged",sessions:[{adjustedSeconds:999999}]}]}});
    expect(result.status).toBe(409);
    expect(result.body.code).toBe("ATTENDANCE_GRANULAR_REQUIRED");
    const delta=await callApi({action:"save-sections",accessToken:"valid-token",sectionDeltas:{engineeringProjects:{changed:[{id:"forged"}],original:[],removed:[]}}});
    expect(delta.status).toBe(409);
    expect(testState.rows[CORE_KEY].value.engineeringProjects).toBeUndefined();
  });

  it("movimenta atividades Kanban pela API travada e rejeita a versão anterior",async()=>{
    const form={name:"Projeto Kanban API",obraId:"",responsibleId:"admin-a",discipline:"Arquitetura",stage:"Executivo",status:"ativo",plannedHours:20};
    await callApi(opCommand("PROJETO_ENGENHARIA_SALVO",{projectId:"eng-api",project:form}));
    const saved=await callApi(opCommand("PROJETO_ATIVIDADE_SALVA",{projectId:"eng-api",task:{title:"Conferir planta",responsibleId:"admin-a",status:"pendente"}},{expectedVersion:1}));
    expect(saved.status).toBe(200);
    const taskId=saved.body.sections.engineeringProjects[0].tasks[0].id;
    const moved=await callApi(opCommand("PROJETO_ATIVIDADE_MOVIDA",{projectId:"eng-api",taskId,status:"em_revisao"},{expectedVersion:2}));
    expect(moved.status).toBe(200);
    expect(moved.body.sections.engineeringProjects[0].tasks[0].status).toBe("em_revisao");
    const stale=await callApi(opCommand("PROJETO_ATIVIDADE_MOVIDA",{projectId:"eng-api",taskId,status:"concluida"},{expectedVersion:2,idempotencyKey:"stale-kanban-move-api-123"}));
    expect(stale.status).toBe(409);
    const loaded=await callApi({action:"load",accessToken:"valid-token"});
    expect(loaded.body.data.engineeringProjects[0].tasks[0].status).toBe("em_revisao");
    expect(loaded.body.data.engineeringProjects[0].history.at(-1).type).toBe("PROJETO_ATIVIDADE_MOVIDA");
  });

  it("persiste a redistribuição das posições do Kanban de projetos na mesma gravação do movimento",async()=>{
    const project={stage:"Executivo",status:"ativo",version:1,boardOrder:1024};
    const first={...project,id:"primeiro"};
    const target={...project,id:"segundo"};
    const moving={...project,id:"movel",stage:"Anteprojeto"};
    testState.rows[CORE_KEY].value.engineeringProjects=[first,target,moving];
    const request=opCommand("PROJETO_CARTAO_MOVIDO",{
      projectId:moving.id,stage:"Executivo",beforeId:target.id,
    },{expectedVersion:1});

    const result=await callApi(request);
    expect(result.status).toBe(200);
    const saved=testState.rows[CORE_KEY].value.engineeringProjects;
    expect(saved[0]).toEqual(first);
    expect(saved[1]).toEqual({...target,boardOrder:3072});
    expect(saved[2]).toMatchObject({stage:"Executivo",boardOrder:2048,version:2,
      history:[{type:"PROJETO_CARTAO_MOVIDO"}]});
    expect((await callApi(request)).body.idempotent).toBe(true);
    expect(testState.rows[CORE_KEY].value.engineeringProjects).toEqual(saved);
  });

  it("persiste pastas e revisões pela API com horário do servidor, idempotência e proteção de snapshot",async()=>{
    testState.rows[CORE_KEY].value.obras=[{id:'files-work',name:'Obra de teste'}];
    const folder=await callApi(opCommand('ARQUIVOS_PASTA_SALVA',{obraId:'files-work',id:'folder',name:'Projetos'},{expectedVersion:0,now:'1900-01-01T00:00:00Z'}));
    expect(folder.status).toBe(200);
    expect(folder.body.sections.workFileCabinets[0].history[0].at).not.toContain('1900');
    const payload={obraId:'files-work',id:'doc',folderId:'folder',name:'Planta',revisionId:'r1',label:'R01',kind:'link',url:'https://example.org/planta.pdf'};
    const op=opCommand('ARQUIVOS_DOCUMENTO_ADICIONADO',payload,{expectedVersion:1,idempotencyKey:'files-api-idempotent-document-123'});
    expect((await callApi(op)).status).toBe(200);expect((await callApi(op)).status).toBe(200);
    const revision=await callApi(opCommand('ARQUIVOS_REVISAO_ADICIONADA',{...payload,revisionId:'r2',label:'R02'},{expectedVersion:2}));
    expect(revision.status).toBe(200);
    const loaded=await callApi({action:'load',accessToken:'valid-token'});
    expect(loaded.body.data.workFileCabinets[0].documents[0].revisions).toHaveLength(2);
    const forged=await callApi({action:'save-sections',accessToken:'valid-token',sections:{workFileCabinets:[]}});
    expect(forged.status).toBe(409);
    expect(testState.rows[CORE_KEY].value.workFileCabinets[0].documents).toHaveLength(1);
  });

  it("reaproveita a lerLinha() já feita no topo do handler - não relê pelo Supabase dentro de executarMutacaoEmpresaBloqueada",async()=>{
    await callApi(opCommand("EQUIPAMENTO_SALVO",{equipment:{id:"eq-reuse",nome:"Compactador"}}));
    // lerLinha() faz 3 chamadas (linha core + linhas separadas via .in() +
    // linhas de Ponto por obra via .like(), Fase 1.5 - ver
    // server/attendance-obra-routing.js). Sem o reaproveitamento de `linha`,
    // executarMutacaoEmpresaBloqueada faria uma SEGUNDA lerLinha() antes de
    // travar - 6 chamadas ao todo.
    expect(fakeDb.from.mock.calls.filter(([table])=>table==="company_app_data")).toHaveLength(3);
  });

  it("grava EQUIPAMENTO_SALVO na linha de equipamentos, sem tocar a linha core",async()=>{
    const result=await callApi(opCommand("EQUIPAMENTO_SALVO",{equipment:{id:"eq-1",nome:"Betoneira"}}));
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.rows[EQUIPAMENTOS_KEY].value.equipamentos).toHaveLength(1);
    expect(testState.rows[CORE_KEY].updated_at).toBe("2026-08-21T10:00:00.000Z");
  });

  it("grava LOOKAHEAD_CRIADO na linha de lookahead, sem tocar a linha core",async()=>{
    const result=await callApi(opCommand("LOOKAHEAD_CRIADO",{lookahead:{id:"la-1",obraId:"obra-x",horizonteSemanas:3,semanaInicio:"2026-08-24",semanaFim:"2026-09-13"}}));
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.rows[LOOKAHEAD_KEY].value.lookaheadWindows).toHaveLength(1);
    expect(testState.rows[CORE_KEY].updated_at).toBe("2026-08-21T10:00:00.000Z");
  });

  it("grava CONFIGURACAO_EMPRESA_SALVA na linha de config, sem tocar a linha core",async()=>{
    const result=await callApi(opCommand("CONFIGURACAO_EMPRESA_SALVA",{config:{companyName:"ARCD Obras"}}));
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.rows[CONFIG_KEY].value.config.companyName).toBe("ARCD Obras");
    expect(testState.rows[CORE_KEY].updated_at).toBe("2026-08-21T10:00:00.000Z");
  });

  it("grava RDO_CAMPO_ALTERADO na linha de RDO, sem tocar a linha core",async()=>{
    const result=await callApi(opCommand("RDO_CAMPO_ALTERADO",{report:{id:"rdo-1",obraId:"obra-x",data:"2026-08-20",status:"preparacao"}}));
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.rows[RDO_KEY].value.rdos).toHaveLength(1);
    expect(testState.rows[CORE_KEY].updated_at).toBe("2026-08-21T10:00:00.000Z");
  });

    it.each(["admin","rh"])("registra a saida com frota transferida e preserva o historico como %s",async role=>{
      const core=testState.rows[CORE_KEY].value;
      core.usuarios[0].role=role;
      core.obras=[{id:"work",name:"Obra de teste"}];
      const worker={id:"masked-worker",name:"Pessoa de teste",role:"Servente",workArea:"campo",dailyRate:120,vtDaily:0,vrDaily:0,obra:"work",startDate:"2026-02-01",endDate:"",active:true,status:"ativo",remunerationMode:"daily",version:3,terminationReason:""};
      core.employees=[worker];
      core.pagamentosFolha=[{id:"settlement",employeeId:worker.id,valor:600,data:"2026-11-20"}];
      const attendanceKey=attendanceObraKey(PONTO_KEY,"work");
      testState.rows[attendanceKey]={company_id:"arcd",key:attendanceKey,updated_at:testState.rows[CORE_KEY].updated_at,value:{attendance:{[worker.id]:{"2026-11-25":{status:"P",obraId:"work"}}}}};
      core.changeLog=[{id:"initial",type:"created",empId:worker.id,date:"2026-02-01"}];
      testState.rows[EQUIPAMENTOS_KEY]={company_id:"arcd",key:EQUIPAMENTOS_KEY,updated_at:testState.rows[CORE_KEY].updated_at,value:{equipamentos:[],rentalCompanyTransfer:{status:"active",role:"source",destinationCompanyId:"mrc"}}};
      const preserved=structuredClone({payments:core.pagamentosFolha,attendance:testState.rows[attendanceKey],history:core.changeLog,fleet:testState.rows[EQUIPAMENTOS_KEY].value});
      const cmd=opCommand("FUNCIONARIO_SALVO",{employee:{...worker,endDate:"2026-11-25",active:false,status:"desligado",terminationReason:"Teste",terminationType:"sem_justa_causa",terminationNotes:"",terminationRegisteredBy:"Operador de teste",terminationRegisteredAt:"2026-12-02T18:54:00Z",lastObra:"work"}},{expectedVersion:3});
      const response=await callApi(cmd);
      expect(response).toMatchObject({status:200,body:{ok:true}});
      const after=testState.rows[CORE_KEY].value;
      expect(after.employees[0]).toMatchObject({status:"desligado",endDate:"2026-11-25",version:4});
      expect(after.pagamentosFolha).toEqual(preserved.payments);
      expect(testState.rows[attendanceKey]).toEqual(preserved.attendance);
      expect(after.changeLog.slice(0,1)).toEqual(preserved.history);
      expect(after.changeLog.at(-1)).toMatchObject({type:"dismissal",date:"2026-11-25"});
      expect(testState.rows[EQUIPAMENTOS_KEY].value).toEqual(preserved.fleet);
    });

    it("mantem o bloqueio de gravacao de equipamentos na empresa de origem",async()=>{
      const row={company_id:"arcd",key:EQUIPAMENTOS_KEY,updated_at:testState.rows[CORE_KEY].updated_at,value:{equipamentos:[],rentalCompanyTransfer:{status:"active",role:"source",destinationCompanyId:"mrc"}}};
      testState.rows[EQUIPAMENTOS_KEY]=row;
      const before=structuredClone(row);
      const response=await callApi(opCommand("CADASTRO_FISICO_EQUIPAMENTOS_MIGRADO",{}));
      expect(response).toMatchObject({status:409,body:{reason:expect.stringContaining("empresa MRC")}});
      expect(testState.rows[EQUIPAMENTOS_KEY]).toEqual(before);
    });

  it("mantém FUNCIONARIO_SALVO na linha core, comportamento inalterado",async()=>{
    const result=await callApi(opCommand("FUNCIONARIO_SALVO",{employee:{id:"emp-1",name:"João",dailyRate:150,startDate:"2026-08-20"}}));
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.rows[CORE_KEY].value.employees).toHaveLength(1);
  });
  it('edita cadastro legado por diária sem exigir dados CLT e preserva ponto e pagamentos',async()=>{
    const core=testState.rows[CORE_KEY].value;
    const legacy={id:'e',name:'Legado QA',role:'SERVENTE',dailyRate:100,vtDaily:0,vrDaily:0,startDate:'2026-03-20',active:true,version:1};
    core.employees=[legacy];core.pagamentosFolha=[{id:'real',employeeId:'e',valor:600,data:'2026-08-20'}];
    const response=await callApi(opCommand('FUNCIONARIO_SALVO',{employee:{...legacy,phone:'81999999999',remunerationMode:'daily',monthlySalary:0,cltPayroll:null}},{expectedVersion:1}));
    expect(response).toMatchObject({status:200,body:{ok:true}});
    expect(testState.rows[CORE_KEY].value.employees[0]).toMatchObject({phone:'81999999999',dailyRate:100,vtDaily:0,vrDaily:0,version:2});
    expect(testState.rows[CORE_KEY].value.pagamentosFolha).toEqual([{id:'real',employeeId:'e',valor:600,data:'2026-08-20'}]);
    expect(testState.rows[PONTO_KEY].value).toEqual({attendance:{}});
  });

  it('define modalidade pelo ponto na API real, com autorização e pagamentos preservados',async()=>{
    const core=testState.rows[CORE_KEY].value;
    core.obras=[{id:'o',name:'Obra QA'}];
    core.employees=[{id:'e',name:'Operário QA',cpf:'529.982.247-25',phone:'81999999999',role:'Pedreiro',obra:'o',startDate:'2026-05-01',active:true,dailyRate:120,monthlySalary:2406.8,workdayHours:8,workStart:'07:00',pixType:'CPF',pixKey:'52998224725',pixHolder:'Operário QA',examExpiresAt:'2027-05-01',remunerationMode:'daily',version:1,cltPayroll:{profile:{registration:'001',cbo:'715210',category:'professional'}}}];
    core.pagamentosFolha=[{id:'preservar',employeeId:'e',data:'2026-08-20',valor:600}];
    const response=await callApi(opCommand('FUNCIONARIO_MODALIDADE_DEFINIDA',{employeeId:'e',mode:'clt',effectiveFrom:'2026-09-01',reason:'Contrato mensal formalizado'},{expectedVersion:1}));
    expect(response).toMatchObject({status:200,body:{ok:true}});
    expect(testState.rows[CORE_KEY].value.employees[0]).toMatchObject({remunerationMode:'clt',remunerationEffectiveFrom:'2026-09-01',version:2});
    expect(testState.rows[CORE_KEY].value.pagamentosFolha).toEqual([{id:'preservar',employeeId:'e',data:'2026-08-20',valor:600}]);
  });

  it("cai de volta a gravar a linha core quando a linha separada ainda não foi semeada",async()=>{
    delete testState.rows[EQUIPAMENTOS_KEY];
    const result=await callApi(opCommand("EQUIPAMENTO_SALVO",{equipment:{id:"eq-2",nome:"Guincho"}}));
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.rows[CORE_KEY].value.equipamentos).toHaveLength(1);
  });
});
