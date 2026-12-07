import { getPlanningBudget } from "../orcamentos/calculations.js";
import { buildBudgetMaterialDemand } from "../suprimentos/calculations.js";

const unit = value => String(value || "").trim().toUpperCase().replace(/^UND?$/, "UN");
const version = budget => budget.versionId || budget.id;

export function budgetRequestSource(data, { obraId, budgetId, budgetVersionId, itemId } = {}) {
  const planning = getPlanningBudget(data, obraId);
  const budget = planning.budget;
  if (!budget || budget.obraId !== obraId || budget.id !== budgetId || version(budget) !== budgetVersionId) {
    return { error: "A versão do orçamento da obra mudou. Volte ao Orçamento e confira a versão atual." };
  }
  const item = (budget.itens || []).find(line => line.id === itemId && line.tipo !== "titulo");
  const stage = (budget.etapas || []).find(entry => entry.id === item?.etapaId);
  if (!item || !stage) return { error: "O item precisa estar vinculado a uma etapa do orçamento da obra." };

  const materials = data.materiais || [];
  const demand = buildBudgetMaterialDemand({ budget: { ...budget, itens: [item] }, materials });
  const rows = demand.flatMap(row => {
    const material = materials.find(entry => String(entry.id) === row.materialId);
    const referenceUnit = unit(material?.unidade);
    if (!material || material.ativo === false || row.vinculo !== "confirmado" || !referenceUnit ||
        unit(row.unidade) !== referenceUnit || !Number.isFinite(row.quantidade) || row.quantidade <= 0) return [];
    return [{ material, referenceUnit, quantity: row.quantidade, price: row.custoTotal / row.quantidade }];
  });
  if (!rows.length) return { error: "Vincule um material ativo com unidade compatível ao item do orçamento antes de solicitar." };
  return {
    rows,
    origin: { budgetId, budgetVersionId, itemId, stageId: stage.id, budgetName: budget.nome || "Orçamento da obra",
      itemName: item.descricao || "Item do orçamento", stageName: stage.nome || "", excludedCount: demand.length - rows.length },
  };
}

export function budgetRequestDraft(source, obraId, makeId) {
  const { rows, origin } = source;
  return {
    obraId, necessidade: "", prioridade: "normal", referenciaId: "", observacao: "", budgetOrigin: origin,
    itens: rows.map(({ material, referenceUnit, quantity, price }) => ({
      id: makeId(), materialId: material.id, descricaoRef: material.descricao, codigoRef: material.codigo || "",
      fonteRef: material.fonteRef || "PRÓPRIO", referenciaId: material.referenciaId || "", dataBaseRef: material.dataBaseRef || "",
      ufRef: material.ufRef || "", unidadeRef: referenceUnit, unidadeCompra: referenceUnit, fatorConversao: 1,
      quantidade: "", precoRef: price, orcItemId: origin.itemId, orcNivel1Id: origin.stageId,
      observacao: "", budgetReferenceQuantity: quantity,
    })),
  };
}

export function validateBudgetRequestOrigin(data, request, previous) {
  const linked = (request.itens || []).filter(item => item.budgetReferenceQuantity != null);
  if (!linked.length) return { origin: null };
  const origin = request.budgetOrigin;
  if (!origin) return { error: "A referência do item está sem o vínculo com o orçamento." };

  const priorOrigin = previous?.budgetOrigin;
  const historical = priorOrigin && previous.obraId === request.obraId && priorOrigin.budgetId === origin.budgetId &&
    priorOrigin.budgetVersionId === origin.budgetVersionId && priorOrigin.itemId === origin.itemId;
  const source = historical ? { origin: priorOrigin } : budgetRequestSource(data, { ...origin, obraId: request.obraId });
  if (source.error) return source;
  const materials = new Set();
  for (const item of linked) {
    const prior = historical && (previous.itens || []).find(entry => entry.id === item.id && entry.budgetReferenceQuantity != null);
    const row = !historical && source.rows.find(entry => String(entry.material.id) === String(item.materialId));
    const reference = prior ? { materialId: prior.materialId, unit: prior.unidadeRef, quantity: prior.budgetReferenceQuantity }
      : row && { materialId: row.material.id, unit: row.referenceUnit, quantity: row.quantity };
    if (!reference || String(item.materialId) !== String(reference.materialId) || unit(item.unidadeRef) !== unit(reference.unit) ||
        Number(item.budgetReferenceQuantity) !== Number(reference.quantity) || item.orcItemId !== source.origin.itemId ||
        item.orcNivel1Id !== source.origin.stageId || materials.has(String(item.materialId))) {
      return { error: "A origem do material ou a quantidade de referência mudou. Confira o vínculo no Orçamento." };
    }
    materials.add(String(item.materialId));
  }
  return { origin: source.origin };
}
