import { createHash, randomUUID } from "node:crypto";
import { BANK_TRANSACTION_COMMAND, matchesStatementAccount } from "../src/domains/conciliacao/transaction-commands.js";

const digest = value => createHash("sha256").update(value).digest("hex");
const dayAmount = (date, cents) => `${date}:${cents}`;
const bankIds = row => [row.fitid,row.endToEndId,String(row.chave||"").match(/^fit:(.+)$/)?.[1]].filter(Boolean);
const movementAmount = row => dayAmount(row.data,Math.round(Number(row.valor)*100));

function indexAmounts(rows) {
  const entries = new Map();
  for (const row of rows) {
    for (const key of bankIds(row)) {
      if (!entries.has(key)) entries.set(key,new Set());
      entries.get(key).add(movementAmount(row));
    }
  }
  return entries;
}

export function buildInterImportCommand(result) {
  const {account, period, rows} = result;
  const id = randomUUID();
  const statement = {
    id, contaBancariaId:account.id, banco:account.banco, conta:account.conta,
    arquivo:`Banco Inter · ${period.start} a ${period.end}`,
    hashArquivo:digest(JSON.stringify(rows)), origem:"inter-api",
  };
  const transactions = rows.map(row=>{
    const key = row.bankId || row.endToEndId;
    const description = row.description || row.title || "Movimento Banco Inter";
    return {
      id:randomUUID(), contaBancariaId:account.id, data:row.date, valor:row.amountCents/100,
      descricao:description, descricaoOriginal:description, chave:key?`inter:${account.id}:${key}`:"",
      fitid:row.bankId, endToEndId:row.endToEndId, txid:row.txid,
      contraparteNome:row.name, contraparteDocumento:row.companyDocument,
      metadadosImportacao:{origem:"inter-api"},
    };
  });
  return {type:BANK_TRANSACTION_COMMAND.BANK_TRANSACTIONS_IMPORTED,
    idempotencyKey:`inter-import-${id}`,payload:{statement,transactions}};
}

export function reviewInterBankImport(data, command) {
  const {statement,transactions} = command.payload;
  if (!(data.contasBancarias||[]).some(account=>account.id===statement.contaBancariaId&&matchesStatementAccount(statement,account))) {
    return {error:"A conta Inter mudou durante a consulta. Confira o cadastro e tente novamente."};
  }
  const existing = (data.transacoes||[]).filter(row=>!row.contaBancariaId||row.contaBancariaId===statement.contaBancariaId);
  const ids = indexAmounts(existing);
  const incomingIds = indexAmounts(transactions);
  const legacy = new Set(existing.filter(row=>row.metadadosImportacao?.origem!=="inter-api").map(movementAmount));
  let duplicates = 0;
  let review = 0;
  const incoming = [];
  const seen = new Set();
  for (const row of transactions) {
    const amount = movementAmount(row);
    const possibleIds = bankIds(row);
    const matches = possibleIds.flatMap(key=>[...(ids.get(key)||[])]);
    const conflicted = possibleIds.some(key=>incomingIds.get(key).size>1) || matches.some(value=>value!==amount);
    if (!row.chave || conflicted) {
      review++;
    } else if (matches.length || possibleIds.some(key=>seen.has(key))) {
      duplicates++;
    } else if (legacy.has(amount)) {
      review++;
    } else {
      incoming.push(row);
      possibleIds.forEach(key=>seen.add(key));
    }
  }
  return {duplicates,review,command:{...command,payload:{statement,transactions:incoming}}};
}
