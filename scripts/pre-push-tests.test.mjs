import { describe, expect, it, vi } from "vitest";
import { planejar } from "./pre-push-tests.mjs";

const mudou = (nomes, removidos = []) => ({ nomes, removidos });

describe("pre-push: quais testes rodar", () => {
  it("roda só os testes ligados ao código alterado", () => {
    const plano = planejar(mudou(["scripts/pre-push-tests.mjs", "docs/VALIDACAO-LOCAL.md"]));
    expect(plano).toEqual({ modo: "afetados", arquivos: ["scripts/pre-push-tests.mjs"] });
  });
  it("não roda testes quando só documentação mudou", () => {
    expect(planejar(mudou(["docs/VALIDACAO-LOCAL.md"])).modo).toBe("nenhum");
  });
  it.each(["package.json", "package-lock.json", "vite.config.mjs", "src/test-setup.js", "tsconfig.json"])(
    "roda a suíte inteira quando %s muda", nome => {
      expect(planejar(mudou([nome, "scripts/pre-push-tests.mjs"])).modo).toBe("inteira");
    });
  it("roda a suíte inteira quando código foi removido ou não há base de comparação", () => {
    expect(planejar(mudou([], ["src/api.js"])).modo).toBe("inteira");
    expect(planejar(null).modo).toBe("inteira");
  });
  it("roda a suíte inteira quando pedido por PREPUSH_FULL=1", () => {
    vi.stubEnv("PREPUSH_FULL", "1");
    try { expect(planejar(mudou(["docs/a.md"])).modo).toBe("inteira"); }
    finally { vi.unstubAllEnvs(); }
  });
});

import {ambienteSemGit} from './pre-push-tests.mjs';
it('os testes do pre-push rodam sem as variáveis GIT_* do hook', () => {
  const env = ambienteSemGit({GIT_DIR: 'C:/repo/.git', GIT_INDEX_FILE: 'x', git_work_tree: 'y', PATH: '/bin', HOME: '/h'});
  expect(env).toEqual({PATH: '/bin', HOME: '/h'});
});
