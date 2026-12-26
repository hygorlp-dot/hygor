import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {stat} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {applyReconciliationCommand} from '../server/reconciliation-command.js';

for(const pending of [false,true])test(`vincula Pix ${pending?'pendente por Classificar movimento':'já conciliado'} às faturas da obra e mantém uma entrada`,async({page})=>{
  const user={id:'fin-local',nome:'Financeiro de teste',email:'fin@local.test',role:'admin',active:true};
  let data={usuarios:[user],config:{},obras:[{id:'a',name:'Obra Alfa',status:'active'}],
    transacoes:[{id:'pix',data:'2026-12-02',descricao:'Pix já conciliado',status:'conciliado',valor:1180,gerados:[{tipo:'payments',id:'p'}]}],
    payments:[{id:'p',date:'2026-12-02',competencia:'2026-12',categoria:'receita_locacoes',efeitoDRE:'receita',amount:1180,transacaoId:'pix'}],
    locacoesEquip:['r1','r2'].map(id=>({id,obraId:'a',status:'encerrada'})),
    rentalInvoices:[66000,52000].map((c,i)=>({id:`f${i}`,number:`FAT-${i}`,workId:'a',rentalId:i?'r2':'r1',
      status:'issued',netAmountCents:c,openAmountCents:c,receivedAmountCents:0,competence:'2026-11',issueDate:'2026-12-01',version:1})),
  };
  if(pending){
    data.transacoes=[{id:'pix',data:'2026-12-03',descricao:'Pix recebido de cliente',status:'pendente',valor:1180}];
    data.payments=[];
  }
  const keys=[];
  let interSyncCalls=0;
  const offline=Boolean(process.env.MARCELL_RENTAL_BUILD_DIR);
  await page.addInitScript(({userId,theme,offline})=>{
    const sectionKey=`marcell:mrc:arcd-section:${userId}`;
    if(offline&&!sessionStorage.getItem(sectionKey))sessionStorage.setItem(sectionKey,'conc');
    localStorage.setItem('arcd-theme',theme);
  },{userId:user.id,theme:page.viewportSize().width<768?'noite':'marcell',offline});
  await page.clock.setFixedTime(new Date('2026-12-03T16:00:00Z'));
  await page.route('https://**/*',route=>route.abort());
  if(process.env.MARCELL_RENTAL_BUILD_DIR){
    const root=resolve(process.env.MARCELL_RENTAL_BUILD_DIR);
    await page.route('http://127.0.0.1:4535/**',async route=>{
      const pathname=decodeURIComponent(new URL(route.request().url()).pathname);
      const file=resolve(root,extname(pathname)?`.${pathname}`:'index.html');
      if(!file.startsWith(`${root}${sep}`)||!(await stat(file).catch(()=>null))?.isFile())return route.fulfill({status:404});
      return route.fulfill({path:file});
    });
  }
  await page.route('**/api/**',route=>route.fulfill({json:{ok:true,items:[]}}));
  await page.route('**/api/data',route=>{
    const body=route.request().postDataJSON()||{};
    if(body.action==='inter-mrc-sync'){
      interSyncCalls++;
      return route.fulfill({json:{ok:true,companyId:'mrc',companyIsolationEnabled:true,
        inter:{accountId:'teste',accountSuffix:'1234',period:{start:'2026-11-03',end:'2026-12-03'},checked:1},
        summary:{imported:0,automaticallyReconciled:0,pendingReview:0,duplicates:1}}});
    }
    if(body.action==='profiles')return route.fulfill({json:{usuarios:[user],precisaSetup:false,companyId:'mrc',companyIsolationEnabled:true}});
    if(body.action==='reconciliation-command'){
      keys.push(body.command.idempotencyKey);
      if(keys.length===1)return route.fulfill({status:503,json:{error:'Resposta temporariamente indisponível'}});
      const result=applyReconciliationCommand(data,body.command,user);
      data=result.data;
      return route.fulfill({status:result.resumo.ok?200:409,json:{ok:result.resumo.ok,companyId:'mrc',companyIsolationEnabled:true,data,resumo:result.resumo,updatedAt:'2026-12-03T16:00:01Z'}});
    }
    return route.fulfill({json:{ok:true,companyId:'mrc',companyIsolationEnabled:true,usuario:user,data,accessToken:'fixture',refreshToken:'fixture',updatedAt:'2026-12-03T16:00:00Z'}});
  });
  await page.goto('/?empresa=mrc');
  await page.locator('#login-email').fill(user.email);
  await page.locator('#login-senha').fill('isolated');
  await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();
  if(!offline){
    await page.getByRole('button',{name:'Buscar no sistema',exact:true}).first().click();
    const search=page.getByPlaceholder('Buscar obra, lead, pedido, funcionário, tela...');
    await search.fill('Conciliação');
    await search.locator('xpath=../..').getByRole('button').filter({hasText:'Conciliação'}).first().click();
  }
  await expect(page.getByRole('heading',{name:/Conciliação bancária/i})).toBeVisible();
  const view=page.getByRole('combobox',{name:'Selecionar visão',exact:true});
  const opener=page.getByRole('button',{name:'Vincular cobrança recebida'});
  if(pending){
    await page.getByRole('button',{name:/Mostrar outras ações de Pix recebido/}).click();
    await page.getByRole('button',{name:'Dividir entre obras',exact:true}).click();
    await page.getByRole('button',{name:'Vincular fatura de locação',exact:true}).click();
    await page.getByRole('button',{name:'Vincular cobrança por obra',exact:true}).click();
  }else{
    if(await view.isVisible())await view.selectOption({label:'Conciliados · 1'});
    else await page.getByRole('button',{name:/^Conciliados/}).click();
    await opener.click();
  }
  const dialog=page.getByRole('dialog',{name:'Vincular cobrança recebida'});
  const select=dialog.getByLabel('Cobrança sugerida');
  const option=await select.locator('option').filter({hasText:'Obra Alfa'}).getAttribute('value');
  await select.selectOption(option);
  await expect(dialog).toContainText('FAT-0');
  const save=dialog.getByRole('button',{name:'Confirmar baixa'});
  await expect(save).toBeDisabled();
  const confirmation=dialog.getByRole('checkbox',{name:/Confirmei pelo pagador ou comprovante/});
  await confirmation.press('Space');
  await expect(confirmation).toBeChecked();
  const issues=await new AxeBuilder({page}).include('.arcd-dialog')
    .withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
  expect(issues.violations.map(issue=>issue.id)).toEqual([]);
  await save.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toHaveCount(0);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
  expect(data.rentalInvoices.map(x=>x.openAmountCents)).toEqual([0,0]);
  expect(data.payments).toHaveLength(1);
  await page.getByRole('button',{name:'Conciliar pelo Inter',exact:true}).click();
  await expect(page.getByText(/Inter final 1234/)).toBeVisible();
  expect(interSyncCalls).toBe(1);
  await page.getByRole('button',{name:'Consultar Inter',exact:true}).click();
  const bankDialog=page.getByRole('dialog',{name:'Consultar Inter',exact:true});
  await expect(bankDialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bankDialog).toHaveCount(0);
  await page.getByRole('button',{name:/^Ajuda( desta tela)?$/i}).first().click();
  await expect(page.getByRole('heading',{name:'Ajuda e manual'})).toBeVisible();
  if(offline&&pending){
    await page.getByRole('button',{name:'Fechar ajuda'}).click();
    await page.evaluate(userId=>sessionStorage.setItem(`marcell:mrc:arcd-section:${userId}`,'fin'),user.id);
    await page.reload();
    await page.getByRole('button',{name:/^Filtros/}).first().click();
    const period=page.getByRole('combobox',{name:'Período de vencimento'});
    await expect(period).toBeVisible();
    for(const value of ['day','week','month','quarter','semester','year']){
      await period.selectOption(value);
      await expect(period).toHaveValue(value);
    }
    await expect(page.getByText(/01\/01\/2026 a 31\/12\/2026/).first()).toBeVisible();
  }
});

