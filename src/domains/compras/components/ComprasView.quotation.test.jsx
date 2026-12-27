// CMP-VOBI: da solicitação à decisão pela tela de Compras, com os comandos reais do servidor.
import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../../sync/operational-commands.js";
import { botao, campo, clicar, desmontarTudo, dialogo, dialogos, montar, preencher, texto, todos, um } from "../test-fixtures/dom.js";
import {
  AGORA, baseSc0002, comandoSc0002, COTACAO_ID, cotacaoSc0002, fornecedorId, itemCotacaoId, itensSolicitacaoSc0002, marcarIndisponiveis,
  materialId, NOMES_FORNECEDORES, pedidoPlacaAcm, propostaId, SC_0002_TITULO, TOTAL_ITENS, totalDoPedido, ULTIMO_MATERIAL,
} from "../test-fixtures/sc-0002-31x5.js";
import Compras from "./ComprasView.jsx";

vi.mock("../../../features/workflow/attempt-store.js", () => ({ attemptStore: { protect: async () => "recibo-de-teste", resolve: async () => {} } }));
const enviarArquivo = vi.hoisted(() => vi.fn());
vi.mock("../../../api", async original => ({ ...(await original()), enviarArquivoOneDrive: enviarArquivo }));
vi.mock("../../../hooks/useBreakpoint.js", () => ({
  useBreakpoint: () => ({ isDesktop: true, isMobile: false, pick: (_mobile, _tablet, desktop) => desktop, cols: () => "1fr", formGrid: () => "1fr" }),
}));

const COMPRAS = { id: "u-compras", nome: "Compras QA", role: "compras", active: true };
const [ALFA, BETA, GAMA, , EPSILON] = NOMES_FORNECEDORES;
let estado, comandos, avisos, antesDeAplicar, perderResposta;

function App({ usuario }) {
  const [data, setData] = useState(estado);
  const dispatch = async construir => {
    if (antesDeAplicar) { const mudar = antesDeAplicar; antesDeAplicar = null; estado = mudar(estado); }
    const comando = typeof construir === "function" ? await construir(estado) : construir;
    comandos.push(comando);
    await new Promise(resolve => setTimeout(resolve, 5));
    const resultado = applyOperationalCommand(estado, comando);
    if (resultado.ok) { estado = resultado.data; setData(estado); }
    if (perderResposta) { perderResposta = false; return { ok: false, status: 0 }; }
    return { ...resultado, status: resultado.ok ? 200 : 409 };
  };
  return <Compras data={data} currentUser={usuario} update={() => {}} showToast={(...aviso) => avisos.push(aviso)} dispatchCommand={dispatch} />;
}
const abrirTela = async (dados, usuario = COMPRAS) => {
  estado = { condominios: [], orcamentos: [], budgetBaselines: [], movEstoque: [], notasFiscais: [], transacoes: [], config: { paymentHolidays: [] }, usuarios: [usuario], ...dados };
  comandos = []; avisos = []; antesDeAplicar = null; perderResposta = false;
  await montar(<App usuario={usuario} />);
};
const comCotacao = quote => {
  const salvo = applyOperationalCommand(baseSc0002(), comandoSc0002(OPERATIONAL_COMMAND.QUOTATION_SAVED, { quote }), AGORA);
  if (!salvo.ok) throw new Error(salvo.reason);
  return salvo.data;
};
const irPara = nome => clicar(todos('nav[aria-label="Fluxo de compras"] button', new RegExp(`^${nome}`))[0]);
const abrirSolicitacao = async () => { await irPara("Solicitar"); await clicar(botao(/ · SC-0002 Ver detalhes$/)); };
const abrirMapa = async () => {
  await irPara("Cotar");
  await clicar(botao(/^Comparar propostas · /));
  await clicar(botao(/^Abrir mapa completo · /));
  return dialogo(/^Mapa da cotação CT-/);
};
const editar = async () => { await clicar(botao("Editar mapa", await abrirMapa())); return dialogo("Mapa de cotação"); };
// O padrão de 1 s do vi.waitFor estoura com a suíte inteira rodando em paralelo (pre-push); 5 s cobre a carga sem mascarar travamento.
// Cada tentativa esvazia a fila do act e só então confere. Com o vi.waitFor inteiro
// dentro de um único act, o React segurava a atualização vinda da resposta (fim do
// "Salvando…") até o act terminar, e a espera estourava às vezes (4 em 8 na main).
const esperar = condicao => vi.waitFor(async () => { await act(async () => {}); if (!condicao()) throw new Error("ainda não"); }, { timeout: 5000 });
const salvar = async form => { const enviados = comandos.length; await clicar(botao("Salvar cotação", form)); await esperar(() => comandos.length > enviados && !todos("button", "Salvando...").length); };
const ultimoAviso = () => avisos.at(-1)?.[0];

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date(AGORA) }); });
afterEach(async () => { await desmontarTudo(); vi.useRealTimers(); });

describe("solicitação para cotação", () => {
  it("cotar todos cria uma cotação só com os 31 itens; a busca ativa não reduz o que é gravado", async () => {
    await abrirTela(baseSc0002());
    await abrirSolicitacao();
    await clicar(botao(`Cotar todos os itens (${TOTAL_ITENS})`));
    const form = dialogo("Nova cotação");
    expect(form.querySelectorAll(".quote-matrix tbody tr")).toHaveLength(TOTAL_ITENS);
    await preencher(campo("Fornecedor 1", form), fornecedorId(0));
    await preencher(campo("Fornecedor 2", form), fornecedorId(1));
    await preencher(campo(`Unitário (R$) · Insumo 0 · ${ALFA}`, form), "10");
    await preencher(campo("Buscar nos itens desta cotação", form), "mat31");
    expect(form.querySelectorAll(".quote-matrix tbody tr")).toHaveLength(1);
    await preencher(campo(`Unitário (R$) · ${ULTIMO_MATERIAL} · ${ALFA}`, form), "12.5");
    await clicar(botao(`Marcar indisponível · ${ULTIMO_MATERIAL} · ${BETA}`, form));
    // Duplo clique antes da resposta: um comando só.
    const gravar = botao("Salvar cotação", form);
    await act(async () => { gravar.click(); gravar.click(); });
    await esperar(() => estado.cotacoes.length === 1 && !todos('[role="dialog"]', "Nova cotação").length);
    expect(comandos).toHaveLength(1);
    const [cotacao] = estado.cotacoes;
    expect(cotacao.itens.map(i => [i.materialId, Number(i.qtd), i.solicitacaoItemId]))
      .toEqual(itensSolicitacaoSc0002().map(i => [i.materialId, i.quantidade, i.id]));
    const primeiro = cotacao.itens[0].id, ultimo = cotacao.itens[30].id;
    expect(cotacao.propostas.find(p => p.fornecedorId === fornecedorId(0)).precos).toEqual({ [primeiro]: 10, [ultimo]: 12.5 });
    expect(Object.values(cotacao.indisponiveis)).toEqual([{ [ultimo]: expect.objectContaining({ origem: "compras" }) }]);
  });

  it("não salva com menos de dois fornecedores e mantém o formulário", async () => {
    await abrirTela(baseSc0002());
    await abrirSolicitacao();
    await clicar(botao("Cotar item · Insumo 4"));
    const form = dialogo("Nova cotação");
    expect(form.querySelectorAll(".quote-matrix tbody tr")).toHaveLength(1);
    await preencher(campo("Fornecedor 1", form), fornecedorId(0));
    await clicar(botao("Salvar cotação", form));
    expect(ultimoAviso()).toMatch(/ao menos 2 fornecedores/);
    expect(comandos).toHaveLength(0);
    expect(campo("Fornecedor 1", dialogo("Nova cotação")).value).toBe(fornecedorId(0));
  });

  it("Engenharia consulta a solicitação sem ações de cotar nem gerar pedido", async () => {
    await abrirTela(baseSc0002(), { ...COMPRAS, id: "u-eng", role: "engenheiro" });
    await abrirSolicitacao();
    expect(texto(dialogo(/SC-0002/))).toContain(ULTIMO_MATERIAL);
    expect(todos("button", /^(Cotar (item|todos|por)|Gerar pedido)/)).toHaveLength(0);
  });
});

describe("cotação salva", () => {
  it("arrastar a cotação para Pedidos no quadro abre a decisão, sem gerar pedido", async () => {
    await abrirTela(comCotacao(cotacaoSc0002()));
    await irPara("Fila de trabalho");
    await preencher(campo("Visualização"), "kanban");
    const cartao = document.querySelector('.mrc-work-board [data-record^="cotacoes:"], .mrc-work-board [data-record^="quote:"]');
    expect(cartao).toBeTruthy();
    const destino = document.querySelector('.mrc-work-board__column[aria-label="Pedido"]');
    const soltar = Object.assign(new Event("drop", { bubbles: true, cancelable: true }), { dataTransfer: { getData: () => cartao.dataset.record } });
    await act(async () => { destino.dispatchEvent(soltar); });
    const decisao = dialogo("Decisão do mapa de cotação");
    expect(botao("Gerar pedidos", decisao).disabled).toBe(false);
    expect(comandos).toHaveLength(0);
  });

  it("trocar o material de uma linha não leva o preço nem a recusa do anterior", async () => {
    const antigo = itemCotacaoId(0), base = cotacaoSc0002({ indisponiveis: marcarIndisponiveis([1], [0]) });
    const semPreco = ({ [antigo]: _preco, ...precos }) => precos;
    await abrirTela(comCotacao({ ...base, propostas: base.propostas.map(p => (p.id === propostaId(1) ? { ...p, precos: semPreco(p.precos) } : p)) }));
    const form = await editar();
    await clicar(um("summary", /^Itens e quantidades/, form));
    const detalhes = um("summary", /^Itens e quantidades/, form).closest("details");
    await act(async () => { detalhes.open = true; detalhes.dispatchEvent(new Event("toggle")); });
    await preencher(campo("Insumo 1", form), materialId(5));
    expect(texto(form)).toMatch(/Material trocado\. Os preços e as marcas de Insumo 0 saíram deste item/);
    await salvar(form);
    const quote = estado.cotacoes[0], novo = quote.itens[0];
    expect(novo.materialId).toBe(materialId(5));
    expect(novo.id).not.toBe(antigo);
    expect(novo).not.toHaveProperty("linhaId");
    for (const p of quote.propostas) { expect(p.precos).not.toHaveProperty(novo.id); expect(p.precos).not.toHaveProperty(antigo); }
    expect(JSON.stringify(quote.indisponiveis || {})).not.toContain(novo.id);
    expect(quote.itens).toHaveLength(TOTAL_ITENS);
  });

  it("reabrir mantém preços, marcas e participantes, e salvar sem mexer não muda nada", async () => {
    await abrirTela(comCotacao(cotacaoSc0002({ ofertantes: [0, 1, 2, 3], indisponiveis: marcarIndisponiveis([0], [30]), itensSemPreco: [30] })));
    const antes = structuredClone(estado.cotacoes[0]);
    const form = await editar();
    expect(form.querySelectorAll("th.quote-matrix__supplier")).toHaveLength(5);
    expect(todos("button", `Desfazer indisponível · ${ULTIMO_MATERIAL} · ${ALFA}`, form)).toHaveLength(1);
    await salvar(form);
    const depois = estado.cotacoes[0];
    for (const chave of ["itens", "indisponiveis"]) expect(depois[chave]).toEqual(antes[chave]);
    expect(depois.propostas.map(p => [p.id, p.fornecedorId, p.precos, p.documentos])).toEqual(antes.propostas.map(p => [p.id, p.fornecedorId, p.precos, p.documentos]));
    expect((depois.convidados || []).map(c => [c.id, c.fornecedorId])).toEqual((antes.convidados || []).map(c => [c.id, c.fornecedorId]));
  });

  it("recusa salvar por cima da alteração de outra pessoa e mantém o que foi digitado", async () => {
    await abrirTela(comCotacao(cotacaoSc0002()));
    const form = await editar();
    await preencher(campo(`Unitário (R$) · Insumo 0 · ${ALFA}`, form), "99");
    antesDeAplicar = atual => ({ ...atual, cotacoes: atual.cotacoes.map(c => ({ ...c, version: c.version + 1,
      propostas: c.propostas.map(p => (p.id === propostaId(1) ? { ...p, precos: { ...p.precos, [itemCotacaoId(0)]: 7 } } : p)) })) });
    await salvar(form);
    expect(comandos[0].expectedVersion).toBe(1);
    expect(estado.cotacoes[0].propostas[1].precos[itemCotacaoId(0)]).toBe(7);
    expect(estado.cotacoes[0].propostas[0].precos[itemCotacaoId(0)]).toBe(10);
    expect(campo(`Unitário (R$) · Insumo 0 · ${ALFA}`, dialogo("Mapa de cotação")).value).toBe("99");
    expect(ultimoAviso()).toMatch(/alterad/i);
  });

  it("decide por item: um pedido por fornecedor escolhido, com o título da solicitação, e o resto fica pendente", async () => {
    await abrirTela(comCotacao(cotacaoSc0002()));
    const mapa = await abrirMapa();
    await clicar(campo(`Escolher Insumo 0 · ${ALFA}`, mapa));
    await clicar(campo(`Escolher Insumo 1 · ${BETA}`, mapa));
    await clicar(botao("Revisar decisão de 2 itens", mapa));
    const decisao = dialogo("Decisão do mapa de cotação");
    expect(texto(um("section", "Resumo dos pedidos", decisao))).toMatch(/2 pedidos · R\$ 40,00 · 29 itens pendentes/);
    expect(comandos).toHaveLength(0);
    await clicar(botao("Gerar pedidos", decisao));
    await esperar(() => estado.pedidos.length === 2);
    expect(comandos.map(c => c.type)).toEqual([OPERATIONAL_COMMAND.QUOTE_MAP_DECIDED]);
    expect(estado.pedidos.map(p => [p.fornecedorId, p.titulo, p.solicitacaoId, p.itens.map(i => i.materialId), totalDoPedido(p)]).sort()).toEqual([
      [fornecedorId(0), SC_0002_TITULO, "s-2", [materialId(0)], 2000], [fornecedorId(1), SC_0002_TITULO, "s-2", [materialId(1)], 2000]]);
    expect(estado.cotacoes[0].status).toBe("aberta");
  });

  it("trocar o fornecedor de um item atualiza o resumo dos pedidos, que vem antes dos itens", async () => {
    await abrirTela(comCotacao(cotacaoSc0002()));
    const mapa = await abrirMapa();
    await clicar(campo(`Escolher Insumo 0 · ${ALFA}`, mapa));
    await clicar(campo(`Escolher Insumo 1 · ${BETA}`, mapa));
    await clicar(botao("Revisar decisão de 2 itens", mapa));
    const decisao = dialogo("Decisão do mapa de cotação"), resumo = () => um("section", "Resumo dos pedidos", decisao);
    const fornecedor = campo(/^Fornecedor · Insumo 0( ·|$)/, decisao);
    expect(texto(resumo())).toContain("2 pedidos · R$ 40,00");
    expect(resumo().compareDocumentPosition(fornecedor) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Beta cobra R$ 11,00 no insumo 0: 2 × 11 + 2 × 10, agora num pedido só.
    await preencher(fornecedor, propostaId(1));
    expect(texto(resumo())).toContain("1 pedido · R$ 42,00");
    expect(texto(resumo())).not.toContain(ALFA);
    expect(comandos).toHaveLength(0);
  });

  it("aba Documentos mostra o convidado sem preço e anexa o arquivo na participação dele", async () => {
    enviarArquivo.mockReset().mockResolvedValue({ ok: true, item: { id: "arq-1", name: "proposta-gama.pdf", webUrl: "https://example.test/proposta-gama.pdf" } });
    await abrirTela(comCotacao(cotacaoSc0002({ ofertantes: [0, 1] })));
    expect(estado.cotacoes[0].convidados.map(c => c.id)).toContain(propostaId(2));
    const propostas = structuredClone(estado.cotacoes[0].propostas);
    await irPara("Cotar");
    await clicar(botao(/^Comparar propostas · /));
    await clicar(um('[role="tab"]', "Documentos"));
    const doGama = [...document.querySelectorAll(".purchase-quote-documents")].filter(no => texto(no).includes(GAMA));
    expect(doGama).toHaveLength(1);
    const arquivo = doGama[0].querySelector('input[type="file"]');
    Object.defineProperty(arquivo, "files", { value: [new File(["sintético"], "proposta-gama.pdf", { type: "application/pdf" })] });
    await act(async () => { arquivo.dispatchEvent(new Event("change", { bubbles: true })); });
    await clicar(botao("Anexar documento", dialogo("Anexar documento da cotação")));
    await esperar(() => avisos.length > 0);
    expect(ultimoAviso()).toBe("Documento anexado à cotação.");
    expect(enviarArquivo).toHaveBeenCalledTimes(1);
    expect(comandos).toHaveLength(1);
    expect(comandos[0]).toMatchObject({ type: OPERATIONAL_COMMAND.PURCHASE_QUOTE_DOCUMENT_ATTACHED,
      payload: { quoteId: COTACAO_ID, proposalId: propostaId(2), document: { id: "arq-1", url: "https://example.test/proposta-gama.pdf" } } });
    expect(estado.cotacoes[0].convidados.find(c => c.id === propostaId(2)).documentos.map(d => d.id)).toEqual(["doc-2", "arq-1"]);
    expect(estado.cotacoes[0].propostas).toEqual(propostas);
  });

  it.each([
    ["Compras com a cotação aberta", "compras", "aberta", true],
    ["Administração com a cotação aberta", "admin", "aberta", true],
    ["Engenharia com a cotação aberta", "engenheiro", "aberta", false],
    ["Financeiro com a cotação aberta", "financeiro", "aberta", false],
    ["Compras com a cotação decidida", "compras", "decidida", false],
  ])("documentos da cotação: %s", async (_caso, role, status, anexa) => {
    const dados = comCotacao(cotacaoSc0002());
    // Beta fica sem documento; os outros quatro mantêm o seu.
    const propostas = dados.cotacoes[0].propostas.map(p => (p.id === propostaId(1) ? { ...p, documentos: [] } : p));
    await abrirTela({ ...dados, cotacoes: [{ ...dados.cotacoes[0], status, propostas }] }, { ...COMPRAS, role });
    await irPara("Cotar");
    await clicar(botao(/^Comparar propostas · /));
    await clicar(um('[role="tab"]', "Documentos"));
    const cartoes = [...document.querySelectorAll(".purchase-quote-documents")];
    expect(cartoes.map(no => [...no.querySelectorAll("a")].map(a => a.getAttribute("href")))).toEqual(
      [0, 1, 2, 3, 4].map(i => (i === 1 ? [] : [`https://example.test/proposta-${i}.pdf`])));
    expect(cartoes.map(no => no.querySelectorAll('button, input[type="file"]').length > 0)).toEqual(Array(5).fill(anexa));
    expect(cartoes.map(no => /\+ Anexar (documento|outro)/.test(texto(no)))).toEqual(Array(5).fill(anexa));
    expect(cartoes.map(no => texto(no).includes("Nenhum documento"))).toEqual([0, 1, 2, 3, 4].map(i => !anexa && i === 1));
  });

  it("dividir proposta com frete mostra o motivo no lugar do total, antes dos itens, e bloqueia os pedidos", async () => {
    const base = cotacaoSc0002(), preco = [10, 20];
    await abrirTela(comCotacao({ ...base, itens: base.itens.slice(0, 3), propostas: base.propostas.slice(0, 2).map((p, i) => ({ ...p,
      precos: Object.fromEntries([0, 1, 2].map(j => [itemCotacaoId(j), preco[i]])), custoFinal: { ...p.custoFinal, frete: i ? 0 : 5 } })) }));
    const mapa = await abrirMapa();
    await clicar(botao("Usar a sugestão", mapa));
    await clicar(botao("Revisar decisão de 3 itens", mapa));
    const decisao = dialogo("Decisão do mapa de cotação"), fornecedor = campo(/^Fornecedor · Insumo 0( ·|$)/, decisao);
    const regiao = () => { const achadas = [...decisao.querySelectorAll('[role="status"]')].filter(no => /R\$ 65,00|integralmente/.test(texto(no))); expect(achadas).toHaveLength(1); return achadas[0]; };
    const inicial = regiao();
    expect(texto(inicial)).toContain("1 pedido · R$ 65,00");
    expect(botao("Gerar pedidos", decisao).disabled).toBe(false);
    await preencher(fornecedor, propostaId(1));
    // A mesma região troca de conteúdo, para o leitor de tela anunciar.
    expect(regiao()).toBe(inicial);
    expect(texto(inicial)).toMatch(/custos adicionais deve ser comprada integralmente/);
    expect(texto(inicial)).not.toContain("R$ 65,00");
    expect(inicial.compareDocumentPosition(fornecedor) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(botao("Gerar pedidos", decisao).disabled).toBe(true);
    await preencher(fornecedor, propostaId(0));
    expect(regiao()).toBe(inicial);
    expect(texto(inicial)).toContain("1 pedido · R$ 65,00");
    expect(texto(inicial)).not.toContain("integralmente");
    expect(botao("Gerar pedidos", decisao).disabled).toBe(false);
    expect(comandos).toHaveLength(0);
  });

  it("cancelar a decisão volta ao mapa com as escolhas e nada gravado", async () => {
    await abrirTela(comCotacao(cotacaoSc0002()));
    const mapa = await abrirMapa();
    await clicar(campo(`Escolher Insumo 0 · ${EPSILON}`, mapa));
    await clicar(botao("Revisar decisão de 1 item", mapa));
    await clicar(botao("Cancelar", dialogo("Decisão do mapa de cotação")));
    expect(campo(`Escolher Insumo 0 · ${EPSILON}`, dialogo(/^Mapa da cotação/)).checked).toBe(true);
    expect(comandos).toHaveLength(0);
    expect(estado.pedidos).toEqual([]);
  });

  it("um só fornecedor com oferta gera um pedido com os 31 itens e avisa a falta de concorrência", async () => {
    await abrirTela(comCotacao(cotacaoSc0002({ ofertantes: [0] })));
    const mapa = await abrirMapa();
    await clicar(botao("Usar a sugestão", mapa));
    await clicar(botao(`Revisar decisão de ${TOTAL_ITENS} itens`, mapa));
    const decisao = dialogo("Decisão do mapa de cotação");
    expect(texto(decisao)).toMatch(/uma proposta|única proposta/);
    await clicar(botao("Gerar pedidos", decisao));
    await esperar(() => estado.pedidos.length > 0);
    expect(estado.pedidos).toHaveLength(1);
    expect(estado.pedidos[0].itens).toHaveLength(TOTAL_ITENS);
  });

  it("sem oferta em nenhuma linha não há o que decidir nem pedido gerado", async () => {
    const todosItens = Array.from({ length: TOTAL_ITENS }, (_, j) => j);
    await abrirTela(comCotacao(cotacaoSc0002({ ofertantes: [], indisponiveis: marcarIndisponiveis([0, 1, 2, 3, 4], todosItens) })));
    const mapa = await abrirMapa();
    await clicar(botao("Usar a sugestão", mapa));
    expect(botao("Revisar decisão", mapa).disabled).toBe(true);
    expect(estado.pedidos).toEqual([]);
    expect(estado.cotacoes[0].status).toBe("aberta");
  });

  it("mostra a nota do fornecedor no mapa e na decisão", async () => {
    const dados = comCotacao(cotacaoSc0002());
    const recebido = pedidoPlacaAcm({ status: "recebido", previsao: "2026-12-20", itens: [{ id: "pi-acm", materialId: "m-acm", qtd: 4, qtdRecebida: 4, precoUnit: 250, recebimentos: [{ id: "r", data: "2026-12-20", qtd: 4 }] }] });
    await abrirTela({ ...dados, pedidos: [recebido] });
    const mapa = await abrirMapa();
    const coluna = nome => texto([...mapa.querySelectorAll("th.quote-matrix__supplier")].find(th => texto(th).includes(nome)));
    const nota = coluna(BETA).match(/Nota (\d+,\d)/)?.[1];
    expect(nota).toBeDefined();
    expect(coluna(ALFA)).toContain("Nota sem histórico");
    await clicar(campo(`Escolher Insumo 1 · ${BETA}`, mapa));
    await clicar(botao("Revisar decisão de 1 item", mapa));
    const opcoes = [...campo("Fornecedor · Insumo 1 · 2 UN", dialogo("Decisão do mapa de cotação")).options].map(texto);
    expect(opcoes.find(o => o.startsWith(BETA))).toContain(`nota ${nota}`);
  });
});

describe("identificação e contexto", () => {
  it("cotação sem número usa o mesmo código na lista, no mapa e na busca, sem gravar número", async () => {
    await abrirTela(comCotacao(cotacaoSc0002()));
    await irPara("Cotar");
    const codigo = botao(/^Comparar propostas · /).getAttribute("aria-label").split(" · ")[1];
    expect(codigo).toBe("CT-C2");
    await preencher(campo("Buscar cotações"), "ctc2");
    expect(document.getElementById(`purchase-record-${COTACAO_ID}`)).not.toBeNull();
    await preencher(campo("Buscar cotações"), "nada disso");
    expect(document.getElementById(`purchase-record-${COTACAO_ID}`)).toBeNull();
    expect(estado.cotacoes[0].numero || "").toBe("");
    expect(dialogos()).toHaveLength(0);
  });
});

describe("pedido", () => {
  it("o que falta no pedido aparece no próprio campo, com foco, e nada é gravado", async () => {
    await abrirTela(baseSc0002());
    await irPara("Pedidos");
    await clicar(botao("Novo pedido"));
    const form = dialogo("Novo pedido");
    const salvarPedido = () => clicar(botao("Salvar pedido", form));
    await salvarPedido();
    expect(texto(form)).toContain("Selecione o fornecedor.");
    await esperar(() => document.activeElement?.getAttribute("aria-invalid") === "true");
    const seletor = [...form.querySelectorAll("select")].find(s => [...s.options].some(o => o.value === fornecedorId(0)));
    await preencher(seletor, fornecedorId(0));
    expect(texto(form)).not.toContain("Selecione o fornecedor.");
    await salvarPedido();
    expect(texto(form)).toContain("Selecione o material.");
    expect(comandos).toHaveLength(0);
  });
});

describe("reenvio depois de resposta perdida", () => {
  const enviar = async (form, nome) => { const enviados = comandos.length; await clicar(botao(nome, form)); await esperar(() => comandos.length > enviados && !todos("button", /^(Salvando|Enviando|Formalizando)/).length); };
  const casos = [
    ["pedido", "Pedidos", "Novo pedido", /^Salvar pedido$/, "pedidos", async form => {
      const seletor = valor => [...form.querySelectorAll("select")].find(s => [...s.options].some(o => o.value === valor));
      await preencher(seletor(fornecedorId(0)), fornecedorId(0));
      await preencher(seletor(materialId(0)), materialId(0));
      await preencher(todos("input", /^(Qtd|Quantidade)/, form)[0], 2);
    }],
    ["solicitação", "Solicitar", "Nova solicitação", /^(Formalizar|Enviar)/, "solicitacoesCompra", async form => {
      await preencher(campo("Data necessária na obra *", form), "2026-12-28");
      await clicar(botao("Adicionar somente a esta solicitação", form));
      await preencher(campo("Descrição *", form), "Grelha sob medida");
      await preencher(campo("Unidade *", form), "UN");
      await preencher(campo("Quantidade de compra *", form), 2);
    }],
  ];
  it.each(casos)("%s: igual não duplica, corrigido é recusado e janela nova grava outro", async (_nome, area, abre, grava, lista, preencherForm) => {
    await abrirTela(baseSc0002());
    await irPara(area);
    const antes = estado[lista]?.length || 0, novos = () => estado[lista].length - antes;
    const abrir = async () => { await clicar(todos("button", abre)[0]); const form = dialogos().at(-1); await preencherForm(form); return form; };
    let form = await abrir();
    perderResposta = true; await enviar(form, grava);
    expect(novos()).toBe(1);
    await enviar(form, grava);
    expect(dialogos()).toHaveLength(0);
    expect(novos()).toBe(1);
    const [a, b] = comandos;
    expect(b.idempotencyKey).toBe(a.idempotencyKey);
    const ids = c => (c.payload.order || c.payload.request).itens.map(i => [i.id, i.materialId]);
    expect(ids(b)).toEqual(ids(a));
    // Dois registros iguais e confirmados continuam sendo dois.
    form = await abrir(); await enviar(form, grava);
    expect(dialogos()).toHaveLength(0);
    expect(novos()).toBe(2);
    form = await abrir();
    perderResposta = true; await enviar(form, grava);
    await preencher(todos("input", /^(Qtd|Quantidade)/, form)[0], 5);
    await enviar(form, grava);
    expect(comandos.at(-1).idempotencyKey).not.toBe(comandos.at(-2).idempotencyKey);
    expect(dialogos()).toHaveLength(1);
    expect(novos()).toBe(3);
  });
});
