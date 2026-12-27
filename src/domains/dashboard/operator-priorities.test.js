import { describe, expect, it } from "vitest";
import { construirFilaOperador, obrasDoDiarioNoDashboard } from "./operator-priorities.js";

const colors = { blue: "blue", orange: "orange", purple: "purple", red: "red", yellowD: "yellow", green: "green" };
const date = "2026-11-25";
const data = {
  obras: [
    { id: "a", name: "Obra Alfa", status: "active", engineerId: "eng" },
    { id: "b", name: "Obra Beta", status: "active", engineerId: "other" },
    { id: "c", name: "Obra encerrada", status: "done", engineerId: "eng" },
  ],
  employees: [{ id: "ea", obra: "a" }, { id: "eb", obra: "b" }],
  transacoes: [{ status: "pendente" }],
};

describe("fila de prioridades do Dashboard", () => {
  it("mantém obra, data, ordenação e abas autorizadas no recorte de Engenharia", () => {
    const user = { id: "eng", role: "engenheiro", obraId: "a" };
    const queue = construirFilaOperador(data, user, colors, date);
    expect(queue.map(item => item.id)).toEqual(["ponto-hoje", "rdo-hoje"]);
    for (const item of queue) {
      expect(item).toMatchObject({ obraId: "a", names: ["Obra Alfa"], date, quantidade: 1 });
    }
  });

  it("usa a atribuição de Engenharia e mantém o fallback para obras ativas", () => {
    expect(obrasDoDiarioNoDashboard(data, { id: "eng", role: "engenheiro" }).map(item => item.id)).toEqual(["a"]);
    expect(obrasDoDiarioNoDashboard(data, { id: "unknown", role: "engenheiro" }).map(item => item.id)).toEqual(["a","b"]);
    expect(construirFilaOperador(data, { id: "observer", role: "visualizador" }, colors, date)).toEqual([]);
  });
});

// L12 (26/12/2026): obra pausada não conta como diário pendente, como no Modo TV.
describe("diário do dia e obra pausada", () => {
  const comPausada = { ...data, obras: [...data.obras, { id: "p", name: "Obra Parada", status: "paused", engineerId: "eng" }] };
  const admin = { id: "adm", role: "admin" };
  it("a pendência conta só as obras em operação sem diário concluído", () => {
    const item = construirFilaOperador(comPausada, admin, colors, date).find(i => i.id === "rdo-hoje");
    expect(item).toMatchObject({ quantidade: 2, detalhe: "2 obras sem diário concluído" });
    expect(item.registros.map(r => r.obraId)).toEqual(["a", "b"]);
  });
  it("a obra pausada continua no recorte do Placar e nas demais pendências da obra", () => {
    expect(obrasDoDiarioNoDashboard(comPausada, admin).map(o => o.id)).toEqual(["a", "b", "p"]);
  });
});

describe("fila completa do administrador", () => {
  const full = {
    ...data,
    employees: [{ id: "ea", obra: "a", pixKey: "x", dailyRate: 100 }, { id: "eb", obra: "b" }],
    attendance: { ea: { [date]: { status: "P" } } },
    rdos: [{ obraId: "a", data: date, status: "concluido" }],
    qualidadeRegistros: [{ obraId: "a", status: "reprovada" }, { obraId: "b", status: "aprovada" }],
    conferencias: [{ obraId: "b", pendencias: [{ status: "aberta", impacto: "critico", fotos: [] }, { status: "resolvida" }] }],
    solicitacoesCompra: [{ obraId: "a", status: "enviada", prioridade: "urgente", necessidade: "2026-11-20" }, { status: "rascunho" }],
    pedidos: [{ obraId: "b", status: "parcial", previsao: "2026-11-01" }, { status: "recebido" }],
    transacoes: [{ status: "pendente" }, { status: "conciliada" }],
    licencas: [{ obraId: "a", validade: "2026-11-01" }, { obraId: "b", validade: "2026-12-20" }, { obraId: "a", validade: "2027-06-01" }, { obraId: "b", validade: "" }],
    instanciasAprovacao: [
      { status: "em_andamento", snapshotPolitica: { etapas: [{}] }, resultadosEtapas: [{ status: "em_andamento", aprovadoresElegiveis: [{ id: "adm" }] }] },
      { status: "em_andamento", snapshotPolitica: { etapas: [{}] }, resultadosEtapas: [{ status: "em_andamento", aprovadoresElegiveis: [{ id: "outro" }] }] },
    ],
    materiais: [{ id: "m1", estoqueMin: 10 }],
    movEstoque: [{ obraId: "a", materialId: "m1", tipo: "entrada", qtd: 4 }],
    notasFiscais: [{ obraId: "a", status: "recebida", divergencias: ["qtd"] }],
    medicoes: [{ obraId: "a", valorPrevisto: 1000, dataVencimento: "2026-11-01" }, { obraId: "b", valorPrevisto: 500, dataVencimento: "2026-12-31" }],
    comercial: {
      atividades: [{ status: "pendente", dataHora: "2020-01-01T10:00:00Z" }, { status: "concluida" }],
      leads: [{ etapa: "contato" }, { etapa: "perdido" }, { etapa: "proposta", proximaAtividadeEm: "2026-12-01" }],
    },
  };
  const queue = construirFilaOperador(full, { id: "adm", role: "admin" }, colors, date);
  const byId = Object.fromEntries(queue.map(item => [item.id, item]));

  it("material abaixo do mínimo que já está todo pedido sai da pendência de reposição", () => {
    const pedido = { id: "p1", obraId: "a", status: "enviado", itens: [{ materialId: "m1", qtd: 6, qtdRecebida: 0 }] };
    const fila = construirFilaOperador({ ...full, pedidos: [pedido] }, { id: "adm", role: "admin" }, colors, date);
    expect(fila.find(item => item.id === "estoque-minimo")).toBeUndefined();
  });

  it("inclui cada setor com a contagem e a severidade do pior caso", () => {
    expect(byId["rdo-hoje"]).toMatchObject({ quantidade: 1, severidade: 2 });
    expect(byId["ponto-hoje"]).toMatchObject({ quantidade: 1, severidade: 2 });
    expect(byId.qualidade).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId.patologias).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId.solicitacoes).toMatchObject({ quantidade: 1, severidade: 3, detalhe: expect.stringContaining("1 urgente") });
    expect(byId.pedidos).toMatchObject({ quantidade: 1, severidade: 3, detalhe: expect.stringContaining("1 entrega atrasada") });
    expect(byId.licencas).toMatchObject({ quantidade: 2, severidade: 3, detalhe: "1 licença vencida" });
    expect(byId.aprovacoes).toMatchObject({ quantidade: 1, severidade: 3, tab: "aprov_pend" });
    expect(byId["estoque-minimo"]).toMatchObject({ quantidade: 1, tab: "est" });
    expect(byId.conciliacao).toMatchObject({ quantidade: 1, severidade: 2 });
    expect(byId.fiscal).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId.medicoes).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId["rh-ponto"]).toMatchObject({ quantidade: 1 });
    expect(byId["rh-cadastro"]).toMatchObject({ quantidade: 1, detalhe: "1 sem PIX · 1 sem diária" });
    expect(byId["comercial-atividades"]).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId["comercial-leads"]).toMatchObject({ quantidade: 1, severidade: 2 });
  });

  it("ordena por severidade e depois por quantidade", () => {
    const sev = queue.map(item => item.severidade);
    expect(sev).toEqual([...sev].sort((a, b) => b - a));
  });

  it("financeiro vê Financeiro e Compras, sem Engenharia, RH ou Comercial", () => {
    const fin = new Set(construirFilaOperador(full, { id: "f", role: "financeiro" }, colors, date).map(item => item.setor));
    expect(fin).toEqual(new Set(["Financeiro", "Compras"]));
  });

  it("mostra a quem acessa o Financeiro os títulos a pagar vencidos e dos próximos 7 dias", () => {
    const nota = (id, vencimento, valor) => ({ id, obraId: "a", numero: id, status: "aprovada", fornecedorId: "f", valorBruto: valor, valorLiquido: valor, emissao: "2026-10-20", vencimento, pagamentos: [], rateios: [] });
    const base = { obras: data.obras, fornecedores: [{ id: "f", nome: "Fornecedor" }], notasFiscais: [nota("n1", "2026-11-01", 1000), nota("n2", "2026-11-28", 500), nota("n3", "2027-02-01", 700)] };
    const item = construirFilaOperador(base, { id: "f", role: "financeiro" }, colors, date).find(row => row.id === "a-pagar");
    expect(item).toMatchObject({ quantidade: 2, severidade: 3, tab: "fin", date: "2026-11-01" });
    expect(item.detalhe).toContain("1 título vencido");
    expect(item.detalhe).toContain("1.500,00");
    expect(construirFilaOperador(base, { id: "e", role: "engenheiro" }, colors, date).some(row => row.id === "a-pagar")).toBe(false);
  });

  it("lista os registros de cada pendência, do mais antigo ao mais novo, com o caminho para abrir", () => {
    const base = {
      obras: data.obras,
      pedidos: [
        { id: "p2", numero: "PC-2", obraId: "a", status: "enviado", previsao: "2026-12-05" },
        { id: "p1", numero: "PC-1", obraId: "b", status: "parcial", previsao: "2026-11-10" },
        { id: "p0", numero: "PC-0", obraId: "a", status: "recebido" },
      ],
      notasFiscais: [{ id: "n1", numero: "55", obraId: "a", status: "recebida", fornecedorNome: "Cimentos Sul", divergencias: ["qtd"] }],
      licencas: [{ obraId: "a", validade: "2026-11-01" }],
    };
    const fila = Object.fromEntries(construirFilaOperador(base, { id: "adm", role: "admin" }, colors, date).map(item => [item.id, item]));
    expect(fila.pedidos.registros.map(r => r.rotulo)).toEqual(["Pedido PC-1", "Pedido PC-2"]);
    expect(fila.pedidos.registros[0]).toMatchObject({ detalhe: "Entrega atrasada · Obra Beta", data: "2026-11-10", obraId: "b", abrir: { action: "open-order", record: { pedidoId: "p1" } } });
    expect(fila.pedidos.registros[1].detalhe).toBe("Aguardando entrega · Obra Alfa");
    expect(fila.fiscal.registros[0]).toMatchObject({ rotulo: "Nota 55", detalhe: "Com divergência · Cimentos Sul", abrir: { action: "review-purchase-invoice", record: { invoiceId: "n1" } } });
    expect(fila.licencas.registros[0]).toMatchObject({ rotulo: "Obra Alfa", detalhe: "Licença vencida", data: "2026-11-01" });
  });

  it("limita a 20 registros por pendência sem alterar a contagem", () => {
    const pedidos = Array.from({ length: 25 }, (_, n) => ({ id: `p${n}`, numero: `PC-${n}`, obraId: "a", status: "enviado", previsao: "2026-12-30" }));
    const item = construirFilaOperador({ obras: data.obras, pedidos }, { id: "adm", role: "admin" }, colors, date).find(row => row.id === "pedidos");
    expect(item.quantidade).toBe(25);
    expect(item.registros).toHaveLength(20);
  });
});
