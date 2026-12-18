import { describe, expect, it } from "vitest";
import { buildInterImportCommand, confirmInterStatementMatch, interMovementKey, interStatementLinks, prepareInterSingleImport, reviewInterBankImport, selectInterMovement } from "./inter-mrc-sync.js";
import { applyBankImport, prepareBankImport } from "../src/domains/conciliacao/transaction-commands.js";
import { buildFinancialLedger } from "../src/domains/financeiro/ledger.js";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";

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

  it("boleto já importado pelo período é reconhecido pelo interTransactionId e não entra de novo",()=>{
    const boletoId="QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVphYmNkZWZnaGlqa2w+/w==";
    const porPeriodo=old({id:"periodo",fitid:undefined,chave:"inter:hash",interTransactionId:boletoId,valor:-160,status:"pendente",vinculo:undefined});
    const plan=reviewInterBankImport(base([porPeriodo]),draft([{...movement(boletoId,-16000),title:"Pagamento de Título"}]));
    expect(plan).toMatchObject({duplicates:1,review:0});
    expect(plan.command.payload.transactions).toHaveLength(0);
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
    const row={contaBancariaId:account.id,id:"file-row",chave:"fit:ofx",fitid:"ofx",data:date,valor:80,descricao:"Pix"};
    expect(prepareBankImport(data,{statement,transactions:[row]}).reason).toMatch(/repetido entre o Inter/);
    expect(prepareBankImport(data,{statement,transactions:[{...row,endToEndId:"e2e-a"}]}))
      .toMatchObject({ok:true,duplicates:1,imported:[]});
    expect(prepareBankImport(data,{statement,transactions:[{...row,endToEndId:"e2e-a",valor:81}]}).reason)
      .toMatch(/repetido entre o Inter/);
  });
});

describe("atalho do extrato Inter para a conciliação",()=>{
  const originalFile={size:3,dataUrl:"data:application/octet-stream;base64,T0ZY"};
  const amount=8000;
  const linked=(overrides={})=>old({extratoId:"ofx",valor:amount/100,contraparteNome:"Maria da Silva",...overrides});
  const bank=movement("from-api",amount);
  const compare=(rows,transactions,statements=[{id:"ofx",status:"ativo",originalFile}])=>
    interStatementLinks(rows,{accountId:account.id,transactions,statements});

  it("expõe somente o movimento da conta e preserva seu estado conciliado",()=>{
    const rows=[{...bank,name:"MARIA DA SILVA"}];
    expect(compare(rows,[linked(),linked({id:"other",contaBancariaId:"other"})]))
      .toEqual([{state:"linked",transactionId:"ofx-row",accountId:"inter",status:"conciliado"}]);
  });

  it("recusa homônimos parciais, coincidência de valor ou falta do OFX original",()=>{
    expect(compare([{...bank,name:"Maria da Costa"}],[linked()])).toEqual([{state:"ambiguous"}]);
    expect(compare([{...bank,name:"Maria da Silva"}],[linked()],[])).toEqual([{state:"ambiguous"}]);
    expect(compare([{...bank,name:"Maria da Silva"}],[linked(),linked({id:"second"})]))
      .toEqual([{state:"ambiguous"}]);
  });

  it("liga referências bancárias exatas e deixa conflitos ou reimportações para conferência",()=>{
    expect(compare([bank],[linked({fitid:bank.bankId,status:"parcial"})]))
      .toMatchObject([{state:"linked",status:"parcial"}]);
    expect(compare([bank],[linked({fitid:bank.bankId,valor:81})])).toEqual([{state:"ambiguous"}]);
    expect(compare([bank],[linked({fitid:bank.bankId,importReversal:"reverted"})])).toEqual([{state:"ambiguous"}]);
    expect(compare([bank],[])).toEqual([{state:"not-imported"}]);
  });
});

describe("confirmação de correspondência sem efeito contábil",()=>{
  const bank={...movement("inter-bank-reference",236800,"inter-pix-reference"),name:"Maria da Silva"};
  const imported=old({extratoId:"ofx",contraparteNome:"Maria da Silva"});
  const ofx=Buffer.from("<ACCTID>987654<STMTTRN><DTPOSTED>20261130<TRNAMT>2368<FITID>existing-ofx-id<NAME>Maria da Silva</STMTTRN>");
  const data={...base([imported]),extratos:[{id:"ofx",status:"ativo",
    originalFile:{size:ofx.length,dataUrl:"data:application/octet-stream;base64,"+ofx.toString("base64")}}],
  rentalInvoices:[{id:"invoice",status:"paid"}],rentalInvoiceReceipts:[{id:"receipt",status:"confirmed"}]};
  const actor={id:"financeiro-id"};
  const args={account,rows:[bank],date,amountCents:236800,transactionId:imported.id,
    reference:bank.endToEndId,movementKey:interMovementKey(bank)};

  it("registra evidência auditável, preserva os fatos financeiros e reconhece o movimento no próximo extrato",()=>{
    const first=confirmInterStatementMatch(data,args,actor,"2026-12-02T15:00:00Z");
    expect(first.match).toMatchObject({confirmed:true,status:"conciliado",transactionId:imported.id});
    expect(first.proof).toMatchObject({confirmedBy:actor.id,confirmedAt:"2026-12-02T15:00:00Z",evidence:"inter-receipt-and-original"});
    expect(JSON.stringify(first.proof)).not.toContain(bank.endToEndId);
    expect(first.data.transacoes[0]).toMatchObject(imported);
    expect(first.data.rentalInvoices).toBe(data.rentalInvoices);
    expect(first.data.rentalInvoiceReceipts).toBe(data.rentalInvoiceReceipts);
    expect(buildFinancialLedger(first.data).events).toEqual(buildFinancialLedger(data).events);
    expect(reviewInterBankImport(first.data,draft([bank]))).toMatchObject({duplicates:1,review:0});
    expect(interStatementLinks([bank],{accountId:account.id,transactions:first.data.transacoes,statements:data.extratos}))
      .toMatchObject([{state:"linked",confirmed:true,transactionId:imported.id}]);
    expect(confirmInterStatementMatch(first.data,args,actor)).toMatchObject({idempotent:true});
  });

  it("bloqueia referência errada, linha alterada, outra conta e contrapartes ambíguas",()=>{
    for(const invalid of [
      {...args,reference:"reference-invalid"},
      {...args,movementKey:interMovementKey({...bank,bankId:"other-reference"})},
      {...args,amountCents:236801},
      {...args,account:{...account,id:"other"}},
      {...args,rows:[bank,{...bank,bankId:"inter-second-reference",endToEndId:"inter-second-pix"}]},
    ]){
      expect(confirmInterStatementMatch(data,invalid,actor)).toHaveProperty("error");
    }
    const ambiguous={...data,transacoes:[imported,{...imported,id:"other-ofx"}]};
    expect(confirmInterStatementMatch(ambiguous,args,actor)).toHaveProperty("error");
    const wrongOriginal=Buffer.from(ofx.toString().replace("987654","123456"));
    expect(confirmInterStatementMatch({...data,extratos:[{...data.extratos[0],originalFile:{
      size:wrongOriginal.length,dataUrl:"data:application/octet-stream;base64,"+wrongOriginal.toString("base64"),
    }}]},args,actor)).toHaveProperty("error");
  });
});

describe("importação unitária",()=>{
  const chosen=movement("chosen-bank-id",12500,"chosen-e2e");
  const other=movement("other-bank-id",12500,"other-e2e");
  it("seleciona pela identidade bancária e deixa a cópia pendente, preservando os efeitos financeiros",()=>{
    expect(selectInterMovement([other,chosen],date,interMovementKey(chosen))).toBe(chosen);
    expect(selectInterMovement([other,chosen],date,interMovementKey({...chosen,date:"2026-12-01"}))).toBeNull();
    expect(selectInterMovement([chosen,{...other,endToEndId:chosen.endToEndId}],date,interMovementKey(chosen))).toBeNull();
    const settled=old();
    const state={...base([settled]),rentalInvoices:[{id:"paid-invoice",status:"paid",competence:"2026-11"}],
      rentalInvoiceReceipts:[{id:"receipt",invoiceId:"paid-invoice",transactionId:settled.id,
        paymentDate:date,amountCents:236800,status:"confirmed"}],
      payments:[{id:"received",transacaoId:settled.id,date,competencia:"2026-11",amount:2368,
        categoria:"receita_locacoes",efeitoDRE:"vinculado",rentalBatchInvoiceIds:["paid-invoice"]}]};
    const plan=prepareInterSingleImport(state,draft([chosen]),chosen);
    const {data,summary}=applyBankImport(state,plan.command);
    expect(summary.imported).toBe(1);
    expect(data.transacoes).toMatchObject([state.transacoes[0],{fitid:chosen.bankId,status:"pendente",vinculo:null}]);
    expect(buildFinancialLedger(data).events).toEqual(buildFinancialLedger(state).events);
    const report=source=>buildRequestedDreProjectionRows(source,[{year:2026,month:10,scope:"company_dre"}])[0].payload;
    expect(report(state)).toMatchObject({receitaLocacoes:2368,faturamentoTotal:2368,entradasCaixa:2368});
    expect(report(data)).toMatchObject({receitaLocacoes:2368,faturamentoTotal:2368,entradasCaixa:2368});
    const repeated=prepareInterSingleImport(data,draft([chosen]),chosen);
    expect(repeated.link).toMatchObject({transactionId:data.transacoes[1].id,status:"pendente"});
  });
  it("recusa sobreposição, referência arquivada e período fechado",()=>{
    const command=draft([chosen]);
    expect(prepareInterSingleImport(base([old({valor:125})]),command,chosen).error).toMatch(/duplicidade/);
    expect(prepareInterSingleImport(base([old({valor:125,fitid:chosen.bankId,importReversal:"reverted"})]),command,chosen).error).toMatch(/duplicidade/);
    expect(prepareInterSingleImport({...base(),fechamentosBancarios:[{status:"fechado",dataInicio:date,dataFim:date,contaBancariaId:account.id}]},command,chosen).error).toMatch(/período fechado/);
  });
  it("não reabre outro OFX de mesmo valor quando a referência exata foi arquivada",()=>{
    const bank={...chosen,name:"Maria da Silva"};
    const archived=old({id:"archived",valor:125,fitid:bank.bankId,extratoId:"archived-lot"});
    const legacy=old({valor:125,contraparteNome:bank.name,extratoId:"ofx"});
    const extratos=[{id:"archived-lot",status:"arquivado"},{id:"ofx",status:"ativo",
      originalFile:{size:3,dataUrl:"data:application/octet-stream;base64,T0ZY"}}];
    const state={...base([archived,legacy]),extratos};
    expect(prepareInterSingleImport(state,draft([bank]),bank).error).toMatch(/duplicidade/);
  });
});
