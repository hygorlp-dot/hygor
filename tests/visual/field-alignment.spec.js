import { expect, test } from '@playwright/test';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { themeRegistry } from '../../src/design-system/themes/themeRegistry.js';

const build = resolve(process.env.MARCELL_UI_BUILD_DIR || 'dist', 'assets');

async function sharedStyles() {
  const sheets = (await readdir(build)).filter(file => file.endsWith('.css'));
  const contents = await Promise.all(sheets.map(file => readFile(resolve(build, file), 'utf8')));
  const stylesheet = contents.find(content => content.includes('.mrc-dialog-fields__row'));
  if (!stylesheet) throw new Error('O build não contém o contrato de formulário do ERP.');
  return stylesheet;
}

for (const theme of ['marcell', 'noite']) {
  test(`campos equivalentes alinham rótulos e controles com ajuda e erro · ${theme}`, async ({ page }, info) => {
    const tokens = Object.entries(themeRegistry[theme].tokens).map(([name, value]) => `${name}:${value}`).join(';');
    await page.setContent(`<html lang="pt-BR" data-theme="${theme}"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="${tokens}">
      <main style="width:min(100%, 32rem); margin:auto">
        <h1>Conferir lançamento</h1>
        <div class="mrc-dialog-fields">
          <div class="mrc-dialog-fields__row">
            <div class="arcd-field" data-mrc-field>
              <label class="arcd-field__label" for="amount">Valor total conferido dos documentos e adiantamentos vinculados ao lançamento</label>
              <input id="amount" data-mrc-control class="arcd-control arcd-input" value="123456789,99" aria-invalid="true" aria-describedby="amount-description amount-error">
              <div class="arcd-field__description" id="amount-description">Confira o valor já informado no documento de origem. Referência: REGISTROOPERACIONAL2026CONTROLEDEADITAMENTOSERECEBIMENTOS1234567890123456789012345678901234567890.</div>
              <div class="arcd-field__error" id="amount-error" role="alert">Informe o saldo em aberto depois de conferir os valores pagos e os adiantamentos já alocados.</div>
            </div>
            <div class="arcd-field" data-mrc-field>
              <label class="arcd-field__label" for="account">Conta</label>
              <select id="account" data-mrc-control class="arcd-control arcd-select"><option>Conta operacional</option></select>
            </div>
          </div>
          <div class="mrc-dialog-fields__row">
            <div class="arcd-field" data-mrc-field>
              <label class="arcd-field__label" for="notes">Observações</label>
              <textarea id="notes" data-mrc-control class="arcd-control arcd-textarea" rows="4">Primeira linha&#10;Segunda linha</textarea>
            </div>
            <div class="arcd-field" data-mrc-field>
              <label class="arcd-field__label" for="work">Obra de origem</label>
              <input id="work" data-mrc-control class="arcd-control arcd-input" readonly value="Residencial Alameda">
            </div>
          </div>
        </div>
      </main></body></html>`);
    await page.addStyleTag({ content: await sharedStyles() });
    const amount = page.getByLabel(/^Valor total/);
    const account = page.getByLabel('Conta', { exact: true });
    const notes = page.getByLabel('Observações');
    const work = page.getByLabel('Obra de origem');
    await expect(amount).toHaveAccessibleDescription(/Confira o valor.*Informe o saldo/);
    await expect(work).not.toBeEditable();
    await amount.focus();
    await page.keyboard.press('Tab');
    await expect(account).toBeFocused();
    const [amountBox, accountBox, notesBox, workBox, errorBox] = await Promise.all([
      amount.boundingBox(), account.boundingBox(), notes.boundingBox(), work.boundingBox(), page.getByRole('alert').boundingBox(),
    ]);
    await info.attach('geometria', { contentType: 'application/json', body: JSON.stringify({ amountBox, accountBox, notesBox, workBox, errorBox }) });
    await page.screenshot({ path: info.outputPath('alinhamento.png'), animations: 'disabled' });
    if (page.viewportSize().width >= 768) {
      expect(Math.abs(amountBox.y - accountBox.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(amountBox.height - accountBox.height)).toBeLessThanOrEqual(1);
      expect(amountBox.x + amountBox.width).toBeLessThanOrEqual(accountBox.x);
      expect(Math.abs(notesBox.y - workBox.y)).toBeLessThanOrEqual(1);
    } else {
      expect(accountBox.y).toBeGreaterThan(errorBox.y + errorBox.height);
    }
    expect(notesBox.height).toBeGreaterThan(workBox.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
