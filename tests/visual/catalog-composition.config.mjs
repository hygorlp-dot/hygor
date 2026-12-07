import { defineConfig } from '@playwright/test';

const widths = process.env.MARCELL_CAPTURE_BASELINE === '1' ? [390, 1440] : [360, 390, 768, 1440];

export default defineConfig({
  testDir: '../../e2e',
  testMatch: 'catalog-composition-interface.spec.js',
  outputDir: '../../artifacts/ui-ux-20261203/capturas-entrega',
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:4530',
    browserName: 'chromium',
    ...(process.env.MARCELL_BUILD_DIR && { channel: 'chrome' }),
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: ['marcell', 'noite'].flatMap(theme => widths.map(width => ({
    name: `${theme}-${width}`,
    metadata: { theme },
    use: {
      viewport: { width, height: width <= 390 ? 844 : 900 },
      isMobile: width <= 390,
      hasTouch: width <= 390,
    },
  }))),
});
