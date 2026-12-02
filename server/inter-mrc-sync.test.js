import { describe, expect, it } from "vitest";
import { buildInterImportCommand, reviewInterBankImport } from "./inter-mrc-sync.js";
import { applyBankImport, prepareBankImport } from "../src/domains/conciliacao/transaction-commands.js";

const account={id:"inter",banco:"Banco Intermedium S/A",conta:"987654",ativa:true};
const date="2026-11-30";
const movement=(bankId,amountCents=8000,endToEndId="")=>({date,amountCents,bankId,endToEndId,title:"Pix"});
const draft=rows=>buildInterImportCommand({account,period:{start:"2026-11-01",end:date},rows});
const old=(overrides={})=>({id:"ofx-row",contaBancariaId:account.id,data:date,valor:2368,
  chave:"fit:existing-ofx-id",fitid:"existing-ofx-id",status:"conciliado",vinculo:{tipo:"locacao"},...overrides});
const base=(transacoes=[])=>({contasBancarias:[account],transacoes});

describe("importação Inter da MRC",()=>{
  it("preserva Pix conciliado, separa possível sobreposição e importa os movimentos novos",()=>{
    const state=base([old(),old({id:"confirmed",fitid:"confirmed-id",valor:35})]);
    const plan=reviewInterBankImport(state,draft([movement("new-id",236800),movement("confirmed-id",3500),movement("another")]));
    expect(plan).toMatchObject({duplicates:1,review:1});
    const imported=applyBankImport(state,plan.command);
    expect(imported.data.transacoes).toMatchObject([state.transacoes[0],state.transacoes[1],{status:"pendente",valor:80}]);
    expect(imported.data.transacoes[2].metadadosImportacao.origem).toBe("inter-api");
  });

  it("repete sem duplicar e diferencia dois Pix do mesmo valor e dia com IDs independentes",()=>{
    const rows=[movement("a",8000,"e2e-a"),movement("b",8000,"e2e-b"),movement("alias",8000,"e2e-a")];
    const plan=reviewInterBankImport(base(),draft(rows));
    expect(plan).toMatchObject({duplicates:1,review:0});
    const {data}=applyBankImport(base(),plan.command);
    expect(data.transacoes).toHaveLength(2);
    const retry=reviewInterBankImport(data,draft(rows));
    expect(retry).toMatchObject({duplicates:3,review:0,command:{payload:{transactions:[]}}});
  });

  it("retém um conflito de referência e não confunde outra conta com o Inter",()=>{
    const plan=reviewInterBankImport(base([old({contaBancariaId:"outra"})]),
      draft([movement("same",600,"ref"),movement("different",601,"ref"),movement("p108",236800)]));
    expect(plan).toMatchObject({duplicates:0,review:2,command:{payload:{transactions:[{fitid:"p108"}]}}});
    expect(reviewInterBankImport({contasBancarias:[{...account,ativa:false}]},draft([]))).toHaveProperty("error");
  });

  it("protege a volta ao OFX depois da sincronização",()=>{
    const plan=reviewInterBankImport(base(),draft([movement("api",8000,"e2e-a")]));
    const {data}=applyBankImport(base(),plan.command);
    const statement={id:"file",arquivo:"extrato.ofx",contaBancariaId:account.id};
    const row={id:"file-row",chave:"fit:ofx",fitid:"ofx",data:date,valor:80,descricao:"Pix"};
    expect(prepareBankImport(data,{statement,transactions:[row]}).reason).toMatch(/possíveis duplicidades/);
    expect(prepareBankImport(data,{statement,transactions:[{...row,endToEndId:"e2e-a"}]}))
      .toMatchObject({ok:true,duplicates:1,imported:[]});
    expect(prepareBankImport(data,{statement,transactions:[{...row,endToEndId:"e2e-a",valor:81}]}).reason)
      .toMatch(/mesma referência do Inter/);
  });
});
