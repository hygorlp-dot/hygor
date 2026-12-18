import { createHash, randomUUID } from "node:crypto";
import { BANK_TRANSACTION_COMMAND, matchesStatementAccount } from "../src/domains/conciliacao/transaction-commands.js";
import { validBankOriginal } from "../src/domains/conciliacao/import-reversal.js";
import { parseOFX } from "../src/domains/conciliacao/calculations.js";
import { isDateInClosedPeriod } from "../src/domains/financeiro/workflows.js";

const digest = value => createHash("sha256").update(value).digest("hex");
const dayAmount = (date, cents) => `${date}:${cents}`;
const bankIds = row => [row.fitid,row.interTransactionId,row.endToEndId,String(row.chave||"").match(/^fit:(.+)$/)?.[1]].filter(Boolean);
const movementAmount = row => dayAmount(row.data,Math.round(Number(row.valor)*100));
const statementAmount = row => dayAmount(row.date,row.amountCents);
const interReferences = row => [...new Set([row.bankId,row.endToEndId].filter(Boolean))];
export const interMovementKey=row=>interReferences(row).length?
  digest(JSON.stringify([row.date,row.amountCents,interReferences(row).sort()])):"";
export function selectInterMovement(rows,date,movementKey) {
  const matches=rows.filter(row=>row.date===date&&interMovementKey(row)===movementKey);
  if(matches.length!==1||!Number.isSafeInteger(matches[0].amountCents)||!matches[0].amountCents)return null;
  const bank=matches[0],keys=interReferences(bank);
  return rows.some(row=>row!==bank&&interReferences(row).some(key=>keys.includes(key)))?null:bank;
}
const fingerprintRef=reference=>`sha256:${digest(reference)}`;
const linkedBankIds=row=>{
  const hashes=row.metadadosImportacao?.interMatch?.references;
  return [...bankIds(row),...(Array.isArray(hashes)?hashes:[])];
};
const counterparty = value => String(value||"").normalize("NFD").replace(/\p{M}/gu,"")
  .toUpperCase().replace(/[^A-Z0-9]+/g," ").trim();
const accountDigits=value=>String(value||"").replace(/\D/g,"").replace(/^0+/,"");

function originalConfirms(statement,account,imported,name){
  const file=statement?.originalFile;
  if(!validBankOriginal(file))return false;
  const bytes=Buffer.from(file.dataUrl.split(",")[1],"base64");
  const utf8=bytes.toString("utf8");
  const original=parseOFX(utf8.includes("\uFFFD")?new TextDecoder("windows-1252").decode(bytes):utf8);
  if(!original.conta||accountDigits(original.conta)!==accountDigits(account.conta))return false;
  const keys=bankIds(imported);
  return original.trans.filter(row=>movementAmount(row)===movementAmount(imported)&&
    counterparty(row.contraparteNome)===name&&bankIds(row).some(key=>keys.includes(key))).length===1;
}

function groupBy(rows, getKeys) {
  const groups=new Map();
  for(const row of rows){
    for(const key of new Set(getKeys(row))){
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(row);
    }
  }
  return groups;
}

export function interStatementLinks(rows, {accountId, transactions=[], statements=[], comparison=false, exactOnly=false}) {
  if(!accountId) return rows.map(()=>({state:"not-imported"}));
  const lots=new Map(statements.map(statement=>[statement.id,statement]));
  const accountRows=transactions.filter(row=>row.contaBancariaId===accountId);
  const active=accountRows.filter(row=>!row.importReversal&&lots.get(row.extratoId)?.status!=="arquivado");
  const archived=new Set(accountRows.filter(row=>row.importReversal||lots.get(row.extratoId)?.status==="arquivado").map(movementAmount));
  const importedByReference=groupBy(active,linkedBankIds);
  const importedByAmount=groupBy(active,row=>[movementAmount(row)]);
  const bankByReference=groupBy(rows,interReferences);
  const bankByAmount=groupBy(rows,row=>[statementAmount(row)]);
  const originalByLot=new Map();
  const hasOriginal=id=>{
    if(!originalByLot.has(id))originalByLot.set(id,validBankOriginal(lots.get(id)?.originalFile));
    return originalByLot.get(id);
  };
  return rows.map(row=>{
    const amount=statementAmount(row);
    const references=interReferences(row);
    const exact=[...new Set(references.flatMap(key=>[...(importedByReference.get(key)||[]),...(importedByReference.get(fingerprintRef(key))||[])]))];
    const related=importedByAmount.get(amount)||[];
    const candidates=[...new Set([...exact,...related])];
    const evidence=comparison?{candidates:candidates.slice(0,10).map(transaction=>({
      transaction,statement:lots.get(transaction.extratoId),
      sharedReference:bankIds(transaction).find(key=>references.includes(key)),
    })),totalCandidates:candidates.length}:{};
    const linked=transaction=>({state:"linked",transactionId:transaction.id,accountId,status:transaction.status,
      ...(transaction.metadadosImportacao?.interMatch?{confirmed:true}:{})});
    if(references.some(key=>bankByReference.get(key).length>1))return {state:"ambiguous",...evidence};
    if(exact.length){
      return {...(exact.length===1&&movementAmount(exact[0])===amount ? linked(exact[0]) : {state:"ambiguous"}),...evidence};
    }
    const legacy=related[0];
    const name=counterparty(row.name);
    // Older OFX imports carry a different bank identifier. Offer navigation
    // only with a single row on each side and the full bank counterparty.
    if(!exactOnly&&related.length===1&&bankByAmount.get(amount).length===1&&name.includes(" ")&&
      name===counterparty(legacy.contraparteNome)&&hasOriginal(legacy.extratoId)){
      return {...linked(legacy),...evidence};
    }
    return {state:related.length||archived.has(amount)?"ambiguous":"not-imported",...evidence};
  });
}

function indexAmounts(rows, keys=bankIds) {
  const entries = new Map();
  for (const row of rows) {
    for (const key of keys(row)) {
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
  const ids = indexAmounts(existing,linkedBankIds);
  const incomingIds = indexAmounts(transactions);
  const legacy = new Set(existing.filter(row=>row.metadadosImportacao?.origem!=="inter-api").map(movementAmount));
  let duplicates = 0;
  let review = 0;
  const incoming = [];
  const seen = new Set();
  for (const row of transactions) {
    const amount = movementAmount(row);
    const possibleIds = bankIds(row);
    const matches = possibleIds.flatMap(key=>[...(ids.get(key)||[]),...(ids.get(fingerprintRef(key))||[])]);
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

export function prepareInterSingleImport(data,command,bank) {
  const reviewed=reviewInterBankImport(data,command);
  if(reviewed.error)return reviewed;
  const accountId=command.payload.statement.contaBancariaId;
  if(reviewed.duplicates){
    const [link]=interStatementLinks([bank],{accountId,transactions:data.transacoes,statements:data.extratos});
    const row=(data.transacoes||[]).find(item=>item.id===link?.transactionId);
    const references=interReferences(bank).flatMap(key=>[key,fingerprintRef(key)]);
    if(link?.state==="linked"&&row&&["pendente","parcial","conciliado"].includes(row.status)&&
      linkedBankIds(row).some(key=>references.includes(key)))return {link};
  }
  if(reviewed.review||reviewed.duplicates||reviewed.command.payload.transactions.length!==1){
    return {error:"Há possível duplicidade com o extrato importado. Atualize a consulta e compare os movimentos."};
  }
  const closed=isDateInClosedPeriod(data,bank.date)||(data.fechamentosBancarios||[]).some(row=>
    row.status==="fechado"&&(!row.contaBancariaId||row.contaBancariaId===accountId)&&bank.date>=row.dataInicio&&bank.date<=row.dataFim);
  return closed?{error:"O movimento está em um período fechado. Consulte o Financeiro antes de importar."}:reviewed;
}

export function confirmInterStatementMatch(data,{account,rows,date,amountCents,transactionId,reference,movementKey},actor,now=new Date().toISOString()) {
  const currentAccount=(data.contasBancarias||[]).find(item=>item.id===account.id);
  if(!matchesStatementAccount(account,currentAccount))return {error:"A conta do Inter mudou. Atualize o extrato."};
  const referencesFound=rows.filter(row=>interReferences(row).includes(reference));
  const bank=referencesFound[0];
  if(referencesFound.length!==1||bank.date!==date||bank.amountCents!==amountCents||interMovementKey(bank)!==movementKey){
    return {error:"A referência do comprovante não corresponde a este movimento no Inter."};
  }
  const transactions=data.transacoes||[];
  const imported=transactions.find(row=>row.id===transactionId&&row.contaBancariaId===account.id);
  const statement=(data.extratos||[]).find(row=>row.id===imported?.extratoId);
  if(!imported||imported.importReversal||!["pendente","parcial","conciliado"].includes(imported.status)||
    statement?.status==="arquivado"||movementAmount(imported)!==statementAmount(bank)){
    return {error:"O registro importado precisa estar ativo na mesma conta e ter a mesma data e valor."};
  }
  const keys=interReferences(bank);
  const references=keys.map(fingerprintRef).sort();
  const importedKeys=linkedBankIds(imported);
  const previousMatch=imported.metadadosImportacao?.interMatch;
  const publicMatch={transactionId:imported.id,accountId:account.id,status:imported.status,
    state:"linked",confirmed:true};
  if(previousMatch){
    return references.some(key=>previousMatch.references?.includes(key))?{match:publicMatch,idempotent:true}:
      {error:"Este registro importado já tem uma correspondência confirmada."};
  }
  if(transactions.some(row=>row.id!==imported.id&&(!row.contaBancariaId||row.contaBancariaId===account.id)&&
    linkedBankIds(row).some(key=>keys.includes(key)||references.includes(key)))){
    return {error:"Esta referência já está associada a outro registro. Confira os extratos."};
  }
  const direct=keys.some(key=>importedKeys.includes(key));
  if(!direct){
    const name=counterparty(bank.name);
    const sameBank=rows.filter(row=>statementAmount(row)===statementAmount(bank)&&counterparty(row.name)===name);
    const sameImport=transactions.filter(row=>row.contaBancariaId===account.id&&movementAmount(row)===statementAmount(bank)&&counterparty(row.contraparteNome)===name);
    if(!name.includes(" ")||counterparty(imported.contraparteNome)!==name||sameBank.length!==1||
      sameImport.length!==1||!originalConfirms(statement,account,imported,name)){
      return {error:"O extrato original e a contraparte precisam identificar um único registro neste valor e data."};
    }
  }
  const proof={references,confirmedAt:now,confirmedBy:actor.id,evidence:direct?"shared-reference":"inter-receipt-and-original"};
  return {match:publicMatch,proof, data:{...data,transacoes:transactions.map(row=>row===imported?
    {...row,metadadosImportacao:{...row.metadadosImportacao,interMatch:proof}}:row)}};
}
