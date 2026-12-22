// CMP-VOBI • RF04 (indisponibilidade), resumo e fechamento da cotação com a
// SC-0002 sintética (31 itens × 5 fornecedores). Nível de domínio e comando.
import { describe, expect, it } from "vitest";
import { applyPurchaseOrderCommand, PURCHASE_ORDER_COMMAND } from "./purchase-order-commands.js";
import { avaliarEscolhasCotacao, mapaDaCotacao, resumoDaCotacao, sugestaoDeEscolhas } from "./quote-map.js";
import { custoFinalDaProposta } from "./final-cost.js";
import { quoteResponseScope, reviewSupplierResponse, storeSupplierResponse } from "./supplier-quote-response.js";
import { buildFinancialLedger, selectCashFlow, selectDRE } from "../financeiro/ledger.js";
import {
  AGORA, baseSc0002, centavos, comandoSc0002, COTACAO_ID, cotacaoSc0002, DATA, itemCotacaoId, marcarIndisponiveis,
  nomeFornecedorSc0002, ordensSc0002, propostaId, SC_0002_ID, totalDoPedido, TOTAL_FORNECEDORES, TOTAL_ITENS,
} from "./test-fixtures/sc-0002-31x5.js";

// Caminho em variável: a suíte não cai inteira enquanto o módulo do A2 não existir.
const CAMINHO_DISPONIBILIDADE = "./quote-availability.js";
const disponibilidade = () => import(/* @vite-ignore */ CAMINHO_DISPONIBILIDADE);

const DEPOIS = "2026-12-22T09:00:00.000Z";
const TODOS = Array.from({ length: TOTAL_FORNECEDORES }, (_, i) => i);
const TODOS_ITENS = Array.from({ length: TOTAL_ITENS }, (_, j) => j);
const ULTIMO = TOTAL_ITENS - 1;
const semNbsp = frases => frases.map(frase => frase.replace(/\u00a0/g, " "));

const salvar = (data, quote, version = 0, patch = {}, now = AGORA) => applyPurchaseOrderCommand(data, comandoSc0002(
  PURCHASE_ORDER_COMMAND.QUOTATION_SAVED, { quote }, version, patch,
), now);
const decidir = (data, choices, version, extra = {}) => applyPurchaseOrderCommand(data, comandoSc0002(
  PURCHASE_ORDER_COMMAND.QUOTE_MAP_DECIDED, { quoteId: COTACAO_ID, choices, orders: ordensSc0002(), date: DATA, ...extra }, version,
), AGORA);
const cotacaoGravada = result => result.data.cotacoes.find(item => item.id === COTACAO_ID);
const estadoDe = resultado => (typeof resultado === "string" ? resultado : resultado?.estado ?? resultado?.status);

describe("RF04 • QUOTATION_SAVED persiste a indisponibilidade", () => {
  it("grava e relê a marca com motivo, origem e autoria do servidor, sem virar preço zero", async () => {
    const quote = cotacaoSc0002({ indisponiveis: { [propostaId(1)]: { [itemCotacaoId(0)]: { motivo: "Sem estoque", marcadoPorId: "forjado", origem: "fornecedor" } } } });
    delete quote.propostas[1].precos[itemCotacaoId(0)];
    const result = salvar(baseSc0002(), quote);
    expect(result.ok).toBe(true);
    const gravada = cotacaoGravada(result);
    expect(gravada.indisponiveis?.[propostaId(1)]?.[itemCotacaoId(0)]).toMatchObject({
      motivo: "Sem estoque", origem: "compras", marcadoEm: AGORA, marcadoPorId: "u-compras", marcadoPor: "Compras QA",
    });
    expect(gravada.propostas.find(p => p.id === propostaId(1)).precos).not.toHaveProperty(itemCotacaoId(0));
    const { estaIndisponivel } = await disponibilidade();
    expect(estaIndisponivel(gravada, propostaId(1), itemCotacaoId(0))).toBe(true);
    expect(estaIndisponivel(gravada, propostaId(1), itemCotacaoId(1))).toBe(false);
    expect(estaIndisponivel(gravada, propostaId(0), itemCotacaoId(0))).toBe(false);
  });

  it("aceita marca sem motivo e salvar de novo a mesma marca mantém a autoria antiga", () => {
    const quote = cotacaoSc0002({ indisponiveis: { [propostaId(2)]: { [itemCotacaoId(3)]: {} } } });
    delete quote.propostas[2].precos[itemCotacaoId(3)];
    const primeira = salvar(baseSc0002(), quote);
    expect(primeira.ok).toBe(true);
    const marca = cotacaoGravada(primeira).indisponiveis?.[propostaId(2)]?.[itemCotacaoId(3)];
    expect(marca).toMatchObject({ origem: "compras", marcadoPorId: "u-compras", marcadoEm: AGORA });
    const segunda = salvar(primeira.data, { ...quote, indisponiveis: { [propostaId(2)]: { [itemCotacaoId(3)]: {} } } }, 1,
      { actorId: "u-outra", actorName: "Outra pessoa" }, DEPOIS);
    expect(segunda.ok).toBe(true);
    expect(cotacaoGravada(segunda).indisponiveis[propostaId(2)][itemCotacaoId(3)]).toMatchObject({ marcadoPorId: "u-compras", marcadoEm: AGORA });
  });

  it("recusa célula com preço maior que zero e marcada como indisponível", () => {
    const quote = cotacaoSc0002({ indisponiveis: { [propostaId(0)]: { [itemCotacaoId(0)]: { motivo: "Sem estoque" } } } });
    const result = salvar(baseSc0002(), quote);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/indispon/i);
  });

  it("recusa motivo longo, participação ou item inexistente", () => {
    const comMarca = indisponiveis => salvar(baseSc0002(), cotacaoSc0002({ itensSemPreco: [0], indisponiveis }));
    expect(comMarca({ [propostaId(0)]: { [itemCotacaoId(0)]: { motivo: "m".repeat(201) } } }).ok).toBe(false);
    expect(comMarca({ "pr-inexistente": { [itemCotacaoId(0)]: {} } }).ok).toBe(false);
    expect(comMarca({ [propostaId(0)]: { "ci-inexistente": {} } }).ok).toBe(false);
    expect(comMarca({ [propostaId(0)]: { [itemCotacaoId(0)]: { motivo: "m".repeat(200) } } }).ok).toBe(true);
  });

  it("participante 100% indisponível continua participante, com documentos, prazo, observação e condições", async () => {
    const quote = cotacaoSc0002({ ofertantes: [0, 1, 2, 3], indisponiveis: marcarIndisponiveis([4], TODOS_ITENS) });
    const result = salvar(baseSc0002(), quote);
    expect(result.ok).toBe(true);
    const gravada = cotacaoGravada(result);
    const recusa = gravada.propostas.find(p => p.id === propostaId(4));
    expect(recusa).toMatchObject({ fornecedorId: "f-4", prazoDias: 7, obs: "Observação do fornecedor 4", condicoesPagamento: "28 dias" });
    expect(recusa.documentos).toHaveLength(1);
    expect((gravada.convidados || []).map(c => c.id)).not.toContain(propostaId(4));
    expect(Object.keys(gravada.indisponiveis[propostaId(4)])).toHaveLength(TOTAL_ITENS);
    expect(mapaDaCotacao(gravada).coberturaPorProposta[propostaId(4)] ?? 0).toBe(0);
    const { estadoDoParticipante } = await disponibilidade();
    expect(estadoDe(estadoDoParticipante(gravada, recusa))).toBe("indisponivel_total");
  });

  it("mínimo de 2 participantes conta quem recusou tudo", () => {
    const quote = cotacaoSc0002({ ofertantes: [0], indisponiveis: marcarIndisponiveis([1], TODOS_ITENS) });
    quote.propostas = quote.propostas.slice(0, 2);
    const result = salvar(baseSc0002(), quote);
    expect(result.ok).toBe(true);
    expect(cotacaoGravada(result).propostas.map(p => p.id)).toEqual([propostaId(0), propostaId(1)]);
  });
});

describe("RF04 • indisponível sai de sugestão, rateio e economia", () => {
  // p1 tem o menor preço em "b" e o maior em "a", mas está indisponível nos dois.
  // O preço antigo continua na proposta para provar que nenhum fallback o devolve.
  const quote = () => ({
    id: "c-x", status: "aberta",
    itens: [{ id: "a", materialId: "m-a", qtd: 1 }, { id: "b", materialId: "m-b", qtd: 1 }, { id: "c", materialId: "m-c", qtd: 1 }],
    propostas: [
      { id: "p1", fornecedorId: "f1", precos: { a: 20, b: 1, c: 10 }, custoFinal: { frete: 10, desconto: 0, impostos: 0, despesas: 0 } },
      { id: "p2", fornecedorId: "f2", precos: { a: 8, b: 12, c: 11 }, custoFinal: { frete: 0, desconto: 0, impostos: 0, despesas: 0 } },
      { id: "p3", fornecedorId: "f3", precos: { a: 9, b: 13, c: 12 }, custoFinal: { frete: 0, desconto: 0, impostos: 0, despesas: 0 } },
    ],
    indisponiveis: { p1: { a: { origem: "compras" }, b: { origem: "fornecedor" } } },
  });

  it("mapa e sugestão ignoram a oferta indisponível", () => {
    const mapa = mapaDaCotacao(quote());
    const [a, b] = mapa.linhas;
    expect(a.ofertas.map(o => o.proposta.id)).toEqual(["p2", "p3"]);
    expect(b.ofertas.map(o => o.proposta.id)).toEqual(["p2", "p3"]);
    expect(b).toMatchObject({ menorPreco: 12, melhorPropostaId: "p2" });
    expect(sugestaoDeEscolhas(quote())).toMatchObject({ a: "p2", b: "p2" });
    expect(avaliarEscolhasCotacao(quote(), { b: "p1" }, { b: "teste" }).erro).toMatch(/não cotou/);
  });

  it("frete não é rateado para o item indisponível", () => {
    const custo = custoFinalDaProposta(quote(), quote().propostas[0]);
    expect(custo.subtotal).toBe(10);
    expect(custo.total).toBe(20);
    expect(custo.precosFinais).not.toHaveProperty("a");
    expect(custo.precosFinais).not.toHaveProperty("b");
    expect(custo.precosFinais.c).toBe(20);
    expect(custo.coberturaCompleta).toBe(false);
  });

  it("economia compara só ofertas aptas", () => {
    const avaliacao = avaliarEscolhasCotacao(quote(), { a: "p2" });
    expect(avaliacao.erro).toBeUndefined();
    // Maior oferta apta em "a" é 9 (p3), não os 20 do indisponível.
    expect(avaliacao.economia).toBe(1);
  });

  it("zero histórico sem marca continua só 'não ofertado', sem gravar indisponível", async () => {
    const antigo = { id: "c-h", status: "aberta", itens: [{ id: "a", qtd: 1 }, { id: "b", qtd: 1 }],
      propostas: [{ id: "p1", fornecedorId: "f1", precos: { a: 0, b: 5 } }, { id: "p2", fornecedorId: "f2", precos: { a: 7, b: 6 } }] };
    expect(mapaDaCotacao(antigo).linhas[0].ofertas.map(o => o.proposta.id)).toEqual(["p2"]);
    const { estaIndisponivel } = await disponibilidade();
    expect(estaIndisponivel(antigo, "p1", "a")).toBe(false);
    expect(antigo).not.toHaveProperty("indisponiveis");
  });
});

describe("RF04 • estado do participante", () => {
  const base = extra => ({
    id: "c-e", status: "aberta",
    itens: [{ id: "a", qtd: 1 }, { id: "b", qtd: 1 }, { id: "c", qtd: 1 }],
    propostas: [], convidados: [], respostasFornecedor: [], ...extra,
  });
  const contagens = async (mod, quote, participante) => {
    const resultado = mod.estadoDoParticipante(quote, participante);
    if (resultado && typeof resultado === "object") return resultado;
    const nome = Object.keys(mod).find(chave => /contage/i.test(chave));
    expect(nome, "quote-availability.js deve expor as contagens {ofertados, indisponiveis, semResposta}").toBeTruthy();
    return mod[nome](quote, participante);
  };

  it("distingue aguardando, em revisão, parcial, completo e indisponível total", async () => {
    const mod = await disponibilidade();
    const convidado = { id: "p0", fornecedorId: "f0" };
    expect(estadoDe(mod.estadoDoParticipante(base({ convidados: [convidado] }), convidado))).toBe("aguardando");
    const pendente = base({ convidados: [convidado], respostasFornecedor: [{ id: "r1", proposalId: "p0", fornecedorId: "f0", status: "pendente" }] });
    expect(estadoDe(mod.estadoDoParticipante(pendente, convidado))).toBe("em_revisao");
    const parcial = { id: "p1", fornecedorId: "f1", precos: { a: 10 } };
    const qParcial = base({ propostas: [parcial], indisponiveis: { p1: { b: { origem: "compras" } } } });
    expect(estadoDe(mod.estadoDoParticipante(qParcial, parcial))).toBe("parcial");
    expect(await contagens(mod, qParcial, parcial)).toMatchObject({ ofertados: 1, indisponiveis: 1, semResposta: 1 });
    const soMarca = { id: "p4", fornecedorId: "f4", precos: {} };
    const qSoMarca = base({ propostas: [soMarca], indisponiveis: { p4: { a: {} } } });
    expect(estadoDe(mod.estadoDoParticipante(qSoMarca, soMarca))).toBe("aguardando");
    expect(await contagens(mod, qSoMarca, soMarca)).toMatchObject({ ofertados: 0, indisponiveis: 1, semResposta: 2 });
    const completo = { id: "p2", fornecedorId: "f2", precos: { a: 1, b: 2, c: 3 } };
    expect(estadoDe(mod.estadoDoParticipante(base({ propostas: [completo] }), completo))).toBe("completo");
    const recusa = { id: "p3", fornecedorId: "f3", precos: {} };
    const qRecusa = base({ propostas: [recusa], indisponiveis: { p3: { a: {}, b: {}, c: {} } } });
    expect(estadoDe(mod.estadoDoParticipante(qRecusa, recusa))).toBe("indisponivel_total");
    expect(await contagens(mod, qRecusa, recusa)).toMatchObject({ ofertados: 0, indisponiveis: 3, semResposta: 0 });
  });
});

describe("RF04 • portal do fornecedor", () => {
  // f-1 entra só convidado; responde pelo link e Compras aceita.
  const comConvidado = () => salvar(baseSc0002(), cotacaoSc0002({ ofertantes: [0, 2, 3, 4] })).data;
  const responder = (data, precos) => {
    const quote = cotacaoGravada({ data });
    return storeSupplierResponse(data, {
      quoteId: COTACAO_ID, proposalId: propostaId(1), responseId: "r-portal", scope: quoteResponseScope(quote),
      body: { nome: "Vendedora Beta", condicoesPagamento: "30 dias", prazoDias: 4, precos, custoFinal: { frete: 0, desconto: 0, impostos: 0, despesas: 0 } },
    }, AGORA);
  };
  const aceitar = data => reviewSupplierResponse(data, {
    actorId: "u-compras", actorRole: "compras", actorName: "Compras QA", expectedVersion: cotacaoGravada({ data }).version,
    payload: { quoteId: COTACAO_ID, responseId: "r-portal", decision: "aceita", reason: "Conferido" },
  }, DEPOIS);
  const precosCom = (excecoes) => Object.fromEntries(TODOS_ITENS.map(j => [itemCotacaoId(j), j in excecoes ? excecoes[j] : 11]));

  it("zero declarado vira indisponível de origem 'fornecedor' na aceitação", async () => {
    const recebida = responder(comConvidado(), precosCom({ 0: 0 }));
    expect(recebida.ok).toBe(true);
    const aceita = aceitar(recebida.data);
    expect(aceita.ok).toBe(true);
    const quote = cotacaoGravada(aceita);
    expect(quote.indisponiveis?.[propostaId(1)]?.[itemCotacaoId(0)]).toMatchObject({ origem: "fornecedor" });
    const proposta = quote.propostas.find(p => p.id === propostaId(1));
    expect(Number(proposta.precos[itemCotacaoId(0)] || 0)).toBe(0);
    expect(mapaDaCotacao(quote).linhas[0].ofertas.map(o => o.proposta.id)).not.toContain(propostaId(1));
    const { estaIndisponivel } = await disponibilidade();
    expect(estaIndisponivel(quote, propostaId(1), itemCotacaoId(0))).toBe(true);
  });

  it("campo vazio continua aguardando, sem marca de indisponível", async () => {
    const recebida = responder(comConvidado(), precosCom({ 1: "" }));
    expect(recebida.ok).toBe(true);
    const aceita = aceitar(recebida.data);
    expect(aceita.ok).toBe(true);
    const quote = cotacaoGravada(aceita);
    expect(quote.indisponiveis?.[propostaId(1)]?.[itemCotacaoId(1)]).toBeUndefined();
    const { estaIndisponivel, estadoDoParticipante } = await disponibilidade();
    expect(estaIndisponivel(quote, propostaId(1), itemCotacaoId(1))).toBe(false);
    const participante = quote.propostas.find(p => p.id === propostaId(1));
    expect(estadoDe(estadoDoParticipante(quote, participante))).toBe("parcial");
  });
});

describe("resumo da cotação conta todas as linhas", () => {
  it("caso 2: 30 de 31 itens com oferta, total dos 30 e sem 'Comprar tudo'", () => {
    const quote = cotacaoSc0002({ itensSemPreco: [ULTIMO], indisponiveis: marcarIndisponiveis(TODOS, [ULTIMO]) });
    const frases = semNbsp(resumoDaCotacao({ ...quote, status: "aberta" }, nomeFornecedorSc0002));
    const texto = frases.join("\n");
    expect(texto).toContain("30 de 31 itens com oferta • 1 sem oferta");
    expect(texto).toContain("Total dos 30 itens");
    expect(texto).toContain("R$ 600,00");
    expect(texto).not.toContain("Comprar tudo");
    expect(texto).not.toMatch(/a menos \(/);
  });

  it("linha sem oferta e ainda sem resposta também conta no total de linhas", () => {
    const quote = cotacaoSc0002({ itensSemPreco: [ULTIMO] });
    const texto = semNbsp(resumoDaCotacao({ ...quote, status: "aberta" }, nomeFornecedorSc0002)).join("\n");
    expect(texto).toContain("30 de 31 itens com oferta • 1 sem oferta");
    expect(texto).not.toContain("Comprar tudo");
  });
});

describe("fechamento da cotação SC-0002 (31 × 5)", () => {
  const itensPorPedido = data => data.pedidos.map(p => p.itens.length);
  const totalCentavos = data => data.pedidos.reduce((soma, p) => soma + totalDoPedido(p), 0);

  it("caso 1: 5 PCs com 7/6/6/6/6 itens, R$ 620,00, cotação decidida e sem custo ou caixa na DRE", () => {
    const salva = salvar(baseSc0002(), cotacaoSc0002());
    expect(salva.ok).toBe(true);
    const result = decidir(salva.data, sugestaoDeEscolhas(cotacaoGravada(salva)), 1);
    expect(result.ok).toBe(true);
    expect(result.data.pedidos.map(p => p.fornecedorId)).toEqual(["f-0", "f-1", "f-2", "f-3", "f-4"]);
    expect(itensPorPedido(result.data)).toEqual([7, 6, 6, 6, 6]);
    expect(totalCentavos(result.data)).toBe(centavos(620));
    expect(cotacaoGravada(result)).toMatchObject({ status: "decidida", economia: 248 });
    const ledger = buildFinancialLedger(result.data);
    expect(selectDRE(ledger, { obraId: "o-1", competence: "2026-12" }).costs).toBe(0);
    expect(selectCashFlow(ledger).cashOut).toBe(0);
  });

  it("caso 2: linha 31 indisponível nos 5 gera 5 PCs de 6 itens, R$ 600,00, 1 pendente e cotação aberta", () => {
    const quote = cotacaoSc0002({ itensSemPreco: [ULTIMO], indisponiveis: marcarIndisponiveis(TODOS, [ULTIMO]) });
    const salva = salvar(baseSc0002(), quote);
    expect(salva.ok).toBe(true);
    const gravada = cotacaoGravada(salva);
    for (const i of TODOS) {
      expect(gravada.indisponiveis?.[propostaId(i)]?.[itemCotacaoId(ULTIMO)], `fornecedor ${i}`).toMatchObject({ origem: "compras", motivo: "Sem estoque" });
      expect(gravada.propostas.find(p => p.id === propostaId(i)).precos).not.toHaveProperty(itemCotacaoId(ULTIMO));
    }
    const escolhas = sugestaoDeEscolhas(gravada);
    expect(Object.keys(escolhas)).toHaveLength(TOTAL_ITENS - 1);
    const result = decidir(salva.data, escolhas, 1);
    expect(result.ok).toBe(true);
    expect(itensPorPedido(result.data)).toEqual([6, 6, 6, 6, 6]);
    expect(totalCentavos(result.data)).toBe(centavos(600));
    expect(result.data.pedidos.every(p => p.itens.length > 0 && totalDoPedido(p) > 0)).toBe(true);
    expect(result.data.pedidos.flatMap(p => p.itens).map(i => i.cotacaoItemId)).not.toContain(itemCotacaoId(ULTIMO));
    const decidida = cotacaoGravada(result);
    expect(decidida.status).toBe("aberta");
    const mapa = mapaDaCotacao(decidida);
    expect(mapa.totalPendente).toBe(1);
    expect(mapa.linhas.filter(l => !l.decisao).map(l => l.item.id)).toEqual([itemCotacaoId(ULTIMO)]);
    expect(decidida.indisponiveis?.[propostaId(0)]?.[itemCotacaoId(ULTIMO)]).toBeTruthy();
    expect(decidir(salva.data, { ...escolhas, [itemCotacaoId(ULTIMO)]: propostaId(0) }, 1).ok).toBe(false);
  });

  it("caso 3: só um fornecedor oferta e os outros 4 recusam tudo: 1 PC com aviso e 5 participantes", () => {
    const quote = cotacaoSc0002({ ofertantes: [0], indisponiveis: marcarIndisponiveis([1, 2, 3, 4], TODOS_ITENS) });
    const salva = salvar(baseSc0002(), quote);
    expect(salva.ok).toBe(true);
    const gravada = cotacaoGravada(salva);
    expect(gravada.propostas.map(p => p.id)).toEqual(TODOS.map(propostaId));
    expect(gravada.convidados || []).toEqual([]);
    const result = decidir(salva.data, sugestaoDeEscolhas(gravada), 1);
    expect(result.ok).toBe(true);
    expect(result.data.pedidos).toHaveLength(1);
    expect(result.data.pedidos[0]).toMatchObject({ fornecedorId: "f-0" });
    expect(result.data.pedidos[0].itens).toHaveLength(TOTAL_ITENS);
    expect(totalCentavos(result.data)).toBe(centavos(740));
    expect(result.summary.workflowWarnings.some(w => w.code === "QUOTE_JUSTIFICATION_MISSING" && /única proposta/.test(w.message))).toBe(true);
    expect(cotacaoGravada(result).status).toBe("decidida");
  });

  it("caso 3 com convidados sem resposta também gera 1 PC e mantém os 5 participantes", () => {
    const salva = salvar(baseSc0002(), cotacaoSc0002({ ofertantes: [0] }));
    expect(salva.ok).toBe(true);
    const gravada = cotacaoGravada(salva);
    expect([...gravada.propostas, ...(gravada.convidados || [])].map(p => p.id).sort()).toEqual(TODOS.map(propostaId));
    const result = decidir(salva.data, sugestaoDeEscolhas(gravada), 1);
    expect(result.ok).toBe(true);
    expect(result.data.pedidos).toHaveLength(1);
    expect(result.summary.workflowWarnings.some(w => w.code === "QUOTE_JUSTIFICATION_MISSING")).toBe(true);
  });

  it("nenhuma linha comprável: salva as recusas, zero PCs e a demanda continua rastreável", () => {
    const quote = cotacaoSc0002({ ofertantes: [], indisponiveis: marcarIndisponiveis(TODOS, TODOS_ITENS) });
    const salva = salvar(baseSc0002(), quote);
    expect(salva.ok).toBe(true);
    const gravada = cotacaoGravada(salva);
    expect(Object.keys(gravada.indisponiveis || {})).toHaveLength(TOTAL_FORNECEDORES);
    expect(gravada.propostas.map(p => p.id)).toEqual(TODOS.map(propostaId));
    expect(sugestaoDeEscolhas(gravada)).toEqual({});
    const result = decidir(salva.data, {}, 1);
    expect(result.ok).toBe(false);
    expect(salva.data.pedidos).toEqual([]);
    const sc = salva.data.solicitacoesCompra.find(item => item.id === SC_0002_ID);
    expect(sc.cotacaoIds).toContain(COTACAO_ID);
    expect(sc.status).not.toBe("pedido_gerado");
    expect(gravada.status).toBe("aberta");
  });
});
