import { expect, test } from "./helpers/workflow-test.js";
import {samplePdf} from './helpers/sample-pdf.js';
import { applyOperationalCommand, OPERATIONAL_COMMAND } from "../src/domains/sync/operational-commands.js";
import {codigoDeCotacao} from "../src/domains/compras/workspace.js";
import {quoteResponseScope,storeSupplierResponse} from "../src/domains/compras/supplier-quote-response.js";
import {baseSc0002,comandoSc0002,COTACAO_ID,cotacaoSc0002,fornecedorId,marcarIndisponiveis,NOMES_FORNECEDORES,pedidoPlacaAcm,precoCaso,
  SC_0002_NUMERO,SC_0002_TITULO,TOTAL_FORNECEDORES,TOTAL_ITENS,totalDoPedido,ULTIMO_MATERIAL} from "../src/domains/compras/test-fixtures/sc-0002-31x5.js";
import {readFileSync} from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import ExcelJS from "exceljs";
import {openFinanceModule,selectFinanceArea} from '../scripts/finance-browser-navigation.mjs';
import {buildWorkDreCostEvidence} from '../server/work-dre-cost-evidence.js';
import {buildRequestedDreProjectionRows} from '../server/dre-projection.js';

const PROFILE={id:"qa-admin",nome:"Administrador QA",email:"qa-admin@arcd.test",role:"admin",active:true};
const item=(id,materialId,qtd=10,precoUnit=25,qtdRecebida=0)=>({id,materialId,qtd,precoUnit,qtdRecebida,unidadeRef:"UN",unidadeCompra:"UN",fatorConversao:1,orcNivel1Id:"foundation"});
const fixture=()=>({
  usuarios:[PROFILE],obras:[{id:"a",name:"Residencial Alameda",status:"active"},{id:"b",name:"Residencial Horizonte",status:"active"}],
  materiais:[{id:"cement",codigo:"MAT-1",descricao:"CIMENTO CP II",unidade:"UN",ativo:true},{id:"steel",codigo:"MAT-2",descricao:"AÇO CA 50",unidade:"KG",ativo:true}],
  fornecedores:[{id:"central",nome:"Depósito Central",ativo:true},{id:"norte",nome:"Materiais Norte",ativo:true}],
  solicitacoesCompra:[{id:"req",numero:"SC-001",obraId:"a",status:"enviada",necessidade:"2026-10-22",criadoEm:"2026-10-20T12:00:00Z",solicitanteId:PROFILE.id,solicitanteNome:PROFILE.nome,
    prioridade:"normal",itens:[{id:"ri",materialId:"cement",descricaoRef:"CIMENTO CP II",unidadeRef:"UN",unidadeCompra:"UN",fatorConversao:1,quantidade:10,fonteRef:"PRÓPRIO",codigoRef:"MAT-1",orcNivel1Id:"foundation"}]},
    {id:"req-approval",numero:"SC-002",obraId:"a",status:"enviada",necessidade:"2026-10-27",solicitanteNome:"Engenharia QA",aprovacaoInstanciaId:"apr",itens:[{id:"ra",descricaoRef:"Areia média",unidadeRef:"M3",quantidade:5}]}],
  instanciasAprovacao:[{id:"apr",status:"bloqueada",resultadosEtapas:[]}],
  cotacoes:[{id:"quote",numero:"COT-001",obraId:"a",status:"aberta",data:"2026-10-20",materialId:"cement",qtd:10,unidadeRef:"UN",unidadeCompra:"UN",fatorConversao:1,propostas:[{id:"p1",fornecedorId:"central",precoUnit:25,prazoDias:2},{id:"p2",fornecedorId:"norte",precoUnit:30,prazoDias:3}]}],
  pedidos:[{id:"delivery",numero:"PC-001",obraId:"a",fornecedorId:"central",status:"enviado",data:"2026-10-20",previsao:"2026-10-24",origemPagamento:"empresa",pagamentos:[],itens:[item("di","cement")]},
    {id:"draft",numero:"PC-002",obraId:"a",fornecedorId:"norte",status:"rascunho",data:"2026-10-20",previsao:"2026-10-26",origemPagamento:"empresa",pagamentos:[],itens:[item("draft-i","cement",5)]},
    {id:"other",numero:"PC-003",obraId:"b",fornecedorId:"central",status:"enviado",data:"2026-10-20",previsao:"2026-10-21",origemPagamento:"cliente_direto",pagamentos:[{id:"pg",data:"2026-10-20",valor:75,origem:"cliente_direto",conciliado:true}],itens:[item("oi","cement",3)]}],
  orcamentos:[{id:"budget",obraId:"a",nome:"Orçamento de teste",versionStatus:"rascunho",status:"rascunho",etapas:[{id:"foundation",nome:"FUNDAÇÕES",parentId:""}],itens:[]}],
  budgetBaselines:[],movEstoque:[],employees:[],attendance:{},attendanceLocks:{},unlockRequests:[],dailyCheckDate:"",changeLog:[],
  medicoes:[],pagsTerceiros:[],transacoes:[],caixaObra:[],notasFiscais:[],config:{paymentHolidays:[]},
});

async function openPurchases(page){
  const shell=page.locator(".arcd-app-shell");
  await expect(shell).toBeVisible({timeout:15000});
  // A recarga restaura Compras. Não procurar um item de navegação de uma
  // seção já aberta (nem desfazer o contexto que o teste quer conferir).
  if(await shell.getAttribute("data-tab")==="cmp"){
    await expect(page.locator(".compras-view .workspace-heading")).toBeVisible({timeout:15000});
    return;
  }
  if(page.viewportSize().width<1100){
    await page.getByRole("button",{name:"Abrir Compras e suprimentos · Compras",exact:true}).click();
  }else{
    const sidebar=page.locator(".arcd-sidebar");
    const group=sidebar.locator(".nav-grp-hd").filter({hasText:/^Compras/});
    const body=group.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
    if(!await body.isVisible())await group.click();
    await body.locator(".nav-item").filter({hasText:/^Compras$/}).click();
  }
  await expect(page.locator(".compras-view .workspace-heading")).toBeVisible({timeout:15000});
}

async function enter(page,{role="admin",workId,failFirstRequest=false,loseRequestReply=false,loseQuoteReply=false,losePaymentReply=false,loseProofReply=false,initialTab="cmp",prepare=null,costEvidence,companyDre}={}) {
  let state=fixture();state.usuarios=[{...PROFILE,role,...(workId&&{obraId:workId})}];prepare?.(state);
  let fail=failFirstRequest;const commands=[];
  let lostCommand;
  if(initialTab!=="cmp")await page.addInitScript(({id,tab})=>sessionStorage.setItem(`arcd-section:${id}`,tab),{id:PROFILE.id,tab:initialTab});
  await page.clock.setFixedTime(new Date("2026-10-23T12:00:00-03:00"));
  await page.route("**/api/**",route=>route.fulfill({json:{ok:true,bases:[],items:[],components:[],presencas:[],reply:""}}));
  await page.route("**/api/data",async route=>{
    const body=route.request().postDataJSON()||{};
    if(body.action==="profiles")return route.fulfill({json:{usuarios:state.usuarios,precisaSetup:false}});
    if(body.action==="auth-refresh")return route.fulfill({json:{accessToken:"qa-access",refreshToken:"qa-refresh"}});
    if(body.action==="financial-work-cost-evidence"&&costEvidence)return costEvidence(body,route,state);
    if(body.action==="financial-company-dre-report"&&companyDre)return route.fulfill({json:companyDre});
    if(body.action==="cotacao-fornecedor-link")return route.fulfill({json:{ok:true,token:"isolated-quotation-link",expiraEm:"2026-10-30T15:00:00.000Z"}});
    if(body.action==="operational-command"){
      commands.push(body.command);
      await new Promise(resolve=>setTimeout(resolve,150));
      if(fail&&body.command.type===OPERATIONAL_COMMAND.PURCHASE_REQUEST_SAVED){fail=false;return route.fulfill({json:{ok:false,reason:"Falha simulada: tente novamente."}});}
      if(lostCommand&&lostCommand.idempotencyKey===body.command.idempotencyKey){
        expect(body.command).toEqual(lostCommand);
        return route.fulfill({json:{ok:true,idempotent:true,data:state,updatedAt:"2026-10-23T15:00:00Z"}});
      }
      const result=applyOperationalCommand(state,body.command);
      if(result.ok)state=result.data;
      if(!lostCommand&&result.ok&&(loseRequestReply&&body.command.type===OPERATIONAL_COMMAND.PURCHASE_REQUEST_SAVED||
        loseQuoteReply&&body.command.type===OPERATIONAL_COMMAND.QUOTE_MAP_DECIDED||losePaymentReply&&[OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED,OPERATIONAL_COMMAND.COMPLETED_PURCHASE_RECORDED].includes(body.command.type)||
        loseProofReply&&body.command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED)){
        lostCommand=body.command;return route.abort();
      }
      return route.fulfill({json:{...result,updatedAt:"2026-10-23T15:00:00Z"}});
    }
    return route.fulfill({json:{ok:true,accessToken:"qa-access",refreshToken:"qa-refresh",usuario:state.usuarios[0],data:state,updatedAt:"2026-10-23T12:00:00Z"}});
  });
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/",{waitUntil:"domcontentloaded"});await page.locator("#login-email").fill(PROFILE.email);await page.locator("#login-senha").fill("senha-isolada");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  if(initialTab==="cmp")await openPurchases(page);
  else await expect(page.locator(".arcd-app-shell")).toHaveAttribute("data-tab",initialTab);
  return {state:()=>state,commands,errors};
}
const navigate=async(page,name)=>{
  const selector=page.getByRole("combobox",{name:"Fluxo de compras",exact:true});
  if(await selector.isVisible()){
    const option=selector.getByRole("option").filter({hasText:new RegExp(`^${name}`)}).first();
    await selector.selectOption(await option.getAttribute("value"));
  }else await page.getByRole("navigation",{name:"Fluxo de compras"}).getByRole("button",{name:new RegExp(`^${name}`)}).click();
};
// A obra de Compras é escolhida no topo (Obra em foco); a nota Escopo, na barra de comandos, diz qual vale.
const topo=page=>page.getByTestId("work-context-stamp").locator("select");
const selectWork=page=>topo(page).selectOption("a");
// Itens e ações de SC e PC só existem no detalhe (RF02): a lista mostra uma linha por documento.
const abrirDocumento=async(page,artigo,codigo)=>{
  if(!await artigo.isVisible())await page.getByRole("button",{name:new RegExp(` · ${codigo} Ver detalhes$`)}).click();
  await expect(artigo).toBeVisible();
  return artigo;
};
const abrirPedido=(page,numero)=>abrirDocumento(page,page.getByRole("article",{name:`Pedido ${numero}`,exact:true}),numero);
const abrirSolicitacao=(page,numero)=>abrirDocumento(page,page.getByRole("article",{name:`Solicitação ${numero}`,exact:true}),numero);
const linhaDoPedido=(page,numero)=>page.locator('[data-record^="pedidos:"]').filter({has:page.getByRole("button",{name:new RegExp(` · ${numero} Ver detalhes$`)})});
const voltarALista=async page=>{
  await page.getByRole("button",{name:"Voltar à lista",exact:true}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
};
const precosDaMatriz=dialog=>dialog.getByRole("spinbutton",{name:/^Unitário \(R\$\) · /});
const abrirCondicoesDaMatriz=dialog=>dialog.getByRole("button",{name:"Subtotal e detalhes",exact:true}).click();

for(const width of [390,1440])for(const theme of ['marcell','noite']){
 test(`Compra já realizada em ${width} · ${theme}`,async({page},info)=>{
  test.setTimeout(90000);
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const purchasing=theme==='noite',retry=width===390;
  const app=await enter(page,{role:purchasing?'compras':'admin',losePaymentReply:retry});
  await navigate(page,'Pedidos');
  const open=page.getByRole('button',{name:'Registrar compra já realizada',exact:true});
  await page.screenshot({path:info.outputPath('pedidos.png')});
  await open.click({timeout:5000});
  const dialog=page.getByRole('dialog',{name:'Registrar compra já realizada'});
  await expect(dialog).toBeVisible({timeout:15000});
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await open.click();
  const field=name=>dialog.getByLabel(name).first();
  await field('Obra da compra').selectOption('a');
  await field('Fornecedor').selectOption('central');
  await field('Data da compra').fill('2026-10-15');
  await field('Material 1').selectOption('cement');
  await field('Quantidade').fill('2');
  await field('Preço unitário').fill('80,25');
  await field('Entrega dos materiais').selectOption('recebido');
  await field('Data da entrega').fill('2026-10-17');
  await field('Número da nota').fill('456');
  await field('Data de emissão').fill('2026-10-16');
  await dialog.getByRole('button',{name:'Usar total dos materiais'}).click();
  await field('Pagamento da compra').selectOption('pago');
  await field('Data do pagamento').fill('2026-10-18');
  await expect(dialog.getByText(/160,50/).first()).toBeVisible();
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('pagamento.png')});
  const scan=await new AxeBuilder({page}).include('[role="dialog"]').analyze();
  expect(scan.violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>v.id)).toEqual([]);
  await dialog.getByRole('button',{name:'Confirmar compra'}).click();
  if(retry)await dialog.getByRole('button',{name:'Reenviar registro'}).click();
  await expect(dialog).toBeHidden();
  const order=app.state().pedidos.find(o=>o.compraRealizada);
  expect(order.pagamentos[0].valor).toBe(160.5);
  expect(app.state().movEstoque.filter(m=>m.pedidoId===order.id)).toHaveLength(1);
  expect(app.state().notasFiscais.filter(n=>n.pedidoId===order.id)).toHaveLength(purchasing?0:1);
  expect(app.errors).toEqual([]);
 });
}

// Como na Vobi, a divisão nasce na solicitação e o pedido gerado a herda.
for(const width of [390,1440])for(const theme of ['marcell','noite']){
 test(`Solicitação dividida entre etapas segue para o pedido em ${width} · ${theme}`,async({page},info)=>{
  test.setTimeout(90000);
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const app=await enter(page,{prepare:state=>{state.solicitacoesCompra=[];state.orcamentos[0].etapas.push({id:"structure",nome:"ESTRUTURA",parentId:""},{id:"roof",nome:"COBERTURA",parentId:""});}});
  await selectWork(page);
  await page.getByRole('button',{name:'Nova solicitação',exact:true}).click();
  const form=page.getByRole('dialog',{name:'Solicitar materiais para Compras'});
  await form.getByLabel('Data necessária na obra *').fill('2026-10-31');
  await form.getByRole('button',{name:'Entrada assistida'}).click();
  await form.getByLabel('Texto do pedido ou print colado').fill('CIMENTO CP II; 10; UN');
  await form.getByRole('button',{name:'Ler texto localmente'}).click();
  await form.getByRole('button',{name:'Usar linhas no rascunho'}).click();
  await form.getByLabel('Etapa principal do orçamento').selectOption('foundation');
  await form.getByRole('button',{name:'Dividir entre etapas'}).click();
  const divisao=form.getByRole('group',{name:'Divisão entre etapas'});
  await expect(divisao.getByLabel('Etapa 2',{exact:true})).toBeFocused();
  await divisao.getByLabel('Etapa 2',{exact:true}).selectOption('structure');
  // Também pode ser preenchido por percentual: 30% de 10 UN = 3 UN.
  await divisao.getByLabel('% 2',{exact:true}).fill('30');
  await expect(divisao.getByLabel('Qtd. 2 (UN)')).toHaveValue('3');
  await expect(divisao.getByText(/FUNDAÇÕES \(principal\): 7 UN \(70%\) · 3 de 10 UN/)).toBeVisible();
  await expect(form.getByText(/duplique o material/)).toHaveCount(0);
  expect(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('solicitacao-divisao.png')});
  const scan=await new AxeBuilder({page}).include('[role="dialog"]').analyze();
  expect(scan.violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>v.id)).toEqual([]);
  await form.getByRole('button',{name:'Formalizar e enviar para Compras'}).click();
  await expect(form).toHaveCount(0);
  const [request]=app.state().solicitacoesCompra;
  expect(request.itens[0]).toMatchObject({orcNivel1Id:'foundation',quantidade:10,rateioEtapas:[{orcNivel1Id:'structure',qtd:3}]});
  // A cotação mostra a mesma divisão que o pedido vai herdar.
  await (await abrirSolicitacao(page,request.numero)).getByRole('button',{name:'Cotar item',exact:true}).click();
  const cotacao=page.getByRole('dialog',{name:'Nova cotação'});
  await expect(cotacao.getByText(/Etapas: FUNDAÇÕES 7 UN \(70%\) · ESTRUTURA 3 UN \(30%\)/)).toBeVisible();
  await cotacao.getByText(/Etapas:/).scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('cotacao-divisao.png')});
  await cotacao.getByRole('button',{name:'Cancelar'}).click();
  const descartar=page.getByRole('button',{name:/Descartar/});
  if(await descartar.isVisible().catch(()=>false))await descartar.click();
  await expect(cotacao).toHaveCount(0);
  await (await abrirSolicitacao(page,request.numero)).getByRole('button',{name:'Gerar pedido',exact:true}).click();
  const pedido=page.getByRole('dialog',{name:'Novo pedido'});
  await expect(pedido.getByRole('group',{name:'Divisão entre etapas'}).getByLabel('Etapa 2',{exact:true})).toHaveValue('structure');
  await expect(pedido.getByText(/FUNDAÇÕES \(principal\): 7 UN \(70%\)/)).toBeVisible();
  await expect(pedido.getByLabel('% 2',{exact:true})).toHaveValue('30');
  expect(app.errors).toEqual([]);
 });
}

// Pedido dividido entre etapas: o mesmo item (ex.: aço da obra toda) fica
// numa linha só; a divisão é salva, reaberta e não muda o total do pedido.
for(const width of [390,1440])for(const theme of ['marcell','noite']){
 test(`Pedido dividido entre etapas em ${width} · ${theme}`,async({page},info)=>{
  test.setTimeout(90000);
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const app=await enter(page,{prepare:state=>state.orcamentos[0].etapas.push({id:"structure",nome:"ESTRUTURA",parentId:""},{id:"roof",nome:"COBERTURA",parentId:""})});
  await navigate(page,'Pedidos');
  const abrir=async()=>{
    await (await abrirPedido(page,'PC-002')).getByRole('button',{name:'Revisar pedido',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:'Pedido PC-002'});
    await expect(dialog).toBeVisible({timeout:15000});
    return dialog;
  };
  let dialog=await abrir();
  await dialog.getByRole('button',{name:'Dividir entre etapas'}).click();
  const divisao=dialog.getByRole('group',{name:'Divisão entre etapas'});
  await divisao.getByLabel('Etapa 2',{exact:true}).selectOption('structure');
  await divisao.getByLabel('Qtd. 2 (UN)').fill('2');
  await divisao.getByRole('button',{name:'Etapa',exact:true}).click();
  await expect(divisao.getByLabel('Etapa 3',{exact:true})).toBeFocused();
  await divisao.getByLabel('Etapa 3',{exact:true}).selectOption('roof');
  await divisao.getByLabel('Qtd. 3 (UN)').fill('1');
  await expect(divisao.getByText(/FUNDAÇÕES \(principal\): 2 UN \(40%\) · 3 de 5 UN/)).toBeVisible();
  await expect(divisao.getByLabel('% 3',{exact:true})).toHaveValue('20');
  // A principal e as etapas já usadas não aparecem de novo; o foco vai para a nova linha.
  await expect(divisao.getByLabel('Etapa 3',{exact:true}).locator('option[value="foundation"],option[value="structure"]')).toHaveCount(0);
  await expect(divisao.getByRole('button',{name:'Remover ESTRUTURA da divisão'})).toBeVisible();
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('divisao-etapas.png')});
  const scan=await new AxeBuilder({page}).include('[role="dialog"]').analyze();
  expect(scan.violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>v.id)).toEqual([]);
  await dialog.getByLabel('Motivo do ajuste *').fill('Aço comprado para várias etapas');
  await dialog.getByRole('button',{name:/Salvar rascunho|Salvar pedido/}).click();
  await expect(dialog).toBeHidden({timeout:15000});
  const saved=app.state().pedidos.find(o=>o.id==='draft').itens[0];
  expect(saved).toMatchObject({orcNivel1Id:'foundation',qtd:5,rateioEtapas:[{orcNivel1Id:'structure',qtd:2},{orcNivel1Id:'roof',qtd:1}]});
  dialog=await abrir();
  const reaberta=dialog.getByRole('group',{name:'Divisão entre etapas'});
  await expect(reaberta.getByLabel('Etapa 2',{exact:true})).toHaveValue('structure');
  await expect(reaberta.getByLabel('Etapa 3',{exact:true})).toHaveValue('roof');
  await expect(reaberta.getByText(/FUNDAÇÕES \(principal\): 2 UN/)).toBeVisible();
  expect(app.errors).toEqual([]);
 });
}

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[768,'noite'],[1440,'marcell'],[1440,'noite']]){
 test(`C9 acompanha a mesma compra até o extrato e o DRE em ${width}px · ${theme}`,async({page},info)=>{
  test.setTimeout(90000);
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  await page.route('https://**/*',route=>route.abort());
  const app=await enter(page,{losePaymentReply:theme==='noite',prepare:state=>{
   state.solicitacoesCompra=[];state.cotacoes=[];state.pedidos=[];
   state.transacoes=[{id:'tx-c9',status:'pendente',data:'2026-11-04',descricao:'Débito C9 do fornecedor',valor:-80}];
   state.notasFiscais=[{id:'nf-b',numero:'NF-OUTRA-OBRA',obraId:'b',status:'aprovada',emissao:'2026-10-20',valorBruto:90}];
  },costEvidence:(body,route,state)=>route.fulfill({json:{ok:true,...buildWorkDreCostEvidence(state,body)}})});
  const scopes=['a','b'].flatMap(scope=>[9,10].map(month=>({scope,year:2026,month})));
  const dre=()=>buildRequestedDreProjectionRows(app.state(),scopes).map(row=>row.payload.totalCustos);
  const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await selectWork(page);
  await page.getByRole('button',{name:'Nova solicitação',exact:true}).click();
  const requestForm=page.getByRole('dialog',{name:'Solicitar materiais para Compras'});
  await requestForm.getByLabel('Data necessária na obra *').fill('2026-10-31');
  await requestForm.getByRole('button',{name:'Entrada assistida'}).click();
  await requestForm.getByLabel('Texto do pedido ou print colado').fill('CIMENTO CP II; 10; UN');
  await requestForm.getByRole('button',{name:'Ler texto localmente'}).click();
  await requestForm.getByRole('button',{name:'Usar linhas no rascunho'}).click();
  await requestForm.getByRole('button',{name:'Formalizar e enviar para Compras'}).click();
  await expect(requestForm).toHaveCount(0);
  const [request]=app.state().solicitacoesCompra;
  expect(dre()).toEqual([0,0,90,0]);
  await (await abrirSolicitacao(page,request.numero)).getByRole('button',{name:'Cotar item',exact:true}).click();
  const quoteForm=page.getByRole('dialog',{name:'Nova cotação'});
  await quoteForm.getByRole('combobox',{name:'Fornecedor 1',exact:true}).selectOption('central');
  await quoteForm.getByRole('combobox',{name:'Fornecedor 2',exact:true}).selectOption('norte');
  await precosDaMatriz(quoteForm).nth(0).fill('20');
  await precosDaMatriz(quoteForm).nth(1).fill('25');
  await abrirCondicoesDaMatriz(quoteForm);
  for(const label of ['Frete (R$)','Desconto (R$)','Impostos adicionais (R$)','Outras despesas (R$)']){
   for(const field of await quoteForm.getByLabel(label,{exact:true}).all())await field.fill('0');
  }
  await quoteForm.getByRole('button',{name:'Salvar cotação',exact:true}).click();
  await expect(quoteForm).toHaveCount(0);
  await voltarALista(page);
  const [quote]=app.state().cotacoes;
  await navigate(page,'Cotar');
  const quoteRow=page.locator(`[id="purchase-record-${quote.id}"]`);
  await quoteRow.getByRole('button',{name:/^Comparar propostas/}).click();
  await quoteRow.getByRole('button',{name:'Decidir e gerar pedidos'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Gerar pedidos',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const [order]=app.state().pedidos;
  expect(order).toMatchObject({obraId:'a',solicitacaoId:request.id,cotacaoId:quote.id});
  await navigate(page,'Receber');
  await page.getByRole('button',{name:`Receber materiais · ${order.numero}`,exact:true}).click();
  const receipt=page.getByRole('dialog');
  await receipt.getByLabel('Chegou agora (UN)').fill('6');
  await receipt.getByRole('button',{name:'Dar entrada no estoque'}).click();
  await expect(receipt).toHaveCount(0);
  expect(app.state().movEstoque).toMatchObject([{pedidoId:order.id,obraId:'a',qtd:6}]);
  expect(dre()).toEqual([0,0,90,0]);
  await openFinanceModule(page);
  await selectFinanceArea(page,'Documentos');
  await page.getByRole('button',{name:'Receber documento fiscal',exact:true}).click();
  const invoice=page.getByRole('dialog');
  if(width<901)await invoice.getByRole('tab',{name:'Dados da nota'}).click();
  await invoice.getByLabel('Obra *',{exact:true}).selectOption('a');
  await invoice.getByLabel('Pedido relacionado').selectOption(order.id);
  await invoice.getByLabel('Número *',{exact:true}).fill('NF-C9-A');
  await invoice.getByLabel('Valor bruto *',{exact:true}).fill('120');
  await invoice.getByLabel('Vencimento',{exact:true}).fill('2026-11-15');
  await invoice.getByRole('button',{name:'Salvar e conferir',exact:true}).click();
  await expect(invoice).toHaveCount(0);
  const note=app.state().notasFiscais.find(item=>item.numero==='NF-C9-A');
  expect(note).toMatchObject({obraId:'a',pedidoId:order.id,valorBruto:120});
  expect(dre()).toEqual([120,0,90,0]);
  await page.getByRole('button',{name:'Concluir conferência fiscal',exact:true}).click();
  if(note.divergencias?.length)await page.getByRole('dialog').getByRole('button',{name:'Concluir conferência',exact:true}).click();
  await expect.poll(()=>app.state().notasFiscais.find(record=>record.id===note.id).status).toBe('aprovada');
  await page.clock.setFixedTime(new Date('2026-11-04T02:59:59Z'));
  await selectFinanceArea(page,'Pagamentos');
  const obligation=page.locator('.payment-obligation').filter({hasText:'NF-C9-A'});
  await obligation.getByRole('button',{name:'Registrar pagamento'}).click();
  const payment=page.getByRole('dialog',{name:/Pagamento · NF-C9-A/});
  const paymentDate=payment.getByLabel('Data do pagamento *');
  const paymentAmount=payment.getByLabel('Valor pago *');
  await expect(paymentDate).toHaveAttribute('max','2026-11-03');
  await expect(paymentDate).toHaveValue('2026-11-03');
  await paymentDate.fill('2026-11-04');
  await paymentAmount.fill('80');
  await expect(paymentDate).toHaveAccessibleDescription(/Datas futuras ficam na previsão de caixa/);
  await expect(paymentDate).toHaveAttribute('aria-invalid','true');
  await expect(paymentAmount).toHaveAttribute('aria-invalid','false');
  const amountBounds=await paymentAmount.boundingBox();
  const dateBounds=await paymentDate.boundingBox();
  if(width<768)expect(dateBounds.y).toBeGreaterThanOrEqual(amountBounds.y+amountBounds.height);
  else expect(Math.abs(dateBounds.y-amountBounds.y)).toBeLessThanOrEqual(1);
  const beforeFuture=app.commands.length;
  await payment.getByRole('button',{name:'Registrar pagamento'}).press('Enter');
  await expect(paymentDate).toBeFocused();
  await expect(paymentAmount).toHaveValue('80');
  expect(app.commands).toHaveLength(beforeFuture);
  expect(app.state().notasFiscais.find(item=>item.id===note.id).pagamentos||[]).toEqual([]);
  expect(dre()).toEqual([120,0,90,0]);
  expect((await new AxeBuilder({page}).include('.mrc-payment-dialog').analyze()).violations).toEqual([]);
  await expect(payment.getByRole('heading',{name:'Pagamento · NF-C9-A',exact:true})).toHaveCount(1);
  await expect(payment.getByRole('banner')).toHaveCount(0);
  await expect(payment.getByRole('contentinfo')).toHaveCount(0);
  await noOverflow();
  await payment.screenshot({path:info.outputPath('baixa-futura-bloqueada.png'),animations:'disabled'});
  if(width===1440&&theme==='marcell'){
   const helpButton=payment.getByRole('button',{name:'Ajuda',exact:true});
   await helpButton.click();
   const help=page.getByRole('complementary',{name:'Central de ajuda'});
   await expect(help).toContainText('O formulário aceita até a data de hoje no horário da Bahia.');
   await help.getByRole('button',{name:'Fechar ajuda'}).click();
   await expect(helpButton).toBeFocused();
   await expect(paymentDate).toHaveValue('2026-11-04');
   await expect(paymentAmount).toHaveValue('80');
   expect(app.commands).toHaveLength(beforeFuture);
  }
  await page.clock.setFixedTime(new Date('2026-11-04T03:00:00Z'));
  await paymentDate.fill('2026-11-03');
  await paymentDate.fill('2026-11-04');
  await expect(paymentDate).toHaveAttribute('max','2026-11-04');
  await expect(paymentDate).toHaveAttribute('aria-invalid','false');
  if(width===1440&&theme==='marcell'){
   // O navegador pode estar adiantado em relação à data oficial do ERP.
   const rejectByServer=route=>{
    if(route.request().postDataJSON()?.command?.type!==OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED)return route.fallback();
    return route.fulfill({status:409,json:{reason:'Informe a data em que o pagamento foi realizado. Datas futuras ficam na previsão de caixa.'}});
   };
   await page.route('**/api/data',rejectByServer);
   await payment.getByRole('button',{name:'Registrar pagamento'}).click();
   await expect(paymentDate).toHaveAccessibleDescription(/Datas futuras ficam na previsão de caixa/);
   await expect(paymentAmount).toHaveValue('80');
   await expect(paymentDate).toBeEnabled();
   await page.unroute('**/api/data',rejectByServer);
   await paymentDate.fill('2026-11-03');
   await paymentDate.fill('2026-11-04');
  }
  await payment.getByLabel('Vincular à transação bancária (opcional)').selectOption('tx-c9');
  await payment.getByRole('button',{name:'Registrar pagamento'}).click();
  if(theme==='noite'){
   await expect(payment.getByRole('alert')).toContainText(/confirmação/i);
   await payment.getByRole('button',{name:'Registrar pagamento'}).click();
   await expect.poll(()=>app.commands.filter(command=>command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED).length).toBe(2);
   const [first,second]=app.commands.filter(command=>command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_RECORDED);
   expect(second).toEqual(first);
  }
  await expect(payment).toHaveCount(0);
  await expect(obligation.getByText(/R\$\s*40,00/)).toBeVisible();
  expect(app.state().transacoes[0]).toMatchObject({id:'tx-c9',status:'conciliado'});
  expect(app.state().notasFiscais.find(item=>item.id===note.id).pagamentos).toMatchObject([{valor:80,transacaoId:'tx-c9'}]);
  await obligation.getByRole('button',{name:'Revisar conciliação'}).click();
  await expect(page.getByRole('region',{name:'Origem da revisão bancária'})).toContainText('Automação pausada');
  await expect(page.getByText('Débito C9 do fornecedor',{exact:true})).toBeVisible();
  await openPurchases(page);await selectWork(page);await navigate(page,'Pedidos');
  await (await abrirPedido(page,order.numero)).getByRole('button',{name:'Ficha completa · notas e anexos'}).click();
  const dossier=page.getByRole('dialog',{name:'Ficha completa da compra conjunta'});
  await dossier.getByRole('button',{name:'Pagamentos',exact:true}).click();
  const trace=dossier.locator('[data-section="payments"]');
  await expect(trace).toContainText(/R\$\s*40,00/);
  await expect(trace).toContainText(/R\$\s*80,00/);
  await dossier.getByRole('button',{name:'DRE e caixa',exact:true}).press('Enter');
  const evidence=dossier.locator('[data-section="dre"]');
  await expect(evidence).toContainText(/R\$\s*120,00/);
  await expect(evidence).toContainText(/R\$\s*80,00/);
  await expect(evidence).toContainText('Residencial Alameda · 10/2026');
  expect((await new AxeBuilder({page}).include('[data-section="dre"]').analyze()).violations).toEqual([]);
  await noOverflow();
  await page.screenshot({path:info.outputPath('compra-dre-caixa.png'),animations:'disabled'});
  await evidence.getByRole('button',{name:'Abrir DRE desta competência'}).click();
  const memorial=page.getByRole('dialog',{name:'Custos da compra no DRE'});
  await expect(memorial).toContainText('NF-C9-A');
  await expect(memorial).not.toContainText('NF-OUTRA-OBRA');
  await memorial.getByRole('button',{name:'Conferir notas e medições com o fechamento'}).click();
  await expect(memorial.getByRole('region',{name:'Resultado da conferência de custos'})).toContainText(/R\$\s*120,00/);
  expect(dre()).toEqual([120,0,90,0]);expect(app.errors).toEqual([]);
 });
}

for(const width of [390,1440])for(const theme of ['marcell','noite']){
 test(`Comprovante anexado depois da baixa em ${width} · ${theme}`,async({page},info)=>{
  test.setTimeout(90000);
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  // No celular entra o Financeiro, que recebe do OneDrive a rota autenticada em vez de um endereço https.
  const retry=theme==='noite',finance=width===390;let uploads=0;
  const proofUrl=finance?'/api/microsoft/onedrive?action=file&companyId=qa&driveId=d&itemId=qa-pix&sig=s':'https://example.test/pix.pdf';
  const app=await enter(page,{role:finance?'financeiro':'admin',loseProofReply:retry,prepare:state=>{
   state.pedidos[0].pagamentos=[{id:'pg-sem-comprovante',data:'2026-10-21',valor:100,origem:'cliente_direto',status:'ativo',version:1,comprovantes:[]}];
  }});
  await page.route('**/api/microsoft/onedrive',route=>{uploads++;return route.fulfill({json:{url:proofUrl,item:{id:'qa-pix'},path:'qa-pix'}});});
  await selectWork(page);await navigate(page,'Pedidos');
  const openDossier=async()=>{
   await (await abrirPedido(page,'PC-001')).getByRole('button',{name:'Ficha completa · notas e anexos'}).click();
   const dossier=page.getByRole('dialog',{name:'Ficha completa da compra conjunta'});
   await dossier.getByRole('button',{name:'Pagamentos',exact:true}).click();
   return dossier;
  };
  const dossier=await openDossier(),trace=dossier.locator('[data-section="payments"]');
  await expect(trace).toContainText('Sem comprovante vinculado à baixa.');
  const before=structuredClone(app.state().pedidos[0]);
  await expect(trace.getByRole('button',{name:/^Anexar comprovante à baixa de R\$\s*100,00 do pedido PC-001$/})).toBeVisible();
  await expect(trace).toContainText('PDF ou imagem de até 5,5 MB. Anexar não muda valor, data nem saldo da baixa.');
  await trace.locator('input[type="file"]').setInputFiles({name:'pix.pdf',mimeType:'application/pdf',buffer:samplePdf('COMPROVANTE QA')});
  const attached=()=>app.commands.filter(command=>command.type===OPERATIONAL_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED);
  if(retry){
   await expect(trace.getByRole('alert')).toContainText(/confirmação/i);
   await expect(trace.getByRole('alert')).toContainText('Não feche esta ficha');
   await expect(trace.getByRole('button',{name:/^Anexar/})).toHaveCount(0);
   await expect(trace.getByRole('button',{name:/^Reenviar comprovante/})).toBeFocused();
   await page.keyboard.press('Enter');
   await expect.poll(()=>attached().length).toBe(2);
   expect(attached()[1]).toEqual(attached()[0]);
  }
  await expect(trace.getByRole('status').filter({hasText:'pix.pdf anexado à baixa.'})).toBeVisible();
  await expect(trace.getByRole('alert')).toHaveCount(0);
  await expect(trace.getByRole('button',{name:/^Anexar outro comprovante à baixa/})).toBeVisible();
  expect(uploads).toBe(1);
  const after=app.state().pedidos[0],payment=after.pagamentos[0];
  expect(payment.comprovantes).toMatchObject([{id:'qa-pix',nome:'pix.pdf',url:proofUrl,enviadoPorId:PROFILE.id}]);
  expect({...payment,comprovantes:[],version:1,updatedAt:undefined,updatedById:undefined,updatedBy:undefined})
   .toEqual({...before.pagamentos[0],updatedAt:undefined,updatedById:undefined,updatedBy:undefined});
  await expect(trace).not.toContainText('Sem comprovante vinculado à baixa.');
  await trace.getByRole('button',{name:'Comprovantes desta baixa'}).click();
  await expect(trace).toContainText('pix.pdf');
  expect((await new AxeBuilder({page}).include('[data-section="payments"]').analyze()).violations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  const attach=trace.getByRole('button',{name:/^Anexar outro comprovante/}),box=await attach.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(width===390?44:32);expect(box.width).toBeLessThan(320);
  await attach.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('comprovante-anexado.png'),animations:'disabled'});
  // Reabrir a ficha mostra o mesmo comprovante, sem novo envio.
  await page.keyboard.press('Escape');
  const reopened=(await openDossier()).locator('[data-section="payments"]');
  await expect(reopened.getByRole('button',{name:'Comprovantes desta baixa'})).toBeVisible();
  expect(attached()).toHaveLength(retry?2:1);expect(app.errors).toEqual([]);
 });
}

const prepareNegotiation=state=>{
  const req=state.solicitacoesCompra[0];
  const other={...req,id:'req-b',numero:'SC-003',obraId:'b',itens:[{...req.itens[0],id:'ri-b',quantidade:20}]};
  state.solicitacoesCompra.push(other,{...other,id:'unlinked',numero:'SC-IGN',itens:[{...other.itens[0],materialId:''}]});
  state.cotacoes=[req,other].map((request,index)=>({id:`neg-quote-${index}`,numero:`COT-C7-${index}`,obraId:request.obraId,
    solicitacaoId:request.id,status:'aberta',version:1,data:'2026-10-22',
    itens:request.itens.map(line=>({...line,id:`q-${line.id}`,qtd:line.quantidade,solicitacaoItemId:line.id})),
    propostas:[{id:`neg-proposal-${index}`,fornecedorId:'central',prazoDias:2,precos:{[`q-${request.itens[0].id}`]:300},
      custoFinal:{frete:index===0?0.02:0,desconto:index===0?0.01:0,impostos:0,despesas:0}}]}));
};

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']]){
 test(`C7 compara obras e volta à cotação de origem em ${width}px · ${theme}`,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  await page.route('https://**/*',route=>route.abort());
  const app=await enter(page,{role:'compras',prepare:prepareNegotiation,loseQuoteReply:theme==='noite'});
  await topo(page).selectOption('');
  await navigate(page,'Solicitar');
  const negotiation=page.locator('[id="purchase-record-negotiation-cement"]');
  await expect(negotiation.getByText(/30 UN · 2 obras/)).toBeVisible();
  await expect(negotiation.getByText(/Depósito Central · R\$\s*9\.000,01/)).toBeVisible();
  await expect(negotiation.getByText(/SC-IGN/)).toHaveCount(0);
  await expect(negotiation.getByText(/Encaminhe a cotação ao Administrador/)).toHaveCount(1);
  expect((await new AxeBuilder({page}).include('[id="purchase-record-negotiation-cement"]').analyze()).violations).toEqual([]);
  await negotiation.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('negociacao-entre-obras.png'),animations:'disabled'});
  const open=negotiation.getByRole('button',{name:'Abrir cotação · COT-C7-0'});
  await open.focus();await open.press('Enter');
  const quote=page.locator('[id="purchase-record-neg-quote-0"]');
  await expect(quote).toBeFocused();
  await expect(quote.getByRole('button',{name:'Decidir e gerar pedidos'})).toBeVisible();
  await page.getByRole('navigation',{name:'Retorno à origem da compra'}).getByRole('button').click();
  await expect(negotiation).toBeFocused();
  expect(app.commands).toHaveLength(0);
  await open.click();
  await quote.getByRole('button',{name:'Decidir e gerar pedidos'}).click();
  const dialog=page.getByRole('dialog',{name:/Decis/});
  await dialog.getByRole('button',{name:'Gerar pedidos',exact:true}).click();
  if(theme==='noite'){
   await dialog.getByRole('button',{name:'Conferir envio anterior'}).click();
   await expect.poll(()=>app.commands[1]).toEqual(app.commands[0]);
  }
  await expect(dialog).toHaveCount(0);
  expect(app.state().pedidos.filter(order=>order.cotacaoId?.startsWith('neg-quote'))).toMatchObject([{obraId:'a',cotacaoId:'neg-quote-0'}]);
  expect(app.state().cotacoes.find(item=>item.id==='neg-quote-1').status).toBe('aberta');
  await page.getByRole('navigation',{name:'Retorno à origem da compra'}).getByRole('button').click();
  await expect(negotiation).toHaveCount(0);
  expect(app.errors).toEqual([]);
 });
}

test('C7 oculta a negociação e os dados da outra obra de um perfil restrito',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.route('https://**/*',route=>route.abort());
 const app=await enter(page,{role:'compras',workId:'a',prepare:prepareNegotiation});
 await navigate(page,'Solicitar');
 await expect(page.getByText('Negociação entre obras',{exact:true})).toHaveCount(0);
 await expect(page.getByText(/SC-003/)).toHaveCount(0);
 expect(app.commands).toHaveLength(0);
});

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']]){
 test(`C6 confirma pagador antes da baixa e abre a classificação administrativa em ${width}px · ${theme}`,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  await page.route('https://**/*',route=>route.abort());
  const app=await enter(page,{losePaymentReply:theme==='noite',companyDre:{ok:true,source:'canonical_ledger',
   current:{faturamentoTotal:0,receitaLiquida:0,ebitda:-80,lucroLiquido:-80,totalDespOp:80,
    despEmp:[{id:'admin-expense',descricao:'Suprimentos do escritório QA',categoria:'material_adm',centroCusto:'engenharia',valor:80}]}},
   prepare:state=>{state.pedidos[0].origemPagamento='cliente_direto';state.obras[0].hasCaixa=true;}});
  await selectWork(page);await navigate(page,'Pagamentos');
  const card=page.locator('.compras-payment-card').filter({hasText:'PC-001'});
  await card.getByRole('button',{name:'Registrar pagamento',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:/Pagamento · PC-001/});
  const origin=dialog.getByLabel(/Origem real do pagamento/);
  await expect(origin).toHaveValue('cliente_direto');
  await origin.selectOption('caixa_obra');
  await expect(dialog.getByText(/registra uma saída no caixa desta obra/)).toBeVisible();
  await origin.selectOption('empresa');
  await expect(dialog.getByText(/Vincule o débito quando ele estiver disponível/)).toBeVisible();
  await origin.selectOption('cliente_direto');
  await dialog.getByLabel(/Valor pago/).fill('100');
  const impact=dialog.getByText(/sem saída no caixa da empresa ou da obra/);
  await expect(impact).toBeVisible();
  await expect(dialog.getByText(/Saldo após esta baixa/)).toContainText(/R\$\s*150,00/);
  expect((await new AxeBuilder({page}).include('[aria-label="Efeito da baixa"], [aria-label="Dados do pagamento"]').analyze()).violations).toEqual([]);
  await impact.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('pagador-antes-da-baixa.png'),animations:'disabled'});
  const submit=dialog.getByRole('button',{name:'Registrar pagamento',exact:true});
  await submit.focus();await submit.press('Enter');
  if(theme==='noite'){
   await expect(dialog.getByRole('alert')).toContainText(/confirmação/i);
   await expect(origin).toBeDisabled();
   await submit.click();
   await expect.poll(()=>app.commands[1]).toEqual(app.commands[0]);
  }
  await expect(dialog).toHaveCount(0);
  expect(app.state().pedidos[0].pagamentos).toMatchObject([{origem:'cliente_direto',valor:100}]);
  expect(app.state().caixaObra).toEqual([]);
  await expect(card.getByText(/saldo R\$\s*150,00/)).toBeVisible();
  await card.getByRole('button',{name:'Registrar pagamento',exact:true}).click();
  await expect(dialog.getByText(/Saldo a pagar/)).toContainText(/R\$\s*150,00/);
  await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button',{name:'Conferir despesas administrativas'}).click();
  const center=page.getByLabel('Centro de custo da consulta');
  await expect(center).toBeVisible();
  const group=page.getByLabel('Grupo da despesa',{exact:true});
  const search=page.getByLabel('Buscar despesa',{exact:true});
  const [searchBox,groupBox,centerBox]=await Promise.all([search.boundingBox(),group.boundingBox(),center.boundingBox()]);
  expect(Math.abs(groupBox.width-centerBox.width)).toBeLessThanOrEqual(2);
  if(width===390)expect(centerBox.y).toBeGreaterThan(groupBox.y);
  else expect(Math.abs(searchBox.y-centerBox.y)).toBeLessThanOrEqual(2);
  await center.selectOption('financeiro');
  await expect(page.getByText('Suprimentos do escritório QA',{exact:true})).toHaveCount(0);
  await center.selectOption('engenharia');
  await expect(page.getByText('Suprimentos do escritório QA',{exact:true})).toBeVisible();
  await expect(page.getByRole('paragraph').filter({hasText:/^Engenharia \/ apoio$/})).toBeVisible();
  expect((await new AxeBuilder({page}).include('.dre-company-expenses').analyze()).violations).toEqual([]);
  await center.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('classificacao-administrativa.png'),animations:'disabled'});
  const edit=page.locator('.dre-company-expenses').getByRole('button',{name:/^Editar /});
  await edit.scrollIntoViewIfNeeded();
  await expect(edit).toBeInViewport();
  await edit.click();
  const expense=page.getByRole('dialog',{name:'Editar despesa'});
  await expect(expense.getByLabel('Centro de custo',{exact:true})).toHaveValue('engenharia');
  await expense.getByRole('button',{name:'Cancelar',exact:true}).click();
  await expect(expense).toHaveCount(0);
  await page.getByRole('navigation',{name:'Retornar ao contexto anterior'}).getByRole('button').click();
  await expect(card.getByText(/saldo R\$\s*150,00/)).toBeVisible();
  expect(app.commands).toHaveLength(theme==='noite'?2:1);
  expect(app.errors).toEqual([]);
 });
}

for(const [width,theme] of [[390,"marcell"],[390,"noite"],[1440,"marcell"],[1440,"noite"]]){
  test(`C2 confere cobertura e retoma a geração dos pedidos · ${width}px · ${theme}`,async({page},info)=>{
    await page.setViewportSize({width,height:width===390?844:900});
    await page.addInitScript(value=>localStorage.setItem("arcd-theme",value),theme);
    await page.route("https://**/*",route=>route.abort());
    const app=await enter(page,{loseQuoteReply:true,prepare(state){
      const quote=state.cotacoes[0];
      quote.itens=[{id:"cement-line",materialId:"cement",qtd:10,unidadeRef:"UN",orcNivel1Id:"foundation"},
        {id:"steel-line",materialId:"steel",qtd:5,unidadeRef:"KG",orcNivel1Id:"foundation"}];
      quote.propostas[0].precos={"cement-line":25,"steel-line":20};
      quote.propostas[1].precos={"cement-line":30};
    }});
    await selectWork(page);
    await page.getByRole("button",{name:"Comparar propostas · COT-001",exact:true}).click();
    const comparison=page.getByRole("region",{name:"Mapa de propostas por item"});
    await expect(comparison.getByText("2 de 2 itens pendentes cotados")).toBeVisible();
    await expect(comparison.getByText("1 de 2 itens pendentes cotados")).toBeVisible();
    await comparison.focus();
    await expect(comparison).toBeFocused();
    if(width===390){
      await comparison.press("End");
      await comparison.press("ArrowRight");
      await expect.poll(()=>comparison.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
    }
    const trigger=page.getByRole("button",{name:"Decidir e gerar pedidos",exact:true});
    await trigger.click();
    const dialog=page.getByRole("dialog",{name:"Decisão do mapa de cotação"});
    await dialog.getByRole("button",{name:"Cancelar",exact:true}).click();
    await expect(trigger).toBeFocused();
    await trigger.press("Enter");
    const steel=dialog.getByRole("combobox",{name:/Fornecedor · AÇO CA 50/});
    await steel.selectOption("");
    await expect(dialog.getByRole("region",{name:"Resumo dos pedidos"})).toContainText("1 item pendente");
    await expect(dialog.getByRole("region",{name:"Resumo dos pedidos"})).toContainText(/250,00/);
    expect((await new AxeBuilder({page}).include(".quote-decision").analyze()).violations).toEqual([]);
    await dialog.screenshot({path:info.outputPath("decisao-cotacao.png"),animations:"disabled"});
    await dialog.getByRole("button",{name:"Gerar pedidos",exact:true}).click();
    await expect(dialog.getByRole("button",{name:"Conferir envio anterior"})).toBeVisible();
    await expect(steel).toBeDisabled();
    if(theme==="noite"){
      await dialog.getByRole("button",{name:"Fechar",exact:true}).last().click();
      await page.reload({waitUntil:"domcontentloaded"});
      await openPurchases(page);
      await page.getByRole("button",{name:"Retomar trabalho salvo",exact:true}).click();
      const recovery=page.getByRole("dialog",{name:"Rascunhos e confirmações"});
      await expect(recovery.getByRole("heading",{name:"Pedidos da cotação COT-001"})).toBeVisible();
      await recovery.getByRole("button",{name:"Retomar confirmação"}).click();
      await expect(recovery.getByText("Operação confirmada.")).toBeVisible();
    }else{
      await dialog.getByRole("button",{name:"Conferir envio anterior"}).click();
      await expect(dialog).toHaveCount(0);
    }
    const commands=app.commands.filter(command=>command.type===OPERATIONAL_COMMAND.QUOTE_MAP_DECIDED);
    expect(commands).toHaveLength(2);
    expect(commands[1]).toEqual(commands[0]);
    const orders=app.state().pedidos.filter(order=>order.cotacaoId==="quote");
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({fornecedorId:"central",itens:[{materialId:"cement",qtd:10,precoUnit:25}]});
    expect(app.state().cotacoes[0]).toMatchObject({status:"aberta",decisoes:{"cement-line":{pedidoId:orders[0].id}}});
    expect(app.state().cotacoes[0].decisoes).not.toHaveProperty("steel-line");
    expect(app.errors).toEqual([]);
  });
}

for(const [width,theme] of [[390,"marcell"],[390,"noite"],[1440,"marcell"],[1440,"noite"]]){
  test(`C1 origem no Orçamento preserva vínculo e retoma o envio · ${width}px · ${theme}`,async({page},info)=>{
    await page.setViewportSize({width,height:width===390?844:900});
    await page.addInitScript(value=>localStorage.setItem("arcd-theme",value),theme);
    await page.route("https://**/*",route=>route.abort());
    const context=await enter(page,{initialTab:"orc",loseRequestReply:true,prepare(state){
      state.orcamentos[0].versionId="budget-version";
      state.orcamentos[0].itens=[{id:"budget-cement",etapaId:"foundation",codigoItem:"1.1",materialId:"cement",
        descricao:"Cimento da fundação",unidade:"UN",quantidade:100,precoUnit:10}];
    }});
    const open=page.getByRole("button",{name:"Abrir",exact:true}).first();
    await open.click();
    const trigger=page.locator("#budget-menu-item-budget-cement");
    await trigger.focus();await trigger.press("Enter");
    await page.getByRole("menuitem",{name:"Preparar solicitação em Compras"}).click();
    const dialog=page.getByRole("dialog",{name:"Solicitar materiais para Compras"});
    await expect(dialog.getByText("Quantidade no orçamento: 100 UN.")).toBeVisible();
    await expect(dialog.getByLabel("Quantidade de compra *",{exact:true})).toHaveValue("");
    await dialog.getByLabel("Data necessária na obra *",{exact:true}).fill("2026-10-30");
    await dialog.getByLabel("Quantidade de compra *",{exact:true}).fill("60");
    await dialog.getByRole("region",{name:"Origem no orçamento"}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath("c1-solicitacao.png"),animations:"disabled"});
    const axe=await new AxeBuilder({page}).include(".purchase-request-origin").analyze();
    expect(axe.violations).toEqual([]);
    await dialog.getByRole("button",{name:"Formalizar e enviar para Compras"}).click();
    await expect(dialog.getByRole("button",{name:"Conferir envio anterior"})).toBeVisible();
    await expect(dialog.getByLabel("Quantidade de compra *",{exact:true})).toBeDisabled();
    await dialog.getByRole("button",{name:"Conferir envio anterior"}).click();
    await expect(dialog).toHaveCount(0);
    const saved=context.state().solicitacoesCompra.filter(request=>request.budgetOrigin);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({obraId:"a",budgetOrigin:{budgetId:"budget",budgetVersionId:"budget-version",itemId:"budget-cement"},
      itens:[{materialId:"cement",quantidade:60,budgetReferenceQuantity:100}]});
    await page.reload({waitUntil:"domcontentloaded"});
    await openPurchases(page);
    await navigate(page,"Solicitar");
    await (await abrirSolicitacao(page,saved[0].numero)).getByRole("button",{name:"Conferir origem da solicitação"}).click();
    const dossier=page.getByRole("dialog",{name:"Ficha completa da compra conjunta"});
    await expect(dossier.getByText(/Orçamento de teste.*Cimento da fundação/)).toBeVisible();
    const openBudget=dossier.getByRole("button",{name:"Abrir item no Orçamento"});
    await openBudget.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath("c1-ficha.png"),animations:"disabled"});
    await dossier.getByText("CIMENTO CP II",{exact:true}).first().click();
    await expect(dossier.getByText("Quantidade no orçamento: 100 UN",{exact:true})).toBeVisible();
    await openBudget.click();
    await expect(trigger).toBeFocused();
    expect(context.errors).toEqual([]);
  });
}

for(const [width,theme] of [[390,"marcell"],[390,"noite"],[1440,"marcell"],[1440,"noite"]]){
  test(`dossiê OC01865 distingue pagamento, nota e entrega em ${width}px · ${theme}`,async({page},info)=>{
    await page.setViewportSize({width,height:width===390?844:900});
    await page.addInitScript(value=>localStorage.setItem("arcd-theme",value),theme);
    const snapshot=process.env.ARCD_PURCHASE_DOSSIER_SNAPSHOT;
    const source=snapshot?JSON.parse(readFileSync(snapshot,"utf8")).data.pedidos.find(order=>order.numero==="OC01865"):null;
    if(snapshot){
      expect(source?.itens).toHaveLength(47);
      expect(source.pagamentos).toHaveLength(1);
      expect(source.pagamentos[0].e2eId).toHaveLength(32);
    }
    const pix="E12345678202608131500AbCdEf12345";
    const app=await enter(page,{prepare:state=>{
      state.obras[0].name="B2-04";
      const order=state.pedidos[0];
      order.numero="OC01865";
      order.origemPagamento="cliente_direto";
      order.itens=source
        ?source.itens.map((line,index)=>({...item(`b2-${index}`,"cement",line.qtd,line.precoUnit,line.qtdRecebida),recebimentos:line.recebimentos}))
        :Array.from({length:47},(_,index)=>item(`b2-${index}`,"cement",1,index===46?184.35:145));
      order.pagamentos=source
        ?source.pagamentos.map(({data,status,valor,origem,tipo})=>({id:"client-paid",data,status,valor,origem,tipo,e2eId:pix}))
        :[{id:"client-paid",data:"2026-08-13",status:"ativo",valor:6854.35,origem:"cliente_direto",tipo:"adiantamento",e2eId:pix}];
      order.documentos=[{id:"dav",nome:"Documento Auxiliar de Venda",url:"https://example.test/dav.pdf"}];
    }});
    const initial=structuredClone(app.state());
    await selectWork(page);
    await navigate(page,"Pedidos");
    const entry=(await abrirPedido(page,"OC01865")).getByRole("button",{name:"Ficha completa · notas e anexos"});
    for(let visit=0;visit<2;visit++){
      await entry.click();
      const dialog=page.getByRole("dialog",{name:"Ficha completa da compra conjunta"});
      const evidence=dialog.getByRole("region",{name:"Situação do pedido"});
      await expect(evidence.getByText("47 itens a receber",{exact:true})).toBeVisible();
      await expect(evidence.getByText("Sem comprovante de entrega vinculado.",{exact:true})).toBeVisible();
      await expect(evidence.getByText("Sem nota vinculada",{exact:true})).toBeVisible();
      await expect(evidence.getByText(/R\$\s*6\.854,35/)).toHaveCount(1);
      await expect(evidence.getByText("Pagamento direto pelo cliente",{exact:true})).toBeVisible();
      if(visit===0){
        expect(await evidence.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
        const axe=await new AxeBuilder({page}).include(".purchase-order-evidence").analyze();
        expect(axe.violations).toEqual([]);
        await evidence.screenshot({path:info.outputPath("dossie-oc01865.png"),animations:"disabled"});
        const identity=dialog.locator("details").filter({hasText:"Conferir chave da NF-e e ID do Pix"});
        await expect(identity).toHaveCount(1);
        await identity.locator("summary").press("Enter");
        await identity.getByLabel("ID do Pix",{exact:true}).fill(pix);
        await expect(identity.getByText("Pix já registrado nesta compra. Consulte o pagamento existente.")).toBeVisible();
        await identity.getByLabel("Chave de acesso da NF-e").fill("29260812345678000199550010000000011000000018");
        await expect(identity.getByText("Chave ausente nas notas ativas disponíveis.")).toBeVisible();
        expect((await new AxeBuilder({page}).include("details[open] .purchase-conference__selectors").analyze()).violations).toEqual([]);
      }
      await evidence.getByRole("button",{name:"Ver recebimentos do pedido"}).press("Enter");
      await expect(dialog.locator("[data-dossier-order]")).toBeFocused();
      await evidence.getByRole("button",{name:"Ver notas fiscais da compra"}).click();
      await expect(dialog.locator('[data-section="invoices"]')).toBeFocused();
      await evidence.getByRole("button",{name:"Ver pagamentos da compra"}).click();
      const payments=dialog.locator('[data-section="payments"]');
      await expect(payments).toBeFocused();
      await expect(payments.getByRole("heading",{name:/Pedido OC01865 · R\$\s*6\.854,35/})).toHaveCount(1);
      await dialog.getByRole("button",{name:"Anexos (1)",exact:true}).click();
      await expect(dialog.locator('[data-section="documents"]')).toContainText("Anexo · Pedido OC01865 · Documento Auxiliar de Venda");
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    }
    await voltarALista(page);
    if(width===1440&&theme==="marcell"){
      const exported=page.waitForEvent("download",{timeout:15000});
      await page.getByRole("button",{name:/Exportar para Excel os.*pedidos? da lista/}).click();
      const book=new ExcelJS.Workbook();
      await book.xlsx.readFile(await (await exported).path());
      expect(book.getWorksheet("Itens dos pedidos").getColumn(1).values.filter(value=>value==="OC01865")).toHaveLength(47);
      expect(book.getWorksheet("Pagamentos").getColumn(8).values.filter(value=>value===pix)).toHaveLength(1);
      expect(book.getWorksheet("Recebimentos").rowCount).toBe(1);
      expect(book.getWorksheet("Notas fiscais").rowCount).toBe(1);
    }
    await openTool(page,"Orçado x comprado");
    const panorama=page.getByRole("region",{name:"Panorama por insumo"});
    await expect(panorama.getByText("Sem orçamento de controle aprovado. As quantidades de Compras continuam disponíveis.")).toBeVisible();
    await panorama.getByLabel("Buscar insumo").fill("CIMENTO");
    await expect(panorama.getByText(/^CIMENTO CP II/).first()).toBeVisible();
    expect(await panorama.evaluate(element=>element.scrollWidth<=element.clientWidth+1)).toBe(true);
    await panorama.screenshot({path:info.outputPath("panorama-oc01865.png"),animations:"disabled"});
    if(width===1440&&theme==="marcell"){
      const exported=page.waitForEvent("download",{timeout:15000});
      await page.getByRole("button",{name:"Exportar para Excel o orçado e o panorama por insumo da obra"}).click();
      const book=new ExcelJS.Workbook();
      await book.xlsx.readFile(await (await exported).path());
      const sheet=book.getWorksheet("Panorama por insumo");
      const rowIndex=sheet.getColumn(2).values.findIndex(value=>value==="CIMENTO CP II");
      expect(rowIndex).toBeGreaterThan(1);
      expect(sheet.getCell(`A${rowIndex}`).value).toBe("B2-04");
      expect(sheet.getCell(`J${rowIndex}`).value).toBe(0);
    }
    expect(app.state().pedidos).toEqual(initial.pedidos);
    expect(app.state().movEstoque).toEqual(initial.movEstoque);
    expect(app.state().notasFiscais).toEqual(initial.notasFiscais);
    expect(app.commands).toEqual([]);
    expect(app.errors).toEqual([]);
  });
}
const openSuppliers=async page=>{
  const mobile=page.getByRole("combobox",{name:"Telas de Compras e suprimentos",exact:true});
  if(page.viewportSize().width<1100)await mobile.selectOption({label:"Fornecedores"});
  else await page.locator(".arcd-sidebar .nav-item").filter({hasText:/^Fornecedores$/}).click();
  await expect(page.getByRole("heading",{name:"Ranking geral",exact:true})).toBeVisible();
};
const openTool=async(page,name)=>{
  const selector=page.getByRole('combobox',{name:'Fluxo de compras',exact:true});
  if(await selector.isVisible())return navigate(page,name);
  const tools=page.locator('details.purchase-tools');
  await tools.locator('summary').click();await tools.getByRole('button',{name,exact:true}).click();
};

function prepareLinkedPurchase(state){
 const request=state.solicitacoesCompra[0],quote=state.cotacoes[0],order=state.pedidos[0];
 request.itens.push({id:'steel-request',materialId:'steel',descricaoRef:'AÇO CA 50',quantidade:20,unidadeRef:'KG',unidadeCompra:'KG',fatorConversao:1});
 quote.solicitacaoId=request.id;
 quote.itens=[{...item('cement-quote','cement'),solicitacaoItemId:'ri'},{...item('steel-quote','steel',20),solicitacaoItemId:'steel-request',unidadeRef:'KG',unidadeCompra:'KG'}];
 quote.propostas.forEach(p=>{p.precos={'cement-quote':25,'steel-quote':30};});
 quote.decisoes={'cement-quote':{pedidoId:order.id,propostaId:'p1'}};
 order.cotacaoId=quote.id;order.solicitacaoId=request.id;order.itens[0].qtdRecebida=4;
}

for(const [width,theme] of [[390,"marcell"],[390,"noite"],[1440,"marcell"],[1440,"noite"]]){
  test(`ranking de fornecedores abre a evidência e o pedido exato em ${width}px · ${theme}`,async({page},info)=>{
    await page.setViewportSize({width,height:900});
    await page.addInitScript(value=>localStorage.setItem("arcd-theme",value),theme);
    const scoped=width===390&&theme==="noite";
    const app=await enter(page,{role:scoped?"engenheiro":width===390?"compras":"admin",workId:scoped?"a":null,prepare:state=>{
      prepareLinkedPurchase(state);
      state.cotacoes[0].propostas[0].precoUnit=0;
      state.cotacoes[0].propostas[1].precoUnit=0;
      state.pedidos[0].itens[0].qtdRecebida=10;
      state.pedidos[0].itens[0].recebimentos=[{qtd:10,data:"2026-10-25"}];
      state.pedidos.push({...state.pedidos[0],id:"old",numero:"PC-ANTIGO",data:"2025-01-05"});
      state.fornecedores.push({id:"empty",nome:"Fornecedor sem amostra",ativo:true});
    }});
    await openSuppliers(page);
    if(width<1100)await page.getByText("Obra, período e situação",{exact:true}).click();
    const work=page.getByLabel("Obra",{exact:true}).last();
    if(scoped) await expect(work).toBeDisabled();
    else await work.selectOption("a");
    await page.getByLabel("Período",{exact:true}).selectOption("6");
    await expect(page.getByText("Residencial Alameda · Últimos 6 meses",{exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Ver detalhes de Fornecedor sem amostra",exact:true}).click();
    let detail=page.getByRole("dialog",{name:"Fornecedor sem amostra",exact:true});
    await expect(detail.getByText("Nenhum pedido no período selecionado.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button",{name:"Ver detalhes de Fornecedor sem amostra",exact:true})).toBeFocused();
    await page.getByRole("button",{name:"Ver detalhes de Depósito Central",exact:true}).click();
    detail=page.getByRole("dialog",{name:"Depósito Central",exact:true});
    await expect(detail.getByText("1 pedido no período",{exact:true})).toBeVisible();
    await expect(detail).toContainText("1 proposta · 1 proposta escolhida");
    await expect(detail).toContainText("Cotação COT-001 · 2 dias cotados");
    await expect(detail).toContainText("1 dia de atraso");
    await expect(detail).not.toContainText(/PC-003|PC-ANTIGO/);
    const contrast=await detail.locator(".supplier-detail-score .arcd-badge").evaluate(node=>{
      const luminance=color=>color.match(/\d+/g).slice(0,3).reduce((sum,value,index)=>{
        const channel=Number(value)/255;
        return sum+[0.2126,0.7152,0.0722][index]*(channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4);
      },0);
      const style=getComputedStyle(node);
      const levels=[luminance(style.color),luminance(style.backgroundColor)].sort((a,b)=>b-a);
      return (levels[0]+0.05)/(levels[1]+0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    const action=detail.getByRole("button",{name:"Abrir pedido PC-001",exact:true});
    expect(await detail.evaluate(node=>node.scrollWidth)).toBeLessThanOrEqual(width);
    await action.scrollIntoViewIfNeeded();
    const screenshot=await page.screenshot({path:`test-results/compras-etapa6-capturas/fornecedores-${width}-${theme}.png`});
    await info.attach("fornecedores-amostra",{body:screenshot,contentType:"image/png"});
    await action.click();
    const dossier=page.getByRole("dialog",{name:"Ficha completa da compra conjunta",exact:true});
    await expect(dossier).toContainText("PC-001");
    await expect(dossier).not.toContainText("PC-003");
    expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
  });
}

for(const width of [390,1440])test(`WF03/WF04 vínculos, recorte e recebimento parcial em ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});
 const app=await enter(page,{role:width===390?'compras':'admin',prepare:prepareLinkedPurchase});await selectWork(page);await navigate(page,'Cotar');
 if(width<768)await expect(page.getByRole('combobox',{name:'Fluxo de compras',exact:true}).getByRole('option',{name:'Pedidos (2)',exact:true})).toHaveCount(1);
 else await expect(page.getByRole('navigation',{name:'Fluxo de compras',exact:true}).getByRole('button',{name:/^Pedidos(?: \d+)?$/}).locator('small')).toHaveText('2');
 await page.getByLabel('Buscar cotações',{exact:true}).fill('SC-001');
 await page.getByLabel('Situação da cotação',{exact:true}).selectOption('aberta');
 if(!await page.getByLabel('Data inicial',{exact:true}).isVisible())await page.getByRole('button',{name:/^Filtros/}).click();
 await page.getByLabel('Data inicial',{exact:true}).fill('2026-10-19');await page.getByLabel('Data final',{exact:true}).fill('2026-10-21');
 const quote=page.locator('#purchase-record-quote');
 await expect(quote.getByRole('region',{name:'Andamento de COT-001'})).toContainText('1 de 2 itens decididos');
 await quote.getByRole('button',{name:'Comparar propostas · COT-001',exact:true}).click();
 await quote.getByRole('button',{name:'Abrir pedido PC-001',exact:true}).click();
 await expect(linhaDoPedido(page,'PC-001')).toBeVisible();await expect(linhaDoPedido(page,'PC-002')).toHaveCount(0);
 const order=await abrirPedido(page,'PC-001');
 await expect(order.getByRole('region',{name:'Andamento de PC-001'})).toContainText('1 item com saldo de entrega');
 expect(app.commands).toHaveLength(0);
 await order.getByRole('button',{name:'Receber material',exact:true}).click();
 const modal=page.getByRole('dialog').filter({has:page.getByLabel('Chegou agora (UN)',{exact:true})});await modal.getByLabel('Chegou agora (UN)',{exact:true}).fill('2');await modal.getByRole('button',{name:'Dar entrada no estoque',exact:true}).click();await expect(modal).not.toBeVisible();
 expect(app.state().pedidos.find(p=>p.id==='delivery').itens[0].qtdRecebida).toBe(6);
 expect(app.state().pedidos.find(p=>p.id==='delivery').pagamentos).toEqual([]);expect(app.commands).toHaveLength(1);
 await page.screenshot({path:test.info().outputPath(`wf04-pedido-${width}.png`)});
 await voltarALista(page);
 await page.getByRole('button',{name:'Voltar para cotação COT-001',exact:true}).click();
 await expect(page.getByLabel('Buscar cotações',{exact:true})).toHaveValue('SC-001');await expect(page.getByLabel('Situação da cotação',{exact:true})).toHaveValue('aberta');
 if(!await page.getByLabel('Data inicial',{exact:true}).isVisible())await page.getByRole('button',{name:/^Filtros/}).click();
 await expect(page.getByLabel('Data inicial',{exact:true})).toHaveValue('2026-10-19');await expect(page.getByLabel('Data final',{exact:true})).toHaveValue('2026-10-21');
 await expect(quote.getByRole('region',{name:'Análise da cotação COT-001'})).toBeVisible();
 await quote.getByRole('button',{name:'Abrir solicitação SC-001',exact:true}).click();
 const request=page.locator('#purchase-record-req');await expect(request).toBeFocused();
 const requestDetail=await abrirSolicitacao(page,'SC-001');await expect(requestDetail).toContainText('1 item de cotação ainda sem decisão');
 await requestDetail.getByRole('button',{name:'Abrir cotação COT-001',exact:true}).click();
 await page.getByRole('button',{name:'Voltar para solicitação SC-001',exact:true}).click();await expect(request).toBeFocused();
 await page.getByRole('button',{name:'Voltar para cotação COT-001',exact:true}).click();await expect(quote).toBeFocused();
 expect(app.commands).toHaveLength(1);expect(app.errors).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
 await page.screenshot({path:test.info().outputPath(`wf03-cotacao-${width}.png`)});
});

for(const width of [390,1440])test.describe(`Pedidos em ${width} px`,()=>{
 const mobile=width===390;
 test.use({viewport:{width,height:mobile?844:1000},isMobile:mobile,hasTouch:mobile});

 for(const theme of ['marcell','noite'])test(`WF04 cancelamento conserva histórico e impede cancelar entrega já recebida · ${theme}`,async({page},testInfo)=>{
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const app=await enter(page,{prepare:state=>{state.pedidos[0].itens[0].qtdRecebida=4;}});
  await selectWork(page);await navigate(page,'Pedidos');
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  const press=control=>mobile?control.tap():control.click();
  const partial=await abrirPedido(page,'PC-001');
  await press(partial.getByRole('button',{name:'Mais ações do pedido PC-001',exact:true}));
  const cancel=partial.getByRole('menuitem',{name:/^Cancelar pedido/});
  await cancel.scrollIntoViewIfNeeded();
  await page.screenshot({path:testInfo.outputPath('menu-pedido.png')});
  await press(cancel);
  await expect(page.getByText('Pedido já tem material recebido. Estorne pelo Estoque antes.',{exact:true})).toBeVisible();
  expect(app.commands).toHaveLength(0);

  await voltarALista(page);
  const draft=await abrirPedido(page,'PC-002');
  await press(draft.getByRole('button',{name:'Mais ações do pedido PC-002',exact:true}));
  const reason='Fornecedor não atende à necessidade da obra';
  await press(draft.getByRole('menuitem',{name:/^Cancelar pedido/}));
  const cancelar=page.getByRole('dialog',{name:'Cancelar o pedido PC-002?',exact:true});
  await cancelar.getByLabel('Motivo').fill(reason);
  await press(cancelar.getByRole('button',{name:'Cancelar pedido',exact:true}));
  await expect(draft.getByRole('region',{name:'Andamento de PC-002',exact:true})).toContainText('Pedido cancelado');
  await expect(draft.getByRole('button',{name:'Revisar pedido',exact:true})).toHaveCount(0);
  await press(draft.getByRole('button',{name:'Ficha completa · notas e anexos',exact:true}));
  await expect(page.getByRole('dialog',{name:'Ficha completa da compra conjunta'})).toBeVisible();
  expect(app.state().pedidos.find(p=>p.id==='draft')).toMatchObject({status:'cancelado',motivoCancelamento:reason});
  expect(app.state().pedidos).toHaveLength(3);
  expect(app.commands).toHaveLength(1);
  expect(app.errors).toEqual([]);
 });
});

for(const width of [390,1440])test(`condições do pedido preservam o legado e as revisões em ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});const app=await enter(page,{prepare:state=>{state.pedidos[1].itens[0].previsao="2026-10-27";state.pedidos[1].itens[0].remessas=[{id:"scheduled-delivery",data:"2026-10-25",qtd:2}];}});await selectWork(page);await navigate(page,"Pedidos");
 const card=()=>abrirPedido(page,"PC-002"),ficha=page.getByRole("dialog",{name:"Ficha completa da compra conjunta"}),edicao=page.getByRole("dialog",{name:"Pedido PC-002"});
 await (await card()).getByRole("button",{name:"Ficha completa · notas e anexos",exact:true}).click();
 let modal=ficha,conditions=modal.getByRole("region",{name:"Condições preservadas de PC-002",exact:true});
 await expect(conditions).toContainText("Dados originais não registrados");expect(app.commands).toEqual([]);
 await modal.getByRole("button",{name:"Fechar",exact:true}).click();
 await (await card()).getByRole("button",{name:"Revisar pedido",exact:true}).click();modal=edicao;
 await modal.locator("summary").filter({hasText:"Faturamento e entrega"}).click();
 await modal.getByLabel("Dados e condições de faturamento",{exact:true}).fill("Faturar para Cliente original · CPF informado");
 await modal.getByLabel("Endereço de entrega",{exact:true}).fill("Rua da entrega original, 20");
 await modal.getByLabel("Condições de entrega",{exact:true}).fill("Com descarga, pela manhã");
 await modal.getByLabel("Condições de pagamento",{exact:true}).fill("30/60 dias");
 await modal.getByLabel("Motivo do ajuste *").fill("Condições conferidas com fornecedor");
 await modal.getByRole("button",{name:"Salvar rascunho",exact:true}).click();await expect(modal).not.toBeVisible();
 const previous=structuredClone(app.state().pedidos.find(p=>p.id==="draft").historicoCondicoesPedido);expect(previous).toHaveLength(2);expect(previous[0].origem).toBe("legado");
 await (await card()).getByRole("button",{name:"Revisar pedido",exact:true}).click();modal=edicao;
 await modal.locator("summary").filter({hasText:"Faturamento e entrega"}).click();
 await modal.getByLabel("Endereço de entrega",{exact:true}).fill("Rua renegociada, 30");
 await modal.getByLabel("Motivo do ajuste *").fill("Novo destino acordado");
 await modal.getByRole("button",{name:"Salvar rascunho",exact:true}).click();await expect(modal).not.toBeVisible();
 const p=app.state().pedidos.find(p=>p.id==="draft");expect(p.historicoCondicoesPedido).toHaveLength(3);expect(p.historicoCondicoesPedido.slice(0,2)).toEqual(previous);
 app.state().fornecedores[1].nome="Nome atual diferente";app.state().obras[0].address="Endereço cadastral atual diferente";
 await page.reload({waitUntil:"domcontentloaded"});await openPurchases(page);await navigate(page,"Pedidos");await (await card()).getByRole("button",{name:"Ficha completa · notas e anexos",exact:true}).click();
 await ficha.getByRole("button",{name:"Fechar",exact:true}).click();
 await (await card()).getByRole("button",{name:"Revisar pedido",exact:true}).click();modal=edicao;
 await expect(modal.getByLabel("Data 1",{exact:true})).toHaveValue("2026-10-25");
 await modal.getByLabel("Motivo do ajuste *").fill("Conferência após recarga, mantendo o plano de entregas");
 await modal.getByRole("button",{name:"Salvar rascunho",exact:true}).click();await expect(modal).not.toBeVisible();
 expect(app.state().pedidos.find(p=>p.id==="draft").itens[0].remessas).toEqual([{id:"scheduled-delivery",data:"2026-10-25",qtd:2}]);
 expect(app.state().pedidos.find(p=>p.id==="draft").itens[0].previsao).toBe("2026-10-27");
 expect(app.state().pedidos.find(p=>p.id==="draft").historicoCondicoesPedido).toHaveLength(3);
 await (await card()).getByRole("button",{name:"Ficha completa · notas e anexos",exact:true}).click();
 modal=ficha;conditions=modal.getByRole("region",{name:"Condições preservadas de PC-002",exact:true});
 await expect(conditions).toContainText("Rua renegociada, 30");await expect(conditions).not.toContainText("Endereço cadastral atual diferente");
 await conditions.locator("summary").click();await expect(conditions).toContainText("Rua da entrega original, 20");await expect(conditions).toContainText("Novo destino acordado");
 await conditions.scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/compras/conditions-${width}.png`});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(app.errors).toEqual([]);expect(app.state().transacoes).toEqual([]);
});

for(const width of [390,1440])test(`envio declarado, prazos e auditoria sem mensagens em ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});const app=await enter(page);await selectWork(page);await navigate(page,"Cotar");
 await page.locator('#purchase-record-quote').getByRole('button',{name:'Comparar propostas · COT-001',exact:true}).click();const workspace=page.getByRole("region",{name:"Análise da cotação COT-001",exact:true});await workspace.getByRole("tab",{name:"Fornecedores",exact:true}).click();
 await workspace.getByRole("button",{name:"Gerar link de cotação · Depósito Central",exact:true}).click();await expect(workspace.getByLabel("Link para Depósito Central",{exact:true})).toBeVisible();expect(app.state().cotacoes[0].enviosFornecedor).toBeUndefined();expect(app.commands).toEqual([]);
 const panel=workspace.getByRole("region",{name:"Envio e prazo de Depósito Central",exact:true});await panel.getByRole("button",{name:"Registrar envio realizado · Depósito Central",exact:true}).click();await panel.getByLabel("Data e hora do envio realizado").fill("2026-10-20T09:00");await panel.getByLabel("Prazo de resposta",{exact:false}).fill("2026-10-21T09:00");await panel.getByLabel("Destinatário do envio").fill("contato@central.test");await panel.getByRole("button",{name:"Confirmar registro",exact:true}).click();
 await expect(panel).toContainText("Prazo de resposta vencido");expect(app.state().cotacoes[0].enviosFornecedor).toHaveLength(1);const queue=page.getByRole("region",{name:"Fila de fornecedores",exact:true});await queue.getByLabel("Situação do retorno").selectOption("overdue");await expect(queue).toContainText("Depósito Central");
 await panel.getByRole("button",{name:"Retificar prazo",exact:true}).click();await panel.getByLabel("Prazo de resposta").fill("2026-10-25T09:00");await panel.getByLabel("Justificativa do registro").fill("Novo prazo acordado por e-mail");await panel.getByRole("button",{name:"Confirmar registro",exact:true}).click();await expect(panel).not.toContainText("Prazo de resposta vencido");
 const prices=JSON.stringify(app.state().cotacoes[0].propostas);await panel.getByRole("button",{name:"Registrar retorno por outro canal",exact:true}).click();await panel.getByLabel("Data e hora do retorno recebido").fill("2026-10-22T10:00");await panel.getByLabel("Justificativa do registro").fill("Resposta por e-mail recebida; conferir valores no mapa");await panel.getByRole("button",{name:"Confirmar registro",exact:true}).click();await expect(panel.getByRole("button",{name:"Retificar prazo",exact:true})).toBeDisabled();expect(JSON.stringify(app.state().cotacoes[0].propostas)).toBe(prices);
 await queue.getByLabel("Situação do retorno").selectOption("retorno_manual");await expect(queue).toContainText("Retorno por outro canal");
 await panel.getByRole("button",{name:"Anular registro de envio",exact:true}).click();await panel.getByLabel("Justificativa do registro").fill("Registro duplicado no controle anterior");await panel.getByRole("button",{name:"Confirmar registro",exact:true}).click();await workspace.getByText("Histórico de envios (1)",{exact:true}).click();await expect(workspace.getByRole("heading",{name:"Depósito Central · Registro anulado",exact:true})).toBeVisible();
 expect(app.state().cotacoes[0].enviosFornecedor[0].history).toHaveLength(3);expect(app.commands.map(c=>c.type)).toEqual([OPERATIONAL_COMMAND.QUOTE_SUPPLIER_DISPATCH_RECORDED,...Array(3).fill(OPERATIONAL_COMMAND.QUOTE_SUPPLIER_DISPATCH_UPDATED)]);expect(app.state().pedidos).toHaveLength(3);expect(app.state().transacoes).toEqual([]);expect(app.errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await panel.scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/compras/dispatch-${width}.png`});
});

const contractsFixture=state=>{
 state.terceirizados=[{id:"service-a",name:"Serviço elétrico QA",obraId:"a",tipoContrato:"medicao",specialty:"eletricista",active:true,contractValue:1000,etapas:[{id:"stage",nome:"Instalação",valor:1000}]},{id:"service-b",name:"Serviço de outra obra",obraId:"b",tipoContrato:"medicao",active:true,contractValue:9999,etapas:[{id:"other-stage",nome:"Etapa",valor:9999}]}];
 state.medicoesTerc=[{id:"measured",tercId:"service-a",obraId:"a",numero:1,data:"2026-10-01",status:"aprovada",total:500,notaFiscalId:"service-nf",itens:[{etapaId:"stage",pctAcum:50}]}];
 const pg={id:"service-payment",tercId:"service-a",medicaoTercId:"measured",obraId:"a",data:"2026-10-02",date:"2026-10-02",valor:200,amount:200,status:"ativo"};state.pagsTerceiros=[pg];
 state.notasFiscais=[{id:"service-nf",medicaoTercId:"measured",obraId:"a",numero:"SERV-1",status:"aprovada",valorBruto:500,emissao:"2026-10-01",pagamentos:[pg],documentos:[{id:"doc-service",nome:"Nota de serviço QA",url:"https://example.test/service.pdf"}]}];
 state.contratosFornecimento=[{id:"supply",numero:"CF-QA",fornecedorId:"central",obraId:"a",status:"ativo",vigenciaInicio:"2026-01-01",vigenciaFim:"2026-12-31",itens:[{id:"supply-item",materialId:"cement",qtdContratada:100,precoUnit:25,unidadeRef:"UN",unidadeCompra:"UN"}]}];
 state.pedidos[0].itens[0].contratoId="supply";state.pedidos[0].itens[0].contratoItemId="supply-item";
};
async function openContracts(page){
 const selector=page.getByRole("combobox",{name:"Fluxo de compras",exact:true});
 if(await selector.isVisible())await selector.selectOption({label:"Contratos e medições"});
 else {await page.locator(".purchase-tools summary").click();await page.getByRole("button",{name:"Contratos e medições",exact:true}).click();}
}
for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']])test(`contratos e medições: origem única e operação existente em ${width}px · ${theme}`,async({page},info)=>{
 await page.setViewportSize({width,height:width===390?844:900});
 await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
 const app=await enter(page,{prepare:state=>{
  contractsFixture(state);
  if(width===1440&&theme==='noite')state.terceirizados[0].contractValue=450;
  Object.assign(state.medicoesTerc[0],{competencia:'2026-09',technicalRetention:{amountCents:5000,condition:'Aceite técnico'}});
  Object.assign(state.medicoesTerc[0].itens[0],{pctAnterior:0,valor:500});
  state.terceirizados.push({...state.terceirizados[0],id:'different-service',name:'Outro serviço na mesma obra'});
  state.medicoesTerc.push({id:'different-measurement',tercId:'different-service',obraId:'a',numero:2,data:'2026-09-20',status:'aprovada',total:90,descricao:'Outra medição na mesma competência',itens:[]});
  state.notasFiscais.push({id:'other-cost',numero:'OUTRA-C5',obraId:'a',status:'aprovada',emissao:'2026-09-20',valorBruto:90});
 }});await selectWork(page);await openContracts(page);
 const hub=page.getByRole("region",{name:"Contratos e medições",exact:true});await expect(hub).toContainText("CF-QA");await hub.getByRole("button",{name:"Ficha da compra PC-001",exact:true}).click();await expect(page.getByRole("dialog")).toBeVisible();await page.keyboard.press("Escape");
 await hub.getByRole("tab",{name:"Serviços e medições",exact:true}).click();const table=hub.getByRole("region",{name:"Contratos de serviços",exact:true});await expect(table).not.toContainText("Serviço de outra obra");
 const row=table.locator("tbody tr").first();await expect(row.locator('td[data-label="Baixado"]')).toContainText("200,00");await expect(row.locator('td[data-label="A pagar"]')).toContainText("300,00");
 await row.getByRole("button",{name:"Ficha do contrato Serviço elétrico QA",exact:true}).click();await hub.getByRole("tab",{name:"Documentos (1)",exact:true}).click();await expect(hub.getByRole("link",{name:"Nota de serviço QA",exact:true})).toHaveAttribute("href","https://example.test/service.pdf");
 await hub.getByRole('tab',{name:'Medições (1)',exact:true}).click();
 if(width===1440&&theme==='noite')await expect(hub.getByRole('alert').filter({hasText:'Medições aprovadas acima do contratado'})).toContainText(/R\$\s*50,00/);
 await hub.getByText('Consultar títulos da medição 1',{exact:true}).press('Enter');
 const titles=hub.locator('details[open]').filter({hasText:'Consultar títulos da medição 1'});
 await expect(titles).toContainText(/Principal.*A pagar R\$\s*250,00/);
 await expect(titles).toContainText(/Garantia técnica.*A pagar R\$\s*50,00/);
 expect((await new AxeBuilder({page}).include('.service-contract-detail .mrc-task-disclosure').analyze()).violations).toEqual([]);
 await titles.scrollIntoViewIfNeeded();
 await expect(titles.getByText('Garantia técnica',{exact:true})).toBeInViewport();
 await page.screenshot({path:info.outputPath('titulos-da-medicao.png'),animations:'disabled'});
 await hub.getByRole('button',{name:'Abrir medição 1 em Terceiros'}).click();
 await expect(page.getByRole('heading',{name:/^Medição 1 ·/})).toBeFocused();
 await page.getByRole('button',{name:'Voltar a Contratos e medições'}).click();
 await hub.getByRole('button',{name:'Conferir medição 1 no DRE'}).click();
 const memorial=page.getByRole('dialog',{name:'Custo da medição no DRE'});
 await expect(memorial).toContainText(/R\$\s*500,00/);await expect(memorial).not.toContainText('OUTRA-C5');
 await expect(memorial).not.toContainText('Outra medição na mesma competência');
 await page.screenshot({path:info.outputPath('medicao-no-dre.png'),animations:'disabled'});
 await page.keyboard.press('Escape');
 await page.getByRole('navigation',{name:'Retornar ao contexto anterior'}).getByRole('button').click();
 await expect(hub.getByRole('heading',{name:'Serviço elétrico QA'})).toBeFocused();
 await hub.getByRole("tab",{name:"Movimentos financeiros",exact:true}).click();await expect(hub).toContainText("Custo reconhecido");expect(app.commands).toEqual([]);
 await hub.getByRole("button",{name:"Registrar medição neste contrato",exact:true}).click();await expect(page.getByRole("heading",{name:"Terceirizados",exact:true})).toBeVisible();await expect(page.getByRole("dialog")).toBeVisible();await expect(page.getByRole("dialog").getByLabel("Data da medição",{exact:true})).toBeVisible();expect(app.state().medicoesTerc).toHaveLength(2);expect(app.state().pagsTerceiros).toHaveLength(1);expect(app.commands).toEqual([]);await page.keyboard.press("Escape");
 await page.getByRole("button",{name:"Voltar a Contratos e medições",exact:true}).click();await expect(hub).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(app.errors).toEqual([]);
 await hub.scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/compras/contracts-${width}.png`});
 await topo(page).selectOption('b');await hub.getByRole("tab",{name:"Serviços e medições",exact:true}).click();await expect(hub).toContainText("Serviço de outra obra");await expect(hub).not.toContainText("Serviço elétrico QA");expect(app.commands).toEqual([]);
});
// Desde 18/12/2026 Suprimentos lança contratos de terceirizados; medições continuam com a Engenharia.
test("contratos e medições: Suprimentos consulta serviços e lança contrato, sem registrar medição",async({page})=>{
 const app=await enter(page,{role:"compras",prepare:contractsFixture});await selectWork(page);await openContracts(page);const hub=page.getByRole("region",{name:"Contratos e medições",exact:true});
 await hub.getByRole("tab",{name:"Serviços e medições",exact:true}).click();await expect(hub).toContainText("Serviço elétrico QA");await expect(hub).not.toContainText("Seu perfil não tem acesso ao módulo Terceiros");
 await expect(hub.getByRole("button",{name:"Registrar medição neste contrato",exact:true})).toHaveCount(0);
 await hub.getByRole("button",{name:"Abrir gestão de serviços em Terceiros",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Terceirizados",exact:true})).toBeVisible();
 const services=page.locator(".terceiros-workspace");
 await expect(services.getByRole("button",{name:/Novo contrato/})).toBeVisible();
 await expect(services.getByRole("button",{name:/^Medições/})).toHaveCount(0);await expect(services.getByRole("button",{name:/^Pagamentos/})).toHaveCount(0);
 await expect(services).toContainText("Documentos críticos");await expect(services).not.toContainText("Histórico acumulado");
 expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
});
test("contratos e medições: Suprimentos sem a aba Terceirizados mantém a restrição",async({page})=>{
 const app=await enter(page,{role:"compras",prepare:state=>{contractsFixture(state);state.usuarios[0].accessTabs=["cmp"];}});await selectWork(page);await openContracts(page);const hub=page.getByRole("region",{name:"Contratos e medições",exact:true});
 await hub.getByRole("tab",{name:"Serviços e medições",exact:true}).click();await expect(hub).toContainText("Seu perfil não tem acesso ao módulo Terceiros");await expect(hub).not.toContainText("Serviço elétrico QA");expect(app.commands).toEqual([]);
});

for(const width of [390,1440])test(`retornos, comparação e referência histórica em ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});
 const app=await enter(page,{prepare:state=>{
  const quote=state.cotacoes[0],costs={frete:0,desconto:0,impostos:0,despesas:0};
  quote.propostas.forEach(p=>{p.custoFinal=costs});quote.propostas.push({id:"waiting",fornecedorId:"waiting-supplier"});state.fornecedores.push({id:"waiting-supplier",nome:"Fornecedor sem retorno",ativo:true});
  quote.respostasFornecedor=[{id:"response",proposalId:"p1",fornecedorId:"central",status:"pendente",nome:"Vendedor QA",recebidaEm:"2026-10-19T12:00:00Z",total:260,offer:{precos:{__item:26},custoFinal:costs,prazoDias:3,condicoesPagamento:"30 dias",documentos:[]}}];
  state.pedidos.push({id:"historical",numero:"PC-HIST",obraId:"a",fornecedorId:"central",status:"recebido",data:"2026-10-01",custoFinal:costs,itens:[{...item("history-item","cement",2,10,2),precoUnitCotado:10,recebimentos:[{data:"2026-10-02",qtd:2}]}]});
 }});
 await selectWork(page);await navigate(page,"Cotar");
 const queue=page.getByRole("region",{name:"Fila de fornecedores",exact:true});await expect(queue).toContainText("1 para revisar · 0 aguardando retorno · 1 sem envio registrado");
 await queue.getByRole("button",{name:"Abrir cotação COT-001",exact:true}).first().click();
 const workspace=page.getByRole("region",{name:"Análise da cotação COT-001",exact:true});
 await expect(workspace.getByRole("heading",{name:"Depósito Central · Aguardando revisão",exact:true})).toBeVisible();
 await workspace.getByRole("tab",{name:"Comparativo",exact:true}).click();await expect(workspace.getByRole("region",{name:"Mapa de propostas por item"})).toContainText("Aguardando revisão");
 await workspace.getByRole("tab",{name:"Histórico de preços",exact:true}).click();await expect(workspace).toContainText("+200.0% sobre a referência");
 await workspace.getByRole("button",{name:"Abrir compra de referência PC-HIST",exact:true}).click();
 const dossier=page.getByRole("dialog");await expect(dossier.getByRole("region",{name:"Pendências da compra"})).toContainText("1 pedido(s) sem nota fiscal vinculada");await page.keyboard.press("Escape");
 await expect(dossier).toHaveCount(0);expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:`artifacts/compras/roadmap-cotacao-${width}.png`,fullPage:true});
 const flowSelector=page.getByRole("combobox",{name:"Fluxo de compras",exact:true});
 if(await flowSelector.isVisible())await flowSelector.selectOption({label:"Preços por material"});
 else {await page.locator(".purchase-tools summary").click();await page.getByRole("button",{name:"Preços por material",exact:true}).click();}
 await page.getByLabel("Material do histórico",{exact:true}).selectOption("cement");
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Exportar histórico filtrado para Excel",exact:true}).click();expect((await download).suggestedFilename()).toBe("historico-precos-material.xlsx");
 expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
});

test("fila por obra, múltiplas palavras, aprovação e retorno preservam o contexto",async({page})=>{
  const app=await enter(page);await selectWork(page);
  await page.getByLabel("Buscar na fila").fill("central cimento");
  await expect(page.locator(".purchase-queue-table tbody tr")).toHaveCount(2);
  await page.getByRole("button",{name:"Comparar propostas · COT-001",exact:true}).click();
  await expect(page.getByRole("button",{name:"Adicionar cotação",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Voltar à fila",exact:true}).click();
  await expect(topo(page)).toHaveValue('a');
  await expect(page.getByLabel("Buscar na fila")).toHaveValue("central cimento");
  await page.getByRole("button",{name:"Limpar busca",exact:true}).click();
  await expect(page.getByLabel("Buscar na fila")).toHaveValue("");
  const queue=page.getByRole('group',{name:'Comandos de Compras'});
  const filtros=queue.getByRole('button',{name:/^Filtros/});
  if(await filtros.isVisible())await filtros.click();
  await queue.getByLabel('Etapa do fluxo').selectOption('aprovacoes');
  await expect(topo(page)).toHaveValue('a');
  await expect(page.locator(".purchase-queue-table tbody tr")).toHaveCount(1);
  await navigate(page,"Receber");
  await expect(topo(page)).toHaveValue('a');
  await expect(page.locator(".purchase-queue-table tbody tr")).toHaveCount(1);
  await navigate(page,"Aprovações");
  await page.getByRole("button",{name:"Ver aprovação · SC-002"}).click();
  const approval=page.getByRole("dialog",{name:"Aprovação · SC-002"});
  await expect(approval.getByText("Aguardando configuração",{exact:true})).toBeVisible();
  await approval.getByRole("button",{name:"Voltar à fila",exact:true}).click();
  await expect(page.getByRole("button",{name:"Consultar SC-002",exact:true})).toBeFocused();
  await expect(topo(page)).toHaveValue('a');
  expect(app.commands).toEqual([]);
  expect(app.errors).toEqual([]);
});

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']]){
 test(`Ver aprovação abre a etapa e preserva o recorte em ${width}px · ${theme}`,async({page},info)=>{
  await page.setViewportSize({width,height:844});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const app=await enter(page,{prepare:state=>{
   const pending=state.solicitacoesCompra[1];
   pending.numero='SC-0005';
   const configured={...pending,id:'configured',numero:'SC-0006',aprovacaoInstanciaId:'configured-approval'};
   const other={...configured,id:'other-request',numero:'SC-0007',aprovacaoInstanciaId:'other-approval'};
   state.solicitacoesCompra.push(configured,other);
   const stage={id:'compra',nome:'Aprovação de materiais',ordem:1,modoQuorum:'qualquer'};
   const formal={id:'configured-approval',entidadeTipo:'solicitacaoCompra',entidadeId:configured.id,status:'em_andamento',
    ordemAtual:1,snapshotPolitica:{etapas:[stage]},resultadosEtapas:[{etapaId:stage.id,status:'em_andamento',
     vencimentoEm:'2026-10-27T15:00:00Z',aprovadoresElegiveis:[PROFILE]}]};
   state.instanciasAprovacao=[
    {id:'apr',entidadeTipo:'solicitacaoCompra',entidadeId:pending.id,status:'em_andamento',
     resultadosEtapas:[{etapaId:'fila_administrativa',status:'em_andamento',aprovadoresElegiveis:[PROFILE]}]},
    formal,{...formal,id:'other-approval',entidadeId:other.id,
     resultadosEtapas:[{...formal.resultadosEtapas[0],aprovadoresElegiveis:[{id:'other',nome:'Outro aprovador'}]}]},
   ];
  }});
  await selectWork(page);
  const search=page.getByLabel('Buscar na fila');
  await search.fill('SC-0005');
  await page.getByRole('button',{name:'Ver aprovação · SC-0005'}).click();
  const panel=page.getByRole('dialog');
  await expect(panel).toHaveAccessibleName('Aprovação · SC-0005');
  await expect(panel.getByText(/Peça à Administração/)).toBeVisible();
  await expect(panel.getByRole('region',{name:'Fila administrativa'})).toBeVisible();
  await expect(panel.getByRole('button',{name:'Aprovar',exact:true})).toHaveCount(0);
  await panel.screenshot({path:info.outputPath('aprovacao-sem-configuracao.png')});
  await panel.getByRole('button',{name:'Voltar à fila'}).click();
  await expect(search).toHaveValue('SC-0005');
  await search.fill('SC-0007');
  await page.getByRole('button',{name:'Consultar SC-0007',exact:true}).click();
  await page.getByRole('dialog',{name:'Compra · SC-0007'}).getByRole('button',{name:'Ver aprovação',exact:true}).click();
  await expect(panel).toHaveAccessibleName('Aprovação · SC-0007');
  await expect(panel.getByText(/Outro aprovador/)).toBeVisible();
  await expect(panel.getByRole('button',{name:'Aprovar',exact:true})).toHaveCount(0);
  await panel.getByRole('button',{name:'Voltar à fila'}).click();
  await search.fill('SC-0006');
  await page.getByRole('button',{name:'Ver aprovação · SC-0006'}).click();
  await expect(panel.getByRole('region',{name:'Aprovação de materiais'})).toContainText('27/10/2026');
  await expect(panel.getByRole('button',{name:'Reprovar',exact:true})).toBeDisabled();
  const rejectionReason=panel.getByLabel('Motivo da reprovação');
  await rejectionReason.fill('Conferir quantidade solicitada.');
  await expect.poll(()=>rejectionReason.evaluate(field=>{
   const style=getComputedStyle(field);
   const luminance=color=>color.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number)
    .map(value=>value/255).map(channel=>channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4)
    .reduce((sum,channel,index)=>sum+channel*[0.2126,0.7152,0.0722][index],0);
   const values=[luminance(style.color),luminance(style.backgroundColor)];
   return (Math.max(...values)+0.05)/(Math.min(...values)+0.05);
  })).toBeGreaterThanOrEqual(4.5);
  await expect(panel.getByRole('button',{name:'Reprovar',exact:true})).toBeEnabled();
  expect(app.commands).toEqual([]);
  await panel.screenshot({path:info.outputPath('aprovacao-etapa-ativa.png')});
  await panel.getByRole('button',{name:'Aprovar',exact:true}).click();
  await expect(panel.getByText('Aprovada',{exact:true})).toBeVisible();
  await panel.getByText('Histórico de decisões',{exact:true}).click();
  await expect(panel.getByText(/Administrador QA · Aprovação/)).toBeVisible();
  expect(app.commands).toHaveLength(1);
  expect(app.commands[0].payload).toMatchObject({instanciaId:'configured-approval',etapaId:'compra',decisao:'aprovado'});
  await panel.getByRole('button',{name:'Voltar à fila'}).click();
  await expect(search).toHaveValue('SC-0006');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect(app.errors).toEqual([]);
 });
}

test("receber parcialmente a prazo atualiza estoque e saldo sem registrar pagamento",async({page})=>{
  const app=await enter(page);await selectWork(page);await navigate(page,"Receber");
  await page.getByRole("button",{name:"Receber materiais · PC-001"}).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByRole("note").filter({hasText:"Obra que recebe o material"})).toBeVisible();
  await expect(dialog).not.toContainText("Pagamento já verificado");
  await dialog.getByLabel("Chegou agora (UN)").fill("11");
  await expect(dialog).toContainText("Quantidade acima do saldo. Confira a diferença com o fornecedor");
  await expect(dialog.getByRole("button",{name:"Dar entrada no estoque"})).toBeEnabled();
  await dialog.getByLabel("Chegou agora (UN)").fill("4");
  await expect(dialog).toContainText("saldo após esta entrada: 6 UN");
  await dialog.screenshot({path:test.info().outputPath("recebimento-parcial.png")});
  await dialog.getByRole("button",{name:"Dar entrada no estoque"}).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator(".purchase-save-state")).toContainText("Salvo e confirmado");
  expect(app.state().pedidos.find(order=>order.id==="delivery").itens[0].qtdRecebida).toBe(4);
  expect(app.state().pedidos.find(order=>order.id==="delivery").pagamentos).toEqual([]);
  expect(app.state().movEstoque.filter(movement=>movement.pedidoId==="delivery").reduce((sum,movement)=>sum+movement.qtd,0)).toBe(4);
  await page.reload({waitUntil:"domcontentloaded"});await expect(page.locator(".compras-view .workspace-heading")).toBeVisible();await selectWork(page);await navigate(page,"Receber");
  await page.getByRole("button",{name:"Receber materiais · PC-001"}).click();
  await expect(page.getByRole("dialog").getByLabel("Chegou agora (UN)")).toHaveValue("6");
  expect(app.errors).toEqual([]);
});

for (const width of [390, 1440]) for (const theme of ["marcell", "noite"]) test(`recebimento sem conversão mantém erro e quantidade na ficha em ${width}px · ${theme}`, async ({ page }, testInfo) => {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(value => localStorage.setItem("arcd-theme", value), theme);
  const app = await enter(page, { prepare(state) {
    Object.assign(state.pedidos.find(order => order.id === "delivery").itens[0], { unidadeCompra: "SC", unidadeRef: "KG", fatorConversao: -1 });
  } });
  await selectWork(page);
  await navigate(page, "Receber");
  const origin = page.getByRole("button", { name: "Consultar PC-001", exact: true });
  await origin.click();
  const quickRecord = page.getByRole("dialog", { name: "Compra · PC-001" });
  await quickRecord.getByRole("button", { name: "Receber materiais", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Receber - PC-001" });
  const quantity = dialog.getByLabel("Chegou agora (SC)");
  await quantity.fill("4.5");
  expect(await quantity.evaluate(input => input.validity.valid)).toBe(true);
  await dialog.getByRole("button", { name: "Dar entrada no estoque" }).click();
  const feedback = dialog.getByRole("alert");
  await expect(feedback).toContainText("Confira a unidade de compra e o conteúdo de cada embalagem");
  await expect(feedback).toContainText("CIMENTO CP II");
  await expect(quantity).toHaveValue("4.5");
  await expect(quantity).toHaveAccessibleDescription(/Confira a unidade de compra/);
  await expect(dialog.getByText(/equivalem a 0 KG/)).toHaveCount(0);
  await expect(dialog).toContainText("saldo após esta entrada: 5,5 SC");
  expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  expect(app.commands).toEqual([]);
  expect(app.state().movEstoque).toEqual([]);
  await dialog.screenshot({ path: testInfo.outputPath("recebimento-conversao-invalida.png") });
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Descartar alterações", exact: true }).click();
  await expect(quickRecord).toBeVisible();
  expect(app.errors).toEqual([]);
});

test("solicitação mantém preenchimento após falha e salva conversão e etapa ao tentar novamente",async({page})=>{
  const app=await enter(page,{failFirstRequest:true});await selectWork(page);
  await page.getByRole("button",{name:"Nova solicitação",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("Data necessária na obra *").fill("2026-10-29");
  await dialog.getByRole("button",{name:"Adicionar somente a esta solicitação"}).click();
  await dialog.getByLabel("Descrição *").fill("ARGAMASSA TESTE");
  await dialog.getByLabel("Unidade *",{exact:true}).fill("KG");
  await dialog.getByRole("combobox",{name:"Unidade de compra",exact:true}).selectOption("SC");
  await dialog.getByLabel("Conteúdo de 1 SC em KG *").fill("20");
  await dialog.getByLabel("Quantidade de compra *").fill("10");
  await dialog.getByLabel("Etapa principal do orçamento").selectOption("foundation");
  await expect(dialog).toContainText("10 SC = 200 KG");
  await dialog.screenshot({path:test.info().outputPath("solicitacao-conversao.png")});
  await dialog.getByRole("button",{name:"Formalizar e enviar para Compras"}).click();
  await expect(dialog.locator(".purchase-save-state")).toContainText("Falha");
  await expect(dialog.getByLabel("Descrição *")).toHaveValue("ARGAMASSA TESTE");
  await dialog.getByRole("button",{name:"Formalizar e enviar para Compras"}).click();
  await expect(dialog).not.toBeVisible();
  const request=app.state().solicitacoesCompra.find(request=>request.itens.some(material=>material.descricaoRef==="ARGAMASSA TESTE"));
  expect(request.itens[0]).toMatchObject({quantidade:10,unidadeCompra:"SC",unidadeRef:"KG",fatorConversao:20,orcNivel1Id:"foundation"});
  expect(request.itens[0].materialId).toBeTruthy();
  expect(app.commands.filter(command=>command.type===OPERATIONAL_COMMAND.PURCHASE_REQUEST_SAVED)).toHaveLength(2);
  expect(app.errors).toEqual([]);
});

test("pedido salva rascunho, encontra material por palavras e confirma persistência",async({page})=>{
  const app=await enter(page);await selectWork(page);
  await page.getByRole("button",{name:"Revisar pedido · PC-002"}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("Previsão de entrega").fill("2026-10-30");
  await dialog.getByLabel("Motivo do ajuste *").fill("Ajuste do prazo com o fornecedor");
  await dialog.getByRole("button",{name:"Salvar rascunho"}).click();
  await expect(dialog).not.toBeVisible();
  expect(app.state().pedidos.find(order=>order.id==="draft").previsao).toBe("2026-10-30");
  await navigate(page,"Pedidos");await page.getByLabel("Buscar pedidos").fill("norte cimento");
  await expect(linhaDoPedido(page,"PC-002")).toBeVisible();
  await expect(linhaDoPedido(page,"PC-001")).toHaveCount(0);
  expect(app.errors).toEqual([]);
});

test("catálogo reutiliza o material existente sem criar uma cópia",async({page})=>{
  const app=await enter(page);await selectWork(page);
  await page.getByRole("button",{name:"Nova solicitação",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("Data necessária na obra *").fill("2026-10-29");
  await dialog.getByLabel("Pesquisar no catálogo").fill("ii cimento");
  await dialog.getByRole("button",{name:/MAT-1 CIMENTO CP II Adicionar/}).click();
  await dialog.getByLabel("Quantidade de compra *").fill("12");
  await dialog.getByRole("button",{name:"Formalizar e enviar para Compras"}).click();
  await expect(dialog).not.toBeVisible();
  expect(app.state().materiais).toHaveLength(2);
  expect(app.state().solicitacoesCompra.at(-1).itens[0].materialId).toBe("cement");
  expect(app.errors).toEqual([]);
});

test("solicitação vira cotação e pedido com material, quantidade e apropriação preservados",async({page})=>{
  const app=await enter(page);await selectWork(page);
  await page.getByRole("button",{name:"Analisar solicitação · SC-001"}).click();
  await (await abrirSolicitacao(page,"SC-001")).getByRole("button",{name:"Cotar item",exact:true}).click();
  let dialog=page.getByRole("dialog",{name:"Nova cotação"});
  await dialog.getByRole("combobox",{name:"Fornecedor 1",exact:true}).selectOption("central");
  await dialog.getByRole("combobox",{name:"Fornecedor 2",exact:true}).selectOption("norte");
  await precosDaMatriz(dialog).nth(0).fill("20");
  await precosDaMatriz(dialog).nth(1).fill("25");
  await abrirCondicoesDaMatriz(dialog);
  for(const label of ["Frete (R$)","Desconto (R$)","Impostos adicionais (R$)","Outras despesas (R$)"]){
    await dialog.getByLabel(label,{exact:true}).nth(0).fill("0");
    await dialog.getByLabel(label,{exact:true}).nth(1).fill("0");
  }
  await dialog.screenshot({path:test.info().outputPath("cotacao-comparacao.png")});
  await dialog.getByRole("button",{name:"Salvar cotação",exact:true}).click();
  await expect(dialog).not.toBeVisible();
  await voltarALista(page);
  const quote=app.state().cotacoes.find(quote=>quote.solicitacaoId==="req");
  expect(quote.itens[0]).toMatchObject({materialId:"cement",qtd:10,orcNivel1Id:"foundation"});
  await navigate(page,"Cotar");
  await page.getByLabel("Buscar cotações",{exact:true}).fill("SC-001");
  await page.getByLabel('Situação da cotação',{exact:true}).selectOption('aberta');
  const quoteRow=page.locator(`[id="purchase-record-${quote.id}"]`);
  await quoteRow.getByRole('button',{name:/^Comparar propostas · /}).click();
  await quoteRow.locator('.quote-workspace-heading').getByRole("button",{name:"Decidir e gerar pedidos"}).click();
  dialog=page.getByRole("dialog");
  const chosenProposal=quote.propostas.find(proposal=>proposal.fornecedorId==="central");
  expect(chosenProposal).toBeDefined();
  await dialog.getByRole("combobox",{name:"Fornecedor · CIMENTO CP II · 10 UN",exact:true}).selectOption(chosenProposal.id);
  await expect(dialog.getByRole("button",{name:"Gerar pedidos",exact:true})).toBeEnabled();
  await dialog.getByRole("button",{name:"Gerar pedidos",exact:true}).click();
  await expect(dialog).not.toBeVisible();
  const order=app.state().pedidos.find(order=>order.cotacaoId===quote.id);
  expect(order).toMatchObject({obraId:"a",fornecedorId:"central"});
  expect(order.itens[0]).toMatchObject({materialId:"cement",qtd:10,precoUnit:20,orcNivel1Id:"foundation"});
  await expect(page.locator('[data-record^="pedidos:"]')).toHaveCount(1);
  await page.getByRole('button',{name:`Voltar para cotação ${codigoDeCotacao(quote)}`,exact:true}).click();
  await expect(page.getByLabel('Situação da cotação',{exact:true})).toHaveValue('aberta');
  await expect(page.getByText('A cotação de origem está fora dos filtros atuais. O recorte foi preservado.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Mostrar cotação de origem',exact:true}).click();
  await expect(quoteRow).toBeVisible();await expect(quoteRow).toContainText('Decisão concluída');
  expect(app.errors).toEqual([]);
});

test("pagamento direto do cliente continua separado da entrega e do caixa da empresa",async({page})=>{
  const app=await enter(page);
  const delivery=page.locator(".purchase-queue-table tbody tr").filter({hasText:"PC-003"});
  await expect(delivery).toContainText("Pago");
  await expect(delivery.getByRole("button",{name:"Receber materiais · PC-003"})).toBeVisible();
  await navigate(page,"Pagamentos");
  await expect(page.locator(".compras-funding")).toContainText("Cliente direto");
  await expect(page.locator(".compras-funding")).toContainText("75,00");
  expect(app.state().pedidos.find(order=>order.id==="other").pagamentos[0]).toMatchObject({origem:"cliente_direto",conciliado:true});
  expect(app.state().transacoes).toEqual([]);
  expect(app.errors).toEqual([]);
});

test("engenharia consulta propostas sem ganhar ações de decisão de Compras",async({page})=>{
  const app=await enter(page,{role:"engenheiro"});
  await navigate(page,"Cotar");
  await page.locator("#purchase-record-quote").getByRole('button',{name:'Comparar propostas · COT-001',exact:true}).click();
  await expect(page.getByRole("button",{name:"Decidir e gerar pedidos"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Editar mapa"})).toHaveCount(0);
  // Excluir fica só no menu ⋯, que Engenharia não recebe.
  await expect(page.getByRole("button",{name:/^(Mais ações da cotação|Excluir cotação)/})).toHaveCount(0);
  expect(app.errors).toEqual([]);
});

for(const width of [390,768,1280,1440])test(`layout, teclado e filtros em ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:1000});const app=await enter(page);await selectWork(page);
  await expect(page.getByRole("button",{name:"Receber materiais · PC-001"})).toBeVisible();
  if(width<768){
    const selector=page.getByRole("combobox",{name:"Fluxo de compras",exact:true});
    await expect(selector).toBeInViewport();
    await expect(selector.locator('optgroup[label="Áreas de trabalho"] option')).toHaveCount(7);
  }else{
    await expect(page.getByRole("navigation",{name:"Fluxo de compras"}).getByRole("button")).toHaveCount(7);
    for(const button of await page.getByRole("navigation",{name:"Fluxo de compras"}).getByRole("button").all()){
      await button.scrollIntoViewIfNeeded();await expect(button).toBeInViewport();
    }
  }
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
  expect(overflow,"a página não deve transbordar horizontalmente").toBe(false);
  const search=page.getByLabel("Buscar na fila");await search.focus();await page.keyboard.type("horizonte");
  await expect(page.getByText("Nada encontrado para “horizonte”",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Limpar busca",exact:true}).last().click();
  await expect(search).toHaveValue("");await expect(page.getByRole("button",{name:"Receber materiais · PC-001"})).toBeVisible();
  await page.screenshot({path:test.info().outputPath(`compras-${width}.png`),fullPage:true});
  expect(app.errors).toEqual([]);
});

test("formulários no celular cabem na tela e protegem alterações ao sair",async({page})=>{
  await page.setViewportSize({width:390,height:844});const app=await enter(page);await selectWork(page);
  await page.getByRole("button",{name:"Nova solicitação",exact:true}).click();
  let dialog=page.getByRole("dialog");
  await dialog.getByRole("button",{name:"Adicionar somente a esta solicitação"}).click();
  await dialog.getByLabel("Descrição *").fill("Material de teste");
  expect(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth+1)).toBe(true);
  await dialog.screenshot({path:test.info().outputPath("solicitacao-mobile.png")});
  await dialog.getByRole("button",{name:"Fechar",exact:true}).click();
  await page.getByRole("button",{name:"Continuar editando",exact:true}).click();
  await expect(dialog.getByLabel("Descrição *")).toHaveValue("Material de teste");
  await dialog.getByRole("button",{name:"Fechar",exact:true}).click();
  await page.getByRole("button",{name:"Descartar alterações",exact:true}).click();
  await page.getByRole("button",{name:"Comparar propostas · COT-001",exact:true}).click();
  await page.getByRole("button",{name:"Editar mapa",exact:true}).click();
  dialog=page.getByRole("dialog");
  expect(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth+1)).toBe(true);
  await dialog.screenshot({path:test.info().outputPath("cotacao-mobile.png")});
  expect(app.errors).toEqual([]);
});

test("comparativo por obra ordena por risco, abre a obra escolhida e explica a falta de baseline",async({page})=>{
  const app=await enter(page);
  await page.getByText("Comparar compras por obra",{exact:true}).click();
  const table=page.locator(".purchase-work-table");
  await expect(table).toBeVisible();
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await expect(table.locator("tfoot")).toContainText("Todas as obras (2)");
  await expect(page.getByText("2 de 2 obras sem orçamento de controle")).toBeVisible();

  await page.getByRole("button",{name:"Abrir compras de Residencial Horizonte",exact:true}).click();
  await expect(topo(page)).toHaveValue('b');
  await expect(page.locator(".purchase-work-table")).toHaveCount(0);
  await expect(page.locator(".purchase-queue-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".purchase-queue-table tbody tr").first()).toContainText("PC-003");

  // Obra com orçamento em rascunho: o motivo real é "sem baseline aprovada", não "sem orçamento".
  await selectWork(page);
  const tools=page.locator("details.purchase-tools");
  const openOrcado=async()=>{
    await openTool(page,"Orçado x comprado");
    // O menu fecha ao escolher e não cobre o conteúdo; o botão mostra onde você está.
    if(await tools.isVisible()){
      await expect(tools.locator("summary")).toHaveText("Consultas e cadastros · Orçado x comprado");
      await expect.poll(()=>tools.evaluate(element=>element.open)).toBe(false);
    }
  };
  await openOrcado();
  await expect(page.getByRole("status").filter({hasText:"Sem orçamento de controle."})).toBeVisible();

  // Em "Todas as obras" o orçado × comprado vira o comparativo, não um beco sem saída.
  await topo(page).selectOption('');
  await openOrcado();
  await expect(page.getByRole("heading",{name:"Orçado × comprado por obra"})).toBeVisible();
  await page.getByRole("button",{name:"Abrir compras de Residencial Alameda",exact:true}).click();
  await expect(topo(page)).toHaveValue('a');
  await expect(page.getByRole("status").filter({hasText:"Sem orçamento de controle."})).toBeVisible();
  expect(app.errors).toEqual([]);
});

test("orçado × comprado mostra o maior estouro primeiro, a barra proporcional e os pedidos da etapa",async({page})=>{
  const app=await enter(page,{prepare:state=>{
    state.orcamentos=[{id:"budget",obraId:"a",nome:"Orçamento aprovado",versionStatus:"aprovado",status:"aprovado",
      etapas:[{id:"foundation",nome:"FUNDAÇÕES",parentId:"",ordem:1},{id:"paint",nome:"PINTURA",parentId:"",ordem:2},{id:"roof",nome:"COBERTURA",parentId:"",ordem:3}],
      itens:[{id:"f",etapaId:"foundation",quantidade:1,precoUnit:1000},{id:"p",etapaId:"paint",quantidade:1,precoUnit:100},{id:"r",etapaId:"roof",quantidade:1,precoUnit:10000}]}];
    state.budgetBaselines=[{id:"bl",obraId:"a",tipo:"controle",ativo:true,budgetId:"budget"}];
    // PC-001 (enviado): R$ 250 na fundação (25%). PC-004: R$ 2.000 na pintura (2.000%) e R$ 1.050 na cobertura.
    state.pedidos.push({id:"paint-order",numero:"PC-004",obraId:"a",fornecedorId:"norte",status:"enviado",data:"2026-10-21",previsao:"2026-10-25",
      origemPagamento:"empresa",pagamentos:[],itens:[{...item("pi","cement",80,25),orcNivel1Id:"paint"},{...item("ri","cement",42,25),orcNivel1Id:"roof"}]});
  }});
  await selectWork(page);
  const tools=page.locator("details.purchase-tools");
  await openTool(page,"Orçado x comprado");

  const etapas=page.locator(".orc-etapa");
  await expect(etapas).toHaveCount(3);
  await expect(etapas.nth(0)).toContainText("PINTURA");
  await expect(etapas.nth(0)).toHaveAttribute("data-alerta","estourou");
  await expect(etapas.nth(1)).toContainText("FUNDAÇÕES");
  await expect(etapas.nth(2)).toContainText("COBERTURA");

  // 2.000%: o trecho vermelho ocupa 95% da barra.
  const excesso=etapas.nth(0).locator("[data-segmento=excesso]");
  await expect(excesso).toBeVisible();
  const largura=await excesso.evaluate(el=>el.getBoundingClientRect().width/el.parentElement.getBoundingClientRect().width);
  expect(largura).toBeGreaterThan(0.94);
  expect(largura).toBeLessThan(0.96);
  await expect(etapas.nth(1).locator("[data-segmento=excesso]")).toHaveCount(0);

  // Detalhe: a fundação lista o pedido enviado e o rascunho separado.
  await etapas.nth(1).getByText("Ver os 2 pedidos desta etapa").click();
  await expect(etapas.nth(1).locator("li")).toHaveCount(2);
  await expect(etapas.nth(1).locator("li").nth(0)).toContainText("PC-001");
  await expect(etapas.nth(1).locator("li").nth(0)).toContainText("Depósito Central");
  await expect(etapas.nth(1).locator("li").nth(1)).toContainText("PC-002");
  await expect(etapas.nth(1).locator("li").nth(1)).toContainText("(não comprometido)");
  await etapas.nth(0).getByText("Ver o pedido desta etapa").click();
  await expect(etapas.nth(0).locator("li")).toContainText("PC-004");
  await expect(etapas.nth(0).locator("li")).toContainText("R$ 2.000,00");
  expect(app.errors).toEqual([]);
});

test("cabeçalho compacto mostra a primeira linha da fila em 1000 px e o menu não repete nomes das abas",async({page})=>{
  await page.setViewportSize({width:1280,height:1000});
  const app=await enter(page);
  await selectWork(page);
  // Obra e ações ficam na barra de comandos, logo abaixo do título.
  await expect(topo(page)).toHaveValue("a");await expect(page.getByRole("group",{name:"Comandos de Compras"}).locator("#cmp-escopo")).toContainText("Residencial Alameda");
  const primeira=page.locator(".purchase-queue-table tbody tr").first();
  await expect(primeira).toBeVisible();
  const caixa=await primeira.boundingBox();
  expect(caixa.y+40).toBeLessThan(1000);
  // "Fila de trabalho" aparece uma vez (na navegação); o painel tem título próprio.
  await expect(page.locator("#compras-area-atual")).toHaveAttribute("data-compact","true");
  await expect(page.locator("#compras-area-atual h3")).toHaveText("Fila de trabalho");
  const titulo=await page.locator("#compras-area-atual h3").boundingBox();
  expect(titulo.width*titulo.height).toBeLessThanOrEqual(1);

  // Menu lateral de Compras e abas internas: nenhum nome igual para telas diferentes.
  const grupo=page.locator(".arcd-sidebar .nav-grp-hd").filter({hasText:/^Compras/});
  const corpo=grupo.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
  const menu=(await corpo.locator(".nav-item").allInnerTexts()).map(texto=>texto.trim());
  expect(menu).toContain("Curva e preços");
  expect(menu).not.toContain("Cotações");
  const tools=page.locator("details.purchase-tools");
  await tools.locator("summary").click();
  const abas=[
    ...(await page.getByRole("navigation",{name:"Fluxo de compras"}).getByRole("button").allInnerTexts()).map(texto=>texto.split("\n")[0].trim()),
    ...(await tools.getByRole("button").allInnerTexts()).map(texto=>texto.trim()),
  ];
  expect(abas).toContain("Cadastro de fornecedores");
  expect(abas.filter(aba=>aba!=="Compras"&&menu.includes(aba))).toEqual([]);

  // A área de pagamentos tem o mesmo nome na navegação e no título.
  await tools.locator("summary").click();
  await navigate(page,"Pagamentos");
  await expect(page.locator("#compras-area-atual h3")).toHaveText(/^Pagamentos/);
  expect(app.errors).toEqual([]);
});

test("pedidos: uma linha por documento, uma ação principal no detalhe, destrutivas só no menu ⋯ e filtros por status, fornecedor, atraso e obra",async({page})=>{
  await page.setViewportSize({width:1280,height:1000});
  const app=await enter(page,{prepare:state=>{
    // PC-001 já foi enviado ao fornecedor por WhatsApp: o menu oferece "Reenviar", não "Enviar".
    state.pedidos[0].envios=[{id:"env1",canal:"whatsapp",data:"2026-10-21"}];
    state.fornecedores[0].telefone="11999990000";
  }});
  await navigate(page,"Pedidos");
  const nomesVisiveis=async()=>(await page.locator('[data-record^="pedidos:"] .purchase-document-open').evaluateAll(els=>els.map(el=>`Pedido ${el.textContent.replace(/\s*Ver detalhes$/,"").split(" · ").pop()}`))).sort();
  // Fechado, o documento não monta itens nem ações além do menu.
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByRole("button",{name:/Receber material|Revisar pedido|Ficha completa/})).toHaveCount(0);

  // Uma ação principal, uma consulta secundária e o menu de ações adicionais.
  const enviado=await abrirPedido(page,"PC-001");
  await expect(enviado.locator(".purchase-order-actions").getByRole("button")).toHaveCount(3);
  await expect(enviado.getByRole("button",{name:"Ficha completa · notas e anexos",exact:true})).toBeVisible();
  await expect(enviado.getByRole("button",{name:"Receber material"})).toBeVisible();
  await expect(enviado.getByRole("button",{name:/Cancelar pedido|Excluir definitivamente|Enviar ao fornecedor|Reenviar/})).toHaveCount(0);
  await voltarALista(page);
  // Rascunho: a ação principal é revisar.
  const rascunho=await abrirPedido(page,"PC-002");
  await expect(rascunho.locator(".purchase-order-actions").getByRole("button")).toHaveCount(3);
  await expect(rascunho.getByRole("button",{name:"Ficha completa · notas e anexos",exact:true})).toBeVisible();
  await expect(rascunho.getByRole("button",{name:"Revisar pedido"})).toBeVisible();
  await expect(rascunho.getByRole("button",{name:"Receber material"})).toHaveCount(0);
  await voltarALista(page);

  // Menu por teclado: abre no primeiro item, navega, Esc fecha e o foco volta ao botão.
  const gatilho=linhaDoPedido(page,"PC-001").getByRole("button",{name:"Mais ações do pedido PC-001"});
  await gatilho.focus();
  await page.keyboard.press("ArrowDown");
  const menu=page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  const itens=(await menu.getByRole("menuitem").allInnerTexts()).map(texto=>texto.trim());
  expect(itens).toContain("Reenviar ao fornecedor");
  expect(itens).not.toContain("Enviar ao fornecedor");
  expect(itens.slice(-2)).toEqual(["Cancelar pedido…","Excluir definitivamente…"]);
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitem",{name:"Excluir definitivamente…"})).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(gatilho).toBeFocused();

  // Excluir continua pedindo motivo e a confirmação digitada (agora a partir do menu).
  await gatilho.click();
  await menu.getByRole("menuitem",{name:"Excluir definitivamente…"}).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog).toContainText("Excluir compra · PC-001");
  await expect(dialog.getByLabel("Digite PC-001 para confirmar *")).toBeVisible();
  await dialog.getByRole("button",{name:"Fechar",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  expect(app.state().pedidos.map(order=>order.id)).toContain("delivery");

  // Filtros: status, fornecedor, atraso e obra se combinam, com contagem e "Limpar filtros".
  const filtros=page.getByRole("group",{name:"Filtros de pedidos"});
  await expect(page.getByText("3 pedidos",{exact:true})).toBeVisible();
  if(!await filtros.getByLabel("Situação",{exact:true}).isVisible())await filtros.getByRole('button',{name:/^Filtros/}).click();
  await filtros.getByLabel("Situação",{exact:true}).selectOption("rascunho");
  expect(await nomesVisiveis()).toEqual(["Pedido PC-002"]);
  await filtros.getByLabel("Situação",{exact:true}).selectOption("a_receber");
  expect(await nomesVisiveis()).toEqual(["Pedido PC-001","Pedido PC-003"]);
  await filtros.getByLabel("Fornecedor",{exact:true}).selectOption("central");
  await filtros.getByLabel("Obra",{exact:true}).selectOption("b");
  expect(await nomesVisiveis()).toEqual(["Pedido PC-003"]);
  await filtros.getByRole("button",{name:"Limpar filtros"}).click();
  await expect(page.getByText("3 pedidos",{exact:true})).toBeVisible();
  await filtros.getByLabel(/Só entregas atrasadas/).check();
  expect(await nomesVisiveis()).toEqual(["Pedido PC-003"]);
  await expect(linhaDoPedido(page,"PC-003").getByText("Atrasado há 2 dias")).toBeVisible();
  // Atrasado com telefone do fornecedor: "Cobrar entrega" está no menu, como link do WhatsApp.
  await linhaDoPedido(page,"PC-003").getByRole("button",{name:"Mais ações do pedido PC-003"}).click();
  const cobrar=page.getByRole("menuitem",{name:"Cobrar entrega"});
  await expect(cobrar).toHaveAttribute("href",/wa\.me\/.*11999990000/);
  await page.keyboard.press("Escape");
  await filtros.getByRole("button",{name:"Limpar filtros"}).click();
  await filtros.getByLabel("Fornecedor",{exact:true}).selectOption("central");
  await filtros.getByLabel("Situação",{exact:true}).selectOption("cancelado");
  await expect(page.getByText("Nenhum resultado com estes filtros")).toBeVisible();
  expect(app.errors).toEqual([]);
});

test("pedidos: engenharia não ganha 'Enviar', 'Registrar aceite' nem 'Excluir' no menu",async({page})=>{
  const app=await enter(page,{role:"engenheiro"});
  await navigate(page,"Pedidos");
  const gatilho=linhaDoPedido(page,"PC-001").getByRole("button",{name:"Mais ações do pedido PC-001"});
  await gatilho.click();
  const itens=(await page.getByRole("menu").getByRole("menuitem").allInnerTexts()).map(texto=>texto.trim());
  expect(itens).not.toContain("Enviar ao fornecedor");
  expect(itens).not.toContain("Reenviar ao fornecedor");
  expect(itens).not.toContain("Registrar aceite");
  expect(itens).not.toContain("Excluir definitivamente…");
  expect(app.errors).toEqual([]);
});

for(const width of [390,768,1280,1440])test(`pedidos: linhas, menu ⋯ e filtros sem rolagem lateral em ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  const app=await enter(page);
  await navigate(page,"Solicitar");
  await expect(page.locator('[data-record^="solicitacoes:"]').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await navigate(page,"Pedidos");
  const gatilho=linhaDoPedido(page,"PC-003").getByRole("button",{name:"Mais ações do pedido PC-003"});
  await gatilho.click();
  const menu=page.getByRole("menu");
  await expect(menu).toBeVisible();
  const caixa=await menu.boundingBox();
  expect(caixa.x).toBeGreaterThanOrEqual(0);
  expect(caixa.x+caixa.width).toBeLessThanOrEqual(width);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),"a página não deve transbordar horizontalmente").toBe(false);
  if(width===390)expect((await gatilho.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.screenshot({path:test.info().outputPath(`pedidos-${width}.png`),fullPage:true});
  await page.keyboard.press("Escape");
  expect(app.errors).toEqual([]);
});

test("fila agrupada por fornecedor cobra três entregas atrasadas numa só visão e mostra valores em R$",async({page})=>{
  const app=await enter(page,{prepare:state=>{
    state.fornecedores[0].telefone="81999990000";
    const atrasado=(id,numero,obraId,previsao)=>({id,numero,obraId,fornecedorId:"central",status:"enviado",data:"2026-10-10",previsao,
      origemPagamento:"empresa",pagamentos:[],itens:[item(`${id}-i`,"cement",4,50)]});
    state.pedidos.push(atrasado("late-1","PC-010","a","2026-10-19"),atrasado("late-2","PC-011","b","2026-10-20"));
  }});
  const fila=page.locator(".purchase-workspace");
  await expect(fila.locator(".purchase-queue-metrics")).toContainText("R$");
  if(!await fila.getByLabel("Agrupar por").isVisible())await fila.getByRole('button',{name:/^Filtros/}).click();
  await fila.getByLabel("Agrupar por").selectOption("fornecedor");
  const grupos=fila.locator("tbody.purchase-group");
  const central=grupos.first();
  await expect(central).toHaveAttribute("data-group","Depósito Central");
  await expect(central.locator(".purchase-group-row")).toContainText("3 atrasados");
  await expect(central.locator("tr:not(.purchase-group-row)")).toHaveCount(4);
  const cobrar=central.getByRole("link",{name:"Cobrar as 3 entregas atrasadas"});
  await expect(cobrar).toBeVisible();
  const texto=decodeURIComponent((await cobrar.getAttribute("href")).split("text=")[1]);
  expect(texto).toContain("3 pedidos atrasados");
  for(const numero of ["PC-003","PC-010","PC-011"])expect(texto).toContain(`Pedido ${numero}`);
  expect(texto).not.toContain("PC-001");
  // Fornecedor sem telefone ou sem atraso não ganha botão de cobrança.
  await expect(fila.locator('tbody[data-group="Materiais Norte"] .purchase-group-charge')).toHaveCount(0);

  await fila.getByLabel("Agrupar por").selectOption("obra");
  await expect(grupos).toHaveCount(2);
  await expect(fila.locator(".purchase-group-charge")).toHaveCount(0);
  // Limpar filtros mantém o agrupamento escolhido.
  await fila.getByLabel("Prazo").selectOption("overdue");
  await fila.getByRole("button",{name:"Limpar filtros"}).first().click();
  await expect(fila.getByLabel("Agrupar por")).toHaveValue("obra");
  expect(app.errors).toEqual([]);
});

test("'Chegou' na tela da obra abre o mesmo recebimento de Compras, preenchido e aceitando parcial",async({page})=>{
  const app=await enter(page);
  if(page.viewportSize().width<1100){
    await page.getByRole('button',{name:'Abrir Obras e projetos',exact:true}).click();
    await page.getByRole('combobox',{name:'Telas de Obras e projetos',exact:true}).selectOption({label:'Obras'});
  }else{
    const sidebar=page.locator(".arcd-sidebar");
    const grupo=sidebar.locator(".nav-grp-hd").filter({hasText:/^Obras e projetos/});
    const corpo=grupo.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
    if(!await corpo.isVisible())await grupo.click();
    await corpo.locator(".nav-item").filter({hasText:/^Obras$/}).click();
  }
  await page.getByRole('heading',{name:'Residencial Alameda',exact:true}).click();
  await expect(page.getByText("O material já chegou na obra?")).toBeVisible();
  await page.getByRole("button",{name:"Chegou",exact:true}).click();

  const dialog=page.getByRole("dialog");
  await expect(dialog).toContainText("Confirmar chegada - pedido PC-001");
  // Mesmo modal do "Receber": já vem com tudo o que falta, na unidade de compra.
  await expect(dialog.getByLabel("Chegou agora (UN)")).toHaveValue("10");
  await expect(dialog.locator(".purchase-receipt-payment")).toContainText("R$ 250,00 em aberto. O recebimento não depende dele.");
  // A versão publicada permite registrar a chegada real acima do saldo, com aviso.
  await dialog.getByLabel("Chegou agora (UN)").fill("11");
  await expect(dialog).toContainText("Quantidade acima do saldo. Confira a diferença com o fornecedor");
  await expect(dialog.getByRole("button",{name:/Dar entrada no estoque/})).toBeEnabled();
  await dialog.getByLabel("Chegou agora (UN)").fill("4");
  await dialog.getByRole("button",{name:/Dar entrada no estoque/}).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(()=>app.commands.filter(c=>c.type===OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED).length).toBe(1);
  const comando=app.commands.find(c=>c.type===OPERATIONAL_COMMAND.PURCHASE_RECEIPT_RECORDED);
  expect(comando.payload.receivedQuantities).toEqual({di:4});
  expect(comando.payload.stockEntries[0]).toMatchObject({qtd:4,descricao:"Chegada confirmada - pedido PC-001"});
  expect(app.state().pedidos.find(p=>p.id==="delivery").itens[0].qtdRecebida).toBe(4);
  expect(app.errors).toEqual([]);
});

test("painel separa Resumo de Análises, sem ação destrutiva, e cada exceção abre a lista filtrada",async({page})=>{
  const app=await enter(page);
  const tools=page.locator("details.purchase-tools");
  const abrirPainel=()=>openTool(page,"Mapa gerencial");
  await abrirPainel();
  const painel=page.locator(".compras-management-map");
  await expect(painel.getByRole("tab",{name:"Resumo"})).toHaveAttribute("aria-selected","true");
  await expect(painel.getByText("Exceções para decidir agora")).toBeVisible();
  await expect(painel.getByText("Fluxo de compras e prazos")).toHaveCount(0);
  await expect(painel.getByRole("button",{name:/Excluir/})).toHaveCount(0);

  // Exceção de atraso: abre Pedidos com "só atrasadas" marcado.
  await painel.getByRole("button",{name:/entrega\(s\) atrasada\(s\)/}).click();
  await expect(page.locator(".purchase-order-filters__toggle input")).toBeChecked();
  await expect(page.locator(".purchase-order-count")).toContainText("1 pedido de 3");

  // Exceção de pedidos sem concorrência: abre a lista exata, com a origem visível.
  await abrirPainel();
  await painel.getByRole("button",{name:/sem concorrência registrada/}).click();
  // Só pedido enviado conta (o rascunho PC-002 fica de fora).
  // A nota Escopo da barra também é role=note: a da exceção é a que tem o botão de voltar.
  const excecao=page.getByRole("note").filter({has:page.getByRole("button",{name:"Ver todos os pedidos"})});
  await expect(excecao).toContainText("2 pedido(s) sem concorrência registrada");
  await expect(page.locator(".purchase-order-count")).toContainText("2 pedidos de 3");
  await excecao.getByRole("button",{name:"Ver todos os pedidos"}).click();
  await expect(excecao).toHaveCount(0);
  await expect(page.getByRole("note").filter({hasText:"sem concorrência"})).toHaveCount(0);

  // Análises: Kanban e controle dos pedidos, só leitura.
  await abrirPainel();
  await painel.getByRole("tab",{name:"Análises"}).click();
  await expect(painel.getByText("Fluxo de compras e prazos")).toBeVisible();
  await expect(painel.getByText("Veredicto gerencial")).toBeVisible();
  await expect(painel.getByRole("button",{name:/Excluir/})).toHaveCount(0);
  await painel.getByRole("button",{name:"Abrir o pedido PC-001 na aba Pedidos"}).click();
  await expect(page.locator(".purchase-order-count")).toHaveText("1 pedido de 3");
  await expect(linhaDoPedido(page,"PC-001")).toBeVisible();await expect(page.locator('[data-record^="pedidos:"]')).toHaveCount(1);
  expect(app.errors).toEqual([]);
});


for(const theme of ['marcell','noite'])test(`ficha conjunta mostra custo final, pedidos e notas com anexos no celular · ${theme}`,async({page},info)=>{
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const app=await enter(page,{prepare:state=>{
    state.cotacoes[0].propostas.forEach((p,index)=>{p.custoFinal={frete:index?0:100,desconto:0,impostos:0,despesas:0};p.condicoesPagamento="30 dias";});
    state.cotacoes[0].solicitacaoId="req";
    state.cotacoes[0].solicitacaoItemId="ri";
    state.cotacoes[0].orcNivel1Id="foundation";
    state.pedidos[0].cotacaoId="quote";state.pedidos[1].cotacaoId="quote";
    state.pedidos[0].itens[0].solicitacaoItemId="ri";
    state.pedidos[1].itens[0].solicitacaoItemId="ri";
    state.budgetBaselines=[{obraId:"a",tipo:"controle",ativo:true,budgetId:"budget"}];
    state.orcamentos[0].itens=[{id:"budget-item",codigo:"MAT-1",etapaId:"foundation",quantidade:10,precoUnit:100}];
    state.notasFiscais=[{id:"nf-dossier",pedidoId:"delivery",obraId:"a",fornecedorId:"central",numero:"NF-TESTE-123",status:"aprovada",emissao:"2026-10-20",vencimento:"2026-11-20",valorBruto:250,valorLiquido:250,
      itensNota:[{nItem:1,pedidoItemId:"di",descricao:"CIMENTO CP II",qtd:8,unidade:"UN",precoUnit:25}],
      documentos:[{id:"doc",nome:"nota.pdf",legenda:"DANFE de teste",url:"https://example.test/nota.pdf"}]}];
  }});
  await page.route("https://example.test/**",route=>route.fulfill({contentType:"application/pdf",body:samplePdf(),headers:{'access-control-allow-origin':'*'}}));
  await selectWork(page);await navigate(page,"Pedidos");
  await (await abrirPedido(page,"PC-001")).getByRole("button",{name:"Ficha completa · notas e anexos",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Ficha completa da compra conjunta"});
  await expect(dialog.getByRole("heading",{name:"Ficha completa da compra conjunta",exact:true})).toBeVisible();
  await expect(dialog.getByRole("heading",{name:"NF NF-TESTE-123 · aprovada",exact:true})).toBeVisible();
  await expect(dialog.getByRole("heading",{name:/PC-002/})).toBeVisible();
  await expect(dialog.getByText(/PC-003/)).toHaveCount(0);
  await expect(dialog.getByText("Menor custo final",{exact:true})).toBeVisible();
  await dialog.getByRole("button",{name:"Visualizar",exact:true}).click();
  await expect(dialog.locator('.document-evidence canvas')).toBeVisible();
  await expect(dialog.locator('.document-evidence').getByRole('link',{name:'Abrir original em nova aba',exact:true})).toHaveAttribute('href','https://example.test/nota.pdf');
  await page.screenshot({path:"test-results/compras-ficha-desktop.png",fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await dialog.getByRole("button",{name:"Conferência",exact:true}).click();
  const quantities=dialog.getByRole("region",{name:"Quantidades e divergências da compra"});
  await expect(quantities.getByRole("heading",{name:"Quantidades por item"})).toBeInViewport();
  await expect(quantities.locator("dt").filter({hasText:/^Faturado vinculado$/}).locator("+ dd")).toHaveText("8 UN");
  await expect(quantities).toContainText("quantidade faturada acima da recebida em NF NF-TESTE-123");
  await page.screenshot({path:info.outputPath("recebimento-fiscal-mobile.png"),animations:"disabled"});
  await dialog.getByRole("button",{name:"Itens e orçamento",exact:true}).click();
  const trace=dialog.locator('[data-section="trace"]');
  await expect(trace).toBeFocused();
  await trace.getByText("CIMENTO CP II",{exact:true}).click();
  await expect(trace.getByText("Solicitação SC-001 · 10 UN · FUNDAÇÕES",{exact:true})).toBeVisible();
  await expect(trace.getByText("Cotação COT-001 · 10 UN · FUNDAÇÕES",{exact:true})).toBeVisible();
  await expect(trace.getByText(/Pedido PC-001 · 10 UN/)).toBeVisible();
  await expect(trace.getByText(/Pedido PC-002 · 5 UN.*Rascunho/)).toBeVisible();
  await expect(trace.getByText(/Nesta compra R\$\s*250,00 · Comprometido na etapa R\$\s*250,00 de R\$\s*1\.000,00/)).toBeVisible();
  await page.screenshot({path:info.outputPath("itens-e-orcamento-mobile.png"),animations:"disabled"});
  await dialog.getByRole("button",{name:"Custos",exact:true}).click();
  await expect(dialog.locator('[data-section="cost"]')).toBeFocused();
  const comparison=dialog.getByRole("region",{name:"Valores das propostas"});
  expect(await comparison.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.screenshot({path:"test-results/compras-ficha-mobile.png"});
  await dialog.getByRole("button",{name:"Anexos (1)",exact:true}).click();
  await expect(dialog.locator('[data-section="documents"]')).toBeFocused();
  await expect(dialog.getByRole("button",{name:"Visualizar",exact:true})).toBeInViewport();
  await page.screenshot({path:"test-results/compras-anexos-mobile.png"});
  expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
});

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']]){
 test(`rastreio financeiro da compra abre a obrigação e o movimento em ${width}px · ${theme}`,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const app=await enter(page,{prepare:state=>{
   state.pedidos[0].itens[0]={...item('di','cement',10,25,6),unidadeCompra:'CX',fatorConversao:10,
    recebimentos:[{id:'receipt-qa',data:'2026-10-19',qtd:6}]};
   state.movEstoque=[{id:'receipt-stock',receiptId:'receipt-qa',pedidoId:'delivery',pedidoItemId:'di',obraId:'a',
    materialId:'cement',tipo:'entrada',qtd:60,qtdCompra:6,unidadeRef:'UN',unidadeCompra:'CX',fatorConversao:10,data:'2026-10-19'}];
   const payment={id:'partial',valor:100,data:'2026-10-20',origem:'empresa',transacaoId:'bank-order',conciliado:true,
    comprovantes:[{id:'proof-qa',nome:'Comprovante QA',url:'https://example.test/comprovante.pdf'}]};
   state.notasFiscais=[{id:'purchase-invoice',numero:'NF-901',obraId:'a',pedidoId:'delivery',fornecedorId:'central',status:'aprovada',
    emissao:'2026-10-20',vencimento:'2026-10-30',valorBruto:250,valorLiquido:250,aprovadoPor:'Financeiro QA',pagamentos:[payment],
    itensNota:[{nItem:1,pedidoItemId:'di',descricao:'CIMENTO CP II',qtd:40,unidade:'UN',precoUnit:2.5},
     {nItem:2,descricao:'Item fiscal sem vínculo de origem',qtd:60,unidade:'UN'}]},
    {id:'other-invoice',numero:'NF-FORA',obraId:'a',status:'aprovada',emissao:'2026-10-20',valorBruto:95}];
   state.transacoes=[{id:'bank-order',data:'2026-10-20',descricao:'Saída do pedido em teste',valor:-100,status:'conciliado'},
    {id:'unlinked',data:'2026-10-20',descricao:'Saída de outro registro',valor:-100,status:'conciliado'}];
  }});
  await page.route('https://example.test/comprovante.pdf',route=>route.fulfill({contentType:'application/pdf',body:samplePdf(),headers:{'access-control-allow-origin':'*'}}));
  await selectWork(page);await navigate(page,'Pedidos');
  await (await abrirPedido(page,'PC-001')).getByRole('button',{name:'Ficha completa · notas e anexos'}).click();
  const dialog=page.getByRole('dialog',{name:'Ficha completa da compra conjunta'});
  await dialog.getByRole('button',{name:'Conferência',exact:true}).click();
  const quantities=dialog.getByRole('region',{name:'Quantidades e divergências da compra'});
  await expect(quantities.getByText('4 CX · conferência parcial',{exact:true})).toBeVisible();
  await expect(quantities.getByText('Recebido sem faturamento vinculado')).toHaveCount(0);
  await expect(quantities).toContainText('sem vínculo confirmado com um item do pedido');
  expect((await new AxeBuilder({page}).include('.purchase-conference').analyze()).violations).toEqual([]);
  await page.screenshot({path:info.outputPath('quantidade-fiscal-parcial.png'),animations:'disabled'});
  const history=dialog.getByRole('button',{name:'Ver histórico de recebimentos'});
  await history.focus();
  await history.press('Enter');
  const selectedOrder=dialog.locator('[data-dossier-order="delivery"]');
  await expect(selectedOrder).toBeFocused();
  await expect(selectedOrder.getByText(/6 CX · Entrada no estoque: 60 UN/)).toBeVisible();
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await dialog.getByRole('button',{name:'Pagamentos',exact:true}).click();
  const trace=dialog.locator('[data-section="payments"]');
  await expect(trace.getByRole('heading',{name:'NF NF-901 · Parcial'})).toBeVisible();
  await expect(trace.getByText(/R\$\s*150,00/)).toBeVisible();
  await expect(trace.getByText('Aprovação fiscal por Financeiro QA',{exact:false})).toBeVisible();
  await expect(trace.getByText('Vencimento 30/10/2026',{exact:false})).toBeVisible();
  await trace.getByRole('button',{name:'Comprovantes desta baixa'}).click();
  await expect(trace.getByRole('region',{name:'Comprovantes da baixa'}).getByRole('link',{name:'Abrir original em nova aba'})).toHaveAttribute('href','https://example.test/comprovante.pdf');
  await page.screenshot({path:info.outputPath('pagamento-compra.png'),animations:'disabled'});
  await trace.getByRole('button',{name:'Consultar em Pagamentos'}).click();
  await expect(page.getByText(/Mostrando somente a obrigação do documento selecionado/)).toBeVisible();
  await page.getByRole('button',{name:'Abrir compra de origem',exact:true}).click();
  await expect(dialog.getByRole('heading',{name:'Ficha completa da compra conjunta',exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Pagamentos',exact:true}).click();
  await trace.getByRole('button',{name:'Abrir movimento na Conciliação'}).click();
  await expect(page.getByText('Saída do pedido em teste',{exact:true})).toBeVisible();
  await expect(page.getByText('Saída de outro registro',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('region',{name:'Origem da revisão bancária'})).toContainText('Automação pausada');
  expect(app.commands).toEqual([]);
  expect(app.errors).toEqual([]);
 });
}

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']]){
 test(`memorial da compra abre somente suas notas no DRE em ${width}px · ${theme}`,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  let attempts=0,retried=false;
  const app=await enter(page,{costEvidence:(body,route)=>{
   expect(body).toMatchObject({obraId:'a',year:2026,month:8,sourceType:'nota_fiscal',sourceIds:['note-dre']});
   // Falha até o usuário pedir nova tentativa: o StrictMode faz duas leituras ao abrir.
   if(++attempts&&theme==='noite'&&!retried)return route.fulfill({status:503,json:{error:'Falha simulada'}});
   return route.fulfill({json:{ok:true,obraId:'a',competence:'2026-09',closedAt:'2026-10-01T12:00:00Z',isClosed:true,hasFrozenEvidence:true,
    closedCents:12000,currentCents:15000,rows:[{id:'note-dre',description:'NF-DRE',date:'2026-10-20',closedCents:12000,currentCents:15000,stage:{label:'Rateio por etapa a conferir',pending:true}}],
    issues:[{id:'rateio',label:'NF-DRE',reason:'Soma dos rateios difere do valor reconhecido.'}]}});
  },prepare:state=>{
   state.notasFiscais=[
    {id:'note-dre',numero:'NF-DRE',obraId:'a',pedidoId:'delivery',status:'aprovada',emissao:'2026-10-20',competencia:'2026-09',valorBruto:150,
     pagamentos:[{id:'paid-dre',origem:'empresa',data:'2026-10-21',valor:40}]},
    {id:'unrelated-dre',numero:'NF-FORA',obraId:'a',status:'aprovada',emissao:'2026-09-20',valorBruto:95},
   ];
  }});
  await selectWork(page);await navigate(page,'Pedidos');
  await (await abrirPedido(page,'PC-001')).getByRole('button',{name:'Ficha completa · notas e anexos'}).click();
  const dossier=page.getByRole('dialog',{name:'Ficha completa da compra conjunta'});
  await dossier.getByRole('button',{name:'DRE e caixa',exact:true}).click();
  const evidence=dossier.locator('[data-section="dre"]');
  await expect(evidence.locator('dl')).toContainText(/R\$\s*250,00/);
  await expect(evidence.locator('dl')).toContainText(/R\$\s*150,00/);
  await expect(evidence.locator('dl')).toContainText(/R\$\s*40,00/);
  await expect(evidence.getByRole('heading',{name:'Residencial Alameda · 09/2026'})).toBeVisible();
  await page.screenshot({path:info.outputPath('dre-e-caixa-na-compra.png'),animations:'disabled'});
  await evidence.getByRole('button',{name:'Consultar memorial da compra'}).click();
  const memorial=page.getByRole('dialog',{name:'Memorial do custo da compra'});
  await expect(memorial).toContainText('NF-DRE');
  await expect(memorial).not.toContainText('NF-FORA');
  await memorial.getByRole('button',{name:'Fechar memorial'}).click();
  await evidence.getByRole('button',{name:'Abrir DRE desta competência'}).click();
  const drill=page.getByRole('dialog',{name:'Custos da compra no DRE'});
  await expect(drill).toContainText('NF-DRE');
  await expect(drill).not.toContainText('NF-FORA');
  await expect(drill).toContainText(/setembro/i);
  const button=drill.getByRole('button',{name:'Conferir notas e medições com o fechamento'});
  await button.focus();await button.press('Enter');
  if(theme==='noite'){retried=true;await drill.getByRole('button',{name:'Tentar de novo'}).click();}
  const reconciliation=drill.getByRole('region',{name:'Resultado da conferência de custos'});
  await expect(reconciliation).toContainText(/Fechamento salvo em 01\/10\/2026 · R\$\s*120,00/);
  await expect(reconciliation).toContainText('1 evento divergente');
  await expect(reconciliation).toContainText(/R\$\s*30,00/);
  await expect(reconciliation).toContainText('Rateio por etapa a conferir');
  await reconciliation.getByText('1 pendência de origem ou rateio',{exact:true}).press('Enter');
  await expect(reconciliation.getByText('Soma dos rateios difere do valor reconhecido.',{exact:false})).toBeVisible();
  expect((await new AxeBuilder({page}).include('.work-dre-cost-evidence').analyze()).violations).toEqual([]);
  await reconciliation.getByText('Rateio por etapa a conferir',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('conferencia-fechamento.png'),animations:'disabled'});
  expect(app.commands).toEqual([]);
  expect(app.errors).toEqual([]);
 });
}

for(const theme of ['marcell','noite'])test(`Curva e preços explica vínculos ausentes e abre o Planejamento da obra no celular · ${theme}`,async({page},info)=>{
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  await page.setViewportSize({width:390,height:844});
  const app=await enter(page,{prepare:state=>{
    state.obras.push({id:'c',name:'Obra sem orçamento',status:'active'});
    state.orcamentos.push({id:'draft-b',obraId:'b',nome:'Rascunho Horizonte',status:'rascunho',etapas:[],itens:[]});
  }});
  await page.getByRole('combobox',{name:'Telas de Compras e suprimentos'}).selectOption({label:'Curva e preços'});
  await expect(page.getByText('O que falta em cada obra',{exact:true})).toBeInViewport();
  const work=page.getByRole('listitem').filter({hasText:'Residencial Horizonte'});
  const withoutBudget=page.getByRole('listitem').filter({hasText:'Obra sem orçamento'});
  await expect(work.getByText('Falta: orçamento aprovado e planejamento')).toBeVisible();
  await expect(work.getByRole('button',{name:'Abrir Orçamento',exact:true})).toBeVisible();
  await expect(withoutBudget.getByRole('button',{name:'Abrir Planejamento',exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('vinculos-curva.png')});
  await withoutBudget.getByRole('button',{name:'Abrir Orçamento',exact:true}).click();
  await expect(page.locator('.arcd-app-shell')).toHaveAttribute('data-tab','orc');
  await expect(page.getByRole('combobox',{name:'Obra em foco'}).locator('option:checked')).toHaveText('Obra sem orçamento');
  await page.getByRole('navigation',{name:'Retornar ao contexto anterior'}).getByRole('button').click();
  await work.getByRole('button',{name:'Abrir Planejamento',exact:true}).click();
  await expect(page.locator('.arcd-app-shell')).toHaveAttribute('data-tab','plan');
  await expect(page.getByRole('combobox',{name:'Obra em foco'}).locator('option:checked')).toHaveText('Residencial Horizonte');
  expect(app.commands).toEqual([]);
  expect(app.errors).toEqual([]);
});


test("condições comerciais persistem e o comparativo usa o custo final",async({page})=>{
  const app=await enter(page,{prepare:state=>{state.cotacoes[0].propostas[0].prazoDias=null;}});await selectWork(page);
  await page.getByRole("button",{name:"Comparar propostas · COT-001",exact:true}).click();
  await page.getByRole("button",{name:"Editar mapa",exact:true}).click();
  const modal=page.getByRole("dialog",{name:"Mapa de cotação"});
  await abrirCondicoesDaMatriz(modal);
  for(const field of ["Frete (R$)","Desconto (R$)","Impostos adicionais (R$)","Outras despesas (R$)"]){
    for(const input of await modal.getByLabel(field,{exact:true}).all())await input.fill("0");
  }
  await modal.getByLabel("Frete (R$)",{exact:true}).first().fill("100");
  await modal.getByLabel("Condições de pagamento",{exact:true}).first().fill("30 dias");
  await modal.locator(".order-conditions-fields summary").first().click();
  await modal.getByLabel("Dados e condições de faturamento",{exact:true}).first().fill("Emitir nota para destinatário acordado");
  await modal.getByLabel("Endereço de entrega",{exact:true}).first().fill("Endereço acordado na proposta");
  await modal.getByRole("button",{name:"Salvar cotação",exact:true}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(app.state().cotacoes[0].propostas[0].custoFinal.frete).toBe("100");
  expect(app.state().cotacoes[0].propostas[0].condicoesPagamento).toBe("30 dias");
  expect(app.state().cotacoes[0].propostas[0].condicoesFaturamento).toBe("Emitir nota para destinatário acordado");
  expect(app.state().cotacoes[0].propostas[0].enderecoEntrega).toBe("Endereço acordado na proposta");
  await expect(page.locator(".purchase-cost-comparison").getByText("Menor custo final",{exact:true})).toBeVisible();
  await page.reload({waitUntil:"domcontentloaded"});await openPurchases(page);await selectWork(page);await navigate(page,"Fila");
  await page.getByRole("button",{name:"Comparar propostas · COT-001",exact:true}).click();
  await page.getByRole("button",{name:"Editar mapa",exact:true}).click();
  const reopened=page.getByRole("dialog",{name:"Mapa de cotação"});await abrirCondicoesDaMatriz(reopened);await reopened.locator(".order-conditions-fields summary").first().click();
  await expect(reopened.getByLabel("Dados e condições de faturamento",{exact:true}).first()).toHaveValue("Emitir nota para destinatário acordado");
  await expect(reopened.getByLabel("Endereço de entrega",{exact:true}).first()).toHaveValue("Endereço acordado na proposta");
  await expect(reopened.getByLabel("Condições de pagamento",{exact:true}).first()).toHaveValue("30 dias");
  await expect(reopened.getByLabel("Frete (R$)",{exact:true}).first()).toHaveValue("100");
  await expect(reopened.getByLabel("Prazo (dias)",{exact:true}).first()).toHaveValue("");
  expect(app.errors).toEqual([]);
});

for(const width of [390,1280])test(`painel 'Uso da equipe' conta lançamentos, autores e compra fora do fluxo em ${width}px (A0.1)`,async({page})=>{
  await page.setViewportSize({width,height:900});
  const app=await enter(page,{prepare:state=>{
    state.pedidos[0].criadoPor="Compradora QA";
    state.pedidos[0].itens[0].recebimentos=[{id:"r1",data:"2026-10-22",qtd:4,responsavel:"Almoxarife QA",responsavelId:"alm",registradoEm:"2026-10-22T14:00:00Z"}];
    state.notasFiscais=[{id:"nf-solta",obraId:"b",numero:"901",emissao:"2026-10-21",vencimento:"2026-11-21",valorBruto:640,status:"recebida",criadoPor:"Compradora QA"}];
  }});
  const tools=page.locator("details.purchase-tools");
  const selector=page.getByRole("combobox",{name:"Fluxo de compras",exact:true});
  if(await selector.isVisible())await selector.selectOption({label:"Mapa gerencial"});
  else {await tools.locator("summary").click();await tools.getByRole("button",{name:"Mapa gerencial",exact:true}).click();}
  const painel=page.locator(".compras-management-map");
  await painel.getByRole("tab",{name:"Uso da equipe"}).click();
  const uso=painel.locator(".purchase-adoption");
  // 1 solicitação datada, 1 cotação, 2 pedidos (o rascunho não conta), 1 recebimento; a nota sem pedido não é lançamento do fluxo.
  await expect(uso.locator(".purchase-adoption__tiles > div").first().locator("b")).toHaveText("5");
  await expect(uso.getByRole("row",{name:/^Pedidos/})).toContainText("2");
  await expect(uso.getByRole("row",{name:/^Recebimentos/})).toContainText("1");
  await expect(uso.getByText("Almoxarife QA")).toBeVisible();
  await expect(uso.getByRole("region",{name:"Lançamentos por semana: tabela"})).toBeVisible();
  const fora=uso.locator("section",{has:page.getByRole("heading",{name:"Compras fora do fluxo"})});
  await expect(fora).toContainText("NF 901");
  await expect(fora).toContainText("Residencial Horizonte");
  await expect(fora).toContainText("R$ 640,00");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  expect(app.errors).toEqual([]);
});

for(const atrasoDownload of [0,1500])test(`exportar para Excel baixa só o que a tela mostra, com valores em número e datas como data (A0.3)${atrasoDownload?" — início do download atrasado":""}`,async({page})=>{
  if(atrasoDownload)await page.addInitScript(delay=>{
    // Simula o navegador ocupado antes de consumir o endereço temporário.
    // O arquivo baixado continua sendo o XLSX real gerado pela aplicação.
    const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if(this.download&&this.href.startsWith("blob:"))setTimeout(()=>click.call(this),delay);
      else click.call(this);
    };
  },atrasoDownload);
  const ExcelJS=(await import("exceljs")).default;
  const lerDownload=async acao=>{
    const [download]=await Promise.all([page.waitForEvent("download",{timeout:10000}),acao()]);
    const livro=new ExcelJS.Workbook();await livro.xlsx.readFile(await download.path());
    return {nome:download.suggestedFilename(),livro};
  };
  const app=await enter(page,{prepare:state=>{state.pedidos[0].previsao="2026-10-20";}});await selectWork(page);

  // Pedidos filtrados por "só atrasadas": todas as abas mantêm o recorte do PC-001.
  await navigate(page,"Pedidos");
  const orderFilters=page.getByRole('group',{name:'Filtros de pedidos'});
  if(!await page.locator(".purchase-order-filters__toggle input").isVisible())await orderFilters.getByRole('button',{name:/^Filtros/}).click();
  await page.locator(".purchase-order-filters__toggle input").check();
  await expect(page.locator(".purchase-order-count")).toContainText("1 pedido de 2");
  const pedidos=await lerDownload(()=>page.getByRole("button",{name:/Exportar para Excel os 1 pedido/}).click());
  expect(pedidos.nome).toMatch(/^compras-pedidos-\d{4}-\d{2}-\d{2}\.xlsx$/);
  expect(pedidos.livro.worksheets.map(aba=>aba.name)).toEqual([
    "Conferência","Pedidos","Itens dos pedidos","Notas fiscais","Recebimentos","Índice de anexos","Pagamentos",
  ]);
  const conference=pedidos.livro.getWorksheet("Conferência");
  expect(conference.getRow(2).values.slice(1)).toEqual(["Pedidos",1,250,"Residencial Alameda"]);
  for(const sheet of ["Notas fiscais","Recebimentos","Índice de anexos","Pagamentos"]){
    expect(pedidos.livro.getWorksheet(sheet).rowCount).toBe(1);
  }
  const aba=pedidos.livro.getWorksheet("Pedidos");
  expect(aba.rowCount).toBe(2);
  expect(aba.getCell("A2").value).toBe("PC-001");
  expect(aba.getCell("G2").value).toBe(250);
  expect(aba.getCell("D2").value).toBeInstanceOf(Date);
  expect(pedidos.livro.getWorksheet("Itens dos pedidos").getCell("E2").value).toBe(10);

  // Fila: o botão exporta os registros listados.
  await navigate(page,"Fila");
  const fila=await lerDownload(()=>page.getByRole("button",{name:/Exportar para Excel os \d+ registro/}).click());
  const linhasFila=fila.livro.getWorksheet("Fila de trabalho").rowCount-1;
  await expect(page.locator(".purchase-result-count")).toContainText(`${linhasFila} registro${linhasFila===1?"":"s"}`);
  expect(app.errors).toEqual([]);
});


test("histórico por material normaliza unidades, distingue custo final e abre a compra",async({page})=>{
 const app=await enter(page,{prepare:state=>{
  const p=state.pedidos[0];p.custoFinal={frete:20,desconto:0,impostos:0,despesas:0};
  p.itens[0]={...p.itens[0],qtd:2,qtdRecebida:2,unidadeCompra:"CX",unidadeRef:"UN",fatorConversao:10,precoUnitCotado:100,precoUnit:110,recebimentos:[{data:"2026-10-20",qtd:1},{data:"2026-10-22",qtd:1}]};
 }});
 await selectWork(page);await openTool(page,"Preços por material");
 await page.getByLabel("Material do histórico",{exact:true}).selectOption("cement");
 await expect(page.getByRole("heading",{name:"Histórico de preços por material"})).toBeVisible();
 const history=page.getByRole("region",{name:"Histórico de preços por material"});
 await expect(history).toContainText("R$ 11,00");await expect(history).toContainText("R$ 10,00");await expect(history).not.toContainText("PC-003");
 await page.screenshot({path:"artifacts/compras/precos-desktop.png"});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await history.locator("tbody tr").first().scrollIntoViewIfNeeded();
 await page.screenshot({path:"artifacts/compras/precos-mobile.png"});
 await expect(page.getByRole("figure",{name:"Evolução de preços por UN"})).toBeVisible();
 await page.getByRole("button",{name:"Abrir compra PC-001",exact:true}).first().click();
 await expect(page.getByRole("heading",{name:"Ficha completa da compra conjunta"})).toBeVisible();
 expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
});

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']]){
 test(`panorama C4 confere as origens, filtra o Excel e retorna do histórico em ${width}px · ${theme}`,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const app=await enter(page,{prepare:state=>{
   state.materiais[0].descricao='Cimento para fundações com resistência especificada para as estruturas da obra';
   const order=state.pedidos[0];
   order.custoFinal={frete:20,desconto:0,impostos:0,despesas:0};
   order.itens=[{...item('di','cement',2,110,1),unidadeCompra:'CX',fatorConversao:10,precoUnitCotado:100,
    recebimentos:[{id:'rc',data:'2026-10-22',qtd:1}]},
   {...item('steel-i','steel',5,8),unidadeRef:'KG',unidadeCompra:'KG'}];
   state.orcamentos=[{...state.orcamentos[0],versionStatus:'aprovado',status:'aprovado',nome:'Orçamento de controle',
    itens:[{id:'cement-budget',descricao:'Concreto das fundações',etapaId:'foundation',quantidade:4,precoUnit:200,
     insumos:[{materialId:'cement',unidade:'UN',coef:5}]}]}];
   state.budgetBaselines=[{id:'control',obraId:'a',tipo:'controle',ativo:true,budgetId:'budget'}];
   state.notasFiscais=[{id:'partial-c4',numero:'PARCIAL-C4',pedidoId:'delivery',obraId:'a',status:'aprovada',emissao:'2026-10-22',
    valorBruto:110,itensNota:[{pedidoItemId:'di',descricao:'Cimento',unidade:'UN',qtd:10,precoUnit:11}]}];
  }});
  await selectWork(page);await openTool(page,'Orçado x comprado');
  const panorama=page.getByRole('region',{name:'Panorama por insumo',exact:true});
  const search=panorama.getByLabel('Buscar insumo');
  await search.fill('MAT-1');
  await expect(panorama.getByText('AÇO CA 50',{exact:true})).toHaveCount(0);
  const sourceButton=panorama.getByRole('button',{name:/Conferir origens de Cimento.* em UN/});
  await sourceButton.focus();await sourceButton.press('Enter');
  const heading=panorama.getByRole('heading',{name:/^Origens de Cimento/});
  await expect(heading).toBeFocused();
  const detail=panorama.getByRole('region',{name:/^Origens de Cimento/});
  await expect(detail).toContainText('Concreto das fundações');
  await expect(detail).toContainText(/Pedido PC-001 · 20 UN/);
  await expect(detail).toContainText(/Recebido 10 · A receber 10 UN · Preço do pedido R\$\s*11,00/);
  await expect(detail).not.toContainText('PC-003');
  expect((await new AxeBuilder({page}).include('.purchase-material-panorama').analyze()).violations).toEqual([]);
  expect(await panorama.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('panorama-e-origens.png'),animations:'disabled'});
  if(width===1440&&theme==='marcell'){
   const download=page.waitForEvent('download');
   await page.getByRole('button',{name:'Exportar para Excel o orçado e o panorama por insumo da obra'}).click();
   const book=new ExcelJS.Workbook();await book.xlsx.readFile(await (await download).path());
   expect(book.getWorksheet('Panorama por insumo').rowCount).toBe(2);
   const origins=book.getWorksheet('Origens por insumo');
   const orderRow=origins.getColumn(6).values.findIndex(value=>value==='delivery');
   expect(origins.getCell(`I${orderRow}`).value).toBe(20);
   expect(origins.getCell(`J${orderRow}`).value).toBe(10);
   expect(origins.getCell(`L${orderRow}`).value).toBe(11);
   for(const [name,document] of [['Abrir solicitação SC-001','SC-001'],['Abrir cotação COT-001','COT-001']]){
    await detail.getByRole('button',{name,exact:true}).click();
    await expect(page.getByRole('dialog')).toContainText(document);
    await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
   }
  }
  await detail.getByRole('button',{name:'Abrir pedido PC-001'}).click();
  const dialog=page.getByRole('dialog');await expect(dialog).toContainText('PARCIAL-C4');
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
  await detail.getByRole('button',{name:'Ver histórico de preços deste insumo'}).click();
  const history=page.getByRole('region',{name:'Histórico de preços por material'});
  await expect(history.getByLabel('Material do histórico')).toHaveValue('cement');
  await expect(history.getByLabel('Obra do histórico')).toHaveValue('a');
  await expect(history).toContainText(/R\$\s*11,00/);
  await history.getByLabel('Data inicial').fill('2026-10-23');
  await expect(history).toContainText('Nenhuma compra neste recorte.');
  await expect(history.getByRole('button',{name:'Exportar histórico filtrado para Excel'})).toHaveCount(0);
  await history.getByRole('button',{name:'Voltar ao panorama por insumo'}).click();
  await expect(search).toHaveValue('MAT-1');await expect(heading).toBeFocused();
  if(width===1440&&theme==='marcell'){
   await detail.getByRole('button',{name:'Abrir item no Orçamento'}).click();
   await expect(page.locator('#budget-menu-item-cement-budget')).toBeFocused();
  }
  expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
 });
}

for(const [width,theme] of [[390,'marcell'],[390,'noite'],[1440,'marcell'],[1440,'noite']]){
 test(`C8 revisa e recupera entrada local em ${width}px · ${theme}`,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  await page.route('https://**/*',route=>route.abort());
  const app=await enter(page,{loseRequestReply:theme==='noite',prepare:state=>{
   state.materiais.push({...state.materiais[0],id:'cement-alt',codigo:'MAT-ALT'});
  }});
  const external=[];
  await page.route(/\/api\/(?:ai-agent|microsoft\/onedrive)$/,route=>{external.push(route.request().url());return route.abort();});
  await selectWork(page);
  const openForm=page.getByRole('button',{name:'Nova solicitação',exact:true});
  const dialog=page.getByRole('dialog',{name:'Solicitar materiais para Compras',exact:true});
  const source='Cimento CP II; 7; UN\nEntregar ao almoxarifado';
  const openImport=async()=>{
   await openForm.click();
   await dialog.getByRole('button',{name:'Entrada assistida'}).click();
  };
  await openImport();
  await dialog.getByLabel('Data necessária na obra *').fill('2026-10-29');
  const field=dialog.getByLabel('Texto do pedido ou print colado');
  if(width===1440)await dialog.locator('input[aria-label="Arquivo TXT da solicitação"]').setInputFiles({name:'lista-obra.txt',mimeType:'text/plain',buffer:Buffer.from(source)});
  else await field.fill(source);
  await expect(field).toHaveValue(source);
  const read=dialog.getByRole('button',{name:'Ler texto localmente'});
  await read.focus();await read.press('Enter');
  const review=dialog.getByRole('region',{name:'Revisar leitura local'});
  await expect(review.getByRole('heading')).toBeFocused();
  await expect(review.getByText(/Fora da seleção/)).toBeVisible();
  const confirm=review.getByRole('button',{name:'Usar linhas no rascunho'});
  await expect(confirm).toBeDisabled();
  await review.getByRole('button',{name:'Descartar leitura'}).click();
  await expect(review).toHaveCount(0);
  await expect(field).toHaveValue(source);
  expect(app.commands).toHaveLength(0);
  await read.click();
  await review.getByLabel('Insumo da linha 1').selectOption('cement-alt');
  expect((await new AxeBuilder({page}).include('[aria-labelledby="purchase-local-message-heading"]').analyze()).violations).toEqual([]);
  await review.getByRole('heading').scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('revisao-entrada-local.png'),animations:'disabled'});
  await confirm.click();
  await expect(dialog.getByLabel('Quantidade de compra *')).toHaveValue('7');
  expect(app.commands).toHaveLength(0);
  await dialog.getByRole('button',{name:'Formalizar e enviar para Compras'}).click();
  if(theme==='noite'){
   await expect(dialog.getByRole('button',{name:'Conferir envio anterior'})).toBeVisible();
   if(width===390){
    await page.reload();await openPurchases(page);
    await page.getByRole('button',{name:'Retomar trabalho salvo'}).click();
    const pending=page.getByRole('dialog',{name:'Rascunhos e confirmações'});
    await pending.getByRole('button',{name:'Retomar confirmação'}).click();
    await expect(pending.getByText('Operação confirmada.')).toBeVisible();
    await pending.getByRole('button',{name:'Fechar',exact:true}).last().click();
   }else await dialog.getByRole('button',{name:'Conferir envio anterior'}).click();
   await expect.poll(()=>app.commands[1]).toEqual(app.commands[0]);
  }
  await expect(dialog).toHaveCount(0);
  const [saved]=app.state().solicitacoesCompra.filter(record=>record.origemMensagem?.modo==='texto-local');
  expect(saved).toMatchObject({obraId:'a',itens:[{materialId:'cement-alt',quantidade:7}],origemMensagem:{texto:source,linhasIncluidas:[1]}});
  await navigate(page,'Solicitar');
  const original=page.locator(`[id="purchase-record-${saved.id}"]`);
  await expect((await abrirSolicitacao(page,saved.numero)).getByText('Texto original da entrada assistida')).toBeVisible();
  await voltarALista(page);
  await openImport();await field.fill(source);await read.click();
  await expect(review.getByText(new RegExp(saved.numero))).toBeVisible();
  await review.getByRole('button',{name:'Abrir solicitação existente'}).click();
  await page.getByRole('dialog',{name:'Abrir solicitação existente?'}).getByRole('button',{name:'Descartar rascunho e abrir'}).click();
  await expect(original).toBeFocused();
  expect(app.state().solicitacoesCompra.filter(record=>record.origemMensagem?.modo==='texto-local')).toHaveLength(1);
  expect(external).toEqual([]);expect(app.errors).toEqual([]);
 });
}

for(const width of [390,1440])test(`pedido colado: texto, print, revisão e recuperação sem anexos duplicados em ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});
 const app=await enter(page,{failFirstRequest:true});await selectWork(page);
 let uploads=0;const analyses=[];
 await page.route('**/api/ai-agent',route=>{analyses.push(route.request().postDataJSON());return route.fulfill({json:{reply:JSON.stringify({obraId:'b',necessidade:'2026-10-30',itens:[{descricao:'CIMENTO CP II',quantidade:7,unidade:'UN'}],observacao:'Entregar no almoxarifado',alertas:[]})}});});
 await page.route('**/api/microsoft/onedrive',route=>{uploads++;return route.fulfill({status:uploads===1?503:200,json:uploads===1?{error:'Drive indisponível'}:{url:'https://example.test/print.png',item:{id:'qa-print'},path:'Compras/print.png'}});});
 await page.getByRole('button',{name:'Nova solicitação',exact:true}).click();const dialog=page.getByRole('dialog');
 await dialog.getByLabel('Data necessária na obra *').fill('2026-10-29');
 await dialog.getByRole('button',{name:'Entrada assistida',exact:true}).click();
 const text=dialog.getByLabel('Texto do pedido ou print colado');
 await text.fill('Bom dia, preciso de 7 UN de CIMENTO CP II. Entregar no almoxarifado.');
 await text.evaluate(element=>{
  const bytes=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jY3sAAAAASUVORK5CYII='),c=>c.charCodeAt(0));
  const clipboard=new DataTransfer();clipboard.items.add(new File([bytes],'print-conversa.png',{type:'image/png'}));
  element.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clipboard,bubbles:true,cancelable:true}));
 });
 await expect(dialog.getByRole('img',{name:'Print original do pedido'})).toBeVisible();
 await dialog.getByRole('button',{name:'Analisar pedido',exact:true}).click();
 const review=dialog.getByRole('region',{name:'Conferir leitura do pedido',exact:true});await expect(review).toContainText('CIMENTO CP II');
 expect(app.commands).toHaveLength(0);expect(uploads).toBe(0);expect(analyses[0].imagens[0].dataUrl).toMatch(/^data:image\/png/);
 await dialog.screenshot({path:test.info().outputPath(`pedido-colado-revisao-${width}.png`)});
 await dialog.getByRole('button',{name:'Usar itens no rascunho',exact:true}).click();
 await expect(dialog.getByLabel('Data necessária na obra *')).toHaveValue('2026-10-29');
 await expect(dialog.getByRole('combobox',{name:'Obra *',exact:true})).toHaveValue('a');
 await expect(dialog.getByLabel('Quantidade de compra *')).toHaveValue('7');
 await expect(dialog.getByRole('button',{name:'Entrada assistida',exact:true})).toHaveCount(0);
 await dialog.getByText('Pedido original da conversa',{exact:true}).click();
 await expect(dialog).toContainText('Bom dia, preciso de 7 UN de CIMENTO CP II. Entregar no almoxarifado.');
 await expect(dialog.getByLabel('Texto do pedido ou print colado')).toHaveCount(0);
 await dialog.screenshot({path:test.info().outputPath(`pedido-colado-original-${width}.png`)});
 const submit=dialog.getByRole('button',{name:'Formalizar e enviar para Compras'});
 await submit.click();await expect(page.getByText(/Drive indisponível/).first()).toBeVisible();expect(app.commands).toHaveLength(0);
 await submit.click();await expect(dialog.locator('.purchase-save-state')).toContainText('Falha');
 await submit.click();await expect(dialog).not.toBeVisible();expect(uploads).toBe(2);
 const saved=app.state().solicitacoesCompra.find(s=>s.origemMensagem?.texto?.startsWith('Bom dia'));
 expect(saved).toMatchObject({obraId:'a',necessidade:'2026-10-29',status:'enviada',origemMensagem:{imagem:{url:'https://example.test/print.png'}}});
 expect(saved.itens[0]).toMatchObject({materialId:'cement',quantidade:7});expect(saved.origemMensagem.imagem.dataUrl).toBeUndefined();
 expect(app.state().materiais).toHaveLength(2);expect(app.state().pedidos).toHaveLength(3);
 await page.reload();await openPurchases(page);await navigate(page,'Solicitar');await expect((await abrirSolicitacao(page,saved.numero)).getByText('Pedido original da conversa').first()).toBeVisible();
 expect(app.errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('pedido colado: falha de IA mantém texto e dados ausentes impedem formalização',async({page})=>{
 const app=await enter(page);await selectWork(page);let attempts=0;
 await page.route('**/api/ai-agent',route=>{attempts++;return route.fulfill({status:attempts===1?503:200,json:attempts===1?{error:'IA temporariamente indisponível'}:{reply:JSON.stringify({itens:[{descricao:'AREIA',quantidade:null,unidade:''}],alertas:['Conferir quantidade e unidade']})}});});
 await page.getByRole('button',{name:'Nova solicitação',exact:true}).click();const dialog=page.getByRole('dialog');
 await dialog.getByLabel('Data necessária na obra *').fill('2026-10-29');
 await dialog.getByRole('button',{name:'Entrada assistida',exact:true}).click();
 const text=dialog.getByLabel('Texto do pedido ou print colado');await text.fill('Preciso de areia');
 const analyze=dialog.getByRole('button',{name:'Analisar pedido',exact:true});await analyze.click();
 await expect(dialog.getByRole('alert')).toContainText('IA temporariamente indisponível');await expect(text).toHaveValue('Preciso de areia');
 await analyze.click();await expect(dialog).toContainText('Quantidade a conferir');await expect(dialog).toContainText('Unidade a conferir');
 await dialog.getByRole('button',{name:'Usar itens no rascunho',exact:true}).click();
 await dialog.getByRole('button',{name:'Formalizar e enviar para Compras'}).click();
 await expect(dialog.getByLabel('Quantidade de compra *')).toHaveAttribute('aria-invalid','true');expect(app.commands).toHaveLength(0);
});

test("transferência entre obras: sai da origem, fica em trânsito e entra no destino quando a obra confirma (E1.1)",async({page})=>{
  const app=await enter(page,{prepare:state=>{
    state.movEstoque=[{id:"ent-a",obraId:"a",materialId:"cement",tipo:"entrada",qtd:20,valorUnit:25,data:"2026-10-05"}];
  }});
  const abrirEstoque=async()=>{
    if(page.viewportSize().width<1100){await page.getByRole("button",{name:"Abrir Compras e suprimentos",exact:true}).click();}
    const sidebar=page.locator(".arcd-sidebar");
    const group=sidebar.locator(".nav-grp-hd").filter({hasText:/^Compras/});
    const body=group.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
    if(!await body.isVisible())await group.click();
    await body.locator(".nav-item").filter({hasText:/^Estoque$/}).click();
    await expect(page.locator(".stock-workspace")).toBeVisible();
  };
  await abrirEstoque();
  const estoque=page.locator(".stock-workspace");
  // O Estoque geral não repete o seletor do topo: a obra é a Obra em foco.
  const obraEmFoco=page.getByTestId("work-context-stamp").locator("select");
  await obraEmFoco.selectOption("a");
  await expect(estoque.locator("#est-escopo")).toContainText("Residencial Alameda");
  const maisAcoes=estoque.locator('summary[aria-label="Mais ações do estoque"]');
  if(await maisAcoes.isVisible())await maisAcoes.click();
  await estoque.getByRole("button",{name:/Transferir para outra obra/}).click();
  const modal=page.getByRole("dialog",{name:"Transferir material para outra obra"});
  await modal.getByLabel("Obra de destino *").selectOption("b");
  await modal.getByLabel("Material *").selectOption("cement");
  await modal.getByLabel(/Quantidade \*/).fill("10");
  await expect(modal.locator(".stock-transfer-summary")).toContainText("R$ 250,00 saem da obra de origem");
  await modal.getByRole("button",{name:/Enviar/}).click();
  await expect(estoque.locator(".stock-transit h3")).toHaveText("1 transferência em trânsito");
  await expect(estoque.getByRole("button",{name:/Cancelar envio de CIMENTO CP II para Residencial Horizonte/})).toBeVisible();
  expect(app.commands.map(c=>c.type)).toContain(OPERATIONAL_COMMAND.TRANSFER_SENT);
  expect(app.state().movEstoque.find(m=>m.tipo==="transferencia_saida")).toMatchObject({obraId:"a",obraDestinoId:"b",qtd:10,valorUnit:25});

  // Na obra de destino, quem recebe confirma a chegada.
  await obraEmFoco.selectOption("b");
  await expect(estoque.locator("#est-escopo")).toContainText("Residencial Horizonte");
  await estoque.getByRole("button",{name:/Confirmar chegada de CIMENTO CP II vindo de Residencial Alameda/}).click();
  const chegada=page.getByRole("dialog",{name:"Confirmar chegada do material"});
  await expect(chegada).toContainText("R$ 250,00 passam da DRE de Residencial Alameda para a de Residencial Horizonte");
  await chegada.getByRole("button",{name:/Chegou/}).click();
  await expect(estoque.locator(".stock-transit")).toHaveCount(0);
  expect(app.state().movEstoque.find(m=>m.tipo==="transferencia_entrada")).toMatchObject({obraId:"b",obraOrigemId:"a",qtd:10});
  await expect(estoque.locator(".stock-balance-row").filter({hasText:"CIMENTO CP II"})).toContainText(/(?<![\d.,])10 /);
  expect(app.errors).toEqual([]);
});

// ─── CMP-VOBI (RF01–RF05): SC-0002 sintética, 31 itens × 5 fornecedores ───
const TEMAS_E_LARGURAS=[[1440,"marcell"],[1440,"noite"],[390,"marcell"],[390,"noite"]];
function prepararSc0002(cotacao=null,{pedidos=[]}={}){
  return state=>{
    Object.assign(state,baseSc0002(),{orcamentos:[],instanciasAprovacao:[],pedidos});
    if(!cotacao)return;
    const salvo=applyOperationalCommand(state,comandoSc0002(OPERATIONAL_COMMAND.QUOTATION_SAVED,{quote:cotacao}));
    if(!salvo.ok)throw new Error(salvo.reason);
    Object.assign(state,salvo.data);
  };
}
// Três itens: o primeiro já virou pedido do fornecedor 1; o saldo é do fornecedor 0, com frete e desconto.
function prepararSaldoComDesconto(state){
  const base=semDocumentos(cotacaoSc0002()),precos=[[10,10,10],[11,50,50]],custos=[{frete:8,desconto:6},{}];
  prepararSc0002({...base,itens:base.itens.slice(0,3),propostas:base.propostas.slice(0,2).map((p,i)=>({...p,
    precos:Object.fromEntries(precos[i].map((preco,j)=>[`ci-${j}`,preco])),custoFinal:{...p.custoFinal,...custos[i]}}))})(state);
  const parcial=applyOperationalCommand(state,comandoSc0002(OPERATIONAL_COMMAND.QUOTE_MAP_DECIDED,{quoteId:COTACAO_ID,choices:{"ci-0":"pr-1"},
    justifications:{"ci-0":"Entrega imediata"},date:"2026-10-23",orders:{[fornecedorId(1)]:{orderId:"p-parcial"}}},state.cotacoes[0].version));
  if(!parcial.ok)throw new Error(parcial.reason);
  Object.assign(state,parcial.data);
}
const semDocumentos=cotacao=>({...cotacao,propostas:cotacao.propostas.map(p=>({...p,documentos:[]}))});
const abrirNoTema=async(page,width,theme,opcoes)=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.addInitScript(value=>localStorage.setItem("arcd-theme",value),theme);
  const app=await enter(page,opcoes);
  await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
  return app;
};
const semRolagemLateral=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),"rolagem horizontal da página").toBeLessThanOrEqual(1);
const semViolacaoSeria=async(page,seletor)=>{
  const {violations}=await new AxeBuilder({page}).include(seletor).analyze();
  expect.soft(violations.filter(v=>["critical","serious"].includes(v.impact)).map(v=>`${v.id}: ${v.nodes.slice(0,3).map(n=>n.target.join(" ")).join(" | ")}`)).toEqual([]);
};
const captura=(page,nome,width,theme)=>page.screenshot({path:`artifacts/cmp-vobi/${nome}-${width}-${theme}.png`,animations:"disabled"});
const formularioCotacao=page=>page.getByRole("dialog",{name:"Nova cotação"});
const mapaEmEdicao=page=>page.getByRole("dialog",{name:"Mapa de cotação",exact:true});
const mapaSalvo=page=>page.getByRole("dialog",{name:/^Mapa da cotação CT-/});
const decisaoDoMapa=page=>page.getByRole("dialog",{name:"Decisão do mapa de cotação"});
const linhaDoItem=(raiz,nome)=>raiz.locator(".quote-matrix tbody tr").filter({has:raiz.page().getByText(nome,{exact:true})});
const colunaDe=(raiz,nome)=>raiz.locator("th.quote-matrix__supplier").filter({has:raiz.page().getByLabel(`Mais ações de ${nome}`,{exact:true})});
const botaoSelecionar=(raiz,nome)=>colunaDe(raiz,nome).getByRole("button",{name:`Selecionar itens disponíveis · ${nome}`,exact:true});
// Escolha/Qtd. ref./Unitário/Total ficam na mesma altura em todos os fornecedores.
const titulosAlinhados=async(raiz,total)=>{
  const titulos=raiz.locator(".quote-matrix__slots--head");
  await expect(titulos).toHaveCount(total);
  const alturas=await Promise.all((await titulos.all()).map(async titulo=>(await titulo.boundingBox()).y));
  expect(Math.max(...alturas)-Math.min(...alturas),`y dos títulos: ${alturas.join(", ")}`).toBeLessThanOrEqual(1);
};
const abrirCotacaoSalva=async(page,id)=>{
  const linha=page.locator(`[id="purchase-record-${id}"]`),abrir=linha.getByRole("button",{name:/^Abrir mapa completo · /});
  if(!await abrir.isVisible())await linha.getByRole("button",{name:/^Comparar propostas · /}).click();
  await abrir.click();
  await expect(mapaSalvo(page)).toBeVisible();
  return mapaSalvo(page);
};
const editarMapa=async page=>{await mapaSalvo(page).getByRole("button",{name:"Editar mapa",exact:true}).click();await expect(mapaEmEdicao(page)).toBeVisible();return mapaEmEdicao(page);};
const salvarMapa=async(page,dialog)=>{await dialog.getByRole("button",{name:"Salvar cotação",exact:true}).click();await expect(dialog).toHaveCount(0);};
const resumoDosPedidos=state=>state.pedidos.map(p=>p.itens.length).sort((a,b)=>b-a);
const totalDosPedidos=state=>state.pedidos.reduce((soma,p)=>soma+totalDoPedido(p),0);

for(const [width,theme] of TEMAS_E_LARGURAS){
 test(`SC-0002: uma linha, 31º item no detalhe, cotar e voltar com contexto em ${width}px · ${theme}`,async({page})=>{
  test.setTimeout(120000);
  const app=await abrirNoTema(page,width,theme,{prepare:prepararSc0002(null,{pedidos:[pedidoPlacaAcm()]})});
  await navigate(page,"Solicitar");
  const linhas=page.locator('[data-record^="solicitacoes:"]'),abrir=page.getByRole("button",{name:`${SC_0002_TITULO} · ${SC_0002_NUMERO} Ver detalhes`,exact:true});
  await expect(linhas).toHaveCount(1);
  await expect(linhas).toContainText("31 itens");
  await expect(page.getByRole("button",{name:/^Cotar (item|todos|por)/})).toHaveCount(0);
  await expect(page.getByText(ULTIMO_MATERIAL)).toHaveCount(0);
  // A busca acha o 31º material com o documento fechado.
  const busca=page.getByLabel("Buscar solicitações",{exact:true});
  await busca.fill("tubo pvc hidraulico");
  await expect(linhas).toHaveCount(1);
  await semRolagemLateral(page);
  await semViolacaoSeria(page,".purchase-document-list");
  await captura(page,"sc-lista",width,theme);

  await abrir.click();
  const detalhe=page.getByRole("article",{name:"Solicitação SC-0002",exact:true}),ultimo=detalhe.getByRole("button",{name:`Cotar item · ${ULTIMO_MATERIAL}`,exact:true});
  await expect(detalhe.getByRole("button",{name:/^Cotar item · /})).toHaveCount(TOTAL_ITENS);
  await semViolacaoSeria(page,'[role="dialog"]');
  await captura(page,"sc-detalhe",width,theme);
  await ultimo.scrollIntoViewIfNeeded();
  await expect(ultimo).toBeInViewport();
  await semRolagemLateral(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(abrir).toBeFocused();
  await expect(busca).toHaveValue("tubo pvc hidraulico");

  // Um item só: a cotação nasce com o 31º material.
  await abrir.click();await ultimo.click();
  const form=formularioCotacao(page);
  await expect(form.locator(".quote-matrix tbody tr")).toHaveCount(1);
  await expect(form.locator(".quote-matrix")).toContainText(ULTIMO_MATERIAL);
  await form.getByRole("button",{name:"Cancelar",exact:true}).click();
  await expect(form).toHaveCount(0);

  // Todos: 31 linhas, 3 fornecedores, busca ativa mostrando 1 linha e as 31 gravadas.
  await detalhe.getByRole("button",{name:"Cotar todos os itens (31)",exact:true}).click();
  await expect(form.locator(".quote-matrix tbody tr")).toHaveCount(TOTAL_ITENS);
  await form.getByRole("combobox",{name:"Fornecedor 1",exact:true}).selectOption(fornecedorId(0));
  await form.getByRole("combobox",{name:"Fornecedor 2",exact:true}).selectOption(fornecedorId(1));
  await form.getByRole("button",{name:"+ Adicionar fornecedor",exact:true}).click();
  const terceiro=form.getByRole("combobox",{name:"Fornecedor 3",exact:true});
  await expect(terceiro).toBeFocused();await expect(terceiro).toBeInViewport();
  await terceiro.selectOption(fornecedorId(2));
  await form.getByRole("spinbutton",{name:`Unitário (R$) · Insumo 0 · ${NOMES_FORNECEDORES[0]}`,exact:true}).fill("10");
  await captura(page,"cotacao-nova",width,theme);
  const buscaItens=form.getByLabel("Buscar nos itens desta cotação",{exact:true});
  await buscaItens.fill("tubo pvc hidraulico");
  await expect(form.locator(".quote-matrix tbody tr")).toHaveCount(1);
  await expect(form.getByText(/Mostrando 1 de 31 itens/)).toBeVisible();
  for(const i of [0,1])await form.getByRole("spinbutton",{name:`Unitário (R$) · ${ULTIMO_MATERIAL} · ${NOMES_FORNECEDORES[i]}`,exact:true}).fill(String(20+i));
  await form.getByRole("button",{name:`Marcar indisponível · ${ULTIMO_MATERIAL} · ${NOMES_FORNECEDORES[2]}`,exact:true}).click();
  await semRolagemLateral(page);
  await semViolacaoSeria(page,'[role="dialog"]');
  await captura(page,"cotacao-busca-1-de-31",width,theme);
  await form.getByRole("button",{name:"Salvar cotação",exact:true}).dblclick();
  await expect(form).toHaveCount(0);
  expect(app.commands.filter(c=>c.type===OPERATIONAL_COMMAND.QUOTATION_SAVED)).toHaveLength(1);
  expect(app.state().cotacoes).toHaveLength(1);
  const [cotacao]=app.state().cotacoes;
  expect(cotacao.itens).toHaveLength(TOTAL_ITENS);
  expect(cotacao.itens.map(i=>i.solicitacaoItemId)).toEqual(Array.from({length:TOTAL_ITENS},(_,j)=>`si-${j}`));
  const primeiro=cotacao.itens[0].id,final=cotacao.itens[TOTAL_ITENS-1].id,porFornecedor=i=>[...cotacao.propostas,...(cotacao.convidados||[])].find(p=>p.fornecedorId===fornecedorId(i));
  expect(porFornecedor(0).precos).toEqual({[primeiro]:10,[final]:20});
  expect(porFornecedor(1).precos).toEqual({[final]:21});
  expect(Object.keys(cotacao.indisponiveis[porFornecedor(2).id])).toEqual([final]);

  // Voltar encontra a lista com a mesma busca e o foco no documento.
  await voltarALista(page);
  await expect(busca).toHaveValue("tubo pvc hidraulico");await expect(abrir).toBeFocused();
  // Recarregar e reabrir mostra as 31 linhas e os três participantes.
  await page.reload({waitUntil:"domcontentloaded"});await openPurchases(page);await navigate(page,"Cotar");
  const consulta=await abrirCotacaoSalva(page,cotacao.id);
  await expect(consulta.locator(".quote-matrix tbody tr")).toHaveCount(TOTAL_ITENS);
  await expect(consulta.locator("th.quote-matrix__supplier")).toHaveCount(3);
  await expect(linhaDoItem(consulta,ULTIMO_MATERIAL)).toContainText("Indisponível");
  expect(app.errors).toEqual([]);
 });

 test(`SC-0002: célula e coluna indisponíveis, saldo pendente e retomada em ${width}px · ${theme}`,async({page})=>{
  test.setTimeout(150000);
  const app=await abrirNoTema(page,width,theme,{prepare:prepararSc0002(cotacaoSc0002())});
  await navigate(page,"Cotar");
  let consulta=await abrirCotacaoSalva(page,COTACAO_ID);
  await captura(page,"mapa-consulta",width,theme);
  let form=await editarMapa(page);
  // Célula: a linha 31 fica sem oferta nos cinco fornecedores; o primeiro com motivo.
  for(let i=0;i<TOTAL_FORNECEDORES;i++){
    await form.getByRole("button",{name:`Marcar indisponível · ${ULTIMO_MATERIAL} · ${NOMES_FORNECEDORES[i]}`,exact:true}).click();
    const confirmar=page.getByRole("dialog",{name:"Marcar item como indisponível?"});
    if(!i){await confirmar.getByLabel("Motivo (opcional)").fill("Fora de linha");await captura(page,"indisponivel-confirmacao",width,theme);}
    await confirmar.getByRole("button",{name:"Marcar indisponível",exact:true}).click();
    await expect(confirmar).toHaveCount(0);
  }
  await linhaDoItem(form,ULTIMO_MATERIAL).scrollIntoViewIfNeeded();
  await captura(page,"indisponivel-linha",width,theme);
  await salvarMapa(page,form);
  const salva=()=>app.state().cotacoes[0];
  expect(salva().itens).toHaveLength(TOTAL_ITENS);
  expect(salva().indisponiveis["pr-0"]["ci-30"]).toMatchObject({motivo:"Fora de linha",origem:"compras",marcadoPor:PROFILE.nome});
  expect(salva().propostas.map(p=>Object.keys(p.precos).length)).toEqual([30,30,30,30,30]);
  await page.reload({waitUntil:"domcontentloaded"});await openPurchases(page);await navigate(page,"Cotar");
  consulta=await abrirCotacaoSalva(page,COTACAO_ID);
  await expect(linhaDoItem(consulta,ULTIMO_MATERIAL).getByText("Indisponível",{exact:true})).toHaveCount(TOTAL_FORNECEDORES);
  await expect(linhaDoItem(consulta,ULTIMO_MATERIAL)).toContainText("Fora de linha");
  await expect(consulta.getByRole("list",{name:"Resumo das propostas"})).toContainText("30 de 31 itens com oferta");
  await consulta.getByRole("button",{name:"Usar a sugestão",exact:true}).click();
  await consulta.getByRole("button",{name:"Revisar decisão de 30 itens",exact:true}).click();
  const decisao=decisaoDoMapa(page);
  await expect(decisao.getByText("Sem oferta disponível. O item continua pendente na cotação.")).toHaveCount(1);
  await expect(decisao.getByRole("region",{name:"Resumo dos pedidos"})).toContainText(/5 pedidos · R\$\s*600,00 · 1 item pendente/);
  await semRolagemLateral(page);
  await semViolacaoSeria(page,'[role="dialog"]:last-of-type');
  await captura(page,"decisao-topo",width,theme);
  await decisao.getByRole("region",{name:"Resumo dos pedidos"}).scrollIntoViewIfNeeded();
  await captura(page,"decisao-resumo",width,theme);
  await decisao.getByRole("button",{name:"Gerar pedidos",exact:true}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(resumoDosPedidos(app.state())).toEqual([6,6,6,6,6]);
  expect(totalDosPedidos(app.state())).toBe(60000);
  expect(salva().status).toBe("aberta");
  await expect(page.locator('[data-record^="pedidos:"]')).toHaveCount(5);
  await semRolagemLateral(page);
  await captura(page,"pc-lista",width,theme);

  // Retomada: o fornecedor volta a ter o item; só o saldo vira pedido.
  await navigate(page,"Cotar");
  await abrirCotacaoSalva(page,COTACAO_ID);
  form=await editarMapa(page);
  await form.getByRole("button",{name:`Desfazer indisponível · ${ULTIMO_MATERIAL} · ${NOMES_FORNECEDORES[0]}`,exact:true}).click();
  await form.getByRole("spinbutton",{name:`Unitário (R$) · ${ULTIMO_MATERIAL} · ${NOMES_FORNECEDORES[0]}`,exact:true}).fill("10");
  await salvarMapa(page,form);
  consulta=await abrirCotacaoSalva(page,COTACAO_ID);
  await consulta.getByRole("button",{name:"Usar a sugestão",exact:true}).click();
  await consulta.getByRole("button",{name:"Revisar decisão de 1 item",exact:true}).click();
  await decisao.getByRole("button",{name:"Gerar pedidos",exact:true}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(resumoDosPedidos(app.state())).toEqual([6,6,6,6,6,1]);
  expect(totalDosPedidos(app.state())).toBe(62000);
  expect(new Set(app.state().pedidos.flatMap(p=>p.itens.map(i=>i.materialId))).size).toBe(TOTAL_ITENS);
  expect(salva().status).toBe("decidida");
  expect(app.errors).toEqual([]);
 });

 test(`Mapa: 2 a 10 fornecedores, remover a coluna do meio e marcar coluna inteira em ${width}px · ${theme}`,async({page})=>{
  test.setTimeout(150000);
  const base=semDocumentos(cotacaoSc0002());
  const cotacao={...base,itens:base.itens.slice(0,3),propostas:base.propostas.slice(0,2).map(p=>({...p,precos:Object.fromEntries(Object.entries(p.precos).slice(0,3))}))};
  const extras=Array.from({length:5},(_,k)=>({id:`x-${k}`,nome:`Fornecedor extra ${k}`,ativo:true}));
  const app=await abrirNoTema(page,width,theme,{prepare:state=>{prepararSc0002(cotacao)(state);state.fornecedores.push(...extras);}});
  const nomes=[...NOMES_FORNECEDORES,...extras.map(f=>f.nome)],ids=[0,1,2,3,4].map(fornecedorId).concat(extras.map(f=>f.id));
  await navigate(page,"Cotar");
  await abrirCotacaoSalva(page,COTACAO_ID);
  let form=await editarMapa(page);
  const adicionar=form.getByRole("button",{name:"+ Adicionar fornecedor",exact:true});
  for(let n=2;n<10;n++){
    await adicionar.click();
    const seletor=form.getByRole("combobox",{name:`Fornecedor ${n+1}`,exact:true});
    await expect(seletor).toBeFocused();await expect(seletor).toBeInViewport({ratio:.9});
    await seletor.selectOption(ids[n]);
    await form.getByRole("spinbutton",{name:`Unitário (R$) · Insumo 0 · ${nomes[n]}`,exact:true}).fill(String(30+n));
    if([3,5,10].includes(n+1))await expect(form.getByRole("heading",{name:`Fornecedores (${n+1})`})).toBeVisible();
  }
  await semRolagemLateral(page);
  await semViolacaoSeria(page,'[role="dialog"]');
  await captura(page,"mapa-10-ultima-coluna",width,theme);
  // Remove a quinta coluna: os preços das outras não mudam de dono.
  await form.getByLabel(`Mais ações de ${nomes[4]}`,{exact:true}).click();
  await captura(page,"mapa-menu-fornecedor",width,theme);
  await colunaDe(form,nomes[4]).getByRole("button",{name:"Remover fornecedor",exact:true}).click();
  const remover=page.getByRole("dialog",{name:"Remover fornecedor da cotação?"});
  await page.keyboard.press("Escape");
  await expect(remover).toHaveCount(0);
  await expect(form.getByLabel(`Mais ações de ${nomes[4]}`,{exact:true})).toBeFocused();
  await form.getByLabel(`Mais ações de ${nomes[4]}`,{exact:true}).click();
  await colunaDe(form,nomes[4]).getByRole("button",{name:"Remover fornecedor",exact:true}).click();
  await remover.getByRole("button",{name:"Remover fornecedor",exact:true}).click();
  await expect(form.getByRole("heading",{name:"Fornecedores (9)"})).toBeVisible();
  for(const n of [2,3,5,9])await expect(form.getByRole("spinbutton",{name:`Unitário (R$) · Insumo 0 · ${nomes[n]}`,exact:true})).toHaveValue(String(30+n));
  // Coluna inteira, com motivo.
  await form.getByLabel(`Mais ações de ${nomes[0]}`,{exact:true}).click();
  await colunaDe(form,nomes[0]).getByRole("button",{name:"Marcar todos como indisponíveis",exact:true}).click();
  const lote=page.getByRole("dialog",{name:"Marcar todos como indisponíveis?"});
  await lote.getByLabel("Motivo (opcional)").fill("Fechado para balanço");
  await captura(page,"coluna-indisponivel-confirmacao",width,theme);
  await lote.getByRole("button",{name:"Marcar 3 itens",exact:true}).click();
  await salvarMapa(page,form);
  const [salva]=app.state().cotacoes,todos=[...salva.propostas,...(salva.convidados||[])];
  expect(todos.map(p=>p.fornecedorId).sort()).toEqual(ids.filter((_,n)=>n!==4).sort());
  for(const n of [2,3,5,6,7,8,9])expect(todos.find(p=>p.fornecedorId===ids[n]).precos).toEqual({"ci-0":30+n});
  expect(todos.find(p=>p.id==="pr-1").precos).toEqual({"ci-0":11,"ci-1":10,"ci-2":14});
  expect(Object.values(salva.indisponiveis["pr-0"]).map(m=>m.motivo)).toEqual(Array(3).fill("Fechado para balanço"));
  await page.reload({waitUntil:"domcontentloaded"});await openPurchases(page);await navigate(page,"Cotar");
  const consulta=await abrirCotacaoSalva(page,COTACAO_ID);
  await expect(consulta.locator("th.quote-matrix__supplier")).toHaveCount(9);
  await expect(colunaDe(consulta,nomes[0])).toContainText("Todos os itens indisponíveis");
  await expect(colunaDe(consulta,nomes[0])).not.toContainText(/Aguardando/);
  await expect(botaoSelecionar(consulta,nomes[0])).toHaveCount(0);await expect(botaoSelecionar(consulta,nomes[1])).toBeVisible();
  if(width===1440)await titulosAlinhados(consulta,9);
  // O menor preço do insumo 0 era do fornecedor indisponível: agora é do seguinte.
  const insumo0=linhaDoItem(consulta,"Insumo 0").locator("td");
  await expect(insumo0.nth(0)).not.toContainText("Menor preço");await expect(insumo0.nth(1)).toContainText("Menor preço");
  await consulta.getByRole("button",{name:"Subtotal e detalhes",exact:true}).click();
  await consulta.getByRole("row",{name:/^Custo final/}).scrollIntoViewIfNeeded();
  await captura(page,"mapa-subtotal",width,theme);
  await semViolacaoSeria(page,'[role="dialog"]');
  expect(app.errors).toEqual([]);
 });

 test(`Cotação: documentos do convidado sem preço em ${width}px · ${theme}`,async({page})=>{
  const app=await abrirNoTema(page,width,theme,{prepare:prepararSc0002(cotacaoSc0002({ofertantes:[0,1]}))});
  expect(app.state().cotacoes[0].convidados.map(c=>c.id)).toContain("pr-2");
  await navigate(page,"Cotar");
  await page.locator(`[id="purchase-record-${COTACAO_ID}"]`).getByRole("button",{name:/^Comparar propostas · /}).click();
  await page.getByRole("tab",{name:"Documentos",exact:true}).click();
  const documentos=page.locator(".purchase-quote-documents"),convidado=documentos.filter({hasText:NOMES_FORNECEDORES[2]});
  await expect(documentos).toHaveCount(TOTAL_FORNECEDORES);
  await expect(convidado.getByRole("link",{name:/proposta-2\.pdf/})).toBeVisible();
  await expect(convidado.getByRole("button",{name:"Selecionar arquivo",exact:true})).toBeEnabled();
  await convidado.scrollIntoViewIfNeeded();
  await semRolagemLateral(page);
  await captura(page,"documentos-convidado",width,theme);
  expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
 });

 test(`Decisão do saldo com frete e desconto em ${width}px · ${theme}`,async({page})=>{
  const app=await abrirNoTema(page,width,theme,{prepare:prepararSaldoComDesconto});
  await navigate(page,"Cotar");
  const consulta=await abrirCotacaoSalva(page,COTACAO_ID);
  await consulta.getByRole("button",{name:"Usar a sugestão",exact:true}).click();
  await consulta.getByRole("button",{name:"Revisar decisão de 2 itens",exact:true}).click();
  const resumo=decisaoDoMapa(page).getByRole("region",{name:"Resumo dos pedidos"});
  // Saldo 2 × 20; frete 8 inteiro; desconto 6 da cesta de 60 entra como 4.
  await expect(resumo).toContainText(/1 pedido · R\$\s*44,00/);
  await expect(resumo).toContainText(/saldo da cotação: frete inteiro \(R\$\s*8,00\); demais custos na proporção dos itens/);
  await semRolagemLateral(page);
  await captura(page,"decisao-saldo-desconto",width,theme);
  expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
 });
}

test("Mapa em consulta cabe em 768px · marcell",async({page})=>{
  const app=await abrirNoTema(page,768,"marcell",{prepare:prepararSc0002(cotacaoSc0002())});
  await navigate(page,"Cotar");
  const consulta=await abrirCotacaoSalva(page,COTACAO_ID);
  await expect(consulta.locator("th.quote-matrix__supplier")).toHaveCount(TOTAL_FORNECEDORES);
  await semRolagemLateral(page);
  await captura(page,"mapa-consulta",768,"marcell");
  expect(app.errors).toEqual([]);
});

test("SC-0002 pela tela: 31 itens × 5 fornecedores geram 5 pedidos e R$ 620,00, sem duplicar no duplo clique",async({page})=>{
  test.setTimeout(240000);
  const app=await abrirNoTema(page,1440,"marcell",{prepare:prepararSc0002()});
  await navigate(page,"Solicitar");
  await (await abrirSolicitacao(page,SC_0002_NUMERO)).getByRole("button",{name:"Cotar todos os itens (31)",exact:true}).click();
  const form=formularioCotacao(page);
  for(let i=0;i<TOTAL_FORNECEDORES;i++){
    if(i>1)await form.getByRole("button",{name:"+ Adicionar fornecedor",exact:true}).click();
    await form.getByRole("combobox",{name:`Fornecedor ${i+1}`,exact:true}).selectOption(fornecedorId(i));
  }
  for(let j=0;j<TOTAL_ITENS;j++){
    const campos=form.locator(".quote-matrix tbody tr").nth(j).getByRole("spinbutton");
    for(let i=0;i<TOTAL_FORNECEDORES;i++)await campos.nth(i).fill(String(precoCaso(i,j)));
  }
  await abrirCondicoesDaMatriz(form);
  for(const nome of ["Frete (R$)","Desconto (R$)","Impostos adicionais (R$)","Outras despesas (R$)"])for(const campo of await form.getByLabel(nome,{exact:true}).all())await campo.fill("0");
  await form.getByRole("button",{name:"Salvar cotação",exact:true}).dblclick();
  await expect(form).toHaveCount(0);
  expect(app.state().cotacoes).toHaveLength(1);
  const [{id}]=app.state().cotacoes;
  await voltarALista(page);await navigate(page,"Cotar");
  const consulta=await abrirCotacaoSalva(page,id);
  await consulta.getByRole("button",{name:"Usar a sugestão",exact:true}).click();
  await consulta.getByRole("button",{name:"Revisar decisão de 31 itens",exact:true}).click();
  await expect(decisaoDoMapa(page).getByRole("region",{name:"Resumo dos pedidos"})).toContainText(/5 pedidos · R\$\s*620,00$|5 pedidos · R\$\s*620,00(?! ·)/);
  await decisaoDoMapa(page).getByRole("button",{name:"Gerar pedidos",exact:true}).dblclick();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(app.commands.filter(c=>c.type===OPERATIONAL_COMMAND.QUOTE_MAP_DECIDED)).toHaveLength(1);
  expect(resumoDosPedidos(app.state())).toEqual([7,6,6,6,6]);
  expect(totalDosPedidos(app.state())).toBe(62000);
  expect(app.state().pedidos.map(p=>p.titulo)).toEqual(Array(5).fill(SC_0002_TITULO));
  expect(app.state().cotacoes[0].status).toBe("decidida");
  // Cotar e decidir não gera estoque, nota nem movimento de caixa.
  expect([app.state().movEstoque,app.state().notasFiscais,app.state().transacoes]).toEqual([[],[],[]]);
  await expect(page.locator('[data-record^="pedidos:"]')).toHaveCount(5);
  await page.reload({waitUntil:"domcontentloaded"});await openPurchases(page);await navigate(page,"Pedidos");
  await expect(page.getByRole("button",{name:new RegExp(`^${SC_0002_TITULO} · PC-`)})).toHaveCount(5);
  expect(app.errors).toEqual([]);
});

test("Mapa: recusa, convite sem resposta e resposta em revisão são estados distintos",async({page})=>{
  const cotacao=semDocumentos(cotacaoSc0002({ofertantes:[0,3],indisponiveis:marcarIndisponiveis([1],Array.from({length:TOTAL_ITENS},(_,j)=>j))}));
  const app=await abrirNoTema(page,1440,"marcell",{prepare:state=>{
    prepararSc0002(cotacao)(state);
    const quote=state.cotacoes[0];
    const guardada=storeSupplierResponse(state,{quoteId:quote.id,proposalId:"pr-3",responseId:"resp-3",scope:quoteResponseScope(quote),
      body:{nome:"Vendedor QA",precos:{"ci-0":9},prazoDias:2,condicoesPagamento:"28 dias",custoFinal:{frete:0,desconto:0,impostos:0,despesas:0},obs:""}});
    if(!guardada.ok)throw new Error(guardada.reason);
    Object.assign(state,guardada.data);
  }});
  await navigate(page,"Cotar");
  const consulta=await abrirCotacaoSalva(page,COTACAO_ID);
  await expect(colunaDe(consulta,NOMES_FORNECEDORES[0])).not.toContainText(/Aguardando|indisponíveis$/);
  await expect(colunaDe(consulta,NOMES_FORNECEDORES[1])).toContainText("Todos os itens indisponíveis");
  await expect(colunaDe(consulta,NOMES_FORNECEDORES[2])).toContainText(/Aguardando/);
  await expect(colunaDe(consulta,NOMES_FORNECEDORES[2])).not.toContainText(/revisão|Todos os itens indisponíveis/);
  await expect(colunaDe(consulta,NOMES_FORNECEDORES[3])).toContainText(/revisão/i);
  await expect(botaoSelecionar(consulta,NOMES_FORNECEDORES[1])).toHaveCount(0);await expect(botaoSelecionar(consulta,NOMES_FORNECEDORES[0])).toBeVisible();
  await titulosAlinhados(consulta,TOTAL_FORNECEDORES);
  await captura(page,"mapa-tres-estados",1440,"marcell");
  expect(app.errors).toEqual([]);
});

test("Busca por código com e sem hífen, título sem acento e material fora do resumo em SC, PC e cotações",async({page})=>{
  const app=await abrirNoTema(page,1440,"marcell",{prepare:state=>{
    prepararSc0002(cotacaoSc0002(),{pedidos:[pedidoPlacaAcm(),pedidoPlacaAcm({id:"p-outro",numero:"PC-0077",titulo:"Outro pedido",itens:[{id:"po",materialId:"m-0",qtd:1,precoUnit:5}]})]})(state);
    state.solicitacoesCompra.push({...structuredClone(state.solicitacoesCompra[0]),id:"s-9",numero:"SC-0099",titulo:"Elétrica",cotacaoIds:[],itens:[{...state.solicitacoesCompra[0].itens[0],id:"si-x"}]});
  }});
  const conferir=async(aba,rotulo,termos,linhas,esperado)=>{
    await navigate(page,aba);
    const campo=page.getByLabel(rotulo,{exact:true});
    for(const termo of termos){await campo.fill(termo);await expect(linhas,`${aba}: ${termo}`).toHaveCount(1);await expect(linhas).toContainText(esperado);}
    await campo.fill("sem correspondência");await expect(linhas).toHaveCount(0);
    await page.getByRole("button",{name:"Limpar busca",exact:true}).last().click();await expect(campo).toHaveValue("");
  };
  await conferir("Solicitar","Buscar solicitações",["SC-0002","SC0002","0002","complementos hidraulicos",ULTIMO_MATERIAL],page.locator('[data-record^="solicitacoes:"]'),SC_0002_NUMERO);
  await conferir("Pedidos","Buscar pedidos",["PC-0001","PC0001","0001","Placa ACM","fachada"],page.locator('[data-record^="pedidos:"]'),"PC-0001");
  await conferir("Cotar","Buscar cotações",["SC-0002","sc0002","complementos hidraulicos",ULTIMO_MATERIAL,codigoDeCotacao({id:COTACAO_ID})],page.locator('.purchase-quotes-list > [id^="purchase-record-"]'),SC_0002_TITULO);
  expect(app.commands).toEqual([]);expect(app.errors).toEqual([]);
});

test("Pedido direto: título digitado permanece após ajustar e recarregar; pedido antigo sem título continua utilizável",async({page})=>{
  const app=await enter(page);await selectWork(page);await navigate(page,"Pedidos");
  // PC-002 é antigo, sem título: a lista deriva um nome só para exibição.
  await expect(linhaDoPedido(page,"PC-002")).toHaveCount(1);
  expect(app.state().pedidos.find(p=>p.id==="draft").titulo).toBeUndefined();
  await (await abrirPedido(page,"PC-002")).getByRole("button",{name:"Revisar pedido",exact:true}).click();
  const edicao=page.getByRole("dialog",{name:"Pedido PC-002"});
  await edicao.getByLabel("Título do pedido").fill("Cimento da fundação");
  await edicao.getByLabel("Motivo do ajuste *").fill("Nomear o pedido");
  await edicao.getByRole("button",{name:"Salvar rascunho",exact:true}).click();
  await expect(edicao).toHaveCount(0);
  await page.reload({waitUntil:"domcontentloaded"});await openPurchases(page);await navigate(page,"Pedidos");
  await expect(page.getByRole("button",{name:"Cimento da fundação · PC-002 Ver detalhes",exact:true})).toBeVisible();
  expect(app.state().pedidos.find(p=>p.id==="draft")).toMatchObject({numero:"PC-002",titulo:"Cimento da fundação"});
  expect(app.state().pedidos.filter(p=>p.id!=="draft").every(p=>p.titulo===undefined)).toBe(true);
  expect(app.errors).toEqual([]);
});
