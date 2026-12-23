import {prepareBankImport} from './transaction-commands.js';

export function validBankDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}

export function validInterStatementPeriod(start, end, today) {
  return validBankDate(start) && validBankDate(end) && start <= end && end <= today
    && Date.parse(end) - Date.parse(start) < 31 * 86400000;
}

/** Soma o arquivo inteiro, inclusive repetidos, para comparar com o extrato do banco. */
export function statementTotals(transactions) {
  const cents = transactions.map(row => Math.round(Number(row.valor)*100));
  const credits = cents.filter(value => value > 0), debits = cents.filter(value => value < 0);
  const sum = values => values.reduce((total,value) => total + value,0);
  return {creditCents:sum(credits), creditCount:credits.length, debitCents:sum(debits), debitCount:debits.length, netCents:sum(cents)};
}

export function previewBankImport(data, prepared) {
  const result = prepareBankImport(data,{statement:prepared.statement,transactions:prepared.transactions});
  const duplicates = new Set(result.duplicateIds);
  // OFX identifica o movimento pelo código do banco; CSV e XLSX, pela descrição. O mesmo
  // período em dois formatos não é reconhecido como repetição, então a prévia avisa.
  const account = String(prepared.statement?.contaBancariaId || '');
  const movementKey = row => `${row.data}|${Math.round(Number(row.valor)*100)}`;
  const stored = new Map();
  for (const row of data?.transacoes || []) {
    const rowAccount = String(row.contaBancariaId || '');
    if (row.status === 'cancelado' || (account && rowAccount && rowAccount !== account)) continue;
    const key = movementKey(row);
    stored.set(key,(stored.get(key) ?? true) && Boolean(row.fitid));
  }
  // Dois identificadores bancários diferentes já comprovam movimentos distintos.
  const isSimilar = row => stored.has(movementKey(row)) && !(row.fitid && stored.get(movementKey(row)));
  const rows = prepared.transactions.map((transaction,index) => ({
    transaction, duplicate:duplicates.has(String(transaction.id)),
    similar:!duplicates.has(String(transaction.id)) && isSimilar(transaction), line:transaction.metadadosImportacao?.linha || index+1,
  }));
  const invalid = prepared.invalid || [];
  return {rows, similar:rows.filter(row=>row.similar).length, imported:result?.imported?.length || 0, duplicates:result?.duplicates || 0,
    error:invalid.length?`${invalid.length} linha(s) inválida(s). Corrija o arquivo e selecione novamente; nenhuma linha será gravada.`:result?.ok?'':result?.reason || 'Arquivo inválido.'};
}
