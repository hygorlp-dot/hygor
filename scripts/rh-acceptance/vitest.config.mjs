import { defineConfig } from 'vitest/config';
export default defineConfig({
  cacheDir: 'artifacts/rh-acceptance/vite-cache',
  test: { environment: 'node', include: ['server/rh-cycle.pg.acceptance.test.js'],
    maxWorkers: 1, fileParallelism: false, testTimeout: 60000, hookTimeout: 90000 },
});
