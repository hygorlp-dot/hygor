// CMP-VOBI • RF03: participantes visíveis da cotação separados das ofertas aptas.
// Nomes do módulo novo (A4): participantesVisiveis(quote) e
// ofertaApta(quote, proposta, itemId), conforme o diagnóstico do A4.
import { describe, expect, it } from "vitest";
import { applyPurchaseOrderCommand, PURCHASE_ORDER_COMMAND } from "./purchase-order-commands.js";
import {
  AGORA, baseSc0002, comandoSc0002, COTACAO_ID, cotacaoSc0002, itemCotacaoId, marcarIndisponiveis, propostaId,
} from "./test-fixtures/sc-0002-31x5.js";

const CAMINHO_PARTICIPANTES = "./quote-participants.js";
const participantes = () => import(/* @vite-ignore */ CAMINHO_PARTICIPANTES);
const idDe = entrada => entrada?.id ?? entrada?.participante?.id ?? entrada?.proposta?.id;
const fornecedorDe = entrada => entrada?.fornecedorId ?? entrada?.participante?.fornecedorId ?? entrada?.proposta?.fornecedorId;

const salvar = (data, quote, version = 0) => applyPurchaseOrderCommand(data, comandoSc0002(
  PURCHASE_ORDER_COMMAND.QUOTATION_SAVED, { quote }, version,
), AGORA);
const gravada = result => result.data.cotacoes.find(item => item.id === COTACAO_ID);

// p0 oferta; p1 tem resposta aguardando revisão; p2 é convidado; p3 recusou tudo.
const cotacaoMista = () => ({
  id: "c-m", status: "aberta",
  itens: [{ id: "a", qtd: 1 }, { id: "b", qtd: 1 }],
  propostas: [
    { id: "p0", fornecedorId: "f0", precos: { a: 10, b: 12 } },
    { id: "p1", fornecedorId: "f1", precos: { a: 9, b: 11 } },
    { id: "p3", fornecedorId: "f3", precos: {} },
  ],
  convidados: [{ id: "p2", fornecedorId: "f2" }],
  respostasFornecedor: [{ id: "r1", proposalId: "p1", fornecedorId: "f1", status: "pendente" }],
  indisponiveis: { p3: { a: { origem: "fornecedor" }, b: { origem: "compras" } } },
});

describe("RF03 • participantes visíveis × ofertas aptas", () => {
  it("lista propostas, convidados e recusas uma vez cada, com ids estáveis", async () => {
    const { participantesVisiveis } = await participantes();
    const visiveis = participantesVisiveis(cotacaoMista());
    const ids = visiveis.map(idDe);
    expect([...ids].sort()).toEqual(["p0", "p1", "p2", "p3"]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(visiveis.map(fornecedorDe)).size).toBe(visiveis.length);
    expect(participantesVisiveis(cotacaoMista()).map(idDe)).toEqual(ids);
  });

  it("só oferta com preço, sem revisão pendente e sem indisponível é apta", async () => {
    const { ofertaApta } = await participantes();
    const quote = cotacaoMista();
    const proposta = id => [...quote.propostas, ...quote.convidados].find(p => p.id === id);
    expect(ofertaApta(quote, proposta("p0"), "a")).toBe(true);
    expect(ofertaApta(quote, proposta("p1"), "a")).toBe(false);
    expect(ofertaApta(quote, proposta("p2"), "a")).toBe(false);
    expect(ofertaApta(quote, proposta("p3"), "a")).toBe(false);
    const comMarca = { ...quote, indisponiveis: { ...quote.indisponiveis, p0: { b: { origem: "compras" } } } };
    expect(ofertaApta(comMarca, proposta("p0"), "a")).toBe(true);
    expect(ofertaApta(comMarca, proposta("p0"), "b")).toBe(false);
  });

  it("participante 100% indisponível salvo continua visível", async () => {
    const { participantesVisiveis } = await participantes();
    const result = salvar(baseSc0002(), cotacaoSc0002({ ofertantes: [0, 1], indisponiveis: marcarIndisponiveis([2], Array.from({ length: 31 }, (_, j) => j)) }));
    expect(result.ok).toBe(true);
    const ids = participantesVisiveis(gravada(result)).map(idDe);
    expect([...ids].sort()).toEqual([0, 1, 2, 3, 4].map(propostaId));
  });
});

describe("RF03 • regras de participação no comando", () => {
  it("exige ao menos 2 fornecedores distintos e recusa fornecedor repetido", () => {
    const um = cotacaoSc0002();
    um.propostas = um.propostas.slice(0, 1);
    expect(salvar(baseSc0002(), um)).toMatchObject({ ok: false, reason: expect.stringMatching(/2 fornecedores/) });
    const repetido = cotacaoSc0002();
    repetido.propostas[3].fornecedorId = "f-0";
    expect(salvar(baseSc0002(), repetido).ok).toBe(false);
  });

  it("não tem teto fixo: 10 fornecedores salvam e reabrem com os mesmos ids", () => {
    const data = baseSc0002();
    data.fornecedores = Array.from({ length: 10 }, (_, i) => ({ id: `f-${i}`, nome: `Fornecedor fictício ${i}`, ativo: true }));
    const quote = cotacaoSc0002();
    for (let i = 5; i < 10; i++) quote.propostas.push({ ...quote.propostas[0], id: propostaId(i), fornecedorId: `f-${i}`, documentos: [] });
    const result = salvar(data, quote);
    expect(result.ok).toBe(true);
    expect(gravada(result).propostas.map(p => p.id)).toEqual(Array.from({ length: 10 }, (_, i) => propostaId(i)));
  });

  it("remover uma coluna intermediária não desloca preços entre fornecedores", () => {
    // Coluna removida sem documento, resposta nem decisão: a remoção é permitida.
    const inicial = cotacaoSc0002();
    inicial.propostas[2].documentos = [];
    const salva = salvar(baseSc0002(), inicial);
    expect(salva.ok).toBe(true);
    const antes = Object.fromEntries(gravada(salva).propostas.map(p => [p.id, { fornecedorId: p.fornecedorId, precos: p.precos }]));
    const semMeio = cotacaoSc0002();
    semMeio.propostas = semMeio.propostas.filter(p => p.id !== propostaId(2));
    const editada = salvar(salva.data, semMeio, 1);
    expect(editada.ok).toBe(true);
    const depois = gravada(editada).propostas;
    expect(depois.map(p => p.id)).toEqual([0, 1, 3, 4].map(propostaId));
    for (const p of depois) expect({ fornecedorId: p.fornecedorId, precos: p.precos }).toEqual(antes[p.id]);
    expect(depois.find(p => p.id === propostaId(3)).precos[itemCotacaoId(0)]).toBe(antes[propostaId(3)].precos[itemCotacaoId(0)]);
  });
});
