import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// As telas do ponto saíram de LegacyApp.jsx em 11/12/2026 para
// src/features/ponto/Ponto.jsx; a guarda negativa vale para os dois arquivos.
const source = ["src/LegacyApp.jsx", "src/features/ponto/Ponto.jsx"]
  .map(file => readFileSync(resolve(process.cwd(), file), "utf8")).join("\n");
// Equipe foi extraída de LegacyApp.jsx para seu próprio arquivo em
// 2026-08-20 - o cadastro de funcionário e o registro/cancelamento de
// adiantamento (a partir da tela Equipe) agora moram aqui, não em `source`.
const equipeSource = readFileSync(resolve(process.cwd(), "src/domains/rh/components/EquipeView.jsx"), "utf8");

describe("persistência transacional dos funcionários", () => {
  it("não mantém escritor de employees pelo snapshot legado", () => {
    expect(equipeSource).toContain("OPERATIONAL_COMMAND.EMPLOYEE_SAVED");
    // Desligar, arquivar, desvincular, reativar e transferir são conferidos pelo comando
    // enviado em EquipeView.test.jsx e Ponto.test.jsx, não pela contagem no texto.
    expect(source).toContain("OPERATIONAL_COMMAND.EMPLOYEE_SAVED");
    expect(source).not.toMatch(/update\s*\(\s*\{[^}]*employees\s*:/s);
    expect(equipeSource).not.toMatch(/update\s*\(\s*\{[^}]*employees\s*:/s);
  });

  it("registra e cancela adiantamentos pelo comando versionado",()=>{
    expect(equipeSource).toContain("OPERATIONAL_COMMAND.PAYROLL_ADVANCE_CREATED");
    expect(equipeSource).toContain("OPERATIONAL_COMMAND.PAYROLL_ADVANCE_CANCELLED");
    expect(equipeSource).not.toMatch(/update\s*\(\s*\{[^}]*advances\s*:/s);
  });
});
