import { expect, it } from "vitest";
import { prepareJointRentalSettlement } from "./rental-joint-settlement.js";
import { buildFinancialLedger, selectAccountsReceivable, selectCashFlow, selectDRE } from "../src/domains/financeiro/ledger.js";
import { rentalClosingBacklog } from "../src/domains/equipamentos/rental-monthly-close.js";

const data = () => ({
  rentalCompanyTransfer: { status: "active", role: "destination" },
  obras: [{ id: "work", name: "Cliente" }],
  equipamentos: [{ id: "equip", tarifas: { dia: 100 } }],
  locacoesEquip: ["a", "b", "third"].map(id => ({
    id, obraId: "work", equipamentoId: "equip", inicio: "2026-11-30", fim: "2026-11-30",
    quantidade: 1, status: "encerrada", version: 1,
  })),
  payments: [{ id: "payment", transacaoId: "pix", amount: 200, date: "2026-11-30", competencia: "2026-11",
    categoria: "receita_locacoes", efeitoDRE: "receita" }],
  transacoes: [{ id: "pix", valor: 200, data: "2026-11-30", status: "conciliado" }],
});
const input = {
  transactionId: "pix", paymentId: "payment", workId: "work", competence: "2026-11",
  allocations: ["a", "b"].map(rentalId => ({ rentalId, version: 1, amountCents: 10000 })),
  actorId: "local-test", now: "2026-12-01T12:00:00.000Z", issueDate: "2026-12-01",
};

it("aplica o Pix uma vez ao caixa, baixa as faturas e retira a receita avulsa duplicada", () => {
  const before = data(), original = structuredClone(before);
  const result = prepareJointRentalSettlement(before, input);
  expect(result.ok).toBe(true);
  expect(before).toEqual(original);
  expect(result.data.rentalInvoices.map(row => row.openAmountCents)).toEqual([0, 0]);
  expect(result.receipts.map(row => row.transactionId)).toEqual(["pix", "pix"]);
  const prior = buildFinancialLedger(before), ledger = buildFinancialLedger(result.data);
  expect(selectCashFlow(ledger).cashInCents).toBe(selectCashFlow(prior).cashInCents);
  expect(selectAccountsReceivable(ledger).balanceCents).toBe(0);
  expect(selectDRE(prior).revenueCents - selectDRE(ledger).revenueCents).toBe(20000);
  expect(rentalClosingBacklog(result.data, "2026-12-01")).toEqual({ competence: "2026-11", count: 1 });
  expect(prepareJointRentalSettlement(result.data, input).ok).toBe(false);
});

it("recusa saldo divergente, versão desatualizada e competência fechada sem resultado parcial", () => {
  const before = data();
  for (const [state, plan] of [
    [before, { ...input, allocations: [{ ...input.allocations[0], amountCents: 9900 }, input.allocations[1]] }],
    [before, { ...input, allocations: [input.allocations[0], { ...input.allocations[1], version: 2 }] }],
    [{ ...before, fechamentosFinanceiros: [{ status: "fechado", competencia: "2026-11" }] }, input],
  ]) {
    const result = prepareJointRentalSettlement(state, plan);
    expect(result.ok).toBe(false);
    expect(result.data).toBe(state);
  }
});
