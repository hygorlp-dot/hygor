// @vitest-environment node
import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { format, parse } from './spreadsheet-csv.js';

function formatRows(rows, options) {
  return new Promise((resolve, reject) => {
    const out = [];
    const stream = format(options);
    stream.on('data', chunk => out.push(chunk.toString('utf8')));
    stream.on('end', () => resolve(out.join('')));
    stream.on('error', reject);
    for (const row of rows) stream.write(row);
    stream.end();
  });
}

function parseChunks(chunks, options) {
  return new Promise((resolve, reject) => {
    const rows = [];
    const source = new PassThrough();
    const parser = parse(options);
    parser.on('data', row => rows.push(row));
    parser.on('end', () => resolve(rows));
    parser.on('error', reject);
    source.pipe(parser);
    for (const chunk of chunks) source.write(chunk);
    source.end();
  });
}

describe('adaptador CSV RFC-4180 para ExcelJS', () => {
  it('formata e relê campos com vírgula, aspas, quebra de linha, negativos e emoji', async () => {
    const rows = [
      ['Material', 'Valor', 'Obs'],
      ['Aço, ação 🔒', 1234.56, 'Linha\n"citada"'],
      ['Parafuso', -17.9, ''],
    ];
    const csv = await formatRows(rows);
    expect(csv).toContain('"Aço, ação 🔒"');
    expect(csv).toContain('"Linha\n""citada"""');

    const parsed = await parseChunks([Buffer.from(csv, 'utf8')]);
    expect(parsed).toEqual([
      ['Material', 'Valor', 'Obs'],
      ['Aço, ação 🔒', '1234.56', 'Linha\n"citada"'],
      ['Parafuso', '-17.9', ''],
    ]);
  });

  it('preserva aspas escapadas, CRLF e UTF-8 multibyte divididos entre chunks', async () => {
    const raw = Buffer.from('"Aço, ""🔒""",10\r\n"Linha 1\r\nLinha 2",20\r\n', 'utf8');
    // Divide byte a byte para exercitar limites de UTF-8, `""` e `\r\n`.
    const singleBytes = Array.from(raw, byte => Buffer.from([byte]));
    const parsed = await parseChunks(singleBytes);
    expect(parsed).toEqual([
      ['Aço, "🔒"', '10'],
      ['Linha 1\r\nLinha 2', '20'],
    ]);
  });

  it('respeita delimiter, rowDelimiter, includeEndRowDelimiter, writeBOM e ignoreEmpty', async () => {
    const csv = await formatRows([['a', 'b'], ['c;d', null]], {
      delimiter: ';',
      rowDelimiter: '\r\n',
      includeEndRowDelimiter: true,
      writeBOM: true,
    });
    expect(csv).toBe('\ufeffa;b\r\n"c;d";\r\n');
    const parsed = await parseChunks([Buffer.from('\na; b \n\n"c;d";\n', 'utf8')], {
      delimiter: ';',
      trim: true,
      ignoreEmpty: true,
    });
    expect(parsed).toEqual([
      ['a', 'b'],
      ['c;d', ''],
    ]);
  });
});
