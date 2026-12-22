// O ERP não usa workbook.csv no navegador; este stub impede carregar
// exceljs/lib/csv/* e dayjs (com plugins utc/customParseFormat) no bundle.
module.exports = function CSV() {
  throw new Error("CSV via ExcelJS não é carregado no navegador.");
};
