import { describe, expect, it } from "vitest";
import { COM_ETAPAS, COM_JORNADA } from "./legacy-model.js";
import { conversaoComercial, dataNoPeriodo, fatiasDoGrafico, filtrarLeads, gruposDoPipeline, percentualComercial, periodosRelatorio, relatorioComercial, rotuloMes, rotuloPeriodo, ordenarLeads } from "./commercial-overview.js";

describe("agrupamento das etapas (CO-1)", () => {
  it("cada fase do painel lista suas etapas do Pipeline, na ordem, e conta os leads de cada uma", () => {
    const leads = [{ id:"a", etapa:"novo", orcamentoEstimado:100 }, { id:"b", etapa:"primeiro_contato", orcamentoEstimado:50 }, { id:"c", etapa:"proposta_enviada" }];
    const grupos = gruposDoPipeline(leads);
    expect(grupos.map(g => g.label)).toEqual(["Captura", "Qualificação", "Reunião", "Proposta", "Contrato", "Cliente"]);
    expect(grupos[0].etapas.map(e => [e.label, e.qtd])).toEqual([["Novo lead", 1], ["Primeiro contato", 1]]);
    expect(grupos[0]).toMatchObject({ qtd:2, valor:150 });
    expect(grupos[3].qtd).toBe(1);
  });
  it("etapa desconhecida abre um grupo próprio e entra no total", () => {
    const grupos = gruposDoPipeline([{ id:"a", etapa:"etapa_antiga" }, { id:"b", etapa:"novo" }, { id:"c", etapa:"arquivado" }]);
    expect(grupos[0]).toMatchObject({ label:"Etapa antiga", qtd:1 });
    expect(grupos.reduce((s, g) => s + g.qtd, 0)).toBe(2);
  });
  it("com as encerradas, toda etapa visível no Pipeline (menos Arquivado) pertence a exatamente uma fase", () => {
    const etapas = gruposDoPipeline([], { incluirEncerradas:true }).flatMap(g => g.etapas.map(e => e.id));
    const pipeline = COM_ETAPAS.map(([id]) => id).filter(id => id !== "arquivado");
    expect([...etapas].sort()).toEqual([...pipeline].sort());
    expect(new Set(etapas).size).toBe(etapas.length);
    expect(gruposDoPipeline([]).length).toBe(COM_JORNADA.length);
  });
});

describe("período dos números (CO-2)", () => {
  it("escreve o mês por extenso e oferece seletor com mês, ano e histórico", () => {
    expect(rotuloMes("2026-12")).toBe("dezembro de 2026");
    const opcoes = periodosRelatorio("2026-12-24");
    expect(opcoes[0]).toEqual({ value:"tudo", label:"Todo o histórico" });
    expect(opcoes[1]).toEqual({ value:"mes:2026-12", label:"Dezembro de 2026" });
    expect(opcoes[12]).toEqual({ value:"mes:2026-01", label:"Janeiro de 2026" });
    expect(opcoes.at(-1)).toEqual({ value:"ano:2026", label:"Ano de 2026" });
    expect(rotuloPeriodo("mes:2026-11")).toBe("novembro de 2026");
    expect(dataNoPeriodo("2026-11-30T10:00", "mes:2026-11")).toBe(true);
    expect(dataNoPeriodo("", "mes:2026-11")).toBe(false);
  });
  it("o relatório filtra leads pela data de cadastro e vendas pela data de fechamento", () => {
    const usuarios = [{ id:"u", nome:"Ana" }];
    const leads = [{ id:"l1", responsavelId:"u", origem:"Site", etapa:"novo", createdAt:"2026-12-02" }, { id:"l2", responsavelId:"u", origem:"Site", etapa:"novo", createdAt:"2026-11-02" }, { id:"l3", responsavelId:"u", etapa:"novo" }];
    const vendas = [{ id:"v1", leadId:"l2", responsavelId:"u", valor:1000, fechadaEm:"2026-12-10" }];
    const dez = relatorioComercial({ leads, vendas, usuarios, periodo:"mes:2026-12" });
    expect(dez.rotulo).toBe("dezembro de 2026");
    // A venda de dezembro é de um lead de novembro: fica fora da conversão e aparece à parte.
    expect(dez.vendedores).toEqual([{ id:"u", nome:"Ana", leads:1, vendas:1, receita:1000, conversao:0 }]);
    expect(dez.vendasAnteriores).toBe(1);
    // Em novembro, o lead que fechou em dezembro conta como convertido: a conversão é do mês em que o lead entrou.
    expect(relatorioComercial({ leads, vendas, usuarios, periodo:"mes:2026-11" }).vendedores).toEqual([{ id:"u", nome:"Ana", leads:1, vendas:0, receita:0, conversao:100 }]);
    expect(dez.leadsSemData).toBe(1);
    expect(dez.fases.find(f => f.id === "captura").qtd).toBe(1);
    const tudo = relatorioComercial({ leads, vendas, usuarios, periodo:"tudo" });
    expect(tudo.vendedores[0].leads).toBe(3);
    expect(tudo.leadsSemData).toBe(0);
    expect(tudo.vendasAnteriores).toBe(0);
    expect(tudo.vendedores[0].conversao).toBeCloseTo(100 / 3, 6);
  });
  // L11 (27/12/2026): converte o lead do período que virou venda; nunca passa de 100%.
  it("a conversão conta o lead do período que virou venda, nunca passa de 100% e separa as vendas de leads anteriores", () => {
    const usuarios = [{ id:"u", nome:"Ana" }];
    const leads = [{ id:"n1", responsavelId:"u", createdAt:"2026-11-03" }, { id:"n2", responsavelId:"u", createdAt:"2026-11-20" },
      { id:"o1", responsavelId:"u", createdAt:"2026-10-05" }, { id:"o2", responsavelId:"u", createdAt:"2026-09-05" }];
    const venda = (id, leadId) => ({ id, leadId, responsavelId:"u", valor:100, fechadaEm:"2026-11-25" });
    const vendas = [venda("v1", "n1"), venda("v2", "o1"), venda("v3", "o2"), venda("v4", "n1")];
    // Antes: 4 vendas ÷ 2 leads = 200%. Agora: 1 dos 2 leads de novembro virou venda = 50%.
    const nov = relatorioComercial({ leads, vendas, usuarios, periodo:"mes:2026-11" });
    expect(nov.vendedores[0]).toMatchObject({ leads:2, vendas:4, conversao:50 });
    expect(nov.vendasAnteriores).toBe(2);
    expect(conversaoComercial(leads, vendas)).toBe(75);
    expect(conversaoComercial([], vendas)).toBe(0);
    expect(conversaoComercial(leads, [])).toBe(0);
    expect(conversaoComercial([{ id:"x" }], [venda("a", "x"), venda("b", "x"), venda("c", "")])).toBe(100);
  });
});

describe("percentual e filtros", () => {
  it("percentual com vírgula e uma casa, inclusive zero", () => {
    expect(percentualComercial(0)).toBe("0,0%");
    expect(percentualComercial(12.345)).toBe("12,3%");
    expect(percentualComercial(NaN)).toBe("0,0%");
  });
  it("filtra leads por etapa, responsável, temperatura e busca sem acento", () => {
    const leads = [{ id:"a", nome:"José", etapa:"novo", responsavelId:"u", temperatura:"morno" }, { id:"b", nome:"Ana", etapa:"qualificacao", responsavelId:"", temperatura:"quente" }];
    expect(filtrarLeads(leads, { busca:"jose" }).map(l => l.id)).toEqual(["a"]);
    expect(filtrarLeads(leads, { etapa:"qualificacao" }).map(l => l.id)).toEqual(["b"]);
    expect(filtrarLeads(leads, { responsavelId:"sem" }).map(l => l.id)).toEqual(["b"]);
    const agora = Date.parse("2026-12-26"), acoes = [{ id:"dia", etapa:"novo", proximaAtividadeEm:"2027-01-01" }, { id:"atr", etapa:"novo", proximaAtividadeEm:"2026-12-01" }, { id:"sem", etapa:"novo" }, { id:"fim", etapa:"perdido" }];
    expect(filtrarLeads(acoes, {}, agora).map(l => l.id)).toEqual(["atr", "dia", "sem", "fim"]);
    expect(filtrarLeads(acoes, { acao:"sem" }, agora).map(l => l.id)).toEqual(["sem"]);
    expect(filtrarLeads(acoes, { acao:"atrasada" }, agora).map(l => l.id)).toEqual(["atr"]);
    expect(filtrarLeads(leads, { temperatura:"morno" }).map(l => l.id)).toEqual(["a"]);
  });
});

describe("revisão de 24/12/2026", () => {
  it("venda de lead excluído mantém a origem do lead (R1), sem contar o lead excluído", () => {
    const excluido = { id:"x", origem:"Site", etapa:"novo", deletedAt:"2026-12-20", createdAt:"2026-12-01" };
    const visivel = { id:"y", origem:"Indicação", etapa:"novo", createdAt:"2026-12-01" };
    const vendas = [{ id:"v", leadId:"x", valor:500, fechadaEm:"2026-12-05" }];
    const rel = relatorioComercial({ leads:[visivel], todosLeads:[excluido, visivel], vendas, periodo:"tudo" });
    expect(rel.origens).toEqual([{ origem:"Indicação", leads:1, vendas:0, receita:0 }, { origem:"Site", leads:0, vendas:1, receita:500 }]);
  });
  it("pizza com mais categorias que cores agrupa as menores em Outras e lista quais são (R2)", () => {
    const linhas = Array.from({ length:10 }, (_, i) => ({ name:`O${i + 1}`, value:10 - i }));
    const fatias = fatiasDoGrafico(linhas, 8);
    expect(fatias).toHaveLength(8);
    expect(new Set(fatias.map(f => f.indice)).size).toBe(8);
    expect(fatias.at(-1)).toMatchObject({ name:"Outras", value:3 + 2 + 1, inclui:["O8", "O9", "O10"] });
    expect(fatias[0].pct).toBeCloseTo(10 / 55 * 100);
  });
});

describe("ordem de Relacionamentos", () => {
  const leads = [
    { id:"sem", nome:"Caio", etapa:"novo", orcamentoEstimado:5 },
    { id:"perdido", nome:"Bia", etapa:"perdido", proximaAtividadeEm:"2020-01-01", orcamentoEstimado:9 },
    { id:"tarde", nome:"Ana", etapa:"novo", proximaAtividadeEm:"2027-02-01" },
    { id:"cedo", nome:"Édna", etapa:"novo", proximaAtividadeEm:"2026-02-01", orcamentoEstimado:"7" },
  ];
  const ids = ordem => ordenarLeads(leads, ordem).map(lead => lead.id);
  it("ordena por ação, nome e valor sem alterar a lista", () => {
    const antes = JSON.stringify(leads);
    expect(ids("acao")).toEqual(["cedo", "tarde", "sem", "perdido"]);
    expect(ids("nome")).toEqual(["tarde", "perdido", "sem", "cedo"]);
    expect(ids("valor")).toEqual(["perdido", "cedo", "sem", "tarde"]);
    expect(JSON.stringify(leads)).toBe(antes);
  });
});
