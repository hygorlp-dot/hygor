import { mkdir, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { data as fixture, profile } from '../../scripts/fixtures/workflow-priorities-data.mjs';
import { expandSectionDelta } from '../../src/domains/sync/section-delta.js';

const build = resolve(process.argv[2]);
const output = resolve(process.argv[3]);
const only = new Set(process.argv.slice(4));
const origin = 'http://127.0.0.1:4534';
const today = new Date().toISOString().slice(0, 10);
const lead = { id: 'qa-lead', nome: 'Lead fictício para teste de diálogo', etapa: 'novo', responsavelId: profile.id };
const client = { id: 'qa-client', nome: 'Cliente fictício para teste de diálogo', tipoPessoa: 'PF' };
const proposal = { id: 'qa-proposal', leadId: lead.id, numero: 'PROP-QA', versao: 1, objeto: 'Ampliação de teste', valor: 41000, validade: today };
const data = {
  ...structuredClone(fixture),
  fornecedores: [{ id: 'qa-supplier', nome: 'Fornecedor fictício', categorias: [] }],
  comercial: {
    leads: [lead], clientes: [client],
    propostas: [{ ...proposal, status: 'aceita' }, { ...proposal, id: 'qa-negotiation', numero: 'PROP-NEG', status: 'negociacao' }],
    contratos: [], reunioes: [], atividades: [], pesquisas: [],
  },
};
const routes = [
  ['D03', 'cad', /^Unidades de medida\b/, 'Nova unidade', 'Nova unidade'],
  ['D05', 'cad', /^Terceirizados\b/, 'Novo terceirizado', 'Novo terceirizado'],
  ['D06', 'cad', /^Fornecedores\b/, 'Novo fornecedor', 'Novo fornecedor'],
  ['D14', 'com_indicacoes', /^Pesquisa$/i, null, 'Pesquisa de satisfação na entrega'],
  ['D15', 'com_leads', /^Novo lead$/i, null, 'Novo lead'],
  ['D16', 'com_agenda', /Reunião$/i, null, 'Nova reunião comercial'],
  ['D17', 'com_propostas', /^Proposta$/i, null, 'Proposta comercial'],
  ['D18', 'com_negociacoes', /^Negociar$/i, null, 'Registrar negociação'],
  ['D19', 'com_propostas', 'Abrir cadastro do contrato', null, 'Contrato comercial'],
  ['D20', 'com_clientes', /^Cliente$/i, null, 'Novo cliente'],
  ['D21', 'cmp', 'Nova solicitação', null, 'Solicitar materiais para Compras', /^Solicitar/],
  ['D22', 'cmp', 'Novo pedido', null, 'Novo pedido', /^Pedidos/],
];

await mkdir(output, { recursive: true });
const browserZoom = process.env.MARCELL_BROWSER_ZOOM === '200';
const browser = browserZoom ? null : await chromium.launch({ channel: 'chrome' });
const results = [];
try {
  for (const [id, tab, entry, second, title, area] of routes) {
    if (only.size && !only.has(id)) continue;
    const layouts = browserZoom ? [[1440, 900, 'marcell']] : [[390, 844, 'noite'], [1440, 900, 'marcell']];
    for (const [width, height, theme] of layouts) {
      const context = browserZoom
        ? await chromium.launchPersistentContext('', {
          channel: 'chrome', viewport: null, serviceWorkers: 'block', args: ['--window-size=1440,900', '--lang=en-US'],
        })
        : await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
      const page = context.pages()[0] || await context.newPage();
      const row = { id, width, height, theme, tab, title, profile: profile.role, backend: 'API de leitura interceptada', errors: [], writes: [] };
      let workspace = structuredClone(data);
      let saveStep = '';
      results.push(row);
      page.on('pageerror', error => row.errors.push(error.message));
      const screenshot = join(output, `${id}-${theme}-${width}.png`);
      try {
        if (browserZoom) {
          await page.goto('chrome://settings/appearance');
          const setting = page.locator('select').filter({ has: page.locator('option', { hasText: /^\s*200%\s*$/ }) });
          await setting.waitFor({ timeout: 9000 });
          const before = await page.evaluate(() => ({ cssWidth: innerWidth, dpr: devicePixelRatio }));
          const value = await setting.locator('option').filter({ hasText: /^\s*200%\s*$/ }).getAttribute('value');
          await setting.selectOption(value);
          const selected = (await setting.locator('option:checked').innerText()).trim();
          if (selected !== '200%') throw new Error(`Zoom selecionado: ${selected}`);
          await page.screenshot({ path: join(output, `${id}-zoom-configuracao.png`) });
          row.zoom = { method: 'Chrome > Appearance > Page zoom, perfil descartável', selected, before };
        }
        await context.route('**/*', async route => {
          const url = new URL(route.request().url());
          if (url.origin !== origin) return route.abort();
          if (url.pathname.startsWith('/api/')) {
            const payload = route.request().postDataJSON();
            const action = payload?.action || '';
            if (/^(save|operational-command|upload)/.test(action)) {
              row.writes.push(action);
              if (saveStep === 'reject') {
                return route.fulfill({ status: 400, json: { ok: false, error: 'Rejeição simulada.' } });
              }
              if (saveStep === 'accept' && ['save', 'save-sections'].includes(action)) {
                const sections = { ...payload.payload, ...payload.sections };
                for (const [name, delta] of Object.entries(payload.sectionDeltas || {})) {
                  sections[name] = expandSectionDelta(delta, workspace[name]).incoming;
                }
                workspace = { ...workspace, ...sections };
                return route.fulfill({ json: { ok: true, data: workspace, updatedAt: '2026-12-03T12:01:00Z' } });
              }
              return route.fulfill({ status: 503, json: { error: 'Gravação fora do escopo deste cenário.' } });
            }
            return route.fulfill({ json: {
              ok: true, data: workspace, usuario: profile, usuarios: [profile], precisaSetup: false,
              accessToken: 'qa-local', refreshToken: 'qa-local', items: [], bases: [], presencas: [],
              updatedAt: '2026-12-03T12:00:00Z',
            } });
          }
          const pathname = decodeURIComponent(url.pathname);
          const file = resolve(build, extname(pathname) ? `.${pathname}` : 'index.html');
          if (!file.startsWith(`${build}${sep}`) || !(await stat(file).catch(() => null))?.isFile()) {
            return route.fulfill({ status: 404 });
          }
          return route.fulfill({ path: file });
        });
        await page.addInitScript(({ profileId, tab, theme }) => {
          sessionStorage.setItem(`arcd-section:${profileId}`, tab);
          localStorage.setItem('arcd-theme', theme);
          localStorage.setItem('arcd-density', 'compact');
        }, { profileId: profile.id, tab, theme });
        await page.goto(origin);
        if (browserZoom) {
          row.zoom.after = await page.evaluate(() => ({ cssWidth: innerWidth, dpr: devicePixelRatio }));
          if (Math.abs(row.zoom.after.dpr / row.zoom.before.dpr - 2) > 0.05) {
            throw new Error('O zoom de 200% não se propagou à página.');
          }
        }
        await page.locator('#login-email').fill(profile.email, { timeout: 8000 });
        await page.locator('#login-senha').fill('qa-local');
        await page.getByRole('button', { name: 'Acessar central MARCELL' }).click();
        if (area) {
          await page.locator('.compras-view .workspace-heading').first().waitFor({ timeout: 8000 });
          const selector = page.getByRole('combobox', { name: 'Fluxo de compras' });
          if (await selector.isVisible()) {
            const option = selector.getByRole('option', { name: area }).first();
            await selector.selectOption(await option.getAttribute('value'));
          } else {
            await page.getByRole('navigation', { name: 'Fluxo de compras' }).getByRole('button', { name: area }).click();
          }
        }
        let button = page.getByRole('button', { name: entry, exact: true });
        if (second) {
          await button.click({ timeout: 4500 });
          button = page.getByRole('button', { name: second, exact: true });
        }
        await button.waitFor({ timeout: 4500 });
        if (id === 'D20') {
          const appAxe = await new AxeBuilder({ page }).include('.arcd-main').withRules(['button-name']).analyze();
          row.openerNameViolations = appAxe.violations.flatMap(rule => rule.nodes.map(node => node.target));
        }
        await button.focus({ timeout: 4500 });
        await button.press('Enter', { timeout: 4500 });
        const dialog = page.getByRole('dialog', { name: title, exact: true });
        await dialog.waitFor({ timeout: 4500 });
        row.opened = true;
        row.screenshot = screenshot;
        await page.screenshot({ path: screenshot, animations: 'disabled' });
        row.geometry = await dialog.evaluate(node => {
          const body = node.querySelector('.arcd-dialog__body');
          const controls = Array.from(node.querySelectorAll('input:not([type="hidden"]),select,textarea'))
            .filter(element => element.getBoundingClientRect().width > 0)
            .map(element => {
              const { x, y, width, height } = element.getBoundingClientRect();
              return { x, y, width, height, font: getComputedStyle(element).fontFamily };
            });
          return {
            pageOverflow: document.documentElement.scrollWidth - innerWidth,
            bodyOverflowX: body.scrollWidth - body.clientWidth,
            bodyScroll: body.scrollHeight - body.clientHeight,
            focusInside: node.contains(document.activeElement), controls,
          };
        });
        const axe = await new AxeBuilder({ page }).include('.arcd-dialog')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        row.violations = axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }));
        await page.keyboard.press('Tab');
        row.tabInside = await dialog.evaluate(node => node.contains(document.activeElement));
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden', timeout: 3500 });
        row.returnedFocus = await button.evaluate(node => document.activeElement === node);
        if (id === 'D20' && process.env.MARCELL_CUSTOMER_JOURNEY === '1' && !browserZoom) {
          const edit = page.getByRole('button', { name: `Editar cliente ${client.nome}`, exact: true });
          await edit.press('Enter', { timeout: 4000 });
          const customer = page.getByRole('dialog', { name: 'Editar qualificação do cliente' });
          const save = customer.getByRole('button', { name: 'Salvar cliente' });
          await customer.getByLabel('Telefone para contato *', { exact: true }).fill('(81) 99900-1100');
          await save.click();
          await page.getByText('Informe o CPF.', { exact: true }).waitFor({ timeout: 4000 });
          const phone = customer.getByLabel('Telefone para contato *', { exact: true });
          if (await phone.inputValue() !== '(81) 99900-1100' || row.writes.length) throw new Error('Validação apagou o telefone ou gravou sem documento.');
          await customer.getByLabel('CPF *', { exact: true }).fill('12345678909');
          saveStep = 'reject';
          await save.click();
          const recovery = page.getByRole('dialog', { name: 'Recuperar salvamento' });
          const resolveSave = page.getByRole('button', { name: 'Resolver salvamento' });
          await resolveSave.or(recovery).first().waitFor({ timeout: 7000 });
          if (await recovery.isVisible()) await recovery.getByRole('button', { name: 'Fechar', exact: true }).click();
          if (await phone.inputValue() !== '(81) 99900-1100') throw new Error('A rejeição apagou o telefone.');
          await customer.getByRole('button', { name: 'Cancelar', exact: true }).click();
          await resolveSave.click();
          await recovery.getByRole('button', { name: 'Consultar versão atual' }).click();
          saveStep = 'accept';
          await recovery.getByRole('button', { name: 'Salvar alterações revisadas' }).click({ timeout: 9000 });
          await recovery.waitFor({ state: 'hidden', timeout: 8000 });
          await page.reload();
          await edit.press('Enter', { timeout: 7000 });
          if (await phone.inputValue() !== '(81) 99900-1100') throw new Error('Telefone diferente após recarregar.');
          if (row.writes.length !== 2) throw new Error('Esperadas uma tentativa recusada e uma confirmação.');
          if (workspace.comercial.clientes.filter(item => item.id === client.id).length !== 1) throw new Error('A operação duplicou o registro.');
          row.customer = { validation: true, rejectedSaveRetained: true, recoveredByReview: true, confirmedInMemory: true, reopened: true };
        }
      } catch (error) {
        row.failure = error.message.split('\n')[0];
        await page.screenshot({ path: join(output, `${id}-${theme}-${width}-falha.png`), timeout: 3000 }).catch(() => {});
      } finally {
        await context.close();
      }
      console.log(JSON.stringify({ id, width, opened: row.opened, focus: row.returnedFocus, issues: row.violations?.map(rule => rule.id), failure: row.failure }));
    }
  }
} finally {
  await writeFile(join(output, 'matrix.json'), JSON.stringify({ build, results }, null, 2));
  await browser?.close();
}
if (process.env.MARCELL_EXPECT_PASS === '1' && results.some(row =>
  row.failure || !row.opened || !row.returnedFocus || !row.tabInside || !row.geometry?.focusInside ||
  row.geometry.pageOverflow > 1 || row.geometry.bodyOverflowX > 1 ||
  row.violations?.length || row.openerNameViolations?.length || row.errors.length
)) process.exitCode = 1;
