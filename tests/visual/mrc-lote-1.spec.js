import { expect, test } from '@playwright/test';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { themeRegistry } from '../../src/design-system/themes/themeRegistry.js';

// Lote 1 da crítica do design system (22/12/2026): F1, F4, F5, F6 e F7, medidos
// no Chromium com o CSS compilado do ERP (npm run build:local).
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
}

// Mesma marcação que components/ui/button.jsx renderiza para rótulo só de texto.
const button = (role, label, extra = '') => `<button type="button" class="mrc-button" data-mrc-role="${role}" data-mrc-size="md" ${extra}><span class="mrc-button__label">${label}</span></button>`;

for (const theme of ['marcell', 'noite']) {
  test(`F1 · em layout automático o rótulo do botão não quebra no meio da palavra · ${theme}`, async ({ page }) => {
    const cells = ['primary', 'secondary', 'quiet', 'destructive'].map(role => `<td style="width:1%">${button(role, 'Conferir registro')}</td>`).join('');
    await mount(page, theme, `<table style="width:200px;table-layout:auto"><tr>${cells}</tr></table>`);
    const words = await page.evaluate(() => [...document.querySelectorAll('button')].flatMap(btn => {
      const text = btn.querySelector('.mrc-button__label').firstChild; const out = [];
      for (const match of text.textContent.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(text, match.index); range.setEnd(text, match.index + match[0].length);
        out.push({ word: match[0], lines: new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size });
      }
      return out;
    }));
    expect(words.length).toBe(8);
    expect(words.filter(item => item.lines > 1)).toEqual([]);
  });

  test(`F1 · em espaço fixo estreito o botão não passa do contêiner nem invade o vizinho · ${theme}`, async ({ page }) => {
    const trio = ['Desconsiderar', 'Rematerialização', 'Conferir registro'].map(label => button('secondary', label)).join('');
    await mount(page, theme, `<div class="box" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:240px">${trio}</div><div class="box" style="display:flex;gap:8px;width:240px">${trio}</div><div class="box" style="width:60px">${button('primary', 'Desconsiderar')}</div>`);
    const boxes = await page.$$eval('.box', items => items.map(box => {
      const outer = box.getBoundingClientRect();
      const buttons = [...box.querySelectorAll('button')];
      const rects = buttons.map(btn => btn.getBoundingClientRect());
      // O texto também fica dentro da caixa do próprio botão (não vaza para o vizinho).
      const textOutside = buttons.some(btn => {
        const range = document.createRange(); range.selectNodeContents(btn.querySelector('.mrc-button__label'));
        const text = range.getBoundingClientRect(), own = btn.getBoundingClientRect();
        return text.left < own.left - 1 || text.right > own.right + 1;
      });
      return {
        overflow: textOutside || box.scrollWidth > box.clientWidth + 1 || rects.some(rect => rect.right > outer.right + 1),
        overlap: rects.some((rect, index) => index > 0 && rect.left < rects[index - 1].right - 1 && Math.abs(rect.top - rects[index - 1].top) < 1),
      };
    }));
    expect(boxes).toEqual([{ overflow: false, overlap: false }, { overflow: false, overlap: false }, { overflow: false, overlap: false }]);
  });

  test(`F4 · carregando mantém a cor do papel e o foco · ${theme}`, async ({ page }) => {
    // Marcação real do Btn legado (data-variant) dentro da área de trabalho: é a que o
    // tema Noite estiliza como indisponível.
    const legacy = extra => `<button type="button" class="mrc-button arcd-btn" data-mrc-role="primary" data-mrc-size="md" data-variant="primary" ${extra}>Salvar</button>`;
    await mount(page, theme, `<main class="arcd-main" data-workspace="compras">${legacy('aria-busy="true" aria-disabled="true"')}${legacy('disabled')}${legacy('')}</main>`);
    const [busy, disabled, ready] = await page.$$eval('button', items => items.map(item => ({ opacity: getComputedStyle(item).opacity, background: getComputedStyle(item).backgroundImage + ' ' + getComputedStyle(item).backgroundColor, border: getComputedStyle(item).borderTopStyle, cursor: getComputedStyle(item).cursor })));
    // Ocupado ≠ indisponível: mantém a cor do papel, sem esmaecer.
    expect(busy.opacity).toBe('1');
    expect(busy.background).toBe(ready.background);
    expect(busy.border).toBe(ready.border);
    expect(busy.cursor).toBe('progress');
    // Indisponível tem aparência própria (superfície neutra, F16), diferente do pronto e do ocupado.
    expect(disabled.background).not.toBe(ready.background);
    await page.locator('button').first().focus();
    await expect(page.locator('button').first()).toBeFocused();
  });

  test(`F5 · erro se distingue de vazio na tela · ${theme}`, async ({ page }) => {
    await mount(page, theme, `<section class="arcd-feedback-state"><h2 class="arcd-feedback-state__title">Nenhum registro</h2></section><section class="arcd-feedback-state arcd-feedback-state--error" role="alert"><h2 class="arcd-feedback-state__title">Não foi possível carregar</h2></section>`);
    const [empty, error] = await page.$$eval('section', items => items.map(item => ({ border: getComputedStyle(item).borderTopColor, background: getComputedStyle(item).backgroundColor, style: getComputedStyle(item).borderTopStyle })));
    expect(error.border).not.toBe(empty.border);
    expect(error.background).not.toBe(empty.background);
    expect(error.style).toBe('solid');
  });
}

test.describe('celular', () => {
  test.skip(({ isMobile }) => !isMobile, 'Regras de toque valem abaixo de 768 px.');

  for (const theme of ['marcell', 'noite']) {
    test(`F6 · campos de toque com fonte de pelo menos 16 px na densidade compacta · ${theme}`, async ({ page }) => {
      await mount(page, theme, `<div class="arcd-app-shell"><main class="arcd-main" data-workspace="compras"><label>Situação <select class="arcd-control arcd-select" data-mrc-control><option>Todas</option></select></label><input class="arcd-control arcd-input" data-mrc-control aria-label="Busca"><textarea class="arcd-control arcd-textarea" data-mrc-control aria-label="Observação"></textarea><select aria-label="Obra"><option>Obra</option></select></main></div>`);
      const sizes = await page.$$eval('select, input, textarea', items => items.map(item => ({ tag: item.tagName, size: parseFloat(getComputedStyle(item).fontSize) })));
      expect(sizes.filter(item => item.size < 16)).toEqual([]);
    });

    test(`F7 · busca, ordenação e abas com alvo de 44 px · ${theme}`, async ({ page }) => {
      await mount(page, theme, `<div class="arcd-data-table"><input class="arcd-data-table__search" aria-label="Buscar fornecedor"><table><thead><tr><th><button type="button" class="arcd-data-table__sort">Prazo</button></th></tr></thead></table></div><main class="arcd-main" data-workspace="compras"><div role="tablist" class="inline-flex"><button role="tab" class="inline-flex min-h-8 items-center" type="button">Custos</button></div></main>`);
      const sizes = await page.$$eval('input, button', items => items.map(item => { const rect = item.getBoundingClientRect(); return { label: item.getAttribute('aria-label') || item.textContent, height: Math.round(rect.height), width: Math.round(rect.width) }; }));
      expect(sizes.filter(item => item.height < 44 || item.width < 44)).toEqual([]);
    });
  }
});
