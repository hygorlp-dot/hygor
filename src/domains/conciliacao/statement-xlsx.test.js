import {expect,it} from 'vitest';
import {readStatementRows} from './statement-xlsx.js';

const header = ['Data','Histórico','Valor'];
const amount = value => readStatementRows([header,['10/12/2026','Teste',value]])[0].valor;

it.each([
  [-1234.56,-1234.56], [1500,1500], [0.1+0.2,0.3], [-0.5,-0.5],
  ['1.234,56',1234.56], ['-1.234,56',-1234.56], ['(1.234,56)',-1234.56], ['R$ 1.234,56',1234.56],
  ['1234.56',1234.56], ['-1234.5',-1234.5], ['1,234.56',1234.56], ['(1,234.56)',-1234.56],
  ['1.234',1234], ['1.234.567',1234567], ['1500',1500], ['',0],
])('lê o valor %j como %d',(value,expected)=>expect(amount(value)).toBe(expected));

it('usa a data gravada na célula, em qualquer fuso',()=>{
  const read = value => readStatementRows([header,[value,'Teste',1]])[0].data;
  expect(read(new Date('2026-12-10T00:00:00Z'))).toBe('2026-12-10');
  expect(read(new Date('2026-12-31T23:59:59Z'))).toBe('2026-12-31');
  expect(read(new Date(NaN))).toBe('');
  expect([read('10/12/2026'),read('2026-12-10'),read('sem data')]).toEqual(['2026-12-10','2026-12-10','']);
});

it('subtrai o débito do crédito, pula linhas vazias e informa a linha do arquivo',()=>{
  expect(readStatementRows([['Banco teste'],['Data','Descrição','Crédito','Débito'],
    ['10/12/2026','Entrada',250.75,''],['','','',''],['11/12/2026','Saída','',99.9]])).toMatchObject([
    {descricao:'Entrada',valor:250.75,linha:3},{descricao:'Saída',valor:-99.9,linha:5},
  ]);
});

it('recusa planilha sem as colunas do extrato',()=>expect(readStatementRows([['Nome','Total'],['A',1]])).toBeNull());
