// CMP-VOBI RF03/RF04: matriz de cotação exercitada pela tela, com a SC-0002 sintética.
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  COTACAO_ID, cotacaoSc0002, fornecedorId, fornecedoresSc0002, itemCotacaoId, marcarIndisponiveis, materiaisSc0002,
  NOMES_FORNECEDORES, precoCaso, propostaId, ULTIMO_MATERIAL,
} from "../test-fixtures/sc-0002-31x5.js";
import { botao, campo, clicar, desmontarTudo, dialogo, montar, preencher, texto, todos, um } from "../test-fixtures/dom.js";
import QuoteMatrix from "./QuoteMatrix.jsx";
import { CostComparison } from "./PurchaseFinalCost.jsx";

const ZERO = { frete: 0, desconto: 0, impostos: 0, despesas: 0 };
const EXTRAS = Array.from({ length: 6 }, (_, k) => ({ id: `x-${k}`, nome: `Fornecedor extra ${k}`, ativo: true }));
const FORNECEDORES = [...fornecedoresSc0002(), ...EXTRAS];
const [ALFA, BETA, GAMA] = NOMES_FORNECEDORES;
let atual, selecao, novos;

// Recorte pequeno da SC-0002: `itens` linhas e `fornecedores` colunas, com os preços do caso.
const recorte = (itens, fornecedores, extra = {}) => {
  const cotacao = cotacaoSc0002();
  return { ...cotacao, status: "aberta", itens: cotacao.itens.slice(0, itens), propostas: cotacao.propostas.slice(0, fornecedores)
    .map(p => ({ ...p, documentos: [], precos: Object.fromEntries(Object.entries(p.precos).slice(0, itens)) })), ...extra };
};
function Tela({ inicial, visiveis = null, ...props }) {
  const [valor, setValor] = useState(inicial);
  const [escolhas, setEscolhas] = useState({});
  atual = valor; selecao = escolhas;
  return <QuoteMatrix value={valor} onChange={setValor} selecao={escolhas} onSelecaoChange={setEscolhas} fornecedores={FORNECEDORES}
    materiais={materiaisSc0002()} itensVisiveis={visiveis} novoId={() => `novo-${++novos}`} {...props} />;
}
const abrir = (inicial, props) => montar(<Tela inicial={inicial} {...props} />);
const menuDe = nome => um("summary", `Mais ações de ${nome}`).closest("details");
const colunas = () => [...document.querySelectorAll("thead th")].slice(1);
// Condições de um fornecedor em "Subtotal e detalhes"; o traço é lido como "Não se aplica".
const TRACO = "—Não se aplica";
const condicoes = (coluna, extras = []) => Object.fromEntries(["Frete", "Prazo de entrega", "Pagamento", ...extras]
  .map(nome => [nome, texto(um("tfoot th", nome).closest("tr").querySelectorAll("td")[coluna])]));
const prazoNoCabecalho = coluna => texto(colunas()[coluna].querySelector(".quote-matrix__extra"));
const precos = () => Object.fromEntries(atual.propostas.map(p => [p.id, p.precos]));

beforeEach(() => { novos = 0; });
afterEach(desmontarTudo);

describe("fornecedores dinâmicos", () => {
  it("vai de 2 a 3, 5 e 10 colunas, com foco no seletor novo e sem alterar preço de ninguém", async () => {
    await abrir(recorte(3, 2));
    const antes = structuredClone(precos());
    for (let total = 3; total <= 10; total += 1) {
      await clicar(botao("+ Adicionar fornecedor"));
      const seletor = campo(`Fornecedor ${total}`);
      expect(document.activeElement).toBe(seletor);
      await preencher(seletor, FORNECEDORES[total - 1].id);
      if ([3, 5, 10].includes(total)) {
        expect(colunas()).toHaveLength(total);
        expect(texto(document.querySelector(".quote-matrix h3"))).toBe(`Fornecedores (${total})`);
      }
    }
    expect(precos()).toMatchObject(antes);
    expect(new Set(atual.propostas.map(p => p.id)).size).toBe(10);
    // Quem já está em outra coluna não é oferecido de novo.
    expect([...campo("Fornecedor 10").options].map(o => o.value)).not.toContain(fornecedorId(0));
  });

  it("o aviso de coluna nova some quando o fornecedor é escolhido", async () => {
    await abrir(recorte(2, 2));
    await clicar(botao("+ Adicionar fornecedor"));
    expect(texto(document.body)).toMatch(/Nova coluna de fornecedor adicionada/);
    await preencher(campo("Fornecedor 3"), FORNECEDORES[2].id);
    expect(texto(document.body)).not.toMatch(/Nova coluna de fornecedor adicionada/);
  });

  it("apagar os preços no rascunho não libera trocar o fornecedor já salvo", async () => {
    await abrir(recorte(1, 2));
    await preencher(campo(`Unitário (R$) · Insumo 0 · ${ALFA}`), "");
    await preencher(campo("Fornecedor 1"), FORNECEDORES[4].id);
    expect(atual.propostas[0].fornecedorId).toBe(fornecedorId(0));
    expect(texto(document.body)).toMatch(/use Adicionar fornecedor/);
  });

  it("remover a coluna do meio mantém os ids e os preços das demais", async () => {
    await abrir(recorte(3, 5));
    const antes = structuredClone(precos());
    await clicar(botao("Remover fornecedor", menuDe(GAMA)));
    await clicar(botao("Remover fornecedor", dialogo("Remover fornecedor da cotação?")));
    expect(atual.propostas.map(p => [p.id, p.fornecedorId])).toEqual([0, 1, 3, 4].map(i => [propostaId(i), fornecedorId(i)]));
    delete antes[propostaId(2)];
    expect(precos()).toEqual(antes);
    expect(campo(`Unitário (R$) · Insumo 1 · ${NOMES_FORNECEDORES[3]}`).value).toBe(String(precoCaso(3, 1)));
  });

  it("não remove fornecedor com item já decidido e diz por quê", async () => {
    const cotacao = recorte(2, 3);
    await abrir({ ...cotacao, decisoes: { [itemCotacaoId(0)]: { propostaId: propostaId(0), fornecedorId: fornecedorId(0), pedidoId: "p-1" } } });
    expect(botao("Remover fornecedor", menuDe(ALFA)).disabled).toBe(true);
    expect(texto(menuDe(ALFA))).toMatch(/Remoção bloqueada: /);
    expect(botao("Remover fornecedor", menuDe(BETA)).disabled).toBe(false);
  });

  it("avisa quando há menos de dois fornecedores escolhidos, sem contar coluna vazia", async () => {
    await abrir(recorte(1, 1));
    const aviso = () => /ao menos 2 fornecedores/.test(texto(document.body));
    await clicar(botao("+ Adicionar fornecedor"));
    expect(aviso()).toBe(true);
    await preencher(campo("Fornecedor 2"), fornecedorId(1));
    expect(aviso()).toBe(false);
  });
});

describe("indisponibilidade", () => {
  it("célula com preço pede confirmação, apaga só aquele preço, sai da escolha e pode ser desfeita", async () => {
    await abrir(recorte(2, 2));
    await clicar(botao(`Selecionar itens disponíveis · ${ALFA}`));
    expect(selecao).toEqual({ [itemCotacaoId(0)]: propostaId(0), [itemCotacaoId(1)]: propostaId(0) });
    await clicar(botao(`Marcar indisponível · Insumo 0 · ${ALFA}`));
    expect(atual.indisponiveis?.[propostaId(0)]).toBeUndefined();
    const confirmar = dialogo("Marcar item como indisponível?");
    await preencher(campo(/^Motivo \(opcional\)/, confirmar), "Fora de linha");
    await clicar(botao("Marcar indisponível", confirmar));
    expect(atual.indisponiveis[propostaId(0)][itemCotacaoId(0)].motivo).toBe("Fora de linha");
    expect(atual.propostas[0].precos).toEqual({ [itemCotacaoId(1)]: precoCaso(0, 1) });
    expect(atual.propostas[1].precos[itemCotacaoId(0)]).toBe(precoCaso(1, 0));
    expect(selecao).toEqual({ [itemCotacaoId(1)]: propostaId(0) });
    expect(texto(document.body)).toContain("Motivo: Fora de linha");
    await clicar(botao(`Desfazer indisponível · Insumo 0 · ${ALFA}`));
    expect(atual.indisponiveis).toEqual({});
    expect(campo(`Unitário (R$) · Insumo 0 · ${ALFA}`).value).toBe("");
  });

  it("coluna inteira avisa quantos preços apaga; desfazer o lote mantém a marca individual anterior", async () => {
    const inicial = recorte(3, 2);
    delete inicial.propostas[0].precos[itemCotacaoId(2)];
    await abrir(inicial);
    await clicar(botao(`Marcar indisponível · Insumo 2 · ${ALFA}`));
    await clicar(botao("Marcar todos como indisponíveis", menuDe(ALFA)));
    const lote = dialogo("Marcar todos como indisponíveis?");
    expect(texto(lote)).toMatch(/2 preços preenchidos serão apagados/);
    await clicar(botao("Marcar 2 itens", lote));
    expect(Object.keys(atual.indisponiveis[propostaId(0)])).toHaveLength(3);
    expect(atual.propostas.map(p => p.id)).toContain(propostaId(0));
    expect(texto(colunas()[0])).toContain("Todos os itens indisponíveis");
    await clicar(botao("Desfazer marcação em lote", menuDe(ALFA)));
    expect(Object.keys(atual.indisponiveis[propostaId(0)])).toEqual([itemCotacaoId(2)]);
  });

  it("com busca ativa, o lote marca só os itens visíveis e avisa", async () => {
    await abrir(recorte(4, 2), { visiveis: [itemCotacaoId(3)] });
    expect(document.querySelectorAll("tbody tr")).toHaveLength(1);
    await clicar(botao("Marcar todos como indisponíveis", menuDe(BETA)));
    const lote = dialogo("Marcar todos como indisponíveis?");
    expect(texto(lote)).toContain("A busca está ativa");
    await clicar(botao("Marcar 1 item", lote));
    expect(Object.keys(atual.indisponiveis[propostaId(1)])).toEqual([itemCotacaoId(3)]);
    expect(Object.keys(atual.propostas[1].precos)).toHaveLength(3);
  });

  it("fornecedor todo indisponível não leva 'Menor preço' e não impede outro de levar", async () => {
    // No insumo 0, o Alfa seria o mais barato (R$ 10) se a marca não vencesse o preço.
    const inicial = recorte(1, 2, { indisponiveis: { [propostaId(0)]: { [itemCotacaoId(0)]: {} } } });
    await abrir(inicial);
    const [alfa, beta] = document.querySelectorAll("tbody td");
    expect(texto(alfa)).toContain("Indisponível");
    expect(texto(alfa)).not.toContain("Menor preço");
    expect(texto(beta)).toContain("Menor preço");
    expect(campo(`Escolher Insumo 0 · ${ALFA}`).disabled).toBe(true);
  });

  it("fornecedor todo indisponível não oferece selecionar itens nem mostra frete, prazo e pagamento", async () => {
    const inicial = recorte(2, 2, { indisponiveis: marcarIndisponiveis([0], [0, 1]) });
    inicial.propostas = inicial.propostas.map((p, i) => ({ ...p, prazoDias: 4 + i, condicoesPagamento: "28 dias", custoFinal: { ...ZERO, frete: 50 + i } }));
    await abrir(inicial);
    // O botão do Alfa só guarda a altura do cabeçalho: o CSS esconde `data-vazio`, e o e2e confere a visibilidade real.
    expect(todos("button", /^Selecionar itens disponíveis/).map(no => [no.getAttribute("aria-label"), no.hasAttribute("data-vazio")])).toEqual([
      [`Selecionar itens disponíveis · ${ALFA}`, true], [`Selecionar itens disponíveis · ${BETA}`, false]]);
    expect([0, 1].map(prazoNoCabecalho)).toEqual(["Prazo —", "5 dias"]);
    await clicar(botao("Subtotal e detalhes"));
    expect(condicoes(0)).toEqual({ Frete: TRACO, "Prazo de entrega": TRACO, Pagamento: TRACO });
    expect(condicoes(1)).toEqual({ Frete: "R$ 51,00", "Prazo de entrega": "5 dias", Pagamento: "28 dias" });
  });

  it("fornecedor aguardando mantém as condições já digitadas; só o que está vazio vira traço", async () => {
    const inicial = recorte(2, 3);
    Object.assign(inicial.propostas[0], { precos: {}, prazoDias: 7, condicoesPagamento: "28 dias", custoFinal: { frete: 50 } });
    Object.assign(inicial.propostas[1], { precos: {}, prazoDias: "", condicoesPagamento: "", custoFinal: {} });
    await abrir(inicial);
    expect(texto(colunas()[0])).toContain("Aguardando");
    expect([0, 1].map(prazoNoCabecalho)).toEqual(["7 dias", "Prazo —"]);
    await clicar(botao("Subtotal e detalhes"));
    expect(condicoes(0, ["Desconto"])).toEqual({ Frete: "R$ 50,00", "Prazo de entrega": "7 dias", Pagamento: "28 dias", Desconto: TRACO });
    expect(condicoes(1)).toEqual({ Frete: TRACO, "Prazo de entrega": TRACO, Pagamento: TRACO });
  });

  it("explica por que não dá para marcar todos como indisponíveis", async () => {
    const inicial = recorte(2, 3, { indisponiveis: marcarIndisponiveis([0], [0, 1]),
      respostasFornecedor: [{ id: "r-1", proposalId: propostaId(1), fornecedorId: fornecedorId(1), status: "pendente" }] });
    await abrir(inicial);
    await clicar(botao("+ Adicionar fornecedor"));
    const marcacao = menu => [botao("Marcar todos como indisponíveis", menu).disabled, texto(menu).match(/Marcação bloqueada: [^.]+\./)?.[0]];
    expect(marcacao(menuDe(ALFA))).toEqual([true, "Marcação bloqueada: nenhum item a marcar."]);
    expect(marcacao(menuDe(BETA))).toEqual([true, "Marcação bloqueada: revise a resposta recebida."]);
    expect(marcacao(menuDe(GAMA))).toEqual([false, undefined]);
    expect(marcacao(menuDe("Fornecedor não escolhido"))).toEqual([true, "Marcação bloqueada: escolha o fornecedor."]);
  });
});

describe("estados, escolha e consulta", () => {
  it("distingue recusa, convite sem resposta e resposta em revisão", async () => {
    const inicial = recorte(2, 4);
    inicial.propostas[1].precos = {};
    inicial.propostas[2].precos = {};
    const cotacao = { ...inicial, id: COTACAO_ID, indisponiveis: marcarIndisponiveis([1], [0, 1]),
      respostasFornecedor: [{ id: "r-1", proposalId: propostaId(3), propostaId: propostaId(3), fornecedorId: fornecedorId(3), status: "pendente", payload: { precos: { [itemCotacaoId(0)]: 1 } } }] };
    await abrir(cotacao, { readOnly: true });
    const estado = i => texto(colunas()[i].querySelector(".arcd-badge,[class*=badge]") || colunas()[i]);
    const [completo, recusa, convite, revisao] = [0, 1, 2, 3].map(estado);
    expect(new Set([completo, recusa, convite, revisao]).size).toBe(4);
    expect(recusa).toContain("Todos os itens indisponíveis");
    expect(convite).toMatch(/Aguardando/);
    expect(revisao).toMatch(/revis/i);
  });

  it("escolha é exclusiva por item e pode voltar a pendente", async () => {
    await abrir(recorte(2, 3));
    await clicar(campo(`Escolher Insumo 0 · ${ALFA}`));
    await clicar(campo(`Escolher Insumo 0 · ${GAMA}`));
    expect(selecao).toEqual({ [itemCotacaoId(0)]: propostaId(2) });
    await clicar(botao("Deixar pendente · Insumo 0"));
    expect(selecao).toEqual({});
  });

  it("na consulta não há edição de preço, marca nem fornecedor", async () => {
    await abrir(recorte(2, 3), { readOnly: true });
    expect(todos("input", /^Unitário/)).toHaveLength(0);
    expect(todos("button", /indisponível|Adicionar fornecedor|^Remover/i)).toHaveLength(0);
    expect(texto(document.body)).toContain(ALFA);
  });

  it("mostra os 31 itens da SC-0002, com o último material na última linha", async () => {
    await abrir({ ...cotacaoSc0002(), status: "aberta" });
    const linhas = document.querySelectorAll("tbody tr");
    expect(linhas).toHaveLength(31);
    expect(texto(linhas[30])).toContain(ULTIMO_MATERIAL);
  });

  it("menor custo final só aparece entre cestas completas, considerando o frete", async () => {
    const inicial = recorte(2, 2);
    inicial.propostas = [{ ...inicial.propostas[0], precos: { [itemCotacaoId(0)]: 10, [itemCotacaoId(1)]: 10 }, custoFinal: { ...ZERO, frete: 50 } },
      { ...inicial.propostas[1], precos: { [itemCotacaoId(0)]: 12, [itemCotacaoId(1)]: 12 } }];
    const nome = id => FORNECEDORES.find(f => f.id === id).nome;
    const { atualizar } = await montar(<CostComparison quote={inicial} supplierName={nome} />);
    const destacados = () => [...document.querySelectorAll("*")].filter(no => !no.children.length && texto(no).startsWith("Menor custo final"));
    expect(destacados()).toHaveLength(1);
    expect(texto(destacados()[0].closest("article,li,tr,section,div"))).not.toContain(ALFA);
    const parcial = structuredClone(inicial);
    delete parcial.propostas[1].precos[itemCotacaoId(1)];
    await atualizar(<CostComparison quote={parcial} supplierName={nome} />);
    expect(destacados()).toHaveLength(0);
  });
});
