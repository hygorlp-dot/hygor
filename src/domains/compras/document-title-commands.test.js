// CMP-VOBI • RF01: título de SC e PC nos comandos (gravar, preservar, herdar).
import { describe, expect, it } from "vitest";
import { applyPurchaseRequestCommand, PURCHASE_REQUEST_COMMAND } from "./purchase-request-commands.js";
import { applyPurchaseOrderCommand, PURCHASE_ORDER_COMMAND } from "./purchase-order-commands.js";
import { sugestaoDeEscolhas } from "./quote-map.js";
import {
  AGORA, baseSc0002, comandoSc0002, cotacaoSc0002, DATA, fornecedorId, materialId, OBRA_ID, ordensSc0002,
  SC_0002_ID, SC_0002_NUMERO, SC_0002_TITULO, solicitacaoSc0002,
} from "./test-fixtures/sc-0002-31x5.js";

const ERRO_TITULO = "Título: informe um texto com até 120 caracteres.";
const DEPOIS = "2026-12-22T09:00:00.000Z";

// SC nova (versão 0) com os 31 itens da SC-0002.
const dadosSemSc = () => ({ ...baseSc0002(), solicitacoesCompra: [] });
const requestPayload = (extra = {}) => {
  const { version, status, cotacaoIds, ...request } = solicitacaoSc0002();
  return { ...request, ...extra };
};
const salvarSc = (data, request, version = 0) => applyPurchaseRequestCommand(data, comandoSc0002(
  PURCHASE_REQUEST_COMMAND.PURCHASE_REQUEST_SAVED, { request }, version,
), AGORA);
const scGravada = result => result.data.solicitacoesCompra.find(item => item.id === SC_0002_ID);

describe("RF01 • título da solicitação de compra", () => {
  it("grava o título aparado sem mudar número nem identificação", () => {
    const result = salvarSc(dadosSemSc(), requestPayload({ titulo: "   Complementos hidráulicos   " }));
    expect(result.ok).toBe(true);
    expect(scGravada(result)).toMatchObject({ id: SC_0002_ID, numero: SC_0002_NUMERO, titulo: SC_0002_TITULO });
  });

  it("recusa título com mais de 120 caracteres ou que não é texto", () => {
    expect(salvarSc(dadosSemSc(), requestPayload({ titulo: "x".repeat(121) }))).toMatchObject({ ok: false, reason: ERRO_TITULO });
    expect(salvarSc(dadosSemSc(), requestPayload({ titulo: 12345 }))).toMatchObject({ ok: false, reason: ERRO_TITULO });
  });

  it("comando antigo sem título preserva o título existente na edição", () => {
    const criada = salvarSc(dadosSemSc(), requestPayload({ titulo: SC_0002_TITULO }));
    const { titulo, ...semTitulo } = requestPayload({ observacao: "Entregar pela manhã" });
    const editada = salvarSc(criada.data, semTitulo, 1);
    expect(editada.ok).toBe(true);
    expect(scGravada(editada)).toMatchObject({ titulo: SC_0002_TITULO, observacao: "Entregar pela manhã", version: 2 });
  });

  it("título vazio explícito é respeitado", () => {
    const criada = salvarSc(dadosSemSc(), requestPayload({ titulo: SC_0002_TITULO }));
    const editada = salvarSc(criada.data, requestPayload({ titulo: "" }), 1);
    expect(editada.ok).toBe(true);
    expect(scGravada(editada).titulo).toBe("");
  });

  it("trocar só o título não reinicia a aprovação", () => {
    const criada = salvarSc(dadosSemSc(), requestPayload({ titulo: SC_0002_TITULO }));
    const aprovacao = scGravada(criada).aprovacaoInstanciaId;
    const editada = salvarSc(criada.data, requestPayload({ titulo: "Hidráulica do bloco B" }), 1);
    expect(editada.ok).toBe(true);
    expect(scGravada(editada)).toMatchObject({ titulo: "Hidráulica do bloco B", aprovacaoInstanciaId: aprovacao });
    expect(editada.data.instanciasAprovacao).toHaveLength(criada.data.instanciasAprovacao.length);
    expect(editada.data.instanciasAprovacao.every(item => item.status !== "substituida")).toBe(true);
  });
});

const pedidoDireto = (extra = {}) => ({
  id: "p-direto", numero: "PC-0100", obraId: OBRA_ID, fornecedorId: fornecedorId(0), data: DATA, previsao: "",
  status: "enviado", origemPagamento: "empresa", solicitacaoId: SC_0002_ID, cotacaoId: "",
  itens: [{ id: "pi-1", materialId: materialId(0), qtd: 2, precoUnit: 10, solicitacaoItemId: "si-0" }],
  ...extra,
});
const salvarPc = (data, order, version = 0, extra = {}) => applyPurchaseOrderCommand(data, comandoSc0002(
  PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED, { order, ...extra }, version,
), AGORA);
const pc = (result, id) => result.data.pedidos.find(item => item.id === id);

describe("RF01 • título do pedido de compra", () => {
  it("PC direto sem título herda o título da SC", () => {
    const result = salvarPc(baseSc0002(), pedidoDireto());
    expect(result.ok).toBe(true);
    expect(pc(result, "p-direto").titulo).toBe(SC_0002_TITULO);
  });

  it("PC direto aceita título próprio aparado e título vazio explícito", () => {
    const proprio = salvarPc(baseSc0002(), pedidoDireto({ titulo: "  Conexões urgentes  " }));
    expect(pc(proprio, "p-direto").titulo).toBe("Conexões urgentes");
    const vazio = salvarPc(baseSc0002(), pedidoDireto({ titulo: "" }));
    expect(pc(vazio, "p-direto").titulo).toBe("");
  });

  it("PC recusa título inválido com a mensagem do contrato", () => {
    expect(salvarPc(baseSc0002(), pedidoDireto({ titulo: "y".repeat(121) }))).toMatchObject({ ok: false, reason: ERRO_TITULO });
  });

  it("editar o PC sem título preserva o atual, e editar o título não renomeia a SC", () => {
    const criado = salvarPc(baseSc0002(), pedidoDireto({ titulo: "Primeiro lote" }));
    const { titulo, ...semTitulo } = pedidoDireto();
    const preservado = salvarPc(criado.data, semTitulo, 1, { adjustmentReason: "Ajuste de previsão" });
    expect(preservado.ok).toBe(true);
    expect(pc(preservado, "p-direto").titulo).toBe("Primeiro lote");
    const renomeado = salvarPc(preservado.data, pedidoDireto({ titulo: "Lote revisado" }), 2, { adjustmentReason: "Novo título" });
    expect(renomeado.ok).toBe(true);
    expect(pc(renomeado, "p-direto").titulo).toBe("Lote revisado");
    expect(renomeado.data.solicitacoesCompra.find(item => item.id === SC_0002_ID).titulo).toBe(SC_0002_TITULO);
  });

  it("os 5 PCs gerados pelo mapa herdam o título da SC e editar um não renomeia os outros", () => {
    const salva = applyPurchaseOrderCommand(baseSc0002(), comandoSc0002(
      PURCHASE_ORDER_COMMAND.QUOTATION_SAVED, { quote: cotacaoSc0002() },
    ), AGORA);
    expect(salva.ok).toBe(true);
    const decidida = applyPurchaseOrderCommand(salva.data, comandoSc0002(
      PURCHASE_ORDER_COMMAND.QUOTE_MAP_DECIDED,
      { quoteId: "c-2", choices: sugestaoDeEscolhas(salva.data.cotacoes[0]), orders: ordensSc0002(), date: DATA }, 1,
    ), AGORA);
    expect(decidida.ok).toBe(true);
    expect(decidida.data.pedidos).toHaveLength(5);
    expect(decidida.data.pedidos.map(item => item.titulo)).toEqual(Array(5).fill(SC_0002_TITULO));

    const primeiro = decidida.data.pedidos[0];
    const editado = applyPurchaseOrderCommand(decidida.data, comandoSc0002(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,
      { order: { ...primeiro, titulo: "Conexões do fornecedor 0" }, adjustmentReason: "Título próprio" }, primeiro.version,
    ), DEPOIS);
    expect(editado.ok).toBe(true);
    expect(editado.data.pedidos.map(item => item.titulo)).toEqual(["Conexões do fornecedor 0", ...Array(4).fill(SC_0002_TITULO)]);
    expect(editado.data.solicitacoesCompra[0].titulo).toBe(SC_0002_TITULO);
  });

  it("PC gerado por cotação de um item (legado) herda o título da SC", () => {
    const data = baseSc0002();
    data.cotacoes = [{
      id: "c-legado", obraId: OBRA_ID, solicitacaoId: SC_0002_ID, materialId: materialId(0), qtd: 2, status: "aberta", version: 1,
      unidadeRef: "UN", propostas: [{ id: "pr-a", fornecedorId: fornecedorId(0), precoUnit: 10 }, { id: "pr-b", fornecedorId: fornecedorId(1), precoUnit: 12 }],
    }];
    const result = applyPurchaseOrderCommand(data, comandoSc0002(
      PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_CREATED_FROM_QUOTE,
      { quoteId: "c-legado", proposalId: "pr-a", orderId: "p-legado", itemId: "pi-legado", number: "PC-0200", date: DATA },
    ), AGORA);
    expect(result.ok).toBe(true);
    expect(pc(result, "p-legado").titulo).toBe(SC_0002_TITULO);
  });

  it("SC sem título não inventa título gravado no PC", () => {
    const data = baseSc0002();
    delete data.solicitacoesCompra[0].titulo;
    const result = salvarPc(data, pedidoDireto());
    expect(result.ok).toBe(true);
    expect(pc(result, "p-direto").titulo ?? "").toBe("");
  });
});
