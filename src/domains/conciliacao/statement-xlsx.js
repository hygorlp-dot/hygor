const plain = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();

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

// Célula numérica já traz o valor exato. No texto, os centavos podem vir em vírgula
// (1.234,56) ou em ponto (1234.56 e 1,234.56); ponto com três casas é milhar.
// Formato desconhecido devolve NaN: a prévia bloqueia o lote em vez de adivinhar.
function statementAmount(value) {
  if (typeof value === 'number') return Math.round(value * 100) / 100;
  const text = plain(value).replace(/R\$|\s/g,'').replace(/\u2212/g,'-');
  if (!text || /^-+$/.test(text)) return 0;
  const match = /^(\()?([+-])?(\d[\d.,]*)([+-])?(\))?(?:(C|D)[RB]?)?$/.exec(text);
  if (!match || Boolean(match[1]) !== Boolean(match[5]) || (match[2] && match[4])) return NaN;
  const digits = match[3];
  let amount = NaN;
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(digits)) amount = Number(digits.replace(/\./g,'').replace(',','.'));
  else if (/^(\d+|\d{1,3}(,\d{3})+)\.\d{1,2}$/.test(digits)) amount = Number(digits.replace(/,/g,''));
  return match[1] || match[2] === '-' || match[4] === '-' || match[6] === 'D' ? -amount : amount;
}

function amountSide(value) {
  const word = plain(value).replace(/[^A-Z]/g,'');
  if (/^(D|DB|DEB|DEBITO|SAIDA)$/.test(word)) return 'D';
  return /^(C|CR|CRED|CREDITO|ENTRADA)$/.test(word) ? 'C' : '';
}

function statementColumns(rows) {
  for (let index = 0; index < Math.min(15, rows.length); index++) {
    const names = (rows[index] || []).map(plain);
    const keys = names.map(name => name.replace(/\(.*?\)|[^A-Z]/g,''));
    const isDate = name => name.includes('DATA') || name.includes('DT');
    // "Data Lançamento" e "Data Valor" são datas, não descrição nem valor.
    const find = (...terms) => names.findIndex(name => !isDate(name) && terms.some(term => name.includes(term)));
    const columns = {
      header: index, date: names.findIndex(isDate), description: find('HISTORICO','DESCRI','LANCAMENTO','MEMO'),
      amount: find('VALOR','MONTANTE'), credit: find('CREDITO','ENTRADA'), debit: find('DEBITO','SAIDA'),
      direction: keys.findIndex(key => /^(DC|CD|NATUREZA|DEBITOCREDITO|CREDITODEBITO)$/.test(key)),
      kind: keys.findIndex(key => key === 'TIPO'),
    };
    // Uma só coluna "Crédito/Débito" sem outra de valor traz o próprio valor com sinal.
    if (columns.amount < 0 && columns.credit >= 0 && columns.credit === columns.debit) {
      columns.amount = columns.credit; columns.direction = -1;
    }
    if (columns.date >= 0 && columns.description >= 0 && (columns.amount >= 0 || columns.credit >= 0 || columns.debit >= 0)) return columns;
  }
  return null;
}

function rowAmount(row, columns) {
  const at = index => index >= 0 ? statementAmount(row[index]) : 0;
  if (columns.amount < 0) return at(columns.credit) - Math.abs(at(columns.debit));
  const amount = at(columns.amount);
  const side = amountSide(row[columns.direction >= 0 ? columns.direction : columns.kind]);
  if (side === 'D') return -Math.abs(amount);
  // Coluna D/C sem indicação e valor sem sinal: não dá para saber se é saída.
  return columns.direction >= 0 && !side && amount > 0 ? NaN : amount;
}

/** Interpreta as linhas brutas da planilha (números e datas sem conversão para texto). Sem cabeçalho reconhecido, devolve null. */
export function readStatementRows(rows) {
  const columns = statementColumns(rows);
  if (!columns) return null;
  return rows.slice(columns.header + 1).map((row,index) => ({
    data: statementDate(row[columns.date]), descricao: String(row[columns.description] ?? '').trim(),
    valor: rowAmount(row,columns), fitid: '', linha: columns.header + index + 2,
    blank: row.every(cell => !String(cell ?? '').trim()),
  })).filter(row => !row.blank);
}
