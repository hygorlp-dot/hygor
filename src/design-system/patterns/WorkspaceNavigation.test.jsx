import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { WorkspaceNavigation, WorkspaceFilters } from "./WorkspaceNavigation.jsx";

let root, container;
it('variante móvel mantém o estado controlado, resumo e campos ao recolher',()=>{
  function Screen(){const [expanded,setExpanded]=React.useState(false);return <WorkspaceFilters mobileOnly expanded={expanded} onExpandedChange={setExpanded} activeCount={2} summary="CLT mensal · A conferir"><input aria-label="Regime" defaultValue="clt"/></WorkspaceFilters>;}
  render(<Screen/>);
  const toggle=container.querySelector('button'),input=container.querySelector('input');
  expect(container.querySelector('[data-mobile-only=true]')).not.toBeNull();
  expect(container.querySelector('[aria-label="Filtros aplicados"]').textContent).toBe('CLT mensal · A conferir');
  act(()=>toggle.click());expect(toggle.getAttribute('aria-expanded')).toBe('true');
  act(()=>toggle.click());expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(container.querySelector('input')).toBe(input);expect(input.value).toBe('clt');
});
afterEach(() => { if (root) act(() => root.unmount()); container?.remove(); });
function render(element) {
  container = document.createElement("div"); document.body.append(container);
  root = createRoot(container); act(() => root.render(element));
}

it("o nome da navegação inclui o contador visível, inclusive zero",()=>{
  render(<WorkspaceNavigation label="Fluxo" active="fila" onChange={()=>{}} items={[{id:'fila',label:'Fila',count:3},{id:'aprovar',label:'Aprovações',count:0}]}/>);
  expect(container.querySelector('[aria-current="page"]').getAttribute('aria-label')).toBe('Fila 3');
  expect(container.querySelector('button[aria-label="Aprovações 0"]')).not.toBeNull();
});

it("a mesma faixa de abas vale no computador e no celular: botões com contagem, aba atual marcada e nenhuma caixa de seleção", () => {
  const onChange = vi.fn();
  render(<WorkspaceNavigation label="Fluxo" active="fila" onChange={onChange}
    items={[{ id:"fila", label:"Fila", count:3 }, { id:"pedidos", label:"Pedidos", count:1 }]}
    tools={[{ id:"historico", label:"Histórico" }]}/>);
  expect(container.querySelector("select")).toBeNull();
  const faixa = container.querySelector('nav[aria-label="Fluxo"]');
  expect([...faixa.querySelectorAll("button")].map(aba => aba.getAttribute("aria-label"))).toEqual(["Fila 3", "Pedidos 1"]);
  expect([...faixa.querySelectorAll('[aria-current="page"]')].map(aba => aba.textContent)).toEqual(["Fila 3"]);
  act(() => [...container.querySelectorAll("details button")].find(item => item.textContent === "Histórico").click());
  act(() => container.querySelector('button[aria-label="Pedidos 1"]').click());
  expect(onChange.mock.calls).toEqual([["historico"], ["pedidos"]]);
});

it("as áreas menos usadas ficam em Mais na ponta da faixa; com uma aberta, o resumo diz qual e fica marcado", () => {
  const props = { label:"Fluxo", onChange:() => {}, items:[{ id:"fila", label:"Fila" }], tools:[{ id:"historico", label:"Histórico" }], toolsLabel:"Consultas" };
  render(<WorkspaceNavigation {...props} active="fila"/>);
  let summary = container.querySelector("details > summary");
  expect([...summary.querySelectorAll("span")].map(item => item.textContent)).toEqual(["Mais", "Consultas"]);
  expect(summary.hasAttribute("data-active")).toBe(false);
  act(() => root.render(<WorkspaceNavigation {...props} active="historico"/>));
  summary = container.querySelector("details > summary");
  expect([...summary.querySelectorAll("span")].map(item => item.textContent)).toEqual(["Histórico", "Consultas · Histórico"]);
  expect(summary.hasAttribute("data-active")).toBe(true);
  expect(container.querySelector('nav[aria-label="Fluxo"] [aria-current="page"]')).toBeNull();
});

it("a aba atual escondida pela rolagem volta para a vista da faixa", () => {
  const rect = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function () {
    const box = (left, width) => ({ left, right:left + width, width, top:0, bottom:44, height:44 });
    return this.tagName === "NAV" ? box(0, 300) : this.getAttribute("aria-current") === "page" ? box(520, 120) : box(0, 0);
  };
  try {
    render(<WorkspaceNavigation label="Fluxo" active="pagar" onChange={() => {}}
      items={[{ id:"fila", label:"Fila" }, { id:"pagar", label:"Pagamentos" }]}/>);
    // 520 - (300 - 120) / 2: a aba fica no meio da faixa.
    expect(container.querySelector('nav[aria-label="Fluxo"]').scrollLeft).toBe(430);
  } finally { HTMLElement.prototype.getBoundingClientRect = rect; }
});

it("collapsing advanced filters preserves the controls and their entered values", () => {
  render(<WorkspaceFilters activeCount={1}><input aria-label="Prazo" defaultValue="vencidos"/></WorkspaceFilters>);
  const control = container.querySelector("input"), toggle = container.querySelector("button");
  expect(toggle.textContent).toContain("Filtros (1)");
  act(() => toggle.click()); expect(toggle.getAttribute("aria-expanded")).toBe("true");
  act(() => toggle.click()); expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelector("input")).toBe(control);
  expect(control.value).toBe("vencidos");
});

it("grupos mantêm todos os destinos na faixa, sem caixa de seleção, com a área atual marcada", () => {
  const onChange = vi.fn();
  render(<WorkspaceNavigation label="Financeiro" active="visao" onChange={onChange}
    groups={[{label:"Rotina",items:[{id:"hoje",label:"Hoje"}]},{label:"Análises",items:[{id:"visao",label:"Visão financeira"}]},{label:"Sem acesso",items:[]}]}
    toolsLabel="Ferramentas" tools={[{id:"ia",label:"Modo IA"}]}/>);
  expect(container.querySelector("select")).toBeNull();
  expect([...container.querySelectorAll('nav[aria-label="Financeiro"] [role="group"]')].map(group=>group.getAttribute("aria-label"))).toEqual(["Rotina","Análises"]);
  expect(container.querySelector('[aria-current="page"]').textContent).toBe("Visão financeira");
  act(()=>container.querySelector('button[aria-label="Hoje"]').click());
  act(()=>[...container.querySelectorAll('nav[aria-label="Ferramentas"] button')].find(item=>item.textContent==="Modo IA").click());
  expect(onChange.mock.calls).toEqual([["hoje"],["ia"]]);
});

it("o resumo das ferramentas declara marcador próprio, para a seção recolhível da base não somar outro chevron",()=>{
  render(<WorkspaceNavigation label="Fluxo" active="fila" onChange={()=>{}} items={[{id:'fila',label:'Fila'}]} tools={[{id:'cadastros',label:'Cadastros'}]}/>);
  const summary=container.querySelector('details > summary');
  expect(summary.getAttribute('data-disclosure-marker')).toBe('own');
  expect(summary.querySelector('svg')).not.toBeNull();
});
