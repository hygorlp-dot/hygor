// @vitest-environment node
import {PGlite} from "@electric-sql/pglite";
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {camadaSupabase} from "./ponto-eletronico/banco-pglite.test-helper.js";

const state=vi.hoisted(()=>({db:null,user:{id:"eng",nome:"Engenharia",role:"engenheiro",active:true}}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>new Proxy({},{get:(_,key)=>state.db[key]})}));
vi.mock("./app-auth.js",()=>({authenticateAppUser:async()=>state.user}));

let pg,handler;
const call=async body=>{
  let status=200,response;
  const res={setHeader(){},status(code){status=code;return res;},json(value){response=value;return value;}};
  await handler({method:"POST",body:{accessToken:"t",...body},headers:{"x-forwarded-for":"127.0.0.1"},query:{}},res);
  return {status,body:response};
};

describe("sinal de presença informa a última gravação dos dados",()=>{
  beforeAll(async()=>{
    vi.stubEnv("SUPABASE_URL","https://fixture.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","fixture-service");
    vi.stubEnv("COMPANY_ID","mrc");
    pg=new PGlite();
    await pg.exec(`create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by text,primary key(company_id,key));`);
    await pg.query(`insert into company_app_data(company_id,key,value,updated_at) values
      ('mrc','arced_ponto_v1','{}','2026-12-16T13:00:00Z'),
      ('mrc','arced_ponto_v1__orcamentos','{}','2026-12-16T13:38:00Z'),
      ('arcd','arced_ponto_v1__orcamentos','{}','2026-12-16T14:00:00Z')`);
    state.db=camadaSupabase(pg);
    vi.resetModules();
    ({default:handler}=await import("../api/presence.js"));
  });
  afterAll(async()=>{vi.unstubAllEnvs();await pg?.close();});

  it("devolve a gravação mais recente da própria empresa, sem contar a presença",async()=>{
    const r=await call({action:"heartbeat",sessionId:"sessao-teste-1234",tab:"orcamento"});
    expect(r.status).toBe(200);
    expect(new Date(r.body.dataUpdatedAt).toISOString()).toBe("2026-12-16T13:38:00.000Z");
  });

  it("muda quando outra pessoa salva o orçamento",async()=>{
    await pg.query(`update company_app_data set updated_at='2026-12-16T13:40:00Z' where company_id='mrc' and key='arced_ponto_v1__orcamentos'`);
    const r=await call({action:"heartbeat",sessionId:"sessao-teste-1234",tab:"orcamento"});
    expect(new Date(r.body.dataUpdatedAt).toISOString()).toBe("2026-12-16T13:40:00.000Z");
  });
});
