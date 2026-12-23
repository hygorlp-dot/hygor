// Converte apelidos de variante do botão para os nomes canônicos (F3 da crítica).
// Uso: node scripts/codemod-button-variants.mjs <pasta-ou-arquivo> [...] [--check]
// Rode por área, num PR próprio, para não conflitar com trabalho em paralelo.
// Depois, node scripts/check-ux-rules.mjs --update registra a queda na catraca.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { migrateButtonVariants } from './button-variant-aliases.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const targets = args.filter(arg => !arg.startsWith('--'));
if (!targets.length) {
  console.error('Uso: node scripts/codemod-button-variants.mjs <pasta-ou-arquivo> [...] [--check]');
  process.exit(2);
}

function files(path, out = []) {
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path)) if (!['node_modules', 'dist'].includes(name)) files(join(path, name), out);
  } else if (/\.(jsx?|tsx?)$/.test(path) && !/\.(test|spec)\./.test(path)) out.push(path); // testes cobrem os apelidos de propósito
  return out;
}

let total = 0, touched = 0;
for (const file of targets.flatMap(target => files(target))) {
  const before = readFileSync(file, 'utf8');
  const { source, changed } = migrateButtonVariants(before);
  if (!changed || source === before) continue;
  total += changed; touched += 1;
  if (!check) writeFileSync(file, source);
  console.log(`${check ? 'converteria' : 'convertido'} ${changed} em ${file}`);
}
console.log(`${check ? 'A converter' : 'Convertidos'}: ${total} apelidos em ${touched} arquivos.`);
