// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";
import { lerMigration } from "./ponto-eletronico/banco-pglite.test-helper.js";
import { prepareMrcExpensePayables, targets } from "../migrations/026_mrc_despesas_dezembro_contas_pagar.mjs";
import { decodeAppData, encodeAppData } from "./data-codec.js";
import { buildLegacyFinancialFacts } from "./financial-shadow.js";
import { buildFinancialLedger, selectAccountsPayable, selectCashFlow, selectDRE } from "../src/domains/financeiro/ledger.js";
import { todayQueues } from "../src/domains/financeiro/workspace.js";

const input = {
  despesasEmpresa:[],outrasDesp:[],obras:[{id:targets[2].obraId,name:"B2-04"}],
  padding:"a".repeat(70000),
};
for (const item of targets) input[item.collection].push({
  id:item.id,descricao:item.id,obraId:item.obraId,valor:item.cents/100,
  vencimento:item.due,competencia:"2026-12",status:"ativo",
});

it("vincula três despesas compactadas sem novo custo ou pagamento e reaproveita a baixa da origem",()=>{
  const before=encodeAppData(input);
  const linked=decodeAppData(prepareMrcExpensePayables(before,"up").value);
  const oldLedger=buildFinancialLedger(input), ledger=buildFinancialLedger(linked);
  expect(selectDRE(ledger)).toEqual(selectDRE(oldLedger));
  expect(selectCashFlow(ledger)).toEqual(selectCashFlow(oldLedger));
  expect(selectAccountsPayable(ledger,{asOfDate:"2026-12-02"}).balanceCents).toBe(456000);
  expect(todayQueues(linked,ledger,"all","2026-12-02").filter(q=>q.amountCents).map(q=>[q.id,q.amountCents]))
    .toEqual([["undated",16000],["later",440000]]);
  expect(buildLegacyFinancialFacts(linked,{includeDreSnapshots:false}).facts.map(fact=>[fact.dueDate,fact.settlements.length]))
    .toEqual([[null,0],["2026-12-30",0],["2026-12-30",0]]);
  expect(prepareMrcExpensePayables(encodeAppData(linked),"up").changed).toBe(false);
  expect(decodeAppData(prepareMrcExpensePayables(encodeAppData(linked),"down").value)).toEqual(input);
  const paid={...linked,despesasEmpresa:linked.despesasEmpresa.map((exp,index)=>index===0
    ? {...exp,pago:true,dataPagamento:"2026-12-05"} : exp)};
  const paidLedger=buildFinancialLedger(paid);
  expect(selectAccountsPayable(paidLedger,{asOfDate:"2026-12-05"}).balanceCents).toBe(296000);
  expect(selectCashFlow(paidLedger).cashOutCents).toBe(160000);
  expect(()=>prepareMrcExpensePayables(encodeAppData(paid),"down")).toThrow("já liquidada");
});

it("reabre só as três baixas técnicas da MRC e recusa vínculo bancário",async()=>{
  const pg=new PGlite();
  const name="026_mrc_despesas_dezembro_contas_pagar";
  try {
    await pg.exec(`
      create table financial_titles(id serial primary key,company_id text,origin_type text,origin_id text,obra_id text,
        direction text,status text,due_date date,original_amount numeric,metadata jsonb,version int);
      create table settlements(id serial primary key,title_id int,company_id text,bank_transaction_id int,
        amount numeric,settlement_date date,status text,metadata jsonb);
      create table reconciliation_links(settlement_id int);
      create temp table target_mrc_expense_payables(origin_type text,origin_id text,obra_id text,amount numeric,due_date date);
    `);
    for(const item of targets) {
      await pg.query("insert into target_mrc_expense_payables values ($1,$2,$3,$4,$5)",
        [item.type,item.id,item.obraId,item.cents/100,item.due]);
      for(const company of ["arcd","mrc"]) {
        const {rows:[title]}=await pg.query(`insert into financial_titles(company_id,origin_type,origin_id,obra_id,direction,status,
          due_date,original_amount,metadata,version) values ($1,$2,$3,$4,'payable','settled','2026-12-20',$5,$6,1) returning id`,
          [company,item.type,item.id,item.obraId,item.cents/100,{legacyId:item.id}]);
        await pg.query(`insert into settlements(title_id,company_id,amount,settlement_date,status,metadata)
          values ($1,$2,$3,'2026-12-20','active',$4)`,[title.id,company,item.cents/100,{legacyId:item.id,legacyType:item.type}]);
      }
    }
    const statuses=async table=>(await pg.query(`select company_id,status,count(*)::int as total from ${table} group by 1,2 order by 1,2`)).rows;
    await pg.exec("update settlements set bank_transaction_id=42 where company_id='mrc' and amount=160");
    await expect(pg.exec(lerMigration(name+".up.sql"))).rejects.toThrow("baixa real");
    expect(await statuses("financial_titles")).toEqual(["arcd","mrc"].map(company_id=>({company_id,status:"settled",total:3})));
    await pg.exec("update settlements set bank_transaction_id=null");
    await pg.exec(lerMigration(name+".up.sql"));
    await pg.exec(lerMigration(name+".up.sql"));
    await pg.exec(lerMigration(name+".down.sql"));
    const expected=status=>[{company_id:"arcd",status:status==="open"?"settled":"active",total:3},{company_id:"mrc",status,total:3}];
    expect(await statuses("financial_titles")).toEqual(expected("open"));
    expect(await statuses("settlements")).toEqual(expected("reversed"));
    expect((await pg.query("select count(*)::int as total from financial_titles where company_id='mrc' and version=2")).rows[0].total).toBe(3);
  } finally {
    await pg.close();
  }
});
