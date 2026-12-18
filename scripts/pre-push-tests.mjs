#!/usr/bin/env node
// Testes do pre-push: só os ligados ao que este push muda. A suíte inteira, com
// cobertura, e o build rodam no CI (.github/workflows/ci.yml) antes do merge, e a
// produção só sai da main pelo deploy:producao. Rodar tudo aqui custava ~10 min e
// disputava a máquina com outras sessões, o que fazia testes de tempo oscilarem.
//
// PREPUSH_FULL=1 roda a suíte inteira (como o CI).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const VITEST = "node_modules/vitest/vitest.mjs";
// Metade dos núcleos: deixa folga para outras sessões e para o navegador.
const LIMITE = ["--maxWorkers=50%"];
// Mudanças que afetam todos os testes: aí só a suíte inteira serve.
const GLOBAIS = /^(package(-lock)?\.json|vite\.config\.mjs|tsconfig[^/]*\.json|src\/test-setup\.js)$/;
const MAX_ARQUIVOS = 150;

// Dentro do hook de pre-push o git define GIT_DIR, GIT_INDEX_FILE etc.; um teste
// que roda git num repositório temporário herdaria essas variáveis e agiria no
// repositório real (em 18/12/2026 um teste assim apagou a main no GitHub).
export const ambienteSemGit = (env = process.env) =>
  Object.fromEntries(Object.entries(env).filter(([nome]) => !/^GIT_/i.test(nome)));

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

function alterados() {
  let base;
  try { base = git("merge-base", "HEAD", "origin/main"); }
  catch { return null; }
  const nomes = git("diff", "--name-only", "--diff-filter=ACMR", `${base}...HEAD`).split("\n").filter(Boolean);
  // Arquivos apagados ou renomeados também mudam quem os importa, mas não podem ser
  // passados ao vitest; nesse caso a suíte inteira é mais segura.
  const removidos = git("diff", "--name-only", "--diff-filter=D", `${base}...HEAD`).split("\n").filter(Boolean);
  return { nomes, removidos };
}

export function planejar(mudanca) {
  if (process.env.PREPUSH_FULL === "1") return { modo: "inteira", motivo: "PREPUSH_FULL=1" };
  if (!mudanca) return { modo: "inteira", motivo: "sem origin/main para comparar" };
  const { nomes, removidos } = mudanca;
  if (removidos.some(nome => /\.(m?js|jsx)$/.test(nome))) return { modo: "inteira", motivo: "arquivo de código removido" };
  const global = nomes.find(nome => GLOBAIS.test(nome));
  if (global) return { modo: "inteira", motivo: `${global} afeta todos os testes` };
  const codigo = nomes.filter(nome => /\.(m?js|jsx)$/.test(nome) && existsSync(nome));
  if (!codigo.length) return { modo: "nenhum", motivo: "nenhum arquivo de código mudou" };
  if (codigo.length > MAX_ARQUIVOS) return { modo: "inteira", motivo: `${codigo.length} arquivos de código mudaram` };
  return { modo: "afetados", arquivos: codigo };
}

function rodar() {
  const plano = planejar(alterados());
  let args;
  if (plano.modo === "nenhum") {
    console.log(`pre-push: sem testes a rodar (${plano.motivo}).`);
    return 0;
  }
  if (plano.modo === "inteira") {
    console.log(`pre-push: suíte inteira (${plano.motivo}).`);
    args = ["run", ...LIMITE];
  } else {
    console.log(`pre-push: testes ligados aos arquivos alterados (${plano.arquivos.length}).`);
    args = ["related", "--run", "--passWithNoTests", ...LIMITE, ...plano.arquivos];
  }
  // Relatório padrão: em caso de falha mostra o nome do teste e o erro, em vez de pontos.
  const r = spawnSync(process.execPath, [VITEST, ...args], { stdio: "inherit", env: ambienteSemGit() });
  if (r.status !== 0) {
    console.error("\npre-push: testes falharam (nomes e erros acima). Corrija antes de enviar.");
    console.error("Se for instabilidade, rode o arquivo sozinho e conserte a causa; não repita o push às cegas.");
  }
  return r.status ?? 1;
}

if (process.argv[1]?.endsWith("pre-push-tests.mjs")) {
  process.exit(rodar());
}
