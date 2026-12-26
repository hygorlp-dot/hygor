import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';
import {projectDataForUser} from '../server/data-projection.js';
import {applyOperationalCommand} from '../src/domains/sync/operational-commands.js';
import {BANK_TRANSACTION_COMMAND} from '../src/domains/conciliacao/transaction-commands.js';

// Windows-1252 e ponto e vírgula, como os bancos exportam. Dados fictícios.
const csv=Buffer.from('Extrato Conta Corrente\r\nConta ;0001\r\n\r\nData Lançamento;Histórico;Descrição;Valor;Saldo\r\n01/12/2026;Pix enviado;"Construção ""QA""; filial";-1.234,56;765,44\r\n02/12/2026;Pix recebido;Cliente QA;2.000,00;2.765,44\r\n02/12/2026;Saldo do dia;;2.765,44;\r\n','latin1');

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']])test.describe(`${width} px · ${theme}`,()=>{
 test.use({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390});
 test('importa CSV do banco, confirma e reconhece a repetição',async({page,baseURL},info)=>{
  let data={...structuredClone(fixture),usuarios:[profile],transacoes:[],extratos:[],historicoConc:[]};
  const errors=[],imports=[],assets=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>assets.push(request.url()));
  await page.addInitScript(({id,theme})=>{sessionStorage.setItem(`arcd-section:${id}`,'conc');localStorage.setItem('arcd-theme',theme);},{id:profile.id,theme});
  await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(baseURL).origin&&['GET','HEAD'].includes(route.request().method())?route.continue():route.abort());
  await page.route('**/api/**',route=>route.fulfill({json:{ok:true,items:[],presencas:[],bases:[],obras:{}}}));
  await page.route('**/api/data',route=>{
   const {action,command}=route.request().postDataJSON()||{};
   if(action==='operational-command'){
    if(command?.type!==BANK_TRANSACTION_COMMAND.BANK_TRANSACTIONS_IMPORTED)return route.fulfill({status:403,json:{ok:false}});
    const applied=applyOperationalCommand(data,{...command,actorId:profile.id,actorRole:'admin',actorName:profile.nome,now:'2026-12-22T15:00:00Z'});
    if(!applied.ok)return route.fulfill({status:409,json:applied});
    imports.push(command.payload);data=applied.data;
    return route.fulfill({json:{ok:true,data:projectDataForUser(data,profile),summary:applied.summary,updatedAt:'2026-12-22T15:00:01Z'}});
   }
   return route.fulfill({json:{ok:true,usuario:profile,usuarios:[profile],data:projectDataForUser(data,profile),accessToken:'local-test',refreshToken:'local-test',updatedAt:'2026-12-22T15:00:00Z'}});
  });
  await page.goto('/');
  await page.locator('#login-email').fill(profile.email);
  await page.locator('#login-senha').fill('somente-teste');
  await page.getByRole('button',{name:'Acessar central MARCELL'}).click();
  const input=page.locator('input[type="file"][accept=".ofx,.qfx,.csv,.xlsx"]');
  await expect(page.getByRole('button',{name:'Importar extrato'}).first()).toBeVisible();

  await input.setInputFiles({name:'antigo.xls',mimeType:'application/vnd.ms-excel',buffer:Buffer.from([0xD0,0xCF,0x11,0xE0])});
  await expect(page.getByText(/O formato \.xls antigo não é lido/)).toBeVisible();

  assets.length=0;
  await input.setInputFiles({name:'extrato.csv',mimeType:'text/csv',buffer:csv});
  const preview=page.locator('.financial-preview');
  await expect(preview).toContainText('Pix enviado - Construção "QA"; filial');
  await expect(preview).toContainText('Linha de saldo ou total — não será importada');
  const totals=preview.getByLabel('Totais do arquivo');
  await expect(totals).toContainText('-R$ 1.234,56');
  await expect(totals).toContainText('R$ 2.765,44');
  await expect(preview).toContainText('acompanham a coluna de saldo do arquivo');
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(item=>Number.isFinite(item.effect?.getComputedTiming().endTime)).map(item=>item.finished.catch(()=>{}))));
  await page.screenshot({path:info.outputPath('previa-csv.png')});
  expect((await new AxeBuilder({page}).include('.financial-preview').analyze()).violations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  await preview.getByRole('button',{name:'Importar 2 novos movimentos'}).click();
  await expect(preview).toBeHidden();
  expect(imports[0].transactions.map(row=>[row.data,row.valor])).toEqual([['2026-12-01',-1234.56],['2026-12-02',2000]]);
  expect(data.transacoes).toHaveLength(2);

  await input.setInputFiles({name:'repetido.csv',mimeType:'text/csv',buffer:csv});
  await expect(preview).toContainText('2 duplicados');
  await expect(preview.getByRole('button',{name:/^Importar/})).toBeDisabled();
  // Ler CSV não deve pedir a biblioteca de planilhas.
  expect(assets.filter(url=>/exceljs|\/spreadsheet[-.]/i.test(url))).toEqual([]);
  expect(errors).toEqual([]);
 });
});
