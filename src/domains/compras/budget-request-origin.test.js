import { describe, expect, it } from "vitest";
import { buildPurchaseRequestLiveRow } from "../../../server/purchase-request-live-write.js";
import { buildProcurementFinancialFacts } from "../../../server/procurement-financial-facts.js";
import { buildFinancialLedger } from "../financeiro/ledger.js";
import { referenceQuantityOf } from "./unit-conversion.js";
import { budgetRequestDraft, budgetRequestSource } from "./budget-request-origin.js";
import { applyPurchaseRequestCommand, PURCHASE_REQUEST_COMMAND } from "./purchase-request-commands.js";
import { changePurchaseRequestProject } from "./purchase-request-workflow.js";
import { fichaDaCompra } from "./purchase-dossier.js";

const origin = { obraId: "a", budgetId: "budget", budgetVersionId: "v1", itemId: "line" };
const fixture = () => ({
  obras: [{ id: "a" }, { id: "b" }],
  materiais: [{ id: "cement", descricao: "Cimento", unidade: "UN", ativo: true },
    { id: "lookalike", descricao: "Cimento", unidade: "UN", ativo: true }],
  orcamentos: [{ id: "budget", versionId: "v1", obraId: "a", nome: "Orçamento da obra A",
    etapas: [{ id: "stage", nome: "Fundação" }],
    itens: [{ id: "line", materialId: "cement", etapaId: "stage", descricao: "Cimento da fundação", unidade: "UN", quantidade: 100, precoUnit: 10 }] }],
  budgetBaselines: [{ obraId: "a", budgetId: "budget", tipo: "controle", ativo: true }],
  movEstoque: [{ id: "stock", obraId: "a", materialId: "cement", tipo: "entrada", qtd: 60 }],
  transacoes: [], pedidos: [], notasFiscais: [], solicitacoesCompra: [],
});

const filled = data => {
  const request = budgetRequestDraft(budgetRequestSource(data, origin), "a", () => "line-request");
  return { ...request, id: "request", necessidade: "2026-12-12",
    itens: [{ ...request.itens[0], unidadeCompra: "CX", fatorConversao: 10, quantidade: 6 }] };
};

const save = (data, request, expectedVersion = 0) => applyPurchaseRequestCommand(data, {
  type: PURCHASE_REQUEST_COMMAND.PURCHASE_REQUEST_SAVED,
  expectedVersion, actorId: "buyer", actorName: "Compras QA", payload: { request },
}, "2026-12-04T12:00:00Z");

describe("solicitação com origem no orçamento", () => {
  it("persiste IDs, versão e referência, sem efeitos no estoque, no razão ou na projeção de Compras", () => {
    const data = fixture();
    const source = budgetRequestSource(data, origin);
    const draft = budgetRequestDraft(source, "a", () => "draft-line");
    expect(draft.itens[0]).toMatchObject({ materialId: "cement", quantidade: "", budgetReferenceQuantity: 100, orcItemId: "line", orcNivel1Id: "stage" });
    const response = save(data, filled(data));
    expect(response.ok).toBe(true);
    const record = response.data.solicitacoesCompra[0];
    expect(record.budgetOrigin).toMatchObject({ budgetId: "budget", budgetVersionId: "v1", itemId: "line", stageId: "stage" });
    expect(record.itens[0]).toMatchObject({ quantidade: 6, fatorConversao: 10, budgetReferenceQuantity: 100 });
    expect(referenceQuantityOf(record.itens[0])).toBe(60);
    const stored = buildPurchaseRequestLiveRow("company-a", record);
    expect(stored).toMatchObject({ company_id: "company-a", project_id: "a", payload: record });
    expect(fichaDaCompra(response.data, { requestId: record.id }).request).toEqual(record);
    expect(fichaDaCompra(fixture(), { requestId: record.id }).request).toBeFalsy();
    expect(response.data.movEstoque).toEqual(data.movEstoque);
    expect(buildFinancialLedger(response.data).events).toEqual(buildFinancialLedger(data).events);
    expect(buildProcurementFinancialFacts(response.data)).toEqual(buildProcurementFinancialFacts(data));
  });

  it("recusa versão substituída, outra obra, material inativo e unidade ambígua", () => {
    const data = fixture();
    expect(budgetRequestSource(data, { ...origin, obraId: "b" })).toHaveProperty("error");
    const obsolete = filled(data);
    const previous = data.orcamentos[0];
    data.orcamentos.push({ ...previous, id: "replacement", versionId: "v2" });
    data.budgetBaselines[0].budgetId = "replacement";
    expect(save(data, obsolete)).toMatchObject({ ok: false, reason: expect.stringContaining("versão") });
    const replacement = { ...origin, budgetId: "replacement", budgetVersionId: "v2" };
    data.materiais[0].ativo = false;
    expect(budgetRequestSource(data, replacement)).toHaveProperty("error");
    data.materiais[0].ativo = true;
    data.materiais[0].unidade = "KG";
    expect(budgetRequestSource(data, replacement)).toHaveProperty("error");
  });

  it("mantém a referência original nas edições, recusa trocas artificiais e limpa o vínculo na troca de obra", () => {
    const data = fixture();
    const request = filled(data);
    const tampered = { ...request, itens: [{ ...request.itens[0], materialId: "lookalike" }] };
    expect(save(data, tampered).ok).toBe(false);
    const result = save(data, request);
    expect(result.ok).toBe(true);
    const record = result.data.solicitacoesCompra[0];
    result.data.budgetBaselines = [];
    result.data.orcamentos = [];
    const edited = save(result.data, { ...record, itens: [{ ...record.itens[0], quantidade: 3 }] }, record.version);
    expect(edited.data.solicitacoesCompra[0].itens[0]).toMatchObject({ quantidade: 3, budgetReferenceQuantity: 100 });
    const moved = changePurchaseRequestProject(request, "b");
    expect(moved.budgetOrigin).toBeNull();
    expect(moved.itens[0]).toMatchObject({ orcItemId: "", orcNivel1Id: "" });
    expect(moved.itens[0]).not.toHaveProperty("budgetReferenceQuantity");
  });
});
