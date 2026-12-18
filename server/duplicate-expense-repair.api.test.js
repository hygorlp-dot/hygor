// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { camadaSupabase, lerMigration, PAPEIS_SUPABASE } from "./ponto-eletronico/banco-pglite.test-helper.js";
import { decodeAppData, encodeAppData } from "./data-codec.js";
import { buildLegacyFinancialFacts } from "./financial-shadow.js";

const state=vi.hoisted(()=>({supabase:null,connection:null}));
vi.mock("./pg-conexao.js",()=>({comSql:callback=>callback(state.connection)}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>new Proxy({},{
  get:(_,key)=>key==="auth"?{
    getUser:async()=>({data:{user:{id:"fixture-auth",email:"operador@teste.invalid"}},error:null}),
  }:state.supabase[key],
})}));

const company="arcd";
const key="arced_ponto_v1";
const day="2026-11-17";
const expense={competencia:"2026-11",data:day,dataPagamento:day,pago:true,categoria:"pessoal_admin",valor:980};
const admin={id:"fixture-admin",authUserId:"fixture-auth",email:"operador@teste.invalid",role:"admin",active:true};
const original={...expense,id:"original",descricao:"Salário QA",fornecedor:"Pessoa QA"};
const duplicate={...expense,id:"duplicate",descricao:"[Extrato] Pix para Pessoa QA",transacaoId:"bank"};
const bank={id:"bank",extratoId:"statement",fitid:"fixture-fitid",data:day,contaBancariaId:"account",
  valor:-980,descricao:"Pix para Pessoa QA",status:"conciliado",gerados:[{tipo:"despesasEmpresa",id:"duplicate"}]};
const command={
  type:"REPAIR_COMPANY_EXPENSE_DUPLICATE",
  idempotencyKey:"fixture-repair-expense-1",
  payload:{transactionId:"bank",generatedId:"duplicate",targetId:"original",reason:"Comprovante de teste conferido."},
};
const fixture=(operator=admin,extra={})=>({
  usuarios:[operator],obras:[],employees:[],config:{},transacoes:[bank],
  despesasEmpresa:[original,duplicate],historicoConc:[],...extra,
});

describe("API da correção de despesa duplicada",()=>{
  let pg,handler;
  const seed=(payload,tenant=company)=>pg.query(
    "insert into company_app_data(company_id,key,value,updated_at) values ($1,$2,$3::jsonb,$4)",
    [tenant,key,JSON.stringify(encodeAppData(payload)),"2026-12-01T00:00:00Z"],
  );
  const stored=async(tenant=company)=>decodeAppData((await pg.query(
    "select value from company_app_data where company_id=$1 and key=$2",[tenant,key],
  )).rows[0].value);
  const auditCount=async()=>(await pg.query(
    "select count(*)::int as total from audit_events where action='reconciliation_repair_company_expense_duplicate'",
  )).rows[0].total;
  const call=async()=>{
    let status=200,body;
    const res={setHeader(){},status(code){status=code;return res;},json(value){body=value;return value;}};
    await handler({
      method:"POST",body:{action:"reconciliation-command",command,accessToken:"fixture-token"},
      headers:{"x-forwarded-for":"127.0.0.1"},query:{},
    },res);
    return {status,body};
  };

  beforeAll(async()=>{
    vi.stubEnv("SUPABASE_URL","https://fixture.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","fixture-service");
    vi.stubEnv("COMPANY_ID",company);
    vi.stubEnv("FINANCIAL_ENGINE_ENFORCE","true");
    pg=new PGlite({extensions:{pgcrypto}});
    await pg.exec(PAPEIS_SUPABASE);
    await pg.exec("create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by text,primary key(company_id,key));");
    for(const name of [
      "20260725_financial_engine.sql","20260725_append_only_audit.sql",
      "001_sync_legacy_financial.up.sql","002_financial_transactional_projection.up.sql",
      "008_skip_dre_snapshot_sync_on_write.up.sql","20261023154632_dre_cash_allocations.up.sql",
    ])await pg.exec(lerMigration(name));
    state.supabase=camadaSupabase(pg);
    state.connection={begin:callback=>pg.transaction(transaction=>{
      const tag=async(parts,...values)=>(await transaction.query(
        parts.reduce((query,part,index)=>query+(index?"$"+index:"")+part,""),values,
      )).rows;
      tag.json=JSON.stringify;
      return callback(tag);
    })};
    ({default:handler}=await import("../api/data.js"));
  },60000);

  beforeEach(async()=>{
    vi.stubEnv("POSTGRES_URL_NON_POOLING","postgres://fixture.invalid/local");
    await pg.exec("truncate company_app_data,audit_events");
  });
  afterAll(async()=>{await pg?.close();vi.unstubAllEnvs();});

  it.each([{role:"financeiro"},{obraId:"obra-qa"}])("recusa operador sem acesso geral de administrador (%o)",async restrictions=>{
    await seed(fixture({...admin,...restrictions}));
    expect((await call()).status).toBe(403);
    expect((await stored()).despesasEmpresa).toEqual([original,duplicate]);
    expect(await auditCount()).toBe(0);
  });

  it("recusa o caminho sem conexão transacional",async()=>{
    vi.stubEnv("POSTGRES_URL_NON_POOLING","");
    await seed(fixture());
    expect(await call()).toMatchObject({status:503,body:{code:"RECONCILIATION_TRANSACTION_REQUIRED"}});
    expect((await stored()).transacoes).toEqual([bank]);
    expect(await auditCount()).toBe(0);
  });

  it("preserva o lançamento quando a competência está fechada",async()=>{
    await seed(fixture(admin,{fechamentosFinanceiros:[{
      id:"closed",status:"fechado",competencia:"2026-11",dataInicio:"2026-11-01",dataFim:"2026-11-30",
      snapshot:{canonicalDre:{payload:{lucroLiquido:100},canonicalRevision:"closed"}},
    }]}));
    expect(await call()).toMatchObject({status:409,body:{code:"CLOSED_DRE_IMMUTABLE",closedCompetence:"2026-11"}});
    expect((await stored()).despesasEmpresa).toEqual([original,duplicate]);
    expect(await auditCount()).toBe(0);
  });

  it("reverte a correção se o registro de auditoria falhar",async()=>{
    await seed(fixture());
    await pg.exec("alter table audit_events add constraint fixture_reject_repair check (action<>'reconciliation_repair_company_expense_duplicate')");
    try{
      expect((await call()).status).toBe(500);
      expect((await stored()).despesasEmpresa).toEqual([original,duplicate]);
      expect((await stored()).transacoes).toEqual([bank]);
      expect(await auditCount()).toBe(0);
    }finally{
      await pg.exec("alter table audit_events drop constraint fixture_reject_repair");
    }
  });

  it("corrige em uma transação, isola a empresa e repete sem duplicar a auditoria",async()=>{
    await seed(fixture());
    await seed(fixture(),"mrc");
    await pg.query("select financial_sync_legacy_facts($1,$2,$3,false)",[
      company,admin.id,JSON.stringify(buildLegacyFinancialFacts(fixture(),{includeDreSnapshots:false})),
    ]);
    expect(await call()).toMatchObject({status:200,body:{ok:true}});
    expect((await stored()).despesasEmpresa).toEqual([
      expect.objectContaining({id:"original",transacaoId:"bank",valor:980}),
      expect.objectContaining({id:"duplicate",status:"estornado"}),
    ]);
    const persisted=(await stored()).transacoes;
    expect(persisted).toEqual([expect.objectContaining({id:"bank",valor:-980,status:"conciliado"})]);
    expect(await call()).toMatchObject({status:200,body:{ok:true,idempotent:true}});
    expect((await stored()).transacoes).toEqual(persisted);
    expect((await stored("mrc")).despesasEmpresa).toEqual([original,duplicate]);
    expect(await auditCount()).toBe(1);
    expect((await pg.query(`
      select t.metadata->>'legacyId' as expense,b.amount::int as amount
        from reconciliation_links r
        join bank_transactions b on b.id=r.bank_transaction_id
        join settlements s on s.id=r.settlement_id
        join financial_titles t on t.id=s.title_id
       where r.company_id=$1 and r.status='active'
    `,[company])).rows).toEqual([{expense:"original",amount:980}]);
  });
});
