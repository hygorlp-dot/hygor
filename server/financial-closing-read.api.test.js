// @vitest-environment node
import {PGlite} from "@electric-sql/pglite";
import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from "vitest";
import {camadaSupabase} from "./ponto-eletronico/banco-pglite.test-helper.js";
import {buildRequestedDreProjectionRows} from "./dre-projection.js";
import {OPERATIONAL_COMMAND} from '../src/domains/sync/operational-commands.js';
import {FUTURE_PAYMENT_DATE_ERROR} from '../src/domains/financeiro/dates.js';

const state=vi.hoisted(()=>({db:null,connection:null,provenUser:null}));
vi.mock("./pg-conexao.js",()=>({comSql:callback=>callback(state.connection)}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>new Proxy({}, {
  get:(_,key)=>key==="auth"?{
    getUser:async()=>({data:{user:{id:"auth-fin",email:"financeiro@teste.invalid"}},error:null}),
    signInWithPassword:async({email,password})=>password==="credential-fixture"
      ?{data:{user:state.provenUser||{id:"auth-fin",email},session:{access_token:"reauth-only"}},error:null}
      :{data:null,error:{message:"Senha inválida"}},
    admin:{signOut:async()=>({error:null})},
  }:state.db[key],
})}));

let pg,handler,readOnlyDreHandler;
const operator={id:"fin",role:"financeiro",email:"financeiro@teste.invalid",authUserId:"auth-fin",active:true};
const closing=month=>({
  id:`closed-${month}`,status:"fechado",competencia:`2026-${String(month+1).padStart(2,"0")}`,
  fechadoEm:"2026-10-01T00:00:00Z",fechadoPorId:"fin",
  snapshot:{canonicalDre:{payload:{lucroLiquido:month+100},canonicalRevision:"frozen",sourceRevision:"frozen-source"}},
});
const seed=async(fechamentosFinanceiros,extra={})=>{
  await pg.query("insert into company_app_data(company_id,key,value,updated_at) values ($1,$2,$3::jsonb,$4)",[
    "arcd","arced_ponto_v1",JSON.stringify({usuarios:[operator],obras:[],employees:[],config:{},
      quinzenasArquivadas:{"2026-07-Q1":{inicio:"2026-07-06",fim:"2026-07-20"}},
      fechamentosFinanceiros,...extra}),"2026-10-01T00:00:00Z",
  ]);
};
const call=async (body,handle=handler)=>{
  let status=200,response;
  const res={setHeader(){},status(code){status=code;return res;},json(value){response=value;return value;}};
  await handle({body:{accessToken:"test-token",...body},headers:{"x-forwarded-for":"127.0.0.1"},query:{}},res);
  return {status,body:response};
};

describe("API de DRE fechado com arquivo histórico ausente",()=>{
  beforeAll(async()=>{
    vi.stubEnv("SUPABASE_URL","https://fixture.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","fixture-service");
    vi.stubEnv("COMPANY_ID","arcd");
    pg=new PGlite();
    await pg.exec(`
      create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by text,primary key(company_id,key));
      create table financial_events(company_id text,event_type text,source_type text,source_id text,payload jsonb,effective_date date,created_by text,unique(company_id,event_type,source_type,source_id));
      create table financial_titles(company_id text,id text,origin_type text,obra_id text,direction text,competence date,due_date date,created_at timestamptz,original_amount numeric,status text,metadata jsonb);
      create table settlements(company_id text,id text,title_id text,bank_transaction_id text,amount numeric,settlement_date date,status text);
      create table bank_transactions(company_id text,id text,amount numeric,status text,metadata jsonb);
      create table reconciliation_links(company_id text,id text,bank_transaction_id text,amount numeric,status text);
      create table accounting_periods(id text,company_id text,starts_on date,ends_on date,status text);
      create table audit_events(company_id text,aggregate_type text,aggregate_id text,action text,actor_id text,actor_name text,
        correlation_id uuid,before_snapshot jsonb,after_snapshot jsonb,source text);
    `);
    state.db=camadaSupabase(pg);
    state.connection={begin:callback=>pg.transaction(transaction=>{
      const tag=async(parts,...values)=>(await transaction.query(parts.reduce((query,part,index)=>query+(index?`$${index}`:"")+part,""),values)).rows;
      tag.json=JSON.stringify;
      return callback(tag);
    })};
    ({default:handler,dataHandlerWithInMemoryDre:readOnlyDreHandler}=await import("../api/data.js"));
  },60000);
  beforeEach(async()=>{
    state.provenUser=null;
    await pg.exec("delete from company_app_data; delete from financial_events; delete from accounting_periods; delete from audit_events;");
  });
  afterAll(async()=>{await pg?.close();vi.unstubAllEnvs();});

  it("reconstrói o cache mensal sem memorial e entrega os documentos de origem",async()=>{
    await seed([],{quinzenasArquivadas:{},obras:[{id:"o1",name:"Obra mensal"}],
      medicoes:[{id:"m1",obraId:"o1",competencia:"2026-01",dataEmissao:"2026-01-12",valorPrevisto:100,
        documentos:[{nome:"NF mensal",url:"https://example.com/nf.pdf"}]}]});
    const request={action:"financial-company-dre-report",year:2026,month:0,period:"mes"};
    const initial=await call(request);
    expect(initial.status).toBe(200);
    expect(initial.body.current.memorial.faturamentoObras).toHaveLength(1);
    await pg.query("update financial_events set payload=payload-'memorial' where source_id=$1",["2026-01:mes:company_dre"]);
    const refreshed=await call(request);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.current.faturamentoObras).toBe(100);
    expect(refreshed.body.current.memorial.faturamentoObras[0]).toMatchObject({obraId:"o1",date:"2026-01-12",
      record:{documentos:[{url:"https://example.com/nf.pdf"}]}});
  });

  it("calcula o mesmo DRE mensal em revisão somente leitura sem alterar projeções salvas",async()=>{
    await seed([closing(0)],{quinzenasArquivadas:{},obras:[{id:"o1",name:"Obra mensal"}],
      medicoes:[{id:"m1",obraId:"o1",competencia:"2026-02",dataEmissao:"2026-02-12",valorPrevisto:150}]});
    await pg.query(`insert into financial_events
      (company_id,event_type,source_type,source_id,payload,effective_date,created_by)
      values ('arcd','dre_snapshot','dre_projection','2026-02:mes:company_dre',$1::jsonb,'2026-02-01','fixture')`,
      [JSON.stringify({lucroLiquido:1,sourceRevision:"antiga",projectionVersion:"antiga"})]);
    const stored=()=>pg.query("select source_id,payload from financial_events order by source_id").then(result=>result.rows);
    const original=await stored();
    const body={action:"financial-company-dre-report",year:2026,month:1,period:"mes"};
    const local=await call(body,readOnlyDreHandler);
    expect(local.status).toBe(200);
    expect(local.body.current.faturamentoObras).toBe(150);
    expect(local.body.history.at(-2)).toEqual({lucroLiquido:100});
    expect(local.body.closedHistory).toContain("2026-01");
    expect(await stored()).toEqual(original);
    const canonical=await call({...body,persistDreProjections:false});
    expect(canonical).toEqual(local);
    expect(await stored()).not.toEqual(original);
  });

  it("entrega o snapshot fechado e o histórico sem recalcular nem exigir arquivo",async()=>{
    await seed([closing(6),closing(4)]);
    await pg.query(`insert into financial_events
      (company_id,event_type,source_type,source_id,payload,effective_date,created_by)
      values ('arcd','dre_snapshot','dre_projection','2026-06:mes:company_dre',$1::jsonb,'2026-06-01','fixture')`,
      [JSON.stringify({lucroLiquido:0,sourceRevision:"antiga",projectionVersion:"antiga"})]);
    const result=await call({action:"financial-company-dre-report",year:2026,month:6,period:"mes"});
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({source:"closed_snapshot",current:{lucroLiquido:106},
      canonicalRevision:"frozen",closed:{competence:"2026-07"},closedHistory:["2026-05","2026-07"]});
    expect(result.body.history.slice(-3)).toEqual([{lucroLiquido:104},null,{lucroLiquido:106}]);
    expect((await pg.query("select payload from financial_events")).rows)
      .toEqual([{payload:{lucroLiquido:0,sourceRevision:"antiga",projectionVersion:"antiga"}}]);
  });

  it("recalcula a projeção aberta quando só a versão do cache está obsoleta",async()=>{
    await seed([],{quinzenasArquivadas:{},obras:[{id:"o1",name:"Obra mensal"}],
      medicoes:[{id:"m1",obraId:"o1",competencia:"2026-02",dataEmissao:"2026-02-12",valorPrevisto:150}]});
    const request={action:"financial-company-dre-report",year:2026,month:1,period:"mes"};
    const initial=await call(request);
    expect(initial).toMatchObject({status:200,body:{current:{faturamentoObras:150}}});
    const sourceId="2026-02:mes:company_dre";
    const stored=async()=>(await pg.query("select payload from financial_events where source_id=$1",[sourceId])).rows[0].payload;
    const original=await stored();
    expect(original.sourceRevision).toBeTruthy();
    expect(original.projectionVersion).toBe(initial.body.projectionVersion);
    expect(original.projectionVersion).toBeTruthy();
    await pg.query("update financial_events set payload=payload || $1::jsonb where source_id=$2",[
      JSON.stringify({projectionVersion:"antiga",faturamentoObras:1}),sourceId,
    ]);
    expect(await stored()).toMatchObject({sourceRevision:original.sourceRevision,projectionVersion:"antiga",faturamentoObras:1});
    expect(await call(request)).toMatchObject({status:200,body:{current:{faturamentoObras:150}}});
    expect(await stored()).toMatchObject({
      sourceRevision:original.sourceRevision,projectionVersion:original.projectionVersion,faturamentoObras:150,
    });
  });

  it.each(["fechado","reaberto"])("rejeita o salvamento completo após um período %s",async status=>{
    await seed([{...closing(6),status}],{quinzenasArquivadas:{}});
    const stored=()=>pg.query("select key, value, updated_at from company_app_data order by key").then(result=>result.rows);
    const before=await stored();
    const result=await call({action:"save",payload:{config:{marca:"fixture"}}});
    expect(result).toMatchObject({status:409,body:{code:"CLOSED_DRE_GRANULAR_REQUIRED"}});
    expect(await stored()).toEqual(before);
  });

  it("entrega o ano totalmente fechado na ordem certa sem arquivos",async()=>{
    await seed(Array.from({length:12},(_,month)=>closing(month)).reverse());
    const result=await call({action:"financial-annual-dre-report",year:2026});
    expect(result.status).toBe(200);
    expect(result.body.months.map(month=>month.lucroLiquido)).toEqual(Array.from({length:12},(_,month)=>month+100));
    expect(result.body.closedCompetences).toHaveLength(12);
    expect((await pg.query("select count(*)::int as n from financial_events")).rows[0].n).toBe(0);
  });

  it("continua recusando reconstrução aberta quando falta fonte imutável",async()=>{
    await seed([closing(6)]);
    const result=await call({action:"financial-company-dre-report",year:2026,month:7,period:"mes"});
    expect(result.status).toBe(409);
    expect(result.body).toMatchObject({code:"ARCHIVED_LABOR_SOURCE_MISSING",missingArchivedPeriods:["2026-07-Q1"]});
  });

  it.each([true,false])("entrega o vínculo mensal bancário somente com acesso à Conciliação (%s)",async allowed=>{
    const accessTabs=allowed?["dre_emp","conc"]:["dre_emp"];
    await seed([],{
      usuarios:[{...operator,accessTabs}],quinzenasArquivadas:{},
      payments:[{id:"receipt",amount:500,date:"2026-11-01",competencia:"2026-10",categoria:"receita_servicos",efeitoDRE:"receita",transacaoId:"bank"}],
      transacoes:[{id:"bank",valor:500,data:"2026-11-01",status:"conciliado"}],
    });
    const result=await call({action:"financial-company-dre-report",year:2026,month:9,includeBankAudit:true});
    expect(result.status).toBe(200);
    expect(result.body.current.receitaCorporativa).toBe(500);
    if(allowed)expect(result.body.bankTraces['["recebimento_avulso","receipt"]']).toEqual([
      expect.objectContaining({id:"bank",date:"2026-11-01",cents:50000}),
    ]);
    else expect(result.body).not.toHaveProperty("bankTraces");
  });

  it("DRE por obra avisa que o mês tem fechamento na empresa, sem trocar o valor recalculado",async()=>{
    await seed([closing(0)],{quinzenasArquivadas:{},obras:[{id:"o1",name:"Obra mensal"}],
      medicoes:[{id:"m1",obraId:"o1",competencia:"2026-01",dataEmissao:"2026-01-12",valorPrevisto:100},
        {id:"m2",obraId:"o1",competencia:"2026-02",dataEmissao:"2026-02-12",valorPrevisto:150}]});
    const fechado=await call({action:"financial-dre-report",year:2026,month:0,period:"mes",obraId:"o1"});
    expect(fechado).toMatchObject({status:200,body:{source:"canonical_ledger",closed:null,companyClosed:true,current:{faturamento:100}}});
    expect(fechado.body.current.lucroLiquido).not.toBe(100);
    const consolidado=await call({action:"financial-dre-report",year:2026,month:0,period:"mes"});
    expect(consolidado.body.companyClosed).toBe(true);
    const aberto=await call({action:"financial-dre-report",year:2026,month:1,period:"mes",obraId:"o1"});
    expect(aberto).toMatchObject({status:200,body:{current:{faturamento:150}}});
    expect(aberto.body).not.toHaveProperty("companyClosed");
    const empresa=await call({action:"financial-company-dre-report",year:2026,month:0,period:"mes"});
    expect(empresa.body).not.toHaveProperty("companyClosed");
  });

  it("não entrega snapshot empresarial a usuário restrito a obra",async()=>{
    await seed([closing(6)],{usuarios:[{...operator,obraId:"o1"}]});
    const result=await call({action:"financial-company-dre-report",year:2026,month:6,period:"mes"});
    expect(result.status).toBe(403);
  });

  it("compara eventos por origem, competência e obra e preserva o fechamento salvo",async()=>{
    const data={obras:[{id:"o1",name:"Obra A"},{id:"o2",name:"Obra B"}],
      orcamentos:[{id:"b",obraId:"o1",etapas:[{id:"s",nome:"Fundação"}],itens:[]}],
      budgetBaselines:[{obraId:"o1",budgetId:"b",tipo:"controle",ativo:true}],
      notasFiscais:[{id:"nf",numero:"NF-1",obraId:"o1",emissao:"2026-08-10",competencia:"2026-07",status:"aprovada",valorBruto:100,
        rateios:[{id:"part",obraId:"o1",etapaId:"s",valor:100}],documentos:[{url:"https://privado.invalid/original"}]},
       {id:"other",obraId:"o2",emissao:"2026-07-10",valorBruto:999,status:"aprovada"}],
      pedidos:[{id:"pedido",obraId:"o1",status:"enviado",data:"2026-07-10",itens:[]}],
      terceirizados:[{id:"t1",obraId:"o1",name:"Prestador"}],
      medicoesTerc:[{id:"m",tercId:"t1",obraId:"o1",data:"2026-07-11",status:"aprovada",total:60,itens:[]}]};
    const snapshot=buildRequestedDreProjectionRows(data,[{year:2026,month:6,scope:"company_dre",includeMemorial:true}])[0].payload;
    data.notasFiscais[0]={...data.notasFiscais[0],valorBruto:120,rateios:[{id:"part",obraId:"o1",etapaId:"s",valor:120}]};
    data.notasFiscais.push({id:"unallocated",numero:"NF-PENDENTE",pedidoId:"pedido",emissao:"2026-07-15",status:"aprovada",valorBruto:10});
    const closed={...closing(6),snapshot:{canonicalDre:{payload:snapshot}}};
    await seed([closed],{...data,usuarios:[{...operator,obraId:"o1"}]});
    const req={action:"financial-work-cost-evidence",obraId:"o1",year:2026,month:6};
    const before=(await pg.query("select value from company_app_data")).rows;
    const report=await call(req);
    expect(report).toMatchObject({status:200,body:{obraId:"o1",competence:"2026-07",closedCents:16000,currentCents:18000,hasFrozenEvidence:true,
      issues:[{label:"NF NF-PENDENTE"}],rows:expect.arrayContaining([
       expect.objectContaining({sourceId:"nf",closedCents:10000,currentCents:12000,stage:{label:"Fundação",pending:false}}),
       expect.objectContaining({sourceId:"m",closedCents:6000,currentCents:6000,stage:{label:"Vínculos às etapas a conferir",pending:true}}),
      ])}});
    expect(report.body.rows).toHaveLength(2);
    expect(JSON.stringify(report.body)).not.toContain("privado.invalid");
    expect(await call({...req,sourceType:"nota_fiscal",sourceIds:["nf"]})).toMatchObject({status:200,body:{closedCents:10000,currentCents:12000,rows:[{sourceId:"nf"}],issues:[]}});
    expect(await call({...req,obraId:"o2"})).toMatchObject({status:403});
    expect((await pg.query("select value from company_app_data")).rows).toEqual(before);
    expect((await pg.query("select count(*)::int as n from financial_events")).rows[0].n).toBe(0);
  });

  it("mantém o fechamento antigo sem memorial distinto de uma base congelada vazia",async()=>{
    await seed([closing(6)],{obras:[{id:"o1"}],usuarios:[{...operator,accessTabs:["dre"]}]});
    const req={action:"financial-work-cost-evidence",obraId:"o1",year:2026,month:6};
    expect(await call(req)).toMatchObject({status:200,body:{isClosed:true,hasFrozenEvidence:false,closedCents:null,currentCents:0}});
    expect(await call({...req,sourceType:"medicao_terceiro",sourceIds:["m"]})).toMatchObject({status:403});
    expect(await call({...req,sourceType:"nota_fiscal",sourceIds:"nf"})).toMatchObject({status:400});
  });

  it("aponta troca de origem mesmo quando o total fechado e o atual são iguais",async()=>{
    const original={id:"nf-anterior",numero:"22",obraId:"o1",emissao:"2026-07-10",status:"aprovada",valorBruto:100};
    const obras=[{id:"o1",name:"Obra A"}];
    const snapshot=buildRequestedDreProjectionRows({obras,notasFiscais:[original]},[{year:2026,month:6,scope:"company_dre",includeMemorial:true}])[0].payload;
    await seed([{...closing(6),snapshot:{canonicalDre:{payload:snapshot}}}],{
      obras,notasFiscais:[{...original,id:"nf-atual"}],usuarios:[{...operator,accessTabs:["dre"]}],
    });
    expect(await call({action:"financial-work-cost-evidence",obraId:"o1",year:2026,month:6})).toMatchObject({status:200,
      body:{closedCents:10000,currentCents:10000,rows:[
        {sourceId:"nf-anterior",closedCents:10000,currentCents:null},
        {sourceId:"nf-atual",closedCents:null,currentCents:10000},
      ]}});
  });

  it('usa a data da Bahia no servidor e rejeita baixa futura mesmo com relógio adulterado pelo cliente',async()=>{
    const note={id:'nf-futura',numero:'P04',obraId:'o1',emissao:'2026-10-25',competencia:'2026-10',vencimento:'2026-11-15',status:'aprovada',valorBruto:120,version:1};
    await seed([],{obras:[{id:'o1',name:'Alameda'}],notasFiscais:[note]});
    const before=(await pg.query('select value from company_app_data')).rows;
    const command={type:OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,idempotencyKey:'piloto-p04-data-futura',
      expectedVersion:1,now:'2026-11-10T15:00:00Z',payload:{targetType:'nota',targetId:note.id,
        payment:{id:'p04-futura',data:'2026-11-04',valor:80,origem:'empresa'}}};
    vi.setSystemTime(new Date('2026-11-04T02:59:59Z'));
    try{
      expect(await call({action:'operational-command',command})).toMatchObject({status:409,body:{reason:FUTURE_PAYMENT_DATE_ERROR}});
      expect((await pg.query('select value from company_app_data')).rows).toEqual(before);
      expect((await pg.query('select * from audit_events')).rows).toEqual([]);
    }finally{vi.useRealTimers();}
  });

  it("exige a senha do mesmo operador, registra a revisão e abre somente o período correto",async()=>{
    vi.stubEnv("POSTGRES_URL_NON_POOLING","postgres://fixture.invalid/local");
    const closed={...closing(6),dataInicio:"2026-07-01",dataFim:"2026-07-31"};
    await seed([closed],{quinzenasArquivadas:{},usuarios:[{...operator,nome:"Financeiro de teste"}]});
    await pg.exec("insert into accounting_periods values ('p1','arcd','2026-07-01','2026-07-31','closed'),('p2','arcd','2026-08-01','2026-08-31','closed'),('p3','mrc','2026-07-01','2026-07-31','closed')");
    const request={action:"financial-reopen-period",closingId:closed.id,reason:"Corrigir o documento original."};
    expect((await call({...request,password:"errada"})).status).toBe(422);
    state.provenUser={id:"auth-outra-conta",email:operator.email};
    expect((await call({...request,password:"credential-fixture"})).status).toBe(422);
    state.provenUser=null;
    expect((await pg.query("select status from accounting_periods order by id")).rows.map(r=>r.status)).toEqual(["closed","closed","closed"]);
    const result=await call({...request,password:"credential-fixture"});
    expect(result).toMatchObject({status:200,body:{ok:true,sections:{fechamentosFinanceiros:[expect.objectContaining({
      status:"reaberto",revision:expect.objectContaining({author:"Financeiro de teste",reason:request.reason}),snapshot:closed.snapshot,
    })]}}});
    expect((await pg.query("select status from accounting_periods order by id")).rows.map(r=>r.status)).toEqual(["open","closed","closed"]);
    expect((await call({...request,password:"credential-fixture"})).status).toBe(409);
    const audit=(await pg.query("select actor_id,after_snapshot from audit_events")).rows;
    expect(audit).toEqual([expect.objectContaining({actor_id:operator.id,after_snapshot:expect.objectContaining({status:"reaberto"})})]);
    expect(JSON.stringify(audit)).not.toContain("credential-fixture");
  });

  it("mantém o período fechado se a gravação da auditoria falhar",async()=>{
    vi.stubEnv("POSTGRES_URL_NON_POOLING","postgres://fixture.invalid/local");
    const closed={...closing(6),dataInicio:"2026-07-01",dataFim:"2026-07-31"};
    await seed([closed],{quinzenasArquivadas:{}});
    await pg.exec(`insert into accounting_periods values ('p1','arcd','2026-07-01','2026-07-31','closed');
      alter table audit_events add constraint reject_reopen_fixture check(action<>'financial_reopen_accounting_period');`);
    try{
      const result=await call({action:"financial-reopen-period",closingId:closed.id,reason:"Motivo válido para reabrir.",password:"credential-fixture"});
      expect(result.status).toBe(409);
      expect((await pg.query("select status from accounting_periods")).rows).toEqual([{status:"closed"}]);
      expect((await pg.query("select value from company_app_data where key='arced_ponto_v1'")).rows[0].value.fechamentosFinanceiros).toEqual([closed]);
    }finally{await pg.exec("alter table audit_events drop constraint reject_reopen_fixture");}
  });
});
