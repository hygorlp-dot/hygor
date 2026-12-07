import {applyExpenseCommand} from "../src/domains/financeiro/expense-commands.js";
import {test,expect} from "@playwright/test";
import {buildRequestedDreProjectionRows} from "../server/dre-projection.js";
import {defaultAnnualLayout} from "../src/domains/dre/annual-statement.js";
import {authorizeOperationalCommand} from "../server/command-role-policy.js";
import {validateOperationalCommandScope} from "../server/operational-command-policy.js";
import {projectDataForUser,publicUser} from "../server/data-projection.js";
import {resolveOperatorProfile} from "../server/operator-profile.js";

test("administrador seleciona e salva a liberação do perfil Financeiro",async({page},testInfo)=>{
  const admin={id:"admin-qa",nome:"Admin QA",email:"admin@arcd.test",role:"admin",active:true};
  const buyer={id:"buyer-qa",nome:"Suprimentos QA",role:"compras",active:true};
  const data={usuarios:[admin,buyer],obras:[],employees:[],attendance:{},config:{}};
  await page.addInitScript(({id,theme})=>{
    sessionStorage.setItem(`arcd-section:${id}`,"admin_central");
    localStorage.setItem("arcd-theme",theme);
  },{id:admin.id,theme:testInfo.project.name.endsWith("noite")?"noite":"marcell"});
  await page.route("https://**/*",route=>route.abort());
  await page.route("**/api/**",route=>route.fulfill({json:{ok:true,items:[],bases:[],presencas:[]}}));
  await page.route("**/api/data",route=>{
    const body=route.request().postDataJSON()||{};
    if(body.action==="profiles")return route.fulfill({json:{precisaSetup:false}});
    return route.fulfill({json:{ok:true,accessToken:"isolated-access",refreshToken:"isolated-refresh",
      usuario:admin,data,updatedAt:"2026-12-02T12:00:00Z"}});
  });
  await page.goto("/");
  await page.locator("#login-email").fill(admin.email);
  await page.locator("#login-senha").fill("isolated-password");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  if(page.viewportSize().width<768)await page.getByRole("combobox",{name:"Áreas da administração"}).selectOption("usuarios");
  else await page.getByRole("button",{name:"Usuários e permissões",exact:true}).click();
  await page.getByRole("button",{name:buyer.nome,exact:true}).click();
  const editor=page.getByRole("dialog",{name:"Editar usuário"});
  await editor.getByRole("tab",{name:"Permissões de acesso"}).click();
  const permission=editor.getByRole("checkbox",{name:"Permitir perfil Financeiro completo"});
  await expect(permission).not.toBeChecked();
  await permission.check();
  await editor.screenshot({path:testInfo.outputPath("liberacao-financeiro.png")});
  const saving=page.waitForRequest(request=>request.url().endsWith("/api/data")&&["save","save-sections"].includes(request.postDataJSON()?.action));
  await editor.getByRole("button",{name:"Salvar",exact:true}).click();
  const request=(await saving).postDataJSON();
  expect(JSON.stringify(request)).toContain('"financeAccess":true');
  await expect(editor).toBeHidden();
});

test("alterna para o perfil Financeiro concedido e volta a Compras",async({page},testInfo)=>{
  const buyer={id:"finance-buyer-qa",nome:"Suprimentos QA",email:"suprimentos@arcd.test",role:"compras",
    financeAccess:true,active:true,accessTabs:["cmp"]};
  const data={usuarios:[buyer],obras:[],employees:[],attendance:{},config:{}};
  const selected=[];
  await page.addInitScript(theme=>localStorage.setItem("arcd-theme",theme),testInfo.project.name.endsWith("noite")?"noite":"marcell");
  await page.route("https://**/*",route=>route.abort());
  await page.route("**/api/**",route=>route.fulfill({json:{ok:true,items:[],bases:[]}}));
  await page.route("**/api/data",route=>{
    const body=route.request().postDataJSON()||{};
    if(body.action==="profiles")return route.fulfill({json:{usuarios:[buyer],precisaSetup:false}});
    if(body.operatorProfile)selected.push(body.operatorProfile);
    const user=resolveOperatorProfile(buyer,body.operatorProfile);
    if(!user)return route.fulfill({status:403,json:{ok:false,error:"Perfil indisponível."}});
    return route.fulfill({json:{ok:true,accessToken:"isolated-access",refreshToken:"isolated-refresh",
      usuario:publicUser(user),data:projectDataForUser(data,user)}});
  });
  await page.goto("/");
  await page.locator("#login-email").fill(buyer.email);
  await page.locator("#login-senha").fill("isolated-password");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  await page.getByRole("button",{name:"Entrar em Financeiro"}).click();
  const back=page.getByRole("button",{name:"Voltar a Compras"});
  await expect(back).toBeVisible();
  await page.screenshot({path:testInfo.outputPath("perfil-financeiro.png")});
  await back.click();
  await expect(page.getByRole("button",{name:"Entrar em Financeiro"})).toBeVisible();
  expect(selected.filter((profile,index)=>profile!==selected[index-1])).toEqual(["financeiro","compras"]);
});

test("Suprimentos lança uma despesa no Financeiro da obra autorizada",async({page},testInfo)=>{
  const user={id:"suprimentos-qa",nome:"Suprimentos QA",email:"compras@arcd.test",role:"compras",
    active:true,obraId:"work-qa",accessTabs:["obras","dre","cmp"]};
  let data={usuarios:[user],obras:[{id:"work-qa",name:"Obra Suprimentos QA",status:"active"},
    {id:"other-work",name:"Outra obra QA",status:"active"}],employees:[],attendance:{},config:{}};
  const writes=[];
  await page.addInitScript(({id,theme})=>{
    sessionStorage.setItem(`arcd-section:${id}`,"obras");
    localStorage.setItem("arcd-theme",theme);
  },{id:user.id,theme:testInfo.project.name.endsWith("noite")?"noite":"marcell"});
  await page.route("https://**/*",route=>route.abort());
  await page.route("**/api/**",route=>route.fulfill({json:{ok:true,items:[],bases:[]}}));
  await page.route("**/api/data",route=>{
    const body=route.request().postDataJSON()||{};
    if(body.action==="profiles")return route.fulfill({json:{usuarios:[user],precisaSetup:false}});
    if(body.action==="operational-command"){
      const command=body.command;
      const role=authorizeOperationalCommand(command.type,user.role);
      const scope=validateOperationalCommandScope({user,data,command});
      if(!role.ok||!scope.ok)return route.fulfill({status:403,json:{error:role.error||scope.error}});
      const result=applyExpenseCommand(data,command);
      if(!result?.ok)return route.fulfill({status:422,json:result||{ok:false}});
      data=result.data;
      writes.push(command.type);
      return route.fulfill({json:{ok:true,sections:{outrasDesp:projectDataForUser(data,user).outrasDesp}}});
    }
    return route.fulfill({json:{ok:true,accessToken:"isolated-access",refreshToken:"isolated-refresh",
      usuario:user,data:projectDataForUser(data,user)}});
  });
  await page.goto("/");
  await page.locator("#login-email").fill(user.email);
  await page.locator("#login-senha").fill("isolated-password");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  const main=page.getByRole("main");
  await expect(main.getByText("Outra obra QA",{exact:true})).toHaveCount(0);
  await main.getByRole("article").filter({hasText:"Obra Suprimentos QA"}).getByRole("button",{name:/^Abrir obra/}).click();
  if(page.viewportSize().width<768)await main.getByRole("combobox",{name:"Telas da obra"}).selectOption("dre");
  else await main.getByRole("button",{name:"Financeiro",exact:true}).click();
  await main.getByRole("button",{name:"Nova despesa",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Nova despesa da obra"});
  await dialog.getByRole("textbox",{name:/Descrição/}).fill("Material de teste Suprimentos");
  await dialog.getByRole("textbox",{name:/Valor/}).fill("125,40");
  await dialog.screenshot({path:testInfo.outputPath("formulario-despesa-suprimentos.png")});
  await dialog.getByRole("button",{name:"Salvar despesa"}).click();
  await expect(dialog).toBeHidden();
  await expect.poll(()=>writes).toEqual(["DESPESA_OBRA_CRIADA"]);
  expect(data.outrasDesp[0]).toMatchObject({obraId:"work-qa",valor:125.4});
  if(page.viewportSize().width<768)await main.getByRole("combobox",{name:"Selecionar visão"}).selectOption("dre");
  else await main.getByRole("button",{name:"DRE por competência",exact:true}).click();
  await expect(main.getByText("Material de teste Suprimentos",{exact:true})).toBeVisible();
});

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

test("salva a despesa operacional digitada com vírgula",async({page},testInfo)=>{
  const user={id:"expense-qa",nome:"Financeiro QA",email:"expense@arcd.test",role:"admin",active:true};
  let data={usuarios:[user],obras:[],employees:[],attendance:{},config:{paymentHolidays:[]}};
  const writes=[];
  await page.clock.setFixedTime(new Date("2026-11-20T12:00:00Z"));
  await page.addInitScript(theme=>localStorage.setItem("arcd-theme",theme),testInfo.project.name.endsWith("noite")?"noite":"marcell");
  await page.route("**/api/**",route=>route.fulfill({json:{ok:true,items:[],bases:[]}}));
  await page.route("**/api/data",route=>{
    const body=route.request().postDataJSON()||{};
    if(body.action==="profiles")return route.fulfill({json:{usuarios:[user],precisaSetup:false}});
    if(body.action==="financial-company-dre-report"){
      const current=buildRequestedDreProjectionRows(data,[{year:body.year,month:body.month,scope:"company_dre",includeMemorial:true}])[0].payload;
      return route.fulfill({json:{ok:true,source:"canonical_ledger",current,history:[]}});
    }
    if(body.action==="operational-command"){
      if(body.command?.type!=="DESPESA_EMPRESA_SALVA")return route.fulfill({status:403,json:{ok:false,error:"Comando fora do cenário de teste."}});
      const result=applyExpenseCommand(data,body.command,"2026-11-20T12:00:00Z");
      if(!result.ok)return route.fulfill({status:422,json:result});
      data=result.data;
      writes.push(data.despesasEmpresa.at(-1).valor);
      return route.fulfill({json:{ok:true,sections:{despesasEmpresa:data.despesasEmpresa},updatedAt:"2026-11-20T12:00:01Z"}});
    }
    return route.fulfill({json:{ok:true,accessToken:"isolated-access",refreshToken:"isolated-refresh",usuario:user,data,updatedAt:"2026-11-20T12:00:00Z"}});
  });
  await page.goto("/");
  await page.locator("#login-email").fill(user.email);
  await page.locator("#login-senha").fill("isolated-password");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  if(page.viewportSize().width<1100){
    await page.getByRole("button",{name:"Abrir Visão gerencial · Gestão",exact:true}).click();
    const selector=page.getByRole('combobox',{name:'Telas de Visão gerencial',exact:true});
    if(await selector.isVisible())await selector.selectOption({label:'DRE empresa'});
    else await page.locator(".mobile-subnav").getByRole("button",{name:"DRE empresa",exact:true}).click();
  }else{
    const group=page.locator(".arcd-sidebar .nav-grp-hd").filter({hasText:/^Visão gerencial/});
    await expect(group).toBeVisible();
    if(await group.getAttribute("data-open")!=="true")await group.click();
    await group.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]").locator(".nav-item").filter({hasText:/^DRE empresa$/}).click();
  }
  const view=page.getByRole("combobox",{name:"Selecionar visão",exact:true});
  const expenses=page.getByRole("button",{name:"Despesas operacionais",exact:true});
  await expect.poll(async()=>await view.isVisible()||await expenses.isVisible()).toBe(true);
  if(await view.isVisible())await view.selectOption({label:"Despesas operacionais"});
  else await expenses.click();
  await page.getByRole("button",{name:"Nova despesa",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Nova despesa operacional"});
  const amount=dialog.getByRole("textbox",{name:/Valor/});
  await expect(amount).toHaveAttribute("inputmode","decimal");
  await dialog.getByRole("textbox",{name:/Descrição/}).fill("Energia QA");
  await amount.pressSequentially("480,50");
  await expect(amount).toHaveValue("480,50");
  await testInfo.attach("formulario-despesa", {body:await dialog.screenshot(), contentType:"image/png"});
  await amount.fill("1.234,56");
  await dialog.getByRole("button",{name:"Salvar",exact:true}).click();
  await expect.poll(()=>writes).toEqual([1234.56]);
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Energia QA",{exact:true})).toBeVisible();
});
