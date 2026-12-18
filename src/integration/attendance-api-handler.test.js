import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from "vitest";

const CORE_KEY="arced_ponto_v1";
const PONTO_KEY="arced_ponto_v1__ponto";

const testState=vi.hoisted(()=>({
  rows:{},
  rpcCalls:[],
  sourceEvents:[],
  concurrentWrites:[],
}));
vi.mock('../../server/pg-conexao.js',()=>({comSql:callback=>callback(async(parts)=>{
  const query=parts.join('?');
  if(query.includes('from ponto_eventos'))return testState.sourceEvents;
  if(query.includes('from ponto_marcacoes'))return [];
  throw new Error(`Consulta não prevista na prévia: ${query}`);
})}));

// O mock simula a tabela company_app_data de verdade: várias linhas por
// (company_id,key). Desde a separação de linhas por domínio (20/08/2026,
// ver server/domain-row-routing.js), o ponto grava numa linha própria
// (PONTO_KEY) em vez da linha core (CORE_KEY) - o mock precisa saber
// diferenciar as duas para os testes continuarem exercitando o caminho real.
const queryFor=table=>{
  const filters={};
  let mode="select";
  let values=null;
  let inFilter=null;
  let likeFilter=null;
  let orderFilter=null;
  const query={
    select(){return query;},
    update(next){mode="update";values=next;return query;},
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
      if(mode==="update"){
        testState.rows[filters.key]={...row,...values};
        return{data:testState.rows[filters.key],error:null};
      }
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
  auth:{
    getUser:vi.fn(async()=>({data:{user:{id:"auth-eng"}},error:null})),
  },
  from:vi.fn(table=>queryFor(table)),
  rpc:vi.fn(async(name,args)=>{
    if(name.startsWith("auth_rate_limit_"))return{data:null,error:null};
    if(name==="company_save_with_audit"){
      testState.rpcCalls.push(args);
      testState.concurrentWrites.shift()?.();
      const row=testState.rows[args.p_key];
      if(!row||row.updated_at!==args.p_expected_updated_at){
        return{data:[{updated_at:row?.updated_at||null,applied:false}],error:null};
      }
      const updatedAt=new Date(new Date(row.updated_at).getTime()+1000).toISOString();
      testState.rows[args.p_key]={...row,value:args.p_value,updated_at:updatedAt};
      return{data:[{updated_at:updatedAt,applied:true}],error:null};
    }
    if(name==="attendance_archive_transaction"&&args.p_company_id==="arcd__health_probe"){
      return{data:[{applied:false}],error:null};
    }
    return{data:null,error:{code:"PGRST202",message:`Unexpected RPC ${name}`}};
  }),
}));

vi.mock("@supabase/supabase-js",()=>({
  createClient:()=>fakeDb,
}));

let handler;
const callApi=async body=>{
  let statusCode=200;
  let payload;
  const req={body,query:{},headers:{"x-forwarded-for":"127.0.0.1"}};
  const res={
    status(code){statusCode=code;return res;},
    json(value){payload=value;return value;},
  };
  await handler(req,res);
  return{status:statusCode,body:payload};
};

const initialData=()=>({
  usuarios:[{
    id:"eng-a",nome:"Engenheira A",role:"engenheiro",obraId:"obra-a",
    authUserId:"auth-eng",active:true,
  }],
  obras:[{id:"obra-a",name:"Obra A"},{id:"obra-b",name:"Obra B"}],
  employees:[
    {id:"e-a",name:"Equipe A",obra:"obra-a",active:true,startDate:"2020-01-01"},
    {id:"e-b",name:"Equipe B",obra:"obra-b",active:true,startDate:"2020-01-01"},
  ],
  changeLog:[],
});

const initialPontoData=()=>({
  attendance:{},attendanceLocks:{},unlockRequests:[],
  dailyCheckDate:"",attendanceOperationReceipts:[],
});

describe("/api/data · persistência granular do ponto",()=>{
  it.each(['attendance-preview-punches','attendance-sync-punches'])('engenharia não pode executar %s',async action=>{
    const result=await callApi({action,accessToken:'valid-token',startsOn:'2026-07-27',endsOn:'2026-07-28',operationId:'20000000-0000-4000-8000-000000000003',items:[]});
    expect(result.status).toBe(403);expect(testState.rpcCalls).toHaveLength(0);
  });
  it('RH consulta prévia biométrica pela API sem RPC nem escrita',async()=>{
    const previous=process.env.POSTGRES_URL_NON_POOLING;
    try{
      process.env.POSTGRES_URL_NON_POOLING='postgres://isolated-test';
      testState.rows[CORE_KEY].value.usuarios[0].role='rh';
      testState.rows[CORE_KEY].value.employees[0].workSchedules=[{code:'44h-seg-sex',effectiveFrom:'2026-07-01'}];
      testState.sourceEvents=['07:00','12:00','13:00','17:00'].map((hour,i)=>({id:`src-${i}`,employee_id:'e-a',obra_id:'obra-a',marcado_em:`2026-07-27T${hour}:00-03:00`,hora_confiavel:true,metodo:'facial',payload:{versaoJornada:1,tipoEvento:['entrada','intervalo','retorno','saida'][i]}}));
      const before=JSON.stringify(testState.rows);
      const response=await callApi({action:'attendance-preview-punches',accessToken:'valid-token',startsOn:'2026-07-27',endsOn:'2026-07-27',obraId:'all'});
      expect(response.status).toBe(200);expect(response.body.items[0]).toMatchObject({state:'ready',employeeId:'e-a',record:{status:'P'}});
      expect(JSON.stringify(testState.rows)).toBe(before);expect(testState.rpcCalls).toHaveLength(0);
    }finally{if(previous===undefined)delete process.env.POSTGRES_URL_NON_POOLING;else process.env.POSTGRES_URL_NON_POOLING=previous;}
  });
  // Timeout maior que o padrão de 10s: reimportar api/data.js puxa um
  // grafo de módulos pesado, e sob a suíte inteira rodando em paralelo
  // (disputa de CPU entre ~215 arquivos) isso passou de 10s por duas
  // vezes seguidas, mesmo levando poucas centenas de ms isolado.
  beforeAll(async()=>{
    process.env.SUPABASE_URL="https://attendance.test";
    process.env.SUPABASE_SERVICE_ROLE_KEY="service-role-test";
    vi.resetModules();
    ({default:handler}=await import("../../api/data.js"));
  },120000);

  beforeEach(()=>{
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-28T15:00:00.000Z"));
    // As duas linhas já existem - simula scripts/seed-split-domain-rows.mjs
    // já ter rodado, o pré-requisito documentado para o ponto gravar na
    // própria linha em produção.
    testState.rows={
      [CORE_KEY]:{
        company_id:"arcd",key:CORE_KEY,value:initialData(),
        updated_at:"2026-07-28T12:00:00.000Z",
      },
      [PONTO_KEY]:{
        company_id:"arcd",key:PONTO_KEY,value:initialPontoData(),
        updated_at:"2026-07-28T12:00:00.000Z",
      },
    };
    testState.rpcCalls.length=0;
    testState.concurrentWrites.length=0;
    fakeDb.rpc.mockClear();
    fakeDb.from.mockClear();
  });
  afterAll(()=>vi.useRealTimers());

  it("limita a verificação de persistência ao administrador e usa as sondas da empresa",async()=>{
    const request={action:"persistence-health",accessToken:"valid-token"};
    expect(await callApi(request)).toEqual({
      status:403,body:{error:"Apenas administradores verificam a persistência."},
    });
    expect(testState.rpcCalls).toHaveLength(0);

    Object.assign(testState.rows[CORE_KEY].value.usuarios[0],{role:"admin",obraId:""});
    const before=structuredClone(testState.rows);
    expect(await callApi(request)).toEqual({
      status:200,body:{ok:true,companyAppData:true,auditRpc:true,attendanceArchiveRpc:true},
    });
    expect(testState.rpcCalls).toMatchObject([{p_company_id:"arcd__health_probe",p_key:"health",p_action:"health_probe"}]);
    expect(testState.rows).toEqual(before);
  });

  describe.each(["save","save-sections"])("concorrência da gravação %s",action=>{
    const fixture=()=>{
      const row=testState.rows[CORE_KEY];
      Object.assign(row.value.usuarios[0],{role:"admin",obraId:""});
      row.value.condominios=[{id:"c1",nome:"Original",descricao:"Original"}];
      const base=structuredClone(row.value);
      const incoming={...base,condominios:[{...base.condominios[0],nome:"Edição local"}]};
      const request={
        action,
        accessToken:"valid-token",
        expectedUpdatedAt:row.updated_at,
        ...(action==="save"
          ? {basePayload:base,payload:incoming}
          : {baseSections:{condominios:base.condominios},sections:{condominios:incoming.condominios}}),
      };
      return request;
    };

    const writeConcurrently=(patch,updatedAt)=>{
      testState.concurrentWrites.push(()=>{
        const row=testState.rows[CORE_KEY];
        const condominios=[{...row.value.condominios[0],...patch}];
        testState.rows[CORE_KEY]={...row,updated_at:updatedAt,value:{...row.value,condominios}};
      });
    };

    it("relê a revisão perdida e mantém as duas alterações compatíveis",async()=>{
      const request=fixture();
      const concurrentAt="2026-07-28T12:00:01.000Z";
      writeConcurrently({descricao:"Edição concorrente"},concurrentAt);

      const result=await callApi(request);

      expect(result.status,result.body?.error).toBe(200);
      expect(result.body).toMatchObject({ok:true,merged:true,updatedAt:"2026-07-28T12:00:02.000Z"});
      expect(testState.rpcCalls.map(call=>call.p_expected_updated_at)).toEqual([request.expectedUpdatedAt,concurrentAt]);
      const merged=[{id:"c1",nome:"Edição local",descricao:"Edição concorrente"}];
      expect(testState.rows[CORE_KEY].value.condominios).toEqual(merged);
      expect(result.body.data.condominios).toEqual(merged);
      expect((await callApi(request)).status).toBe(200);
      expect(testState.rows[CORE_KEY].value.condominios).toEqual(merged);
    });

    it("retorna 409 para edição concorrente do mesmo campo sem gravar por cima",async()=>{
      const request=fixture();
      const concurrentAt="2026-07-28T12:00:01.000Z";
      writeConcurrently({nome:"Edição concorrente"},concurrentAt);

      const result=await callApi(request);

      expect(result).toMatchObject({status:409,body:{
        conflict:true,currentUpdatedAt:concurrentAt,conflicts:[{section:"condominios",id:"c1"}],
      }});
      expect(testState.rpcCalls).toHaveLength(1);
      expect(testState.rows[CORE_KEY].value.condominios[0].nome).toBe("Edição concorrente");
    });

    it("retorna 409 quando a revisão muda de novo na segunda tentativa",async()=>{
      const request=fixture();
      const concurrentAt="2026-07-28T12:00:01.000Z";
      const secondAt="2026-07-28T12:00:02.000Z";
      writeConcurrently({descricao:"Primeira edição concorrente"},concurrentAt);
      writeConcurrently({descricao:"Segunda edição concorrente"},secondAt);

      const result=await callApi(request);

      expect(result).toMatchObject({status:409,body:{conflict:true}});
      expect(testState.rpcCalls.map(call=>call.p_expected_updated_at)).toEqual([request.expectedUpdatedAt,concurrentAt]);
      expect(testState.rows[CORE_KEY]).toMatchObject({updated_at:secondAt,value:{
        condominios:[{id:"c1",nome:"Original",descricao:"Segunda edição concorrente"}],
      }});
    });
  });

  it.each([
    ["engenheiro", 403],
    ["engenheiro_auditor", 200],
  ])("conferência: verifica a criação de vistoria pelo perfil %s", async (role, expectedStatus) => {
    const row = testState.rows[CORE_KEY];
    const user = row.value.usuarios[0];
    user.role = role;
    row.value.conferencias = [];
    const inspection = {
      id: "vistoria-a", obraId: "obra-a",
      responsavelId: user.id, responsavel: user.nome, pendencias: [],
    };

    const result = await callApi({
      action: "save-sections", accessToken: "valid-token", expectedUpdatedAt: row.updated_at,
      sections: { conferencias: [inspection] }, baseSections: { conferencias: [] },
    });

    expect(result.status).toBe(expectedStatus);
    if (expectedStatus === 403) {
      expect(result.body.error).toBe("Somente o administrador ou o engenheiro auditor pode criar uma vistoria.");
      expect(testState.rpcCalls).toHaveLength(0);
      expect(testState.rows[CORE_KEY].value.conferencias).toEqual([]);
    } else {
      expect(testState.rows[CORE_KEY].value.conferencias).toEqual([inspection]);
    }
  });

  it('orçamento: persiste seis níveis e recusa sétimo, ciclo e pai ausente pelo handler real',async()=>{
    testState.rows[CORE_KEY].value={...initialData(),orcamentos:[]};
    const budget={id:'six-levels',obraId:'obra-a',nome:'Seis níveis',versionStatus:'rascunho',etapas:Array.from({length:6},(_,i)=>({id:'stage-'+i,parentId:i?'stage-'+(i-1):'',nome:'Etapa '+(i+1)})),itens:[{id:'six-item',etapaId:'stage-5',unidade:'M2',quantidade:2,precoUnit:10}]};
    const saved=await callApi({action:'save-sections',accessToken:'valid-token',expectedUpdatedAt:'2026-07-28T12:00:00.000Z',sections:{orcamentos:[budget]},baseSections:{orcamentos:[]}});
    expect(saved.status).toBe(200);const persisted=structuredClone(testState.rows[CORE_KEY].value.orcamentos);
    expect(persisted[0].etapas).toHaveLength(6);expect(persisted[0].itens[0].etapaId).toBe('stage-5');
    for(const mutate of [b=>b.etapas.push({id:'stage-6',parentId:'stage-5'}),b=>b.etapas[0].parentId='stage-5',b=>b.etapas[5].parentId='missing',b=>b.itens[0].etapaId='missing']){
      const changed=structuredClone(persisted);mutate(changed[0]);
      const result=await callApi({action:'save-sections',accessToken:'valid-token',expectedUpdatedAt:testState.rows[CORE_KEY].updated_at,sections:{orcamentos:changed},baseSections:{orcamentos:persisted}});
      expect(result.status,JSON.stringify(result.body)).toBe(409);expect(result.body.error).toMatch(/6 níveis|ciclo|superior|etapa válida/);expect(testState.rows[CORE_KEY].value.orcamentos).toEqual(persisted);
    }
  });

  it("orçamento: criar um novo com uma versão aprovada ecoada sem campos novos salva e não toca na aprovada",async()=>{
    const aprovado={id:"orc-v1",obraId:"obra-a",nome:"V1",versionStatus:"aprovado",status:"aprovado",lockedAt:"2026-09-30T12:50:42.313Z",
      etapas:[{id:"et-1",nome:"COBERTURA",parentId:"",pavimentoId:"cobertura",nivelM:3.15}],
      itens:[{id:"it-1",etapaId:"et-1",codigo:"100600",quantidade:2,precoUnit:10,baseUf:"",memorialMedicao:{version:1,model:"count"}}]};
    testState.rows[CORE_KEY].value={...initialData(),orcamentos:[aprovado]};
    // Cópia do navegador antes da correção do normalizador: sem pavimentoId,
    // nivelM e memorialMedicao, e com baseUf preenchido.
    const ecoado={...aprovado,etapas:[{id:"et-1",nome:"COBERTURA",parentId:""}],
      itens:[{id:"it-1",etapaId:"et-1",codigo:"100600",quantidade:2,precoUnit:10,baseUf:"PE"}]};
    const novo={id:"orc-novo",obraId:"obra-a",nome:"Novo",versionStatus:"rascunho",status:"rascunho",etapas:[],itens:[]};
    const salvo=await callApi({action:"save-sections",accessToken:"valid-token",expectedUpdatedAt:"2026-07-28T12:00:00.000Z",
      sections:{orcamentos:[ecoado,novo]},baseSections:{orcamentos:[ecoado]}});
    expect(salvo.status).toBe(200);
    const gravado=testState.rows[CORE_KEY].value.orcamentos;
    expect(gravado.map(o=>o.id)).toEqual(["orc-v1","orc-novo"]);
    expect(gravado[0]).toEqual(aprovado);
  });

  it("orçamento: alterar de fato a versão aprovada continua recusado",async()=>{
    const aprovado={id:"orc-v1",obraId:"obra-a",nome:"V1",versionStatus:"aprovado",status:"aprovado",etapas:[],
      itens:[{id:"it-1",codigo:"100600",quantidade:2,precoUnit:10}]};
    testState.rows[CORE_KEY].value={...initialData(),orcamentos:[aprovado]};
    const alterado={...aprovado,itens:[{...aprovado.itens[0],precoUnit:99}]};
    const salvo=await callApi({action:"save-sections",accessToken:"valid-token",expectedUpdatedAt:"2026-07-28T12:00:00.000Z",
      sections:{orcamentos:[alterado]},baseSections:{orcamentos:[aprovado]}});
    expect(salvo.status).toBe(409);
    expect(salvo.body.error).toMatch(/imutáveis/);
    expect(testState.rows[CORE_KEY].value.orcamentos[0]).toEqual(aprovado);
  });

  it("orçamento por delta: só o novo registro trafega, a lista é reconstruída e a auditoria fica compacta",async()=>{
    const outros=Array.from({length:30},(_,i)=>({id:`orc-${i}`,obraId:"obra-a",nome:`O${i}`,versionStatus:"rascunho",itens:[{id:`i-${i}`,quantidade:i}]}));
    const aprovado={id:"orc-v1",obraId:"obra-a",nome:"V1",versionStatus:"aprovado",itens:[{id:"it-1",precoUnit:10}]};
    testState.rows[CORE_KEY].value={...initialData(),orcamentos:[aprovado,...outros]};
    const novo={id:"orc-novo",obraId:"obra-a",nome:"Novo",versionStatus:"rascunho",itens:[]};
    const salvo=await callApi({action:"save-sections",accessToken:"valid-token",expectedUpdatedAt:"2026-07-28T12:00:00.000Z",
      sections:{},baseSections:{},sectionDeltas:{orcamentos:{changed:[novo],original:[],removed:[]}}});
    expect(salvo.status).toBe(200);
    const gravado=testState.rows[CORE_KEY].value.orcamentos;
    expect(gravado.map(o=>o.id)).toEqual(["orc-v1",...outros.map(o=>o.id),"orc-novo"]);
    expect(gravado[0]).toEqual(aprovado);
    const auditoria=testState.rpcCalls.at(-1);
    expect(auditoria.p_before.orcamentos).toEqual([]);
    expect(auditoria.p_after.orcamentos).toEqual([novo]);
  });

  it("orçamento por delta: alterar a versão aprovada continua recusado",async()=>{
    const aprovado={id:"orc-v1",obraId:"obra-a",nome:"V1",versionStatus:"aprovado",itens:[{id:"it-1",precoUnit:10}]};
    testState.rows[CORE_KEY].value={...initialData(),orcamentos:[aprovado]};
    const alterado={...aprovado,itens:[{id:"it-1",precoUnit:99}]};
    const salvo=await callApi({action:"save-sections",accessToken:"valid-token",expectedUpdatedAt:"2026-07-28T12:00:00.000Z",
      sections:{},baseSections:{},sectionDeltas:{orcamentos:{changed:[alterado],original:[aprovado],removed:[]}}});
    expect(salvo.status).toBe(409);
    expect(testState.rows[CORE_KEY].value.orcamentos[0]).toEqual(aprovado);
  });

  it("delta malformado é recusado sem gravar",async()=>{
    const salvo=await callApi({action:"save-sections",accessToken:"valid-token",expectedUpdatedAt:"2026-07-28T12:00:00.000Z",
      sections:{},baseSections:{},sectionDeltas:{orcamentos:{changed:[{nome:"sem id"}],original:[],removed:[]}}});
    expect(salvo.status).toBe(400);
    expect(testState.rpcCalls).toHaveLength(0);
  });

  it("DRE: engenheiro sem a aba DRE não lê nem a DRE da própria obra pela API",async()=>{
    const obra=await callApi({action:"financial-dre-report",accessToken:"valid-token",year:2026,month:6,obraId:"obra-a"});
    expect(obra.status).toBe(403);
    expect(obra.body.error).toMatch(/não tem acesso à DRE/);
    const empresa=await callApi({action:"financial-company-dre-report",accessToken:"valid-token",year:2026,month:6});
    expect(empresa.status).toBe(403);
    expect(fakeDb.from.mock.calls.some(([table])=>table==="financial_events")).toBe(false);
  });

  it("confirma no servidor, persiste após nova leitura e audita uma única vez",async()=>{
    const command={
      action:"attendance-upsert",
      operationId:"10000000-0000-4000-8000-000000000001",
      employeeId:"e-a",date:"2026-07-28",selectedObraId:"obra-a",
      record:{status:"P",ot:0,note:"Conferido",obraId:"obra-a"},
      confirmDailyCheck:true,accessToken:"valid-token",
    };
    const saved=await callApi(command);

    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({
      ok:true,
      result:{
        attendance:[expect.objectContaining({
          employeeId:"e-a",date:"2026-07-28",obraId:"obra-a",
          record:expect.objectContaining({status:"P",note:"Conferido"}),
        })],
        dailyCheckDate:"2026-07-28",
      },
      updatedAt:"2026-07-28T12:00:01.000Z",
    });
    expect(saved.body).not.toHaveProperty("data");
    expect(testState.rpcCalls).toHaveLength(1);
    // A gravação vai para a linha própria de ponto, não a linha core -
    // achado de 20/08/2026 (contenção EMPLOYEE_SAVED x ATTENDANCE_COMMANDS).
    expect(testState.rpcCalls[0]).toMatchObject({
      p_key:PONTO_KEY,
      p_action:"attendance_upsert",
      p_before:{attendance:expect.objectContaining({employeeId:"e-a",date:"2026-07-28"})},
      p_after:{attendance:expect.objectContaining({employeeId:"e-a",date:"2026-07-28"})},
    });
    // A linha core nunca foi tocada por esta gravação.
    expect(testState.rows[CORE_KEY].updated_at).toBe("2026-07-28T12:00:00.000Z");

    const reloaded=await callApi({action:"load",accessToken:"valid-token"});
    expect(reloaded.status).toBe(200);
    expect(reloaded.body.data.attendance["e-a"]["2026-07-28"]).toMatchObject({
      status:"P",note:"Conferido",obraId:"obra-a",
    });

    const repeated=await callApi(command);
    expect(repeated.status).toBe(200);
    expect(repeated.body.idempotent).toBe(true);
    expect(testState.rpcCalls).toHaveLength(1);
  });

  it("recusa no servidor a escrita de outra obra sem alterar o dataset",async()=>{
    const before=JSON.stringify(testState.rows[PONTO_KEY].value);
    const denied=await callApi({
      action:"attendance-upsert",accessToken:"valid-token",
      operationId:"10000000-0000-4000-8000-000000000002",
      employeeId:"e-b",date:"2026-07-28",selectedObraId:"obra-b",
      record:{status:"P",obraId:"obra-b"},
    });

    expect(denied).toMatchObject({status:403,body:{ok:false}});
    expect(JSON.stringify(testState.rows[PONTO_KEY].value)).toBe(before);
    expect(testState.rpcCalls).toHaveLength(0);
  });

  it("cai de volta a gravar a linha core quando a linha separada ainda não foi semeada (sem exigir ordem de deploy)",async()=>{
    delete testState.rows[PONTO_KEY];
    const result=await callApi({
      action:"attendance-upsert",accessToken:"valid-token",
      operationId:"10000000-0000-4000-8000-000000000003",
      employeeId:"e-a",date:"2026-07-28",selectedObraId:"obra-a",
      record:{status:"P",obraId:"obra-a"},
    });
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(testState.rpcCalls).toHaveLength(1);
    expect(testState.rpcCalls[0].p_key).toBe(CORE_KEY);
    expect(testState.rows[CORE_KEY].value.attendance["e-a"]["2026-07-28"]).toMatchObject({status:"P"});
  });
});
