import { expect, test } from '@playwright/test';
import { data, profile } from '../../scripts/fixtures/workflow-priorities-data.mjs';

test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { ok: true, items: [] } });
    return route.continue();
  });
});

for (const theme of ['marcell', 'noite']) {
  test(`atalho por teclado no tema ${theme} chega à área ativa e preserva a URL`, async ({ page }) => {
    await page.addInitScript(theme => localStorage.setItem('arcd-theme', theme), theme);
    await page.route('**/api/data', route => {
      const action = route.request().postDataJSON()?.action;
      if (action === 'profiles') return route.fulfill({ json: { ok: true, precisaSetup: false } });
      return route.fulfill({ json: { ok: true, usuario: profile, usuarios: [profile], data, accessToken: 'test-ui', refreshToken: 'test-ui' } });
    });
    await page.goto('/');
    await page.locator('#login-email').fill(profile.email);
    await page.locator('#login-senha').fill('senha-ficticia');
    await page.getByRole('button', { name: 'Acessar central MARCELL', exact: true }).click();
    const content = page.locator('.arcd-main');
    await expect(content).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.reload();
    await expect(content).toBeVisible();
    const originalURL = page.url();
    await page.keyboard.press('Tab');
    const shortcut = page.getByRole('link', { name: 'Ir para o conteúdo principal' });
    await expect(shortcut).toBeFocused();
    await expect(shortcut).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(content).toBeFocused();
    await expect(page).toHaveURL(originalURL);
    await page.keyboard.press('Tab');
    await expect(content.locator(':focus')).toHaveCount(1);
  });
}

test('link de aceite malformado orienta pedir outro link sem fazer requisição', async ({ page }) => {
  const calls = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/data') calls.push(request);
  });
  await page.goto('/aceite-pedido#%E0%A4%A');
  await expect(page.getByRole('heading', { name: 'Aceite do pedido de compra' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('Link de aceite inválido. Peça um novo link ao setor de Compras.');
  expect(calls).toHaveLength(0);
});

test('aceite local preserva dados digitados após falha e confirma ao repetir', async ({ page }) => {
  let attempts = 0;
  let finishFirstRequest;
  const firstRequest = new Promise(resolve => { finishFirstRequest = resolve; });
  await page.route('**/api/data', route => {
    const body = route.request().postDataJSON();
    if (body.action === 'pedido-aceite-ver') {
      expect(body.token).toBe('pedido teste');
      return route.fulfill({ json: { situacao: 'pendente', expiraEm: '2026-12-31', pedido: {
        numero: 'PC-QA', fornecedor: 'Fornecedor de teste', total: 10,
        itens: [{ descricao: 'Material de teste', qtd: 2, unidade: 'un', precoUnit: 5, total: 10 }],
      } } });
    }
    expect(body.action).toBe('pedido-aceite-confirmar');
    expect(body.nome).toBe('Operador de teste');
    attempts += 1;
    if (attempts === 1) return firstRequest.then(() => route.fulfill({ status: 503, json: { error: 'Tente novamente.' } }));
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/aceite-pedido#pedido%20teste');
  const name = page.getByLabel('Seu nome *', { exact: true });
  const accept = page.getByRole('button', { name: 'Aceitar pedido' });
  const date = page.getByLabel('Data de entrega que vocês garantem', { exact: true });
  const observation = page.getByLabel('Observação', { exact: true });
  for (const control of [name, date, observation]) await expect(control).toHaveAttribute('data-mrc-control', 'true');
  const geometry = await page.locator('form').evaluate(form => {
    const [name, date, observation] = [...form.querySelectorAll('input,textarea')].map(control => control.getBoundingClientRect());
    return { edges: [name.left, date.left, observation.left], heights: [name.height, date.height, observation.height] };
  });
  expect(Math.max(...geometry.edges) - Math.min(...geometry.edges)).toBeLessThanOrEqual(1);
  expect(Math.abs(geometry.heights[0] - geometry.heights[1])).toBeLessThanOrEqual(1);
  expect(geometry.heights[2]).toBeGreaterThan(geometry.heights[0]);
  await observation.fill('Observação longa controlada. '.repeat(10));
  await observation.press('Tab');
  await expect(accept).toBeFocused();
  await expect(accept).toHaveCSS('outline-style', 'solid');
  if (page.viewportSize().width >= 768) {
    await page.mouse.move(0, 0);
    const normal = await accept.evaluate(button => getComputedStyle(button).backgroundColor);
    await accept.hover();
    await expect.poll(() => accept.evaluate(button => getComputedStyle(button).backgroundColor)).not.toBe(normal);
  }
  await accept.click();
  await expect(page.getByRole('alert')).toHaveText('Informe o nome de quem confirma o pedido.');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Informe o nome de quem confirma o pedido.');
  await page.screenshot({ path: test.info().outputPath('aceite-erro-campo.png'), animations: 'disabled', fullPage: true });
  await name.fill('Operador de teste');
  await accept.click({noWaitAfter:true});
  const loading = page.getByRole('button', { name: 'Enviando…' });
  try {
    await expect(loading).toHaveAttribute('aria-busy', 'true');
    await expect(loading).toBeDisabled();
  } finally {
    finishFirstRequest();
  }
  await expect(page.getByRole('alert')).toHaveText('Tente novamente.');
  await expect(name).toHaveValue('Operador de teste');
  await expect(observation).toHaveValue('Observação longa controlada. '.repeat(10));
  await accept.click();
  await expect(page.getByRole('status')).toHaveText('Pedido aceito. Obrigado!');
  expect(attempts).toBe(2);
});

test('o botão compartilhado acomoda um rótulo sem espaços', async ({ page }) => {
  await page.goto('/');
  const measure = await page.getByRole('button', { name: 'Acessar central MARCELL' }).evaluate(button => {
    const copy = button.cloneNode(true);
    copy.style.width = '140px';
    copy.textContent = 'ReferênciaDeFornecedor'.repeat(7);
    button.after(copy);
    const {scrollWidth, clientWidth, clientHeight} = copy;
    copy.remove();
    return {scrollWidth, clientWidth, clientHeight};
  });
  expect(measure.scrollWidth - measure.clientWidth).toBeLessThanOrEqual(1);
  expect(measure.clientHeight).toBeGreaterThan(44);
});
