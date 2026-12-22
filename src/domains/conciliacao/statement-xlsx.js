import {interpretStatement,statementColumns} from './statement-csv.js';

// O leitor de planilhas entrega a data à meia-noite UTC: no horário local ela cairia
// no dia anterior no Brasil. Número decimal sai com ponto e dois centavos (-1234.56).
function cellText(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.toISOString().slice(0,10) : '';
  if (typeof value === 'number' && !Number.isInteger(value)) return value.toFixed(2);
  // Fórmula sem resultado salvo chega como objeto: vale como célula vazia.
  return typeof value === 'object' ? '' : String(value ?? '').trim();
}

/** Lê o extrato das linhas brutas da planilha (números e datas como estão na célula), com as mesmas regras do CSV. */
export function readStatementSheet(rows) {
  const table = rows.map((row,index) => ({fields:row.map(cellText),line:index + 1})).filter(row => row.fields.some(Boolean));
  for (const [index,row] of table.slice(0,15).entries()) {
    const columns = statementColumns(row.fields);
    if (columns) return {ok:true,...interpretStatement(columns,table.slice(index + 1))};
  }
  return {ok:false,reason:'Não reconheci as colunas da planilha. O cabeçalho precisa ter data, descrição e valor. Se preferir, use o OFX do seu banco.'};
}
