import { describe, it, expect, afterEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { decorators } from "../../../.storybook/preview.jsx";
import { themeRegistry } from "../themes/themeRegistry.js";
import { THEME_STORAGE_KEYS } from "./themeStorage.js";

// F2: o catálogo do Storybook precisa aplicar os tokens do tema escolhido na
// barra, como o app faz, e não só marcar o atributo data-theme.
const Story = () => <button type="button">Conferir registro</button>;
const decorate = (globals) => { const Decorated = () => decorators[0](Story, { globals }); return <Decorated />; };
const token = (name) => document.documentElement.style.getPropertyValue(name).trim();

const mounted = [];
function render(ui) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(ui));
  mounted.push({ container, root });
  return { container, unmount: () => act(() => root.unmount()) };
}

afterEach(() => {
  for (const { container, root } of mounted.splice(0)) { act(() => root.unmount()); container.remove(); }
  window.localStorage.clear();
});

describe("Storybook: tema e densidade da barra", () => {
  it("aplica os tokens de cada tema escolhido, em sequência, no mesmo documento", () => {
    for (const theme of ["marcell", "noite", "vidro", "marcell"]) {
      const view = render(decorate({ theme, density: "compact" }));
      expect(document.documentElement.dataset.theme).toBe(theme);
      expect(token("--arcd-surface-page")).toBe(themeRegistry[theme].tokens["--arcd-surface-page"]);
      expect(token("--arcd-action-primary")).toBe(themeRegistry[theme].tokens["--arcd-action-primary"]);
      view.unmount();
      mounted.pop();
    }
  });

  it("aplica a densidade escolhida", () => {
    render(decorate({ theme: "noite", density: "comfortable" }));
    expect(document.documentElement.dataset.density).toBe("comfortable");
  });

  it("não grava tema nem densidade como preferência pessoal", () => {
    render(decorate({ theme: "noite", density: "comfortable" }));
    expect(window.localStorage.getItem(THEME_STORAGE_KEYS.theme)).toBeNull();
    expect(window.localStorage.getItem(THEME_STORAGE_KEYS.density)).toBeNull();
  });

  it("o fundo e a fonte do quadro vêm dos tokens do tema, não do Storybook", () => {
    const { container } = render(decorate({ theme: "noite", density: "compact" }));
    const canvas = container.querySelector(".arcd-main");
    expect(canvas.style.background).toBe("var(--arcd-surface-page)");
    expect(canvas.style.fontFamily).toBe("var(--arcd-font-sans)");
    expect(canvas.dataset.workspace).toBe("catalogo");
  });
});
