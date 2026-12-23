import {csvRecords,decodeCsvText} from '../../lib/csv.js';
import {validBankDate} from './import-preview.js';

const plain=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
// Cabeçalho sem "(R$)", espaços e pontuação: "Débito / Crédito (R$)" vira DEBITOCREDITO.
const headerKey=name=>name.replace(/\(.*?\)|R\$|[^A-Z]/g,'');
const CREDIT_DEBIT=/DEB(ITO)?S?CRED(ITO)?|CRED(ITO)?S?DEB(ITO)?/;
// Uma só coluna para os dois lados: "Crédito/Débito", "Entradas/Saídas", "D/C".
const bothSides=(name,key)=>CREDIT_DEBIT.test(key)||(/CREDITO|ENTRADA/.test(name)&&/DEBITO|SAIDA/.test(name));
const BALANCE_WORDS=new Set(`SALDO SDO S A L D O ANTERIOR INICIAL FINAL PARCIAL TOTAL ATUAL DISPONIVEL DISP BLOQUEADO BLOQ LIBERADO
 APLIC APLICACAO APLICACOES APLICADO APL AUT AUTOMATICA AUTOMATICAS AUTOM MAIS INVEST INVESTIMENTO INVESTIMENTOS FACIL CONTA CTA CORRENTE CC
 POUPANCA DIA MES PERIODO DATA PARA SAQUE JUDICIAL NA C DO DA DE EM E ATE`.split(/\s+/));
const PERIOD_TOTAL=/^TOTAL (DO (DIA|MES|PERIODO)|(DE |DAS |DOS )?(ENTRADAS|SAIDAS|CREDITOS|DEBITOS))$/;
const UNDATED_TOTAL=/^(SALDO|S A L D O|TOTAL)\b/;

export function statementColumns(fields){
 const names=fields.map(plain),keys=names.map(headerKey);
 const isDate=index=>names[index].includes('DATA')||/\bDT/.test(names[index]);
 const isSide=index=>/CREDITO|DEBITO|ENTRADA|SAIDA/.test(names[index])||bothSides(names[index],keys[index]);
 const isKind=index=>names[index].startsWith('TIPO');
 const isDirection=index=>/^(DC|CD|ES|SINAL|NATUREZA.*)$/.test(keys[index])||bothSides(names[index],keys[index]);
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
  balances:names.flatMap((name,index)=>/SALDO|SDO/.test(name)?[index]:[]),width:names.length,
 };
 // Uma só coluna "Crédito/Débito", sem outra de valor, traz o próprio valor com sinal.
 if(columns.amount<0&&!amounts.length&&columns.credit<0&&columns.debit<0&&columns.direction>=0&&bothSides(names[columns.direction],keys[columns.direction])){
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
 if(/^(D|DEB|DEBITOS?|S|SAIDAS?)$/.test(word)||value==='-')return 'D';
 return /^(C|CRED|CREDITOS?|E|ENTRADAS?)$/.test(word)||value==='+'?'C':'';
}

const ownSign=text=>/[-+(\u2212]|[CD]$/.test(plain(text));

// O banco pode dar qualquer nome à coluna D/C ("Inf.", "Operação" ou nenhum). O conteúdo só
// vale como indício se nenhum valor do arquivo traz sinal próprio. Com os dois lados presentes,
// a coluna define o sinal; só com débito, pode ser outra coisa (cartão, categoria): fica em dúvida.
function withDirection(columns,movements){
 if(columns.amount<0||columns.direction>=0)return columns;
 const text=(fields,index)=>plain(fields[index]);
 if(movements.some(({fields})=>ownSign(fields[columns.amount])))return columns;
 const width=movements.reduce((max,{fields})=>Math.max(max,fields.length),0);
 let doubt=-1;
 for(let index=0;index<width;index++){
  if(index===columns.date||index===columns.amount||columns.descriptions.includes(index)||columns.balances.includes(index))continue;
  const values=movements.map(({fields})=>text(fields,index)).filter(Boolean);
  if(!values.length||!values.every(value=>/^[A-Z\s()+.-]+$/.test(value)&&!/^[ES]$/.test(value)&&amountSide(value)))continue;
  const sides=new Set(values.map(amountSide));
  if(sides.size===2)return {...columns,direction:index};
  if(sides.has('D')&&index!==columns.kind)doubt=index;
 }
 return {...columns,doubt};
}

// Saldo e total não são movimentos. "Saldo" seguido de outra palavra ou de um número que não
// é data (SALDO NF 12) pode ser um pagamento: a linha fica inválida para alguém conferir.
function balanceLabel(text){
 const label=plain(text);
 if(PERIOD_TOTAL.test(label))return 'balance';
 if(!/^(SALDO|SDO|S A L D O)\b/.test(label))return '';
 const words=label.replace(/\b(\d{2}[/.-]\d{2}([/.-]\d{2,4})?|\d{2}[/.-]\d{4}|DIA \d{1,2})\b/g,' ').split(/[^A-Z0-9]+/);
 return words.every(word=>!word||BALANCE_WORDS.has(word))?'balance':'unknown';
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
 // Coluna D/C com texto desconhecido, ou tipo que indica saída, e valor sem sinal: não dá para saber se é saída.
 if(columns.doubt>=0&&amount>0&&amountSide(cell(columns.doubt))==='D')return NaN;
 if(!side&&amount>0&&(columns.direction>=0||/^(DEBITO|SAIDA|(PIX|TED|DOC|TRANSFERENCIA) ENVIAD)/.test(plain(cell(columns.kind)))))return NaN;
 return amount;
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

const cents=value=>Math.round((value??NaN)*100);
const byDate=(first,second)=>first.data<second.data?-1:first.data>second.data?1:0;

// Prova o sinal e os centavos: saldo anterior + valor = saldo da linha, da data mais antiga para
// a mais nova. No mesmo dia, o banco pode listar nas duas ordens. `signed` diz se o arquivo traz
// sinal próprio: sem ele, uma conta devedora com tudo invertido também fecharia. Devolve null
// quando não dá para concluir.
function checkRunningBalance(rows,opening,signed){
 const lines=rows.map(row=>({line:row.linha,data:row.data,amount:cents(row.valor),balance:cents(row.saldo)}));
 if(!lines.length||lines.some(row=>!row.data||!Number.isFinite(row.amount)||!Number.isFinite(row.balance)))return null;
 const orders=[lines,[...lines].reverse()].map(order=>order.sort(byDate));
 // Saldo igual em movimentos seguidos do mesmo dia é o saldo do dia repetido, não o de cada linha.
 if(orders[0].some((row,index)=>index&&row.data===orders[0][index-1].data&&row.balance===orders[0][index-1].balance))return null;
 const attempts=orders.map(ordered=>{
  const before=index=>index?ordered[index-1].balance:opening;
  return {finalCents:ordered.at(-1).balance,breaks:ordered.filter((row,index)=>before(index)!==null&&before(index)+row.amount!==row.balance)};
 });
 const matching=attempts.filter(attempt=>!attempt.breaks.length);
 if(!matching.length)return {matches:false,line:attempts[attempts[1].breaks.length<attempts[0].breaks.length?1:0].breaks[0].line};
 if(!signed||(lines.length<2&&opening===null)||new Set(matching.map(attempt=>attempt.finalCents)).size>1)return null;
 return {matches:true,finalCents:matching[0].finalCents,complete:opening!==null};
}

// Saldo de abertura mais antigo da conta. Valores diferentes na mesma data não dizem qual vale.
function openingBalance(ignored,rows){
 const start=rows.map(row=>row.data).sort()[0];
 const found=ignored.filter(row=>/ANTERIOR|INICIAL/.test(plain(row.descricao))&&!/APL|INVEST|POUP|BLOQ/.test(plain(row.descricao)))
  .map(row=>({data:row.data,balance:cents(row.saldo??row.valor)})).filter(row=>Number.isFinite(row.balance)&&row.data<=start).sort(byDate);
 const oldest=found.filter(row=>row.data===found[0].data);
 return new Set(oldest.map(row=>row.balance)).size===1?oldest[0].balance:null;
}

/** Transforma as linhas abaixo do cabeçalho em movimentos. `ignored` reúne linhas de saldo e total, que não são movimentos. */
export function interpretStatement(header,records){
 const cellOf=fields=>index=>String(fields[index]??'').trim();
 const kindOf=fields=>{
  const cell=cellOf(fields),label=balanceLabel(header.descriptions.map(cell).find(Boolean));
  return label||(!validBankDate(statementDate(cell(header.date)))&&UNDATED_TOTAL.test(plain(fields.find(value=>value.trim())))?'balance':'');
 };
 const lines=records.map(record=>({...record,kind:kindOf(record.fields)}));
 const columns=withDirection(header,lines.filter(line=>line.kind!=='balance'));
 const rows=[],ignored=[];
 for(const {fields,line,broken,kind} of lines){
  const cell=cellOf(fields);
  const row={
   data:statementDate(cell(columns.date)),descricao:[...new Set(columns.descriptions.map(cell).filter(Boolean))].join(' - '),
   valor:broken||kind==='unknown'?NaN:rowAmount(columns,cell),
   valorOriginal:(columns.amount>=0?[columns.amount]:[columns.credit,columns.debit]).map(cell).filter(Boolean).join(' / '),
   fitid:'',linha:line,
   // Com duas colunas de saldo (disponível, bloqueado) não dá para saber qual acompanha os movimentos.
   saldo:columns.balances.length===1?statementAmount(cell(columns.balances[0])):null,
  };
  if(kind==='balance')ignored.push(row);
  else rows.push(row);
 }
 // A coluna D/C pode ser do saldo: toda saída precisa trazer o sinal no próprio valor.
 const ownDebit=row=>/[-(\u2212]|D$/.test(plain(row.valorOriginal));
 const signed=rows.some(row=>row.saldo<0)||(columns.amount<0?columns.credit>=0&&columns.debit>=0
  :rows.some(row=>ownSign(row.valorOriginal))&&rows.every(row=>!(row.valor<0)||ownDebit(row)));
 return {rows,ignored,balance:checkRunningBalance(rows,openingBalance(ignored,rows),signed)};
}

/** Lê o extrato em CSV. */
export function readStatementCsv(bytes){
 const text=decodeCsvText(bytes),{columns,delimiter,records,failure}=statementTable(text);
 if(!columns)return {ok:false,reason:failure};
 return {ok:true,text,...interpretStatement(columns,records.map(record=>({...record,broken:brokenRecord(record.fields,columns,delimiter)})))};
}
