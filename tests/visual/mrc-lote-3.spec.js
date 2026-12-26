import { expect, test } from '@playwright/test';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { themeRegistry } from '../../src/design-system/themes/themeRegistry.js';

// Lote 3 da crítica do design system (23/12/2026): fundamentos e temas (F9, F11, F13),
// medido no Chromium com o CSS compilado do ERP (npm run build:local).
const build = resolve(process.env.MARCELL_UI_BUILD_DIR || 'dist', 'assets');

async function erpStyles() {
  const sheets = (await readdir(build)).filter(file => file.endsWith('.css'));
  const contents = await Promise.all(sheets.map(file => readFile(resolve(build, file), 'utf8')));
  // O contrato do botão e o dos submenus (abas) podem cair em arquivos diferentes
  // do build; carrega os dois, na ordem do build.
  const markers = ['.mrc-button[data-mrc-role]', '--submenu-height'];
  const found = markers.map(marker => contents.find(content => content.includes(marker)));
  if (found.some(sheet => !sheet)) throw new Error('O build não contém os contratos de botão e de submenu do ERP.');
  return [...new Set(found)].join('\n');
}

async function mount(page, theme, body) {
  const tokens = Object.entries(themeRegistry[theme].tokens).map(([name, value]) => `${name}:${value}`).join(';');
  await page.setContent(`<html lang="pt-BR" data-theme="${theme}" data-density="compact" style="${tokens}"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${body}</body></html>`);
  await page.addStyleTag({ content: await erpStyles() });
  // Mede o estado final, não o meio da transição de cor de 120 ms.
  await page.addStyleTag({ content: '*{transition:none!important}' });
}


// Contraste WCAG do texto do botão sobre o fundo efetivo (cores com transparência
// compostas sobre os ancestrais até a página).
async function contrast(page, selector) {
  return page.evaluate(sel => {
    const parse = value => { const m = value.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [r, g, b, a]; };
    const over = (top, base) => top.slice(0, 3).map((c, i) => c * top[3] + base[i] * (1 - top[3])).concat(1);
    const background = element => {
      const layers = [];
      for (let node = element; node && node.nodeType === 1; node = node.parentElement) { const color = parse(getComputedStyle(node).backgroundColor); if (color && color[3] > 0) layers.push(color); }
      return layers.reverse().reduce((base, layer) => over(layer, base), [255, 255, 255, 1]);
    };
    const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const el = document.querySelector(sel); const bg = background(el); const fg = over(parse(getComputedStyle(el).color), bg);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); return Math.round((a + 0.05) / (b + 0.05) * 100) / 100;
  }, selector);
}


const hexToRgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

test('F13 · Noite: fundo, luzes e vidro do cabeçalho vêm dos tokens', async ({ page }) => {
  await mount(page, 'noite', `<div class="arcd-app-shell"><header class="arcd-topbar" id="top">x</header><main class="arcd-main"><span class="arcd-number" id="n">1.234</span></main></div>`);
  const look = await page.evaluate(() => ({
    html: getComputedStyle(document.documentElement).backgroundColor,
    shell: getComputedStyle(document.querySelector('.arcd-app-shell')).backgroundImage,
    top: getComputedStyle(document.querySelector('#top')).backgroundImage,
    number: getComputedStyle(document.querySelector('#n')).color,
    mark: (s => ({ backgroundImage: s.backgroundImage, opacity: s.opacity }))(getComputedStyle(document.querySelector('.arcd-main'),'::after')),
  }));
  expect(look.html).toBe(hexToRgb(themeRegistry.noite.tokens['--arcd-surface-page']));
  expect(look.mark.backgroundImage).toContain('emblem-marca-dagua-noite.svg');
  expect(Number(look.mark.opacity)).toBeLessThan(1);
  // Mesmo fundo que a main calculava antes de as cores irem para o registro.
  // Desde 25/12/2026 o emblema sai do fundo fixo e vai para o fim da área de trabalho (main::after, discreto).
  expect(look.shell).toMatch(/^linear-gradient\(150deg, rgb\(16, 34, 58\) 0%, rgb\(10, 21, 38\) 38%, rgb\(7, 13, 24\) 70%, rgb\(13, 20, 32\) 100%\)$/);
  expect(look.top).toContain('linear-gradient');
  expect(look.number).toBe(hexToRgb('#f6f8fb'));
});

test('F13 · Noite na impressão volta à paleta clara', async ({ page }) => {
  await mount(page, 'noite', `<div class="arcd-app-shell"><main class="arcd-main"><p id="p" style="color:var(--arcd-text-primary);background:var(--arcd-surface-card)">Texto</p><span id="d" style="color:var(--arcd-danger-text)">-1</span></main></div>`);
  await page.emulateMedia({ media: 'print' });
  const look = await page.evaluate(() => ({ html: getComputedStyle(document.documentElement).backgroundColor, text: getComputedStyle(document.querySelector('#p')).color, card: getComputedStyle(document.querySelector('#p')).backgroundColor, danger: getComputedStyle(document.querySelector('#d')).color }));
  expect(look).toEqual({ html: 'rgb(255, 255, 255)', text: hexToRgb('#0d1b2e'), card: 'rgb(255, 255, 255)', danger: hexToRgb('#a2323b') });
});

for (const theme of ['marcell', 'noite', 'vidro']) {
  test(`F13 · contexto de obra legível · ${theme}`, async ({ page }) => {
    await mount(page, theme, `<main class="arcd-main" style="background:var(--arcd-surface-card)"><section data-context="field" style="background:var(--arcd-surface-card)"><p id="s" style="color:var(--arcd-text-secondary)">Etapa em andamento</p></section></main>`);
    expect(await contrast(page, '#s')).toBeGreaterThanOrEqual(4.5);
  });

  test(`F9 · raio do botão igual com e sem tema · ${theme}`, async ({ page }) => {
    await mount(page, theme, `<button class="mrc-button" data-mrc-role="secondary" data-mrc-size="md" id="b">Ok</button>`);
    const withTheme = await page.locator('#b').evaluate(el => getComputedStyle(el).borderTopLeftRadius);
    await page.evaluate(() => { document.documentElement.removeAttribute('style'); document.documentElement.removeAttribute('data-theme'); });
    const withoutTheme = await page.locator('#b').evaluate(el => getComputedStyle(el).borderTopLeftRadius);
    expect(withTheme).toBe('6px');
    expect(withoutTheme).toBe(withTheme);
  });
}

test('F11 · Vidro: borda do cartão visível e três níveis de texto', async ({ page }) => {
  await mount(page, 'vidro', `<div id="c" style="background:var(--arcd-surface-card);border:1px solid var(--arcd-border-default)">x</div>`);
  const border = await page.locator('#c').evaluate(el => getComputedStyle(el).borderTopColor);
  expect(border).not.toMatch(/^rgba\(255, 255, 255/);
  const t = themeRegistry.vidro.tokens;
  expect(new Set([t['--arcd-text-primary'], t['--arcd-text-secondary'], t['--arcd-text-muted']]).size).toBe(3);
});

test('F13 · Preciso: fundo, caixa de vidro e cabeçalho iguais aos de antes, vindos do registro', async ({ page }) => {
  await mount(page, 'marcell', `<div class="arcd-app-shell"><header class="arcd-topbar" id="top">x</header><main class="arcd-main"><div class="mrc-box" id="box">x</div></main></div>`);
  const look = await page.evaluate(() => ({
    shell: getComputedStyle(document.querySelector('.arcd-app-shell')).backgroundImage,
    shellColor: getComputedStyle(document.querySelector('.arcd-app-shell')).backgroundColor,
    box: getComputedStyle(document.querySelector('#box')).backgroundImage,
    top: getComputedStyle(document.querySelector('#top')).backgroundColor,
  }));
  expect(look.shell).toMatch(/^radial-gradient\(70vmax 50vmax at 88% 12%, rgba\(185, 152, 91, 0\.12\), rgba\(0, 0, 0, 0\) 60%\), radial-gradient\(60vmax 50vmax at 8% 92%, rgba\(58, 90, 133, 0\.14\), rgba\(0, 0, 0, 0\) 60%\), none$/);
  expect(look.shellColor).toBe('rgb(233, 237, 241)');
  expect(look.box).toBe('linear-gradient(135deg, rgba(255, 255, 255, 0.66), rgba(255, 255, 255, 0.5) 55%, rgba(255, 255, 255, 0.6))');
  expect(look.top).toBe('rgba(255, 255, 255, 0.55)');
});

test('F8 · Compacta no desktop: corpo e tabela 13 px, controles 14 px, títulos 14/17/20', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 0) < 768, 'No celular os campos de digitação têm 16 px.');
  await mount(page, 'marcell', `<div class="arcd-app-shell"><main class="arcd-main" data-workspace="catalogo">
    <h1 class="arcd-heading-page" id="h1">Compras</h1><h2 class="arcd-heading-section" id="h2">Fila</h2><h3 class="arcd-heading-card" id="h3">Pedido</h3>
    <p class="arcd-body" id="body">Texto</p><span class="arcd-caption" id="cap">Apoio</span>
    <button class="mrc-button" data-mrc-role="secondary" data-mrc-size="md" id="btn">Salvar</button></main></div>`);
  const size = sel => page.locator(sel).evaluate(el => getComputedStyle(el).fontSize);
  expect({ h1: await size('#h1'), h2: await size('#h2'), h3: await size('#h3'), body: await size('#body'), cap: await size('#cap'), btn: await size('#btn') })
    .toEqual({ h1: '20px', h2: '17px', h3: '14px', body: '13px', cap: '12px', btn: '14px' });
});
