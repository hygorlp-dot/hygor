import {readdir, readFile, stat, writeFile} from "node:fs/promises";
import {gzipSync} from "node:zlib";
import path from "node:path";
import { evaluateBundleBudgets } from "./bundle-budgets.mjs";

const root = path.resolve(process.env.BUNDLE_DIST_DIR || "dist");
const assets = path.join(root, "assets");
const files = await readdir(assets);
const mediaDirectory = path.join(root, "media");
const mediaFiles = await readdir(mediaDirectory).catch(() => []);
const rows = [];
const mediaRows = [];
if(!files.some(file=>/\.js$/.test(file))){
  throw new Error(`Build incompleto: nenhum bundle JavaScript encontrado em ${assets}.`);
}
for (const name of files.filter(file => /\.(js|css)$/.test(file))) {
  const file = path.join(assets, name);
  const bytes = (await stat(file)).size;
  const gzipBytes = gzipSync(await readFile(file)).length;
  rows.push({name, bytes, gzipBytes});
}
for (const name of files.filter(file => /\.(avif|gif|jpe?g|mp4|png|svg|webm|webp)$/i.test(file))) {
  const bytes = (await stat(path.join(assets, name))).size;
  mediaRows.push({name, bytes});
}
for (const name of mediaFiles.filter(file => /\.(avif|gif|jpe?g|mp4|png|svg|webm|webp)$/i.test(file))) {
  const bytes = (await stat(path.join(mediaDirectory, name))).size;
  mediaRows.push({name: `media/${name}`, bytes});
}
rows.sort((a, b) => b.gzipBytes - a.gzipBytes);
mediaRows.sort((a, b) => b.bytes - a.bytes);
const totals = rows.reduce((sum, item) => ({
  bytes: sum.bytes + item.bytes,
  gzipBytes: sum.gzipBytes + item.gzipBytes,
}), {bytes: 0, gzipBytes: 0});
const mediaTotals = mediaRows.reduce((sum, item) => ({bytes: sum.bytes + item.bytes}), {bytes: 0});
const budget = evaluateBundleBudgets({ totals, assets: rows, media: mediaRows });
const report = {generatedAt: new Date().toISOString(), totals, assets: rows, media: {totals: mediaTotals, assets: mediaRows}, budget};
await writeFile(process.env.BUNDLE_REPORT_PATH || "bundle-metrics.json", `${JSON.stringify(report, null, 2)}\n`);
console.table(rows.map(item => ({
  arquivo: item.name,
  "kB gzip": (item.gzipBytes / 1024).toFixed(2),
})));
console.log(`Total JS/CSS gzip: ${(totals.gzipBytes / 1024).toFixed(2)} kB`);
console.table(mediaRows.map(item => ({arquivo: item.name, "kB mídia": (item.bytes / 1024).toFixed(2)})));
console.log(`Total mídia estática: ${(mediaTotals.bytes / 1024).toFixed(2)} kB`);
// Prévias da Vercel (VERCEL_ENV=preview) são compiladas com sourcemaps "hidden"
// (vite.config.mjs), o que muda o código gerado e soma cerca de 2 KiB gzip ao
// total. O orçamento vale para o artefato publicado em produção, que sai sem
// mapas, como no CI do GitHub. Na prévia, o excesso é apenas informado.
const previewWithSourcemaps = Boolean(process.env.VERCEL_ENV) && process.env.VERCEL_ENV !== "production";
if (budget.violations.length && previewWithSourcemaps) {
  console.warn(`Orçamento de bundle excedido na prévia (${process.env.VERCEL_ENV}, com sourcemaps); só informativo. O CI e a produção medem sem mapas:\n- ${budget.violations.join("\n- ")}`);
} else if (budget.violations.length) {
  console.error(`Orçamento de bundle reprovado:\n- ${budget.violations.join("\n- ")}`);
  process.exitCode = 1;
}
