import {expect,test} from "@playwright/test";
import {buildAnnualStatement,defaultAnnualLayout,saveAnnualLayout} from "../src/domains/dre/annual-statement.js";
const profile={id:"annual-qa",nome:"Financeiro QA",role:"financeiro",email:"annual@arcd.test",active:true};
test("DRE anual ajustável preserva fontes, salva estrutura, exporta e abre detalhamento",async({page},testInfo)=>{
  await page.addInitScript(theme=>localStorage.setItem("arcd-theme",theme),testInfo.project.name.endsWith("noite")?"noite":"marcell");
  let data={usuarios:[profile],obras:[],employees:[],attendance:{},config:{dreAnnualLayout:defaultAnnualLayout()}};
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  let failFirst=true,saves=0,reopened=false,annualMemorial=false;
  await page.route("**/api/**",route=>route.fulfill({json:{ok:true,items:[],bases:[]}}));
  await page.route("**/api/data",route=>{
    const body=route.request().postDataJSON()||{};
    if(body.action==="profiles")return route.fulfill({json:{precisaSetup:false}});
    if(body.action==="financial-reopen-period"){
      expect(body.closingId).toBe("fechamento-teste");
      expect(body.reason).toBe("Conferir a nota original da locação.");
      if(body.password!=="finance-only-fixture")return route.fulfill({status:422,json:{error:"Senha da conta do Financeiro não confirmada."}});
      reopened=true;
      return route.fulfill({json:{ok:true,sections:{},updatedAt:"2026-10-23T12:00:00Z"}});
    }
    if(body.action==="financial-annual-dre-report"){
      const bankAudit=body.includeBankAudit?{
        summary:[{movements:2,explained:2,pending:0,ignored:0,unassigned:1,incomingCents:150000,outgoingCents:0,samePeriodNetCents:100000,otherPeriodNetCents:0,outsideDreNetCents:50000,pendingNetCents:0,ignoredNetCents:0}],
        traces:{'["recebimento_avulso","rent"]':[{id:"pix-locacao",date:"2026-01-05",cents:100000,direction:"cash_in",status:"conciliado"}]},
      }:null;
      const months=Array.from({length:12},(_,i)=>({receitaLocacoes:i===0?1000:0,faturamentoTotal:i===0?1000:0,totalCSP:0,totalDespOp:0,lucroLiquido:i===0?1000:0}));
      // O memorial só existe depois do fechamento revisto; o StrictMode faz duas leituras na abertura.
      if(bankAudit&&annualMemorial)months[0].memorial={receitaLocacoes:[{id:"rent",sourceType:"recebimento_avulso",sourceId:"rent",description:"Aluguel de teste",amountCents:100000}]};
      return route.fulfill({json:{ok:true,year:body.year,layout:data.config.dreAnnualLayout,months,issues:[],
        ...(bankAudit&&{bankAudit,closings:reopened?[]:[{competence:`${body.year}-01`,id:"fechamento-teste",author:"Revisor de teste",date:`${body.year}-02-02T12:00:00Z`}],
          revisions:reopened?[{competence:`${body.year}-01`,id:"fechamento-teste",author:"Financeiro QA",date:`${body.year}-02-03T12:00:00Z`,reason:"Conferir a nota original da locação.",previousResult:1000}]:[]})}});
    }
    if(body.action==="financial-annual-dre-layout"){
      saves+=1;if(failFirst){failFirst=false;return route.fulfill({status:503,json:{error:"Falha temporária. Tente salvar novamente."}});}
      const saved=saveAnnualLayout(data,body.rows,body.expectedVersion,profile);data=saved.data;
      return route.fulfill({json:{ok:true,layout:saved.layout}});
    }
    if(body.action==="financial-company-dre-report")return route.fulfill({json:{ok:true,current:null,history:[]}});
    return route.fulfill({json:{ok:true,accessToken:"isolated-access",refreshToken:"isolated-refresh",usuario:profile,data,updatedAt:"2026-10-23T12:00:00Z"}});
  });
  await page.goto("/",{waitUntil:"domcontentloaded"});await page.locator("#login-email").fill(profile.email);await page.locator("#login-senha").fill("isolated-password");await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  if(page.viewportSize().width<1100){
    await page.getByRole("button",{name:"Abrir Visão gerencial · Gestão",exact:true}).click();
    await page.getByRole('combobox',{name:'Telas de Visão gerencial',exact:true}).selectOption({label:'DRE empresa'});
  }else{
    const group=page.locator(".arcd-sidebar .nav-grp-hd").filter({hasText:/^Visão gerencial/}),body=group.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
    await expect(group).toBeVisible();
    if(!await body.isVisible())await group.click();await body.locator(".nav-item").filter({hasText:/^DRE empresa$/}).click();
  }
  await page.getByRole("button",{name:"DRE anual ajustável",exact:true}).click();
  await expect(page.getByRole("heading",{name:"DRE mês a mês"})).toBeVisible();
  await expect(page.getByRole("columnheader",{name:"Dez",exact:true})).toHaveCount(1);
  await page.getByRole("button",{name:"Receitas das locações, Jan: R$ 1.000,00"}).click();
  const memorial=page.getByRole("dialog");
  await expect(memorial.getByRole("heading",{name:/^Receitas das locações · Jan/})).toBeVisible();
  const rentalSource=memorial.getByRole("region",{name:"Receitas das locações",exact:true});
  await expect(rentalSource.getByRole("heading")).toContainText("R$ 1.000,00");
  // A fotografia agregada anterior ao memorial continua exibindo o valor
  // histórico e informa a ausência dos documentos, sem inventar lançamentos.
  await expect(memorial.getByRole("status").filter({hasText:"Este demonstrativo foi salvo sem o memorial"}))
    .toContainText("O total histórico foi preservado");
  await expect(rentalSource).toContainText("Não há lançamentos individualizados disponíveis para esta fonte.");
  await page.getByRole("button",{name:"Fechar",exact:true}).click();
  await page.getByRole("button",{name:"Ajustar linhas",exact:true}).click();
  await page.getByRole("navigation",{name:"Linhas do DRE"}).getByRole("button",{name:"Receitas das locações",exact:true}).click();
  await page.getByLabel("Nome da linha").fill("Receitas de equipamentos");
  await page.getByRole("button",{name:"+ Adicionar linha neste grupo"}).click();await page.getByLabel("Nome da linha").fill("Locações profissionais");
  await page.getByLabel("Receitas das locaçõesTransferir de: Receitas de equipamentos").check();
  await page.getByRole("button",{name:"Subir linha",exact:true}).click();
  await page.getByRole("button",{name:"Salvar estrutura",exact:true}).click();await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Falha temporária");
  await page.getByRole("button",{name:"Salvar estrutura",exact:true}).click();await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(saves).toBe(2);expect(data.config.dreAnnualLayout.version).toBe(1);
  await expect(page.getByRole("rowheader",{name:"Locações profissionais",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Atualizar",exact:true}).click();await expect(page.getByRole("rowheader",{name:"Locações profissionais",exact:true})).toBeVisible();
  const download=page.waitForEvent("download");await page.getByRole("button",{name:"Exportar CSV"}).click();expect((await download).suggestedFilename()).toMatch(/^DRE-\d{4}\.csv$/);
  expect(await page.locator(".annual-dre").evaluate(element=>element.scrollWidth<=element.clientWidth+1)).toBe(true);
  await page.locator(".annual-dre").screenshot({path:testInfo.outputPath("dre-anual.png")});
  annualMemorial=true;
  if(page.viewportSize().width<1100){
    await page.getByRole("button",{name:"Abrir Financeiro",exact:true}).click();
    await page.getByRole("combobox",{name:"Telas de Financeiro",exact:true}).selectOption("conc");
  }else{
    const group=page.locator(".arcd-sidebar .nav-grp-hd").filter({hasText:/^Financeiro/});
    const body=group.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
    if(!await body.isVisible())await group.click();
    await body.locator(".nav-item").filter({hasText:/^Conciliação$/}).click();
  }
  // O Espelho do DRE fica dentro de "Consultas e automação", recolhido por padrão.
  const tools=page.locator("details.mrc-task-disclosure").filter({hasText:"Consultas e automação"}).first();
  if(!await tools.evaluate(element=>element.open))await tools.locator("summary").first().click();
  await page.getByRole("button",{name:/^Espelho do DRE/}).click();
  const mirror=page.getByRole("region",{name:"Espelho do DRE",exact:true});
  await mirror.getByRole("combobox",{name:"Mês",exact:true}).selectOption("0");
  await expect(mirror.getByRole("rowheader",{name:"Arredondamento das receitas",exact:true})).toBeVisible();
  await expect(mirror.getByRole("rowheader",{name:"Locações profissionais",exact:true})).toBeVisible();
  await expect(mirror.getByRole("button",{name:"Ajustar linhas",exact:true})).toHaveCount(0);
  await expect(mirror.getByRole("columnheader",{name:"Fev",exact:true})).toHaveCount(0);
  const table=mirror.getByRole("table");
  await expect(table.getByRole("rowheader")).toHaveText(buildAnnualStatement([],data.config.dreAnnualLayout).map(row=>row.label));
  expect(await table.evaluate(element=>element.scrollWidth<=element.parentElement.clientWidth+1)).toBe(true);
  await mirror.getByText("Conferência do extrato e do fechamento",{exact:true}).click();
  await expect(mirror.locator(".dre-bank-audit")).toContainText("Revisor de teste");
  await expect(mirror.locator(".dre-bank-audit")).toContainText("R$ 500,00");
  await expect(mirror.locator(".dre-bank-audit")).toContainText("1 movimento sem conta vinculada");
  await expect(mirror.locator(".dre-bank-audit")).not.toContainText("-R$ 0,00");
  await mirror.locator(".dre-bank-audit").screenshot({path:testInfo.outputPath("conferencia-dre.png")});
  await mirror.getByRole("button",{name:"Locações profissionais, Jan: R$ 1.000,00"}).click();
  await expect(mirror.getByRole("dialog").getByRole("heading",{name:/^Locações profissionais · Jan/})).toBeVisible();
  await mirror.getByRole("dialog").locator(".dre-memorial__entry > summary").filter({hasText:"Aluguel de teste"}).click();
  await expect(mirror.getByRole("dialog")).toContainText("Referência pix-locacao");
  await mirror.getByRole("button",{name:"Fechar",exact:true}).click();
  await mirror.getByRole("button",{name:"Reabrir para revisão"}).click();
  await mirror.getByLabel("Motivo da revisão").fill("Conferir a nota original da locação.");
  const password=mirror.getByLabel("Senha da sua conta do Financeiro");
  await password.fill("wrong-fixture");
  await mirror.getByRole("button",{name:"Confirmar reabertura"}).click();
  await expect(mirror.getByRole("alert")).toContainText("Senha da conta do Financeiro não confirmada.");
  await expect(password).toHaveValue("");
  await password.fill("finance-only-fixture");
  await mirror.getByRole("button",{name:"Confirmar reabertura"}).click();
  const revisions=mirror.getByRole("region",{name:"Revisões do fechamento"});
  await expect(revisions).toContainText("Reaberto por Financeiro QA");
  await expect(revisions).toContainText("Conferir a nota original da locação.");
  await expect(revisions).toContainText("Aguardando novo fechamento.");
  await expect(mirror.getByRole("button",{name:"Reabrir para revisão"})).toHaveCount(0);
  await revisions.screenshot({path:testInfo.outputPath("revisao-fechamento.png")});
  await mirror.getByRole("combobox",{name:"Mês",exact:true}).selectOption("1");
  await expect(mirror.getByRole("button",{name:"Locações profissionais, Fev: R$ 0,00"})).toBeVisible();
  await mirror.screenshot({path:testInfo.outputPath("espelho-dre.png")});
  expect(saves).toBe(2);
  expect(errors).toEqual([]);
});
