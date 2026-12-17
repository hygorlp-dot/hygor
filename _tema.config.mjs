import { defineConfig } from "@playwright/test";
const port = 4188;
export default defineConfig({
  testDir: "./e2e", testMatch: /_tema-captura\.spec\.js/, workers: 2, reporter: "line",
  use: { baseURL: `http://127.0.0.1:${port}`, browserName: "chromium" },
  webServer: { command: `npm run dev -- --host 127.0.0.1 --port ${port}`, url: `http://127.0.0.1:${port}`, reuseExistingServer: true, timeout: 180_000 },
});
