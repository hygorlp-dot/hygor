// Topo do celular em uma linha (decisão de 27/12/2026): o título abre a troca de tela e de obra;
// Chat e Aparência ficam em "Mais opções", que avisa quando há mensagem não lida.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { ThemeProvider } from "../design-system/theme/ThemeProvider.jsx";
import { HeaderMore } from "./HeaderMore.jsx";
import { MobileTitle } from "./MobileTitle.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const mounted = [];
function render(ui) { const container = document.createElement("div"); document.body.append(container); const root = createRoot(container); act(() => root.render(ui)); mounted.push({ container, root }); return container; }
afterEach(() => { while (mounted.length) { const { root, container } = mounted.pop(); act(() => root.unmount()); container.remove(); } });
async function waitFor(check, { timeout = 2000, interval = 10 } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const result = check();
    if (result) return result;
    await act(async () => { await new Promise(resolve => setTimeout(resolve, interval)); });
  }
  throw new Error("waitFor: condição não satisfeita a tempo");
}

const telas = [
  { id:"cmp", label:"Compras", heading:"Telas", active:true },
  { id:"est", label:"Estoque" },
  { id:"obra:a", label:"Residencial Alameda", heading:"Obras ativas" },
];

it("o título diz a tela e a obra e abre a folha com as telas do setor e a troca de obra", async () => {
  const onNavigate = vi.fn();
  const container = render(<MobileTitle title="Compras" group="Compras e suprimentos" items={telas} onNavigate={onNavigate}
    summary={<small>Todas as obras</small>}><label>Obra em foco<select aria-label="Obra em foco"><option value="">Todas as obras</option><option value="a">Residencial Alameda</option></select></label></MobileTitle>);
  const titulo = container.querySelector("button.app-header-title");
  expect(titulo.textContent).toBe("Trocar de tela: ComprasTodas as obras");
  expect(titulo.getAttribute("aria-haspopup")).toBe("dialog");
  expect(titulo.getAttribute("aria-expanded")).toBe("false");
  expect(document.querySelector("[role=dialog]")).toBeNull();

  act(() => titulo.click());
  const folha = await waitFor(() => document.querySelector("[role=dialog]"));
  expect(titulo.getAttribute("aria-expanded")).toBe("true");
  expect(folha.textContent).toContain("Compras e suprimentos");
  expect([...folha.querySelectorAll(".arcd-mobile-more-menu__heading")].map(item => item.textContent)).toEqual(["Telas", "Obras ativas"]);
  const itens = [...folha.querySelectorAll(".arcd-mobile-more-menu__item")];
  expect(itens.map(item => item.textContent)).toEqual(["Compras", "Estoque", "Residencial Alameda"]);
  expect(itens.filter(item => item.getAttribute("aria-current") === "page").map(item => item.textContent)).toEqual(["Compras"]);
  expect(folha.querySelector('select[aria-label="Obra em foco"]')).not.toBeNull();

  // Escolher uma tela navega e fecha a folha.
  act(() => itens[1].click());
  expect(onNavigate).toHaveBeenCalledWith("est");
  await waitFor(() => !document.querySelector("[role=dialog]"));
  expect(titulo.getAttribute("aria-expanded")).toBe("false");
});

it("trocar a obra na folha do título fecha a folha", async () => {
  const container = render(<MobileTitle title="Compras" group="Compras e suprimentos" items={telas} onNavigate={() => {}}>
    <select aria-label="Obra em foco" defaultValue=""><option value="">Todas as obras</option><option value="a">Residencial Alameda</option></select></MobileTitle>);
  act(() => container.querySelector("button.app-header-title").click());
  const obra = await waitFor(() => document.querySelector('[role=dialog] select[aria-label="Obra em foco"]'));
  act(() => { obra.value = "a"; obra.dispatchEvent(new Event("change", { bubbles:true })); });
  await waitFor(() => !document.querySelector("[role=dialog]"));
});

it("Mais opções traz o espaço do Chat, Aparência e o salvamento por extenso", () => {
  const container = render(<ThemeProvider><HeaderMore status="Salvo às 12:00" /></ThemeProvider>);
  const menu = container.querySelector("details.app-header-more");
  expect(menu.querySelector("summary").getAttribute("aria-label")).toBe("Mais opções");
  expect(menu.classList.contains("app-header-more--unread")).toBe(false);
  expect(menu.querySelector("[data-chat-launcher-slot]")).not.toBeNull();
  const aparencia = menu.querySelector('button[aria-label="Alterar aparência"]');
  expect(aparencia.textContent).toBe("Aparência");
  expect(menu.textContent).toContain("Salvo às 12:00");

  // Aparência abre num diálogo, porque o botão some com o menu fechado.
  act(() => { menu.open = true; });
  act(() => aparencia.click());
  expect(menu.open).toBe(false);
  const dialogo = document.querySelector("[role=dialog]");
  expect(dialogo.textContent).toContain("Alterar aparência");
  expect([...dialogo.querySelectorAll("label")].map(item => item.textContent)).toEqual(expect.arrayContaining(["Tema", "Densidade"]));
});

it("com mensagem não lida, Mais opções mostra o aviso e o nome diz quantas são", () => {
  const container = render(<ThemeProvider><HeaderMore unread={1} status="Salvo às 12:00" /></ThemeProvider>);
  const menu = container.querySelector("details.app-header-more");
  expect(menu.classList.contains("app-header-more--unread")).toBe(true);
  expect(menu.querySelector("summary").getAttribute("aria-label")).toBe("Mais opções · 1 mensagem não lida");
  act(() => mounted.at(-1).root.render(<ThemeProvider><HeaderMore unread={3} status="Salvo às 12:00" /></ThemeProvider>));
  expect(menu.querySelector("summary").getAttribute("aria-label")).toBe("Mais opções · 3 mensagens não lidas");
});
