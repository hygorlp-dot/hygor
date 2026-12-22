// CMP-VOBI • integridade da cotação: preço, marca e resposta pertencem ao
// fornecedor que os deu. Casos reproduzidos na revisão do DRE.
import { describe, expect, it } from "vitest";
import { applyPurchaseOrderCommand, PURCHASE_ORDER_COMMAND } from "./purchase-order-commands.js";
import { mapaGerencialCompras } from "./calculations.js";
import { avaliarEscolhasCotacao, mapaDaCotacao, propostasComOferta, resumoDaCotacao, sugestaoDeEscolhas } from "./quote-map.js";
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
  const responder = (data, precos, responseId = "r-1", custoFinal = ZERO, aceita = true) => {
    const recebida = storeSupplierResponse(data, {
      quoteId: "c-1", proposalId: "pr-1", responseId, scope: quoteResponseScope(data.cotacoes[0]),
      body: { nome: "Vendedora", condicoesPagamento: "30 dias", prazoDias: 4, precos, custoFinal },
    }, AGORA);
    expect(recebida.ok).toBe(true);
    const result = reviewSupplierResponse(recebida.data, {
      actorId: "u-1", actorRole: "compras", actorName: "Compras", expectedVersion: recebida.data.cotacoes[0].version,
      payload: { quoteId: "c-1", responseId, decision: "aceita", reason: "Conferido" },
    }, AGORA);
    expect(result.ok).toBe(aceita);
    return result;
  };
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

it("depois de decisão parcial, a sugestão pula a proposta com frete que não pode mais ser comprada inteira", () => {
  const quote = {
    ...cotacao([p1({ precos: { a: 5, b: 9 }, custoFinal: { ...ZERO, frete: 3 } }), p2({ custoFinal: ZERO })]),
    status: "aberta", decisoes: { a: { propostaId: "pr-2", pedidoId: "pc-1" } },
  };
  expect(mapaDaCotacao(quote).linhas[1].melhorPropostaId).toBe("pr-1");
  expect(sugestaoDeEscolhas(quote)).toEqual({ b: "pr-2" });
  expect(avaliarEscolhasCotacao(quote, sugestaoDeEscolhas(quote), { b: "Saldo" }).erro).toBeUndefined();
  expect(avaliarEscolhasCotacao(quote, { b: "pr-1" }).erro).toMatch(/já virou pedido/);
});
