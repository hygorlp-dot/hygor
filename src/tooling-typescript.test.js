import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TypeScript progressivo", () => {
  it("mantém o typecheck estrito limitado aos módulos incluídos no piloto", async () => {
    const source = await readFile(resolve(process.cwd(), "tsconfig.quality.json"), "utf8");
    const config = JSON.parse(source);

    expect(config.compilerOptions).toMatchObject({ allowJs: true, checkJs: false, noEmit: true, strict: true });
    expect(config.include).toEqual([
      "server/closed-dre-command-period.js",
      "server/command-role-policy.js",
      "server/operational-command-audit.js",
      "server/operational-command-persistence.js",
      "src/domains/documentos/upload-retry.ts",
      "src/domains/obras/work-data-snapshot.js",
      "src/domains/orcamentos/budget-work-context.js",
      "src/observability/local-error-diagnostic.ts",
    ]);
    for (const file of config.include.filter(file => file.endsWith(".js"))) {
      expect(await readFile(resolve(process.cwd(), file), "utf8")).toMatch(/^\/\/ @ts-check\b/);
    }
  });
});
