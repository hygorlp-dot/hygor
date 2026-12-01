import { isDeepStrictEqual } from "node:util";
import { prepareNovemberRentalArchive, verifyNovemberRentalArchive } from "./rental-history-local-archive.js";
import { prepareJointRentalSettlement } from "./rental-joint-settlement.js";
import { rentalMonthlyPreview, rentalClosingBacklog } from "../src/domains/equipamentos/rental-monthly-close.js";
import { rentalOperationalView } from "../src/domains/equipamentos/rental-archive.js";
import { buildRequestedDreProjectionRows } from "./dre-projection.js";
import { buildFinancialLedger, selectAccountsReceivable, toCents } from "../src/domains/financeiro/ledger.js";

export const NOVEMBER_RELEASE_ID = "rental-november-p108-20261201-v1";
const competence = "2026-11", creditDate = "2026-11-30", total = 236800;
const expectedAmounts = [18000, 20000, 20000, 25000, 35000, 118800];
const issueDateOf = now => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bahia" }).format(new Date(now));
const dreRows = data => buildRequestedDreProjectionRows(data, Array.from({ length: 12 }, (_, month) => ({
  year: 2026, month, scope: "company_dre", includeMemorial: false,
})));

export function planNovemberRentalRelease(arcd, mrc, now = new Date().toISOString()) {
  if (arcd.rentalHistoryConsultation || mrc.rentalArchivedIds) throw Error("O recorte já está presente ou existe um arquivo anterior.");
  const archive = prepareNovemberRentalArchive(arcd, mrc);
  const archived = verifyNovemberRentalArchive(arcd, mrc, archive);
  const site = (mrc.rentalClientSites || []).find(row => row.label === "P1-08" && row.sourceCompanyId === "arcd");
  if (!site || !(arcd.obras || []).some(row => row.id === site.sourceProjectId && row.name === "P1-08")) throw Error("Origem da P1-08 não identificada.");
  const credits = (mrc.transacoes || []).filter(row => row.data === creditDate && toCents(row.valor) === total &&
    /^arcd construtech ltd(a)?$/i.test(String(row.contraparteNome || "").trim()));
  if (credits.length !== 1) throw Error("O Pix de 30/11 precisa ser identificado sem ambiguidades.");
  const credit = credits[0];
  const payments = (mrc.payments || []).filter(row => row.transacaoId === credit.id && !row.deletedAt && row.ativo !== false);
  if (payments.length !== 1) throw Error("O Pix precisa ter exatamente o lançamento avulso aprovado.");
  const allocations = (mrc.locacoesEquip || []).filter(row => row.obraId === site.id).flatMap(rental => {
    const preview = rentalMonthlyPreview(mrc, rental, competence);
    return preview.ok ? [{ rentalId: rental.id, version: Number(rental.version || 0), amountCents: preview.amountCents }] : [];
  });
  if (!isDeepStrictEqual(allocations.map(row => row.amountCents).sort((a,b)=>a-b), expectedAmounts)) {
    throw Error("As seis parcelas da P1-08 divergem dos valores aprovados.");
  }
  const paid = prepareJointRentalSettlement(mrc, { transactionId: credit.id, paymentId: payments[0].id,
    workId: site.id, competence, allocations, actorId: "system:authorized-rental-release", now, issueDate: issueDateOf(now) });
  if (!paid.ok) throw Error(paid.reason);
  const labels = archive.arcdConsultation;
  const sites = new Map(labels.sites.map(row => [row.id, row.label || row.name]));
  const equipment = new Map(labels.equipment.map(row => [row.id, row.nome || row.name]));
  const consultation = labels.records.locacoesEquip.map(row => ({ id: row.id, work: sites.get(row.obraId) || "Local histórico",
    equipment: equipment.get(row.equipamentoId) || "Equipamento histórico", start: row.inicio, end: row.fim, quantity: row.quantidade }));
  const nextArcd = { ...arcd, rentalHistoryConsultation: consultation };
  const nextMrc = { ...paid.data, rentalArchivedIds: consultation.map(row => row.id) };
  if (rentalOperationalView(nextMrc).locacoesEquip.length !== archived.operational ||
    !archive.spanningIds.every(id => rentalOperationalView(nextMrc).locacoesEquip.some(row => row.id === id))) {
    throw Error("O recorte operacional não preservou os contratos que atravessam novembro.");
  }
  if (!isDeepStrictEqual(dreRows(arcd), dreRows(nextArcd))) throw Error("O arquivo alteraria o DRE da ARCD.");
  const before = dreRows(mrc), after = dreRows(nextMrc);
  if (!isDeepStrictEqual(dreRows(paid.data), after)) throw Error("O recorte do histórico alteraria o DRE da MRC.");
  const prior = before[10].payload, result = after[10].payload;
  if (toCents(prior.entradasCaixa) !== toCents(result.entradasCaixa) ||
    toCents(prior.receitaLocacoes) - toCents(result.receitaLocacoes) !== total ||
    toCents(prior.faturamentoTotal) - toCents(result.faturamentoTotal) !== total) throw Error("Caixa ou receita divergem do ensaio aprovado.");
  for (let month=0;month<12;month++) {
    if (month!==10 && !isDeepStrictEqual(before[month],after[month])) throw Error("O DRE fora de novembro mudou.");
  }
  const invoiceIds = paid.receipts.map(row => row.invoiceId);
  const positions = selectAccountsReceivable(buildFinancialLedger(nextMrc));
  if (positions.items.some(row => invoiceIds.includes(row.sourceId) && row.balanceCents !== 0)) throw Error("As seis faturas não ficaram quitadas.");
  return {
    arcd: nextArcd, mrc: nextMrc, creditId: credit.id, paymentId: payments[0].id, invoiceIds,
    report: { ...archived, release: NOVEMBER_RELEASE_ID, paidInvoices: invoiceIds.length, pixCents: total,
      novemberCashCents: toCents(result.entradasCaixa), novemberRentalRevenueCents: toCents(result.receitaLocacoes),
      novemberPending: rentalClosingBacklog(nextMrc,"2026-12-01")?.count || 0, clientBalanceDebit: "pending_evidence" },
  };
}
