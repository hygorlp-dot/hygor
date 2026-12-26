// O ERP não cria formatação condicional e, ao ler uma planilha, usa só valores e formatos das
// células. Este leitor pula o trecho (conditionalFormatting e extLst) sem carregar o código que
// o interpreta. Quem passar a reabrir e regravar um arquivo de terceiros precisa do original.
class SkippedXform {
  constructor(tag, model) { this.tag = tag; this.model = model; }
  reset() {}
  prepare() {}
  reconcile() {}
  render() {}
  hasContent() { return false; }
  parseOpen() { return true; }
  parseText() {}
  parseClose(name) { return name !== this.tag; }
}
exports.ConditionalFormattings = class extends SkippedXform { constructor() { super("conditionalFormatting", []); } };
exports.ExtLst = class extends SkippedXform { constructor() { super("extLst", undefined); } };
