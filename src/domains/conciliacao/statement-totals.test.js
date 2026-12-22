import {expect,it} from 'vitest';
import {parseOFX} from './calculations.js';
import {statementTotals} from './import-preview.js';
import {readStatementCsv} from './statement-csv.js';
import {readStatementSheet} from './statement-xlsx.js';

const read=(...lines)=>readStatementCsv(new TextEncoder().encode(['Data;Histórico;Valor;Saldo',...lines].join('\n'))).balance;

it('soma entradas e saídas em centavos',()=>{
 expect(statementTotals([{valor:0.1},{valor:0.2},{valor:-1234.56}]))
  .toEqual({creditCents:30,creditCount:2,debitCents:-123456,debitCount:1,netCents:-123426});
 expect(statementTotals([])).toMatchObject({creditCents:0,debitCents:0,netCents:0});
});

it('confere o saldo em ordem crescente e decrescente',()=>{
 const ascending=['01/12/2026;A;-10,10;89,90','02/12/2026;B;20,20;110,10','03/12/2026;C;-0,10;110,00'];
 expect(read(...ascending)).toEqual({matches:true,finalCents:11000,complete:false});
 expect(read(...[...ascending].reverse())).toEqual({matches:true,finalCents:11000,complete:false});
 expect(read('01/12/2026;SALDO ANTERIOR;;100,00',...ascending)).toEqual({matches:true,finalCents:11000,complete:true});
 expect(read(...[...ascending].reverse(),'01/12/2026;SALDO ANTERIOR;;100,00')).toEqual({matches:true,finalCents:11000,complete:true});
});

it('acusa a saída que entrou como entrada',()=>{
 expect(read('01/12/2026;A;10,00;110,00','02/12/2026;Pago;30,00;80,00','03/12/2026;C;5,00;85,00')).toEqual({matches:false,line:3});
 expect(read('01/12/2026;SALDO ANTERIOR;;100,00','01/12/2026;Pago;30,00;70,00')).toEqual({matches:false,line:3});
});

it('acusa a entrada invertida por uma coluna D/C que era do saldo',()=>{
 const sheet=readStatementSheet([['Data','Histórico','Valor','Saldo','D/C'],
  ['01/12/2026','Pix recebido',500,-300,'D'],['02/12/2026','Pix recebido',100,-200,'D']]);
 expect(sheet.rows.map(row=>row.valor)).toEqual([-500,-100]);
 expect(sheet.balance).toMatchObject({matches:false});
});

it('não conclui sem saldo em todas as linhas ou com duas colunas de saldo',()=>{
 expect(read('01/12/2026;A;10,00;','02/12/2026;B;5,00;15,00')).toBeNull();
 expect(read('01/12/2026;A;10,00;10,00')).toBeNull();
 expect(readStatementSheet([['Data','Histórico','Valor','Saldo','Saldo bloqueado'],['01/12/2026','A',1,1,0],['02/12/2026','B',1,2,0]]).balance).toBeNull();
});

it('lê o saldo informado no OFX',()=>{
 const ledger=amount=>`<LEDGERBAL><BALAMT>${amount}<DTASOF>20261210</LEDGERBAL>`;
 expect(parseOFX(ledger('-1234.56')).saldo).toEqual({finalCents:-123456,data:'2026-12-10'});
 expect(parseOFX(ledger('')).saldo).toBeNull();
 expect(parseOFX(ledger('1.00')+ledger('2.00')).saldo).toBeNull();
 expect(parseOFX('').saldo).toBeNull();
 const movement=amount=>`<STMTTRN><DTPOSTED>20261210<TRNAMT>${amount}<MEMO>A</STMTTRN>`;
 expect(parseOFX(movement('5.00')+movement('-1.234,56')+movement('')+movement('0'))).toMatchObject({ilegiveis:2,trans:[{valor:5}]});
});

it('usa a data para não confirmar saída lida como entrada',()=>{
 expect(read('01/12/2026;Tarifa;100,00;900,00','02/12/2026;Tarifa;100,00;800,00')).toEqual({matches:false,line:3});
 expect(read('02/12/2026;Pago;30,00;80,00','01/12/2026;A;10,00;110,00')).toEqual({matches:false,line:2});
 expect(read('01/12/2026;Tarifa;100,00;900,00','01/12/2026;Tarifa;100,00;800,00')).toBeNull();
});

it('mostra o saldo da data mais nova, mesmo fora de ordem no dia',()=>{
 expect(read('02/12/2026;A;100,00;100,00','01/12/2026;B;-100,00;0,00')).toMatchObject({matches:true,finalCents:10000});
 expect(read('01/12/2026;A;-10,00;90,00','02/12/2026;B;-20,00;100,00','02/12/2026;C;30,00;120,00')).toMatchObject({matches:true,finalCents:10000});
});

it('não confirma conta devedora sem sinal no arquivo',()=>{
 expect(read('01/12/2026;Tarifa;100,00;300,00','02/12/2026;Tarifa;50,00;350,00','03/12/2026;Tarifa;10,00;360,00')).toBeNull();
 expect(readStatementSheet([['Data','Histórico','Valor','Saldo','D/C'],['01/12/2026','Pix recebido',100,300,'D'],
  ['02/12/2026','Pix recebido',50,250,'D'],['03/12/2026','Pix recebido',10,240,'D']]).balance).toBeNull();
 expect(readStatementSheet([['Data','Histórico','Valor','Saldo','Tipo'],['01/12/2026','Pix recebido',100,300,'D'],
  ['02/12/2026','Pix recebido',50,250,'D']]).balance).toBeNull();
});

it('não estranha saldo do dia repetido e escolhe a abertura mais antiga da conta',()=>{
 expect(read('01/12/2026;A;-10,00;70,00','01/12/2026;B;-20,00;70,00','02/12/2026;C;5,00;75,00')).toBeNull();
 expect(read('02/12/2026;B;5,00;95,00','02/12/2026;SALDO ANTERIOR;;90,00','01/12/2026;A;-10,00;90,00','01/12/2026;SALDO ANTERIOR;;100,00'))
  .toEqual({matches:true,finalCents:9500,complete:true});
 expect(read('01/12/2026;SALDO INICIAL APLICACAO;;999,00','01/12/2026;SALDO ANTERIOR;;100,00','01/12/2026;A;-10,00;90,00'))
  .toEqual({matches:true,finalCents:9000,complete:true});
 expect(read('01/12/2026;A;-10,00;90,00','02/12/2026;SALDO ANTERIOR;;90,00','02/12/2026;B;-20,00;70,00'))
  .toEqual({matches:true,finalCents:7000,complete:false});
});

it.each(['D/C','Tipo'])('não confirma quando a coluna %s do saldo contraria o texto do valor',title=>{
 const check=(...rows)=>readStatementSheet([['Data','Histórico','Valor','Saldo',title],...rows.map((row,index)=>[`0${index+1}/12/2026`,'Pix',...row,'D'])]).balance;
 expect(check(['-50,00','400,00'],['100,00','300,00'],['50,00','250,00'])).toBeNull();
 expect(check(['+100,00','300,00'],['+50,00','250,00'])).toBeNull();
});
