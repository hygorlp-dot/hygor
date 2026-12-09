// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { suggestRentalCollections } from "../src/domains/conciliacao/rental-collection.js";
import { buildFinancialLedger, selectCashFlow } from "../src/domains/financeiro/ledger.js";
import { decodeAppData, encodeAppData } from "./data-codec.js";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import {rentalOperatingRows} from '../src/domains/financeiro/operating-positions.js';
import { camadaSupabase, lerMigration, PAPEIS_SUPABASE } from "./ponto-eletronico/banco-pglite.test-helper.js";

const state = vi.hoisted(() => ({ supabase: null, connection: null }));
vi.mock("./pg-conexao.js", () => ({ comSql: callback => callback(state.connection) }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => new Proxy({}, {
    get: (_, key) => key === "auth"
      ? { getUser: async () => ({ data: { user: { id: "auth-qa", email: "financeiro@teste.invalid" } }, error: null }) }
      : state.supabase[key],
  }),
}));

const company = "arcd";
const coreKey = "arced_ponto_v1";
const equipmentKey = `${coreKey}__equipamentos`;
const finance = { id: "finance-qa", authUserId: "auth-qa", email: "financeiro@teste.invalid", role: "financeiro", active: true };
const payment = {
  id: "credit", transacaoId: "pix", date: "2026-12-02", competencia: "2026-12",
  categoria: "receita_locacoes", efeitoDRE: "receita", amount: 1180,
};
const movement = {
  id: "pix", data: "2026-12-02", valor: 1180, status: "conciliado",
  gerados: [{ tipo: "payments", id: payment.id }],
};
const invoice = (id, rentalId, workId, cents) => ({
  id, rentalId, workId, number: `LOC-${id}`, competence: "2026-11", issueDate: "2026-12-01",
  status: "issued", netAmountCents: cents, openAmountCents: cents, receivedAmountCents: 0, version: 1,
});
const controlInvoice = invoice("f-outro", "r-outro", "b", 4000);
const equipment = {
  locacoesEquip: [
    { id: "r1", obraId: "a", status: "encerrada" },
    { id: "r2", obraId: "a", status: "encerrada" },
    { id: "r-outro", obraId: "b", status: "encerrada" },
  ],
  rentalInvoices: [invoice("f1", "r1", "a", 66000), invoice("f2", "r2", "a", 52000), controlInvoice],
  rentalInvoiceReceipts: [],
};
const core = actor => ({
  usuarios: [actor], config: {}, employees: [],
  obras: [{ id: "a", name: "Obra Alfa" }, { id: "b", name: "Obra Beta" }],
  transacoes: [movement], payments: [payment], historicoConc: [],
});
const writeAction = "reconciliation_link_rental_collection";
const dre = (data, month) => buildRequestedDreProjectionRows(data, [
  { year: 2026, month, scope: "company_dre", includeMemorial: true },
])[0].payload;

describe("API da baixa de cobrança de locação com crédito conciliado", () => {
  let pg;
  let handler;
  const seed = async (actor = finance, extra = {}, equipmentData = equipment, groupMovement = movement) => {
    const original = {...core(actor),...extra};
    for (const [key, value] of [[coreKey, original], [equipmentKey, equipmentData]]) {
      await pg.query("insert into company_app_data values ($1,$2,$3::jsonb,$4,null)", [
        company, key, JSON.stringify(encodeAppData(value)), "2026-12-03T00:00:00Z",
      ]);
    }
    const group = suggestRentalCollections({ ...original, ...equipmentData }, groupMovement)[0];
    return {
      type: "LINK_RENTAL_COLLECTION", idempotencyKey: "qa-locacao-credit-01",
      payload: { transactionId: groupMovement.id, groupKey: group.key, invoices: group.invoices,
        paymentId: payment.id, paymentVersion: 0, confirmed: true },
    };
  };
  const stored = async () => Object.fromEntries((await pg.query(
    "select key, value, updated_at from company_app_data where company_id=$1 order by key", [company],
  )).rows.map(row => [row.key, { value: decodeAppData(row.value), stamp: row.updated_at }]));
  const audits = async () => (await pg.query(
    "select actor_id, aggregate_id from audit_events where company_id=$1 and action=$2", [company, writeAction],
  )).rows;
  const request = async (action, command, { discardResponse = false } = {}) => {
    let status = 200;
    let body;
    const response = {
      setHeader() {},
      status(code) { status = code; return response; },
      json(value) { if (!discardResponse) body = value; },
    };
    await handler({
      method: "POST", body: { action, command, accessToken: "fixture-token" },
      headers: { "x-forwarded-for": "127.0.0.1" }, query: {},
    }, response);
    return discardResponse ? undefined : { status, body };
  };

  beforeAll(async () => {
    vi.stubEnv("SUPABASE_URL", "https://fixture.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture-service");
    vi.stubEnv("COMPANY_ID", company);
    vi.stubEnv("FINANCIAL_ENGINE_ENFORCE", "true");
    vi.stubEnv("POSTGRES_URL_NON_POOLING", "postgres://fixture.invalid/local");
    pg = new PGlite({ extensions: { pgcrypto } });
    await pg.exec(PAPEIS_SUPABASE);
    await pg.exec("create table company_app_data(company_id text,key text,value jsonb,updated_at timestamptz,updated_by text,primary key(company_id,key));");
    for (const migration of [
      "20260725_financial_engine.sql", "20260725_append_only_audit.sql",
      "001_sync_legacy_financial.up.sql", "002_financial_transactional_projection.up.sql",
      "008_skip_dre_snapshot_sync_on_write.up.sql", "20261023154632_dre_cash_allocations.up.sql",
    ]) await pg.exec(lerMigration(migration));
    state.supabase = camadaSupabase(pg);
    state.connection = {
      begin: callback => pg.transaction(transaction => {
        const tag = async (parts, ...values) => (await transaction.query(
          parts.reduce((query, part, index) => query + (index ? `$${index}` : "") + part, ""), values,
        )).rows;
        tag.json = JSON.stringify;
        return callback(tag);
      }),
    };
    ({ default: handler } = await import("../api/data.js"));
  }, 60000);
  beforeEach(async () => { await pg.exec("truncate company_app_data,audit_events"); });
  afterAll(async () => { await pg?.close(); vi.unstubAllEnvs(); });

  it.each([true,false])("baixa Pix pendente em obra de cliente, grupo=%s, e mantém o saldo ao reabrir",async grouped=>{
    const pending={...movement,status:"pendente",gerados:[],valor:grouped?1180:660};
    const sites=[{id:"a",label:"Obra do cliente",active:true}];
    const equipmentData={...equipment,
      locacoesEquip:equipment.locacoesEquip.map(row=>({...row,obraId:"",rentalSiteReferences:{obraId:row.obraId}})),
      rentalInvoices:equipment.rentalInvoices.map(row=>({...row,workId:"",rentalSiteReferences:{workId:row.workId}}))};
    const command=await seed(finance,{obras:[],transacoes:[pending],payments:[],...(!grouped?{rentalClientSites:sites}:{})},
      {...equipmentData,...(grouped?{rentalClientSites:sites}:{})});
    if(grouped){
      delete command.payload.paymentId;
      delete command.payload.paymentVersion;
      command.payload.expectedStatus="pendente";
    }else{
      command.type="CONFIRM_RENTAL_RECEIPT";
      command.payload={transactionId:"pix",invoiceId:"f1",expectedInvoiceVersion:1};
    }
    const response=await request("reconciliation-command",command);
    expect(response.status,JSON.stringify(response.body?.error)).toBe(200);
    const committed=await stored();
    expect(committed[equipmentKey].value.rentalInvoices[0].openAmountCents).toBe(0);
    expect(committed[equipmentKey].value.rentalInvoiceReceipts).toHaveLength(grouped?2:1);
    expect(committed[equipmentKey].value.rentalInvoiceReceipts.every(receipt=>receipt.workId===""&&receipt.rentalSiteReferences.workId==="a")).toBe(true);
    expect(committed[coreKey].value.payments).toHaveLength(1);
    expect(await request("reconciliation-command",command)).toMatchObject({status:200,body:{idempotent:true}});
    expect(await stored()).toEqual(committed);
    const data=(await request("load")).body.data;
    expect(data.rentalClientSites).toEqual([{id:"a",label:"Obra do cliente",active:true}]);
    expect(committed[equipmentKey].value.rentalClientSites).toEqual([{id:"a",label:"Obra do cliente",active:true}]);
    expect(dre(data,10).receitaLocacoes).toBe(pending.valor);
    expect(dre(data,11).entradasCaixa).toBe(pending.valor);
  });

  it("importa o crédito bancário e liquida a fatura em uma única transação", async () => {
    const number = "LOC-2026-11-EXEMPLO123";
    const credit = {id:"novo",chave:"chave-local",status:"pendente",valor:660,data:"2026-12-03",
      descricao:`Pix recebido ${number}`,fitid:"fit-id-teste"};
    await seed(finance,{transacoes:[],payments:[]},
      {...equipment,rentalInvoices:equipment.rentalInvoices.map((item,i)=>i ? item : {...item,number})});
    const command = {type:"TRANSACOES_BANCARIAS_IMPORTADAS", idempotencyKey:"ofx-local-automatico-001",
      payload:{statement:{id:"teste-local",arquivo:"teste.ofx"},transactions:[credit]}};
    const result = await request("operational-command",command);
    expect(result.status,JSON.stringify(result.body?.error)).toBe(200);
    const rows = await stored();
    expect(rows[coreKey].value.transacoes[0].status).toBe("conciliado");
    expect(rows[equipmentKey].value.rentalInvoices[0].openAmountCents).toBe(0);
    expect(rows[equipmentKey].value.rentalInvoiceReceipts).toHaveLength(1);
    expect(rows[coreKey].value.payments).toHaveLength(1);
    const retry = await request("operational-command",command);
    expect(retry.status).toBe(200);
    expect(await stored()).toEqual(rows);
  });

  it("recalcula a baixa automática pela referência integral do Pix e persiste a fatura e o caixa",async()=>{
    const number="LOC-2026-11-EXEMPLO123";
    const pending={id:"pix",status:"pendente",valor:660,data:"2026-12-03",descricao:`Pix recebido ${number}`,fitid:"FIT-LOCAL-01"};
    await seed(finance,{transacoes:[pending],payments:[]},
      {...equipment,rentalInvoices:equipment.rentalInvoices.map((row,i)=>i===0?{...row,number}:row)});
    const command={type:"AUTO_MATCH",idempotencyKey:"auto-rental-local-001",payload:{transactionId:"pix"}};
    const result=await request("reconciliation-command",command);
    expect(result.status,JSON.stringify(result.body?.error)).toBe(200);
    const data=(await request("load")).body.data;
    expect(data.rentalInvoices[0].openAmountCents).toBe(0);
    expect(data.payments).toHaveLength(1);
    expect(data.transacoes[0].automacaoConciliacao.evidencias).toContain("Número completo da fatura no Pix");
    expect(dre(data,10).receitaLocacoes).toBe(660);
    expect(await request("reconciliation-command",command)).toMatchObject({status:200,body:{idempotent:true}});
  });

  it("confirma cadastro mensal e baixa do serviço mesmo após perda da resposta", async () => {
    await seed(finance,{transacoes:[movement,{id:"incoming",status:"pendente",descricao:"Pix de teste",data:"2026-12-03",valor:49.90}]});
    const create={type:"CREATE_COMPANY_RECEIVABLE",idempotencyKey:"receivable-api-00001",payload:{
      kind:"servico",payer:"Cliente QA",description:"Projeto",dueDate:"2026-12-03",amountCents:4990,occurrences:2,
    }};
    const link={type:"SETTLE_COMPANY_RECEIVABLE",idempotencyKey:"receivable-link-00001",payload:{transactionId:"incoming",titleId:create.idempotencyKey}};
    for(const command of [create,link]){
      const saved=await request("reconciliation-command",command);
      expect(saved).toMatchObject({status:200,body:{ok:true}});
      expect(await request("reconciliation-command",command)).toMatchObject({status:200,body:{idempotent:true}});
    }
    const {body}=await request("load");
    expect(body.data.companyReceivables).toHaveLength(2);
    expect(body.data.payments.filter(item=>item.companyReceivableId)).toEqual([expect.objectContaining({amount:49.9,efeitoDRE:"receita"})]);
    expect(body.data.transacoes.find(item=>item.id==="incoming").status).toBe("conciliado");
  });

  it("confirma as duas linhas antes da perda de resposta e reaplica a mesma chave sem duplicação", async () => {
    const command = await seed();
    await request("reconciliation-command", command, { discardResponse: true });
    const committed = await stored();
    const coreAfter = committed[coreKey].value;
    const equipmentAfter = committed[equipmentKey].value;
    expect(coreAfter.rentalInvoices).toBeUndefined();
    expect(coreAfter.transacoes).toEqual([expect.objectContaining({
      id: movement.id, valor: 1180, vinculo: { tipo: "rentalInvoiceBatch", id: movement.id, invoiceIds: ["f1", "f2"], paymentId: payment.id },
    })]);
    expect(coreAfter.payments).toEqual([expect.objectContaining({ id: payment.id, transacaoId: movement.id, amount: 1180, efeitoDRE: "vinculado" })]);
    expect(coreAfter.reconciliationCommandLog).toEqual([expect.objectContaining({ idempotencyKey: command.idempotencyKey, actorId: finance.id })]);
    expect(equipmentAfter.rentalInvoices).toEqual([
      expect.objectContaining({ id: "f1", status: "paid", openAmountCents: 0, receivedAmountCents: 66000, version: 2 }),
      expect.objectContaining({ id: "f2", status: "paid", openAmountCents: 0, receivedAmountCents: 52000, version: 2 }),
      controlInvoice,
    ]);
    expect(equipmentAfter.rentalInvoiceReceipts).toEqual([
      expect.objectContaining({ invoiceId: "f1", transactionId: movement.id, workId: "a", amountCents: 66000 }),
      expect.objectContaining({ invoiceId: "f2", transactionId: movement.id, workId: "a", amountCents: 52000 }),
    ]);
    expect(await audits()).toEqual([{ actor_id: finance.id, aggregate_id: coreKey }]);

    expect(await request("reconciliation-command", command)).toMatchObject({ status: 200, body: { ok: true, idempotent: true } });
    expect(await stored()).toEqual(committed);
    expect(await audits()).toHaveLength(1);
    const reload = await request("load");
    expect(reload.status).toBe(200);
    expect(reload.body.data).toMatchObject({ rentalInvoices: equipmentAfter.rentalInvoices, payments: coreAfter.payments });

    const persisted = { ...coreAfter, ...equipmentAfter };
    const cash = selectCashFlow(buildFinancialLedger(persisted)).events.filter(event => event.transactionId === movement.id);
    expect(cash.filter(event => event.effect === "cash_in")).toEqual([expect.objectContaining({ amountCents: 118000 })]);
    expect(dre(persisted, 10)).toMatchObject({ receitaLocacoes: 1180, entradasCaixa: 0 });
    expect(dre(persisted, 11)).toMatchObject({ receitaLocacoes: 0, entradasCaixa: 1180 });
  });

  it("estorna K1-04 atomicamente, sobrevive a resposta perdida e permite conciliar de novo",async()=>{
    const pix={...movement,id:'pix-k104-fixture',data:'2026-12-03',valor:984,status:'pendente',gerados:[]};
    const cents=[18000,38400,12000,30000];
    const four=cents.map((value,i)=>invoice('qa-k104-'+i,'r-k104-'+i,'a',value));
    const admin={...finance,role:'admin'};
    const group=await seed(admin,{transacoes:[pix],payments:[],obras:[{id:'a',name:'K1-04'}]},{
      rentalInvoices:[...four,controlInvoice],locacoesEquip:four.map(i=>({id:i.rentalId,obraId:'a',status:'encerrada'})),rentalInvoiceReceipts:[],
    },pix);
    group.payload.expectedStatus='pendente';
    delete group.payload.paymentId;
    delete group.payload.paymentVersion;
    expect(await request('reconciliation-command',group)).toMatchObject({status:200,body:{ok:true}});
    const linked=await stored();
    const movementAfter=linked[coreKey].value.transacoes[0];
    const undo={type:'REVERSE_RECONCILIATION',idempotencyKey:'qa-k104-estorno-0001',
      payload:{transactionId:pix.id,expectedBatchVersion:movementAfter.version,reason:'Correção no teste local'}};
      const fixtureConnection=process.env.POSTGRES_URL_NON_POOLING;
      try{
        vi.stubEnv('POSTGRES_URL_NON_POOLING','');
        expect(await request('reconciliation-command',undo)).toMatchObject({status:503,body:{error:expect.stringMatching(/transacional/)}});
        expect(await stored()).toEqual(linked);
      }finally{vi.stubEnv('POSTGRES_URL_NON_POOLING',fixtureConnection);}
    // Falha na última linha após a tentativa de gravar a primeira: o Postgres desfaz o lote.
    await pg.exec(`create function fail_k104_fixture() returns trigger language plpgsql as $$
      begin if new.key='arced_ponto_v1' then raise exception 'fixture rollback'; end if; return new; end $$;
      create trigger fail_k104 before update on company_app_data for each row execute function fail_k104_fixture();`);
    try{
      expect((await request('reconciliation-command',undo)).status).toBeGreaterThanOrEqual(400);
      expect(await stored()).toEqual(linked);
    }finally{await pg.exec('drop trigger fail_k104 on company_app_data; drop function fail_k104_fixture()');}
    await request('reconciliation-command',undo,{discardResponse:true});
    const saved=await stored();
    expect(await request('reconciliation-command',undo)).toMatchObject({status:200,body:{idempotent:true}});
    expect(await stored()).toEqual(saved);
    const reloaded=(await request('load')).body.data;
    expect(reloaded.transacoes[0]).toMatchObject({id:pix.id,status:'pendente',saldoNaoVinculado:984});
    expect(reloaded.rentalInvoiceReceipts).toHaveLength(4);
    expect(reloaded.rentalInvoiceReceipts.every(r=>r.status==='cancelled')).toBe(true);
    expect(saved[equipmentKey].value.rentalInvoices.at(-1)).toEqual(controlInvoice);
    expect(rentalOperatingRows(reloaded,'a','2026-12-04',x=>x).map(x=>x.amountCents)).toEqual(cents);
    expect(dre(reloaded,10).receitaLocacoes).toBe(0);
    expect(dre(reloaded,11).entradasCaixa).toBe(0);
    const native=async()=>(await pg.query(`select b.status,s.status as settlement,l.status as link
      from bank_transactions b join reconciliation_links l on l.bank_transaction_id=b.id
      join settlements s on l.settlement_id=s.id where b.company_id=$1 and b.metadata->>'legacyId'=$2`,[company,pix.id])).rows;
    expect(await native()).toEqual([{status:'pending',settlement:'reversed',link:'reversed'}]);
    const renewed=suggestRentalCollections(reloaded,reloaded.transacoes[0])[0];
    const second={...group,idempotencyKey:'qa-k104-vinculo-0002',payload:{...group.payload,invoices:renewed.invoices}};
    expect(await request('reconciliation-command',second)).toMatchObject({status:200,body:{ok:true}});
    const active=(await request('load')).body.data;
    expect(active.rentalInvoiceReceipts).toHaveLength(8);
    expect(new Set(active.rentalInvoiceReceipts.map(r=>r.id)).size).toBe(8);
    expect(active.payments).toHaveLength(2);
    expect(dre(active,10).receitaLocacoes).toBe(984);
    expect(dre(active,11)).toMatchObject({entradasCaixa:984,receitaLocacoes:0});
    expect((await native()).filter(s=>s.link==='active')).toEqual([{status:'reconciled',settlement:'active',link:'active'}]);
    const stale={...undo,idempotencyKey:'qa-k104-estorno-antigo'};
    expect(await request('reconciliation-command',stale)).toMatchObject({status:409});
      const competing={...undo,payload:{...undo.payload,expectedBatchVersion:active.transacoes[0].version}};
      const replies=await Promise.all(['a','b'].map(suffix=>request('reconciliation-command',{
        ...competing,idempotencyKey:'qa-k104-concorrente-'+suffix,
      })));
      expect(replies.map(r=>r.status).sort()).toEqual([200,409]);
      const final=(await request('load')).body.data;
      expect(final.historicoConc.filter(h=>h.acao==='desfeito')).toHaveLength(2);
      expect(final.rentalInvoices.slice(0,4).map(i=>i.openAmountCents)).toEqual(cents);
      expect(final.rentalInvoiceReceipts.filter(r=>r.status==='confirmed')).toHaveLength(0);
  });

  it.each([
    ["Financeiro restrito a outra obra", { obraId: "b" }],
    ["RH", { role: "rh" }],
  ])("nega %s sem gravar nas duas linhas ou na auditoria", async (_, restriction) => {
    const command = await seed({ ...finance, ...restriction });
    const original = await stored();
    expect(await request("reconciliation-command", command)).toMatchObject({ status: 403 });
    expect(await stored()).toEqual(original);
    expect(await audits()).toEqual([]);
  });
});
