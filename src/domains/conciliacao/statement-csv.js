import {csvRecords,decodeCsvText} from '../../lib/csv.js';
import {validBankDate} from './import-preview.js';

const plain=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
// Cabeçalho sem "(R$)", espaços e pontuação: "Débito / Crédito (R$)" vira DEBITOCREDITO.
const headerKey=name=>name.replace(/\(.*?\)|R\$|[^A-Z]/g,'');
const CREDIT_DEBIT=/DEB(ITO)?CRED(ITO)?|CRED(ITO)?DEB(ITO)?/;
const BALANCE=/^(SALDO( (ANTERIOR|INICIAL|FINAL|PARCIAL|DO DIA|TOTAL|DISPONIVEL|BLOQUEADO|APLIC|EM (CONTA|\d)).*)?|S A L D O)$/;
const UNDATED_TOTAL=/^(SALDO|S A L D O|TOTAL)\b/;

export function statementColumns(fields){
 const names=fields.map(plain),keys=names.map(headerKey);
 const isDate=index=>names[index].includes('DATA')||/\bDT/.test(names[index]);
 const isSide=index=>/CREDITO|DEBITO|ENTRADA|SAIDA/.test(names[index])||CREDIT_DEBIT.test(keys[index]);
 const isKind=index=>names[index].startsWith('TIPO');
 const isDirection=index=>/^(DC|CD|NATUREZA.*)$/.test(keys[index])||CREDIT_DEBIT.test(keys[index]);
 const all=test=>names.flatMap((_,index)=>!isDate(index)&&!names[index].includes('SALDO')&&test(index)?[index]:[]);
 const amounts=all(index=>/VALOR|MONTANTE/.test(names[index])&&!isSide(index)&&!isKind(index));
 const side=pattern=>all(index=>pattern.test(names[index])&&!isDirection(index)&&!isKind(index))[0]??-1;
 const columns={
  date:names.findIndex((_,index)=>isDate(index)),
  // Bruto e líquido lado a lado não dizem qual é o movimento: sem uma coluna "Valor", não escolhe.
  amount:amounts.find(index=>keys[index]==='VALOR')??(amounts.length===1?amounts[0]:-1),
  direction:all(isDirection)[0]??-1,kind:all(isKind)[0]??-1,
  credit:side(/CREDITO|ENTRADA/),debit:side(/DEBITO|SAIDA/),
  descriptions:all(index=>/HISTORICO|DESCRI|LANCAMENTO|MEMO|DETALHE/.test(names[index])
   &&!amounts.includes(index)&&!isSide(index)&&!isDirection(index)&&!isKind(index)),
  width:names.length,
 };
 // Uma só coluna "Crédito/Débito", sem outra de valor, traz o próprio valor com sinal.
 if(columns.amount<0&&!amounts.length&&columns.credit<0&&columns.debit<0&&columns.direction>=0&&CREDIT_DEBIT.test(keys[columns.direction])){
  columns.amount=columns.direction;columns.direction=-1;
 }
 return columns.date>=0&&columns.descriptions.length&&(columns.amount>=0||columns.credit>=0||columns.debit>=0)
  &&(columns.amount>=0||!amounts.length)?columns:null;
}

function statementDate(text){
 let match=/^(\d{2})[/-](\d{2})[/-](\d{4})(?!\d)/.exec(text)||/^(\d{2})\/(\d{2})\/(\d{2})(?!\d)/.exec(text);
 if(match)return `${match[3].padStart(4,'20')}-${match[2]}-${match[1]}`;
 match=/^(\d{4}-\d{2}-\d{2})(?!\d)/.exec(text);
 return match?match[1]:'';
}

// Vazio ou só um traço devolve null e formato desconhecido devolve NaN: a prévia bloqueia o lote
// em vez de gravar um valor adivinhado. Centavos podem vir em vírgula (1.234,56) ou
// em ponto (1234.56 e 1,234.56). Ponto com três casas é milhar brasileiro.
function statementAmount(text){
 const compact=plain(text).replace(/R\$|\s/g,'').replace(/\u2212/g,'-');
 if(!compact||/^-+$/.test(compact))return null;
 const match=/^(\()?([+-])?(\d[\d.,]*)([+-])?(\))?([CD])?$/.exec(compact);
 if(!match||Boolean(match[1])!==Boolean(match[5])||(match[2]&&match[4]))return NaN;
 const digits=match[3];
 let amount=NaN;
 if(/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(digits))amount=Number(digits.replace(/\./g,'').replace(',','.'));
 else if(/^(\d+|\d{1,3}(,\d{3})+)\.\d{1,2}$/.test(digits))amount=Number(digits.replace(/,/g,''));
 return match[1]||match[2]==='-'||match[4]==='-'||match[6]==='D'?-amount:amount;
}

function amountSide(text){
 const value=plain(text),word=value.replace(/[^A-Z]/g,'');
 if(/^(D|DEB|DEBITOS?|SAIDAS?)$/.test(word)||value==='-')return 'D';
 return /^(C|CRED|CREDITOS?|ENTRADAS?)$/.test(word)||value==='+'?'C':'';
}

function rowAmount(columns,cell){
 if(columns.amount<0){
  const credit=columns.credit<0?null:statementAmount(cell(columns.credit));
  const debit=columns.debit<0?null:statementAmount(cell(columns.debit));
  return credit===null&&debit===null?NaN:(credit??0)-Math.abs(debit??0);
 }
 const amount=statementAmount(cell(columns.amount))??NaN;
 const side=amountSide(cell(columns.direction>=0?columns.direction:columns.kind));
 if(side==='D')return -Math.abs(amount);
 // Coluna D/C com texto desconhecido e valor sem sinal: não dá para saber se é saída.
 return columns.direction>=0&&!side&&amount>0?NaN:amount;
}

// Sinais de que o separador ou uma aspa aberta partiu o registro: célula além do
// cabeçalho, "-1,50" sem aspas num CSV com vírgula, ou outra linha dentro do campo.
function brokenRecord(fields,columns,delimiter){
 if(delimiter===','?fields.length>columns.width:fields.slice(columns.width).some(value=>value.trim()))return true;
 if(fields.some(value=>/[\r\n]\s*"?\d{2,4}[/-]\d{2}/.test(value)))return true;
 return delimiter===','&&[columns.amount,columns.credit,columns.debit].some(index=>index>=0
  &&/^[-+(R$\s]*\d+$/.test(String(fields[index]??'').trim())&&/^\d{2}\)?$/.test(String(fields[index+1]??'')));
}

// O separador certo é o que revela o cabeçalho; o preâmbulo do banco pode conter os dois.
function statementTable(text){
 let failure='';
 for(const delimiter of [';',',']){
  try{
   const records=csvRecords(text,{delimiter,looseQuotes:true});
   for(const [index,record] of records.slice(0,15).entries()){
    const columns=statementColumns(record.fields);
    if(columns)return {columns,delimiter,records:records.slice(index+1)};
   }
  }catch(error){failure=error.message;}
 }
 return {failure:failure||'Não reconheci as colunas do CSV. O cabeçalho precisa ter data, descrição e valor. Se preferir, use o OFX do seu banco.'};
}

/** Transforma as linhas abaixo do cabeçalho em movimentos. `ignored` reúne linhas de saldo e total, que não são movimentos. */
export function interpretStatement(columns,records){
 const rows=[],ignored=[];
 for(const {fields,line,broken} of records){
  const cell=index=>String(fields[index]??'').trim();
  const descricao=[...new Set(columns.descriptions.map(cell).filter(Boolean))].join(' - ');
  const row={
   data:statementDate(cell(columns.date)),descricao,valor:broken?NaN:rowAmount(columns,cell),
   valorOriginal:(columns.amount>=0?[columns.amount]:[columns.credit,columns.debit]).map(cell).filter(Boolean).join(' / '),
   fitid:'',linha:line,
  };
  const first=plain(fields.find(value=>value.trim()));
  if(BALANCE.test(plain(columns.descriptions.map(cell).find(Boolean)))||(!validBankDate(row.data)&&UNDATED_TOTAL.test(first)))ignored.push(row);
  else rows.push(row);
 }
 return {rows,ignored};
}

/** Lê o extrato em CSV. */
export function readStatementCsv(bytes){
 const text=decodeCsvText(bytes),{columns,delimiter,records,failure}=statementTable(text);
 if(!columns)return {ok:false,reason:failure};
 return {ok:true,text,...interpretStatement(columns,records.map(record=>({...record,broken:brokenRecord(record.fields,columns,delimiter)})))};
}
