import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Equipamentos from "./EquipamentosView.jsx";

// Frota da crítica de 24/12/2026: betoneira própria com 2 unidades, 1 locada o mês todo.
const data = () => ({
  obras: [{ id: "obra-a", name: "Residencial Alameda", status: "active" }],
  equipamentos: [{ id: "eq-b", nome: "Betoneira QA", patrimonio: "EQ-QA", ativo: true, status: "disponivel", quantidadeTotal: 2, tarifas: { dia: 100 } }],
  locacoesEquip: [{ id: "loc-1", equipamentoId: "eq-b", obraId: "obra-a", inicio: "2026-09-01", fim: "", quantidade: 1, status: "ativa", lifecycleState: "active", tarifas: { dia: 100 } }],
  manutencoesEquip: [],
});

const mounted = [];
function render(props = {}) {
  const container = document.createElement("div");
  container.className = "arcd-main";
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<Equipamentos data={data()} update={vi.fn()} showToast={vi.fn()} currentUser={{ id: "u", role: "admin" }} dispatchCommand={vi.fn()} {...props} />));
  mounted.push({ root, container });
  return container;
}
const norm = text => String(text || "").replace(/\s+/g, " ").trim();
const kpi = (root, label) => [...root.querySelectorAll(".mrc-kpi-strip__item")].find(item => norm(item.querySelector("dt")?.textContent).startsWith(label));
const monthSelects = root => [...root.querySelectorAll("label")].filter(label => /^(Mês|Período de referência)$/.test(norm(label.textContent)));

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-24T12:00:00")); });
afterEach(() => {
  while (mounted.length) { const { root, container } = mounted.pop(); act(() => root.unmount()); container.remove(); }
  vi.useRealTimers();
});

describe("Central de locação (EQ-1, EQ-2, EQ-3)", () => {
  it("um seletor de mês só e uma faixa única com ocupação por unidade", () => {
    const root = render({ contexto: "financeiro" });
    expect(monthSelects(root)).toHaveLength(1);
    expect(root.querySelectorAll(".mrc-kpi-strip")).toHaveLength(1);
    expect(root.querySelectorAll(".mrc-kpi-strip__item")).toHaveLength(4);
    expect(norm(kpi(root, "Ocupação no mês").querySelector(".mrc-kpi__value").textContent)).toBe("50%");
    expect(norm(kpi(root, "Em uso no pico").querySelector(".mrc-kpi__value").textContent)).toBe("1 de 2 un.");
  });

  it("receita não é chamada de lucro nem de resultado; o mesmo valor aparece com um nome só", () => {
    const root = render({ contexto: "financeiro" });
    const text = norm(root.textContent);
    expect(text).not.toMatch(/Lucro/);
    expect(text).not.toMatch(/\(ões\)|\(s\)/);
    expect(norm(kpi(root, "Receita no mês").querySelector(".mrc-kpi__value").textContent)).toBe("R$ 3.100,00");
    const labelsWith3100 = [...root.querySelectorAll(".mrc-kpi-strip__item")].filter(item => norm(item.querySelector(".mrc-kpi__value").textContent) === "R$ 3.100,00");
    expect(labelsWith3100).toHaveLength(1);
    expect(root.querySelector('[aria-label="O que é Receita no mês?"]')).not.toBeNull();
  });

  it("uma ação principal no cabeçalho; cadastros no menu", () => {
    const root = render({ contexto: "financeiro" });
    const hero = root.querySelector(".page-hero, header") || root;
    const visibleButtons = [...hero.querySelectorAll("button")].filter(button => !button.closest(".record-more") && /Nova locação|Novo cliente|Novo equipamento|Proprietários|Reservar/.test(button.textContent));
    expect(visibleButtons.map(button => norm(button.textContent))).toEqual(["Nova locação", "Reservar ou bloquear"]);
    expect(norm(root.querySelector(".record-more").textContent)).toMatch(/Novo equipamento.*Novo cliente da locadora.*Proprietários/);
  });
});

describe("Equipamentos (EQ-1, EQ-2, EQ-5)", () => {
  it("o cartão mostra '1 de 2 livres' e 'Receita no mês', sem 'Lucro'", () => {
    const root = render({ contexto: "engenharia" });
    const card = root.querySelector(".equipment-fleet-card");
    expect(norm(card.querySelector(".arcd-badge").textContent)).toBe("1 de 2 livres");
    expect(norm(card.textContent)).toMatch(/Receita no mês.*R\$ 3\.100,00/);
    expect(norm(card.textContent)).not.toMatch(/Lucro|PRÓPRIO|Resultado no mês/);
    expect(norm(card.textContent)).toMatch(/Próprio/);
  });

  it("a aba Frota aparece como página atual na primeira linha de abas", () => {
    const root = render({ contexto: "engenharia" });
    const current = root.querySelector('.workflow-tabs > nav [aria-current="page"]');
    expect(norm(current?.textContent)).toMatch(/^Frota/);
    expect(monthSelects(root)).toHaveLength(1);
  });
});

// Revisão independente de 24/12/2026 (EQ-R1, R2, R3, R6 e dia de hoje).
const andaimeData = () => ({
  obras: [{ id: "obra-sv", name: "Condomínio Serra Verde", status: "active" }],
  equipamentos: [{ id: "eq-and", nome: "Andaime fachadeiro", ativo: true, status: "disponivel", quantidadeTotal: 1,
    obraAtualId: "obra-sv", imagemUrl: "https://exemplo.test/andaime.jpg", tarifas: { dia: 50 } }],
  locacoesEquip: [{ id: "loc-and", equipamentoId: "eq-and", obraId: "obra-sv", inicio: "2026-12-01", fim: "2026-12-10", quantidade: 1, status: "encerrada", lifecycleState: "closed", tarifas: { dia: 50 } }],
  manutencoesEquip: [],
});

describe("Revisão independente (EQ-R1 a EQ-R6)", () => {
  afterEach(() => { window.innerWidth = 1440; });

  it("EQ-R2: locação encerrada deixa o selo Disponível e mantém onde o equipamento está", () => {
    const root = render({ contexto: "engenharia", data: andaimeData() });
    const card = root.querySelector(".equipment-fleet-card");
    expect(norm(card.querySelector(".arcd-badge").textContent)).toBe("Disponível");
    expect(norm(card.textContent)).toMatch(/Está em Condomínio Serra Verde/);
  });

  it("EQ-R3: no celular o cartão mostra a foto", () => {
    window.innerWidth = 390;
    const root = render({ contexto: "engenharia", data: andaimeData() });
    const card = root.querySelector(".equipment-fleet-card");
    expect(card.dataset.compact).toBe("true");
    expect(card.querySelector(".equipment-photo img")?.getAttribute("alt")).toBe("Uma unidade de Andaime fachadeiro");
  });

  it("EQ-R1: escolher um cadastro fecha o menu e, ao fechar o diálogo, o foco volta ao botão Cadastros", async () => {
    const root = render({ contexto: "financeiro" });
    const details = root.querySelector("details.equipment-registry-menu");
    const summary = details.querySelector("summary");
    act(() => { details.open = true; });
    const item = [...details.querySelectorAll("button")].find(button => norm(button.textContent) === "Proprietários de equipamentos");
    item.focus();
    act(() => item.click());
    expect(details.open).toBe(false);
    expect(document.querySelector('[role="dialog"]')).toBeTruthy();
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(summary);
  });

  it("EQ-R6 e hoje: o indicador conta as locações da grade e o dia de hoje tem aria-current", () => {
    const root = render({ contexto: "financeiro" });
    expect(norm(kpi(root, "Receita no mês").querySelector(".mrc-kpi__detail").textContent)).toMatch(/^1 locação em /);
    // A receita é a última coluna, a que fica fixa ao rolar os dias.
    expect(norm(root.querySelector(".equipment-calendar thead th:last-child").textContent)).toBe("Receita");
    expect(norm(root.querySelector(".equipment-calendar tbody td:last-child").textContent)).toBe("R$ 3.100,00");
    const today = root.querySelectorAll('.equipment-calendar thead [aria-current="date"]');
    expect(today).toHaveLength(1);
    expect(norm(today[0].textContent)).toMatch(/^24/);
  });

  // Crítica de 25/12/2026: "L1" com "1" embaixo era críptico. A legenda fixa explica o número,
  // e o número de livres só aparece no dia em que a frota não basta.
  it("a legenda explica a sigla com número e o dia normal não repete as unidades livres", () => {
    const root = render({ contexto: "financeiro" });
    const legenda = root.querySelector('[data-calendar-legend="count"]');
    expect(norm(legenda?.textContent)).toContain("L2 = 2 unidades em locação");
    const celula = root.querySelector(".equipment-calendar tbody td.equipment-calendar__cell");
    expect(norm(celula.querySelector(".equipment-calendar__code").textContent)).toBe("L1");
    expect(celula.querySelector(".equipment-calendar__free")).toBeNull();
    // O leitor de tela continua ouvindo quantas unidades estão livres.
    expect(celula.textContent).toContain("1 de 2 livre na frota");
  });

  it("no dia com mais unidades alocadas que a frota, o número de livres aparece em destaque", () => {
    const sobra = data();
    sobra.locacoesEquip.push({ id: "loc-2", equipamentoId: "eq-b", obraId: "obra-a", inicio: "2026-09-01", fim: "", quantidade: 2, status: "ativa", lifecycleState: "active", tarifas: { dia: 100 } });
    const root = render({ contexto: "financeiro", data: sobra });
    const livre = root.querySelector('.equipment-calendar td[data-state="conflict"] .equipment-calendar__free');
    expect(livre).not.toBeNull();
    expect(livre.dataset.tone).toBe("danger");
  });
});

describe("Devolução atrasada, vazios e legenda (25/12/2026)", () => {
  const comPrazo = dataPrevista => { const d = data(); d.locacoesEquip[0].plannedEndDate = dataPrevista; return d; };
  const clicar = (root, texto) => act(() => [...root.querySelectorAll("button")].find(b => norm(b.textContent) === texto).click());

  it("cartão e mapa mostram a devolução atrasada, e o mapa abre a locação", () => {
    const frota = render({ contexto: "engenharia", data: comPrazo("2026-12-20") });
    expect(norm(frota.querySelector(".equipment-fleet-card").textContent)).toContain("Devolução atrasada há 4 dias");
    const mapa = render({ contexto: "financeiro", data: comPrazo("2026-12-20") });
    expect(norm(mapa.textContent)).toContain("1 devolução atrasadaBetoneira QA em Residencial Alameda, há 4 dias");
    clicar(mapa, "Ver locação");
    expect(document.querySelector('[role="dialog"]').textContent).toContain("Editar locação");
  });

  it("dentro do prazo não há aviso de atraso", () => {
    expect(render({ contexto: "financeiro", data: comPrazo("2026-12-26") }).textContent).not.toMatch(/atrasada/);
  });

  it("a legenda traz só as siglas do mês e some sem equipamento", () => {
    const itens = [...render({ contexto: "financeiro" }).querySelectorAll(".equipment-calendar-legend li")].map(li => norm(li.textContent));
    expect(itens).toEqual(["LLocação", "—Livre", "O número ao lado da letra é a quantidade: L2 = 2 unidades em locação. Em vermelho, quantas faltam no dia."]);
    const vazia = render({ contexto: "financeiro", data: { ...data(), equipamentos: [], locacoesEquip: [] } });
    expect(vazia.querySelector(".equipment-calendar-legend")).toBeNull();
    // Sem frota nem locação, a faixa só de zeros não aparece.
    expect(vazia.querySelector(".equipment-kpis")).toBeNull();
    expect(vazia.textContent).toContain("Nenhum equipamento cadastrado");
    expect(vazia.textContent).not.toContain("com estes filtros");
    // Motivo do bloqueio escrito na tela, não só na dica.
    expect(vazia.querySelector(".page-hero").textContent).toContain("Cadastre um equipamento para liberar locações e reservas.");
    clicar(vazia, "Novo equipamento");
    expect(document.querySelector('[role="dialog"]').textContent).toContain("Novo equipamento");
  });

  it("frota vazia não repete o Novo equipamento do cabeçalho", () => {
    const vazia = render({ contexto: "engenharia", data: { ...data(), equipamentos: [], locacoesEquip: [] } });
    expect(vazia.textContent).toContain("Nenhum equipamento cadastrado");
    expect([...vazia.querySelectorAll("button")].filter(b => /Novo equipamento|Cadastrar equipamento/.test(b.textContent))).toHaveLength(1);
  });

  it("na manutenção, excluir e descartar ficam no menu e continuam pedindo confirmação", async () => {
    const root = render({ contexto: "engenharia", data: { ...data(), locacoesEquip: [], manutencoesEquip: [{ id: "m1", equipamentoId: "eq-b", descricao: "Troca de correia", data: "2026-12-10", custo: 100, status: "concluida" }] } });
    act(() => [...root.querySelectorAll("button")].find(b => /^Manutenção/.test(norm(b.textContent))).click());
    const menu = root.querySelector('summary[aria-label="Mais ações da manutenção de Betoneira QA"]').parentElement;
    expect([...menu.querySelectorAll("button")].map(b => norm(b.textContent))).toEqual(["Excluir manutenção", "Descartar equipamento"]);
    await act(async () => clicar(menu, "Descartar equipamento"));
    expect(document.querySelector('[role="dialog"], [role="alertdialog"]').textContent).toContain("Betoneira QA");
  });

  it("situação filtra a frota e Limpar filtros traz tudo de volta", () => {
    const root = render({ contexto: "engenharia" });
    const label = [...root.querySelectorAll("label")].find(l => norm(l.textContent) === "Situação hoje");
    const select = document.getElementById(label.htmlFor);
    act(() => { select.value = "manutencao"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(root.querySelectorAll(".equipment-fleet-card")).toHaveLength(0);
    clicar(root, "Limpar filtros");
    expect(root.querySelectorAll(".equipment-fleet-card")).toHaveLength(1);
  });
});

describe("Erros no campo e devolução pelo cartão", () => {
  const clicar = (alvo, texto) => act(() => [...alvo.querySelectorAll("button")].filter(botao => norm(botao.textContent) === texto).at(-1).click());
  const aberto = () => document.querySelector('[role="dialog"]');

  it("locação incompleta marca cada campo que falta e não envia comando", async () => {
    const dispatchCommand = vi.fn(), showToast = vi.fn();
    const root = render({ contexto: "financeiro", dispatchCommand, showToast });
    clicar(root, "Nova locação");
    clicar(aberto(), "Salvar locação");
    expect(aberto().querySelectorAll('[aria-invalid="true"]')).toHaveLength(2);
    expect(norm(aberto().textContent)).toMatch(/Selecione o equipamento\..*Selecione a obra ou o cliente\./);
    expect(dispatchCommand).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(document.activeElement).toBe(aberto().querySelector('[aria-invalid="true"]')));
  });

  it("o cartão deixa só a ação do momento à vista e guarda as outras no menu", () => {
    const card = render({ contexto: "engenharia" }).querySelector(".equipment-fleet-card");
    const visiveis = [...card.querySelectorAll(".equipment-card-actions button")].filter(botao => !botao.closest(".record-more"));
    expect(visiveis.map(botao => norm(botao.textContent))).toEqual(["Locar"]);
    expect([...card.querySelectorAll(".record-more button")].map(botao => norm(botao.textContent))).toEqual(["Transferir", "Manutenção"]);
    clicar(card, "Transferir");
    expect(norm(aberto().textContent)).toMatch(/Transferir equipamento/);
  });

  it("sem unidade hoje, avisa a próxima data livre e continua permitindo locar", () => {
    const base = data();
    Object.assign(base.locacoesEquip[0], { quantidade: 2, fim: "2026-12-28" });
    const card = render({ contexto: "engenharia", data: base }).querySelector(".equipment-fleet-card");
    expect(norm(card.textContent)).toMatch(/Sem unidade livre hoje\. Próxima data livre: 29\/12/);
    clicar(card, "Locar em outra data");
    expect(norm(aberto().textContent)).toMatch(/Nova locação/);
  });

  it("sem término previsto, não inventa data livre", () => {
    const base = data();
    base.locacoesEquip[0].quantidade = 2;
    const card = render({ contexto: "engenharia", data: base }).querySelector(".equipment-fleet-card");
    expect(norm(card.textContent)).toMatch(/Sem unidade livre hoje/);
    expect(norm(card.textContent)).not.toMatch(/Próxima data livre/);
  });

  const atrasada = extra => { const base = data(); Object.assign(base.locacoesEquip[0], { quantidade: 2, plannedEndDate: "2026-12-20" }, extra); return base; };

  it("com atraso e retirada solicitada, o cartão abre o checklist de devolução", () => {
    const root = render({ contexto: "engenharia", data: atrasada({ lifecycleState: "pickup_requested" }) });
    const card = root.querySelector(".equipment-fleet-card");
    expect(norm(card.textContent)).toMatch(/R\$ 100,00 por dia/);
    expect(norm(card.textContent)).toMatch(/Sem unidade livre hoje/);
    clicar(card, "Registrar devolução");
    expect(norm(aberto().textContent)).toMatch(/Devolução · Betoneira QA/);
  });

  it("fora da etapa de devolução, ou sem permissão, o cartão leva à locação", () => {
    for (const props of [{ data: atrasada() }, { data: atrasada({ lifecycleState: "pickup_requested" }), currentUser: { id: "u", role: "visualizador" } }]) {
      const card = render({ contexto: "engenharia", ...props }).querySelector(".equipment-fleet-card");
      expect(norm(card.textContent)).toMatch(/Ver locação/);
      expect(norm(card.textContent)).not.toMatch(/Registrar devolução/);
    }
  });
});
