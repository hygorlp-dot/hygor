import {test,expect} from '@playwright/test';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';
import {chooseWork,compactShell,expectWork,workSummary} from './helpers/workspace-navigation.js';
// Obra em foco: no topo do computador; abaixo de 1100 px, na folha que o título abre (sob o título fica só o nome da obra).
const focusWork=async(page,obra)=>{await chooseWork(page,obra.id);if(compactShell(page))await expect(workSummary(page)).toHaveText(obra.name);};
const assets=path.resolve(process.env.PLAYWRIGHT_BUILD_DIR || 'dist','assets'),files=existsSync(assets)?readdirSync(assets).filter(f=>f.endsWith('.js.map')):[],cache=new Map();
function chunkFor(suffix){if(cache.has(suffix))return cache.get(suffix);const prefix=path.basename(suffix).slice(0,3),candidates=[...files.filter(f=>f.startsWith(prefix)),...files.filter(f=>!f.startsWith(prefix)&&!f.includes('worker'))];for(const f of candidates){const map=JSON.parse(readFileSync(path.join(assets,f),'utf8'));if(map.sources?.some(s=>s.replaceAll('\\','/').endsWith(suffix))){const chunk=f.slice(0,-4);cache.set(suffix,chunk);return chunk;}}return null;}
async function gate(page,suffix){let release,started;const wait=new Promise(r=>release=r),requested=new Promise(r=>started=r);const chunk=chunkFor(suffix);await page.route(url=>url.pathname.endsWith('/src/'+suffix)||Boolean(chunk&&url.pathname.endsWith('/assets/'+chunk)),async r=>{started();await wait;await r.continue();});return {release,requested};}
async function enter(page,tab){const data=structuredClone(fixture),writes=[],errors=[];data.condominios=[];if(tab==='plan')data.orcamentos=[];await page.clock.setFixedTime(new Date('2026-11-01T12:00:00-03:00'));await page.addInitScript(({id,tab})=>{sessionStorage.setItem(`arcd-section:${id}`,tab);localStorage.setItem('arcd-theme','marcell');},{id:profile.id,tab});page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());await page.route('**/api/**',r=>r.fulfill({json:{ok:true,items:[],bases:[],presencas:[],connected:false}}));await page.route('**/api/data',r=>{const b=r.request().postDataJSON()||{};if(['save','save-sections','operational-command'].includes(b.action))writes.push(b);return r.fulfill({json:{ok:true,usuarios:[profile],usuario:profile,precisaSetup:false,data,accessToken:'local',refreshToken:'local',updatedAt:'2026-11-01T15:00:00Z'}});});await page.goto('/');await page.locator('#login-email').fill(profile.email);await page.locator('#login-senha').fill('local');await page.getByRole('button',{name:'Acessar central MARCELL'}).click();return {check:async()=>{expect(writes).toEqual([]);expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width+1);}};}
for(const c of [{tab:'folha',source:'domains/ponto/components/FolhaView.jsx',label:'folha',ready:/folha/i},{tab:'resc',source:'domains/rh/components/RescisaoView.jsx',label:'rescisão',ready:/^Rescisão$/},{tab:'cmp',source:'domains/compras/components/ComprasView.jsx',label:'compras',ready:/^Compras$/},{tab:'plan',source:'domains/planejamento/components/PlanejamentoView.jsx',label:'planejamento',ready:/Planejamento/i}])test(`${c.tab}: espera lenta identifica a área e conclui sem gravações`,async({page},info)=>{
 const pending=await gate(page,c.source),app=await enter(page,c.tab);await pending.requested;const status=page.getByRole('status',{name:`Carregando ${c.label}…`,exact:true});await expect(status).toBeVisible();await expect(page.getByRole('button',{name:'Ajuda',exact:true})).toBeVisible();await expect(page.locator('.arcd-topbar')).toBeVisible();await page.screenshot({path:info.outputPath('espera.png'),animations:'disabled'});pending.release();await expect(status).toHaveCount(0);await expect(page.getByRole('heading',{name:c.ready}).first()).toBeVisible();await app.check();
});
test('gráfico lento conserva resumo, filtros e ações da tela',async({page},info)=>{
 const pending=await gate(page,'components/charts/RelatoriosChartPanel.jsx'),app=await enter(page,'relat');await pending.requested;const status=page.getByRole('status',{name:'Carregando gráfico…',exact:true});await expect(status).toBeVisible();await expect(page.getByRole('heading',{name:'Relatórios',exact:true})).toBeVisible();const periodo=page.locator('main summary').filter({hasText:/^Período/});if(await periodo.isVisible())await periodo.click();await focusWork(page,fixture.obras[0]);await expect(page.locator('#relat-escopo')).toContainText(fixture.obras[0].name);await expect(page.getByRole('button',{name:'Exportar Excel',exact:true})).toBeEnabled();await page.screenshot({path:info.outputPath('grafico-local.png'),animations:'disabled'});pending.release();await expect(status).toHaveCount(0);await expectWork(page,fixture.obras[0].id);await expect(page.getByRole('button',{name:'Custos',exact:true})).toBeVisible();await app.check();
});
test('cancelar a ajuda enquanto carrega conserva os filtros e não reabre o painel',async({page})=>{
 const pending=await gate(page,'features/help/HelpPanel.jsx'),app=await enter(page,'cmp');await focusWork(page,fixture.obras[0]);await expect(page.getByRole('group',{name:'Comandos de Compras'}).locator('#cmp-escopo')).toContainText(fixture.obras[0].name);const help=page.getByRole('button',{name:'Ajuda',exact:true});await help.click();await pending.requested;await expect(page.getByRole('status',{name:'Abrindo ajuda…',exact:true})).toBeVisible();await help.click();pending.release();await expect(page.locator('.app-help-panel')).toHaveCount(0);await help.click();await expect(page.locator('.app-help-panel')).toBeVisible();await page.getByRole('button',{name:'Fechar ajuda',exact:true}).click();await expect(help).toBeFocused();await expectWork(page,fixture.obras[0].id);await expect(page.locator('#cmp-escopo')).toContainText(fixture.obras[0].name);await app.check();
});
test('menu Mais lento tem indicador, fecha por Escape e não reabre sozinho',async({page},info)=>{
 test.skip(page.viewportSize().width>=768,'Menu de celular');const pending=await gate(page,'mobile/MobileMoreMenu.jsx'),app=await enter(page,'cmp');await expect(page.getByRole('heading',{name:'Compras',exact:true})).toBeVisible();const more=page.getByRole('button',{name:'Abrir mais módulos',exact:true});await more.click();await pending.requested;const dialog=page.getByRole('dialog',{name:'Mais módulos',exact:true});await expect(dialog.getByRole('status',{name:'Carregando módulos…',exact:true})).toBeVisible();await page.screenshot({path:info.outputPath('menu-pendente.png'),animations:'disabled'});await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);pending.release();await expect(more).toBeFocused();await more.click();await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'Fechar menu',exact:true})).toBeVisible();await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await app.check();
});

test('recebimento na obra é cancelável, devolve o foco e preserva o contexto',async({page},info)=>{
 const app=await enter(page,'obras');
 const workName=fixture.obras[0].name;
 await page.getByRole('heading',{name:workName,exact:true}).first().click();
 const work=page.locator('.work-detail-workspace');
 await expect(work).toBeVisible();
 const arrived=work.getByRole('button',{name:'Chegou',exact:true}).first();
 const dialog=page.getByRole('dialog',{name:/^Confirmar chegada - pedido/});
 await arrived.click();
 await expect(dialog.getByRole('button',{name:'Fechar',exact:true})).toBeVisible();
 await expect(dialog.locator('.mrc-loading-state')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('recebimento-na-obra.png'),animations:'disabled'});
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(arrived).toBeFocused();
 await arrived.press('Enter');
 await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
 await expect(dialog).toHaveCount(0);
 await expect(work.getByRole('heading',{name:workName,exact:true}).first()).toBeVisible();
 await app.check();
});
