import {defineConfig} from '@playwright/test';
import {existsSync} from 'node:fs';
import {parseSmokeEnv} from './scripts/smoke-post-deploy.mjs';

const smoke = parseSmokeEnv(process.env);
const usePreview = process.env.SMOKE_USE_PREVIEW === '1'
  || process.env.E2E_APP === 'compilado'
  || existsSync('dist/index.html');

const localServerCommand = usePreview
  ? `"${process.execPath}" node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${smoke.port} --strictPort`
  : `"${process.execPath}" node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${smoke.port} --strictPort`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /post-deploy-smoke\.spec\.js/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: smoke.mode === 'remote' ? 120_000 : 60_000,
  expect: {timeout: smoke.mode === 'remote' ? 20_000 : 12_000},
  outputDir: 'artifacts/smoke-post-deploy/results',
  reporter: process.env.CI ? [['list'], ['html', {outputFolder: 'artifacts/smoke-post-deploy/report', open: 'never'}]] : [['list']],
  use: {
    baseURL: smoke.mode === 'remote' ? smoke.baseUrl : `http://127.0.0.1:${smoke.port}`,
    ...(smoke.bypassSecret ? {extraHTTPHeaders: {'x-vercel-protection-bypass': smoke.bypassSecret}} : {}),
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {launchOptions: {executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}} : {}),
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'smoke-post-deploy-desktop',
      use: {browserName: 'chromium', viewport: {width: 1440, height: 900}},
    },
  ],
  ...(smoke.mode === 'local'
    ? {
        webServer: {
          command: localServerCommand,
          url: `http://127.0.0.1:${smoke.port}`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }
    : {}),
});
