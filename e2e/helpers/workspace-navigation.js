import {expect} from '@playwright/test';

const exato=label=>new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?: \\d+)?$');

// Abas de fluxo e de áreas (WorkspaceNavigation e FlowTabs): a mesma faixa em toda largura.
// No celular ela rola para o lado e as áreas menos usadas abrem em "Mais", na ponta da faixa.
export async function selectWorkspaceArea(page, navigation, label) {
  const nav=page.getByRole('navigation',{name:navigation,exact:true});
  const button=nav.getByRole('button',{name:exato(label)});
  await expect(nav).toBeVisible();
  // Nunca volta a existir caixa de seleção para as áreas.
  await expect(page.getByRole('combobox',{name:navigation,exact:true})).toHaveCount(0);
  if(await button.count()) { await button.click(); return; }
  // `.workspace-navigation` e FlowTabs (`.workflow-tabs`) guardam as áreas menos usadas num <details>.
  const tools=page.locator('.workspace-navigation,.workflow-tabs').filter({has:nav}).locator('.workspace-navigation__tools,.workflow-tools');
  if(!await tools.evaluate(el=>el.open))await tools.locator('summary').click();
  await tools.getByRole('button',{name:exato(label)}).click();
}

/** Aba da faixa (ou de "Mais") com o nome e a contagem, para conferir sem trocar de área. */
export function workspaceAreaTab(page, navigation, label) {
  return page.locator('.workspace-navigation,.workflow-tabs').filter({has:page.getByRole('navigation',{name:navigation,exact:true})}).getByRole('button',{name:exato(label),includeHidden:true});
}

// Abaixo de 1100 px o topo tem uma linha: o título abre a folha com as telas do setor,
// a Obra em foco e a empresa; Chat e Aparência ficam em "Mais opções".
export const compactShell=page=>page.viewportSize().width<1100;
export const titleButton=page=>page.getByRole('button',{name:/^Trocar de tela:/});
const titleSheet=page=>page.getByRole('dialog').filter({has:page.locator('.arcd-mobile-more-menu__items')});

export async function openTitleSheet(page) {
  const sheet=titleSheet(page);
  if(!await sheet.isVisible())await titleButton(page).click();
  await expect(sheet).toBeVisible();
  return sheet;
}

export async function closeTitleSheet(page) {
  const sheet=titleSheet(page);
  if(await sheet.isVisible())await sheet.getByRole('button',{name:'Fechar menu',exact:true}).click();
  await expect(sheet).toBeHidden();
}

/** Troca de tela dentro do setor pelo título do topo (celular e tablet). */
export async function openScreen(page, label) {
  const sheet=await openTitleSheet(page);
  await sheet.getByRole('button',{name:label,exact:true}).click();
  await expect(sheet).toBeHidden();
}

/** Telas que a folha do título oferece, na ordem, com a atual marcada. */
export async function screenOptions(page) {
  const sheet=await openTitleSheet(page);
  const options=await sheet.locator('.arcd-mobile-more-menu__item').evaluateAll(items=>items.map(item=>({label:item.textContent.trim(),current:item.getAttribute('aria-current')==='page'})));
  await closeTitleSheet(page);
  return options;
}

/**
 * Carimbo da Obra em foco. No computador fica no topo; abaixo de 1100 px, na folha do título.
 * `use` recebe o carimbo (`[data-testid=work-context-stamp]`) com a folha aberta; ela fecha ao final.
 */
export async function withWorkContext(page, use) {
  if(!compactShell(page))return use(page.getByTestId('work-context-stamp'));
  const sheet=await openTitleSheet(page);
  try { return await use(sheet.getByTestId('work-context-stamp')); }
  finally { await closeTitleSheet(page); }
}
export const chooseWork=(page,value)=>withWorkContext(page,stamp=>stamp.locator('select').selectOption(value));
export const expectWork=(page,value,message)=>withWorkContext(page,stamp=>expect(stamp.locator('select'),message).toHaveValue(value));
/** Linha da obra sob o título do celular (texto, sem troca). */
export const workSummary=page=>page.getByTestId('work-context-summary');

export async function openHeaderMore(page) {
  const menu=page.locator('.app-header-more');
  if(!await menu.evaluate(el=>el.open))await menu.locator('summary').click();
  return menu;
}
/** Abre Alterar aparência: direto no computador; em "Mais opções" abaixo de 1100 px. */
export async function openAppearance(page) {
  if(compactShell(page))await openHeaderMore(page);
  await page.getByRole('button',{name:'Alterar aparência',exact:true}).click();
}
