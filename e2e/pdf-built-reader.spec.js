import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { samplePdf } from './helpers/sample-pdf.js';

test('leitor empacotado extrai texto do PDF no worker publicado', async ({ page }) => {
  const assetDirectory = resolve(process.env.MARCELL_CANDIDATE_BUILD_DIR, 'assets');
  const assets = await readdir(assetDirectory);
  const worker = assets.find(file => /^pdf\.worker\.min-.*\.mjs$/.test(file));
  expect(worker).toBeTruthy();
  let reader;
  for (const file of assets.filter(name => name.endsWith('.js'))) {
    const source = await readFile(resolve(assetDirectory, file), 'utf8');
    if (source.includes(`/assets/${worker}`)) {
      reader = file;
      break;
    }
  }
  expect(reader).toBeTruthy();
  await page.route('**/reader-test', route => route.fulfill({ contentType: 'text/html', body: '<html lang="pt-BR"></html>' }));
  await page.goto('/reader-test');
  const workerRequest = page.waitForResponse(response => new URL(response.url()).pathname === `/assets/${worker}`);
  const label = 'DOCUMENTO QA MARCELL';
  const text = await page.evaluate(async ({ reader, worker, bytes }) => {
    const exports = Object.values(await import(`/assets/${reader}`));
    const workerOptions = exports.find(value => typeof value === 'function' && Object.hasOwn(value, 'workerSrc'));
    const load = exports.find(value => typeof value === 'function' && value !== workerOptions);
    workerOptions.workerSrc = `/assets/${worker}`;
    const task = load({ data: Uint8Array.from(bytes) });
    try {
      const document = await task.promise;
      const firstPage = await document.getPage(1);
      const content = await firstPage.getTextContent();
      return content.items.map(item => item.str).join(' ');
    } finally {
      await task.destroy();
    }
  }, { reader, worker, bytes: [...samplePdf(label)] });
  expect((await workerRequest).ok()).toBe(true);
  expect(text).toBe(label);
});
