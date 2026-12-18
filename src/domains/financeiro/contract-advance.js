import { isFinancialDate } from "./dates.js";

export const isContractAdvance = measurement =>
  measurement?.naturezaReceita === "contraprestacao_antecipada";

// No recorte operacional, o documento com emissão registrada evidencia a
// cobrança. O direito contratual incondicional deve ser validado na origem.
export function contractAdvanceBillingDate(measurement) {
  const billing = measurement?.billingDetails;
  return String(billing?.documento || "").trim() && isFinancialDate(billing.emissao) ? billing.emissao : "";
}
