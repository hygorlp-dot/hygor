import {test,expect} from '@playwright/test';
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';
import {registrarPagamentoEConciliar} from '../src/domains/conciliacao/mutations.js';

async function enter(page,theme,role='admin',screen='equipe'){
 const actor={...profile,role},data=structuredClone(fixture),errors=[],commands=[];
 const base={active:true,startDate:'2026-10-01',obra:'a',version:1};
 data.employees=[{...base,id:'e',name:'Pessoa mensal de teste com nome extenso para conferir a consulta',role:'Analista administrativa',workArea:'administrativo',obra:'',remunerationMode:'clt',monthlySalary:4800,dailyRate:0},
  {...base,id:'mei',name:'Pessoa contrato MEI',role:'Eletricista',remunerationMode:'mei',meiMonthlyValue:5800,dailyRate:0},
  {...base,id:'field',name:'Pessoa de obra',role:'Pedreiro',dailyRate:165,examExpiresAt:'2026-11-01'}];
 data.advances=[];data.attendance={};data.pagamentosFolha=[];
 data.transacoes=[{id:'bank-test',valor:-1200,data:'2026-12-02',status:'pendente',descricao:'Pagamento conciliado de teste'},{id:'bank-other',valor:-300,data:'2026-12-01',status:'conciliado',descricao:'Outro movimento da empresa'}];
 data.titulosFolha=[{id:'title-test',employeeId:'e',competencia:'2026-11',liquido:1200,status:'em_aberto',liquidacoes:[],rateiosPorObra:[{obraId:'a',valor:1200}]}];
 const source=registrarPagamentoEConciliar(data,{transacaoId:'bank-test',tipo:'tituloFolha',entidadeId:'title-test',operador:actor}).data;
 source.usuarios=[actor];
 page.on('pageerror',error=>errors.push(error.message));await page.clock.setFixedTime(new Date('2026-12-02T12:00:00-03:00'));
 await page.addInitScript(({id,theme,screen})=>{sessionStorage.setItem(`arcd-section:${id}`,screen);localStorage.setItem('arcd-theme',theme);},{id:profile.id,theme,screen});
 await page.route('https://**/*',route=>route.abort());
 await page.route('**/api/**',route=>route.fulfill({json:{ok:true,items:[],connected:false,presencas:[]}}));
 await page.route('**/api/data',route=>{
  const body=route.request().postDataJSON()||{};
  if(body.action==='profiles')return route.fulfill({json:{usuarios:[actor],precisaSetup:false}});
  if(['operational-command','reconciliation-command'].includes(body.action))commands.push(body.command);
  return route.fulfill({json:{ok:true,usuario:actor,usuarios:[actor],data:source,accessToken:'local',refreshToken:'local',updatedAt:'2026-12-02T15:00:00Z'}});
 });
 await page.goto('/');await page.locator('#login-email').fill(profile.email);await page.locator('#login-senha').fill('local');await page.getByRole('button',{name:'Acessar central MARCELL'}).click();
 await expect(page.locator('.arcd-app-shell')).toHaveAttribute('data-tab',screen);
 return {errors,commands};
}

for(const theme of ['marcell','noite','cristal']){
 for(const screen of ['cmp','fin'])test(`Base compartilhada ${theme}: ${screen}`,async({page},info)=>{
   const app=await enter(page,theme,'admin',screen);
   await expect(page.locator('main')).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.screenshot({path:info.outputPath(`${theme}-${screen}.png`)});
   expect(app.errors).toEqual([]);
 });
 test(`Equipes ${theme}: remuneração, conciliação, teclado e contexto`,async({page},info)=>{
  const app=await enter(page,theme);
  const row=page.locator('.employee-directory__row').filter({hasText:'Pessoa mensal de teste'});
  await expect(row).toContainText(/4\.800,00 \/ mês/);await expect(row).not.toContainText('0,00 / dia');
  await expect(page.locator('.employee-directory__row').filter({hasText:'Pessoa contrato MEI'})).toContainText(/5\.800,00 \/ mês/);
  await expect(page.getByText('1 validade vencida',{exact:true})).toBeVisible();
  if(info.project.name==='mobile'){
   await expect(page.getByLabel('Regime da equipe',{exact:true})).toBeHidden();
   await page.getByRole('button',{name:'Filtros',exact:true}).click();
   await page.getByLabel('Regime da equipe',{exact:true}).selectOption('clt');
   await page.getByRole('button',{name:'Filtros (1)',exact:true}).click();
   await expect(page.getByLabel('Regime da equipe',{exact:true})).toBeHidden();
   await expect(page.getByLabel('Filtros aplicados',{exact:true})).toContainText('CLT mensal');
  }
  await page.getByLabel('Pesquisar na equipe',{exact:true}).fill('mensal');
  const identity=row.locator('th'),job=identity.locator('p');
  const identityBounds=await identity.boundingBox(),jobBounds=await job.boundingBox();
  expect(jobBounds.y+jobBounds.height).toBeLessThanOrEqual(identityBounds.y+identityBounds.height+1);
  const consult=row.getByRole('button',{name:/^Consultar /});await consult.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath(`${theme}-lista.png`),fullPage:true});
  await consult.focus();await page.keyboard.press('Enter');
  const panel=page.getByRole('dialog');await expect(panel).toBeVisible();
  const receipts=panel.getByRole('region',{name:'Recebido pela conciliação'});
  // The labelled section is a region and reads confirmed bank month, not payroll competence.
  await expect(receipts).toContainText('12/2026');await expect(receipts).toContainText(/1\.200,00/);
  await receipts.locator('summary').click();await expect(receipts).toContainText('11/2026');await expect(receipts).toContainText('bank-test');
  await page.screenshot({path:info.outputPath(`${theme}-consulta.png`)});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const bounds=await panel.boundingBox();if(info.project.name==='mobile'){expect(bounds.width).toBeLessThanOrEqual(390);expect(bounds.x).toBeGreaterThanOrEqual(0);expect(Math.abs(bounds.y)).toBeLessThanOrEqual(1);}
  const sourceButton=receipts.getByRole('button',{name:/^Ver lançamento de/});
  await sourceButton.scrollIntoViewIfNeeded();
  const savedPosition=await panel.locator('.arcd-dialog__body').evaluate(node=>node.scrollTop);
  await sourceButton.click();
  await expect(page.locator('.arcd-app-shell')).toHaveAttribute('data-tab','conc');
  await expect(page.getByLabel('Origem da revisão bancária')).toContainText('Automação pausada');
  await expect(page.locator('.reconciliation-table tbody tr')).toHaveCount(1);
  await expect(page.locator('.reconciliation-table tbody tr')).toContainText('Pagamento conciliado de teste');
  await page.getByRole('button',{name:'Voltar a Equipes',exact:true}).click();
  await expect(panel).toBeVisible();await expect(sourceButton).toBeFocused();
  expect(Math.abs(await panel.locator('.arcd-dialog__body').evaluate(node=>node.scrollTop)-savedPosition)).toBeLessThanOrEqual(2);
  await expect(receipts.locator('details')).toHaveAttribute('open','');
  if(info.project.name==='mobile')await expect(page.getByLabel('Regime da equipe',{exact:true})).toHaveValue('clt');
  await page.keyboard.press('Escape');await expect(panel).toHaveCount(0);await expect(consult).toBeFocused();
  await expect(page.getByLabel('Pesquisar na equipe',{exact:true})).toHaveValue('mensal');
  await page.getByLabel('Pesquisar na equipe',{exact:true}).fill('inexistente');await expect(page.getByRole('heading',{name:'Nenhum funcionário neste recorte'})).toBeVisible();
  await page.getByRole('button',{name:'Limpar filtros',exact:true}).click();await expect(page.locator('.employee-directory__row')).toHaveCount(3);
  expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
 });
}

test('consulta de engenharia não expõe remuneração nem pagamentos',async({page})=>{
 const app=await enter(page,'marcell','engenheiro');await page.getByRole('button',{name:/^Consultar Pessoa mensal/}).click();
 const panel=page.getByRole('dialog');await expect(panel.getByText('Recebido pela conciliação',{exact:true})).toHaveCount(0);
 await expect(panel.getByText('Remuneração cadastrada',{exact:true})).toHaveCount(0);await expect(panel.getByRole('button',{name:'Desligar',exact:true})).toHaveCount(0);expect(app.errors).toEqual([]);
});

test('RH abre o lançamento de origem e volta à ficha sem comando financeiro',async({page})=>{
 const app=await enter(page,'marcell','rh');
 await page.getByRole('button',{name:/^Consultar Pessoa mensal/}).click();
 const receipts=page.getByRole('region',{name:'Recebido pela conciliação'});await receipts.locator('summary').click();
 await receipts.getByRole('button',{name:/^Ver lançamento de/}).click();
 await expect(page.getByRole('heading',{name:'Conciliação da folha',exact:true})).toBeVisible();
 await expect(page.locator('.reconciliation-table tbody tr')).toHaveCount(1);
 await page.getByRole('button',{name:'Voltar a Equipes',exact:true}).click();
 await expect(page.getByRole('dialog')).toContainText('Recebido pela conciliação');
 expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
});
