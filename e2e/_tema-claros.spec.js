// Captura local (não versionar) das telas do ERP para a crítica de tema. Sessão e dados fictícios, rede externa bloqueada.
import {test,expect} from '@playwright/test';
import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';

const out=process.env.CAPTURA_DIR;
const theme=process.env.MARCELL_TEST_THEME||'marcell';
const telas=(process.env.TELAS||'home,obras,orc,fin,dre,folha,cmp,plan,rdo,est,conc,equipe,cad,medicoes,caixa,obras').split(',').filter((v,i,a)=>a.indexOf(v)===i);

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

for(const id of telas)test(`claros ${id}`,async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await enter(page,id);
  for(const d of await page.locator('.arcd-main details').all())await d.evaluate(e=>e.open=true).catch(()=>{});
  await page.waitForTimeout(300);
  const r=await page.evaluate(()=>{const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return 0;const [r,g,b,a=1]=m.map(Number);if(a<.5)return 0;return (0.2126*r+0.7152*g+0.0722*b)/255;};
    const out={};for(const e of document.querySelectorAll('.arcd-app-shell *')){const s=getComputedStyle(e);const rc=e.getBoundingClientRect();if(!rc.width||!rc.height||s.visibility==='hidden')continue;
      const bg=lum(s.backgroundColor);const txt=e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());const fg=txt?lum(s.color):1;
      let tipo=null;if(bg>.8)tipo='fundo claro '+s.backgroundColor;else if(txt&&fg<.45&&bg<.3)tipo='texto escuro '+s.color;
      if(tipo){const pai=e.parentElement;const k=(pai&&typeof pai.className==='string'?'['+pai.className.trim().split(/\s+/)[0]+'] ':'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).slice(0,3).join('.'):e.tagName.toLowerCase())+' → '+tipo;out[k]=(out[k]||0)+1;}}
    return out;});
  require('fs').writeFileSync(`${out}/claros-${id}.json`,JSON.stringify(r,null,1));
});
