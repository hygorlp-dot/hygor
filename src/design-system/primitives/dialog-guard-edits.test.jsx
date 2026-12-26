// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { ConfirmacaoHost } from "../patterns/index.js";
import { Dialog } from "./Dialog.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, container;
const montar = ({ children, ...props } = {}) => {
  const fechar = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<><Dialog open onOpenChange={fechar} title="Novo bem" {...props}>{children || <><input aria-label="Nome" defaultValue="Betoneira" /><input type="search" aria-label="Busca" /></>}</Dialog><ConfirmacaoHost /></>));
  return fechar;
};
const digitar = (rotulo, valor) => act(async () => { const campo = document.querySelector(`[aria-label="${rotulo}"]`); campo.focus(); campo.value = valor; });
const esc = () => act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true })); });
const botao = nome => [...document.querySelectorAll('[role="dialog"] button')].find(item => item.textContent === nome);
afterEach(() => { act(() => root.unmount()); container.remove(); });

it("Esc pergunta antes de perder o que foi digitado e mantém a edição", async () => {
  const fechar = montar();
  await digitar("Nome", "Martelete");
  await esc();
  expect(fechar).not.toHaveBeenCalled();
  await act(async () => botao("Continuar editando").click());
  expect(fechar).not.toHaveBeenCalled();
  expect(document.querySelector('[aria-label="Nome"]').value).toBe("Martelete");
  await esc();
  await act(async () => botao("Descartar alterações").click());
  expect(fechar).toHaveBeenCalledWith(false);
});

it("Cancelar da tela também pergunta quando há texto digitado e só então age", async () => {
  const cancelar = vi.fn();
  montar({ footer: <button onClick={cancelar}>CANCELAR</button> });
  await act(async () => botao("CANCELAR").click());
  expect(cancelar).toHaveBeenCalledTimes(1);
  await digitar("Nome", "Martelete");
  await act(async () => botao("CANCELAR").click());
  expect(cancelar).toHaveBeenCalledTimes(1);
  await act(async () => botao("Descartar alterações").click());
  expect(cancelar).toHaveBeenCalledTimes(2);
});

it("fecha direto sem edição, com o valor de volta ao original ou só com busca", async () => {
  const fechar = montar();
  await esc();
  expect(fechar).toHaveBeenCalledTimes(1);
  await digitar("Nome", "X"); await digitar("Nome", "Betoneira"); await digitar("Busca", "cimento");
  await esc();
  expect(fechar).toHaveBeenCalledTimes(2);
});

it("não pergunta quando a tela já cuida da própria edição", async () => {
  const fechar = montar({ guardEdits: false });
  await digitar("Nome", "Martelete");
  await esc();
  expect(fechar).toHaveBeenCalledWith(false);
});

it("lista e caixa de seleção contam em formulário com Cancelar, e não em painel de escolha imediata", async () => {
  const campos = <><select aria-label="Tipo" defaultValue="a"><option value="a">A</option><option value="b">B</option></select><input type="checkbox" aria-label="Repetir" /></>;
  const fechar = montar({ children: campos, footer: <button>Cancelar</button> });
  await act(async () => { const caixa = document.querySelector('[aria-label="Repetir"]'); caixa.focus(); caixa.click(); });
  await esc();
  expect(fechar).not.toHaveBeenCalled();
  await act(async () => botao("Continuar editando").click());
  await act(async () => document.querySelector('[aria-label="Repetir"]').click());
  await esc();
  expect(fechar).toHaveBeenCalledTimes(1);
  act(() => root.unmount()); container.remove();
  const fecharPainel = montar({ children: campos });
  await digitar("Tipo", "b");
  await esc();
  expect(fecharPainel).toHaveBeenCalledTimes(1);
});
