import {test,expect} from '@playwright/test';
import {profile,engineer} from '../scripts/fixtures/daily-production-data.mjs';
async function login(page,user,area){
 await page.clock.setFixedTime(new Date('2026-11-01T15:00:00Z'));await page.emulateMedia({reducedMotion:'reduce'});await page.addInitScript(({id,area})=>sessionStorage.setItem(`arcd-section:${id}`,area),{id:user.id,area});
 await page.goto('/');await page.locator('#login-email').fill(user.email);await page.locator('#login-senha').fill('piloto-local');await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();
}
for(const width of [1440,390])test(`previsão automática sem repetir formulário em ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});await login(page,profile,'fin');
 if(width<768)await page.getByRole('combobox',{name:'Áreas do financeiro',exact:true}).selectOption('previsoes');else{await page.getByText('Mais áreas',{exact:true}).click();await page.getByRole('button',{name:'Previsões gerenciais',exact:true}).click();}
 await page.getByLabel('Obra da previsão',{exact:true}).selectOption('a');
 if(width<768)await page.getByRole('combobox',{name:'Consulta de previsões',exact:true}).selectOption('labor');else await page.getByRole('button',{name:'Previsão de mão de obra',exact:true}).click();
 await expect(page.getByLabel('Fonte das premissas da mão de obra',{exact:true})).toHaveValue('daily');
 await expect(page.getByRole('region',{name:'Dimensionamento por função',exact:true})).toContainText('288');
 await expect(page.getByRole('region',{name:'Dimensionamento por função',exact:true})).toContainText('8.640,00');
 await expect(page.getByText('daily-report@1:2026-10-30',{exact:false})).toBeVisible();await expect(page.getByLabel('Quantidade restante do serviço 1',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Ajuda',exact:true}).click();await expect(page.locator('.app-help-panel article')).toContainText('Automático');await page.getByRole('button',{name:'Fechar ajuda',exact:true}).click();
 await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:`artifacts/integracao/automatic-${width}.png`,fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByLabel('Obra da previsão',{exact:true}).selectOption('b');await expect(page.getByRole('heading',{name:'Aguardando levantamento diário',exact:true})).toBeVisible();await expect(page.getByText('Sem orçamento de controle disponível.',{exact:false})).toContainText('engenheiro');await expect(page.getByRole('button',{name:'Adicionar serviço manual',exact:true})).toHaveCount(0);await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:`artifacts/integracao/automatic-empty-${width}.png`,fullPage:true});
 await page.getByLabel('Obra da previsão',{exact:true}).selectOption('c');await expect(page.getByText('Jornada da equipe indisponível.',{exact:false})).toContainText('RH');await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:`artifacts/integracao/automatic-missing-hours-${width}.png`,fullPage:true});
});
for(const width of [1440,390])test(`engenheiro levanta o dia uma vez e a previsão reaproveita o diário concluído em ${width}px`,async({page,browser,request})=>{
 await request.post('/api/data',{data:{action:'local-reset'}});
 await page.setViewportSize({width,height:1000});await login(page,engineer,'rdo');await page.getByRole('button',{name:'Novo relatório',exact:true}).click();
 await page.getByRole('button',{name:'Levantar Alvenaria · demonstração fictícia',exact:true}).click();
 await expect(page.getByLabel('Item do orçamento da atividade',{exact:true})).toHaveValue('forecast-service');await page.getByRole('button',{name:'Vincular equipe presente do ponto',exact:true}).click();
 await page.getByLabel('Quantidade executada hoje',{exact:true}).fill('100');await expect(page.getByLabel('Horas do ponto · Profissional fictício 1',{exact:true})).toHaveValue('8');
 await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:`artifacts/integracao/daily-editor-${width}.png`});await page.getByLabel('Horas nesta atividade · Profissional fictício 4',{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/integracao/daily-hours-${width}.png`});
 await page.getByRole('dialog').getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
 const description=page.locator('#rdo-descricao');await description.fill('Levantamento diário realizado pela engenharia para testar a integração local.');await description.blur();
 await page.getByLabel('Manhã',{exact:true}).selectOption('bom');await page.getByLabel('Tarde',{exact:true}).selectOption('bom');await expect(page.getByLabel('Noite (opcional)',{exact:true})).toHaveValue('');await page.getByLabel('Noite (opcional)',{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/integracao/clima-opcional-${width}.png`});
 await page.getByText('Revisei o relato, o clima, os serviços e todas as evidências disponíveis.',{exact:true}).click();await expect(page.getByRole('button',{name:'Concluir relatório',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Concluir relatório',exact:true}).click();await expect(page.getByText('Documento concluído e bloqueado para edição.',{exact:true})).toBeVisible();await expect(page.getByText('Produção do dia: 100 M²',{exact:true})).toBeVisible();const popupPromise=page.waitForEvent('popup');await page.getByRole('button',{name:'PDF',exact:true}).click();const popup=await popupPromise;await expect(popup.locator('body')).toContainText('Produção do dia: 100 M²');await expect(popup.locator('body')).toContainText('ponto consultado de 01/11/2026');await popup.close();
 const context=await browser.newContext(),finance=await context.newPage();await login(finance,profile,'fin');await finance.getByText('Mais áreas',{exact:true}).click();await finance.getByRole('button',{name:'Previsões gerenciais',exact:true}).click();await finance.getByLabel('Obra da previsão',{exact:true}).selectOption('a');await finance.getByRole('button',{name:'Previsão de mão de obra',exact:true}).click();
 await expect(finance.getByText('restante 800',{exact:false})).toBeVisible();await expect(finance.getByRole('region',{name:'Dimensionamento por função',exact:true})).toContainText('256');await context.close();
});

for(const width of [1440,390])test(`consulta e PDF preservam divisão registrada e ausência histórica em ${width}px`,async({browser,request})=>{
 for(const variant of ['split','legacy']){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();await request.post('/api/data',{data:{action:'local-reset',variant}});await login(page,engineer,'rdo');await page.getByRole('button',{name:'Consultar',exact:true}).click();
  const expected=variant==='split'?'4 Hh · apropriação registrada':'Não informado · origem de horas não informada';await expect(page.getByText(expected,{exact:false}).first()).toBeVisible();await expect(page.getByText(variant==='split'?/Produção do dia: 100 m²/i:'Produção do dia: Não informado',{exact:true})).toBeVisible();
  await page.locator('#rdo-etapa-execucao').scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/integracao/daily-${variant}-${width}.png`});
  const pending=page.waitForEvent('popup');await page.getByRole('button',{name:'PDF',exact:true}).click();const popup=await pending;await expect(popup.locator('body')).toContainText(expected);await expect(popup.locator('body')).toContainText('Progresso acumulado: 25%');await popup.screenshot({path:`artifacts/integracao/print-${variant}-${width}.png`,fullPage:true});await popup.close();
  await context.close();
 }
});
