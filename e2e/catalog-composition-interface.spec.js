import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { data as fixture, profile } from '../scripts/fixtures/workflow-priorities-data.mjs';
import { expandSectionDelta } from '../src/domains/sync/section-delta.js';

const composition = {
  id: 'composition-ui', codigo: 'ARCD901', descricao: 'Composição de teste para conferência de insumos',
  unidade: 'UN', origemFonte: 'SINAPI', origemCodigo: '12345',
  itens: [{ id: 'item-ui', tipoItem: 'INSUMO', fonte: 'SINAPI', codigo: '00001', descricao: 'Material de teste', unidade: 'UN', coeficiente: 2, precoUnit: 12.5 }],
};

test('Cadastros permite abrir e editar a tabela de composição pelo teclado', async ({ page }, info) => {
  let data = {
    ...structuredClone(fixture),
    composicoesEmpresa: [composition],
    unidades: [{ id: 'unit-ui', sigla: 'cx', nome: 'Caixa de teste' }],
    materiais: [{ id: 'material-ui', codigo: 'ARCD902', descricao: 'Insumo de teste', unidade: 'cx', estoqueMin: 2, precoMedio: 5 }],
    fornecedores: [{ id: 'supplier-ui', nome: 'Fornecedor de teste', categorias: [] }],
    terceirizados: [{ id: 'contractor-ui', nome: 'Terceirizado de teste', servico: 'Instalação' }],
    composicoes: [{ id: 'stock-ui', codigo: 'ARCD903', nome: 'Composição de estoque de teste', unidade: 'cx', itens: [{ materialId: 'material-ui', coef: 1 }] }],
  };
  let allowSave = false;
  let updatedAt = '2026-12-03T15:00:00Z';
  const writes = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ id, theme }) => {
    sessionStorage.setItem('arcd-section:' + id, 'cad');
    localStorage.setItem('arcd-theme', theme);
  }, { id: profile.id, theme: info.project.metadata.theme });
  await page.route('https://**/*', route => route.abort());
  if (process.env.MARCELL_BUILD_DIR) {
    const root = resolve(process.env.MARCELL_BUILD_DIR);
    await page.route('http://127.0.0.1:4530/**', async route => {
      const pathname = decodeURIComponent(new URL(route.request().url()).pathname);
      const file = resolve(root, pathname === '/' ? 'index.html' : `.${pathname}`);
      if (!file.startsWith(`${root}${sep}`) || !(await stat(file).catch(() => null))?.isFile()) {
        return route.fulfill({ status: 404 });
      }
      return route.fulfill({ path: file });
    });
  }
  await page.route('**/api/**', route => {
    const payload = route.request().postDataJSON();
    const action = payload?.action || '';
    if (/save|command|upsert|delete|upload/.test(action)) {
      writes.push(action);
      if (allowSave && ['save', 'save-sections'].includes(action)) {
        const sections = { ...payload.payload, ...payload.sections };
        for (const [name, delta] of Object.entries(payload.sectionDeltas || {})) {
          sections[name] = expandSectionDelta(delta, data[name]).incoming;
        }
        data = { ...data, ...sections };
        updatedAt = '2026-12-03T15:01:00Z';
        return route.fulfill({ json: { ok: true, data, savedSections: Object.keys(sections), updatedAt } });
      }
      return route.fulfill({ status: 503, json: { ok: false, error: 'Gravação de teste bloqueada.' } });
    }
    return route.fulfill({ json: {
      ok: true, usuarios: [profile], usuario: profile, data, accessToken: 'qa-local', refreshToken: 'qa-local',
      precisaSetup: false, items: [], bases: [], presencas: [], updatedAt,
    } });
  });
  await page.goto('/');
  await page.locator('#login-email').fill(profile.email);
  await page.locator('#login-senha').fill('qa-local');
  await page.getByRole('button', { name: 'Acessar central MARCELL', exact: true }).click();
  await page.getByRole('button', { name: /^Composições\b/ }).click();
  const trigger = page.getByRole('button', { name: /^Editar ARCD901/ });
  const before = process.env.MARCELL_CAPTURE_BASELINE === '1';
  if (before) {
    await page.screenshot({ path: info.outputPath('lista-antes.png') });
    await page.getByText(/^ARCD901 ·/).click();
  } else {
    await page.screenshot({ path: info.outputPath('lista-depois.png') });
    const more = page.locator('summary[aria-label^="Mais ações de ARCD901"]');
    await more.press('Enter');
    await expect(page.getByRole('button', { name: 'Excluir cadastro' })).toBeVisible();
    await more.press('Escape');
    await expect(more).toBeFocused();
    await expect(page.getByRole('button', { name: 'Excluir cadastro' })).toBeHidden();
    await trigger.focus();
    await expect(trigger).toBeFocused();
    await trigger.press('Enter');
  }

  const dialog = page.getByRole('dialog', { name: 'Editar composição da empresa' });
  await expect(dialog).toBeVisible();
  const beforeOrAfter = await new AxeBuilder({ page }).include('.arcd-dialog')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  await info.attach('axe', { body: JSON.stringify(beforeOrAfter.violations.map(({ id, nodes }) => ({
    id, targets: nodes.map(node => node.target),
  })), null, 2), contentType: 'application/json' });
  await page.screenshot({ path: info.outputPath(before ? 'editor-antes.png' : 'editor-depois.png') });
  if (before) return;

  expect(beforeOrAfter.violations).toEqual([]);
  const table = dialog.getByRole('region', { name: 'Insumos e composições auxiliares' });
  await table.focus();
  await expect(table).toBeFocused();
  const viewport = page.viewportSize();
  const overflow = await table.evaluate(node => node.scrollWidth - node.clientWidth);
  if (viewport.width < 768) {
    expect(overflow).toBeGreaterThan(0);
  }
  if (overflow > 0) {
    await table.press('ArrowRight');
    await expect.poll(() => table.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  const controls = await table.locator('tbody [data-mrc-control]').evaluateAll(elements => elements.map(element => {
    const { top, height, width } = element.getBoundingClientRect();
    const { fontFamily, fontSize, fontWeight, paddingLeft, paddingRight } = getComputedStyle(element);
    const canvas = document.createElement('canvas').getContext('2d');
    canvas.font = `${fontWeight} ${fontSize} ${fontFamily}`;
    const textWidth = canvas.measureText(element.value).width;
    const contentWidth = element.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
    return { field: element.getAttribute('aria-label'), top, height, width, fontFamily, fontSize, contentWidth, textWidth };
  }));
  await info.attach('Geometria e tipografia dos campos da linha', { body: JSON.stringify(controls), contentType: 'application/json' });
  expect(controls).toHaveLength(7);
  expect(controls[0].width).toBeGreaterThan(100);
  expect(controls[3].width).toBeGreaterThan(140);
  for (const control of controls.slice(1, 5)) {
    expect(control.contentWidth, control.field).toBeGreaterThan(control.textWidth);
  }
  for (const key of ['top', 'height']) {
    const measurements = controls.map(control => control[key]);
    expect(Math.max(...measurements) - Math.min(...measurements)).toBeLessThanOrEqual(1);
  }
  expect(new Set(controls.map(({ fontFamily, fontSize }) => `${fontFamily} ${fontSize}`)).size).toBe(1);
  const description = dialog.getByRole('textbox', { name: 'Descrição do item 1' });
  const originalDescription = await description.inputValue();
  await description.fill('Material com descrição extensa usado para validar a edição em tela pequena');
  const coefficient = dialog.getByRole('spinbutton', { name: 'Coeficiente do item 1' });
  await coefficient.fill('0');
  await dialog.getByRole('button', { name: 'Salvar no cadastro' }).click();
  await expect(page.getByText('Adicione ao menos um insumo e informe coeficientes maiores que zero.', { exact: true })).toBeVisible();
  await expect(description).toHaveValue('Material com descrição extensa usado para validar a edição em tela pequena');
  await coefficient.fill('4');
  await expect(dialog.getByRole('cell', { name: /R\$\s*50,00/ })).toBeVisible();
  await dialog.getByRole('button', { name: 'Adicionar item manual' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Descrição do item 2' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Remover item 2' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Descrição do item 2' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Salvar no cadastro' })).toBeInViewport();
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'Descartar alterações?', exact: true });
  if (await confirmation.isVisible()) {
    await confirmation.getByRole('button', { name: 'Descartar alterações', exact: true }).click();
  }
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.press('Enter');
  await expect(dialog.getByRole('textbox', { name: 'Descrição do item 1' })).toHaveValue(originalDescription);
  expect(writes).toEqual([]);
  if (info.project.name === 'marcell-1440') {
    allowSave = true;
    await coefficient.fill('4');
    await dialog.getByRole('button', { name: 'Salvar no cadastro' }).click();
    await expect(page.getByText('Composição da empresa atualizada e salva.', { exact: true })).toBeVisible();
    await expect(dialog).toHaveCount(0);
    expect(writes).toHaveLength(1);
    expect(data.composicoesEmpresa).toEqual([
      expect.objectContaining({ id: composition.id, origemCodigo: composition.origemCodigo, itens: [
        expect.objectContaining({ id: 'item-ui', coeficiente: 4, precoUnit: 12.5 }),
      ] }),
    ]);
    expect(data.baseFavoritos).toEqual(expect.arrayContaining([
      expect.objectContaining({ codigo: composition.codigo, precoUnit: 50 }),
    ]));
    await page.reload();
    await page.getByRole('button', { name: /^Composições\b/ }).click();
    await trigger.press('Enter');
    await expect(coefficient).toHaveValue('4');
  }
  if (['marcell-390', 'marcell-1440'].includes(info.project.name)) {
    await page.keyboard.press('Escape');
    const openAndReturn = async name => {
      const action = page.getByRole('button', { name });
      const panel = page.getByRole('dialog');
      await action.press('Enter');
      await expect(panel).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);
      await expect(action).toBeFocused();
    };
    await openAndReturn(/^Editar .*Composição de estoque de teste/i);
    for (const [category, action] of [
      [/^Unidades de medida/, /^Editar cx$/i],
      [/^Insumos\b/, /^Editar Insumo de teste$/i],
      [/^Fornecedores\b/, /^Editar Fornecedor de teste$/i],
      [/^Terceirizados\b/, /^Editar Terceirizado de teste$/i],
    ]) {
      await page.getByRole('button', { name: /← Cadastros/ }).click();
      await page.getByRole('button', { name: category }).click();
      await openAndReturn(action);
    }
  }
  expect(errors).toEqual([]);
});
