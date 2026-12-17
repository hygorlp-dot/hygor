import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./e2e',testMatch:/(?:finance-closing-bank-controls|dre-bank-ofx|financial-roadmap-dre)\.spec\.js$/,
 outputDir:'./artifacts/finance-roadmap-preview',timeout:35000,workers:2,
 use:{baseURL:process.env.FIN_ROADMAP_URL||'http://127.0.0.1:4362',launchOptions:{executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}},
});

