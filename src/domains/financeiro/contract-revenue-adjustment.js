import { isFinancialDate } from "./dates.js";

// Produz uma proposta rastreável para conferência. A aprovação comercial de
// um aditivo, por si só, não aplica este evento ao razão da empresa.
export function prepareCumulativeRevenueAdjustment(assessment) {
  const {
    method, obraId, contractId, contractRevisionId, obligationId, amendmentId,
    effectiveDate, progressDate, progressBps, revisedPriceCents, previouslyRecognizedCents,
    approvalEvidenceId, progressEvidenceId, rationale,
  } = assessment;
  const identifiers = [obraId, contractId, contractRevisionId, obligationId, amendmentId, approvalEvidenceId, progressEvidenceId];
  if (method !== "ajuste_cumulativo" || !identifiers.every(id => typeof id === "string" && id.trim()) ||
      typeof rationale !== "string" || !rationale.trim() ||
      !isFinancialDate(effectiveDate) || progressDate !== effectiveDate ||
      !Number.isInteger(progressBps) || progressBps < 0 || progressBps > 10_000 ||
      ![revisedPriceCents, previouslyRecognizedCents].every(value => Number.isSafeInteger(value) && value >= 0)) {
    return { ok:false, reason:"Confirme obrigação, versão, evidências, data, preço e progresso do ajuste cumulativo." };
  }
  const cumulativeCents = Number((BigInt(revisedPriceCents) * BigInt(progressBps) + 5000n) / 10000n);
  const deltaCents = cumulativeCents - previouslyRecognizedCents;
  return {
    ok:true, cumulativeCents, deltaCents,
    event:deltaCents===0 ? null : {
      id:`ajuste_contrato:${JSON.stringify([obraId, contractId, obligationId, amendmentId])}`,
      sourceType:"ajuste_contrato", sourceId:amendmentId, obraId, category:"faturamento",
      description:"Ajuste cumulativo da receita contratual",
      date:effectiveDate, competence:effectiveDate.slice(0,7),
      effect:deltaCents<0 ? "revenue_reversal" : "revenue", amountCents:Math.abs(deltaCents),
      metadata:{contractId,contractRevisionId,obligationId,approvalEvidenceId,progressEvidenceId,
        progressDate,progressBps,revisedPriceCents,previouslyRecognizedCents,cumulativeCents,rationale},
    },
  };
}
