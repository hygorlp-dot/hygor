import {expect} from '@playwright/test';

export async function openFinanceModule(page,label='Gestão financeira'){
 if(page.viewportSize().width<1100){
  // Abaixo de 1100 px a tela do setor é escolhida na folha que o título do topo abre.
  const finance=page.getByRole('button',{name:'Abrir Financeiro',exact:true});
  if(await finance.getAttribute('aria-current')!=='page')await finance.click();
  await page.getByRole('button',{name:/^Trocar de tela:/}).click();
  await page.getByRole('dialog').getByRole('button',{name:label,exact:true}).click();
 }else{
  const target=page.getByRole('button',{name:label,exact:true});
  if(!await target.isVisible())await page.getByRole('button',{name:'Financeiro ›',exact:true}).click();
  await target.click();
 }
}
export async function selectFinanceArea(page,label){
 // A mesma faixa de abas em toda largura; as áreas menos usadas abrem em "Mais áreas" ("Mais" no celular).
 const navigation=page.getByRole('navigation',{name:'Áreas do financeiro',exact:true});
 await expect(navigation).toBeVisible();
 const primary=navigation.getByRole('button',{name:label,exact:true});
 if(await primary.count()) await primary.click();
 else {
  await page.locator('.financial-navigation .workspace-navigation__tools > summary').click();
  await page.getByRole('navigation',{name:'Mais áreas',exact:true}).getByRole('button',{name:label,exact:true}).click();
 }
}
export async function selectFinanceQueue(page,id,label){
 const select=page.getByRole('combobox',{name:'Fila de vencimentos',exact:true});
 if(await select.isVisible())await select.selectOption(id);
 else await page.getByRole('button',{name:new RegExp(`^${label} ·`)}).click();
}
export async function revealFinanceControl(control){
 for(let attempt=0;attempt<4&&!await control.isVisible();attempt++){
  const summaries=await control.locator('xpath=ancestor::details[not(@open)]/summary').all();
  let opened=false;
  for(const summary of summaries)if(await summary.isVisible()){await summary.click();opened=true;break;}
  if(!opened)throw new Error('O controle financeiro não está disponível para interação.');
 }
}
