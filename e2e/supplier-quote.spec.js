import {test,expect} from "@playwright/test";
import {selectWorkspaceArea} from './helpers/workspace-navigation.js';
import {quoteLinkKey,issueQuoteLink,verifyQuoteLink,quoteLinkAccess,publicQuoteView} from "../server/supplier-quote-link.js";
import {storeSupplierResponse} from "../src/domains/compras/supplier-quote-response.js";
import {applyOperationalCommand} from "../src/domains/sync/operational-commands.js";
const user={id:"buyer",nome:"Compras QA",email:"buyer@local.test",role:"admin",active:true};
const fixture=()=>({usuarios:[user],config:{paymentHolidays:[]},employees:[],attendance:{},obras:[{id:"o",name:"Obra QA",status:"active"}],materiais:[{id:"m",descricao:"Cimento QA",unidade:"UN",ativo:true}],fornecedores:[{id:"f",nome:"Fornecedor QA",ativo:true},{id:"competitor",nome:"Concorrente QA",ativo:true}],cotacoes:[{id:"q",numero:"COT-PORTAL",obraId:"o",materialId:"m",qtd:2,unidadeRef:"UN",status:"aberta",data:"2026-10-30",version:1,propostas:[{id:"p",fornecedorId:"f",precoUnit:10},{id:"c",fornecedorId:"competitor",precoUnit:999}]}],pedidos:[],notasFiscais:[],solicitacoesCompra:[],transacoes:[]});
for(const width of [390,1440])test(`portal do fornecedor e revisão por Compras em ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});let data=fixture();const errors=[],commands=[];page.on("pageerror",e=>errors.push(e.message));
 let attempts=0,finishFirstRequest;
 const firstRequest=new Promise(resolve=>{finishFirstRequest=resolve;});
 const key=quoteLinkKey({PEDIDO_ACEITE_SECRET:"test".repeat(10)}),token=issueQuoteLink({key,quote:data.cotacoes[0],proposalId:"p",company:"qa"}).token;
 await page.route("**/api/**",async route=>{const b=route.request().postDataJSON()||{};
  if(b.action==="profiles")return route.fulfill({json:{usuarios:[user],precisaSetup:false}});
  if(b.action==="cotacao-fornecedor-link")return route.fulfill({json:{ok:true,...issueQuoteLink({key,quote:data.cotacoes[0],proposalId:b.proposalId,company:"qa"})}});
  if(String(b.action||"").startsWith("cotacao-fornecedor-")){
   const claims=verifyQuoteLink({key,token:b.token,company:"qa"}),access=claims&&quoteLinkAccess(data,claims);if(!access)return route.fulfill({status:404,json:{error:"Link inválido"}});
   if(b.action==="cotacao-fornecedor-ver")return route.fulfill({json:{ok:true,cotacao:publicQuoteView(data,access)}});
   if(++attempts===1){
    await firstRequest;
    return route.fulfill({status:503,json:{error:"Tente novamente."}});
   }
   const result=storeSupplierResponse(data,{quoteId:claims.q,proposalId:claims.p,responseId:access.responseId,scope:access.scope,body:b});if(result.ok)data=result.data;return route.fulfill({status:result.ok?200:409,json:result.ok?{ok:true}:{error:result.reason}});
  }
  if(b.action==="operational-command"){commands.push(b.command);const result=applyOperationalCommand(data,b.command);if(result.ok)data=result.data;return route.fulfill({json:{...result,updatedAt:new Date().toISOString()}})}
  return route.fulfill({json:{ok:true,items:[],bases:[],accessToken:"qa",refreshToken:"qa",usuario:user,data,updatedAt:new Date().toISOString()}});
 });
 await page.goto(`/responder-cotacao#${token}`);await expect(page.getByRole("heading",{name:"Responder cotação",exact:true})).toBeVisible();await expect(page.locator("main")).not.toContainText("Concorrente QA");
 await page.getByLabel("Nome do responsável").fill("Vendedor QA");await page.getByLabel(/Cimento QA/).fill("12");
 for(const label of ["Frete (R$)","Desconto (R$)","Impostos adicionais (R$)","Outras despesas (R$)"])await page.getByLabel(label).fill("0");
 await page.getByLabel("Prazo de entrega em dias").fill("3");await page.getByLabel("Condições de pagamento").fill("30 dias");
 const notes=page.getByLabel('Observações',{exact:true}).and(page.locator('textarea'));
 await expect(notes).toHaveAttribute('data-mrc-control','true');
 await notes.fill('Observação em duas linhas.\nConfira a condição de entrega.');
 await page.getByRole("button",{name:"Adicionar link de anexo",exact:true}).click();await page.getByLabel("Nome do anexo 1").fill("Proposta QA");await page.getByLabel("Link HTTPS do anexo 1").fill("https://example.test/proposta.pdf");
 await page.screenshot({path:`artifacts/compras/portal-fornecedor-${width}.png`,fullPage:true});
 const submit=page.getByRole("button",{name:"Enviar proposta para revisão",exact:true});
 await submit.click({noWaitAfter:true});
 const sending=page.getByRole('button',{name:'Enviando…',exact:true});
 try {
  await expect(sending).toHaveAttribute('aria-busy','true');
  await expect(sending).toBeDisabled();
 } finally {
  finishFirstRequest();
 }
 const error=page.getByRole('alert');
 await expect(error).toHaveText('Tente novamente.');
 await expect(error).toBeInViewport();
 await expect(notes).toHaveValue('Observação em duas linhas.\nConfira a condição de entrega.');
 await page.screenshot({path:test.info().outputPath('cotacao-erro.png'),fullPage:true});
 await submit.click();await expect(page.getByRole("heading",{name:"Resposta recebida"})).toBeVisible();expect(data.pedidos).toHaveLength(0);expect(data.cotacoes[0].propostas[0].precoUnit).toBe(10);
 await page.goto("/");await page.locator("#login-email").fill(user.email);await page.locator("#login-senha").fill("isolated");await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
 if(width<1100)await page.getByRole("button",{name:"Abrir Compras e suprimentos · Compras",exact:true}).click();else {await page.locator(".arcd-sidebar .nav-grp-hd").filter({hasText:/Compras/}).click();await page.locator(".arcd-sidebar .nav-item").filter({hasText:/^Compras$/}).click();}
 await selectWorkspaceArea(page,'Fluxo de compras','Cotar');
 await page.getByRole('button',{name:'Abrir cotação COT-PORTAL',exact:true}).click();
 await expect(page.getByRole("heading",{name:"Fornecedor QA · Aguardando revisão"})).toBeVisible();await expect(page.getByText("Total ofertado:")).toContainText("24,00");await expect(page.getByRole("button",{name:"Aceitar resposta no mapa"})).toBeDisabled();
 await page.getByLabel("Motivo da revisão · Fornecedor QA").fill("Conferidos preços e condições");await page.getByRole("button",{name:"Aceitar resposta no mapa",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Fornecedor QA · Aceita por Compras"})).toBeVisible();expect(data.pedidos).toHaveLength(0);expect(data.cotacoes[0].propostas[0].precoUnit).toBe(12);expect(commands).toHaveLength(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:`artifacts/compras/portal-revisao-${width}.png`,fullPage:true});expect(errors).toEqual([]);
});

// CMP-VOBI RF04: em branco aguarda o fornecedor; zero é item que ele não fornece.
for(const [width,theme] of [[390,"noite"],[1440,"marcell"]])test(`portal: item em branco e item zerado chegam distintos ao mapa em ${width}px · ${theme}`,async({page})=>{
 await page.setViewportSize({width,height:width===390?844:900});await page.addInitScript(value=>localStorage.setItem("arcd-theme",value),theme);
 let data=fixture();const errors=[];page.on("pageerror",e=>errors.push(e.message));
 data.materiais=["Cimento QA","Areia QA","Brita QA"].map((descricao,k)=>({id:`m${k}`,descricao,unidade:"UN",ativo:true}));
 data.cotacoes=[{id:"q",numero:"COT-PORTAL",obraId:"o",status:"aberta",data:"2026-10-30",version:1,itens:[0,1,2].map(k=>({id:`i${k}`,materialId:`m${k}`,qtd:2,unidadeRef:"UN"})),
  propostas:[{id:"p",fornecedorId:"f",precos:{}},{id:"c",fornecedorId:"competitor",precos:{i0:99,i1:99,i2:99}}]}];
 const key=quoteLinkKey({PEDIDO_ACEITE_SECRET:"test".repeat(10)}),token=issueQuoteLink({key,quote:data.cotacoes[0],proposalId:"p",company:"qa"}).token;
 await page.route("**/api/**",async route=>{const b=route.request().postDataJSON()||{};
  if(b.action==="profiles")return route.fulfill({json:{usuarios:[user],precisaSetup:false}});
  if(String(b.action||"").startsWith("cotacao-fornecedor-")){
   const claims=verifyQuoteLink({key,token:b.token,company:"qa"}),access=claims&&quoteLinkAccess(data,claims);if(!access)return route.fulfill({status:404,json:{error:"Link inválido"}});
   if(b.action==="cotacao-fornecedor-ver")return route.fulfill({json:{ok:true,cotacao:publicQuoteView(data,access)}});
   const result=storeSupplierResponse(data,{quoteId:claims.q,proposalId:claims.p,responseId:access.responseId,scope:access.scope,body:b});if(result.ok)data=result.data;return route.fulfill({status:result.ok?200:409,json:result.ok?{ok:true}:{error:result.reason}});
  }
  if(b.action==="operational-command"){const result=applyOperationalCommand(data,b.command);if(result.ok)data=result.data;return route.fulfill({json:{...result,updatedAt:new Date().toISOString()}})}
  return route.fulfill({json:{ok:true,items:[],bases:[],accessToken:"qa",refreshToken:"qa",usuario:user,data,updatedAt:new Date().toISOString()}});
 });
 await page.goto(`/responder-cotacao#${token}`);
 await page.getByLabel("Nome do responsável").fill("Vendedor QA");await page.getByLabel(/Cimento QA/).fill("12");await page.getByLabel(/Areia QA/).fill("0");
 await expect(page.getByText("Zero: você não fornece este item.")).toBeVisible();await expect(page.getByText(/1 item em branco será enviado/)).toBeVisible();
 for(const label of ["Frete (R$)","Desconto (R$)","Impostos adicionais (R$)","Outras despesas (R$)"])await page.getByLabel(label).fill("0");
 await page.getByLabel("Prazo de entrega em dias").fill("3");await page.getByLabel("Condições de pagamento").fill("30 dias");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:`artifacts/cmp-vobi/portal-em-branco-${width}-${theme}.png`,fullPage:true});
 await page.getByRole("button",{name:"Enviar proposta para revisão",exact:true}).click();await expect(page.getByRole("heading",{name:"Resposta recebida"})).toBeVisible();
 expect(data.cotacoes[0].respostasFornecedor[0].offer.precos).toEqual({i0:12,i1:0});
 await page.goto("/");await page.locator("#login-email").fill(user.email);await page.locator("#login-senha").fill("isolated");await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
 if(width<1100)await page.getByRole("button",{name:"Abrir Compras e suprimentos · Compras",exact:true}).click();else {await page.locator(".arcd-sidebar .nav-grp-hd").filter({hasText:/Compras/}).click();await page.locator(".arcd-sidebar .nav-item").filter({hasText:/^Compras$/}).click();}
 await selectWorkspaceArea(page,'Fluxo de compras','Cotar');
 await page.getByRole('button',{name:'Abrir cotação COT-PORTAL',exact:true}).click();
 const resposta=page.getByRole("article").filter({has:page.getByRole("heading",{name:"Fornecedor QA · Aguardando revisão"})});
 await expect(resposta.getByRole("listitem").filter({hasText:"Cimento QA"})).toContainText("12,00");
 await resposta.scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/cmp-vobi/portal-revisao-em-branco-${width}-${theme}.png`});
 // Quem revisa precisa distinguir "a informar" de "não fornece"; nenhum dos dois é preço de R$ 0,00.
 await expect(resposta.getByRole("listitem").filter({hasText:"Brita QA"})).toContainText("Preço a informar");
 await expect(resposta.getByRole("listitem").filter({hasText:"Areia QA"})).toContainText("Não fornece este item");
 await page.getByLabel("Motivo da revisão · Fornecedor QA").fill("Conferida");await page.getByRole("button",{name:"Aceitar resposta no mapa",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Fornecedor QA · Aceita por Compras"})).toBeVisible();
 const [quote]=data.cotacoes,proposta=quote.propostas.find(p=>p.id==="p");
 expect(quote.indisponiveis).toMatchObject({p:{i1:{origem:"fornecedor"}}});expect(Object.keys(quote.indisponiveis.p)).toEqual(["i1"]);
 expect(proposta.precos.i0).toBe(12);expect(Number(proposta.precos.i1||0)+Number(proposta.precos.i2||0)).toBe(0);
 await page.getByRole("button",{name:/^Abrir mapa completo · /}).click();
 const mapa=page.getByRole("dialog",{name:"Mapa da cotação COT-PORTAL"}),celula=nome=>mapa.locator(".quote-matrix tbody tr").filter({hasText:nome}).locator("td").first();
 await expect(celula("Areia QA")).toContainText("Informado pelo fornecedor");await expect(celula("Brita QA")).toContainText("Sem preço");await expect(celula("Brita QA")).not.toContainText("Indisponível");
 expect(data.pedidos).toHaveLength(0);expect(errors).toEqual([]);
});
