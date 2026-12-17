import config from './playwright.config.js';
const target=process.env.MRC_LOGIN_CHECK_URL;
const port=4327;
export default {
  ...config,
  projects:config.projects.filter(project=>['erp-navigation-desktop','erp-navigation-mobile'].includes(project.name)),
  use:{...config.use,baseURL:target||`http://127.0.0.1:${port}`,serviceWorkers:'block'},
  webServer:target?undefined:{
    command:`node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort`,
    url:`http://127.0.0.1:${port}`,
    timeout:30000,reuseExistingServer:true,
  },
};

