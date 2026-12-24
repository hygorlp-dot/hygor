// Catraca de dependências entre áreas (docs/ADR-001-MONOLITO-MODULAR.md).
// 1. Um domínio só importa outro nas direções já registradas: direção nova falha.
// 2. Imports de src/domains para src/features (sentido inverso) não passam da linha de base.
// Só enxerga imports diretos: um caminho por src/legacy, src/reports ou server não é barrado.
// --update apenas retira da linha de base o que deixou de existir. Uma direção nova
// aprovada na revisão entra à mão em scripts/domain-boundaries-baseline.json.
import {readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {cruise} from "dependency-cruiser";

const baseFile = fileURLToPath(new URL("./domain-boundaries-baseline.json", import.meta.url));
const ehTeste = p => /\.(test|spec|stories)\.|\/test\//.test(p);
const area = (raiz, p) => p.match(new RegExp(`^src/${raiz}/([^/]+)`))?.[1].replace(/\.\w+$/, "");

export function medirFronteiras(modulos) {
  const direcoes = {}, inversos = {}, naoResolvidos = [];
  for (const {source, dependencies} of modulos) {
    const origem = area("domains", source);
    if (!origem || ehTeste(source)) continue;
    for (const {resolved, module: escrito, couldNotResolve} of dependencies) {
      if (couldNotResolve && escrito.startsWith(".")) naoResolvidos.push(`${source} -> ${escrito}`);
      if (ehTeste(resolved)) continue;
      const dominio = area("domains", resolved), feature = area("features", resolved);
      if (dominio && dominio !== origem) (direcoes[`${origem} > ${dominio}`] ||= []).push(`${source} -> ${resolved}`);
      if (feature) (inversos[`${origem} > features/${feature}`] ||= []).push(`${source} -> ${resolved}`);
    }
  }
  return {direcoes, inversos, naoResolvidos};
}

export function compararFronteiras(atual, base) {
  const falhas = atual.naoResolvidos.map(item => `import não localizado, a trava não consegue conferir: ${item}`);
  for (const [par, imports] of Object.entries(atual.direcoes)) {
    if (!base.direcoes.includes(par)) falhas.push(`dependência nova entre domínios: ${par}\n    ${imports.join("\n    ")}`);
  }
  for (const [par, imports] of Object.entries(atual.inversos)) {
    const limite = base.inversos[par] || 0;
    if (imports.length > limite) falhas.push(`${par} tem ${imports.length} imports (linha de base ${limite})\n    ${imports.join("\n    ")}`);
  }
  const reduzida = {
    direcoes: base.direcoes.filter(par => atual.direcoes[par]),
    inversos: Object.fromEntries(Object.entries(base.inversos)
      .map(([par, n]) => [par, Math.min(n, atual.inversos[par]?.length || 0)]).filter(([, n]) => n)),
  };
  return {falhas, reduzida, caiu: JSON.stringify(reduzida) !== JSON.stringify(base)};
}

async function main() {
  const {options} = createRequire(import.meta.url)("../.dependency-cruiser.cjs");
  const {output} = await cruise(["src/domains"], options, options.enhancedResolveOptions);
  const atual = medirFronteiras(output.modules);
  if (!Object.keys(atual.direcoes).length) throw new Error("Nenhuma dependência entre domínios foi lida: a medição falhou.");
  const {falhas, reduzida, caiu} = compararFronteiras(atual, JSON.parse(readFileSync(baseFile, "utf8")));
  if (process.argv.includes("--update") && caiu) {
    writeFileSync(baseFile, JSON.stringify(reduzida, null, 2) + "\n");
    console.log("Linha de base das fronteiras entre domínios reduzida.");
  }
  if (falhas.length) {
    console.error("Fronteiras entre domínios:\n  " + falhas.join("\n  "));
    console.error("Receba o dado por parâmetro ou leve o código comum para um módulo compartilhado.");
    process.exitCode = 1;
    return;
  }
  const inversos = Object.values(reduzida.inversos).reduce((soma, n) => soma + n, 0);
  console.log(`Fronteiras entre domínios: sem aumento (${reduzida.direcoes.length} direções e ${inversos} imports para features).`
    + (caiu && !process.argv.includes("--update") ? " A contagem caiu: rode node scripts/check-domain-boundaries.mjs --update." : ""));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
