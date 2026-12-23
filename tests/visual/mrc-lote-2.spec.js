import { expect, test } from '@playwright/test';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { themeRegistry } from '../../src/design-system/themes/themeRegistry.js';

// Lote 2 da crítica do design system (22/12/2026): botão (F3, F14, F15, F16, F22),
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


const button = (role, label, extra = '') => `<button type="button" class="mrc-button" data-mrc-role="${role}" data-mrc-size="md" ${extra}><span class="mrc-button__label">${label}</span></button>`;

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

for (const theme of Object.keys(themeRegistry)) {
  test(`F14 · discreto usa o texto principal e é legível · ${theme}`, async ({ page }) => {
    await mount(page, theme, `<main class="arcd-main" style="background:var(--arcd-surface-page);padding:16px"><p id="p" style="color:var(--arcd-text-primary)">x</p>${button('quiet', 'Mais ações', 'id="q"')}</main>`);
    const [quiet, text] = await page.evaluate(() => ['#q', '#p'].map(s => getComputedStyle(document.querySelector(s)).color));
    expect(quiet).toBe(text);
    expect(await contrast(page, '#q')).toBeGreaterThanOrEqual(4.5);
  });

  test(`F15 e F16 · destrutivo cheio e indisponível têm texto legível · ${theme}`, async ({ page }) => {
    await mount(page, theme, `<main class="arcd-main" style="background:var(--arcd-surface-page);padding:16px">
      ${button('destructive-solid', 'Excluir definitivamente', 'id="ds"')}
      ${button('primary', 'Aprovar', 'id="dp" disabled')}
      ${button('secondary', 'Exportar', 'id="dsec" aria-disabled="true"')}
      ${button('primary', 'Salvar', 'id="ready"')}</main>`);
    expect(await contrast(page, '#ds')).toBeGreaterThanOrEqual(4.5);
    for (const id of ['#dp', '#dsec']) {
      expect(await page.locator(id).evaluate(el => getComputedStyle(el).opacity)).toBe('1');
      expect(await contrast(page, id)).toBeGreaterThanOrEqual(4.5);
    }
    // Indisponível não se confunde com o principal pronto.
    const look = sel => page.locator(sel).evaluate(el => { const s = getComputedStyle(el); return `${s.backgroundColor}|${s.backgroundImage}`; });
    expect(await look('#dp')).not.toBe(await look('#ready'));
  });
}

test('F3 · no Noite, todo botão de papel principal recebe o dourado, com qualquer apelido', async ({ page }) => {
  await mount(page, 'noite', `<main class="arcd-main">
    <button class="mrc-button arcd-btn" data-mrc-role="primary" data-mrc-size="md" data-variant="primary" id="a">Salvar</button>
    <button class="mrc-button arcd-btn" data-mrc-role="primary" data-mrc-size="md" data-variant="success" id="b">Concluir</button>
    <button class="mrc-button" data-mrc-role="primary" data-mrc-size="md" id="c">Enviar</button></main>`);
  const images = await page.evaluate(() => ['#a', '#b', '#c'].map(s => getComputedStyle(document.querySelector(s)).backgroundImage));
  expect(images[0]).toContain('linear-gradient');
  expect(new Set(images).size).toBe(1);
});

test('F22 · na densidade compacta do desktop, sm é menor que o padrão', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 0) < 768, 'No celular os dois têm a área de toque de 44 px.');
  await mount(page, 'marcell', `<div class="arcd-app-shell"><main class="arcd-main" data-workspace="catalogo">
    ${button('secondary', 'Padrão', 'id="md"')}<button class="mrc-button" data-mrc-role="secondary" data-mrc-size="sm" id="sm"><span class="mrc-button__label">Pequeno</span></button></main></div>`);
  const [md, sm] = await page.evaluate(() => ['#md', '#sm'].map(s => document.querySelector(s).getBoundingClientRect().height));
  expect(sm).toBeLessThan(md);
  expect(sm).toBeGreaterThanOrEqual(24);
});

test('F22 · fora da área de trabalho (portal, catálogo), sm também é menor que o padrão', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 0) < 768, 'No celular os dois têm a área de toque de 44 px.');
  await mount(page, 'marcell', `${button('secondary', 'Padrão', 'id="md"')}<button class="mrc-button" data-mrc-role="secondary" data-mrc-size="sm" id="sm"><span class="mrc-button__label">Pequeno</span></button>`);
  // Os tokens comuns (foundations.js) chegam como estilo do elemento raiz, como no ThemeProvider.
  const [md, sm] = await page.evaluate(() => ['#md', '#sm'].map(s => document.querySelector(s).getBoundingClientRect().height));
  expect(sm).toBeLessThan(md);
});

test('F22 · na densidade confortável, o sm continua com 36 px', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 0) < 768, 'No celular os dois têm a área de toque de 44 px.');
  const tokens = Object.entries(themeRegistry.marcell.tokens).map(([name, value]) => `${name}:${value}`).join(';');
  await page.setContent(`<html data-theme="marcell" data-density="comfortable" style="${tokens}"><body><button class="mrc-button" data-mrc-role="secondary" data-mrc-size="sm" id="sm"><span class="mrc-button__label">Pequeno</span></button></body></html>`);
  await page.addStyleTag({ content: await erpStyles() });
  expect(await page.locator('#sm').evaluate(el => el.getBoundingClientRect().height)).toBe(36);
});
