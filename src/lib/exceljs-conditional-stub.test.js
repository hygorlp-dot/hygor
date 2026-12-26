// @vitest-environment node
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const base = "exceljs/lib/xlsx/xform/sheet/";
const abrir = comStub => {
  for (const chave of Object.keys(require.cache)) if (/[\\/]exceljs[\\/]/.test(chave)) delete require.cache[chave];
  if (comStub) for (const [modulo, stub] of [["cf/conditional-formattings-xform", "cf"], ["ext-lst-xform", "ext"]]) {
    const id = require.resolve(`${base}${modulo}.js`);
    require.cache[id] = { id, filename: id, loaded: true, exports: require(`./exceljs-conditional-${stub}-stub.cjs`) };
  }
  return require("exceljs/lib/exceljs.nodejs.js");
};
const ler = (sheet, celulas) => celulas.map(celula => [sheet.getCell(celula).value, sheet.getCell(celula).numFmt]);

describe("planilha sem o leitor de formatação condicional", () => {
  it("lê os mesmos valores de um arquivo com regras de cor, barras e extensões, e grava um novo", async () => {
    const Completo = abrir(false), origem = new Completo.Workbook(), aba = origem.addWorksheet("Preços");
    aba.addRows([["Código", "Preço"], ["001", 12.5], ["002", 8]]);
    aba.getColumn(2).numFmt = "#,##0.00";
    aba.autoFilter = "A1:B3";
    aba.addConditionalFormatting({ ref: "B2:B3", rules: [
      { type: "expression", formulae: ["B2>10"], style: { font: { bold: true } } },
      { type: "dataBar", minLength: 0, maxLength: 100, gradient: true, border: false, cfvo: [{ type: "min" }, { type: "max" }], color: { argb: "FF638EC6" } },
    ] });
    origem.addWorksheet("Depois").addRow(["ainda leio"]);
    const bytes = await origem.xlsx.writeBuffer();

    const Reduzido = abrir(true), lida = new Reduzido.Workbook();
    await lida.xlsx.load(bytes);
    expect(ler(lida.getWorksheet("Preços"), ["A2", "B2", "B3"])).toEqual(ler(aba, ["A2", "B2", "B3"]));
    expect(lida.getWorksheet("Preços").autoFilter).toBe("A1:B3");
    expect(lida.getWorksheet("Depois").getCell("A1").value).toBe("ainda leio");

    const nova = new Reduzido.Workbook();
    nova.addWorksheet("Saída").addRow(["Total", 20.5]);
    const conferida = new Completo.Workbook();
    await conferida.xlsx.load(await nova.xlsx.writeBuffer());
    expect(conferida.getWorksheet("Saída").getCell("B1").value).toBe(20.5);
  });
});
