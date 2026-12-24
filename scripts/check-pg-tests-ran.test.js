// @vitest-environment node
import { describe, expect, it } from "vitest";
import { conferirTestesDeBanco } from "./check-pg-tests-ran.mjs";

const relatorio = (name, casos) => ({ testResults: [{ name, assertionResults: Object.entries(casos).map(([fullName, status]) => ({ fullName, status })) }] });
const arquivo = "server/a.pg.test.js";

describe("conferência dos testes com PostgreSQL real", () => {
  it("aprova casos divididos em duas fases, inclusive com caminho do Windows", () => {
    expect(conferirTestesDeBanco([arquivo], [
      relatorio("/repo/server/a.pg.test.js", { grava: "passed", rele: "skipped" }),
      relatorio("C:\\repo\\server\\a.pg.test.js", { grava: "skipped", rele: "passed" }),
    ])).toEqual([]);
  });

  it("recusa caso pulado em todas as execuções", () => {
    expect(conferirTestesDeBanco([arquivo], [relatorio("/repo/server/a.pg.test.js", { grava: "passed", rele: "skipped" })]))
      .toEqual(['server/a.pg.test.js: "rele" não passou (skipped)']);
  });

  it("recusa falha mesmo que outra execução tenha passado", () => {
    expect(conferirTestesDeBanco([arquivo], [
      relatorio("/repo/server/a.pg.test.js", { grava: "failed" }), relatorio("/repo/server/a.pg.test.js", { grava: "passed" }),
    ])).toHaveLength(1);
  });

  it("recusa arquivo do repositório que ficou fora da CI", () => {
    expect(conferirTestesDeBanco([arquivo, "server/novo.pg.test.js"], [relatorio("/repo/server/a.pg.test.js", { grava: "passed" })]))
      .toEqual(["server/novo.pg.test.js: não rodou"]);
  });
});
