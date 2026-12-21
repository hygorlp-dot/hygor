import { Transform } from 'stream';

function escapeCsvField(value, delimiter, quote, escape, forceQuote) {
  const text = value === null || value === undefined ? '' : String(value);
  const needsQuote = forceQuote || text.includes(delimiter) || text.includes(quote) || text.includes('\r') || text.includes('\n');
  if (!needsQuote) return text;
  return quote + text.split(quote).join(escape + quote) + quote;
}

// Adaptador mínimo RFC-4180 para o contrato usado por exceljs/lib/csv/csv.js
// no navegador (format e parse em stream), sem carregar @fast-csv/* e setimmediate.
export function format(options = {}) {
  const delimiter = options.delimiter ?? ',';
  const quote = options.quote ?? '"';
  const escape = options.escape ?? quote;
  const rowDelimiter = options.rowDelimiter ?? '\n';
  const includeEndRowDelimiter = Boolean(options.includeEndRowDelimiter);
  const quoteColumns = options.quoteColumns ?? false;
  const writeBOM = Boolean(options.writeBOM);
  let hasRows = false;

  return new Transform({
    writableObjectMode: true,
    transform(row, _encoding, callback) {
      try {
        const list = Array.isArray(row) ? row : Object.values(row ?? {});
        const formatted = list.map((cell, index) => {
          const force = quoteColumns === true || (Array.isArray(quoteColumns) && Boolean(quoteColumns[index]));
          return escapeCsvField(cell, delimiter, quote, escape, force);
        }).join(delimiter);
        let prefix = '';
        if (!hasRows) {
          if (writeBOM) prefix = '\ufeff';
          hasRows = true;
        } else {
          prefix = rowDelimiter;
        }
        this.push(prefix + formatted);
        callback();
      } catch (error) {
        callback(error);
      }
    },
    flush(callback) {
      if (hasRows && includeEndRowDelimiter) this.push(rowDelimiter);
      callback();
    },
  });
}

export function parse(options = {}) {
  const delimiter = options.delimiter ?? ',';
  const quote = options.quote ?? '"';
  const escape = options.escape ?? quote;
  const trim = Boolean(options.trim);
  const ignoreEmpty = Boolean(options.ignoreEmpty);
  const decoder = new TextDecoder('utf-8', { fatal: false });

  let row = [];
  let field = '';
  let inQuotes = false;
  let fieldStarted = false;
  let pendingEscape = false;
  let pendingCR = false;
  let hasPendingRow = false;

  const finalizeField = () => {
    row.push(trim ? field.trim() : field);
    field = '';
    fieldStarted = false;
  };

  const emitRow = stream => {
    finalizeField();
    const isEmpty = row.length === 1 && row[0] === '';
    if (!ignoreEmpty || !isEmpty) stream.push(row);
    row = [];
    hasPendingRow = false;
  };

  const feed = (stream, text) => {
    let i = 0;
    while (i < text.length) {
      const ch = text[i];

      if (pendingCR) {
        pendingCR = false;
        if (ch === '\n') {
          i += 1;
          continue;
        }
      }

      if (pendingEscape) {
        pendingEscape = false;
        if (ch === quote) {
          field += quote;
          i += 1;
          continue;
        }
        if (escape === quote) {
          inQuotes = false;
          // Continua processando `ch` fora das aspas.
        } else {
          field += escape;
          continue;
        }
      }

      if (inQuotes) {
        if (ch === escape) {
          if (i + 1 >= text.length) {
            pendingEscape = true;
            i += 1;
            continue;
          }
          if (text[i + 1] === quote) {
            field += quote;
            i += 2;
            continue;
          }
          if (escape === quote) {
            inQuotes = false;
            i += 1;
            continue;
          }
        } else if (ch === quote) {
          inQuotes = false;
          i += 1;
          continue;
        }
        field += ch;
        i += 1;
        continue;
      }

      if (!fieldStarted && ch === quote) {
        inQuotes = true;
        fieldStarted = true;
        hasPendingRow = true;
        i += 1;
        continue;
      }

      if (text.startsWith(delimiter, i)) {
        finalizeField();
        hasPendingRow = true;
        i += delimiter.length;
        continue;
      }

      if (ch === '\r') {
        emitRow(stream);
        pendingCR = true;
        i += 1;
        continue;
      }

      if (ch === '\n') {
        emitRow(stream);
        i += 1;
        continue;
      }

      field += ch;
      fieldStarted = true;
      hasPendingRow = true;
      i += 1;
    }
  };

  return new Transform({
    readableObjectMode: true,
    transform(chunk, _encoding, callback) {
      try {
        const text = typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
        feed(this, text);
        callback();
      } catch (error) {
        callback(error);
      }
    },
    flush(callback) {
      try {
        const tail = decoder.decode();
        if (tail) feed(this, tail);
        if (pendingEscape) {
          pendingEscape = false;
          if (escape !== quote) field += escape;
          inQuotes = false;
        }
        if (hasPendingRow || row.length > 0 || field.length > 0) emitRow(this);
        callback();
      } catch (error) {
        callback(error);
      }
    },
  });
}
