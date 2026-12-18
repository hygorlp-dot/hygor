import {test,expect} from '@playwright/test';

test('login e Portal Cliente preservam as fronteiras de carregamento', async ({page,baseURL})=>{
  const scripts=[];
  const errors=[];
  const origin=new URL(baseURL).origin;
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.route('**/api/**',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/data')return route.fulfill({json:{usuarios:[],precisaSetup:false}});
    return route.fulfill({status:401,json:{ok:false,error:'Sessão de teste ausente'}});
  });
  page.on('request',request=>{
    if(request.resourceType()==='script')scripts.push(new URL(request.url()).pathname);
  });
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#login-email')).toBeVisible();
  expect(scripts.some(path=>/\/(?:LegacyApp|ClientPortalApp|od)-/.test(path))).toBe(false);
  scripts.length=0;
  await page.goto('/cliente');
  await expect(page.getByRole('heading',{name:'Portal do cliente',exact:true})).toBeVisible();
  expect(scripts.some(path=>/\/(?:LegacyApp|od)-/.test(path))).toBe(false);
  expect(errors).toEqual([]);
});
