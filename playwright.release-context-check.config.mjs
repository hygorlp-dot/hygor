import {defineConfig} from '@playwright/test';
const shared = /(?:plataforma-theme|equipe-obras-tv|work-context-release-check|commercial-contracts|dashboard-texto-ampliado|erp-navigation)\.spec\.js$/;
const selfSized = /(?:user-directory|work-financial-report)\.spec\.js$/;
export default defineConfig({
 testDir:'./e2e', timeout:45000, workers:2,
 use:{baseURL:'http://127.0.0.1:4291',browserName:'chromium',serviceWorkers:'block',trace:'retain-on-failure'},
 projects:[
  {name:'desktop',testMatch:shared,use:{viewport:{width:1440,height:1000}}},
  {name:'mobile',testMatch:shared,use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}},
  {name:'relatorios-administracao',testMatch:selfSized}
 ]
});



