import { spawnSync } from "node:child_process";
import { it, expect } from "vitest";

// O Vitest resolve import sem extensão; o Node da Vercel não. Em 15/12/2026 um
// import "./calculations" derrubou /api/data e /api/client em produção. Este
// teste carrega as funções num processo Node puro, como a Vercel faz.
it.each(["api/data.js", "api/client.js"])("%s carrega no Node sem import quebrado", entry => {
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", `await import("./${entry}")`], {
    cwd: process.cwd(), encoding: "utf8", timeout: 60000,
  });
  expect(result.stderr).not.toMatch(/ERR_MODULE_NOT_FOUND|Cannot find module/);
  expect(result.status).toBe(0);
}, 70000);
