import {test,expect} from '@playwright/test';
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';
import {applyOperationalCommand} from '../src/domains/sync/operational-commands.js';

test('registra desligamento pela ficha de RH na empresa que transferiu a frota', async({page,baseURL},info)=>{
 const data={...structuredClone(fixture),equipamentos:[],condominios:[],usuarios:[profile]};
 data.employees=[{...data.employees[0],id:'person-fixture',name:'Pessoa teste RH',role:'Servente',obra:data.obras[0].id,active:true,status:'ativo',startDate:'2026-01-01',endDate:'',dailyRate:150,version:1}];
 data.attendance={'person-fixture':{'2026-11-25':{status:'P',obraId:data.obras[0].id}}};
 const kept=structuredClone({attendance:data.attendance,payments:data.payments,payroll:data.pagamentosFolha,history:data.changeLog||[]});
 data.rentalCompanyTransfer={status:'active',role:'source',destinationCompanyId:'mrc'};
 let state=data;
 const commands=[],pageErrors=[];
 page.on('pageerror',error=>pageErrors.push(error.message));
 const actor={...profile,role:'admin'};
 await page.clock.setFixedTime(new Date('2026-12-02T15:00:00Z'));
 await page.addInitScript(({id,theme})=>{
  sessionStorage.setItem(`arcd-section:${id}`,'equipe');
  localStorage.setItem('arcd-theme',theme);
 },{id:actor.id,theme:info.project.name.includes('celular')?'noite':'marcell'});
 await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(baseURL).origin?route.continue():route.abort());
 await page.route('**/api/**',route=>route.fulfill({json:{ok:true,items:[],presencas:[],connected:false}}));
 await page.route('**/api/data',async route=>{
  const body=route.request().postDataJSON()||{};
  if(body.action==='operational-command'){
   commands.push(body.command);
   const result=applyOperationalCommand(state,{...body.command,actorId:actor.id,actorName:'RH de teste'});
   if(result.ok)state=result.data;
   return route.fulfill({status:result.ok?200:409,json:{...result,error:result.reason,sections:{employees:state.employees,changeLog:state.changeLog},updatedAt:'2026-12-02T15:01:00Z'}});
  }
  return route.fulfill({json:{ok:true,usuarios:[actor],precisaSetup:false,usuario:actor,data:state,accessToken:'local-test',refreshToken:'local-test',updatedAt:'2026-12-02T15:00:00Z'}});
 });
 await page.goto('/');
 await page.locator('#login-email').fill(profile.email);
 await page.locator('#login-senha').fill('local-only');
 await page.getByRole('button',{name:'Acessar central MARCELL'}).click();

 await page.getByRole('button',{name:'Abrir ficha de Pessoa teste RH',exact:true}).click();
 await page.getByRole('button',{name:'Registrar desligamento',exact:true}).click();
 const dialog=page.getByRole('dialog').last();
 await expect(dialog).toBeVisible();
 await dialog.getByLabel('Último dia trabalhado *',{exact:true}).fill('2026-12-02');
 const sent=page.waitForResponse(response=>response.url().endsWith('/api/data')&&response.request().postDataJSON()?.action==='operational-command');
 await dialog.getByRole('button',{name:'Confirmar desligamento',exact:true}).click();
 const response=await sent;
 expect(commands).toHaveLength(1);
 if(process.env.RH_QA_EXPECT_BLOCK==='1'){
  expect(response.status()).toBe(409);
  await expect(dialog.getByText('A frota e as locações são administradas na empresa MRC.',{exact:true})).toBeVisible();
  expect(state.employees[0]).toMatchObject({status:'ativo',endDate:''});
 }else{
  expect(response.status()).toBe(200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(state.employees[0]).toMatchObject({status:'desligado',endDate:'2026-12-02'});
  expect(state.changeLog.slice(0,kept.history.length)).toEqual(kept.history);
  expect(state.changeLog.at(-1)).toMatchObject({type:'dismissal',date:'2026-12-02'});
 }
 expect(state.attendance).toEqual(kept.attendance);
 expect(state.payments).toEqual(kept.payments);
 expect(state.pagamentosFolha).toEqual(kept.payroll);
 expect(state.rentalCompanyTransfer).toMatchObject({status:'active',role:'source'});
 expect(pageErrors).toEqual([]);
 await page.screenshot({path:info.outputPath('resultado.png'),animations:'disabled'});
});