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
});
