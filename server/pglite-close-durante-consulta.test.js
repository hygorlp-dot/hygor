// @vitest-environment node
//
// Quando um teste PGlite estoura o tempo, o afterEach chama db.close() com uma
// consulta ainda em andamento. Até a 0.5.12, close() não esperava a fila de
// consultas: o Terminate entrava entre o Parse e o Bind, e o Bind seguinte
// girava num laço síncrono sem fim (100% de CPU), segurando o trabalhador do
// Vitest e o pre-push. Roda em processo filho porque, com a falha, o laço trava
// o próprio processo e nenhum timeout do Vitest o interrompe.
import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

const cenario = `
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
await db.exec("create table t (a text)");
const consulta = db.query("insert into t values ($1)", ["x"]).then(() => "consulta ok", e => "consulta erro: " + e.message);
const fechar = db.close().then(() => "close ok", e => "close erro: " + e.message);
console.log(JSON.stringify(await Promise.all([consulta, fechar])));
`;

it("close() com consulta parametrizada em andamento termina, sem travar o processo", () => {
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", cenario], {
    cwd: process.cwd(), encoding: "utf8", timeout: 20000, killSignal: "SIGKILL",
  });
  expect(r.error?.code, "processo travou e foi morto pelo prazo").not.toBe("ETIMEDOUT");
  expect(r.status, r.stderr).toBe(0);
  expect(JSON.parse(r.stdout.trim())).toEqual(["consulta ok", "close ok"]);
}, 30000);
