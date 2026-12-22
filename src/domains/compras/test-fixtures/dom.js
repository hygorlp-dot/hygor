// Apoio aos testes de tela de Compras: monta o componente real em jsdom e
// procura os controles pelo nome acessível, como quem usa a tela.
import { act } from "react";
import { createRoot } from "react-dom/client";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// O jsdom não rola a página; a tela chama isso num quadro de animação posterior.
Element.prototype.scrollIntoView ??= () => {};
const montados = [];

export async function montar(elemento) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  montados.push({ root, container });
  await act(async () => root.render(elemento));
  return { container, atualizar: proximo => act(async () => root.render(proximo)) };
}

export async function desmontarTudo() {
  for (const { root, container } of montados.splice(0)) { await act(async () => root.unmount()); container.remove(); }
  document.body.replaceChildren();
}

const limpo = texto => String(texto || "").replace(/\s+/g, " ").trim();
export const texto = no => limpo(no?.textContent);
const corresponde = (nome, busca) => (busca instanceof RegExp ? busca.test(nome) : nome === busca);

export function nomeAcessivel(no) {
  const aria = no.getAttribute("aria-label");
  if (aria) return limpo(aria);
  const ref = no.getAttribute("aria-labelledby");
  if (ref) return limpo(ref.split(/\s+/).map(id => document.getElementById(id)?.textContent).join(" "));
  // `no.labels` varre o documento inteiro no jsdom; numa matriz grande isso estoura o tempo do teste.
  const rotulos = "labels" in no ? [no.closest("label"), ...(no.id ? document.querySelectorAll(`label[for=${JSON.stringify(no.id)}]`) : [])].filter(Boolean) : [];
  if (rotulos.length) return limpo([...new Set(rotulos)].map(label => label.textContent).join(" "));
  return texto(no);
}

export const todos = (seletor, nome, raiz = document) => [...raiz.querySelectorAll(seletor)].filter(no => corresponde(nomeAcessivel(no), nome));
export function um(seletor, nome, raiz = document) {
  const achados = todos(seletor, nome, raiz);
  if (achados.length !== 1) throw new Error(`Esperava 1 "${seletor}" com nome ${nome}, achei ${achados.length}: ${[...raiz.querySelectorAll(seletor)].slice(0, 60).map(nomeAcessivel).join(" | ")}`);
  return achados[0];
}
export const botao = (nome, raiz) => um("button", nome, raiz);
export const campo = (nome, raiz) => um("input,select,textarea", nome, raiz);
export const dialogo = nome => um('[role="dialog"]', nome);
export const dialogos = () => [...document.querySelectorAll('[role="dialog"]')];

export async function clicar(no) {
  if (no.disabled) throw new Error(`Controle desabilitado: ${nomeAcessivel(no)}`);
  await act(async () => { no.focus(); no.click(); });
}
export async function preencher(no, valor) {
  const tipo = { SELECT: "HTMLSelectElement", TEXTAREA: "HTMLTextAreaElement" }[no.tagName] || "HTMLInputElement";
  await act(async () => {
    Object.getOwnPropertyDescriptor(window[tipo].prototype, "value").set.call(no, String(valor));
    no.dispatchEvent(new window.Event(no.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
}
