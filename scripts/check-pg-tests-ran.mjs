// Os testes com PostgreSQL real se pulam sozinhos quando falta o banco. Na CI isso
// passaria como verde. Confere, pelos relatórios JSON do Vitest, que todo teste
// do repositório que lê uma variável *PG_URL rodou e que cada caso passou em alguma execução.
// Uso: node scripts/check-pg-tests-ran.mjs relatorio.json [outro.json...]
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

export function conferirTestesDeBanco(arquivos, relatorios) {
  const resultados = relatorios.flatMap(r => r.testResults.map(t => ({...t, name: t.name.replaceAll("\\", "/")})));
  return arquivos.flatMap(arquivo => {
    const casos = new Map();
    for (const {assertionResults} of resultados.filter(t => t.name.endsWith(`/${arquivo}`))) {
      for (const {fullName, status} of assertionResults) casos.set(fullName, [...(casos.get(fullName) || []), status]);
    }
    if (!casos.size) return [`${arquivo}: não rodou`];
    return [...casos].filter(([, status]) => status.includes("failed") || !status.includes("passed"))
      .map(([nome, status]) => `${arquivo}: "${nome}" não passou (${status.join(", ")})`);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arquivos = execFileSync("git", ["grep", "-lE", "process\\.env\\.[A-Z_]*PG_URL", "--", "*.test.js"], {encoding: "utf8"}).split("\n").filter(Boolean);
  const problemas = conferirTestesDeBanco(arquivos, process.argv.slice(2).map(p => JSON.parse(readFileSync(p, "utf8"))));
  if (!arquivos.length) problemas.push("Nenhum teste de banco encontrado no repositório.");
  if (problemas.length) {
    console.error("Testes com PostgreSQL real:\n  " + problemas.join("\n  "));
    process.exit(1);
  }
  console.log(`Testes com PostgreSQL real: ${arquivos.length} arquivos rodaram, sem casos pulados.`);
}
