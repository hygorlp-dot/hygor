// @vitest-environment node
import { createRequire } from "node:module";
import { expect, it } from "vitest";

const require = createRequire(import.meta.url);
const PARTES = ["xlsx/xform/comment/comments-xform", "xlsx/xform/comment/vml-notes-xform", "xlsx/xform/drawing/drawing-xform", "xlsx/xform/table/table-xform", "doc/table"];
const abrir = comStub => {
  for (const chave of Object.keys(require.cache)) if (/[\\/]exceljs[\\/]/.test(chave)) delete require.cache[chave];
  if (comStub) for (const parte of PARTES) {
    const id = require.resolve(`exceljs/lib/${parte}.js`);
    require.cache[id] = { id, filename: id, loaded: true, exports: require("./exceljs-parts-stub.cjs") };
  }
  return require("exceljs/lib/exceljs.nodejs.js");
};
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

it("lê valores, links e mesclas de um arquivo com comentário, imagem e tabelas, e grava um novo", async () => {
  const Completo = abrir(false), origem = new Completo.Workbook(), aba = origem.addWorksheet("Preços");
  aba.addTable({ name: "Precos", ref: "A1", headerRow: true, columns: [{ name: "Código" }, { name: "Preço" }], rows: [["001", 12.5], ["002", 8]] });
  aba.addTable({ name: "Outra", ref: "D1", headerRow: true, columns: [{ name: "Obra" }], rows: [["Casa"]] });
  aba.getCell("B2").note = "Conferir com o fornecedor";
  aba.getCell("B2").numFmt = "#,##0.00";
  aba.getCell("A6").value = { text: "Site", hyperlink: "https://exemplo.test/" };
  aba.mergeCells("A8:B8");
  aba.addImage(origem.addImage({ base64: PNG, extension: "png" }), { tl: { col: 5, row: 1 }, ext: { width: 20, height: 20 }, hyperlinks: { hyperlink: "https://exemplo.test/" } });
  origem.addWorksheet("Depois").addRow(["ainda leio"]);
  const bytes = await origem.xlsx.writeBuffer();

  const Reduzido = abrir(true), lida = new Reduzido.Workbook();
  await lida.xlsx.load(bytes);
  const precos = lida.getWorksheet("Preços");
  expect(["A1", "A2", "B2", "B3", "D2"].map(c => precos.getCell(c).value)).toEqual(["Código", "001", 12.5, 8, "Casa"]);
  expect(precos.getCell("B2").numFmt).toBe("#,##0.00");
  expect(precos.getCell("A6").value).toMatchObject({ text: "Site", hyperlink: "https://exemplo.test/" });
  expect(precos.getCell("B8").isMerged).toBe(true);
  expect(lida.getWorksheet("Depois").getCell("A1").value).toBe("ainda leio");

  const nova = new Reduzido.Workbook(), saida = nova.addWorksheet("Saída");
  saida.addRow(["Total", 20.5]);
  const conferida = new Completo.Workbook();
  await conferida.xlsx.load(await nova.xlsx.writeBuffer());
  expect(conferida.getWorksheet("Saída").getCell("B1").value).toBe(20.5);
  expect(() => saida.addTable({ name: "T", ref: "A1", columns: [{ name: "x" }], rows: [] })).toThrow(/tabelas formatadas/);
  saida.getCell("A1").note = "x";
  await expect(nova.xlsx.writeBuffer()).rejects.toThrow(/Comentários/);
});
