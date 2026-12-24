// @vitest-environment node
import { describe, expect, it } from "vitest";
import { compararFronteiras, medirFronteiras } from "./check-domain-boundaries.mjs";

const modulo = (source, ...destinos) => ({ source, dependencies: destinos.map(resolved => ({ resolved })) });
const base = { direcoes: ["compras > financeiro"], inversos: { "obras > features/help": 1 } };
const comparar = (...modulos) => compararFronteiras(medirFronteiras(modulos), base);
const conhecidos = [
  modulo("src/domains/compras/a.js", "src/domains/financeiro/x.js"),
  modulo("src/domains/obras/a.jsx", "src/features/help/h.js"),
];

describe("catraca de fronteiras entre domínios", () => {
  it("aceita mais imports numa direção que já existe", () => {
    const { falhas, caiu } = comparar(...conhecidos, modulo("src/domains/compras/b.js", "src/domains/financeiro/y.js"));
    expect(falhas).toEqual([]);
    expect(caiu).toBe(false);
  });

  it("recusa a direção inversa e mostra o import", () => {
    const { falhas } = comparar(...conhecidos, modulo("src/domains/financeiro/x.js", "src/domains/compras/a.js"));
    expect(falhas).toHaveLength(1);
    expect(falhas[0]).toContain("financeiro > compras");
    expect(falhas[0]).toContain("src/domains/financeiro/x.js -> src/domains/compras/a.js");
  });

  it("recusa aumento de imports de domínio para features", () => {
    const { falhas } = comparar(...conhecidos, modulo("src/domains/obras/b.jsx", "src/features/help/h.js"));
    expect(falhas[0]).toContain("obras > features/help tem 2 imports (linha de base 1)");
  });

  it("recusa import relativo que não foi localizado, em vez de ignorar", () => {
    const { falhas } = comparar(...conhecidos, { source: "src/domains/obras/b.js",
      dependencies: [{ resolved: "../documentos/x", module: "../documentos/x", couldNotResolve: true }] });
    expect(falhas).toEqual([expect.stringContaining("src/domains/obras/b.js -> ../documentos/x")]);
  });

  it("ignora testes, o próprio domínio e código fora de domínios", () => {
    const { falhas } = comparar(...conhecidos,
      modulo("src/domains/ponto/a.test.js", "src/domains/rh/x.js"),
      modulo("src/domains/ponto/a.js", "src/domains/ponto/b.js"),
      modulo("src/features/painel/a.jsx", "src/domains/rh/x.js"));
    expect(falhas).toEqual([]);
  });

  it("a redução nunca inclui o que está acima da linha de base", () => {
    const { reduzida, caiu } = comparar(modulo("src/domains/rh/a.js", "src/domains/ponto/x.js"));
    expect(caiu).toBe(true);
    expect(reduzida).toEqual({ direcoes: [], inversos: {} });
  });
});
