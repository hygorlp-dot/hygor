import { describe, expect, it } from "vitest";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import { validateOperationalCommandScope } from "./operational-command-policy.js";
import { authorizeSectionChanges } from "./section-authorizations.js";
import { confirmRentalReceipt } from "./reconciliation-rental.js";
import { projectDataForUser } from "./data-projection.js";
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import { buildRentalData } from "../src/domains/equipamentos/rental-operations.fixture.js";
import { rentalInvoiceDiscountPosition } from "../src/domains/equipamentos/rental-invoices.js";

const actor = { id: "finance-1", nome: "Financeiro de teste", role: "financeiro" };
const invoice = { id: "inv-L7", rentalId: "L7", workId: "ob-a", number: "FAT-202609-003", competence: "2026-09", status: "issued",
  grossAmountCents: 28000, discountAmountCents: 7700, netAmountCents: 20300, openAmountCents: 20300, receivedAmountCents: 0, version: 1 };
const data = () => ({ ...buildRentalData(), rentalInvoices: [invoice] });
const command = (overrides = {}) => ({ type: OPERATIONAL_COMMAND.EQUIPMENT_RENTAL_INVOICE_DISCOUNT_REVISED,
  expectedVersion: 1, idempotencyKey: "locacao-desconto-revisao-01", actorId: actor.id, actorName: actor.nome,
  payload: { invoiceId: invoice.id, discountCents: 0, reason: "Desconto lançado indevidamente." }, ...overrides });

describe("revisão de desconto da locação faturada", () => {
  it("preserva valores emitidos, linhas, banco e DRE e registra uma trilha com autoria", () => {
    const before = data(), request = [{ year: 2026, month: 8, period: "mes", scope: "company_dre" }];
    const revised = applyOperationalCommand(before, command({ now: "2026-12-01T14:30:00.000Z" }));
    expect(revised.ok).toBe(true);
    const changed = revised.data.rentalInvoices[0];
    const { discountRevisions, operationalHistory, version, ...preserved } = changed;
    expect(preserved).toEqual(Object.fromEntries(Object.entries(invoice).filter(([key]) => key !== "version")));
    expect(version).toBe(2);
    expect(discountRevisions).toEqual([expect.objectContaining({ actorId: actor.id, actorName: actor.nome, at: "2026-12-01T14:30:00.000Z", reason: command().payload.reason, discountCents: 0, previousDiscountCents: 7700 })]);
    expect(operationalHistory.at(-1).type).toBe("EQUIPMENT_RENTAL_INVOICE_DISCOUNT_REVISED");
    expect(rentalInvoiceDiscountPosition(changed)).toMatchObject({ originalNetCents: 20300, netCents: 28000, openCents: 28000 });
    expect(revised.data.locacoesEquip).toBe(before.locacoesEquip);
    expect(revised.data.rentalChargeItems).toBe(before.rentalChargeItems);
    expect(revised.data.transacoes).toBe(before.transacoes);
    expect(buildRequestedDreProjectionRows(revised.data, request)).toEqual(buildRequestedDreProjectionRows(before, request));
    expect(applyOperationalCommand(revised.data, command()).data?.rentalInvoices).toEqual(revised.data.rentalInvoices);
    expect(applyOperationalCommand(revised.data, command({ idempotencyKey: "locacao-desconto-revisao-02" })).ok).toBe(false);
  });

  it("aplica o saldo revisado na Conciliação e protege valores já recebidos", () => {
    const tx = { id: "tx", valor: 280, data: "2026-09-18", status: "pendente" };
    const revised = applyOperationalCommand({ ...data(), transacoes: [tx] }, command()).data;
    const received = confirmRentalReceipt(revised, tx, { invoiceId: invoice.id, expectedInvoiceVersion: 2 }, actor, "bank-revised-rental-01");
    expect(received.resumo.ok).toBe(true);
    expect(received.data.rentalInvoices[0]).toMatchObject({ netAmountCents: 20300, discountAmountCents: 7700, status: "paid", receivedAmountCents: 28000, openAmountCents: 0 });
    expect(applyOperationalCommand(received.data, command({ expectedVersion: 3, idempotencyKey: "locacao-desconto-revisao-03", payload: { ...command().payload, discountCents: 1500 } })).reason).toMatch(/abaixo do que já foi recebido/);
  });

  it("exige motivo, alteração de valor e versão da fatura", () => {
    const before = data();
    expect(applyOperationalCommand(before, command({payload:{...command().payload,reason:"  "}})).reason).toMatch(/motivo/);
    expect(applyOperationalCommand(before, command({payload:{...command().payload,discountCents:7700}})).reason).toMatch(/diferente/);
    expect(applyOperationalCommand(before, command({expectedVersion:undefined})).reason).toMatch(/Atualize/);
    expect(applyOperationalCommand(before, command({payload:{...command().payload,discountCents:28001}})).reason).toMatch(/valor bruto/);
  });

  it("autoriza Financeiro no escopo da fatura e impede reescrita da trilha por salvamento legado", () => {
    const before = data();
    expect(validateOperationalCommandScope({ user: actor, data: before, command: command() }).ok).toBe(true);
    expect(validateOperationalCommandScope({ user: { ...actor, obraId: "ob-b" }, data: before, command: command() }).ok).toBe(false);
    expect(validateOperationalCommandScope({ user: { ...actor, role: "engenheiro" }, data: before, command: command() }).ok).toBe(false);
    const after = applyOperationalCommand(before, command()).data;
    expect(projectDataForUser(after, { ...actor, obraId: "ob-a" }).rentalInvoices).toEqual(after.rentalInvoices);
    expect(projectDataForUser(after, { ...actor, obraId: "ob-b" }).rentalInvoices).toEqual([]);
    expect(authorizeSectionChanges({ role: "admin" }, { rentalInvoices: before.rentalInvoices }, { before: after, after: before })).toMatch(/comando de revisão/);
  });
});
