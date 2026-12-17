import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./e2e',testMatch:'rh-fleet-guard-qa.spec.mjs',workers:1,timeout:90000,outputDir:'rh-fleet-guard-artifacts',
 use:{baseURL:'http://127.0.0.1:43877',browserName:'chromium',screenshot:'only-on-failure',
 launchOptions:{executablePath:'C:/Users/hygor/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe'}},
 webServer:{command:'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 43877 --strictPort',url:'http://127.0.0.1:43877',reuseExistingServer:false,timeout:80000},
 projects:[{name:'Preciso desktop',use:{viewport:{width:1440,height:900}}},{name:'Noite celular',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}],
});

