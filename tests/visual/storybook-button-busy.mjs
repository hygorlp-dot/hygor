// F4 no componente real: com o Storybook compilado (npm run build-storybook),
// abre a história "Primitivos/Button · Formulário carregando" e confere, em 1440 e
// 390 px, que o botão "Salvar", com o foco, passa a ocupado ao enviar SEM perder o
// foco e não aceita nova ação: Enter e espaço no botão, Enter no campo (envio
// implícito), clique e clique duplo. Ao concluir, Enter no campo envia de novo.
// Uso: node tests/visual/storybook-button-busy.mjs [pasta do storybook] [executável do Chrome]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const root = resolve(process.argv[2] || 'storybook-static');
const executablePath = process.argv[3] || process.env.MARCELL_CHROME || undefined;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(request.url.split('?')[0]);
  try {
    const body = await readFile(join(root, path === '/' ? '/index.html' : path));
    response.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' });
    response.end(body);
  } catch { response.writeHead(404); response.end(); }
}).listen(0, '127.0.0.1');
await new Promise(done => server.once('listening', done));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
const failures = [];
try {
  for (const [theme, width] of [['marcell', 1440], ['noite', 1440], ['marcell', 390], ['noite', 390]]) {
    const page = await browser.newPage({ viewport: { width, height: width > 500 ? 900 : 844 }, isMobile: width < 500, hasTouch: width < 500 });
    await page.goto(`${base}/iframe.html?id=primitivos-button--formulario-carregando&viewMode=story&globals=theme:${theme}`, { waitUntil: 'networkidle' });
    const submit = page.locator('button[type=submit]');
    const field = page.getByLabel('Observação');
    const count = async () => (await page.getByTestId('envios').textContent()).trim();
    await submit.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('button[type=submit]')?.getAttribute('aria-busy') === 'true');
    const focused = await submit.evaluate(element => document.activeElement === element && !element.disabled);
    const firstSubmit = await count();
    await page.keyboard.press('Enter');
    await page.keyboard.press(' ');
    await field.focus();
    await page.keyboard.press('Enter');
    await submit.click({ force: true });
    await submit.dblclick({ force: true });
    const whileBusy = await count();
    await page.getByRole('button', { name: 'Concluir envio' }).click();
    await field.focus();
    await page.keyboard.press('Enter');
    const afterBusy = await count();
    const result = { theme, width, focused, firstSubmit, whileBusy, afterBusy };
    if (!focused || firstSubmit !== 'Envios: 1' || whileBusy !== 'Envios: 1' || afterBusy !== 'Envios: 2') failures.push(result);
    console.log(JSON.stringify(result));
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
if (failures.length) {
  console.error(`F4 reprovado em ${failures.length} de 4 combinações.`);
  process.exit(1);
}
console.log('F4 aprovado: foco mantido ao passar a ocupado, nenhum envio extra durante o carregamento e novo envio ao concluir.');
