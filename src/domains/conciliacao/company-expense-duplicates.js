import { accountMoneyCents } from "../financeiro/account-cash.js";
import { active } from "../financeiro/facts.js";
import { isFinancialDate } from "../financeiro/dates.js";
import { buildFinancialLedger, selectCashFlow, selectCorporateOperatingCosts } from "../financeiro/ledger.js";
import { isCompetenceInClosedPeriod, isDateInClosedPeriod } from "../financeiro/workflows.js";
import { canLinkPaymentToCompanyBank, validateExistingPaymentLink } from "./existing-payment-link.js";

const paidDate = expense => expense.dataPagamento || expense.data;
const normalize = value => String(value || "").normalize("NFD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/[^\p{L}]+/gu, " ").trim();

const paymentIdentity = (expense, transaction) =>
  (expense.transacaoId && expense.transacaoId === transaction.id) ||
  (expense.endToEndId && expense.endToEndId === transaction.endToEndId) ||
  (expense.fitid && expense.fitid === transaction.fitid &&
    expense.contaBancariaId && expense.contaBancariaId === transaction.contaBancariaId);

export function inspectCompanyExpenseDuplicates(data, transaction) {
  const empty = { generated:null, candidates:[], blocked:false, closed:false };
  const value = accountMoneyCents(transaction?.valor);
  if (!(value < 0) || !isFinancialDate(transaction?.data) || transaction.importReversal ||
    !["pendente", "conciliado"].includes(transaction.status)) return empty;
  const expenses = (data.despesasEmpresa || []).filter(item =>
    item.id && active(item) && (item.pago === true || Boolean(item.dataPagamento)));
  const historical = transaction.status === "conciliado";
  const references = transaction.gerados || [];
  const generated = historical && references.length === 1 && references[0]?.tipo === "despesasEmpresa"
    ? expenses.find(item => item.id === references[0].id && item.transacaoId === transaction.id &&
      paidDate(item) === transaction.data && accountMoneyCents(item.valor) === -value)
    : null;
  if (historical && !generated) return empty;

  const bankParty = ` ${normalize(transaction.contraparteNome || transaction.descricao)} `;
  const candidates = expenses.flatMap(expense => {
    if (expense === generated) return [];
    if (!historical && paymentIdentity(expense, transaction)) {
      const {error}=validateExistingPaymentLink(data,{
        transaction,tipo:"despesasEmpresa",entidadeId:expense.id,pagamentoId:expense.id,
      });
      return [{ expense, identity:"payment", linkError:error }];
    }
    if (expense.transacaoId || !canLinkPaymentToCompanyBank(expense) || paidDate(expense) !== transaction.data ||
      accountMoneyCents(expense.valor) !== -value || (generated && expense.categoria !== generated.categoria)) return [];
    const party = normalize(expense.fornecedor);
    return [{ expense, identity:party.length >= 8 && bankParty.includes(` ${party} `) ? "counterparty" : "amount_date",
      closed:isCompetenceInClosedPeriod(data, expense.competencia) }];
  });
  return {
    generated:generated || null,
    candidates,
    blocked:candidates.some(item => item.identity === "payment"),
    closed:isDateInClosedPeriod(data, transaction.data) ||
      isCompetenceInClosedPeriod(data, generated?.competencia),
  };
}

export function companyExpenseDuplicateImpact(data, generated) {
  const activeLedger = buildFinancialLedger(data);
  const correctedLedger = buildFinancialLedger({
    ...data,
    despesasEmpresa:(data.despesasEmpresa || []).map(item =>
      item.id === generated.id ? { ...item, status:"estornado" } : item),
  });
  const dre = ledger => selectCorporateOperatingCosts(ledger, { competence:generated.competencia }).costCents;
  const cash = ledger => selectCashFlow(ledger, { startDate:paidDate(generated), endDate:paidDate(generated) }).cashOutCents;
  return { dreCents:dre(activeLedger) - dre(correctedLedger), cashCents:cash(activeLedger) - cash(correctedLedger) };
}
