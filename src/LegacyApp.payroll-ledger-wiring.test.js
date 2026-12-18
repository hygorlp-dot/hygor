import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// O normalizador saiu de LegacyApp.jsx em 14/12/2026 para src/domains/data/normalize-data.js; as checagens valem para os dois arquivos.
const source = ["src/LegacyApp.jsx", "src/domains/data/normalize-data.js"]
  .map(file => readFileSync(resolve(process.cwd(), file), "utf8")).join("\n");

describe("persistência transacional da folha conciliada", () => {
  it("não mantém escritores de pagamentos ou títulos de folha no LegacyApp", () => {
    expect(source).toContain("pagamentosFolha:");
    expect(source).toContain("titulosFolha:");
    expect(source).not.toMatch(/update\s*\([^)]*pagamentosFolha/s);
    expect(source).not.toMatch(/update\s*\([^)]*titulosFolha/s);
  });
});
