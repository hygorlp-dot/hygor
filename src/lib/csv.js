// Leitor de CSV em texto, sem dependências. Aceita aspas duplicadas e campos com
// várias linhas; `line` é a linha do arquivo em que o registro começa.
// `looseQuotes` trata como texto a aspa no meio de um campo sem aspas, comum em
// extratos de banco. Sem ela, essa aspa é um erro.
export function csvRecords(text,{delimiter=';',looseQuotes=false}={}){
 const rows=[];let fields=[],field='',quoted=false,line=1,startLine=1;
 for(let index=0;index<text.length;index++){
  const char=text[index];
  if(char==='"'){if(quoted&&text[index+1]==='"'){field+='"';index++;}else if(quoted||field==='')quoted=!quoted;else if(looseQuotes)field+=char;else throw new Error(`Aspas inválidas na linha ${line}.`);}
  else if(char===delimiter&&!quoted){fields.push(field);field='';}
  else if((char==='\n'||char==='\r')&&!quoted){if(char==='\r'&&text[index+1]==='\n')index++;fields.push(field);if(fields.some(cell=>cell.trim()))rows.push({fields,line:startLine});fields=[];field='';line++;startLine=line;}
  else{field+=char;if(char==='\n')line++;}
 }
 if(quoted)throw new Error('Há campo entre aspas sem fechamento no CSV.');
 fields.push(field);if(fields.some(cell=>cell.trim()))rows.push({fields,line:startLine});return rows;
}

// Bancos exportam em UTF-8 (com ou sem BOM) ou em Windows-1252. Um texto acentuado
// em Windows-1252 não é UTF-8 válido, então a falha da leitura estrita decide.
export function decodeCsvText(bytes){
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch{return new TextDecoder('windows-1252').decode(bytes);}
}
