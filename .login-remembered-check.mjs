import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createRememberedLoginKey, readRememberedLogin, writeRememberedLogin} from './server/remembered-login.js';

const address=process.env.MRC_LOGIN_CHECK_URL||'http://127.0.0.1:4327/';
const key=createRememberedLoginKey('chave-ficticia-de-verificacao');
const profile={id:'login-qa',nome:'Operador de teste',role:'admin',email:'operador@arcd.test',active:true};
const workspace={usuarios:[profile],obras:[],employees:[],attendance:{},config:{companyName:'MARCELL',paymentHolidays:[]},payments:[],notasFiscais:[],pagamentosFolha:[],caixaObra:[],transacoes:[]};
const token='teste.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.qa';

const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  for(const width of [1440,390]){
    let restored=false;
    const setup=async storageState=>{
      const context=await browser.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390,serviceWorkers:'block',storageState});
      await context.addInitScript(()=>localStorage.setItem('arcd-theme','plataforma'));
      await context.route('**/api/**', route=>route.fulfill({json:{ok:true,items:[],bases:[]}}));
      await context.route('**/api/data',async route=>{
        const body=route.request().postDataJSON()||{};
        let stamped;
        const response={setHeader(name,value){if(name==='Set-Cookie')stamped=value;}};
        if(body.action==='profiles')return route.fulfill({json:{precisaSetup:false}});
        if(body.action==='auth-login'){
          assert.equal(body.rememberMe,true);
          writeRememberedLogin(response,key,'qa-refresh-inicial');
          return route.fulfill({headers:{'set-cookie':stamped},json:{ok:true,remembered:true,accessToken:token,usuario:profile,data:workspace}});
        }
        if(body.action==='auth-refresh'){
          assert.equal(body.remembered,true);
          assert.ok(!Object.hasOwn(body,'refreshToken'));
          const remembered=readRememberedLogin({headers:await route.request().allHeaders()},key);
          if(!remembered||remembered.refreshToken!=='qa-refresh-inicial')return route.fulfill({status:401,json:{error:'Cookie de teste ausente.'}});
          restored=true;
          writeRememberedLogin(response,key,'qa-refresh-renovado',Date.now(),remembered.until);
          return route.fulfill({headers:{'set-cookie':stamped},json:{accessToken:token,userId:profile.id}});
        }
        return route.fulfill({json:{ok:true,usuario:profile,data:workspace}});
      });
      return context;
    };
    const context=await setup();
    const page=await context.newPage();
    await page.goto(address);
    assert.equal(await page.locator('html').getAttribute('data-theme'),'plataforma');
    await page.getByLabel('E-mail corporativo').fill(profile.email);
    await page.getByLabel('Senha',{exact:true}).fill('senha-isolada-teste');
    await page.getByRole('checkbox',{name:'Manter conectado neste dispositivo'}).check();
    await page.getByRole('button',{name:'Acessar central MARCELL'}).click();
    await page.locator('.arcd-app-shell').waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('arcd_auth_session')),null);
    assert.equal(await page.evaluate(()=>document.cookie.includes('mrc_remembered_login')),false);
    assert.ok((await context.cookies()).some(cookie=>cookie.name==='mrc_remembered_login'&&cookie.httpOnly&&cookie.secure&&cookie.sameSite==='Strict'));
    const saved=await context.storageState();
    await context.close();
    const reopened=await setup(saved);
    const fresh=await reopened.newPage();
    await fresh.goto(address);
    await fresh.locator('.arcd-app-shell').waitFor();
    assert.ok(restored,'o novo contexto deve autenticar com o cookie');
    assert.equal(await fresh.evaluate(()=>sessionStorage.getItem('arcd_auth_session')),null);
    await reopened.close();
    console.log('MARCELL Plataforma '+width+' px: restauração confirmada após fechar e reabrir a sessão do navegador');
  }
} finally {await browser.close();}
