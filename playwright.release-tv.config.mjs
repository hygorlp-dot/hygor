import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./e2e',testMatch:/equipe-obras-tv\.spec\.js/,timeout:30000,workers:2,use:{baseURL:'http://127.0.0.1:4288',browserName:'chromium',serviceWorkers:'block',trace:'retain-on-failure'},projects:[
 {name:'tv-desktop',use:{viewport:{width:1440,height:1000}}},
 {name:'tv-mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}},
]});


