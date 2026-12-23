import {expect,test} from "@playwright/test";
import {readFileSync} from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import {buildDreCashManagement} from "../src/domains/conciliacao/cash-allocations.js";
import {applyReconciliationCommand} from "../server/reconciliation-command.js";
const profile={id:"qa-dre",nome:"Financeiro QA",email:"dre@arcd.test",role:"admin",active:true};
async function enter(page,{failFirst=false,prepare,workView=false}={}){
  let state={usuarios:[profile],obras:[{id:"work",name:"Obra QA",status:"active",contractType:"fixed_labor"}],employees:[],attendance:{},config:{paymentHolidays:[]},
    transacoes:[{id:"bank",valor:100,status:"pendente",descricao:"Crédito real do teste isolado",data:"2026-10-20"},{id:"mt7l9lt5xrta",valor:7160,status:"pendente",descricao:"Aporte a conferir",data:"2026-07-21"}],
    caixaObra:[{id:"fund",obraId:"work",tipo:"aporte",valor:150,data:"2026-10-20",descricao:"Aporte de teste isolado"}],
    outrasDesp:[{id:"paid",obraId:"work",pago:true,valor:20,data:"2026-10-20",dataPagamento:"2026-10-20"}],payments:[],notasFiscais:[],reconciliationLinks:[],pedidos:[],pagsTerceiros:[],medicoes:[],pagamentosFolha:[]};
  prepare?.(state);
  const protectedBefore=JSON.stringify([state.caixaObra,state.outrasDesp,state.payments,state.notasFiscais,state.pagamentosFolha]);
  let fail=failFirst;const commands=[];
  await page.route("**/api/**",route=>route.fulfill({json:{ok:true,bases:[],items:[]}}));
  await page.route("**/api/data",async route=>{
    const body=route.request().postDataJSON()||{};
    if(body.action==="profiles")return route.fulfill({json:{usuarios:[profile],precisaSetup:false}});
    if(body.action==="financial-management-report")return route.fulfill({json:{ok:true,...buildDreCashManagement(state)}});
    if(body.action==="reconciliation-command"){
      commands.push(body.command);
      if(fail){fail=false;return route.fulfill({status:409,json:{ok:false,error:"Falha isolada de validação. Tente novamente."}});}
      const result=applyReconciliationCommand(state,body.command,profile);
      if(result.resumo.ok)state=result.data;
      return route.fulfill({json:{ok:result.resumo.ok,data:state,updatedAt:new Date().toISOString(),error:result.resumo.motivo}});
    }
    if(["financial-dre-report","financial-company-dre-report"].includes(body.action))return route.fulfill({json:{ok:true,current:null,history:[]}});
    return route.fulfill({json:{ok:true,accessToken:"isolated-access",refreshToken:"isolated-refresh",usuario:profile,data:state,updatedAt:"2026-10-23T12:00:00Z"}});
  });
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/");await page.locator("#login-email").fill(profile.email);await page.locator("#login-senha").fill("senha-isolada");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  if(page.viewportSize().width<1100){
    await page.getByRole("button",{name:"Abrir Visão gerencial · Gestão",exact:true}).click();
    await page.getByRole('combobox',{name:'Telas de Visão gerencial',exact:true}).selectOption('dre');
  }else{
    const sidebar=page.locator(".arcd-sidebar"),group=sidebar.locator(".nav-grp-hd").filter({hasText:/^Visão gerencial/});
    const body=group.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
    await expect(group).toBeVisible();
    if(!await body.isVisible())await group.click();
    await body.locator(".nav-item").filter({hasText:/^DRE obras$/}).click();
  }
  if(workView){
    if(page.viewportSize().width<1100)await page.getByLabel("Visão do DRE",{exact:true}).selectOption("obra");
    else await page.getByRole("button",{name:/^Por obra(?: |$)/}).click();
    await page.getByLabel("Obra em análise",{exact:true}).selectOption("work");
  }
  await page.getByRole("button",{name:/Conciliação integrada ao DRE/}).press("Enter");
  await expect(page.getByText("Pendente de composição",{exact:false})).toBeVisible();
  return {commands,errors,state:()=>state,protectedBefore};
}
test("associação parcial, falha, retentativa e desfazer preservam pagamentos",async({page},testInfo)=>{
  const app=await enter(page,{failFirst:true});
  await page.getByLabel("1. Movimento bancário").selectOption("bank");
  await page.getByLabel("2. Registro existente no DRE").selectOption("caixa_obra:fund:cash_in");
  await page.getByLabel("3. Valor a vincular (R$)").fill("60");
  await page.getByRole("button",{name:"Confirmar vínculo",exact:true}).click();
  await expect(page.getByRole("alert")).toContainText("Falha isolada");
  await page.getByRole("button",{name:"Confirmar vínculo",exact:true}).click();
  await expect(page.getByText("Salvo. Pagamentos e valores do DRE preservados.",{exact:true})).toBeVisible();
  expect(app.commands[0].idempotencyKey).toBe(app.commands[1].idempotencyKey);
  expect(app.state().transacoes.find(item=>item.id==="bank")).toMatchObject({status:"parcial",saldoNaoVinculado:40});
  expect(app.state().transacoes.find(item=>item.id==="mt7l9lt5xrta").status).toBe("pendente");
  const noOverflow=await page.locator(".dre-reconciliation").evaluate(element=>element.scrollWidth<=element.clientWidth+1);
  expect(noOverflow).toBe(true);
  await page.locator(".dre-reconciliation").screenshot({path:testInfo.outputPath("dre-reconciliation.png")});
  await page.getByRole("button",{name:"Desfazer vínculo",exact:true}).click();
  await page.getByLabel("Motivo para desfazer").fill("Composição não confirmada");
  await page.getByRole("button",{name:"Confirmar remoção do vínculo"}).click();
  await expect(page.getByRole("button",{name:"Desfazer vínculo",exact:true})).toHaveCount(0);
  expect(app.state().transacoes.find(item=>item.id==="bank").status).toBe("pendente");
  const state=app.state();
  expect(JSON.stringify([state.caixaObra,state.outrasDesp,state.payments,state.notasFiscais,state.pagamentosFolha])).toBe(app.protectedBefore);
  expect(app.errors).toEqual([]);
});

for(const [width,theme] of [[390,"marcell"],[390,"noite"],[1440,"marcell"],[1440,"noite"]]){
  test(`B2-04 consulta NF-e e Pix no DRE da obra em ${width}px · ${theme}`,async({page},info)=>{
    await page.setViewportSize({width,height:width===390?844:900});
    await page.addInitScript(value=>localStorage.setItem("arcd-theme",value),theme);
    const file=process.env.ARCD_PURCHASE_DOSSIER_SNAPSHOT;
    const original=file?JSON.parse(readFileSync(file,"utf8")).data.pedidos.find(order=>order.numero==="OC01865"):null;
    if(file)expect(original?.itens).toHaveLength(47);
    const pix="E12345678202608131500AbCdEf12345";
    const app=await enter(page,{workView:true,prepare:state=>{
      state.obras[0].name="B2-04";
      state.obras.push({id:"outside",name:"Outra obra de teste",status:"active"});
      state.transacoes.push({id:"foreign-bank",obraId:"outside",descricao:"Apenas da outra obra",data:"2026-10-20",valor:100,status:"pendente"});
      state.movEstoque=[];
      state.pedidos=[{id:"b204-oc",obraId:"work",numero:"OC01865",status:"enviado",data:"2026-08-13",origemPagamento:"cliente_direto",
        itens:Array.from({length:47},(_,i)=>({id:`item-${i}`,qtd:original?.itens[i].qtd??1,qtdRecebida:original?.itens[i].qtdRecebida??0})),
        pagamentos:[{id:"client-payment",data:"2026-08-13",valor:original?.pagamentos[0].valor??6854.35,status:"ativo",origem:"cliente_direto",e2eId:pix}]}];
    }});
    const lookup=page.getByRole("region",{name:"Conferência por NF-e e Pix"});
    await expect(lookup).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
    await lookup.getByLabel("Chave da NF-e").fill("29260812345678000199550010000000011000000018");
    await lookup.getByLabel("ID do Pix").fill(pix);
    await expect(lookup.getByText("Chave ausente das notas disponíveis.")).toBeVisible();
    await expect(lookup.getByText(/Pagamento direto do cliente já registrado nesta obra/)).toBeVisible();
    await expect(lookup.getByRole("button",{name:"Selecionar esse movimento"})).toHaveCount(0);
    await expect(page.getByLabel("1. Movimento bancário")).not.toContainText("Apenas da outra obra");
    await expect(page.getByRole("button",{name:"Confirmar vínculo",exact:true})).toBeDisabled();
    expect(await lookup.evaluate(element=>element.scrollWidth<=element.clientWidth+1)).toBe(true);
    expect((await new AxeBuilder({page}).include(".dre-reconciliation__identifiers").analyze()).violations).toEqual([]);
    await lookup.getByLabel("ID do Pix").blur();
    await lookup.evaluate(element=>element.scrollIntoView({block:"center"}));
    await expect(lookup.getByText(/Pagamento direto do cliente já registrado nesta obra/)).toBeInViewport({ratio:1});
    await lookup.screenshot({path:info.outputPath("dre-b204-identificadores.png"),animations:"disabled"});
    expect(app.commands).toEqual([]);
    expect(app.state().pedidos[0].pagamentos).toHaveLength(1);
    expect(app.state().pedidos[0].itens.every(line=>!line.qtdRecebida)).toBe(true);
    expect(app.state().movEstoque).toHaveLength(0);
    expect(app.errors).toEqual([]);
  });
}
