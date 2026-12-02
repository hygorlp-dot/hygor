import {test,expect} from "@playwright/test";
import {buildRequestedDreProjectionRows} from "../server/dre-projection.js";
import {defaultAnnualLayout} from "../src/domains/dre/annual-statement.js";

for(const view of ["anual","mensal","mensal fechado"])test(`abre o memorial, documento e obra pelo valor do DRE ${view}`,async({page},testInfo)=>{
  await page.clock.setFixedTime(new Date("2026-01-20T12:00:00Z"));
  const user={id:"qa",nome:"Financeiro QA",email:"memorial@arcd.test",role:"admin",active:true};
  const data={usuarios:[user],config:{paymentHolidays:[]},obras:[{id:"o1",name:"Obra Memorial QA",status:"active"}],employees:[],attendance:{},
    medicoes:[{id:"m1",obraId:"o1",competencia:"2026-01",dataEmissao:"2026-01-12",valorPrevisto:142130,descricao:"Medição de janeiro",documentos:[{nome:"Nota fiscal 123",url:"https://example.com/nota-123.pdf"},{nome:'Arquivo protegido QA',url:'/api/microsoft/onedrive?action=file&driveId=a&itemId=b&sig=c'}],observacao:"Referência isolada para teste"}]};
  data.equipamentos=[{id:"equipment",nome:"Equipamento de conferência"}];
  data.transacoes=[{id:"bank-linked-qa",status:"conciliado",descricao:"Crédito do memorial QA",data:"2026-01-21",valor:500},
    {id:"bank-other-qa",status:"conciliado",descricao:"Crédito alheio QA",data:"2026-01-21",valor:170}];
  const traces={'["medicao","m1"]':[{id:"bank-linked-qa",date:"2026-01-21",cents:50000,direction:"cash_in",status:"conciliado"}]};
  data.manutencoesEquip=[
    {id:"cancelled",equipamentoId:"equipment",descricao:"Manutenção cancelada QA",data:"2026-01-02",custo:70,status:"cancelada",pagoPor:"empresa"},
    {id:"active",equipamentoId:"equipment",descricao:"Manutenção válida QA",data:"2026-01-03",custo:100,status:"programada",pagoPor:"empresa"},
  ];
  const original=JSON.stringify(data),writes=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const months=buildRequestedDreProjectionRows(data,Array.from({length:12},(_,month)=>({year:2026,month,scope:"company_dre",includeMemorial:true}))).map(row=>row.payload);
  await page.route("**/api/**",route=>route.fulfill({json:{ok:true,items:[],bases:[]}}));
  await page.route("**/api/data",route=>{
    const body=route.request().postDataJSON()||{};
    if(/command|save|delete|update|close/.test(body.action||''))writes.push(body.action);
    if(body.action==="profiles")return route.fulfill({json:{usuarios:[user],precisaSetup:false}});
    if(body.action==="financial-annual-dre-report")return route.fulfill({json:{ok:true,year:2026,months,layout:defaultAnnualLayout(),issues:[],bankAudit:body.includeBankAudit?{traces}:undefined}});
    if(["financial-dre-report","financial-company-dre-report"].includes(body.action))return route.fulfill({json:{ok:true,source:view==="mensal fechado"?"closed_snapshot":"canonical_ledger",current:months[Number(body.month)||0],history:[],bankTraces:body.includeBankAudit?traces:undefined}});
    return route.fulfill({json:{ok:true,accessToken:"isolated-access",refreshToken:"isolated-refresh",usuario:user,data,updatedAt:"2026-10-28T12:00:00Z"}});
  });
  await page.goto("/");
  await page.locator("#login-email").fill(user.email);await page.locator("#login-senha").fill("isolated-password");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  if(page.viewportSize().width<1100){
    await page.getByRole("button",{name:"Abrir Visão gerencial · Gestão",exact:true}).click();
    const selector=page.getByRole('combobox',{name:'Telas de Visão gerencial',exact:true});
    if(await selector.isVisible())await selector.selectOption({label:'DRE empresa'});
    else await page.locator(".mobile-subnav").getByRole("button",{name:"DRE empresa",exact:true}).click();
  }else{
    const group=page.locator(".arcd-sidebar .nav-grp-hd").filter({hasText:/^Visão gerencial/});
    const body=group.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
    await expect(group).toBeVisible();
    if(await group.getAttribute("data-open")!=="true")await group.click();
    await body.locator(".nav-item").filter({hasText:/^DRE empresa$/}).click();
  }
  if(view==="anual")await page.getByRole("button",{name:"DRE anual ajustável",exact:true}).click();
  else {
    const selector=page.getByRole('combobox',{name:'Selecionar visão',exact:true});
    const demonstrativo=page.getByRole('button',{name:'Demonstrativo',exact:true});
    await expect.poll(async()=>await selector.isVisible()||await demonstrativo.isVisible()).toBe(true);
    if(await selector.isVisible())await selector.selectOption({label:'Demonstrativo'});
    else await demonstrativo.click();
  }
  const maintenance=page.getByRole('button',{name:view==='anual'?/Manutenção das locações, Jan:/:"Consultar memorial: (-) Manutenção das locações paga pela empresa"});
  await maintenance.click();
  const maintenanceDialog=page.getByRole('dialog');
  await expect(maintenanceDialog.locator('summary').filter({hasText:'Manutenção válida QA'})).toHaveCount(1);
  await expect(maintenanceDialog).not.toContainText('Manutenção cancelada QA');
  await expect(maintenanceDialog).toContainText('Soma dos lançamentos: R$ 100,00');
  await expect(maintenanceDialog).not.toContainText('Parcela do total sem detalhamento individual');
  await page.screenshot({path:testInfo.outputPath('maintenance-memorial.png'),fullPage:true});
  await page.keyboard.press('Escape');await expect(maintenanceDialog).not.toBeVisible();
  expect(JSON.stringify(data)).toBe(original);expect(writes).toEqual([]);expect(errors).toEqual([]);
  expect(months[0].totalCSP).toBe(100);expect(months[0].lucroLiquido).toBe(142030);
  const entry=page.getByRole("button",{name:view==="anual"?/Receitas de obras, Jan:/:"Consultar memorial: Faturamento de obras (medições emitidas)"});
  await entry.click();
  const dialog=page.getByRole("dialog");await expect(dialog).toBeVisible();
  await dialog.locator("summary").filter({hasText:"Medição de janeiro"}).click();
  await expect(dialog.getByText("12/01/2026",{exact:true}).first()).toBeVisible();
  await expect(dialog.locator('a[href="https://example.com/nota-123.pdf"]').first()).toBeVisible();
  await expect(dialog.locator('a[href="/api/microsoft/onedrive?action=file&driveId=a&itemId=b&sig=c"]').first()).toBeVisible();
  await dialog.getByText('Dados completos do lançamento',{exact:true}).click();
  await expect(dialog.getByText("Referência isolada para teste")).toBeVisible();
  await expect(dialog.getByRole('heading',{name:'Vínculos com o extrato'})).toBeVisible();
  await expect(dialog.getByText(/21\/01\/2026.*Entrada de R\$.*500,00/)).toBeVisible();
  const bounds=await dialog.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(page.viewportSize().width);
  await dialog.getByRole('button',{name:'Ver na Conciliação'}).scrollIntoViewIfNeeded();
  await dialog.screenshot({path:testInfo.outputPath("memorial.png")});
  await page.keyboard.press("Escape");await expect(dialog).not.toBeVisible();
  await entry.click();
  await dialog.locator("summary").filter({hasText:"Medição de janeiro"}).click();
  if(view==="mensal fechado"){
    await dialog.getByRole('button',{name:'Ver na Conciliação'}).click();
    await expect(page.getByRole('heading',{name:'Conciliação Bancária'})).toBeVisible();
    await expect(page.getByText('Crédito do memorial QA',{exact:true})).toBeVisible();
    await expect(page.getByText('Crédito alheio QA',{exact:true})).toHaveCount(0);
    await expect(page.getByText('Origem: Memorial do DRE · Automação pausada',{exact:true})).toBeVisible();
    expect(writes).toEqual([]);
    return;
  }
  await dialog.getByRole("button",{name:"Abrir obra"}).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('heading',{name:'Obra Memorial QA',exact:true,level:1})).toBeVisible();
});
