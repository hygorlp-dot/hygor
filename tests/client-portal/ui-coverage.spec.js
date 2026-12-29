import AxeBuilder from '@axe-core/playwright';
import { inventoryComponents } from '../visual/component-inventory.mjs';
import { expect, test } from '@playwright/test';
import { PORTAL_PAGES } from '../../src/client-portal/navigation.js';
import { portalProjectPath } from '../../src/client-portal/routes.js';
import { extname, resolve, sep } from 'node:path';
import { stat } from 'node:fs/promises';
import { newPortalDatabase } from '../../server/client-portal.test-helper.js';
import { portalFixture, seedPortalSource } from '../../server/client-portal.fixture.js';
import { executeClientPortalAdmin } from '../../server/client-portal-admin.js';
import { handleClientPortal } from '../../api/client.js';

const preview = process.env.MARCELL_PORTAL_BUILD_URL ? new URL(process.env.MARCELL_PORTAL_BUILD_URL) : null;
const buildRoot = process.env.MARCELL_PORTAL_BUILD_DIR && resolve(process.env.MARCELL_PORTAL_BUILD_DIR);
if (preview && (preview.protocol !== 'http:' || preview.hostname !== '127.0.0.1')) {
  throw new Error('A prévia do Portal para a auditoria deve usar HTTP local em 127.0.0.1.');
}

const portalTest = test.extend({
  localDatabase: async ({}, use) => {
    if (!buildRoot) return use(null);
    const db = await newPortalDatabase();
    try {
      const data = portalFixture();
      await seedPortalSource(db, data);
      for (const operation of ['provision', 'publish']) {
        const result = await executeClientPortalAdmin({
          db, companyId: 'arcd', data, actor: { id: 'admin-local', role: 'admin' },
          body: { operation, obraId: 'obra-local', email: 'cliente@example.test', password: 'ClienteLocal1234', profile: 'owner' },
        });
        expect(result.status).toBeLessThan(300);
      }
      await use(db);
    } finally {
      await db.pg.close();
    }
  },
});

for (const width of [390, 1440]) {
  portalTest(`portal: links diretos e cobertura inicial em ${width}px`, async ({ context, page, baseURL, localDatabase }, testInfo) => {
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (localDatabase) {
        if (!url.pathname.startsWith('/api/')) {
          const pathname = decodeURIComponent(url.pathname);
          const file = resolve(buildRoot, extname(pathname) ? `.${pathname}` : 'index.html');
          if (!file.startsWith(`${buildRoot}${sep}`) || !(await stat(file).catch(() => null))?.isFile()) {
            return route.fulfill({ status: 404 });
          }
          return route.fulfill({ path: file });
        }
        if (!url.pathname.startsWith('/api/client/')) return route.fulfill({ status: 404 });
        const request = route.request();
        const response = { status: 200, headers: {} };
        const res = {
          status(code) { response.status = code; return this; },
          setHeader(name, value) { response.headers[name.toLowerCase()] = String(value); },
          json(value) { response.json = value; },
          end(value) { response.body = value; },
        };
        await handleClientPortal({
          method: request.method(), headers: { host: url.host, ...await request.allHeaders() },
          body: request.postDataJSON(), query: { ...Object.fromEntries(url.searchParams), route: url.pathname.slice(12) },
        }, res, localDatabase);
        return route.fulfill(response);
      }
      if (!preview || url.pathname.startsWith('/api/') || route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch({ url: new URL(url.pathname + url.search, preview).href, maxRedirects: 0 });
      return route.fulfill({ response });
    });
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto('/cliente', { waitUntil: 'domcontentloaded' });
    await page.getByRole('textbox', { name: 'E-mail' }).fill('cliente@example.test');
    await page.getByLabel('Senha', { exact: false }).fill('ClienteLocal1234');
    await page.getByRole('button', { name: 'Entrar no portal', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Acompanhamento da obra', exact: true })).toBeVisible();
    const report = [];
    for (const entry of PORTAL_PAGES) {
      const path = portalProjectPath('obra-local', entry.path);
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      // A mesma faixa de abas em toda largura; a caixa de seleção do celular não existe mais.
      const navigation = page.getByRole('navigation', { name: 'Páginas do portal' });
      await expect(navigation).toBeVisible();
      await expect(page.getByRole('combobox', { name: 'Páginas do portal' })).toHaveCount(0);
      const content = page.getByRole('main');
      await expect(content).toBeVisible();
      const forbidden = await content.getByText('Área indisponível', { exact: true }).isVisible();
      const title = await content.getByRole('heading').first().innerText();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const screenshot = testInfo.outputPath(`${entry.id}.png`);
      await page.screenshot({ path: screenshot, animations: 'disabled' });
      const components = process.env.MARCELL_UI_COMPONENTS === '1' ? await page.evaluate(inventoryComponents) : undefined;
      report.push({ path, title, width, forbidden, overflow, screenshot, components, violations: audit.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })) });
      expect.soft(overflow, path).toBeLessThanOrEqual(1);
      expect.soft(forbidden, path).toBe(false);
    }
    await testInfo.attach('matriz-portal', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
  });
}
