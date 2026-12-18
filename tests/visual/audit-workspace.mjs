import { mkdir, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import { ROLE_TABS } from '../../src/domains/administracao/abas-acesso.js';
import { data, profile } from '../../scripts/fixtures/workflow-priorities-data.mjs';
import { readLegacyClientPortal } from '../../server/legacy-client-portal.js';
import { companyFileReference } from '../../src/domains/arquivos/company-file-reference.js';
import { inventoryComponents } from './component-inventory.mjs';
import { measureTvPhotoContrast } from './tv-photo-contrast.mjs';

const port = Number(process.env.MARCELL_UI_PORT || 4482);
const origin = `http://127.0.0.1:${port}`;
const output = process.argv[2] || 'artifacts/ui-ux/varredura';
const selected = process.argv.slice(3);
const collectComponents = process.env.MARCELL_UI_COMPONENTS === '1';
const buildRoot = process.env.MARCELL_UI_BUILD_DIR && resolve(process.env.MARCELL_UI_BUILD_DIR);
const themes = process.env.MARCELL_UI_THEME ? [process.env.MARCELL_UI_THEME] : ['marcell', 'noite'];
const workers = process.env.MARCELL_UI_WORKERS === '1' ? 1 : 3;
const emptyWorkspace = process.env.MARCELL_UI_SCENARIO === 'sem-cadastros';
const portalWithPhoto = process.env.MARCELL_UI_SCENARIO === 'portal-com-foto';
const tvWithPhotos = process.env.MARCELL_UI_SCENARIO === 'tv-com-fotos';
const areas = selected.length ? selected : emptyWorkspace ? ROLE_TABS.admin : portalWithPhoto ? ['cliente-legado-publicado']
  : tvWithPhotos ? ['tv']
  : ['login', ...ROLE_TABS.admin, 'cotacao-publica', 'aceite-publico', 'aceite-invalido', 'cliente-login', 'cliente-legado', 'cliente-legado-publicado'];
const tvPhotoPaths = ['/__audit/tv-foto-clara.svg', '/__audit/tv-foto-escura.svg', '/__audit/tv-foto-variada.svg'];
const workspaceData = emptyWorkspace ? {
  ...Object.fromEntries(Object.entries(data).map(([key, value]) => [key, Array.isArray(value) ? [] : value])),
  attendance: {},
  usuarios: [profile],
} : tvWithPhotos ? {
  ...data,
  obras: data.obras.map((work, index) => ({ ...work, capaUrl: tvPhotoPaths[index % tvPhotoPaths.length] })),
} : data;
const publicPaths = {
  login: '/',
  'cotacao-publica': '/responder-cotacao',
  'aceite-publico': '/aceite-pedido',
  'aceite-invalido': '/aceite-pedido',
  'cliente-login': '/cliente',
  'cliente-legado': '/',
  'cliente-legado-publicado': '/',
};
const legacyPublication = {
  obras: [{ id: 'obra-teste', name: 'Obra de teste publicada', portalCliente: { ativo: true, token: 'link-teste' } }],
  planos: [{ obraId: 'obra-teste', tarefas: [{ id: 'etapa-teste', nome: 'Fundação', progresso: 40 }] }],
};
const portalPhotoPath = '/__audit/portal-obra.webp';
const privatePhoto = 'arcd/obra-teste/2026/35136ece-8161-4cb3-89a2-b9d6a4ad470c.jpg';
if (portalWithPhoto) {
  legacyPublication.obras[0].capaUrl = portalPhotoPath;
  legacyPublication.rdos = [{ obraId: 'obra-teste', status: 'concluido', codigo: '001', data: '2026-11-12', fotos: [
    { url: companyFileReference(privatePhoto), legenda: 'Registro fotográfico da obra de teste' },
    { url: companyFileReference(privatePhoto), publicarCliente: false, legenda: 'Foto reservada' },
  ] }];
}
const portalStorage = portalWithPhoto ? { from: bucket => ({ async createSignedUrl(name) {
  if (bucket !== 'company-files-private' || name !== privatePhoto) return { data: null, error: new Error('Arquivo de teste inesperado.') };
  return { data: { signedUrl: `${origin}${portalPhotoPath}` }, error: null };
} }) } : undefined;
const sharedSamples = new Set(['login', 'home', 'obras', 'orc', 'cmp', 'ponto_geral', 'dre_emp', 'conc']);
const detailSelectors = {
  ponto_geral: '.ponto-geral-legend',
  licenca: 'div:has(> label > .arcd-choice-control)',
  dre: '.arcd-main .mrc-record-action.w-full',
  orc: '.arcd-main span:text-matches("V[0-9]+ · Rascunho", "i")',
  tv: '.desktop-tv-work__stats',
};
const emptyAreaTitles = {
  licenca: 'Nenhuma obra disponível',
  med: 'Nenhuma obra disponível',
  rdo: 'Nenhuma obra disponível',
  ponto_geral: 'Nenhum funcionário neste recorte',
};
const combinations = themes.flatMap(theme =>
  areas.flatMap(area => {
    const widths = tvWithPhotos ? [390, 768, 1440] : !emptyWorkspace && sharedSamples.has(area) ? [360, 390, 768, 1024, 1366, 1440, 1920] : [390, 1440];
    return widths.map(width => ({ theme, area, width }));
  }),
);
const results = [];
await mkdir(output, { recursive: true });
const browser = await chromium.launch(process.env.MARCELL_UI_CHROME === '1' ? { channel: 'chrome' } : {});
try {
  await Promise.all(Array.from({ length: workers }, async () => {
    const context = await browser.newContext({ serviceWorkers: 'block', ...(tvWithPhotos && { reducedMotion: 'reduce' }) });
    const page = await context.newPage();
    let errors, requests;
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('response', response => {
      if (response.status() >= 400) requests.push(`${response.status()} ${new URL(response.url()).pathname}`);
    });
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (portalWithPhoto && url.pathname === portalPhotoPath) {
        const photo = await route.fetch({ url: `${origin}/brand/marcell/portal-residencia.webp` });
        return route.fulfill({ response: photo });
      }
      if (tvWithPhotos && tvPhotoPaths.includes(url.pathname)) {
        const fill = url.pathname === tvPhotoPaths[0] ? '#fafafa' : '#17212b';
        const pattern = url.pathname === tvPhotoPaths[2] ? '<rect x="320" width="320" height="540" fill="#f5f5f5"/><rect x="640" width="320" height="540" fill="#707070"/>' : '';
        return route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"><rect width="960" height="540" fill="${fill}"/>${pattern}</svg>` });
      }
      if (!url.pathname.startsWith('/api/')) {
        if (!buildRoot) return route.continue();
        const pathname = decodeURIComponent(url.pathname);
        const file = resolve(buildRoot, extname(pathname) ? `.${pathname}` : 'index.html');
        if (!file.startsWith(`${buildRoot}${sep}`) || !(await stat(file).catch(() => null))?.isFile()) {
          return route.fulfill({ status: 404 });
        }
        return route.fulfill({ path: file });
      }
      if (url.pathname === '/api/client/auth/session') return route.fulfill({ status: 401, json: { error: 'Sessão ausente.' } });
      if (url.pathname === '/api/data') {
        const body = route.request().postDataJSON();
        const action = body?.action;
        if (action === 'profiles') return route.fulfill({ json: { ok: true, precisaSetup: false } });
        if (action === 'client-portal') {
          const response = await readLegacyClientPortal({
            data: legacyPublication, request: body, companyId: 'arcd',
            storage: portalStorage, equalTokens: (left, right) => left === right,
          });
          return route.fulfill({ status: response.status, json: response.body });
        }
        if (['auth-login', 'auth-refresh', 'load'].includes(action)) {
          return route.fulfill({ json: { ok: true, usuario: profile, usuarios: [profile], data: workspaceData, accessToken: 'test-ui', refreshToken: 'test-ui' } });
        }
      }
      return route.fulfill({ json: { ok: true, items: [], bases: [], presencas: [], connected: false } });
    });
    await page.addInitScript(id => {
      const params = new URL(location.href).searchParams;
      const area = params.get('auditArea');
      if (area) sessionStorage.setItem(`arcd-section:${id}`, area);
      else sessionStorage.removeItem('arcd_auth_session');
      localStorage.setItem('arcd-theme', params.get('auditTheme'));
      localStorage.setItem('arcd-density', 'compact');
    }, profile.id);
    for (let scenario = combinations.shift(); scenario; scenario = combinations.shift()) {
      const { theme, area, width } = scenario;
      const height = width === 390 || width === 360 ? 844 : 900;
      errors = [];
      requests = [];
      let outcome;
      try {
        const path = publicPaths[area] || '/';
        await page.setViewportSize({ width, height });
        const parameters = new URLSearchParams({ auditTheme: theme });
        if (!publicPaths[area]) parameters.set('auditArea', area);
        if (area.startsWith('cliente-legado')) {
          parameters.set('portal', 'obra-teste');
          parameters.set('token', area === 'cliente-legado-publicado' ? 'link-teste' : 'invalido-teste');
        }
        const hash = area === 'aceite-invalido' ? '#%E0%A4%A' : '';
        await page.goto(`${origin}${path}?${parameters}${hash}`, { waitUntil: 'domcontentloaded' });
        if (!publicPaths[area]) {
          const login = page.locator('#login-email');
          await login.or(page.locator('.arcd-main')).first().waitFor({ timeout: 16000 });
          if (await login.isVisible()) {
            await login.fill(profile.email);
            await page.locator('#login-senha').fill('senha-ficticia');
            await page.getByRole('button', { name: 'Acessar central MARCELL', exact: true }).click();
          }
          const main = page.locator(`.arcd-app-shell[data-tab="${area}"] .arcd-main`);
          const emptyTitle = emptyWorkspace && emptyAreaTitles[area];
          const ready = emptyTitle ? main.getByRole('heading', { name: emptyTitle, exact: true })
            : main.locator(':is(h1,h2,button,table):visible').first();
          await ready.waitFor({ state: 'visible', timeout: 16000 });
          if (emptyWorkspace && area === 'ponto_geral' && await main.locator('.ponto-geral-table-wrap').count()) {
            throw new Error('A gestão do ponto ainda mostra a matriz sem funcionários.');
          }
        } else {
          const ready = area === 'login' ? page.locator('#login-email')
            : area === 'cliente-login' ? page.getByRole('button', { name: 'Entrar no portal', exact: true })
              : page.getByRole('heading').first();
          await ready.waitFor({ timeout: 16000 });
        }
        if (portalWithPhoto && area === 'cliente-legado-publicado') {
          const image = page.getByRole('img', { name: 'Registro fotográfico da obra de teste', exact: true });
          await image.waitFor({ state: 'visible', timeout: 16000 });
          await image.evaluate(node => node.decode());
          if (await page.getByText('Foto reservada', { exact: true }).count()) throw new Error('A foto reservada apareceu na publicação.');
        }
        if (tvWithPhotos && area === 'tv') {
          const photos = page.locator('.arcd-tv img[src*="/__audit/tv-foto-"]');
          await photos.first().waitFor({ state: 'visible' });
          await photos.evaluateAll(images => Promise.all(images.map(image => image.decode())));
          await page.getByRole('button', { name: 'Abrir em tela cheia', exact: true }).waitFor({ state: 'visible' });
          const detailColorMatches = await page.locator('.arcd-tv-summary > div > p:last-child').evaluateAll(details => {
            const ctx = document.createElement('canvas').getContext('2d');
            return details.length > 0 && details.every(node => {
              const style = getComputedStyle(node);
              ctx.fillStyle = style.getPropertyValue('--arcd-tv-secondary').trim();
              const color = ctx.fillStyle;
              ctx.fillStyle = style.color;
              return ctx.fillStyle === color;
            });
          });
          if (!detailColorMatches) throw new Error('Os textos de apoio precisam usar a cor de leitura do Modo TV.');
        }
        await page.evaluate(() => document.fonts.ready);
        const layout = await page.evaluate(() => {
          const width = document.documentElement.clientWidth;
          const main = document.querySelector('.arcd-main') || document.querySelector('main');
          const left = selector => {
            const element = main?.querySelector(selector);
            return element?.getClientRects().length ? Math.round(element.getBoundingClientRect().left * 10) / 10 : null;
          };
          const commandControls = [...(main?.querySelectorAll('.workspace-command-bar :is(input,select,button)') || [])]
            .filter(element => element.getClientRects().length)
            .map(element => {
              const { top, height } = element.getBoundingClientRect();
              return { element: element.localName, top, height, token: getComputedStyle(element).getPropertyValue('--arcd-control-height').trim() };
            });
          return {
            theme: document.documentElement.dataset.theme,
            title: (main || document).querySelector('h1,h2')?.textContent?.trim() || '',
            pageOverflow: document.documentElement.scrollWidth - width,
            mainOverflow: main ? main.scrollWidth - main.clientWidth : null,
            axes: {
              title: left('.mrc-screen-header h1, .mrc-screen-header h2'),
              filters: left('.arcd-filter-bar'),
              table: left('.arcd-data-table'),
            },
            commandControls,
            tables: main?.querySelectorAll('table').length || 0,
          };
        });
        let violations;
        let screenshot;
        let keyboard;
        let detail;
        const photoScenario = tvWithPhotos || portalWithPhoto;
        let contrastNeedsReview;
        let renderedContrast;
        if (width === 390 || width === 1440 || (width === 768 && (sharedSamples.has(area) || tvWithPhotos))) {
          screenshot = `${area}-${theme}-${width}.png`;
          await page.screenshot({ path: join(output, screenshot), animations: 'disabled', timeout: 16000 });
          const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
          violations = report.violations.map(({ id, impact, nodes }) => ({
            id,
            impact,
            targets: nodes.map(node => node.target),
            details: nodes.map(node => ({ html: node.html, summary: node.failureSummary })),
          }));
          if (photoScenario) contrastNeedsReview = report.incomplete.find(rule => rule.id === 'color-contrast')?.nodes.map(node => node.target) ?? [];
          if (tvWithPhotos) renderedContrast = await measureTvPhotoContrast(page);
          const target = detailSelectors[area] && page.locator(detailSelectors[area]).first();
          if (target && await target.isVisible()) {
            detail = `${area}-detalhe-${theme}-${width}.png`;
            await target.screenshot({ path: join(output, detail), animations: 'disabled', timeout: 16000 });
          }
          if (area === 'home') {
            await page.keyboard.press('Tab');
            const firstTab = await page.evaluate(() => document.activeElement.textContent.trim());
            await page.screenshot({ path: join(output, `home-teclado-${theme}-${width}.png`), animations: 'disabled' });
            if (firstTab === 'Ir para o conteúdo principal') await page.keyboard.press('Enter');
            keyboard = { firstTab, mainFocused: await page.locator('.arcd-main').evaluate(main => main === document.activeElement) };
          }
          if (area === 'ponto_geral' && !emptyWorkspace) {
            const matrix = page.getByRole('region', { name: 'Registros de ponto da quinzena' });
            await matrix.focus();
            keyboard = await matrix.evaluate(node => ({ matrixFocused: node === document.activeElement && node.tabIndex === 0 }));
            if (!keyboard.matrixFocused) throw new Error('A matriz do ponto precisa receber foco pelo teclado.');
          }
        }
        const components = collectComponents ? await page.evaluate(inventoryComponents) : undefined;
        if (tvWithPhotos && !renderedContrast?.some(check => check.photo === tvPhotoPaths[2])) {
          const next = page.getByRole('button', { name: 'Próxima página', exact: true });
          if (await next.isVisible()) {
            await next.click();
            const variablePhoto = page.locator(`.arcd-tv img[src="${tvPhotoPaths[2]}"]`).first();
            await variablePhoto.waitFor({ state: 'visible', timeout: 8000 });
            await variablePhoto.evaluate(image => image.decode());
            await page.screenshot({ path: join(output, `tv-contraste-variado-${theme}-${width}.png`), animations: 'disabled' });
            renderedContrast = [...(renderedContrast || []), ...await measureTvPhotoContrast(page)];
          }
        }
        outcome = { ...layout, violations, screenshot, detail, keyboard, contrastNeedsReview, renderedContrast, components };
      } catch (error) {
        const screenshot = `${area}-${theme}-${width}-falha.png`;
        await page.screenshot({ path: join(output, screenshot), animations: 'disabled', timeout: 5000 }).catch(() => {});
        outcome = { failure: error.message.split('\n')[0], screenshot };
      }
      results.push({ ...scenario, height, scenario: emptyWorkspace ? 'sem-cadastros' : portalWithPhoto ? 'portal-com-foto' : tvWithPhotos ? 'tv-com-fotos' : 'dados-semeados', ...outcome, errors: [...new Set(errors)], requests: [...new Set(requests)] });
    }
  }));
} finally {
  await browser.close();
}
results.sort((a, b) => a.area.localeCompare(b.area) || a.theme.localeCompare(b.theme) || a.width - b.width);
await writeFile(join(output, 'matrix.json'), JSON.stringify(results, null, 2) + '\n');
const issues = results.filter(row => row.failure || row.pageOverflow > 1 || row.errors.length || row.violations?.length ||
  row.renderedContrast?.some(text => !text.pass));
console.log(JSON.stringify({ total: results.length, failures: results.filter(row => row.failure).length, issues: issues.length }));
