import { describe, expect, it } from "vitest";
import { applyEquipmentCommand, EQUIPMENT_COMMAND } from "../src/domains/equipamentos/commands.js";
import { rentalMonthlyPreview } from "../src/domains/equipamentos/rental-monthly-close.js";
import { buildFinancialLedger, selectAccountsReceivable, selectDRE } from "../src/domains/financeiro/ledger.js";
import { todayQueues } from "../src/domains/financeiro/workspace.js";
import { applyReconciliationCommand } from "./reconciliation-command.js";
import { validateOperationalCommandScope } from "./operational-command-policy.js";

const now = "2026-12-01T13:00:00.000Z";
const actor = { id: "admin", role: "admin" };
const rental = { id: "contract", equipamentoId: "equip", obraId: "external", inicio: "2026-11-29", quantidade: 2, status: "ativa", version: 3, descontoValor: 10 };
const initial = () => ({
  obras: [], rentalClientSites: [{ id: "external", label: "Obra cliente", sourceCompanyId: "arcd", sourceProjectId: "arcd-only" }],
  equipamentos: [{ id: "equip", nome: "Equipamento", tarifas: { dia: 25 } }],
  locacoesEquip: [rental],
  transacoes: [
    { id: "first", data: "2026-12-03", valor: 40, status: "pendente" },
    { id: "last", data: "2026-12-05", valor: 50, status: "pendente" },
  ],
});
const close = {
  type: EQUIPMENT_COMMAND.EQUIPMENT_RENTAL_INVOICE_ISSUED, idempotencyKey: "test-monthly-close-01",
  actorId: actor.id, expectedVersion: 3,
  payload: { monthlyClose: true, expectedAmountCents: 9000, invoice: { rentalId: "contract", competence: "2026-11", dueDate: "2026-12-04" } },
};
const position = data => selectAccountsReceivable(buildFinancialLedger(data)).items[0].balanceCents;

describe("fechamento mensal e cobrança de locação", () => {
  it("gera a posição a receber, mantém saldo no financeiro e baixa somente pelo extrato", () => {
    const before = initial();
    const result = applyEquipmentCommand(before, close, now);
    expect(result.ok).toBe(true);
    const { data, entityId } = result;
    expect(data.locacoesEquip).toEqual(before.locacoesEquip);
    expect(data.rentalChargeItems[0]).toMatchObject({ status: "billed", netAmountCents: 9000, invoiceId: entityId });
    expect(position(data)).toBe(9000);
    expect(selectAccountsReceivable(buildFinancialLedger(data), { asOfDate: "2026-11-30" }).balanceCents).toBe(0);
    const payment = (current, transactionId, version) => applyReconciliationCommand(current, {
      type: "CONFIRM_RENTAL_RECEIPT", idempotencyKey: `monthly-receipt-${transactionId}`,
      payload: { transactionId, invoiceId: entityId, expectedInvoiceVersion: version },
    }, actor);
    const closedRentalMonth = { ...data, fechamentosFinanceiros: [{
      status: "fechado", competencia: "2026-11", dataInicio: "2026-11-01", dataFim: "2026-11-30",
    }] };
    const partial = payment(closedRentalMonth, "first", 1);
    expect(partial.resumo.ok).toBe(true);
    expect(position(partial.data)).toBe(5000);
    const queues = todayQueues(partial.data, buildFinancialLedger(partial.data), "all", "2026-12-05");
    expect(queues.find(row => row.id === "overdue").items).toMatchObject([{ amountCents: 5000, sourceId: entityId, sourceType: "fatura_locacao" }]);
    const paid = payment(partial.data, "last", 2);
    expect(paid.resumo.ok).toBe(true);
    expect(position(paid.data)).toBe(0);
    expect(selectDRE(buildFinancialLedger(paid.data))).toEqual(selectDRE(buildFinancialLedger(before)));
    expect(todayQueues(paid.data, buildFinancialLedger(paid.data), "all", "2026-12-05").every(row => !row.items.length)).toBe(true);
    const reversed = applyReconciliationCommand(paid.data, {
      type: "REVERSE_RECONCILIATION", idempotencyKey: "monthly-reverse-last",
      payload: { transactionId: "last", reason: "Revisar origem do crédito" },
    }, actor);
    expect(reversed.resumo.ok).toBe(true);
    expect(position(reversed.data)).toBe(5000);
  });

  it("barra competência em andamento, prévia desatualizada, duplicidade e baixa fora da conciliação", () => {
    const before = initial();
    expect(applyEquipmentCommand(before, close, "2026-12-01T01:00:00.000Z").ok).toBe(false);
    expect(applyEquipmentCommand(before, { ...close, payload: { ...close.payload, expectedAmountCents: 1 } }, now).ok).toBe(false);
    const result = applyEquipmentCommand(before, close, now);
    expect(applyEquipmentCommand(result.data, { ...close, idempotencyKey: "test-monthly-close-02" }, now).ok).toBe(false);
    expect(validateOperationalCommandScope({ user: { ...actor, obraId: "external" }, data: before, command: close }).ok).toBe(false);
    expect(validateOperationalCommandScope({ user: actor, data: result.data, command: {
      type: EQUIPMENT_COMMAND.EQUIPMENT_RENTAL_INVOICE_RECEIPT_LINKED, payload: { invoiceId: result.entityId },
    } }).ok).toBe(false);
  });

  it("reaproveita a medição e os ajustes em vez de cobrar a tarifa novamente", () => {
    const measured = { id: "measure", rentalId: "contract", workId: "external", competence: "2026-11", type: "rental", status: "measured", netAmountCents: 8700 };
    const adjustment = { ...measured, id: "discount", type: "discount", netAmountCents: -700 };
    expect(rentalMonthlyPreview({ ...initial(), rentalChargeItems: [measured, adjustment] }, rental, "2026-11"))
      .toMatchObject({ ok: true, source: "measured", amountCents: 8000, items: [measured, adjustment] });
  });
});
