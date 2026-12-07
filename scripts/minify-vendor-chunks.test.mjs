import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { minifyVendorChunks } from "./minify-vendor-chunks.mjs";

it("compartilha textos distantes sem alterar os valores nem aumentar o gzip", async () => {
  const labels = Array.from({ length: 24 }, (_, index) =>
    "Orientação da fila " + createHash("sha256").update("label " + index).digest("hex"),
  );
  const rows = Array.from({ length: 1_600 }, (_, index) => ({
    label: labels[index % labels.length],
    reference: createHash("sha256").update("row " + index).digest("hex"),
  }));
  const code = `export const entries=[${rows.map(({label, reference}) =>
    `{label:()=>{return${JSON.stringify(label)}},reference:${JSON.stringify(reference)}}`,
  ).join(",")}];`;
  const fileName = "assets/od-proof.js";
  const chunk = { type: "chunk", fileName, code };

  await minifyVendorChunks().generateBundle.handler({ format: "es", sourcemap: false }, { [fileName]: chunk });

  expect(chunk.code).toContain("function $Z");
  expect(gzipSync(chunk.code).length).toBeLessThan(gzipSync(code).length);
  const url = `data:text/javascript;base64,${Buffer.from(chunk.code).toString("base64")}`;
  const { entries } = await import(/* @vite-ignore */ url);
  expect(entries.map(({label, reference}) => ({label: label(), reference}))).toEqual(rows);
});
