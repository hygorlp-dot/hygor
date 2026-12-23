// CMP-VOBI • integridade da cotação: preço, marca e resposta pertencem ao
// fornecedor que os deu. Casos reproduzidos na revisão do DRE.
import { describe, expect, it } from "vitest";
import { applyPurchaseOrderCommand, PURCHASE_ORDER_COMMAND } from "./purchase-order-commands.js";
import { applyPurchaseCancellationCommand, PURCHASE_CANCELLATION_COMMAND } from "./purchase-cancellation-command.js";
import { mapaGerencialCompras } from "./calculations.js";
import { avaliarEscolhasCotacao, mapaDaCotacao, propostasComOferta, resumoDaCotacao, sugestaoDeEscolhas } from "./quote-map.js";
import { quotePriceReferences } from "./quote-review.js";
import { definirPreco, bloqueioRemocao } from "./quote-participants.js";
import { issueQuoteLink, publicQuoteView, quoteLinkAccess, quoteLinkKey, verifyQuoteLink } from "../../../server/supplier-quote-link.js";
import { quoteResponseScope, reviewSupplierResponse, storeSupplierResponse } from "./supplier-quote-response.js";

const AGORA = "2026-12-22T09:00:00.000Z";
const ZERO = { frete: 0, desconto: 0, impostos: 0, despesas: 0 };
const base = () => ({
  obras: [{ id: "o-1" }],
  fornecedores: ["f-1", "f-2", "f-3"].map(id => ({ id, nome: `Fornecedor ${id}`, ativo: true })),
  materiais: ["m-a", "m-b"].map(id => ({ id, descricao: id, unidade: "UN" })),
  solicitacoesCompra: [], cotacoes: [], pedidos: [], fechamentosFinanceiros: [],
});
const cotacao = (propostas, extra = {}) => ({
  id: "c-1", obraId: "o-1", data: "2026-12-22",
  itens: [{ id: "a", materialId: "m-a", qtd: 2, unidadeRef: "UN" }, { id: "b", materialId: "m-b", qtd: 1, unidadeRef: "UN" }],
  propostas, ...extra,
});
const p1 = (extra = {}) => ({ id: "pr-1", fornecedorId: "f-1", precos: { a: 10, b: 20 }, ...extra });
const p2 = (extra = {}) => ({ id: "pr-2", fornecedorId: "f-2", precos: { a: 11, b: 21 }, ...extra });
let sequencia = 0;
const salvar = (data, quote) => applyPurchaseOrderCommand(data, {
  type: PURCHASE_ORDER_COMMAND.QUOTATION_SAVED, payload: { quote }, expectedVersion: data.cotacoes[0]?.version || 0,
  actorId: "u-1", actorName: "Compras", actorRole: "compras", idempotencyKey: `integridade-cotacao-${++sequencia}`,
}, AGORA);
const gravada = result => result.data.cotacoes[0];
const salvarOk = (data, quote) => {
  const result = salvar(data, quote);
  expect(result.reason).toBeUndefined();
  expect(result.ok).toBe(true);
  return result;
};
// Muda a cotação gravada para simular histórico que só outros comandos criam.
const comHistorico = (data, patch) => ({ ...data, cotacoes: [{ ...data.cotacoes[0], ...patch }] });

// Fornecedor da pr-1 responde pelo link e Compras aceita.
const responder = (data, precos, responseId = "r-1", custoFinal = ZERO, aceita = true, extra = {}) => {
  const recebida = storeSupplierResponse(data, {
    quoteId: "c-1", proposalId: "pr-1", responseId, scope: quoteResponseScope(data.cotacoes[0]),
    body: { nome: "Vendedora", condicoesPagamento: "30 dias", prazoDias: 4, precos, custoFinal, ...extra },
  }, AGORA);
  expect(recebida.ok).toBe(true);
  const result = reviewSupplierResponse(recebida.data, {
    actorId: "u-1", actorRole: "compras", actorName: "Compras", expectedVersion: recebida.data.cotacoes[0].version,
    payload: { quoteId: "c-1", responseId, decision: "aceita", reason: "Conferido" },
  }, AGORA);
  expect(result.ok).toBe(aceita);
  return result;
};

describe("participação salva não troca de fornecedor", () => {
  const vazia = { id: "pr-1", fornecedorId: "f-1", precos: {} };
  const trocar = (data, patch = {}) => {
    const quote = data.cotacoes[0];
    const participantes = [...quote.propostas, ...(quote.convidados || [])];
    return salvar(data, { ...quote, propostas: participantes.map(p => (p.id === "pr-1" ? { ...p, fornecedorId: "f-3", ...patch } : p)) });
  };

  it.each([
    ["mantendo o preço", {}],
    ["limpando o preço no mesmo salvamento", { precos: {} }],
  ])("recusa a troca %s", (_nome, patch) => {
    const result = trocar(salvarOk(base(), cotacao([p1(), p2()])).data, patch);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/Fornecedor f-1.*Adicionar fornecedor/);
  });

  it("recusa a troca de quem só tem marca de indisponível", () => {
    const data = salvarOk(base(), cotacao([vazia, p2()], { indisponiveis: { "pr-1": { a: {} } } })).data;
    expect(trocar(data).reason).toMatch(/Adicionar fornecedor/);
    // Tirar a marca junto com a troca também não transfere a participação.
    const semMarca = { ...data.cotacoes[0], indisponiveis: {}, propostas: data.cotacoes[0].propostas.map(p => (p.id === "pr-1" ? { ...p, fornecedorId: "f-3" } : p)) };
    expect(salvar(data, semMarca).ok).toBe(false);
  });

  it.each([
    ["documento", { convidados: [{ id: "pr-1", fornecedorId: "f-1", documentos: [{ id: "d-1" }] }] }],
    ["resposta", { respostasFornecedor: [{ id: "r-1", proposalId: "pr-1", fornecedorId: "f-1", status: "rejeitada" }] }],
    ["envio", { enviosFornecedor: [{ id: "e-1", proposalId: "pr-1", status: "enviado" }] }],
    ["decisão", { decisoes: { a: { propostaId: "pr-1", pedidoId: "pc-1" } } }],
  ])("recusa a troca de convidado que já tem %s", (_nome, patch) => {
    const data = comHistorico(salvarOk(base(), cotacao([vazia, p2()])).data, patch);
    expect(trocar(data).reason).toMatch(/Adicionar fornecedor/);
  });

  it("convidado vazio pode trocar", () => {
    const result = trocar(salvarOk(base(), cotacao([vazia, p2()])).data);
    expect(result.ok).toBe(true);
    expect(gravada(result).convidados).toEqual([{ id: "pr-1", fornecedorId: "f-3" }]);
  });

  it("vale também para a cotação antiga de um item", () => {
    const antiga = {
      id: "c-1", obraId: "o-1", materialId: "m-a", qtd: 2, unidadeRef: "UN",
      propostas: [{ id: "pr-1", fornecedorId: "f-1", precoUnit: 10 }, { id: "pr-2", fornecedorId: "f-2", precoUnit: 12 }],
    };
    const result = trocar(salvarOk(base(), antiga).data);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/Adicionar fornecedor/);
  });
});

describe("resposta do portal aceita por Compras", () => {
  const proposta = result => gravada(result).propostas.find(p => p.id === "pr-1");

  it("item em branco preserva o preço anterior e os respondidos são atualizados", () => {
    const result = responder(salvarOk(base(), cotacao([p1(), p2()])).data, { a: 9, b: "" });
    expect(proposta(result).precos).toEqual({ a: 9, b: 20 });
    // 2 × 9 respondidos; com o preço anterior de b o mapa passa a 38.
    expect(result.summary).toMatchObject({ itensComPrecoAnterior: ["b"], totalRespondido: 18, totalNoMapa: 38 });
    expect(result.summary.itensMantidosIndisponiveis).toEqual([]);
  });

  it("zero declarado tira o preço anterior e vira marca do fornecedor", () => {
    const result = responder(salvarOk(base(), cotacao([p1(), p2()])).data, { a: 9, b: 0 });
    expect(proposta(result).precos).toEqual({ a: 9 });
    expect(gravada(result).indisponiveis["pr-1"].b).toMatchObject({ origem: "fornecedor", respostaFornecedorId: "r-1" });
  });

  it("marca feita por Compras prevalece, é informada e a resposta fica no histórico", () => {
    const data = salvarOk(base(), cotacao([p1({ precos: { a: 10 } }), p2()], { indisponiveis: { "pr-1": { b: { motivo: "Marca reprovada" } } } })).data;
    const result = responder(data, { a: 9, b: 5 });
    expect(proposta(result).precos).toEqual({ a: 9 });
    expect(gravada(result).indisponiveis["pr-1"].b).toMatchObject({ origem: "compras", motivo: "Marca reprovada" });
    expect(result.summary.itensMantidosIndisponiveis).toEqual(["b"]);
    expect(gravada(result).respostasFornecedor[0].offer.precos).toEqual({ a: 9, b: 5 });
    // A cotação resultante continua salvável: nenhuma célula com preço e marca.
    expect(salvar(result.data, gravada(result)).ok).toBe(true);
  });

  it("marca do próprio fornecedor acompanha a resposta nova dele", () => {
    const recusa = responder(salvarOk(base(), cotacao([p1(), p2()])).data, { a: 9, b: 0 });
    const denovo = responder(recusa.data, { a: 9, b: 0 }, "r-2");
    expect(gravada(denovo).indisponiveis["pr-1"].b.respostaFornecedorId).toBe("r-2");
    const oferta = responder(denovo.data, { a: 9, b: 7 }, "r-3");
    expect(proposta(oferta).precos).toEqual({ a: 9, b: 7 });
    expect(gravada(oferta).indisponiveis?.["pr-1"]).toBeUndefined();
    expect(oferta.summary.itensMantidosIndisponiveis).toEqual([]);
  });
});

describe("desfazer todas as marcas não apaga a proposta", () => {
  const recusou = extra => salvarOk(base(), cotacao([{ id: "pr-1", fornecedorId: "f-1", precos: {}, ...extra }, p2()],
    { indisponiveis: { "pr-1": { a: {}, b: {} } } })).data;
  const desfazer = data => gravada(salvarOk(data, { ...data.cotacoes[0], indisponiveis: {} }));

  it.each([
    ["documentos", { documentos: [{ id: "d-1", nome: "proposta.pdf" }] }],
    ["observação", { obs: "Entrega só pela manhã" }],
    ["prazo", { prazoDias: 7 }],
    ["custos", { custoFinal: { frete: 150, desconto: "", impostos: "", despesas: "" } }],
    ["condições", { condicoesPagamento: "28 dias" }],
  ])("mantém como proposta quem tem %s", (_nome, extra) => {
    const quote = desfazer(recusou(extra));
    expect(quote.convidados).toEqual([]);
    expect(quote.propostas.find(p => p.id === "pr-1")).toMatchObject(extra);
    expect(quote).not.toHaveProperty("indisponiveis");
  });

  it("sem nenhum desses dados volta a convidado", () => {
    const quote = desfazer(recusou({ prazoDias: "", obs: "", documentos: [], custoFinal: { frete: "", desconto: "", impostos: "", despesas: "" } }));
    expect(quote.propostas.map(p => p.id)).toEqual(["pr-2"]);
    expect(quote.convidados).toEqual([{ id: "pr-1", fornecedorId: "f-1" }]);
  });
});

describe("indicadores e destaque só com oferta apta", () => {
  const recusaTotal = { indisponiveis: { "pr-3": { a: {}, b: {} } } };
  const p3 = { id: "pr-3", fornecedorId: "f-3", precos: { a: 1, b: 1 } };

  it("recusa total, resposta em revisão e proposta sem preço não contam em 'Propostas por cotação'", () => {
    const quote = cotacao([p1(), p2(), p3], { status: "aberta", ...recusaTotal });
    expect(propostasComOferta(quote).map(p => p.id)).toEqual(["pr-1", "pr-2"]);
    const mapa = mapaGerencialCompras({ cotacoes: [quote] }, ["o-1"], "2026-12-22");
    expect(mapa.concorrencia).toBe(2);
    expect(mapa.cotacoesCompetitivas).toEqual([]);
    expect(propostasComOferta({ ...quote, respostasFornecedor: [{ proposalId: "pr-2", status: "pendente" }] }).map(p => p.id)).toEqual(["pr-1"]);
    expect(propostasComOferta(cotacao([p1(), p2({ precos: {} })])).map(p => p.id)).toEqual(["pr-1"]);
  });

  it("cotação antiga de um item continua contando pelo preço unitário", () => {
    const antiga = { id: "c-0", obraId: "o-1", materialId: "m-a", qtd: 2, propostas: [{ id: "x", precoUnit: 10 }, { id: "y", precoUnit: 0 }, { id: "z", precoUnit: 12 }] };
    expect(mapaGerencialCompras({ cotacoes: [antiga] }, ["o-1"], "2026-12-22").concorrencia).toBe(2);
  });

  it("menor total não vai para proposta com custo final incompleto", () => {
    const completa = p2({ custoFinal: { ...ZERO, frete: 5 } });
    const menor = propostas => mapaDaCotacao(cotacao(propostas)).menorTotalCompletoPropostaId;
    expect(menor([p1({ custoFinal: { ...ZERO, frete: "" } }), completa])).toBe("pr-2");
    // Sem o campo, os encargos também não foram informados.
    expect(menor([p1(), completa])).toBe("pr-2");
    expect(menor([p1({ custoFinal: ZERO }), completa])).toBe("pr-1");
    // Cotação antiga, sem custo final em nenhuma proposta: como sempre foi.
    expect(menor([p1(), p2()])).toBe("pr-1");
  });
});

describe("resumo sem nenhuma oferta", () => {
  it("diz que nenhum item tem oferta e que a cotação continua aberta", () => {
    const recusada = cotacao([p1({ precos: {} }), p2({ precos: {} })], { status: "aberta", indisponiveis: { "pr-1": { a: {}, b: {} }, "pr-2": { a: {}, b: {} } } });
    expect(resumoDaCotacao(recusada)).toEqual(["Nenhum dos 2 itens a decidir tem oferta. A cotação continua aberta."]);
    const convidados = cotacao([], { status: "aberta", convidados: [{ id: "pr-1", fornecedorId: "f-1" }] });
    expect(resumoDaCotacao(convidados)).toHaveLength(1);
    const umItem = { ...recusada, decisoes: { a: { propostaId: "pr-1", pedidoId: "pc-1" } } };
    expect(resumoDaCotacao(umItem)).toEqual(["O item a decidir não tem oferta. A cotação continua aberta."]);
  });

  it("cotação encerrada não é anunciada como aberta", () => {
    expect(resumoDaCotacao(cotacao([p1({ precos: {} })], { status: "cancelada" }))).toEqual([]);
  });
});

describe("cotação antiga de um item só", () => {
  const antiga = extra => ({
    id: "c-1", obraId: "o-1", materialId: "m-a", qtd: 2, unidadeRef: "UN",
    propostas: [{ id: "pr-1", fornecedorId: "f-1", precoUnit: 10 }, { id: "pr-2", fornecedorId: "f-2", precoUnit: 12 }], ...extra,
  });
  it("recusa a marca de indisponível com mensagem explícita", () => {
    const result = salvar(base(), antiga({ indisponiveis: { "pr-1": { __item: { motivo: "Sem estoque" } } } }));
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/formato antigo.*indisponível/);
  });
  it("sem marca continua salvando", () => {
    expect(salvar(base(), antiga({ indisponiveis: {} })).ok).toBe(true);
    expect(salvar(base(), antiga({ indisponiveis: { "pr-1": {} } })).ok).toBe(true);
  });
});

describe("resposta do portal com desconto e item mantido como indisponível", () => {
  const comMarca = () => salvarOk(base(), cotacao([p1({ precos: { b: 20 } }), p2()], { indisponiveis: { "pr-1": { a: {} } } })).data;
  const aceitar = desconto => {
    const data = comMarca();
    const recebida = storeSupplierResponse(data, {
      quoteId: "c-1", proposalId: "pr-1", responseId: "r-1", scope: quoteResponseScope(data.cotacoes[0]),
      body: { nome: "Vendedora", condicoesPagamento: "30 dias", prazoDias: 4, precos: { a: 50, b: 10 }, custoFinal: { ...ZERO, desconto } },
    }, AGORA);
    return reviewSupplierResponse(recebida.data, {
      actorId: "u-1", actorRole: "compras", actorName: "Compras", expectedVersion: recebida.data.cotacoes[0].version,
      payload: { quoteId: "c-1", responseId: "r-1", decision: "aceita", reason: "Conferido" },
    }, AGORA);
  };
  it("informa o total respondido e o total que ficou no mapa", () => {
    expect(aceitar(5).summary).toMatchObject({ itensMantidosIndisponiveis: ["a"], totalRespondido: 105, totalNoMapa: 5 });
  });
  it("recusa a aceitação quando o desconto deixa a proposta sem valor", () => {
    const result = aceitar(50);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/desconto da resposta deixa a proposta sem valor/);
  });
});

describe("item da cotação que troca de material", () => {
  const trocarMaterial = (data, extra = {}) => {
    const quote = data.cotacoes[0];
    return salvar(data, { ...quote, propostas: [...quote.propostas, ...quote.convidados], itens: quote.itens.map(i => (i.id === "a" ? { ...i, materialId: "m-b" } : i)), ...extra });
  };
  it("não herda o preço do material anterior", () => {
    expect(trocarMaterial(salvarOk(base(), cotacao([p1(), p2()])).data).reason).toMatch(/trocou de material/);
  });
  it("não herda a marca de indisponível", () => {
    const data = salvarOk(base(), cotacao([p1({ precos: { b: 20 } }), p2({ precos: { b: 21 } })], { indisponiveis: { "pr-1": { a: {} } } })).data;
    expect(trocarMaterial(data).reason).toMatch(/trocou de material/);
  });
  it("sem preço nem marca, a troca continua permitida", () => {
    const data = salvarOk(base(), cotacao([p1({ precos: { b: 20 } }), p2({ precos: { b: 21 } })])).data;
    expect(trocarMaterial(data).ok).toBe(true);
  });
});

describe("condições do fornecedor ainda sem preço", () => {
  const condicoes = { precos: {}, prazoDias: 4, obs: "Entrega na obra", condicoesPagamento: "30 dias", documentos: [{ id: "d-1", nome: "Proposta" }], custoFinal: { ...ZERO, frete: 50 } };
  it("ficam gravadas no convidado", () => {
    expect(gravada(salvarOk(base(), cotacao([p1(condicoes), p2()]))).convidados[0]).toMatchObject({ id: "pr-1", prazoDias: 4, obs: "Entrega na obra", condicoesPagamento: "30 dias", documentos: [{ id: "d-1" }], custoFinal: { frete: 50 } });
  });
  it("não passam para outro fornecedor em dois salvamentos", () => {
    const comPreco = salvarOk(base(), cotacao([p1({ ...condicoes, precos: { a: 10 }, documentos: [] }), p2()])).data;
    const quote = comPreco.cotacoes[0];
    const semPreco = salvarOk(comPreco, { ...quote, propostas: quote.propostas.map(p => (p.id === "pr-1" ? { ...p, precos: {} } : p)) }).data;
    const atual = semPreco.cotacoes[0];
    const troca = salvar(semPreco, { ...atual, propostas: [...atual.propostas, ...atual.convidados].map(p => (p.id === "pr-1" ? { ...p, fornecedorId: "f-3" } : p)) });
    expect(troca.reason).toMatch(/Adicionar fornecedor/);
  });
});

describe("documento do fornecedor ainda sem preço", () => {
  const doc = (extra = {}) => ({ id: "d-1", nome: "proposta.pdf", legenda: "Proposta assinada", url: "https://example.test/sigiloso.pdf", ...extra });
  const comConvidado = () => salvarOk(base(), cotacao([{ id: "pr-1", fornecedorId: "f-1", precos: {} }, p2()])).data;
  const anexar = (data, payload = {}, expectedVersion = data.cotacoes[0].version) => applyPurchaseOrderCommand(data, {
    type: PURCHASE_ORDER_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED, expectedVersion,
    payload: { quoteId: "c-1", proposalId: "pr-1", document: doc(), ...payload },
    actorId: "u-1", actorName: "Compras", actorRole: "compras", idempotencyKey: `anexo-cotacao-${++sequencia}`,
  }, AGORA);
  const anexado = () => {
    const result = anexar(comConvidado());
    expect(result.reason).toBeUndefined();
    expect(result.ok).toBe(true);
    return result.data;
  };
  // O formulário reabre convidados como colunas de `propostas`.
  const noFormulario = quote => ({ ...quote, convidados: [], propostas: [...quote.propostas, ...quote.convidados.map(c => ({ precos: {}, ...c }))] });
  const virouProposta = quote => {
    expect(quote.convidados).toEqual([]);
    expect(quote.propostas.map(p => p.id).sort()).toEqual(["pr-1", "pr-2"]);
    return quote.propostas.find(p => p.id === "pr-1");
  };

  it("entra no convidado, que segue fora do mapa, da sugestão e dos pedidos", () => {
    const antes = comConvidado(), data = anexado(), quote = data.cotacoes[0];
    expect(quote.convidados).toEqual([{ id: "pr-1", fornecedorId: "f-1", documentos: [doc()] }]);
    expect(quote.propostas).toEqual(antes.cotacoes[0].propostas);
    expect(quote.version).toBe(antes.cotacoes[0].version + 1);
    expect(mapaDaCotacao(quote)).toEqual(mapaDaCotacao(antes.cotacoes[0]));
    expect(propostasComOferta(quote).map(p => p.id)).toEqual(["pr-2"]);
    expect(sugestaoDeEscolhas(quote)).toEqual({ a: "pr-2", b: "pr-2" });
    expect(data.pedidos).toEqual([]);
    const decidir = proposta => applyPurchaseOrderCommand(data, {
      type: PURCHASE_ORDER_COMMAND.QUOTE_MAP_DECIDED, expectedVersion: quote.version, actorId: "u-1", actorName: "Compras", actorRole: "compras",
      idempotencyKey: `anexo-decide-${++sequencia}`,
      payload: { quoteId: "c-1", choices: { a: proposta }, justifications: { a: "Teste" }, date: "2026-12-22", orders: { "f-1": { orderId: "pc-1" }, "f-2": { orderId: "pc-1" } } },
    }, AGORA);
    expect(decidir("pr-1").ok).toBe(false);
    expect(decidir("pr-2").data.pedidos.map(p => p.fornecedorId)).toEqual(["f-2"]);
  });

  it.each([
    ["cotação decidida", { status: "decidida" }, {}, 0, /decidida ou cancelada/],
    ["cotação cancelada", { status: "cancelada" }, {}, 0, /decidida ou cancelada/],
    ["versão antiga", {}, {}, -1, /alterada por outra pessoa/],
    ["documento sem link", {}, { document: doc({ url: " " }) }, 0, /incompleto/],
    ["documento sem nome", {}, { document: doc({ nome: "" }) }, 0, /incompleto/],
    ["documento sem identificação", {}, { document: doc({ id: "" }) }, 0, /incompleto/],
    ["documento repetido", {}, {}, 0, /já está vinculado/],
    ["fornecedor fora da cotação", {}, { proposalId: "pr-9" }, 0, /não pertence a esta cotação/],
  ])("recusa %s", (_nome, patch, payload, desvio, motivo) => {
    const data = comHistorico(comConvidado(), { convidados: [{ id: "pr-1", fornecedorId: "f-1", documentos: [doc()] }], ...patch });
    const result = anexar(data, payload, data.cotacoes[0].version + desvio);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(motivo);
  });

  it("salvar a cotação de novo preserva o documento e o convidado não pode sair", () => {
    const data = anexado(), quote = data.cotacoes[0];
    const salva = gravada(salvarOk(data, noFormulario(quote)));
    expect(salva.convidados).toEqual([expect.objectContaining({ id: "pr-1", fornecedorId: "f-1", documentos: [doc()] })]);
    expect(salva.propostas.map(p => p.id)).toEqual(["pr-2"]);

    expect(bloqueioRemocao(quote, "pr-1")).toMatch(/documentos/);
    const semEle = { ...quote, convidados: [], propostas: [...quote.propostas, { id: "pr-3", fornecedorId: "f-3", precos: { a: 1 } }] };
    expect(salvar(data, semEle).reason).toMatch(/Fornecedor f-1.*não pode ser removido/);
  });

  it("preço digitado transforma o convidado em proposta com o documento", () => {
    const data = anexado();
    const proposta = virouProposta(gravada(salvarOk(data, definirPreco(data.cotacoes[0], "pr-1", "a", 9))));
    expect(proposta).toMatchObject({ precos: { a: 9 }, documentos: [doc()] });
  });

  it("resposta aceita pelo link soma os documentos na proposta, sem duplicar", () => {
    const resposta = { documentos: [{ nome: "Do fornecedor", url: "https://example.test/resposta.pdf" }] };
    const quote = gravada(responder(anexado(), { a: 9, b: 8 }, "r-1", ZERO, true, resposta));
    const proposta = virouProposta(quote);
    expect(proposta.precos).toEqual({ a: 9, b: 8 });
    expect(proposta.documentos.map(d => d.id)).toEqual(["d-1", "r-1-0"]);
  });

  it("o portal do fornecedor não mostra o documento anexado por Compras", () => {
    const antes = comConvidado(), data = anexado();
    const key = quoteLinkKey({ PEDIDO_ACEITE_SECRET: "s".repeat(40) }), now = Date.parse(AGORA);
    const ver = proposalId => {
      // Link emitido antes do anexo continua valendo depois dele.
      const { token } = issueQuoteLink({ key, quote: antes.cotacoes[0], proposalId, company: "a", now });
      return publicQuoteView(data, quoteLinkAccess(data, verifyQuoteLink({ key, token, company: "a", now })));
    };
    for (const [id, nome] of [["pr-1", "Fornecedor f-1"], ["pr-2", "Fornecedor f-2"]]) {
      const visao = ver(id);
      expect(visao.fornecedor).toBe(nome);
      expect(JSON.stringify(visao)).not.toMatch(/sigiloso|proposta\.pdf|Proposta assinada|documentos|d-1/);
    }
  });
});

describe("compra do saldo de uma cotação já decidida em parte", () => {
  const pedido = (id, fornecedorId) => ({ [fornecedorId]: { orderId: id, number: "" } });
  const decidir = (data, choices, orders, extra = {}) => applyPurchaseOrderCommand(data, {
    type: PURCHASE_ORDER_COMMAND.QUOTE_MAP_DECIDED, expectedVersion: data.cotacoes[0].version,
    payload: { quoteId: "c-1", choices, orders, date: "2026-12-22", justifications: { a: "Teste", b: "Teste", c: "Teste" } },
    actorId: "u-1", actorName: "Compras", actorRole: "compras", idempotencyKey: `saldo-cotacao-${++sequencia}`, ...extra,
  }, AGORA);
  const tres = extra => ({
    ...cotacao([p1({ precos: { a: 10, b: 20, c: 30 }, custoFinal: { ...ZERO, frete: 7, ...extra } }), p2({ precos: { a: 9, b: 50, c: 50 }, custoFinal: ZERO })]),
    itens: [{ id: "a", materialId: "m-a", qtd: 2, unidadeRef: "UN" }, { id: "b", materialId: "m-b", qtd: 1, unidadeRef: "UN" }, { id: "c", materialId: "m-b", qtd: 3, unidadeRef: "UN" }],
  });
  const total = order => order.itens.reduce((soma, i) => soma + Math.round(i.qtd * i.precoUnit * 100), 0);
  const codigos = result => result.summary.workflowWarnings.map(w => w.code);

  it("cobra o frete inteiro no pedido do saldo, dividido só entre os itens que faltam", () => {
    const parcial = decidir(salvarOk(base(), tres()).data, { a: "pr-2" }, pedido("pc-1", "f-2"));
    expect(parcial.ok).toBe(true);
    const quote = parcial.data.cotacoes[0];
    // Prévia: 1 × 20 + 3 × 30 + 7 de frete.
    const previa = avaliarEscolhasCotacao(quote, { b: "pr-1", c: "pr-1" });
    expect(previa.total).toBeCloseTo(117, 6);
    expect(previa.grupos[0].custoFinal.frete).toBe(7);
    expect(previa.grupos[0].custoDoSaldo).toBe(true);
    expect(sugestaoDeEscolhas(quote)).toEqual({ b: "pr-1", c: "pr-1" });
    const saldo = decidir(parcial.data, { b: "pr-1", c: "pr-1" }, pedido("pc-2", "f-1"));
    expect(saldo.ok).toBe(true);
    expect(total(saldo.data.pedidos.find(p => p.id === "pc-2"))).toBe(11700);
    expect(total(saldo.data.pedidos.find(p => p.id === "pc-1"))).toBe(1800);
    expect(saldo.data.cotacoes[0].status).toBe("decidida");
  });

  it("cobra o frete de novo quando o mesmo fornecedor já tem pedido com frete", () => {
    const so = tres();
    so.propostas[0].precos = { a: 8 };
    const primeiro = decidir(salvarOk(base(), so).data, { a: "pr-1" }, pedido("pc-1", "f-1"));
    expect(total(primeiro.data.pedidos[0])).toBe(2300);
    const aberta = primeiro.data.cotacoes[0];
    const comPrecos = salvarOk(primeiro.data, { ...aberta, propostas: aberta.propostas.map(p => (p.id === "pr-1" ? { ...p, precos: { a: 8, b: 20, c: 30 } } : p)) });
    const saldo = decidir(comPrecos.data, { b: "pr-1", c: "pr-1" }, pedido("pc-2", "f-1"));
    expect(total(saldo.data.pedidos.find(p => p.id === "pc-2"))).toBe(11700);
    expect(total(saldo.data.pedidos.find(p => p.id === "pc-1"))).toBe(2300);
  });

  it("não divide o frete: a decisão leva todos os itens pendentes da proposta", () => {
    const parcial = decidir(salvarOk(base(), tres()).data, { a: "pr-2" }, pedido("pc-1", "f-2")).data;
    expect(decidir(parcial, { b: "pr-1" }, pedido("pc-2", "f-1")).reason).toMatch(/integralmente/);
  });

  it("no saldo, desconto, impostos e despesas entram na proporção dos itens e o frete, inteiro", () => {
    // Cesta 20+20+90=130; saldo 20+90=110. Desconto 13 → 11; impostos 26 → 22; despesas 6,50 → 5,50.
    const parcial = decidir(salvarOk(base(), tres({ desconto: 13, impostos: 26, despesas: 6.5 })).data, { a: "pr-2" }, pedido("pc-1", "f-2")).data;
    const previa = avaliarEscolhasCotacao(parcial.cotacoes[0], { b: "pr-1", c: "pr-1" });
    expect(previa.total).toBe(133.5);
    const saldo = decidir(parcial, { b: "pr-1", c: "pr-1" }, pedido("pc-2", "f-1"));
    expect(saldo.ok).toBe(true);
    const order = saldo.data.pedidos.find(p => p.id === "pc-2");
    expect(total(order)).toBe(13350);
    expect(order.custoFinal).toEqual({ frete: 7, desconto: 11, impostos: 22, despesas: 5.5 });
    // A proposta do fornecedor continua como foi enviada.
    expect(saldo.data.cotacoes[0].propostas[0].custoFinal.desconto).toBe(13);
  });

  it("preço novo do mesmo fornecedor não repete desconto, impostos nem despesas já levados", () => {
    const so = tres({ desconto: 5, impostos: 4, despesas: 3 });
    so.propostas[0].precos = { a: 8 };
    const levarSaldo = primeiro => {
      const aberta = primeiro.cotacoes[0];
      const comPrecos = salvarOk(primeiro, { ...aberta, propostas: aberta.propostas.map(p => (p.id === "pr-1" ? { ...p, precos: { a: 8, b: 20, c: 30 } } : p)) });
      return decidir(comPrecos.data, { b: "pr-1", c: "pr-1" }, pedido("pc-2", "f-1")).data.pedidos.find(p => p.id === "pc-2");
    };
    const primeiro = decidir(salvarOk(base(), so).data, { a: "pr-1" }, pedido("pc-1", "f-1")).data;
    expect(total(primeiro.pedidos[0])).toBe(2500); // 16 + 7 - 5 + 4 + 3
    const saldo = levarSaldo(primeiro);
    expect(saldo.custoFinal).toEqual({ frete: 7, desconto: 0, impostos: 0, despesas: 0 });
    expect(total(saldo)).toBe(11700);
    // Decisão gravada antes desta versão não tem a parcela.
    const antiga = structuredClone(primeiro);
    delete antiga.cotacoes[0].decisoes.a.custoFinal;
    expect(levarSaldo(antiga).custoFinal.desconto).toBe(0);
  });

  it("cancelar o primeiro pedido e decidir de novo devolve o mesmo valor", () => {
    const so = tres({ desconto: 5, impostos: 4, despesas: 3 });
    so.propostas[0].precos = { a: 8 };
    const primeiro = decidir(salvarOk(base(), so).data, { a: "pr-1" }, pedido("pc-1", "f-1")).data;
    const aberta = primeiro.cotacoes[0];
    const comPrecos = salvarOk(primeiro, { ...aberta, propostas: aberta.propostas.map(p => (p.id === "pr-1" ? { ...p, precos: { a: 8, b: 20, c: 30 } } : p)) }).data;
    const saldo = decidir(comPrecos, { b: "pr-1", c: "pr-1" }, pedido("pc-2", "f-1")).data;
    const quote = structuredClone(saldo.cotacoes[0]);
    delete quote.decisoes.a;
    const refeita = avaliarEscolhasCotacao(quote, { a: "pr-1" });
    expect(refeita.total).toBe(25);
    expect(refeita.grupos[0].custoFinal).toEqual({ frete: 7, desconto: 5, impostos: 4, despesas: 3 });
  });

  it("a prévia usa os centavos do pedido, sem e com adicionais", () => {
    const quebrada = cotacao([p1({ precos: { a: 1.005, b: 3.333 } }), p2({ precos: { a: 1.111, b: 9 } })]);
    quebrada.itens = quebrada.itens.map(item => ({ ...item, qtd: 1.337 }));
    for (const custoFinal of [undefined, { ...ZERO, frete: 1.99 }]) {
      const quote = { ...quebrada, propostas: quebrada.propostas.map(p => ({ ...p, custoFinal })) };
      const result = decidir(salvarOk(base(), quote).data, { a: "pr-1", b: "pr-1" }, pedido("pc-1", "f-1"));
      expect(result.ok).toBe(true);
      expect(Math.round(avaliarEscolhasCotacao(quote, { a: "pr-1", b: "pr-1" }).total * 1e6)).toBe(total(result.data.pedidos[0]) * 1e4);
    }
  });

  it("sugere comprar tudo de um fornecedor quando sai mais barato que dividir", () => {
    // pr-1 vence só "a", mas inteira custa 2×10 + 30 + 5 = 55; pr-2 inteira custa 2×40 + 20 = 100.
    const quote = cotacao([p1({ precos: { a: 10, b: 30 }, custoFinal: { ...ZERO, frete: 5 } }), p2({ precos: { a: 40, b: 20 }, custoFinal: ZERO })]);
    expect(sugestaoDeEscolhas(quote)).toEqual({ a: "pr-1", b: "pr-1" });
    expect(avaliarEscolhasCotacao(quote, sugestaoDeEscolhas(quote)).total).toBe(55);
    expect(resumoDaCotacao(quote, id => id).join(" ")).toMatch(/Comprar tudo de f-1 custa R\$\s[\d.,]+\d\./);
  });

  it("compara a compra inteira mesmo quando um item fica sem fornecedor na combinação", () => {
    // Sem dividir pr-1 (a, c) nem pr-3 (a, b), sobra pr-2 (a, b) por 180 e "c" sem oferta; pr-3 leva a e b por 65.
    const quote = tres();
    quote.propostas = [
      p1({ precos: { a: 1, c: 9 }, custoFinal: { ...ZERO, frete: 100 } }),
      p2({ precos: { a: 40, b: 10 }, custoFinal: ZERO }),
      { ...p2(), id: "pr-3", fornecedorId: "f-3", precos: { a: 10, b: 20 }, custoFinal: { ...ZERO, frete: 5 } },
    ];
    const sugestao = sugestaoDeEscolhas(quote), avaliacao = avaliarEscolhasCotacao(quote, sugestao);
    expect(avaliacao.erro).toBeUndefined();
    for (const { id } of quote.propostas) {
      const inteira = avaliarEscolhasCotacao(quote, Object.fromEntries(Object.keys(sugestao).map(item => [item, id])));
      if (!inteira.erro) expect(avaliacao.total).toBeLessThanOrEqual(inteira.total);
    }
  });

  it("o resumo só anuncia divisão que a decisão aceita", () => {
    // pr-1 vence só o item "a", mas o frete dela não se divide: a sugestão é tudo de pr-2.
    const quote = cotacao([p1({ precos: { a: 1, b: 90 }, custoFinal: { ...ZERO, frete: 1 } }), p2({ custoFinal: ZERO })]);
    const frases = resumoDaCotacao(quote, id => id).join(" ");
    const sugerido = avaliarEscolhasCotacao(quote, sugestaoDeEscolhas(quote));
    expect(sugerido.erro).toBeUndefined();
    expect(frases).not.toMatch(/Dividir/);
    expect(frases).toMatch(/Comprar tudo de f-2 custa R\$\s[\d.,]+\d\./);
  });

  it("a sugestão nunca divide uma proposta com frete, na primeira decisão nem no saldo", () => {
    const divide = tres();
    divide.propostas[1].precos.c = 30;
    const parcial = decidir(salvarOk(base(), divide).data, { a: "pr-2" }, pedido("pc-1", "f-2")).data.cotacoes[0];
    // Tudo de pr-1: 20 + 90 + 7 = 117; tudo de pr-2: 140. Dividir (b de pr-1, c de pr-2) não vale.
    expect(sugestaoDeEscolhas(parcial)).toEqual({ b: "pr-1", c: "pr-1" });
    const inicial = { ...cotacao([p1({ precos: { a: 1, b: 90 }, custoFinal: { ...ZERO, frete: 1 } }), p2({ custoFinal: ZERO })]) };
    expect(sugestaoDeEscolhas(inicial)).toEqual({ a: "pr-2", b: "pr-2" });
    expect(avaliarEscolhasCotacao(inicial, sugestaoDeEscolhas(inicial)).erro).toBeUndefined();
  });

  it("depois do saldo, o mapa mostra o preço que foi para o pedido", () => {
    const parcial = decidir(salvarOk(base(), tres()).data, { a: "pr-2" }, pedido("pc-1", "f-2")).data;
    const depois = decidir(parcial, { b: "pr-1", c: "pr-1" }, pedido("pc-2", "f-1")).data;
    const { cotacoes: [quote], pedidos } = depois;
    for (const item of pedidos.find(p => p.id === "pc-2").itens) {
      const linha = mapaDaCotacao(quote).linhas.find(l => l.item.id === item.cotacaoItemId);
      expect(linha.ofertas.find(o => o.proposta.id === "pr-1").precoUnit).toBe(item.precoUnit);
      const historico = quotePriceReferences(depois, quote).find(r => r.item.id === item.cotacaoItemId);
      expect(historico.offers.find(o => o.proposalId === "pr-1").price).toBe(item.precoUnit);
    }
  });

  it("cancelar o pedido do saldo e decidir de novo cobra um frete só nos pedidos vivos", () => {
    const parcial = decidir(salvarOk(base(), tres()).data, { a: "pr-2" }, pedido("pc-1", "f-2")).data;
    const saldo = decidir(parcial, { b: "pr-1", c: "pr-1" }, pedido("pc-2", "f-1")).data;
    const cancelado = applyPurchaseCancellationCommand(saldo, {
      type: PURCHASE_CANCELLATION_COMMAND.PURCHASE_CANCELLED, idempotencyKey: "cancela-saldo-000001",
      expectedVersion: 1, actorId: "u-1", actorName: "Compras", payload: { orderId: "pc-2", reason: "Sem estoque" },
    }, AGORA);
    expect(cancelado.ok).toBe(true);
    const denovo = decidir(cancelado.data, { b: "pr-1", c: "pr-1" }, pedido("pc-3", "f-1"));
    expect(denovo.ok).toBe(true);
    const vivos = denovo.data.pedidos.filter(p => p.cotacaoId === "c-1" && p.status !== "cancelado");
    expect(vivos.map(total)).toEqual([1800, 11700]);
  });

  it("a economia é a mesma decidindo junto ou por partes", () => {
    const quote = cotacao([p1({ precos: { a: 50, b: 100 }, custoFinal: { ...ZERO, frete: 100 } }), p2({ precos: { a: 50, b: 100 }, custoFinal: ZERO })]);
    const data = salvarOk(base(), quote).data;
    const junto = decidir(data, { a: "pr-2", b: "pr-2" }, pedido("pc-1", "f-2")).data;
    const partes = decidir(decidir(data, { a: "pr-2" }, pedido("pc-1", "f-2")).data, { b: "pr-2" }, pedido("pc-2", "f-2")).data;
    expect(junto.cotacoes[0].economia).toBeCloseTo(100, 6);
    expect(partes.cotacoes[0].economia).toBeCloseTo(100, 6);
  });

  it("o comparativo de preços usa o mesmo valor da decisão do saldo", () => {
    const { data } = decidir(salvarOk(base(), tres()).data, { a: "pr-2" }, pedido("pc-1", "f-2"));
    const linha = mapaDaCotacao(data.cotacoes[0]).linhas.find(l => l.item.id === "b");
    const referencia = quotePriceReferences(data, data.cotacoes[0]).find(r => r.item.id === "b");
    expect(referencia.offers.find(o => o.proposalId === "pr-1").price).toBe(linha.ofertas.find(o => o.proposta.id === "pr-1").precoUnit);
  });

  it("lê a cotação antiga de um item já decidida com frete", () => {
    const antiga = { id: "c-9", materialId: "m-a", qtd: 2, status: "decidida", pedidoId: "pc-1", escolhida: "pr-1", propostas: [{ id: "pr-1", fornecedorId: "f-1", precoUnit: 10, custoFinal: { ...ZERO, frete: 5 } }] };
    expect(mapaDaCotacao(antiga).totaisPorProposta).toEqual({ "pr-1": 25 });
  });

  describe("alçada pela cotação inteira", () => {
    const cara = () => salvarOk(base(), cotacao([p1({ precos: { a: 1500, b: 3000 } }), p2({ precos: { a: 1600, b: 3100 } })])).data;
    it("avisa na segunda decisão quando a soma passa do limite", () => {
      const primeira = decidir(cara(), { a: "pr-1" }, pedido("pc-1", "f-1"));
      expect(codigos(primeira)).not.toContain("QUOTE_APPROVAL_LIMIT_EXCEEDED");
      const segunda = decidir(primeira.data, { b: "pr-1" }, pedido("pc-2", "f-1"));
      expect(segunda.ok).toBe(true);
      expect(codigos(segunda)).toContain("QUOTE_APPROVAL_LIMIT_EXCEEDED");
      expect(codigos(decidir(primeira.data, { b: "pr-1" }, pedido("pc-2", "f-1"), { actorRole: "admin" }))).not.toContain("QUOTE_APPROVAL_LIMIT_EXCEEDED");
    });
    it("pedido cancelado não conta", () => {
      const primeira = decidir(cara(), { a: "pr-1" }, pedido("pc-1", "f-1")).data;
      const cancelado = { ...primeira, pedidos: primeira.pedidos.map(p => ({ ...p, status: "cancelado" })) };
      expect(codigos(decidir(cancelado, { b: "pr-1" }, pedido("pc-2", "f-1")))).not.toContain("QUOTE_APPROVAL_LIMIT_EXCEEDED");
    });
    it("editar um pedido para cima também soma os outros da cotação", () => {
      const primeira = decidir(cara(), { a: "pr-1" }, pedido("pc-1", "f-1"));
      const segunda = decidir(primeira.data, { b: "pr-1" }, pedido("pc-2", "f-1")).data;
      const order = segunda.pedidos.find(p => p.id === "pc-1");
      const editar = data => applyPurchaseOrderCommand(data, {
        type: PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED, expectedVersion: order.version, actorId: "u-1", actorName: "Compras", actorRole: "compras", idempotencyKey: `edita-${++sequencia}`,
        payload: { adjustmentReason: "Reajuste", order: { ...order, itens: order.itens.map(i => ({ ...i, precoUnit: 1600 })) } },
      }, AGORA);
      const result = editar(segunda);
      expect(result.reason).toBeUndefined();
      expect(codigos(result)).toContain("APPROVAL_LIMIT_EXCEEDED");
      expect(codigos(editar({ ...segunda, pedidos: [order] }))).not.toContain("APPROVAL_LIMIT_EXCEEDED");
    });
  });
});
