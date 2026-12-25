import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { data, profile } from '../../scripts/fixtures/workflow-priorities-data.mjs';
import { applyOperationalCommand } from '../../src/domains/sync/operational-commands.js';
import { prepareSectionSave } from '../../server/legacy-save-contract.js';

const endpoint = 'http://127.0.0.1:4557';
const build = resolve(process.env.MARCELL_UI_BUILD_DIR || 'artifacts/ui-ux-dialogos-20261203/baseline');
const output = process.argv[2] || 'artifacts/ui-ux-dialogos-20261203/estoque-terceiros-antes';
const requested = process.argv.slice(3);
const verifyRegression = process.env.MARCELL_UI_VERIFY === '1';
const themes = process.env.MARCELL_UI_THEME ? [process.env.MARCELL_UI_THEME] : ['marcell','noite'];
const widths = process.env.MARCELL_UI_WIDTH ? [Number(process.env.MARCELL_UI_WIDTH)] : [390,1440];
const scenarios = [
  { id:'D35', tab:'est', title:'Movimento de estoque', trigger:'Registrar movimento' },
  { id:'D36', tab:'est', title:'Executei um serviço', trigger:'Executei um serviço' },
  { id:'D45', tab:'terc', title:'Novo contrato de terceirizado', trigger:'Novo contrato' },
].filter(item => !requested.length || requested.includes(item.id));
const browser = await chromium.launch();
const results = [];
await mkdir(output, { recursive: true });

function testFixture() {
  const state = structuredClone(data);
  state.planos = [];
  state.composicoes = [{id:'servico-qa', nome:'Serviço fictício com descrição extensa para conferir a quebra e o alinhamento', unidade:'m²', itens:[{materialId:'cement', coef:2}]}];
  state.movEstoque = [{id:'entrada-semeada',obraId:'a',materialId:'cement',qtd:20,tipo:'entrada',valorUnit:38,data:'2026-11-16'}];
  state.terceirizados = [{id:'contrato-semeado',prestadorId:'prestador-teste',obraId:'a',name:'Equipe fictícia A',specialty:'pedreiro',active:true,situacao:'em_andamento',tipoContrato:'medicao',tipoPessoa:'PJ',contractValue:20000}];
  return state;
}

async function begin({ width, theme, tab, empty = false }) {
  let state = testFixture();
  if (empty) state.composicoes = [];
  const writes = [], runtimeErrors = [];
  let refuseNextWrite = false;
  const context = await browser.newContext({ viewport:{width,height:width===390?844:900}, serviceWorkers:'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => runtimeErrors.push(error.message));
  await page.addInitScript(({id,tab,theme})=>{
    sessionStorage.setItem('arcd-section:'+id,tab);
    localStorage.setItem('arcd-theme',theme);
    localStorage.setItem('arcd-density','compact');
  }, {id:profile.id,tab,theme});
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if(url.origin!==endpoint) return route.abort();
    if(url.pathname==='/api/data') {
      const body = request.postDataJSON();
      const common = {ok:true,data:state,usuario:profile,usuarios:[profile],accessToken:'ui-ficticio',refreshToken:'ui-ficticio',updatedAt:'2026-12-03T14:12:00Z'};
      if(refuseNextWrite && ['operational-command','save-sections','save'].includes(body?.action)){
        refuseNextWrite = false;
        writes.push({action:body.action,ok:false});
        return route.fulfill({status:409,json:{ok:false,error:'Falha controlada no teste.',reason:'Falha controlada no teste.'}});
      }
      if(body?.action==='operational-command'){
        const result=applyOperationalCommand(state, body.command);
        writes.push({action:body.action,command:body.command.type,ok:result.ok,reason:result.reason});
        if(result.ok) state=result.data;
        return route.fulfill({status:result.ok?200:409,json:{...result,data:state,updatedAt:'2026-12-03T14:13:00Z'}});
      }
      if(body?.action==='save-sections' || body?.action==='save'){
        const request=body.action==='save-sections'?prepareSectionSave(body,state):{ok:true,sections:body.payload||{}};
        assert.ok(request.ok);
        const {sections}=request;
        writes.push({action:body.action,sections:Object.keys(sections).sort(),ok:true});
        state={...state,...sections};
        return route.fulfill({json:{...common,data:state,updatedAt:'2026-12-03T14:13:00Z'}});
      }
      if(['profiles','auth-login','auth-refresh','load'].includes(body?.action)) return route.fulfill({json:{...common,precisaSetup:false}});
      return route.fulfill({json:{ok:true,items:[],bases:[],presencas:[],connected:false}});
    }
    if(url.pathname.startsWith('/api/')) return route.fulfill({json:{ok:true,connected:false,items:[]}});
    const pathname=decodeURIComponent(url.pathname), file=resolve(build,extname(pathname)?'.'+pathname:'index.html');
    if(!file.startsWith(build+sep)||!(await stat(file).catch(()=>null))?.isFile()) return route.fulfill({status:404});
    return route.fulfill({path:file});
  });
  await page.goto(endpoint);
  await page.locator('#login-email').fill(profile.email);
  await page.locator('#login-senha').fill('senha-ficticia');
  await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();
  const main=page.locator('.arcd-app-shell[data-tab="'+tab+'"] .arcd-main');
  await expect(main).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  return {page,main,context,writes,runtimeErrors,refuseWrite:()=>{refuseNextWrite=true;},get state(){return state;}};
}

async function inspect(page, dialog, folder, state) {
  await dialog.screenshot({path:join(folder,state+'.png'),animations:'disabled'});
  const geometry = await dialog.evaluate(panel => {
    const rect = node => {const r=node.getBoundingClientRect();return {top:r.top,left:r.left,width:r.width,height:r.height};};
    const parent = panel.querySelector('h1,h2,h3')?.parentElement;
    const lookup = panel.querySelector('.arcd-lookup-field__row');
    return {
      overflow:panel.scrollWidth-panel.clientWidth,
      viewportOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      heading:parent?rect(parent):null,
      scrollable:[...panel.querySelectorAll('*')].filter(node=>(node.scrollHeight-node.clientHeight)>1 && /auto|scroll/.test(getComputedStyle(node).overflowY)).length,
      lookupBottomDelta:lookup?Math.abs(lookup.querySelector('input').getBoundingClientRect().bottom-lookup.querySelector('button').getBoundingClientRect().bottom):null,
      fields:[...panel.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(node=>node.getClientRects().length).map(node=>{
        const style=getComputedStyle(node),label=node.labels?.[0],describedBy=node.getAttribute('aria-describedby');
        const description=describedBy?.split(/\s+/).map(id=>node.ownerDocument.getElementById(id)?.textContent).join(' ');
        return {label:label?.textContent?.trim()||node.getAttribute('aria-label'),...rect(node),labelHeight:label?label.getBoundingClientRect().height:null,font:style.fontFamily,size:style.fontSize,invalid:node.getAttribute('aria-invalid'),describedBy,description};
      }),
    };
  });
  const {violations} = await new AxeBuilder({page}).include('[role=dialog]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
  return {state,...geometry,violations:violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}))};
}

async function probe(spec,width,theme) {
  const folder=join(output,spec.id+'-'+theme+'-'+width);
  await mkdir(folder,{recursive:true});
  const session=await begin({...spec,width,theme}), {page, main, context, writes}=session;
  const states=[];
  try {
    const trigger=main.getByRole('button',{name:spec.trigger,exact:true});
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog=page.getByRole('dialog',{name:spec.title,exact:true});
    await expect(dialog).toBeVisible();
    states.push(await inspect(page,dialog,folder,'inicial'));
    if(spec.id==='D35'){
      await dialog.getByRole('button',{name:'Registrar',exact:true}).click();
      await expect(page.getByText('Selecione o material.',{exact:true})).toBeVisible();
      const material=dialog.getByLabel('Material *',{exact:true});
      await material.selectOption('cement');
      await dialog.getByLabel('Quantidade *',{exact:true}).fill('3');
      await dialog.getByLabel('Valor unitário (R$)',{exact:true}).fill('42');
      await dialog.getByLabel('Observação',{exact:true}).fill('Movimento fictício ' + 'texto longo '.repeat(9));
      states.push(await inspect(page,dialog,folder,'preenchido'));
    } else if(spec.id==='D36'){
      const amount=dialog.getByLabel(/Quanto executou/);
      await amount.fill('100');
      await expect(dialog.getByText(/Saldo insuficiente/).first()).toBeVisible();
      await expect(dialog.getByRole('button',{name:'Baixar do estoque',exact:true})).toBeDisabled();
      states.push(await inspect(page,dialog,folder,'saldo-insuficiente'));
      await amount.fill('3');
      await expect(dialog.getByText('Vai sair do estoque',{exact:true})).toBeVisible();
      await expect(dialog.getByRole('button',{name:'Baixar do estoque',exact:true})).toBeEnabled();
      states.push(await inspect(page,dialog,folder,'previa-com-saldo'));
    } else {
      await dialog.getByRole('button',{name:'Criar contrato',exact:true}).click();
      await expect(page.getByText('Nome obrigatório.',{exact:true})).toBeVisible();
      await dialog.getByLabel('Nome / Apelido *',{exact:true}).fill('Prestador fictício com nome extenso para conferir o cadastro');
      await dialog.getByLabel('Obra *',{exact:true}).selectOption('a');
      await dialog.getByLabel('Valor do contrato (R$)',{exact:true}).fill('123456.78');
      await dialog.getByLabel('CNPJ',{exact:true}).fill('000');
      await expect(dialog.getByText('Documento inválido. Confira os dígitos.',{exact:true})).toBeVisible();
      states.push(await inspect(page,dialog,folder,'erro-cnpj'));
      await dialog.getByLabel('CNPJ',{exact:true}).clear();
      await dialog.getByRole('button',{name:'Pessoa Física (CPF)',exact:true}).click();
      await dialog.getByLabel('CPF',{exact:true}).fill('000');
      await expect(dialog.getByText('Documento inválido. Confira os dígitos.',{exact:true})).toBeVisible();
      states.push(await inspect(page,dialog,folder,'erro-documento'));
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    const focusRestored = await page.evaluate(name => document.activeElement?.textContent?.includes(name), spec.id==='D45'?'Continuar cadastro':spec.trigger);
    assert.equal(writes.length,0);
    const reopen=main.getByRole('button',{name:spec.id==='D45'?'Continuar cadastro':spec.trigger,exact:true});
    await reopen.click();
    await expect(dialog).toBeVisible();
    if(spec.id==='D45') await expect(dialog.getByLabel('Nome / Apelido *',{exact:true})).toHaveValue('Prestador fictício com nome extenso para conferir o cadastro');
    else if (spec.id==='D35') await expect(dialog.getByLabel('Quantidade *',{exact:true})).toHaveValue('');
    else await expect(dialog.getByLabel(/Quanto executou/)).toHaveValue('');
    await dialog.getByRole('button',{name:spec.id==='D45'?'Salvar rascunho e sair':'Cancelar',exact:true}).click();
    await expect(dialog).toHaveCount(0);
    assert.equal(writes.length,0);
    if (verifyRegression) {
      assert.equal(focusRestored,true);
      assert.deepEqual(states.flatMap(state=>state.violations),[]);
      assert.ok(states.every(state=>state.overflow<=1 && state.viewportOverflow<=1));
      if (spec.id==='D45'){
        for(const [name,stateName] of [['CPF','erro-documento'],['CNPJ','erro-cnpj']]){
          const fields=states.find(state=>state.state===stateName).fields;
          const documentField=fields.find(field=>field.label===name);
          assert.equal(documentField.invalid,'true');
          assert.equal(documentField.description,'Documento inválido. Confira os dígitos.');
          if(name==='CNPJ') assert.ok(states.find(state=>state.state===stateName).lookupBottomDelta<=1);
          if(width>=768 && name==='CPF'){
            const fiscal=fields.find(field=>field.label==='Nome completo (fiscal)');
            assert.ok(Math.abs(documentField.top-fiscal.top)<=1);
          }
        }
      }
      if(theme==='marcell' && width===1440) await confirmInMemory(spec, session, folder);
    }
    return {id:spec.id,width,theme,states,focusRestored,writes,runtimeErrors:session.runtimeErrors};
  } catch(error) {
    await page.screenshot({path:join(folder,'falha.png'),fullPage:true}).catch(()=>{});
    return {id:spec.id,width,theme,states,writes,runtimeErrors:session.runtimeErrors,failure:error.message};
  } finally { await context.close(); }
}

async function confirmInMemory(spec, session, folder) {
  const {page,main,writes}=session;
  await main.getByRole('button',{name:spec.id==='D45'?'Continuar cadastro':spec.trigger,exact:true}).click();
  const dialog=page.getByRole('dialog',{name:spec.title,exact:true});
  let value, action;
  if (spec.id==='D35') {
    await dialog.getByLabel('Material *',{exact:true}).selectOption('cement');
    value=dialog.getByLabel('Quantidade *',{exact:true});
    await value.fill('3');
    action=dialog.getByRole('button',{name:'Registrar',exact:true});
  } else if (spec.id==='D36') {
    value=dialog.getByLabel(/Quanto executou/);
    await value.fill('3');
    action=dialog.getByRole('button',{name:'Baixar do estoque',exact:true});
  } else {
    await dialog.getByLabel('CPF',{exact:true}).clear();
    value=dialog.getByLabel('Valor do contrato (R$)',{exact:true});
    action=dialog.getByRole('button',{name:'Criar contrato',exact:true});
  }
  const expectedValue=await value.inputValue();
  session.refuseWrite();
  await action.click();
  await expect.poll(()=>writes.length).toBe(1);
  await expect(dialog).toBeVisible();
  await expect(value).toHaveValue(expectedValue);
  await dialog.screenshot({path:join(folder,'falha-de-gravacao.png'),animations:'disabled'});
  if(spec.id==='D45'){
    const recovery=page.getByRole('dialog',{name:'Recuperar salvamento',exact:true});
    if(!await recovery.isVisible()){
      await expect(page.getByRole('button',{name:'Resolver salvamento',exact:true}).first()).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await page.getByRole('button',{name:'Resolver salvamento',exact:true}).first().click();
    }
    await expect(recovery).toBeVisible();
    await recovery.getByRole('button',{name:'Consultar versão atual',exact:true}).click();
    await recovery.getByRole('button',{name:'Salvar alterações revisadas',exact:true}).click();
    await expect(recovery).toHaveCount(0);
    if(await dialog.isVisible()) await page.keyboard.press('Escape');
  } else {
    await action.click();
  }
  await expect(dialog).toHaveCount(0);
  assert.equal(writes.length,2);
  if (spec.id==='D45') {
    const generated=session.state.terceirizados.filter(row=>row.id!=='contrato-semeado');
    assert.equal(generated.length,1);
    assert.equal(generated[0].contractValue,123456.78);
    assert.equal(generated[0].obraId,'a');
    await page.reload();
    await expect(main.getByText(generated[0].name,{exact:true}).first()).toBeVisible();
  } else {
    const generated=session.state.movEstoque.filter(row=>row.id!=='entrada-semeada');
    assert.equal(generated.length,1);
    assert.equal(generated[0].obraId,'a');
    assert.equal(generated[0].materialId,'cement');
    assert.equal(generated[0].qtd,spec.id==='D35'?3:6);
    assert.equal(generated[0].tipo,spec.id==='D35'?'entrada':'consumo');
    await page.reload();
    await expect(main).toBeVisible();
  }
}

async function probeEmptyStockService() {
  const id='D36', width=390, theme='marcell', variant='sem-composicao';
  const folder=join(output,id+'-'+theme+'-'+width+'-'+variant);
  await mkdir(folder,{recursive:true});
  const {context,page,main,writes,runtimeErrors}=await begin({width,theme,tab:'est',empty:true});
  try{
    const trigger=main.getByRole('button',{name:'Executei um serviço',exact:true});
    await trigger.click();
    const dialog=page.getByRole('dialog',{name:'Executei um serviço',exact:true});
    await expect(dialog.getByText(/Nenhuma composição cadastrada ainda/)).toBeVisible();
    await expect(dialog.getByRole('button',{name:'Baixar do estoque',exact:true})).toHaveCount(0);
    const state=await inspect(page,dialog,folder,variant);
    if(verifyRegression) assert.deepEqual(state.violations,[]);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    assert.equal(writes.length,0);
    return {id,width,theme,variant,states:[state],focusRestored:true,writes,runtimeErrors};
  } catch(error) {
    return {id,width,theme,variant,writes,runtimeErrors,failure:error.message};
  } finally { await context.close(); }
}

try {
  for (const theme of themes) {
    for (const width of widths) {
      const recortes = await Promise.all(scenarios.map(s=>probe(s,width,theme)));
      results.push(...recortes);
      console.log(JSON.stringify(recortes.map(({id,width,theme,states,focusRestored,failure})=>({id,width,theme,states:states.length,focusRestored,failure}))));
      await writeFile(join(output,'matrix.json'),JSON.stringify(results,null,2));
    }
  }
  if(scenarios.some(spec=>spec.id==='D36') && widths.includes(390) && themes.includes('marcell')){
    const empty=await probeEmptyStockService();
    results.push(empty);
    console.log(JSON.stringify({id:empty.id,variant:empty.variant,failure:empty.failure}));
    await writeFile(join(output,'matrix.json'),JSON.stringify(results,null,2));
  }
} finally { await browser.close(); }
if(results.some(result=>result.failure)) process.exitCode=1;
