import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const port = 4483;
const baseURL = `http://127.0.0.1:${port}`;
const buildDir = process.env.MARCELL_UI_BUILD_DIR || 'dist';

export default defineConfig({
  testDir: '.',
  outputDir: '../../artifacts/ui-ux/regressao',
  use: { baseURL, browserName: 'chromium', serviceWorkers: 'block', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'celular', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort --outDir "${buildDir}"`,
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    url: baseURL,
    reuseExistingServer: false,
  },
});
