import {expect} from '@playwright/test';

export async function selectWorkspaceArea(page, navigation, label) {
  const selector=page.getByRole('combobox',{name:navigation,exact:true});
  const name=new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?: \\d+)?$');
  const button=page.getByRole('navigation',{name:navigation,exact:true}).getByRole('button',{name});
  // A folha lazy pode aparecer depois do DOM: aguardar o controle esperado
  // evita escolher a navegação desktop antes de aplicar o breakpoint móvel.
  if(page.viewportSize()?.width < 768) {
    await expect(selector).toBeVisible();
    const option=selector.getByRole('option').filter({hasText:label}).first();
    await selector.selectOption(await option.getAttribute('value'));
    return;
  }
  await expect(page.getByRole('navigation',{name:navigation,exact:true})).toBeVisible();
  if(await button.count()) { await expect(button).toBeVisible();await button.click(); }
  else {
    // `.workspace-navigation` e FlowTabs (`.workflow-tabs`) guardam as áreas menos usadas num <details>.
    const tools=page.locator('.workspace-navigation,.workflow-tabs').filter({has:page.getByRole('navigation',{name:navigation,exact:true})}).locator('.workspace-navigation__tools,.workflow-tools');
    if(!await tools.evaluate(el=>el.open))await tools.locator('summary').click();await tools.getByRole('button',{name:label,exact:true}).click();
  }
}
