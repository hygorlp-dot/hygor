import {describe, expect, it} from "vitest";
import {applyReconciliationCommand} from "./reconciliation-command.js";
import {inspectCompanyExpenseDuplicates} from "../src/domains/conciliacao/company-expense-duplicates.js";
import {dreBankPosition} from "../src/domains/financeiro/dre-bank-position.js";
import {buildFinancialLedger, selectCashFlow, selectCorporateOperatingCosts} from "../src/domains/financeiro/ledger.js";

const date = "2026-11-17";
const competence = "2026-11";
const accountId = "bank-account";
const actor = {id:"reviewer", nome:"Operador de teste", role:"admin"};
const reason = "Comprovante conferido para o pagamento existente";

const fixture = () => {
  const expense = {competencia:competence, dataPagamento:date, pago:true, categoria:"pessoal_admin", valor:980};
  return {
    transacoes:[
      {id:"bank", extratoId:"statement", fitid:"bank-payment", contaBancariaId:accountId, data:date,
        descricao:"Pix enviado para Pessoa Teste", contraparteNome:"Pessoa Teste", valor:-980, status:"conciliado",
        rateios:[{destino:"empresa",categoria:"pessoal_admin",valor:980,competencia:competence}],
        gerados:[{tipo:"despesasEmpresa", id:"generated", entidadeId:"generated"}]},
    ],
    despesasEmpresa:[
      {...expense, id:"generated", data:date, descricao:"[Extrato] Pix enviado para Pessoa Teste", transacaoId:"bank"},
      {...expense, id:"original", status:"ativo", descricao:"Salário administrativo", fornecedor:"Pessoa Teste", formaPagamento:"pix"},
      {...expense, id:"cancelled", status:"cancelada", descricao:"Registro cancelado", fornecedor:"Pessoa Teste"},
    ],
    historicoConc:[{transacaoId:"bank", acao:"conciliada"}],
  };
};

const repair = (data, payload = {}, operator = actor) => applyReconciliationCommand(data, {
  type:"REPAIR_COMPANY_EXPENSE_DUPLICATE",
  payload:{transactionId:"bank", targetId:"original", generatedId:"generated", reason, ...payload},
}, operator);

const pendingFixture = () => {
  const data = fixture();
  data.transacoes[0] = {...data.transacoes[0], status:"pendente", gerados:[]};
  data.despesasEmpresa = data.despesasEmpresa.filter(expense => expense.id !== "generated");
  return data;
};

const allocate = (data, payload = {}) => applyReconciliationCommand(data, {
  type:"CONFIRM_ALLOCATION",
  payload:{transactionId:"bank", competence, allocations:[{destination:"empresa", category:"pessoal_admin", value:980}], ...payload},
}, actor);

const position = data => {
  const ledger = buildFinancialLedger(data);
  const bank = dreBankPosition(data, accountId, {start:"2026-11-01", end:"2026-11-30"});
  return {
    cost:selectCorporateOperatingCosts(ledger, {competence}).costCents,
    cashOut:selectCashFlow(ledger, {competence}).cashOutCents,
    bankOut:bank.outgoing,
    bankMovements:bank.movements,
  };
};

const expectNoChange = (data, action) => {
  const before = structuredClone(data);
  const result = action(data);
  expect(result.resumo.ok).toBe(false);
  expect(result.data).toEqual(before);
  expect(data).toEqual(before);
};

describe("revisão de duplicidade em despesas da empresa", () => {
  it("estorna a despesa gerada e vincula o original em uma única operação", () => {
    const before = fixture();
    const result = repair(before);

    expect(result.resumo).toMatchObject({ok:true});
    expect(position(before)).toEqual({cost:196000, cashOut:196000, bankOut:98000, bankMovements:1});
    expect(position(result.data)).toEqual({cost:98000, cashOut:98000, bankOut:98000, bankMovements:1});
    expect(result.data.transacoes).toHaveLength(1);
    expect(result.data.transacoes[0]).toMatchObject({status:"conciliado", fitid:"bank-payment", valor:-980, contaBancariaId:accountId, rateios:[]});
    expect(result.data.despesasEmpresa).toHaveLength(3);
    expect(result.data.despesasEmpresa.find(expense => expense.id === "generated"))
      .toMatchObject({status:"estornado", motivoEstorno:reason});
    expect(result.data.despesasEmpresa.find(expense => expense.id === "original"))
      .toMatchObject({status:"ativo", pago:true, transacaoId:"bank"});
    expect(result.data.despesasEmpresa.find(expense => expense.id === "cancelled")).toEqual(before.despesasEmpresa[2]);
    expect(result.data.historicoConc[0]).toEqual(before.historicoConc[0]);
    expect(result.data.historicoConc.slice(1).map(row => row.acao)).toEqual(expect.arrayContaining(["desfeito", "vinculo_confirmado"]));
    expectNoChange(result.data, data => repair(data));
  });

  it.each([
    ["sem motivo", () => {}, {reason:"  "}, actor],
    ["geração alterada", () => {}, {generatedId:"another"}, actor],
    ["destino cancelado", () => {}, {targetId:"cancelled"}, actor],
    ["operador sem perfil de administrador", () => {}, {}, {...actor, role:"financeiro"}],
    ["competência fechada", data => {
      data.fechamentosFinanceiros = [{status:"fechado", competencia:competence, dataInicio:"2026-11-01", dataFim:"2026-11-30"}];
    }, {}, actor],
    ["mais de uma geração", data => {
      data.transacoes[0].gerados.push({tipo:"despesasEmpresa", id:"cancelled"});
    }, {}, actor],
    ["destino vinculado a outro movimento", data => {data.despesasEmpresa[1].transacaoId = "another";}, {}, actor],
    ["data de pagamento alterada", data => {data.despesasEmpresa[1].dataPagamento = "2026-11-18";}, {}, actor],
    ["valor de pagamento alterado", data => {data.despesasEmpresa[1].valor = 979;}, {}, actor],
    ["vínculo parcial no original", data => {
      data.reconciliationLinks = [{kind:"existing_cash_allocation",status:"active",transactionId:"other-bank",sourceId:"original"}];
    }, {}, actor],
  ])("preserva os registros com %s", (_, modify, payload, operator) => {
    const data = fixture();
    modify(data);
    expectNoChange(data, current => repair(current, payload, operator));
  });

  it("bloqueia a criação quando o pagamento existente já identifica o movimento", () => {
    const data = pendingFixture();
    data.despesasEmpresa[0].transacaoId = "bank";
    expectNoChange(data, current => allocate(current, {duplicateReviewIds:["original"]}));
  });

  it("indica divergência sem autorizar novo lançamento quando a identidade bancária coincide", () => {
    const data = pendingFixture();
    data.transacoes[0].endToEndId = "payment-id-fixture";
    Object.assign(data.despesasEmpresa[0], {endToEndId:"payment-id-fixture", valor:979});
    const review = inspectCompanyExpenseDuplicates(data,data.transacoes[0]);
    expect(review.blocked).toBe(true);
    expect(review.candidates[0]).toMatchObject({identity:"payment",linkError:expect.stringContaining("diverge")});
    expectNoChange(data, current => allocate(current, {duplicateReviewIds:["original"]}));
  });

  it("exige revisão da lista atual antes de lançar outro pagamento com a mesma data e o mesmo valor", () => {
    const data = pendingFixture();
    data.despesasEmpresa[0].fornecedor = "Outra Pessoa";
    expectNoChange(data, current => allocate(current));
    expectNoChange(data, current => allocate(current, {duplicateReviewIds:["cancelled"]}));
    expectNoChange(data, current => allocate(current, {duplicateReviewIds:["original", "cancelled"]}));

    const result = allocate(data, {duplicateReviewIds:["original"]});
    expect(result.resumo).toMatchObject({ok:true});
    expect(result.data.despesasEmpresa.find(expense => expense.id === "original")).toEqual(data.despesasEmpresa[0]);
    expect(result.data.despesasEmpresa.filter(expense => expense.transacaoId === "bank")).toHaveLength(1);
  });

  it("permite classificar novo pagamento com mesmo valor e outra data", () => {
    const data = pendingFixture();
    data.despesasEmpresa[0].dataPagamento = "2026-11-18";
    expect(allocate(data).resumo).toMatchObject({ok:true});
  });
});
