import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./e2e',testMatch:/ponto\.spec\.js$/,timeout:30000,workers:1,use:{baseURL:'http://127.0.0.1:4231'},projects:[{name:'desktop',use:{viewport:{width:1440,height:1000}}},{name:'mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}],webServer:{command:'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4231 --strictPort',cwd:process.cwd(),url:'http://127.0.0.1:4231',reuseExistingServer:false}});


