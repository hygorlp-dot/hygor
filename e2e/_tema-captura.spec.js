// Captura local (não versionar) das telas do ERP para a crítica de tema. Sessão e dados fictícios, rede externa bloqueada.
import {test,expect} from '@playwright/test';
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';

const out=process.env.CAPTURA_DIR;
const theme=process.env.MARCELL_TEST_THEME||'marcell';
const telas=['home','obras','orc','fin','dre','folha','cmp'];

async function enter(page,id){
  const data=structuredClone(fixture);
  await page.clock.setFixedTime(new Date('2026-11-01T12:00:00-03:00'));
  await page.addInitScript(({id,user,theme})=>{sessionStorage.setItem(`arcd-section:${user}`,id);localStorage.setItem('arcd-theme',theme);},{id,user:profile.id,theme});
  await page.route('https://**/*',r=>r.abort());
  await page.route('**/api/**',r=>r.fulfill({json:{ok:true,items:[],bases:[],presencas:[],connected:false,reply:''}}));
  await page.route('**/api/data',r=>r.fulfill({json:{ok:true,usuarios:[profile],precisaSetup:false,usuario:profile,data,current:null,history:[],accessToken:'layout-local-only',refreshToken:'layout-local-only',updatedAt:'2026-11-01T15:00:00Z'}}));
  await page.goto('/');await page.locator('#login-email').fill(profile.email);await page.locator('#login-senha').fill('layout-local-only');
  await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();await expect(page.locator('.arcd-main')).toBeVisible();
  await expect(page.locator('.arcd-main .arcd-page-loading')).toHaveCount(0);
  await page.waitForTimeout(800);
}

for(const id of telas)for(const [nome,vp] of [['desk',{width:1440,height:900}],['cel',{width:390,height:844}]]){
  if(nome==='cel'&&!['home','cmp','fin'].includes(id))continue;
  test(`${theme} ${id} ${nome}`,async({page})=>{
    await page.setViewportSize(vp);
    await enter(page,id);
    await page.screenshot({path:`${out}/${theme}-${id}-${nome}.png`,fullPage:nome==='desk'?false:true});
    if(nome==='desk')await page.screenshot({path:`${out}/${theme}-${id}-${nome}-inteira.png`,fullPage:true});
  });
}
