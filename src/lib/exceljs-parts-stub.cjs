// O ERP não grava comentários, desenhos nem tabelas formatadas e, ao ler uma planilha, usa só
// valores e formatos das células. Na leitura estas partes voltam vazias; gravar uma delas é recusado.
const recusar=()=>{throw new Error("Comentários, desenhos e tabelas formatadas não são carregados no navegador.");};
module.exports=class SkippedPart {
  constructor(worksheet) { if (worksheet) recusar(); }
  parseStream() { return Promise.resolve({ comments: [], anchors: [] }); }
  reconcile() {}
  prepare() { recusar(); }
  render() { recusar(); }
  toXml() { recusar(); }
};
