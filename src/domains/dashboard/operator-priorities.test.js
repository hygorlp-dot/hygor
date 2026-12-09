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
    notasFiscais: [{ obraId: "a", status: "recebida", divergencias: ["qtd"] }],
    medicoes: [{ obraId: "a", valorPrevisto: 1000, dataVencimento: "2026-11-01" }, { obraId: "b", valorPrevisto: 500, dataVencimento: "2026-12-31" }],
    comercial: {
      atividades: [{ status: "pendente", dataHora: "2020-01-01T10:00:00Z" }, { status: "concluida" }],
      leads: [{ etapa: "contato" }, { etapa: "perdido" }, { etapa: "proposta", proximaAtividadeEm: "2026-12-01" }],
    },
  };
  const queue = construirFilaOperador(full, { id: "adm", role: "admin" }, colors, date);
  const byId = Object.fromEntries(queue.map(item => [item.id, item]));

  it("inclui cada setor com a contagem e a severidade do pior caso", () => {
    expect(byId["rdo-hoje"]).toMatchObject({ quantidade: 1, severidade: 2 });
    expect(byId["ponto-hoje"]).toMatchObject({ quantidade: 1, severidade: 2 });
    expect(byId.qualidade).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId.patologias).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId.solicitacoes).toMatchObject({ quantidade: 1, severidade: 3, detalhe: expect.stringContaining("1 urgente") });
    expect(byId.pedidos).toMatchObject({ quantidade: 1, severidade: 2 });
    expect(byId.conciliacao).toMatchObject({ quantidade: 1, severidade: 2 });
    expect(byId.fiscal).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId.medicoes).toMatchObject({ quantidade: 1, severidade: 3 });
    expect(byId["rh-ponto"]).toMatchObject({ quantidade: 1 });
    expect(byId["rh-cadastro"]).toMatchObject({ quantidade: 1, detalhe: "1 sem PIX · 0 sem lotação" });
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
});
