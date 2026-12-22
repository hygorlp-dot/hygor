import {parseBRConc} from './legacy-suggestions.js';

// O leitor de planilhas entrega a data da célula à meia-noite UTC. Converter para
// o horário local levaria o movimento ao dia anterior no Brasil.
function statementDate(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.toISOString().slice(0,10) : '';
  const text = String(value ?? '').trim();
  let match = text.match(/^(\d{2})[/-](\d{2})[/-](\d{4})/);
  if (match) return `${match[3]}-${match[2]}-${match[1]}`;
  match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : '';
}

// Célula numérica já traz o valor exato. No texto, um ou dois dígitos depois do
// último ponto são centavos (1234.56 e 1,234.56); três dígitos são milhar (1.234).
function statementAmount(value) {
  if (typeof value === 'number') return Math.round(value * 100) / 100;
  const text = String(value ?? '').trim();
  const decimalPoint = /^[^\d]*(?:\d+|\d{1,3}(?:,\d{3})+)\.\d{1,2}[^\d]*$/.test(text);
  return parseBRConc(decimalPoint ? text.replace(/,/g,'').replace('.',',') : text);
}

function statementColumns(rows) {
  for (let index = 0; index < Math.min(15, rows.length); index++) {
    const names = (rows[index] || []).map(cell => String(cell ?? '').toUpperCase());
    const find = (...terms) => names.findIndex(name => terms.some(term => name.includes(term)));
    const columns = {
      header: index, date: find('DATA','DT'),
      description: find('HISTÓRICO','HISTORICO','DESCRI','LANÇAMENTO','MEMO'),
      amount: find('VALOR','MONTANTE'), credit: find('CRÉDITO','CREDITO','ENTRADA'),
      debit: find('DÉBITO','DEBITO','SAÍDA','SAIDA'),
    };
    if (columns.date >= 0 && columns.description >= 0 && (columns.amount >= 0 || columns.credit >= 0 || columns.debit >= 0)) return columns;
  }
  return null;
}

/** Interpreta as linhas brutas da planilha (números e datas sem conversão para texto). Sem cabeçalho reconhecido, devolve null. */
export function readStatementRows(rows) {
  const columns = statementColumns(rows);
  if (!columns) return null;
  const amountAt = (row,index) => index >= 0 ? statementAmount(row[index]) : 0;
  return rows.slice(columns.header + 1).map((row,index) => ({
    data: statementDate(row[columns.date]), descricao: String(row[columns.description] ?? '').trim(),
    valor: columns.amount >= 0 ? amountAt(row,columns.amount)
      : amountAt(row,columns.credit) - Math.abs(amountAt(row,columns.debit)),
    fitid: '', linha: columns.header + index + 2, blank: row.every(cell => !String(cell ?? '').trim()),
  })).filter(row => !row.blank);
}
