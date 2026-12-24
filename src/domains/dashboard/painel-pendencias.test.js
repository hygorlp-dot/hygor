import { describe, expect, it } from "vitest";
import { alertasComplementares, consolidarPendencias } from "./painel-pendencias.js";

const item = (id, tab, severidade, quantidade = 1) => ({ id, setor: "RH", titulo: id, detalhe: "", quantidade, severidade, tab, icon: "users", color: "" });

describe("consolidarPendencias", () => {
  it("não repete como alerta o que a fila já mostra na mesma tela, e conta as críticas da lista final", () => {
    const fila = [item("rh-ponto", "ponto_geral", 3), item("comercial-leads", "com_leads", 2)];
    const alertas = [
      { sev: 2, texto: "Verificação e distribuição da equipe ainda não concluídas", tab: "ponto" },
      { sev: 1, texto: "1 lead sem próxima atividade", tab: "com_leads" },
      { sev: 3, texto: "Obra A: margem negativa", tab: "dre" },
    ];
    const r = consolidarPendencias(fila, alertas);
    expect(r.itens.map(i => i.titulo)).toEqual(["rh-ponto", "Obra A: margem negativa", "comercial-leads"]);
    expect(r).toMatchObject({ total: 3, criticas: 2, registros: 3 });
    expect(r.itens[1]).toMatchObject({ setor: "Financeiro", tab: "dre", quantidade: 1 });
  });

  it("sem fila nem alertas, devolve lista vazia com zeros", () => {
    expect(consolidarPendencias([], [])).toEqual({ itens: [], total: 0, criticas: 0, registros: 0 });
  });
});

describe("alertasComplementares", () => {
  it("só traz alertas de telas do acesso do usuário e sem texto repetido", () => {
    const data = { employees: [{ id: "e", active: true }], dailyCheckDate: "" };
    const base = [{ sev: 2, texto: "Contrato 7 aguardando assinatura", tab: "com_contratos" }, { sev: 2, texto: "Contrato 7 aguardando assinatura", tab: "com_contratos" }];
    expect(alertasComplementares(data, { abas: ["ponto"], hoje: "2026-12-24", alertasBase: base }).map(a => a.tab)).toEqual(["ponto"]);
    expect(alertasComplementares(data, { abas: ["com_contratos"], hoje: "2026-12-24", alertasBase: base })).toHaveLength(1);
  });
});
