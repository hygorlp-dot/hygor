import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeProvider, useTheme } from "./ThemeProvider.jsx";
import { ThemeSettings } from "./ThemeSettings.jsx";
import { DEFAULT_THEME, themeRegistry, enabledThemeIds } from "../themes/themeRegistry.js";
import { temasDesligados } from "../themes/temas-desligados.js";
import { THEME_STORAGE_KEYS } from "./themeStorage.js";
import { DEFAULT_DENSITY, isValidThemeColor, normalizeDensity, normalizeTheme, validateThemeTokens } from "./themeValidation.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const mounted = [];
function render(ui) { const container = document.createElement("div"); document.body.append(container); const root = createRoot(container); act(() => root.render(ui)); mounted.push({ container, root }); return container; }
function Probe() { const { theme, density, setTheme, setDensity } = useTheme(); return <><output data-testid="theme">{theme}</output><output data-testid="density">{density}</output><button onClick={() => setTheme("unknown")}>Tema inválido</button><button onClick={() => setDensity("compact")}>Compacto</button></>; }

afterEach(() => {
  while (mounted.length) { const { container, root } = mounted.pop(); act(() => root.unmount()); container.remove(); }
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.density;
});

describe("ARCD Theme Engine", () => {
  it.each(["cristal","operacional","saas","plataforma"])("F12 · tema desligado %s salvo volta ao Preciso e some da lista", theme => {
    expect(enabledThemeIds).not.toContain(theme);
    expect(themeRegistry[theme]).toBeUndefined();
    expect(temasDesligados[theme].enabled).toBe(false);
    localStorage.setItem(THEME_STORAGE_KEYS.theme,theme);
    const container=render(<ThemeProvider><Probe/></ThemeProvider>);
    expect(container.querySelector('[data-testid="theme"]').textContent).toBe(DEFAULT_THEME);
    expect(document.documentElement.dataset.theme).toBe("marcell");
  });
  it("aplica o tema do portal sem substituir a preferência do ERP",()=>{
    localStorage.setItem(THEME_STORAGE_KEYS.theme,"noite");
    const container=render(<ThemeProvider themeOverride="vidro"><Probe/></ThemeProvider>);
    expect(container.querySelector('[data-testid="theme"]').textContent).toBe("vidro");
    expect(document.documentElement.dataset.theme).toBe("vidro");
    expect(localStorage.getItem(THEME_STORAGE_KEYS.theme)).toBe("noite");
  });
  it("troca um tema salvo que não existe mais pelo padrão sem apagar densidade ou outras preferências", () => {
    const oldTheme="tema-descontinuado";
    localStorage.setItem(THEME_STORAGE_KEYS.theme,oldTheme);
    localStorage.setItem(THEME_STORAGE_KEYS.density,"compact");
    localStorage.setItem("financial-scope","preserve");
    render(<ThemeProvider><Probe /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME);
    expect(document.documentElement.dataset.density).toBe("compact");
    expect(localStorage.getItem("financial-scope")).toBe("preserve");
  });
  it("inicia no tema e na densidade padrão e persiste atributos no documento", () => {
    const container = render(<ThemeProvider><Probe /></ThemeProvider>);
    expect(container.querySelector('[data-testid="theme"]').textContent).toBe(DEFAULT_THEME);
    expect(container.querySelector('[data-testid="density"]').textContent).toBe(DEFAULT_DENSITY);
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME);
    expect(document.documentElement.dataset.density).toBe(DEFAULT_DENSITY);
    expect(localStorage.getItem(THEME_STORAGE_KEYS.theme)).toBe(DEFAULT_THEME);
  });

  it("aceita densidade válida e faz fallback de tema desconhecido", () => {
    const container = render(<ThemeProvider><Probe /></ThemeProvider>);
    act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Compacto").click());
    expect(document.documentElement.dataset.density).toBe("compact");
    act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Tema inválido").click());
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME);
  });

  it("valida preferências e tokens obrigatórios", () => {
    expect(normalizeTheme("tema-descontinuado")).toBe(DEFAULT_THEME);
    expect(normalizeDensity("wide")).toBe(DEFAULT_DENSITY);
    expect(validateThemeTokens(token => token === "--arcd-focus-ring" ? "" : "#ffffff")).toEqual({ valid: false, missing: ["--arcd-focus-ring"], invalid: [] });
    expect(validateThemeTokens(() => "#ffffff")).toEqual({ valid: true, missing: [], invalid: [] });
    expect(validateThemeTokens(token => token === "--arcd-focus-ring" ? "not-a-color" : "#ffffff")).toEqual({ valid: false, missing: [], invalid: ["--arcd-focus-ring"] });
    expect(isValidThemeColor("var(--arcd-action-primary)")).toBe(true);
  });

  it("permite ajustar densidade e restaurar o padrão no seletor", () => {
    const container = render(<ThemeProvider><ThemeSettings /></ThemeProvider>);
    const selects = container.querySelectorAll("select");
    expect([...selects[0].options].map(option => option.value)).toEqual(enabledThemeIds);
    act(() => { selects[0].value = "marcell"; selects[0].dispatchEvent(new Event("change", { bubbles: true })); });
    expect(document.documentElement.dataset.theme).toBe("marcell");
    expect(document.documentElement.style.getPropertyValue("--arcd-nav-surface")).toBe(themeRegistry.marcell.tokens["--arcd-nav-surface"]);
    act(() => { selects[1].value = "spacious"; selects[1].dispatchEvent(new Event("change", { bubbles: true })); });
    expect(document.documentElement.dataset.density).toBe("spacious");
    act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Restaurar padrão").click());
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME);
    expect(document.documentElement.dataset.density).toBe(DEFAULT_DENSITY);
  });

  it.each(enabledThemeIds)("reaplica o tema %s salvo sem alterar outras preferências", theme => {
    localStorage.setItem(THEME_STORAGE_KEYS.theme,theme);
    localStorage.setItem("financial-scope","obra-a");
    const container=render(<ThemeProvider><ThemeSettings /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe(theme);
    expect(validateThemeTokens(token=>document.documentElement.style.getPropertyValue(token)).valid).toBe(true);
    expect(container.querySelector('[role="status"]').textContent).toBe(themeRegistry[theme].description);
    expect(localStorage.getItem("financial-scope")).toBe("obra-a");
  });

  it("mantém TabRow e PageHero legados conectados a classes semânticas", () => {
    const shared = readFileSync(resolve(process.cwd(), "src/legacy/ui.jsx"), "utf8");
    const pageHero = shared.slice(shared.indexOf("function PageHero"), shared.indexOf("function TabRow"));
    const tabRow = shared.slice(shared.indexOf("function TabRow"), shared.indexOf("function Divider"));
    // O painel inicial saiu de LegacyApp.jsx em 14/12/2026.
    const dashboard = readFileSync(resolve(process.cwd(), "src/features/dashboard/Dashboard.jsx"), "utf8");
    const kpiCard = dashboard.slice(dashboard.indexOf("function KpiCard"), dashboard.indexOf("function DashboardTechHero"));
    expect(pageHero).toMatch(/className="[^"]*\bpage-hero\b[^"]*"/);
    expect(pageHero).not.toContain("style={{");
    expect(tabRow).toContain('className="tab-row"');
    expect(tabRow).toContain('aria-pressed={isActive}');
    expect(kpiCard).toContain('className="dashboard-kpi"');
    expect(kpiCard).not.toContain("style={{");
  });
});
