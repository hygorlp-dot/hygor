// @vitest-environment node
import {beforeAll,afterAll,describe,test,expect} from "vitest";
import {PGlite} from "@electric-sql/pglite";
import {pgcrypto} from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "node:fs";
import path from "node:path";
import {buildRequestedDreProjectionRows} from "./dre-projection.js";
import {canonicalDreEvents,validateNativeDreCommand} from "./financial-dre-integration.js";

describe("RPC financeira: direção bancária e fechamento",()=>{
  let db;
  beforeAll(async()=>{
    db=new PGlite({extensions:{pgcrypto}});
    await db.exec("create role service_role;");
    for(const name of ["20260725_financial_engine.sql","003_accounting_period_enforcement.up.sql","20261023144434_api_reconciliation_integrity.up.sql","021_financial_reversal_status_integrity.up.sql"]){
      await db.exec(fs.readFileSync(path.resolve("migrations",name),"utf8"));
    }
  },30000);
  afterAll(async()=>{await db?.close();});
  const command=async(type,key,payload)=>{
    const result=await db.query("select financial_execute_command('isolated-test','tester',$1) as result",[JSON.stringify({type,idempotencyKey:key,payload})]);
    return result.rows[0].result;
  };
  test.each(["payable","receivable"])("bloqueia sinal invertido de %s e confirma a direção correta uma única vez",async direction=>{
    const {titleId}=await command("CREATE_FINANCIAL_TITLE",`title-${direction}`,{originType:"local-test",originId:direction,direction,amount:100,competence:"2026-10-23"});
    const bank=async bankDirection=>(await db.query("insert into bank_transactions(company_id,booking_date,direction,amount) values('isolated-test','2026-10-23',$1,100) returning id",[bankDirection])).rows[0].id;
    const wrongId=await bank(direction==="payable"?"in":"out");
    await expect(command("REGISTER_SETTLEMENT",`wrong-${direction}`,{titleId,bankTransactionId:wrongId,amount:100,date:"2026-10-23"})).rejects.toThrow(/incompatível/);
    expect((await db.query("select count(*)::int n from settlements where title_id=$1",[titleId])).rows[0].n).toBe(0);
    const bankTransactionId=await bank(direction==="payable"?"out":"in");
    const payload={titleId,bankTransactionId,amount:100,date:"2026-10-23"};
    const paid=await command("REGISTER_SETTLEMENT",`valid-${direction}`,payload);
    const retry=await command("REGISTER_SETTLEMENT",`valid-${direction}`,payload);
    expect(retry).toMatchObject({ok:true,idempotent:true,settlementId:paid.settlementId});
    expect((await db.query("select count(*)::int n from settlements where title_id=$1",[titleId])).rows[0].n).toBe(1);
  });
  test("estorno reabre o título e libera a transação bancária quando não resta baixa ativa",async()=>{
    const {titleId}=await command("CREATE_FINANCIAL_TITLE","reversal-title",{
      originType:"local-test",originId:"reversal",direction:"payable",amount:250,competence:"2026-09-15",
    });
    const bankTransactionId=(await db.query(
      "insert into bank_transactions(company_id,booking_date,direction,amount) values('isolated-test','2026-09-15','out',250) returning id"
    )).rows[0].id;
    const paid=await command("REGISTER_SETTLEMENT","reversal-pay",{
      titleId,bankTransactionId,amount:250,date:"2026-09-15",
    });

    expect((await db.query("select status from financial_titles where id=$1",[titleId])).rows[0].status).toBe("settled");
    expect((await db.query("select status from bank_transactions where id=$1",[bankTransactionId])).rows[0].status).toBe("reconciled");

    const reversed=await command("REVERSE_SETTLEMENT","reversal-reverse",{settlementId:paid.settlementId});

    expect((await db.query("select status from financial_titles where id=$1",[titleId])).rows[0].status).toBe("open");
    const bankAfter=(await db.query("select status,version from bank_transactions where id=$1",[bankTransactionId])).rows[0];
    expect(bankAfter.status).toBe("pending");
    expect((await db.query("select status from settlements where id=$1",[paid.settlementId])).rows[0].status).toBe("reversed");
    expect((await db.query("select status from reconciliation_links where settlement_id=$1",[paid.settlementId])).rows[0].status).toBe("reversed");

    const replay=await command("REVERSE_SETTLEMENT","reversal-reverse",{settlementId:paid.settlementId});
    expect(replay).toMatchObject({ok:true,idempotent:true,reversedSettlementId:reversed.reversedSettlementId});
    expect((await db.query("select version from bank_transactions where id=$1",[bankTransactionId])).rows[0].version).toBe(bankAfter.version);
  });

  test("estorno parcial preserva título e banco como parciais quando resta baixa ativa",async()=>{
    const {titleId}=await command("CREATE_FINANCIAL_TITLE","partial-reversal-title",{
      originType:"local-test",originId:"partial-reversal",direction:"payable",amount:300,competence:"2026-09-20",
    });
    const bankTransactionId=(await db.query(
      "insert into bank_transactions(company_id,booking_date,direction,amount) values('isolated-test','2026-09-20','out',300) returning id"
    )).rows[0].id;
    await command("REGISTER_SETTLEMENT","partial-pay-1",{titleId,bankTransactionId,amount:100,date:"2026-09-20"});
    const second=await command("REGISTER_SETTLEMENT","partial-pay-2",{titleId,bankTransactionId,amount:200,date:"2026-09-20"});
    expect((await db.query("select status from financial_titles where id=$1",[titleId])).rows[0].status).toBe("settled");
    expect((await db.query("select status from bank_transactions where id=$1",[bankTransactionId])).rows[0].status).toBe("reconciled");

    await command("REVERSE_SETTLEMENT","partial-reverse",{settlementId:second.settlementId});

    expect((await db.query("select status from financial_titles where id=$1",[titleId])).rows[0].status).toBe("partial");
    expect((await db.query("select status from bank_transactions where id=$1",[bankTransactionId])).rows[0].status).toBe("partial");
  });

  test("mantém o bloqueio de período e os pagamentos já registrados",async()=>{
    const before=(await db.query("select count(*)::int n from settlements")).rows[0].n;
    await command("CLOSE_ACCOUNTING_PERIOD","close-october",{startsOn:"2026-10-01",endsOn:"2026-10-31"});
    await expect(command("CREATE_FINANCIAL_TITLE","closed-title",{direction:"payable",amount:1,competence:"2026-10-23"})).rejects.toThrow(/fechado/);
    expect((await db.query("select count(*)::int n from settlements")).rows[0].n).toBe(before);
  });

  test("recompõe o DRE por obra com título parcelado, baixa em outro mês e estorno persistido",async()=>{
    const titles = [
      {originId:"parcela-a1",obraId:"obra-a",amount:"50.00",dueDate:"2026-03-15"},
      {originId:"parcela-a2",obraId:"obra-a",amount:"50.01",dueDate:"2026-04-15"},
      {originId:"parcela-b1",obraId:"obra-b",amount:"20.00",dueDate:"2026-03-15"},
    ];
    const titleIds = [];
    for (const title of titles) {
      const payload = {...title,originType:"audit-fixture",direction:"receivable",
        financialKind:"revenue",competence:"2026-02-12"};
      expect(validateNativeDreCommand({type:"CREATE_FINANCIAL_TITLE",payload})).toBe("");
      const {titleId} = await command("CREATE_FINANCIAL_TITLE",title.originId,payload);
      titleIds.push(titleId);
    }
    const bankId = (await db.query(
      "insert into bank_transactions(company_id,booking_date,direction,amount) values('isolated-test','2026-03-17','in',40.01) returning id",
    )).rows[0].id;
    const first = {titleId:titleIds[0],bankTransactionId:bankId,amount:"30.00",date:"2026-03-16"};
    const second = {titleId:titleIds[2],bankTransactionId:bankId,amount:"10.01",date:"2026-03-16"};
    const paid = await command("REGISTER_SETTLEMENT","audit-first",first);
    const replay = await command("REGISTER_SETTLEMENT","audit-first",first);
    expect(replay).toMatchObject({idempotent:true,settlementId:paid.settlementId});
    const paidB = await command("REGISTER_SETTLEMENT","audit-second",second);

    const obras = [{id:"obra-a",name:"Obra A"},{id:"obra-b",name:"Obra B"}];
    const project = async () => {
      const persisted = {
        titles:(await db.query("select * from financial_titles where id=any($1::uuid[])",[titleIds])).rows,
        settlements:(await db.query("select * from settlements where title_id=any($1::uuid[])",[titleIds])).rows,
        banks:(await db.query("select * from bank_transactions where id=$1",[bankId])).rows,
      };
      expect(persisted.titles[0].competence).toBeInstanceOf(Date);
      expect(persisted.settlements[0].settlement_date).toBeInstanceOf(Date);
      const canonical = canonicalDreEvents(persisted);
      expect(canonical.issues).toEqual([]);
      expect(canonical.events.find(event=>event.sourceId===titleIds[0]&&event.effect==="revenue"))
        .toMatchObject({date:"2026-02-12",metadata:{dueDate:"2026-03-15",lastSettlementDate:"2026-03-16"}});
      return buildRequestedDreProjectionRows({obras},[
        {year:2026,month:1,scope:"obra-a"},
        {year:2026,month:1,scope:"obra-b"},
        {year:2026,month:1,scope:"company_dre",includeMemorial:true},
        {year:2026,month:2,scope:"company_dre"},
      ],canonical.events).map(row=>row.payload);
    };
    const [a,b,feb,mar] = await project();
    expect(a).toMatchObject({faturamento:100.01,entradasCaixa:0});
    expect(b).toMatchObject({faturamento:20,entradasCaixa:0});
    expect(feb).toMatchObject({faturamentoTotal:120.01,entradasCaixa:0,contasReceber:120.01});
    expect(feb.memorial.faturamentoObras).toHaveLength(3);
    expect(feb.memorial.faturamentoObras).toEqual(expect.arrayContaining(titles.map((title,index)=>
      expect.objectContaining({sourceId:titleIds[index],sourceType:"canonical_title",
        obraId:title.obraId,record:expect.objectContaining({origin_id:title.originId})}),
    )));
    expect(mar).toMatchObject({faturamentoTotal:0,entradasCaixa:40.01,contasReceber:80});
    const links = async () => (await db.query(
      "select settlement_id,status from reconciliation_links where bank_transaction_id=$1 order by amount desc",[bankId],
    )).rows;
    expect(await links()).toEqual([
      {settlement_id:paid.settlementId,status:"active"},
      {settlement_id:paidB.settlementId,status:"active"},
    ]);

    await command("REVERSE_SETTLEMENT","audit-reverse",{settlementId:paidB.settlementId});
    const [,,febAfter,marAfter] = await project();
    expect(febAfter).toMatchObject({faturamentoTotal:120.01,contasReceber:120.01});
    expect(marAfter).toMatchObject({faturamentoTotal:0,entradasCaixa:30,contasReceber:90.01});
    expect(await links()).toEqual([
      {settlement_id:paid.settlementId,status:"active"},
      {settlement_id:paidB.settlementId,status:"reversed"},
    ]);
    expect((await db.query(
      "select status,booking_date::text from bank_transactions where id=$1",[bankId],
    )).rows[0]).toMatchObject({status:"partial",booking_date:"2026-03-17"});
  });
});
