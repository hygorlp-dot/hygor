import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { Combobox, filterOptions } from "./Combobox.jsx";
import { Dialog } from "./Dialog.jsx";

let root, el;
afterEach(() => { if (root) act(() => root.unmount()); el?.remove(); root = el = null; });
const fornecedores = [
  { value: "f1", label: "Água Limpa Materiais", description: "CNPJ 11.111.111/0001-11" },
  { value: "f2", label: "Concreto Agreste", description: "Caruaru" },
  { value: "f3", label: "Elétrica São João", keywords: "fios cabos" },
];
const mount = node => { el = document.createElement("div"); document.body.append(el); root = createRoot(el); act(() => root.render(node)); return document.querySelector('[role="combobox"]'); };
const type = (input, value) => act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); });
const key = (input, value) => act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true })); });
const active = input => document.getElementById(input.getAttribute("aria-activedescendant"))?.textContent;
const options = () => [...document.querySelectorAll('[role="option"]')].map(o => o.firstChild.textContent);

it("filtra sem acento nem caixa, também pela descrição e por palavras-chave", () => {
  expect(filterOptions(fornecedores, "AGUA").map(o => o.value)).toEqual(["f1"]);
  expect(filterOptions(fornecedores, "caruaru concreto").map(o => o.value)).toEqual(["f2"]);
  expect(filterOptions(fornecedores, "cabos").map(o => o.value)).toEqual(["f3"]);
});

it("rótulo pelo Field, padrão combobox + listbox, setas, Home/End e Enter escolhem pelo identificador", () => {
  const change = vi.fn();
  const input = mount(<Combobox label="Fornecedor" options={fornecedores} onChange={change} description="Cadastro de fornecedores"/>);
  expect(input.labels[0].textContent).toBe("Fornecedor");
  expect(document.getElementById(input.getAttribute("aria-describedby")).textContent).toBe("Cadastro de fornecedores");
  expect(input.getAttribute("aria-expanded")).toBe("false");
  act(() => input.focus()); key(input, "ArrowDown");
  expect(input.getAttribute("aria-expanded")).toBe("true");
  const list = document.getElementById(input.getAttribute("aria-controls"));
  expect(list.getAttribute("role")).toBe("listbox");
  expect(active(input)).toContain("Água Limpa");
  key(input, "ArrowDown"); expect(active(input)).toContain("Concreto");
  key(input, "End"); expect(active(input)).toContain("Elétrica");
  key(input, "ArrowDown"); expect(active(input)).toContain("Elétrica");
  key(input, "Home"); expect(active(input)).toContain("Água Limpa");
  key(input, "ArrowDown"); key(input, "Enter");
  expect(change).toHaveBeenCalledWith("f2", fornecedores[1]);
  expect(input.getAttribute("aria-expanded")).toBe("false");
});

it("digitar filtra, mostra Nenhum resultado e não cria valor com texto livre", () => {
  const change = vi.fn();
  const input = mount(<Combobox label="Insumo" options={fornecedores} onChange={change}/>);
  act(() => input.focus()); type(input, "eletrica");
  expect(options()).toEqual(["Elétrica São João"]);
  type(input, "cimento importado");
  expect(options()).toEqual([]);
  expect(document.querySelector('[role="status"]').textContent).toBe("Nenhum resultado. Ajuste a busca.");
  expect(input.hasAttribute("aria-activedescendant")).toBe(false);
  key(input, "Enter");
  expect(change).not.toHaveBeenCalled();
});

it("mostra o rótulo do valor escolhido e reabre com ele ativo", () => {
  function Controlado() { const [value, setValue] = useState("f3"); return <Combobox label="Obra" options={fornecedores} value={value} onChange={setValue}/>; }
  const input = mount(<Controlado/>);
  expect(input.value).toBe("Elétrica São João");
  act(() => input.focus()); key(input, "ArrowDown");
  expect(active(input)).toContain("Elétrica");
  expect(document.querySelector('[aria-selected="true"]').textContent).toContain("Elétrica");
  act(() => document.querySelectorAll('[role="option"]')[0].click());
  expect(input.value).toBe("Água Limpa Materiais");
});

it("dentro do diálogo: lista no próprio diálogo e o Escape fecha só a lista", () => {
  const close = vi.fn();
  const input = mount(<Dialog open title="Nova compra" onOpenChange={close} protectEdits={false}><Combobox label="Fornecedor" options={fornecedores}/></Dialog>);
  const dialog = document.querySelector('[role="dialog"]');
  act(() => input.focus()); key(input, "ArrowDown");
  expect(dialog.contains(document.querySelector('[role="listbox"]'))).toBe(true);
  key(input, "Escape");
  expect(input.getAttribute("aria-expanded")).toBe("false");
  expect(close).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(input);
  key(input, "Escape");
  expect(close).toHaveBeenCalledWith(false);
});

it("erro do Field fica associado e marcado como inválido", () => {
  const input = mount(<Combobox label="Fornecedor" options={fornecedores} error="Escolha um fornecedor" required/>);
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("aria-required")).toBe("true");
  expect(document.getElementById(input.getAttribute("aria-describedby")).textContent).toBe("Escolha um fornecedor");
});
