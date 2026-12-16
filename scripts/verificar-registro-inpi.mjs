#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { verificarMaterialInpi } from "./lib/material-inpi.mjs";

// Exigir hash externo impede tratar material+manifesto adulterados juntos como
// evidência original. Não basta reler automaticamente o hash do próprio pacote.
try {
  const args = process.argv.slice(2);
  const arg = name => {
    const i = args.indexOf("--" + name);
    if (i < 0 || !args[i + 1] || args[i + 1].startsWith("--")) throw Error("ARGUMENTO_OBRIGATORIO");
    return args[i + 1];
  };
  const dir = path.resolve(arg("diretorio")), hash = arg("sha512");
  const material = await readFile(path.join(dir, "material-tecnico.bin"));
  const manifesto = JSON.parse(await readFile(path.join(dir, "manifesto-inpi.json"), "utf8"));
  const result = verificarMaterialInpi(material, manifesto, hash);
  process.stdout.write(`Integridade conferida: ${result.quantidadeFontes} fontes. Não comprova registro ou conformidade REP-P.\n`);
} catch (error) {
  process.stderr.write(`Verificação recusada: ${error.code || error.message}.\n`);
  process.exitCode = 1;
}
