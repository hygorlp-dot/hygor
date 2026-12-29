import {test,expect} from '@playwright/test';
import {data,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';
import {buildFinancialLedger,selectDRE} from '../src/domains/financeiro/ledger.js';
import {buildRequestedDreProjectionRows} from '../server/dre-projection.js';
import {chooseWork,compactShell,expectWork,selectWorkspaceArea,withWorkContext,workSummary} from './helpers/workspace-navigation.js';

// Carimbo de contexto (Etapa 1): a obra escolhida no topo vale para as telas
// que o seguem, e trocar a obra nessas telas atualiza o carimbo.
async function enter(page,tab,dados=data,theme='marcell',usuario=profile){
  let state=structuredClone(dados),revision=0;
  // This scenario starts from an already synchronized plan. Missing version
  // links trigger a separate budget migration, unrelated to the work stamp.
  state.condominios??=[];
  for(const plan of state.planos||[]){
    const budget=(state.orcamentos||[]).find(item=>item.id===plan.budgetId);
    if(budget)plan.budgetVersionId??=budget.versionId||budget.id;
  }
  const financialSnapshot=value=>({
    dre:selectDRE(buildFinancialLedger(value),{competence:'2026-11'}),
    company:buildRequestedDreProjectionRows(value,[{year:2026,month:10,period:'mes',scope:'company_dre'}])[0].payload.lucroLiquido,
  });
  const before=financialSnapshot(state);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-11-01T12:00:00-03:00'));
  await page.addInitScript(({tab,user,theme})=>{sessionStorage.setItem(`arcd-section:${user}`,tab);localStorage.setItem('arcd-theme',theme);},{tab,user:usuario.id,theme});
  await page.route('https://**/*',r=>r.abort());
  await page.route('**/api/**',r=>r.fulfill({json:{ok:true,items:[],bases:[],presencas:[],connected:false,reply:''}}));
  await page.route('**/api/data',r=>{
    const body=r.request().postDataJSON()||{};
    if(body.action==='financial-dre-report'){
      const [row]=buildRequestedDreProjectionRows(state,[{year:body.year,month:body.month,period:body.period,scope:body.obraId}]);
      return r.fulfill({json:{ok:true,source:'canonical_ledger',current:row?.payload}});
    }
    if(['save','save-sections'].includes(body.action)){
      const next={...state,...(body.sections||body.payload||{})};
      for(const [key,delta] of Object.entries(body.sectionDeltas||{})){
        const removed=new Set(delta.removed||[]),changed=new Map((delta.changed||[]).map(row=>[row.id,row]));
        next[key]=(state[key]||[]).filter(row=>!removed.has(row.id)&&!changed.has(row.id)).concat([...changed.values()]);
      }
      expect(financialSnapshot(next)).toEqual(before);
      state=structuredClone(next);revision++;
    }
    return r.fulfill({json:{ok:true,usuarios:[usuario],precisaSetup:false,usuario,data:state,current:null,history:[],accessToken:'stamp-local-only',refreshToken:'stamp-local-only',updatedAt:new Date(Date.UTC(2026,10,1,15,0,revision)).toISOString()}});
  });
  await page.goto('/');await page.locator('#login-email').fill(usuario.email);await page.locator('#login-senha').fill('stamp-local-only');
  await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();await expect(page.locator('.arcd-main')).toBeVisible();
  await expect(page.locator('.arcd-main .arcd-page-loading')).toHaveCount(0);
  return errors;
}
// O carimbo fica no topo do computador; abaixo de 1100 px, na folha que o título abre (`withWorkContext`,
// `chooseWork` e `expectWork` tratam as duas larguras) e o topo mostra só o texto da obra sob o título.
const resumoNoTopo=async(page,texto)=>{if(compactShell(page))await expect(workSummary(page)).toHaveText(texto);};
const screenObra=page=>page.locator('main').getByLabel('Obra',{exact:true});

test('Materiais e compras abre o pedido recebido da etapa',async({page},info)=>{
  const state=structuredClone(data);
  const plan=state.planos.find(item=>item.obraId==='a');
  const stage=plan.tarefas.find(task=>task.etapaId&&!task.titulo);
  state.solicitacoesCompra=[{id:'req-stage',numero:'SC-ETAPA',obraId:'a',status:'enviada',
    planningOrigin:{planId:plan.id,stageId:stage.etapaId}}];
  state.pedidos=[{id:'order-stage',obraId:'a',numero:'PC-ETAPA',status:'recebido',solicitacaoId:'req-stage',
    itens:[{id:'order-line',materialId:'steel',qtd:10,qtdRecebida:10,recebimentos:[{data:'2026-11-04',qtd:10}]}]}];
  const theme=page.viewportSize().width<768?'noite':'marcell';
  const errors=await enter(page,'plan',state,theme);
  await chooseWork(page,'a');
  await page.getByRole('button',{name:'Materiais e compras',exact:true}).click();
  const panel=page.getByRole('region',{name:'Materiais e compras da etapa'});
  const stageSelect=panel.getByLabel('Etapa do planejamento');
  await stageSelect.selectOption(stage.id);
  await expect(panel).toContainText('Último recebimento em 04/11/2026');
  const order=panel.getByRole('button',{name:'Abrir pedido PC-ETAPA'});
  await expect(order).toBeVisible();
  await stageSelect.hover();
  await expect.poll(()=>stageSelect.evaluate(element=>{
    const luminance=color=>color.match(/\d+/g).slice(0,3).map(value=>{
      const channel=Number(value)/255;
      return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;
    }).reduce((total,value,index)=>total+value*[0.2126,0.7152,0.0722][index],0);
    const style=getComputedStyle(element);
    const levels=[luminance(style.color),luminance(style.backgroundColor)];
    return (Math.max(...levels)+0.05)/(Math.min(...levels)+0.05);
  })).toBeGreaterThanOrEqual(4.5);
  await panel.screenshot({path:info.outputPath(`planejamento-compra-${theme}.png`)});
  await order.click();
  await expect(page.getByRole('dialog')).toContainText('PC-ETAPA');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

test('separa avanço, boletim e custo reconhecido da obra no mês',async({page},info)=>{
  const state=structuredClone(data);
  state.medicoesObra=[
    {id:'approved',obraId:'a',status:'aprovada',dataMedicao:'2026-10-22',numero:1,avancoFisico:31.25},
    {id:'cancelled',obraId:'a',status:'cancelada',dataMedicao:'2026-10-29',numero:2,avancoFisico:99},
  ];
  state.notasFiscais=[{id:'cost',obraId:'a',numero:'77',status:'aprovada',valorBruto:731,competencia:'2026-11',emissao:'2026-11-01'}];
  const theme=page.viewportSize().width<768?'noite':'marcell';
  const errors=await enter(page,'plan',state,theme);
  await chooseWork(page,'a');
  const summary=page.locator('[aria-label="Avanço e orçamento"]');
  await expect(summary).toContainText('Valor do avanço informado');
  await expect(summary).toContainText('31,25%');
  await expect(summary).toContainText('Medição 1 · 22/10/2026');
  await expect(summary).not.toContainText('99%');
  await page.getByText('Mais detalhes: orçamento em uso, linha de base e DRE',{exact:true}).click();
  await expect(page.getByRole('note').filter({hasText:'Vínculos por item com valor'})).toBeVisible();
  await summary.screenshot({path:info.outputPath(`planejamento-avanco-${theme}.png`)});
  const dre=page.getByRole('region',{name:'Integração com o DRE'});
  await dre.getByText('Resultado no DRE · 11/2026',{exact:true}).click();
  await dre.getByRole('button',{name:'Consultar valores no DRE'}).click();
  await expect(dre).toContainText(/R\$\s*1\.531,00/);
  await chooseWork(page,'b');
  await expect(summary).toContainText('Sem boletim aprovado');
  await expect(dre).not.toContainText('1.531,00');
  await dre.getByText('Resultado no DRE · 11/2026',{exact:true}).click();
  await dre.getByRole('button',{name:'Consultar valores no DRE'}).click();
  await expect(dre).toContainText(/R\$\s*0,00/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

test('o calendário indica dias trabalhados e distingue feriados por ano',async({page},info)=>{
  const state=structuredClone(data);
  const plan=state.planos.find(item=>item.obraId==='a');
  plan.diasSemana=[1,2,3,4,5,6];
  plan.pularFeriados=true;
  plan.feriados=[{data:'2026-12-25',nome:'Natal'},{data:'2027-12-25',nome:'Natal'}];
  const theme=page.viewportSize().width<768?'noite':'marcell';
  const errors=await enter(page,'plan',state,theme);
  await chooseWork(page,'a');
  const days=page.getByRole('button',{name:'Calendário de trabalho',exact:true});
  await days.click();
  const dialog=page.getByRole('dialog',{name:'Calendário de trabalho',exact:true});
  const sunday=dialog.getByRole('button',{name:'Dom',exact:true});
  const saturday=dialog.getByRole('button',{name:'Sáb',exact:true});
  await expect(sunday).toHaveAttribute('aria-pressed','false');
  await expect(saturday).toHaveAttribute('aria-pressed','true');
  expect(await saturday.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(
    await sunday.evaluate(el=>getComputedStyle(el).backgroundColor));
  await expect(dialog).toContainText('25/12/2026');
  await expect(dialog).toContainText('25/12/2027');
  await dialog.screenshot({path:info.outputPath(`planejamento-calendario-${theme}.png`)});
  await sunday.press('Space');
  await expect(sunday).toHaveAttribute('aria-pressed','true');
  await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
  await days.click();
  await expect(sunday).toHaveAttribute('aria-pressed','false');
  expect(errors).toEqual([]);
});

test('o cronograma identifica o orçamento de controle ou o rascunho vinculado',async({page},info)=>{
  const state=structuredClone(data);
  const original=state.orcamentos.find(budget=>budget.id==='budget-a');
  state.orcamentos.push({...original,id:'budget-a-revision',versionId:'budget-a-revision',versionNumber:2,nome:'Revisão R02',updatedAt:'2026-10-31'});
  const approved=state.orcamentos.find(budget=>budget.id==='budget-b');
  Object.assign(approved,{versionId:'budget-b',versionNumber:3,versionStatus:'aprovado',lockedAt:'2026-10-25'});
  state.budgetBaselines=[{id:'baseline-b',obraId:'b',budgetId:'budget-b',budgetVersionId:'budget-b',tipo:'controle',ativo:true}];
  const theme=page.viewportSize().width<768?'noite':'marcell';
  const errors=await enter(page,'plan',state,theme);
  const source=page.getByRole('note').filter({hasText:'Orçamento em uso no cronograma'});
  await chooseWork(page,'a');
  await page.getByText('Mais detalhes: orçamento em uso, linha de base e DRE',{exact:true}).click();
  await expect(source).toContainText(`V1 · ${original.nome} · Rascunho vinculado ao plano.`);
  await expect(source).not.toContainText('Revisão R02');
  await source.screenshot({path:info.outputPath(`planejamento-origem-${theme}.png`)});
  await chooseWork(page,'b');
  await expect(source).toContainText(`V3 · ${approved.nome} · Orçamento de controle ativo.`);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

for(const theme of ['marcell','noite','vidro'])test(`Obras mantém a versão de controle do orçamento até o levantamento diário · ${theme}`,async({page},info)=>{
  const state=structuredClone(data);
  const budget=state.orcamentos.find(item=>item.id==='budget-b');
  Object.assign(budget,{versionId:budget.id,versionNumber:3,versionStatus:'aprovado',lockedAt:'2026-10-25'});
  state.budgetBaselines=[{id:'baseline-b',obraId:'b',budgetId:budget.id,budgetVersionId:budget.id,tipo:'controle',ativo:true}];
  const mobile=page.viewportSize().width<768;
  const errors=await enter(page,'obras',state,theme);
  const main=page.getByRole('main');
  await main.getByRole('article').filter({hasText:'Residencial Horizonte'}).getByRole('button',{name:/^Abrir obra/}).click();
  const screen=main.getByRole('combobox',{name:'Telas da obra',exact:true});
  if(mobile)await screen.selectOption('orc');
  else await main.getByRole('button',{name:'Obra',exact:true}).click();
  await expect(main.getByText('Controle ativo',{exact:true})).toBeVisible();
  await expect(main.getByText('Versão 3 · Aprovada',{exact:true})).toBeVisible();
  if(mobile)await screen.selectOption('plan');
  else await main.getByRole('button',{name:'Planejamento',exact:true}).click();
  await page.getByText('Mais detalhes: orçamento em uso, linha de base e DRE',{exact:true}).click();
  const note=main.getByRole('note').filter({hasText:'Orçamento em uso no cronograma'});
  await expect(note).toContainText(`V3 · ${budget.nome} · Orçamento de controle ativo.`);
  await note.screenshot({path:info.outputPath(`planejamento-controle-${theme}.png`)});
  if(mobile)await screen.selectOption('rdo');
  else await main.getByRole('button',{name:'Diário de obra',exact:true}).click();
  await main.getByRole('button',{name:'Novo diário'}).click();
  await expect(main.getByLabel('Obra',{exact:true})).toHaveValue('Residencial Horizonte');
  await main.getByRole('button',{name:'+ Serviço',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Novo serviço'});
  const source=dialog.getByRole('note').filter({hasText:'Orçamento de controle da obra'});
  await expect(source).toContainText(`V3 · ${budget.nome}`);
  const item=budget.itens.find(row=>row.tipo!=='titulo'&&row.unidade&&Number(row.quantidade)>0);
  await dialog.getByLabel('Item do orçamento da atividade').selectOption(item.id);
  await expect(dialog.getByLabel('Unidade da produção')).toHaveValue(item.unidade);
  await source.screenshot({path:info.outputPath(`diario-controle-${theme}.png`)});
  expect(errors).toEqual([]);
});

for(const theme of ['marcell','noite','vidro'])test(`Obras mantém o contexto em licenciamento, qualidade e medição · ${theme}`,async({page},info)=>{
  const state=structuredClone(data);
  const budget=state.orcamentos.find(item=>item.id==='budget-b');
  Object.assign(budget,{versionId:budget.id,versionNumber:3,versionStatus:'aprovado',lockedAt:'2026-10-25'});
  state.budgetBaselines=[{id:'baseline-b',obraId:'b',budgetId:budget.id,budgetVersionId:budget.id,tipo:'controle',ativo:true}];
  const mobile=page.viewportSize().width<768;
  const errors=await enter(page,'obras',state,theme);
  const main=page.getByRole('main');
  await main.getByRole('article').filter({hasText:'Residencial Horizonte'}).getByRole('button',{name:/^Abrir obra/}).click();
  const screen=main.getByRole('combobox',{name:'Telas da obra',exact:true});
  if(mobile)await screen.selectOption('licenca');
  else {
    await main.getByRole('button',{name:'Recursos',exact:true}).click();
    await main.getByRole('button',{name:'Licenciamento',exact:true}).click();
  }
  await expect(main.getByLabel('Obra',{exact:true})).toHaveValue('Residencial Horizonte');
  await expect(main.getByRole('group',{name:'Situação dos documentos'})).toContainText('Pendentes');
  await main.getByRole('group',{name:'Situação dos documentos'}).screenshot({path:info.outputPath('licenciamento.png')});
  if(mobile)await screen.selectOption('qualidade');
  else await main.getByRole('button',{name:'Gestão da qualidade',exact:true}).click();
  const quality=main.getByRole('note').filter({hasText:'Orçamento de controle para gerar fichas'});
  await expect(quality).toContainText(`V3 · ${budget.nome}`);
  await expect(main.getByRole('button',{name:'Gerar/atualizar plano'})).toBeEnabled();
  await quality.screenshot({path:info.outputPath('qualidade.png')});
  if(mobile)await screen.selectOption('med');
  else {
    await main.getByRole('button',{name:'Obra',exact:true}).click();
    await main.getByRole('button',{name:'Avanço físico',exact:true}).click();
  }
  const measurement=main.getByRole('note').filter({hasText:'Orçamento de controle da medição'});
  await expect(measurement).toContainText(`V3 · ${budget.nome}`);
  await expect(main.getByRole('button',{name:'Confirmar boletim'}).first()).toBeVisible();
  await measurement.screenshot({path:info.outputPath('medicao.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

for(const theme of ['marcell','noite','vidro'])test(`Estoques e equipamentos preservam a obra e o pedido exato · ${theme}`,async({page},info)=>{
  const state=structuredClone(data);
  const original=state.pedidos[0];
  const order={...original,id:'pedido-horizonte-estoque',obraId:'b',numero:'PC-EST-71'};
  const material=state.materiais.find(item=>item.id===order.itens[0].materialId);
  state.pedidos.push(order,{...original,id:'pedido-outra-obra',numero:order.numero,obraId:'a'});
  state.movEstoque.push({id:'entrada-horizonte',pedidoId:order.id,obraId:'b',materialId:material.id,tipo:'entrada',qtd:4,data:'2026-10-30'});
  const mobile=page.viewportSize().width<768;
  const errors=await enter(page,'obras',state,theme);
  const main=page.getByRole('main');
  await main.getByRole('article').filter({hasText:'Residencial Horizonte'}).getByRole('button',{name:/^Abrir obra/}).click();
  const screen=main.getByRole('combobox',{name:'Telas da obra',exact:true});
  if(mobile)await screen.selectOption('equip');
  else await main.getByRole('button',{name:'Recursos',exact:true}).click();
  await expect(main.getByRole('note').filter({hasText:'Obra de referência'})).toContainText('Residencial Horizonte');
  if(mobile)await screen.selectOption('est');
  else {
    await main.getByRole('button',{name:'Suprimentos',exact:true}).click();
    await main.getByRole('button',{name:'Estoque',exact:true}).click();
  }
  await expect(main.getByRole('note').filter({hasText:'Obra do estoque'})).toContainText('Residencial Horizonte');
  if(mobile)await selectWorkspaceArea(page,'Áreas do estoque','Movimentos');
  else await main.getByRole('button',{name:'Movimentos',exact:true}).click();
  await main.getByLabel('Buscar material',{exact:true}).fill(material.descricao);
  const origin=main.getByRole('button',{name:`Abrir pedido ${order.numero}`,exact:true});
  await expect(origin).toBeVisible();
  await origin.screenshot({path:info.outputPath('pedido-de-origem.png')});
  await origin.click();
  const dossier=page.getByRole('dialog',{name:'Ficha completa da compra conjunta'});
  await expect(dossier).toContainText(order.numero);
  await expect(dossier).toContainText('Obra do pedido: Residencial Horizonte');
  await dossier.getByRole('button',{name:'Fechar',exact:true}).click();
  await page.getByRole('button',{name:'Voltar a Residencial Horizonte',exact:true}).click();
  await expect(main.getByLabel('Buscar material',{exact:true})).toHaveValue(material.descricao);
  await expect(origin).toBeVisible();
  expect(errors).toEqual([]);
});

test('a obra do carimbo vale para Planejamento e Avanço físico, nos dois sentidos',async({page})=>{
  const errors=await enter(page,'plan');
  await withWorkContext(page,carimbo=>expect(carimbo.locator('select')).toBeVisible());
  if(compactShell(page))await expect(workSummary(page)).toBeVisible();
  await chooseWork(page,'b');
  await expectWork(page,'b');
  // O Planejamento só tem obras ativas aqui: a escolha fica no topo, sem seletor repetido.
  await expect(screenObra(page)).toHaveCount(0);
  // Outra tela que segue o carimbo abre já na obra escolhida.
  await page.evaluate(()=>{sessionStorage.setItem('arcd_med_obra','');});
  await page.keyboard.press('Control+k');
  const search=page.getByPlaceholder('Buscar obra, lead, pedido, funcionário, tela...');
  await search.fill('Avanço físico');
  await search.locator('xpath=../..').getByRole('button').filter({hasText:'Avanço físico'}).first().click();
  await expect(page.getByRole('heading',{name:'Avanço físico',exact:true})).toBeVisible();
  // Sem obra concluída, a tela não repete o seletor: a obra do topo vale ao chegar e ao trocar.
  await expect(screenObra(page)).toHaveCount(0);
  await expectWork(page,'b');
  await chooseWork(page,'a');
  await expectWork(page,'a');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

test('Compras e Financeiro seguem o carimbo, inclusive em "Todas as obras"',async({page})=>{
  const errors=await enter(page,'cmp');
  // O topo é o seletor de obra das duas telas; a nota Escopo diz o que está na tela.
  const compras=page.getByRole('group',{name:'Comandos de Compras'});
  const comprasEscopo=compras.locator('#cmp-escopo');
  await expect(compras.getByLabel('Obra',{exact:true})).toHaveCount(0);
  await expect(comprasEscopo).toHaveText('Escopo: Todas as obras · segue a Obra em foco');await expectWork(page,'');
  await chooseWork(page,'b');
  await expect(comprasEscopo).toHaveText('Escopo: Obra Residencial Horizonte · segue a Obra em foco');
  async function open(label){
    await page.keyboard.press('Control+k');
    const search=page.getByPlaceholder('Buscar obra, lead, pedido, funcionário, tela...');
    await search.fill(label);
    await search.locator('xpath=../..').getByRole('button').filter({hasText:label}).first().click();
  }
  await open('Gestão financeira');
  const finance=page.getByRole('group',{name:'Comandos do Financeiro'});
  await expect(finance.getByLabel('Obra',{exact:true})).toHaveCount(0);
  await expectWork(page,'b');
  await expect(page.locator('#fin-escopo')).toContainText('Obra Residencial Horizonte');
  // "Todas as obras" no topo limpa o carimbo; o carimbo vazio volta Compras a "Todas".
  await chooseWork(page,'');
  await expect(page.locator('#fin-escopo')).toContainText('Todas as obras');
  await open('Compras');
  await expect(comprasEscopo).toContainText('Todas as obras');
  expect(errors).toEqual([]);
});

test('o Diário segue o carimbo na lista e no editor',async({page})=>{
  // Os filtros só aparecem quando existe diário para filtrar.
  const errors=await enter(page,'rdo',{...data,rdos:[{id:'rdo-a',codigo:1,version:1,obraId:'a',data:'2026-10-30',status:'preparacao'}]});
  // Sem obra concluída, a lista não repete o seletor do topo.
  await expect(screenObra(page)).toHaveCount(0);
  await expect(page.locator('main').getByText('RDO-001')).toBeVisible();
  await chooseWork(page,'b');
  await expect(page.locator('main').getByText('Nenhum diário desta obra ainda')).toBeVisible();
  // Ver todas limpa o carimbo; escolher de novo volta a obra.
  await page.locator('main').getByRole('button',{name:'Ver diários de todas as obras'}).click();
  await expectWork(page,'');
  await chooseWork(page,'b');
  // O diário novo abre na obra do carimbo, e trocar o carimbo troca a obra do editor.
  await page.locator('main').getByRole('button',{name:'Novo diário'}).click();
  await expect(screenObra(page)).toHaveValue('b');
  await chooseWork(page,'a');
  await expect(screenObra(page)).toHaveValue('a');
  // Trocar a obra no editor muda o carimbo.
  await screenObra(page).selectOption('b');
  await expectWork(page,'b');
  expect(errors).toEqual([]);
});

test('Estoque, Licenciamento, Marcos e Curva A e Terceirizados seguem o carimbo',async({page})=>{
  // Começa em Compras: o Planejamento grava o plano ao trocar de obra, e a API
  // simulada deste teste não confirma gravações.
  const errors=await enter(page,'cmp');
  // Terceirizados não tem seletor de obra próprio: a nota de escopo diz a obra do topo.
  const tercEscopo=page.locator('#terc-escopo');
  async function open(label){
    await page.keyboard.press('Control+k');
    const search=page.getByPlaceholder('Buscar obra, lead, pedido, funcionário, tela...');
    await search.fill(label);
    await search.locator('xpath=../..').getByRole('button').filter({hasText:label}).first().click();
    await expect(page.locator('.arcd-main .arcd-page-loading')).toHaveCount(0);
    // O filtro de obra dos Terceirizados fica na aba Cadastro.
    // As abas "Selecionar visão" são a mesma faixa de botões em toda largura.
    if(label==='Terceirizados')await selectWorkspaceArea(page,'Selecionar visão','Cadastro');
  }
  await chooseWork(page,'b');
  for(const label of ['Estoque','Licenciamento','Marcos e Curva A','Terceirizados']){
    await open(label);
    await expectWork(page,'b',label);
    // Licenciamento e Marcos só mostram seletor próprio quando há obra concluída.
    if(['Licenciamento','Marcos e Curva A'].includes(label))await expect(screenObra(page),label).toHaveCount(0);
    // Estoque e Terceirizados não repetem o seletor do topo: a nota de escopo diz a obra.
    else {
      await expect(screenObra(page),label).toHaveCount(0);
      await expect(label==='Estoque'?page.locator('#est-escopo'):tercEscopo,label).toHaveText('Escopo: Obra Residencial Horizonte · segue a Obra em foco');
    }
  }
  // "Todas as obras" no topo, nos Terceirizados, limpa o carimbo. Com o carimbo vazio o
  // Estoque abre na primeira obra; trocar a obra no topo troca a do Estoque.
  await chooseWork(page,'');
  await expect(tercEscopo).toHaveText('Escopo: Todas as obras · segue a Obra em foco');
  await open('Estoque');
  await expectWork(page,'a');
  await chooseWork(page,'b');
  await expect(page.locator('#est-escopo')).toHaveText('Escopo: Obra Residencial Horizonte · segue a Obra em foco');
  await open('Terceirizados');
  await expectWork(page,'b');
  await expect(tercEscopo).toHaveText('Escopo: Obra Residencial Horizonte · segue a Obra em foco');
  expect(errors).toEqual([]);
});

test('o nome da obra no topo aparece inteiro, também no celular',async({page})=>{
  const errors=await enter(page,'cmp');
  await chooseWork(page,'b');
  // Largura natural = a de uma cópia sem limite, só com a obra escolhida. Nome maior que a tela fica inteiro na dica.
  // No celular o seletor fica na folha do título: vale a mesma medida lá dentro.
  await withWorkContext(page,async carimbo=>{
    const seletor=carimbo.locator('select');
    await expect(seletor).toHaveAttribute('title','Residencial Horizonte');
    const largura=await seletor.evaluate(el=>{
      const copia=el.cloneNode(false);copia.append(el.selectedOptions[0].cloneNode(true));copia.style.cssText='position:absolute;visibility:hidden;width:auto;max-width:none;min-width:0;flex:none';
      el.parentNode.appendChild(copia);const natural=copia.getBoundingClientRect().width;copia.remove();
      return {natural:Math.ceil(natural),atual:Math.floor(el.getBoundingClientRect().width)};
    });
    expect(largura.atual,`seletor com ${largura.atual}px, precisa de ${largura.natural}px`).toBeGreaterThanOrEqual(largura.natural-1);
    const caixa=await carimbo.boundingBox();
    expect(caixa.x).toBeGreaterThanOrEqual(0);
    expect(caixa.x+caixa.width).toBeLessThanOrEqual(page.viewportSize().width);
  });
  // E o topo do celular escreve o nome inteiro sob o título, sem reticências e sem sair da tela.
  if(compactShell(page)){
    const resumo=workSummary(page);
    await expect(resumo).toBeVisible();
    await expect(resumo).toHaveText('Residencial Horizonte');
    const linha=await resumo.evaluate(el=>({cabe:el.scrollWidth<=el.clientWidth+1,direita:el.getBoundingClientRect().right,esquerda:el.getBoundingClientRect().left}));
    expect(linha.cabe,'o nome da obra sob o título não pode ser cortado').toBe(true);
    expect(linha.esquerda).toBeGreaterThanOrEqual(0);
    expect(linha.direita).toBeLessThanOrEqual(page.viewportSize().width);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

// No celular, período e obra ficam recolhidos em uma linha.
const abrirPeriodo=async page=>{const linha=page.locator('main summary').filter({hasText:/^Período/});if(await linha.isVisible())await linha.click();};

test('Relatórios mensais de mão de obra seguem o carimbo, inclusive em "Todas as obras"',async({page})=>{
  const errors=await enter(page,'relat');
  // O Painel analítico não repete o seletor: o topo escolhe e a nota diz o escopo.
  const escopo=page.locator('#relat-escopo');
  await expect(page.locator('main').getByLabel('Escopo da análise',{exact:true})).toHaveCount(0);
  await expect(escopo).toContainText('Todas as obras');
  await chooseWork(page,'b');
  await expect(escopo).toContainText('Obra Residencial Horizonte');
  await chooseWork(page,'a');
  await expect(escopo).toContainText('Obra Residencial Alameda');
  await chooseWork(page,'');
  await expect(escopo).toContainText('Todas as obras');
  expect(errors).toEqual([]);
});

for(const theme of ['marcell','noite','vidro'])test(`Relatórios exibem os filtros que afetam cada consulta · ${theme}`,async({page},info)=>{
  const errors=await enter(page,'relat',data,theme);
  const main=page.locator('main');
  // Mês e ano ficam num seletor só desde VG-9 (24/12/2026).
  const month=main.getByLabel('Mês do relatório',{exact:true});
  const view=main.getByLabel('Selecionar visão',{exact:true});
  async function openReport(value,name){
    if(await view.isVisible())await view.selectOption(value);
    else await main.getByRole('button',{name,exact:true}).click();
  }
  await expect(month).toBeAttached();
  await abrirPeriodo(page);
  await month.selectOption('2026-9');
  await chooseWork(page,'b');
  await expect(main.locator('#relat-escopo')).toContainText('Obra Residencial Horizonte');
  await page.screenshot({path:info.outputPath('painel-analitico.png'),animations:'disabled'});
  await openReport('caixa','Caixa de obra');
  await expect(month).toHaveCount(0);
  await expect(main.getByRole('note').filter({hasText:'Saldo acumulado'})).toContainText('Empresa · todas as obras');
  await withWorkContext(page,carimbo=>expect(carimbo).toHaveText('EscopoEmpresa · todas as obras'));
  await resumoNoTopo(page,'Empresa · todas as obras');
  await openReport('compras','Relatório de compras');
  await expect(month).toHaveCount(0);
  await expect(main.getByLabel('De',{exact:true})).toBeVisible();
  await expect(main.getByLabel('Até',{exact:true})).toBeVisible();
  await expect(main.getByLabel('Quem pagou',{exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('relatorio-de-compras.png'),animations:'disabled'});
  await openReport('custos','Painel analítico');
  await expect(month).toHaveValue('2026-9');
  await expectWork(page,'b');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

test('DRE obras identifica a obra consultada independentemente do carimbo',async({page})=>{
  const errors=await enter(page,'cmp',data,'noite');
  async function open(label){
    await page.keyboard.press('Control+k');
    const search=page.getByPlaceholder('Buscar obra, lead, pedido, funcionário, tela...');
    await search.fill(label);
    await search.locator('xpath=../..').getByRole('button').filter({hasText:label}).first().click();
  }
  await chooseWork(page,'a');
  await open('DRE obras');
  const main=page.locator('main');
  const scope=main.locator('#dre-escopo');
  // Consolidado é da empresa: o topo diz isso, sem escolha.
  await expect(scope).toContainText('Empresa · todas as obras');
  await withWorkContext(page,topo=>expect(topo).toHaveText('EscopoEmpresa · todas as obras'));
  await resumoNoTopo(page,'Empresa · todas as obras');
  const view=main.getByLabel('Visão do DRE',{exact:true});
  if(await view.isVisible())await view.selectOption('obra');
  else await main.getByRole('button',{name:/^Por obra/}).click();
  await main.getByLabel('Obra em análise',{exact:true}).selectOption('b');
  await expect(scope).toContainText(/Obra Residencial Horizonte.*novembro 2026.*mês completo/i);
  // Em "Por obra" o topo mostra só a obra em análise; o carimbo não muda.
  await withWorkContext(page,topo=>expect(topo).toHaveText('ObraResidencial Horizonte'));
  await resumoNoTopo(page,'Residencial Horizonte');
  expect(await page.evaluate(()=>sessionStorage.getItem('arcd_obra_contexto'))).toBe('a');
  expect(errors).toEqual([]);
});

for(const theme of ['marcell','noite','vidro'])test(`Folha leva obra, quinzena e grupo para revisar o ponto · ${theme}`,async({page},info)=>{
  const state=structuredClone(data);
  const employee=state.employees[0];
  employee.role='Pedreira';
  state.attendance[employee.id]={
    '2026-10-23':{status:'P',obraId:'a'},
    '2026-10-26':{status:'F',obraId:'a'},
  };
  const writes=[];
  page.on('request',request=>{
    if(!request.url().endsWith('/api/data')||request.method()!=='POST')return;
    const action=request.postDataJSON()?.action;
    if(['save','save-sections','attendance-upsert','operational-command'].includes(action))writes.push(action);
  });
  const errors=await enter(page,'folha',state,theme);
  const payroll=page.locator('.payroll-workspace');
  const payrollScope=payroll.getByRole('region',{name:'Mês e equipe da folha'});
  const revealScope=async()=>{
    if(!await payrollScope.isVisible())await payroll.locator('summary').filter({hasText:'Mês e equipe'}).click();
  };
  await payroll.getByRole('heading',{name:'Folha',exact:true}).waitFor();
  await revealScope();
  await payrollScope.getByLabel('Mês de referência',{exact:true}).selectOption('9');
  await payrollScope.getByLabel('Ciclo da folha',{exact:true}).selectOption('2');
  await payrollScope.getByLabel('Obra',{exact:true}).selectOption('a');
  await payrollScope.getByRole('button',{name:'Pessoal de obra',exact:true}).click();
  await page.screenshot({path:info.outputPath('folha-recorte.png'),animations:'disabled'});
  await payroll.getByRole('button',{name:'Revisar ponto',exact:true}).click();
  const point=page.locator('.ponto-geral');
  await expect(point.getByLabel('Mês',{exact:true})).toHaveValue('9');
  await expect(point.getByLabel('Ano',{exact:true})).toHaveValue('2026');
  await expect(point.getByLabel('Ciclo',{exact:true})).toHaveValue('2');
  await expect(point.getByLabel('Obra',{exact:true})).toHaveValue('a');
  await expect(point.getByRole('button',{name:'Pessoal de obra',exact:true})).toHaveAttribute('aria-current','page');
  await expect(point.getByRole('heading',{name:'Gestão do ponto'})).toBeVisible();
  const employeeRow=point.getByRole('row').filter({hasText:employee.name});
  await expect(employeeRow.getByTitle('Presente',{exact:true})).toHaveCount(1);
  await expect(employeeRow.getByTitle('Falta',{exact:true})).toHaveCount(1);
  expect(await employeeRow.getByTitle('Sem registro',{exact:true}).count()).toBeGreaterThan(0);
  await page.screenshot({path:info.outputPath('ponto-mesmo-recorte.png'),animations:'disabled'});
  await page.getByRole('button',{name:/^Voltar a Folha$/}).click();
  await payroll.getByRole('heading',{name:'Folha',exact:true}).waitFor();
  await revealScope();
  await expect(payrollScope.getByLabel('Obra',{exact:true})).toHaveValue('a');
  await expect(payrollScope.getByLabel('Mês de referência',{exact:true})).toHaveValue('9');
  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
});

for(const theme of ['marcell','noite','vidro'])test(`Equipes conta situações dentro da lotação e da busca · ${theme}`,async({page},info)=>{
  const errors=await enter(page,'equipe',data,theme);
  const team=page.locator('.people-workspace');
  const active=team.getByRole('group',{name:'Visão geral da equipe'}).getByRole('button',{name:/^Ativos\b/});
  const assertActive=async count=>{
    await expect(active.locator('.mrc-kpi__value')).toHaveText(String(count));
  };
  await team.getByRole('heading',{name:'Equipes',exact:true}).waitFor();
  // Equipes é tela da empresa: o topo só diz isso, sem seletor.
  await withWorkContext(page,async carimbo=>{
    await expect(carimbo).toHaveText(/Empresa · todas as obras/);
    await expect(carimbo.locator('select')).toHaveCount(0);
  });
  await resumoNoTopo(page,/Empresa · todas as obras/);
  await assertActive(3);
  const allocation=team.getByLabel('Filtrar por lotação',{exact:true});
  if(!await allocation.isVisible())await team.getByRole('button',{name:'Filtros',exact:true}).click();
  await allocation.selectOption('a');
  await assertActive(2);
  await team.getByLabel('Pesquisar na equipe',{exact:true}).fill('Ana Maria');
  await assertActive(1);
  await expect(team.getByRole('button',{name:/^Abrir ficha de Ana Maria/})).toBeVisible();
  await page.screenshot({path:info.outputPath('equipe-contagem-filtrada.png'),animations:'disabled'});
  expect(errors).toEqual([]);
});

// Decisão do responsável (Etapa B): resumo, filas e cadastro seguem a mesma obra, a do topo.
for(const theme of ['marcell','noite','vidro'])test(`Terceirizados: resumo, filas e cadastro seguem a Obra em foco · ${theme}`,async({page},info)=>{
  const state=structuredClone(data);
  state.terceirizados=[
    {id:'terc-a',obraId:'a',name:'Equipe Alfa',specialty:'outros',active:true,contractValue:1000,etapas:[]},
    {id:'terc-b',obraId:'b',name:'Equipe Beta',specialty:'outros',active:true,contractValue:2000,etapas:[]},
  ];
  const errors=await enter(page,'terc',state,theme);
  const main=page.locator('main');
  await expect(main.getByRole('region',{name:'Resumo dos terceirizados'})).toContainText('todas as obras');
  await expect(main.getByRole('region',{name:'Resumo dos terceirizados'})).toContainText('3.000,00');
  await expect(main.locator('.terceiros-registry-filters').getByLabel('Obra',{exact:true})).toHaveCount(0);
  await chooseWork(page,'b');
  await expect(main.locator('#terc-escopo')).toHaveText('Escopo: Obra Residencial Horizonte · segue a Obra em foco');
  await expect(main.getByRole('region',{name:'Resumo dos terceirizados'})).toContainText('nesta obra');
  await expect(main.getByRole('region',{name:'Resumo dos terceirizados'})).toContainText('2.000,00');
  await expect(main.getByRole('region',{name:'Resumo dos terceirizados'})).not.toContainText('3.000,00');
  await expect(main.getByText('1 contrato encontrado',{exact:true})).toBeVisible();
  await expect(main.getByText('Equipe Beta',{exact:true}).first()).toBeVisible();
  await expect(main.getByText('Equipe Alfa',{exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('terceiros-resumo-e-cadastro.png'),animations:'disabled'});
  expect(errors).toEqual([]);
});

test('Terceirizados: Pagamentos segue a Obra em foco e, no detalhe da obra, vale a obra fixa',async({page},info)=>{
  const state=structuredClone(data);
  const semanal=(id,obraId,name)=>({id,obraId,name,specialty:'outros',active:true,situacao:'andamento',tipoContrato:'semanal',weeklyRate:700,contractValue:0,startDate:'2026-01-01',etapas:[]});
  state.terceirizados=[semanal('terc-a','a','Equipe Alfa'),semanal('terc-b','b','Equipe Beta')];
  const mobile=page.viewportSize().width<768;
  const errors=await enter(page,'terc',state);
  const main=page.locator('main');
  // Terceirizados: as visões são a mesma faixa de botões em toda largura (sem caixa de seleção no celular).
  const visao=async(id,label)=>{await expect(main.getByRole('navigation',{name:'Selecionar visão',exact:true})).toBeVisible();await selectWorkspaceArea(page,'Selecionar visão',label);};
  await visao('pagamentos','Pagamentos');
  const lista=main.locator('.terceiros-payment-list');
  await expect(lista).toContainText('Equipe Alfa');await expect(lista).toContainText('Equipe Beta');
  await chooseWork(page,'b');
  await expect(main.locator('#terc-escopo')).toHaveText('Escopo: Obra Residencial Horizonte · segue a Obra em foco');
  await expect(lista).toContainText('Equipe Beta');await expect(lista).not.toContainText('Equipe Alfa');
  await expect(main.getByLabel('Obra',{exact:true})).toHaveCount(0);
  // Detalhe da obra: a obra é fixa e o topo só mostra o nome dela.
  await page.evaluate(()=>{location.hash='#/obras';});
  await main.getByRole('article').filter({hasText:'Residencial Alameda'}).getByRole('button',{name:/^Abrir obra/}).click();
  if(mobile)await main.getByRole('combobox',{name:'Telas da obra',exact:true}).selectOption('terc');
  else{await main.getByRole('button',{name:'RH',exact:true}).click();await main.getByRole('button',{name:'Terceiros',exact:true}).click();}
  await expect(main.locator('#terc-escopo')).toHaveText('Escopo: Obra Residencial Alameda');
  await withWorkContext(page,async carimbo=>{
    await expect(carimbo).toContainText('Residencial Alameda');
    await expect(carimbo.locator('select')).toHaveCount(0);
  });
  await resumoNoTopo(page,'Residencial Alameda');
  await visao('pagamentos','Pagamentos');
  await expect(main.locator('.terceiros-payment-list')).toContainText('Equipe Alfa');
  await expect(main.locator('.terceiros-payment-list')).not.toContainText('Equipe Beta');
  await page.screenshot({path:info.outputPath('terceiros-obra-fixa-pagamentos.png'),animations:'disabled'});
  expect(errors).toEqual([]);
});

test('Orçamento destaca a obra em foco sem esconder os outros orçamentos',async({page})=>{
  // Um orçamento sem obra (fase comercial) precisa continuar visível com o carimbo ligado.
  const dados=structuredClone(data);
  dados.orcamentos.push({...structuredClone(dados.orcamentos[0]),id:'budget-prospect',obraId:'',nome:'Proposta sem obra'});
  dados.obras.find(o=>o.id==='c').status='active'; // obra ativa sem orçamento
  const errors=await enter(page,'orc',dados);
  const grupo=nome=>page.getByRole('region',{name:nome,exact:true});
  const nomes=async nome=>(await grupo(nome).getByText(/orçamento executivo|Proposta sem obra/).allTextContents());
  await expect(page.getByText('Proposta sem obra',{exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:/^Obra em foco/})).toHaveCount(0);
  await chooseWork(page,'b');
  await expect(grupo('Obra em foco · Residencial Horizonte')).toBeVisible();
  expect(await nomes('Obra em foco · Residencial Horizonte')).toEqual(['Horizonte — orçamento executivo']);
  expect(await nomes('Outros orçamentos')).toEqual(['Residencial Alameda — orçamento executivo','Proposta sem obra']);
  // Obra sem orçamento: diz isso e mantém todos os orçamentos logo abaixo.
  await chooseWork(page,'c');
  await expect(grupo('Obra em foco · Edifício Jardim das Palmeiras — áreas comuns')).toContainText('Nenhum orçamento vinculado a esta obra.');
  expect(await nomes('Outros orçamentos')).toHaveLength(3);
  // Sem carimbo, a lista volta a ser uma só.
  await chooseWork(page,'');
  await expect(page.getByRole('heading',{name:'Outros orçamentos'})).toHaveCount(0);
  await expect(page.getByText('Proposta sem obra',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

test('Ponto geral e Ponto eletrônico seguem o carimbo; o lançamento diário não',async({page})=>{
  const errors=await enter(page,'ponto_geral');
  const obraGeral=page.locator('main').getByLabel('Obra',{exact:true});
  await expect(obraGeral).toHaveValue('all');
  await chooseWork(page,'b');
  await expect(obraGeral).toHaveValue('b');
  await obraGeral.selectOption('all');
  await expectWork(page,'');
  await obraGeral.selectOption('a');
  await expectWork(page,'a');
  // Ponto eletrônico (uma obra por vez) abre na obra do carimbo, não na que tem mais
  // gente (a), e devolve a troca.
  await chooseWork(page,'b');
  await page.keyboard.press('Control+k');
  const search=page.getByPlaceholder('Buscar obra, lead, pedido, funcionário, tela...');
  await search.fill('Ponto eletrônico');
  await search.locator('xpath=../..').getByRole('button').filter({hasText:'Ponto eletrônico'}).first().click();
  const obraApp=page.locator('main .pe-work-selector').getByLabel('Obra',{exact:true});
  await expect(obraApp).toHaveValue('b');
  await obraApp.selectOption('a');
  await expectWork(page,'a');
  // Ponto por obra: a obra da tela é onde a presença é gravada, então ela não segue
  // o topo, e o topo nem aparece para não sugerir o contrário.
  await page.keyboard.press('Control+k');
  await search.fill('Ponto por obra');
  await search.locator('xpath=../..').getByRole('button').filter({hasText:'Ponto por obra'}).first().click();
  const obraLancamento=page.locator('main').getByLabel('Obra',{exact:true});
  await expect(obraLancamento).toHaveValue('all');
  // No celular somem o texto da obra sob o título e o carimbo dentro da folha do título.
  if(compactShell(page))await expect(workSummary(page)).toHaveCount(0);
  await withWorkContext(page,carimbo=>expect(carimbo).toHaveCount(0));
  await obraLancamento.selectOption('b');
  expect(await page.evaluate(()=>sessionStorage.getItem('arcd_obra_contexto'))).toBe('a');
  expect(errors).toEqual([]);
});

test('o topo mostra a obra que a tela usa de fato e some onde não vale',async({page})=>{
  const errors=await enter(page,'home');
  // Dashboard não segue o carimbo: o topo só diz que a tela é da empresa, sem escolha.
  await expect(page.locator('.arcd-main')).toBeVisible();
  await withWorkContext(page,async caixa=>{
    await expect(caixa).toHaveText('EscopoEmpresa · todas as obras');
    await expect(caixa.locator('select')).toHaveCount(0);
  });
  await resumoNoTopo(page,'Empresa · todas as obras');
  async function open(label){
    await page.keyboard.press('Control+k');
    const search=page.getByPlaceholder('Buscar obra, lead, pedido, funcionário, tela...');
    await search.fill(label);
    await search.locator('xpath=../..').getByRole('button').filter({hasText:label}).first().click();
  }
  // Estoque (uma obra por vez) com o carimbo vazio abre na primeira obra: o topo
  // mostra essa obra, e não "Todas as obras", que a tela não aceita.
  await open('Estoque');
  const escopoEstoque=page.locator('#est-escopo');
  await expect(screenObra(page)).toHaveCount(0);
  await expect(escopoEstoque).toHaveText('Escopo: Obra Residencial Alameda · segue a Obra em foco');
  await expectWork(page,'a');
  await withWorkContext(page,carimbo=>expect(carimbo.locator('select option',{hasText:'Todas as obras'})).toHaveCount(0));
  await resumoNoTopo(page,'Residencial Alameda');
  // Trocar no topo leva a tela junto.
  await chooseWork(page,'b');
  await expect(escopoEstoque).toHaveText('Escopo: Obra Residencial Horizonte · segue a Obra em foco');
  // Compras aceita "Todas": a opção volta.
  await open('Compras');
  await withWorkContext(page,carimbo=>expect(carimbo.locator('select option',{hasText:'Todas as obras'})).toHaveCount(1));
  expect(errors).toEqual([]);
});

test('usuário vinculado a uma obra trabalha nela nas telas que seguem o carimbo',async({page})=>{
  // As telas abrem na obra dele, sem cair em "Todas as obras" nem herdar a obra
  // deixada por outra pessoa no mesmo navegador.
  await page.addInitScript(()=>{if(!sessionStorage.getItem('arcd_obra_contexto_teste')){sessionStorage.setItem('arcd_obra_contexto','b');sessionStorage.setItem('arcd_obra_contexto_teste','1');}});
  const errors=await enter(page,'cmp',data,'marcell',{...profile,id:'obra-a',role:'compras',obraId:'a'});
  await expect(page.getByRole('group',{name:'Comandos de Compras'}).locator('#cmp-escopo')).toContainText('Obra Residencial Alameda');
  // Onde a tela aceita "Todas", o topo deixa escolher entre a obra dele e "Todo o seu acesso"; abre na obra dele.
  await expectWork(page,'a');
  await withWorkContext(page,carimbo=>expect(carimbo.locator('select option')).toHaveText(['Todo o seu acesso','Residencial Alameda']));
  expect(await page.evaluate(()=>sessionStorage.getItem('arcd_obra_contexto'))).toBe('a');
  expect(errors).toEqual([]);
});
