// @vitest-environment node
import {PGlite} from "@electric-sql/pglite";
import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from "vitest";
import {camadaSupabase} from "./ponto-eletronico/banco-pglite.test-helper.js";
import {data as fixture,accountingCsv} from "../scripts/fixtures/accounting-data.mjs";
import {ACCOUNTING_COMMAND,ACCOUNTING_VERSION} from "../src/domains/financeiro/accounting-indicators.js";

// Comparação contábil × DRE oficial pelo handler real, no caminho de produção:
// POSTGRES_URL_NON_POOLING ligado, o comando aplicado sob trava na linha core
// (que não tem `attendance`) e o ponto numa linha própria da obra.
const state=vi.hoisted(()=>({db:null,email:"",pg:null}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>new Proxy({}, {
  get:(_,key)=>key==="auth"?{
    getUser:async()=>({data:{user:{id:`auth-${state.email}`,email:state.email}},error:null}),
  }:state.db[key],
})}));
vi.mock("./pg-conexao.js",()=>({comSql:callback=>callback({begin:fn=>state.pg.transaction(transaction=>{
  const tag=async(strings,...values)=>(await transaction.query(strings.reduce((text,part,index)=>text+(index?`$${index}`:"")+part,""),values)).rows;
  tag.json=value=>JSON.stringify(value);
  return fn(tag);
})})}));

let handler;
const usuario=(id,extra={})=>({id,email:`${id}@teste.invalid`,authUserId:`auth-${id}@teste.invalid`,active:true,...extra});
const admin=usuario("admin",{role:"admin"});
const financeiro=usuario("fin",{role:"financeiro"});
const engenheiro=usuario("eng",{role:"engenheiro"});
const financeiroDeObra=usuario("fin-obra",{role:"financeiro",obraId:"a"});
const adminDeObra=usuario("adm-obra",{role:"admin",obraId:"a"});
const financeiroSemDreEmpresa=usuario("fin-sem-dre",{role:"financeiro",accessTabs:["fin"]});
const periodo={start:"2026-10-01",end:"2026-10-31"};

const seed=async()=>{
  const {attendance,...core}=structuredClone(fixture);
  await state.pg.query("insert into company_app_data(company_id,key,value,updated_at) values ($1,$2,$3::jsonb,$4)",[
    "arcd","arced_ponto_v1",JSON.stringify({...core,usuarios:[admin,financeiro,engenheiro,financeiroDeObra,adminDeObra,financeiroSemDreEmpresa]}),"2026-11-01T00:00:00Z"]);
  await state.pg.query("insert into company_app_data(company_id,key,value,updated_at) values ($1,$2,$3::jsonb,$4)",[
    "arcd","arced_ponto_v1__ponto__obra__a",JSON.stringify({attendance}),"2026-11-01T00:00:00Z"]);
  // Título lançado direto no Financeiro: só existe no razão canônico.
  await state.pg.query(`insert into financial_titles(company_id,id,origin_type,obra_id,direction,competence,original_amount,status,metadata)
    values ('arcd','t-nativo','manual','a','payable','2026-10-10',500,'open','{"financialKind":"cost"}'::jsonb)`);
};
const call=async(user,body)=>{
  state.email=user.email;
  let status=200,response;
  const res={status(code){status=code;return res;},json(value){response=value;return value;},setHeader(){},getHeader(){}};
  await handler({body:{accessToken:"test-token",...body},headers:{"x-forwarded-for":"127.0.0.1"},query:{}},res);
  return {status,body:response};
};
const comparar=user=>call(user,{action:"accounting-erp-comparison",...periodo});
const coreGravada=async()=>(await state.pg.query("select value from company_app_data where company_id='arcd' and key='arced_ponto_v1'")).rows[0].value;
const comando=(type,payload,expectedVersion,extra={})=>({action:"operational-command",command:{type,payload,expectedVersion,idempotencyKey:`contabil-api-${type}-${payload.id}-${expectedVersion}`,...extra}});
const importar=()=>call(financeiro,comando(ACCOUNTING_COMMAND.ACCOUNTING_BASE_IMPORTED,{id:"base-api",csv:accountingCsv,filename:"balancete.csv",entity:"Entidade fictícia",document:"Balancete fictício",note:"Importação para conferir a DRE",...periodo},0));

describe("comparação contábil com a DRE oficial (API)",()=>{
  beforeAll(async()=>{
    vi.stubEnv("SUPABASE_URL","https://fixture.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","fixture-service");
    vi.stubEnv("COMPANY_ID","arcd");
    vi.stubEnv("POSTGRES_URL_NON_POOLING","postgres://pglite.invalid/teste");
    state.pg=new PGlite();
    await state.pg.exec(`
      create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz default now(),updated_by text,primary key(company_id,key));
      create table audit_events(company_id text,aggregate_type text,aggregate_id text,action text,actor_id text,actor_name text,correlation_id uuid,before_snapshot jsonb,after_snapshot jsonb,source text);
      create table financial_events(company_id text,event_type text,source_type text,source_id text,payload jsonb,effective_date date,created_by text,unique(company_id,event_type,source_type,source_id));
      create table financial_titles(company_id text,id text,origin_type text,obra_id text,direction text,competence date,due_date date,created_at timestamptz,original_amount numeric,status text,metadata jsonb);
      create table settlements(company_id text,id text,title_id text,bank_transaction_id text,amount numeric,settlement_date date,status text);
      create table bank_transactions(company_id text,id text,amount numeric,status text,metadata jsonb);
      create table reconciliation_links(company_id text,id text,bank_transaction_id text,amount numeric,status text);
    `);
    state.db=camadaSupabase(state.pg);
    ({default:handler}=await import("../api/data.js"));
  },60000);
  beforeEach(async()=>{await state.pg.exec("delete from company_app_data; delete from financial_titles; delete from audit_events; delete from financial_events;");await seed();});
  afterAll(async()=>{await state.pg?.close();vi.unstubAllEnvs();});

  it("o resultado é o lucro líquido da DRE da empresa, com o ponto da obra e o título nativo",async()=>{
    const dre=await call(admin,{action:"financial-company-dre-report",year:2026,month:9,period:"mes"});
    expect(dre.status).toBe(200);
    // A mão de obra só existe na linha de ponto da obra; o título, só no razão canônico.
    expect(dre.body.current.laborTotal).toBeGreaterThan(0);
    expect(dre.body.current.despEmp.length+dre.body.current.outrasDiretas).toBeGreaterThan(0);
    const result=await comparar(financeiro);
    expect(result.status).toBe(200);
    expect(result.body.comparison).toMatchObject({version:ACCOUNTING_VERSION,basis:"dre_empresa",...periodo,closedMonths:0,
      result:Math.round(dre.body.current.lucroLiquido*100),revenue:Math.round(dre.body.current.faturamentoTotal*100)});
  });

  it("vários meses, com um fechado, somam o mesmo lucro líquido do DRE anual",async()=>{
    const core=await coreGravada();
    core.fechamentosFinanceiros=[{id:"fech-2026-09",status:"fechado",competencia:"2026-09",fechadoEm:"2026-10-05T00:00:00Z",
      snapshot:{canonicalDre:{sourceId:"2026-09:mes:company_dre",payload:{faturamentoTotal:1000,totalCSP:400,totalDespOp:100,lucroLiquido:432.1}}}}];
    await state.pg.query("update company_app_data set value=$1::jsonb where company_id='arcd' and key='arced_ponto_v1'",[JSON.stringify(core)]);
    const annual=await call(admin,{action:"financial-annual-dre-report",year:2026});
    expect(annual.status).toBe(200);
    const result=await call(financeiro,{action:"accounting-erp-comparison",start:"2026-01-01",end:"2026-10-31"});
    expect(result.body.comparison).toMatchObject({closedMonths:1,
      result:annual.body.months.slice(0,10).reduce((sum,month)=>sum+Math.round(Number(month?.lucroLiquido||0)*100),0)});
    expect(result.body.comparison.months[8]).toMatchObject({ym:"2026-09",source:"fechado",result:43210});
  });

  it("recusa quem não usa a base contábil da empresa (403) e período inválido (400)",async()=>{
    for(const user of [engenheiro,financeiroDeObra,adminDeObra,financeiroSemDreEmpresa]){
      const result=await comparar(user);
      expect(result.status).toBe(403);
      expect(result.body.comparison).toBeUndefined();
    }
    expect((await call(financeiro,{action:"accounting-erp-comparison",start:"2026-10-02",end:"2026-10-31"})).status).toBe(400);
  });

  it("a conferência sob trava grava a comparação do servidor, nunca a enviada pelo navegador",async()=>{
    const imported=await importar();
    expect(imported.status).toBe(200);
    const {comparison}=(await comparar(financeiro)).body;
    const forjada={...comparison,result:1,fingerprint:"forjada"};
    const reviewed=await call(financeiro,comando(ACCOUNTING_COMMAND.ACCOUNTING_BASE_REVIEWED,
      {id:"base-api",completeCoverage:true,erpFingerprint:comparison.fingerprint,reconciliationNote:"Diferença explicada na conferência fictícia."},1,{erpComparison:forjada}));
    expect(reviewed.status).toBe(200);
    const base=(await coreGravada()).accountingBases[0];
    expect(base.status).toBe("conferida");
    expect(base.erpComparison).toEqual(comparison);
    // A core gravada continua sem o ponto: a comparação não veio dela.
    expect((await coreGravada()).attendance).toBeUndefined();
    // Gravado pela transação com trava (executarMutacaoEmpresaBloqueada), como em produção.
    expect((await state.pg.query("select action from audit_events")).rows.map(row=>row.action)).toContain("operational_base_contabil_conferida");
  });

  it("impressão digital diferente da DRE atual é recusada",async()=>{
    await importar();
    const reviewed=await call(financeiro,comando(ACCOUNTING_COMMAND.ACCOUNTING_BASE_REVIEWED,
      {id:"base-api",completeCoverage:true,erpFingerprint:"vista-antes",reconciliationNote:"Diferença explicada na conferência fictícia."},1));
    expect(reviewed.status).toBe(409);
    expect(reviewed.body.error).toMatch(/mudaram/);
    expect((await coreGravada()).accountingBases[0].status).toBe("rascunho");
  });
});
