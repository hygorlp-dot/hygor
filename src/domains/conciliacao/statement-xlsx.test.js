import {expect,it} from 'vitest';
import {readStatementSheet} from './statement-xlsx.js';

const readStatementRows = rows => readStatementSheet(rows).rows;

const header = ['Data','Histórico','Valor'];
const amount = value => readStatementRows([header,['10/12/2026','Teste',value]])[0].valor;

it.each([
  [-1234.56,-1234.56], [1500,1500], [0.1+0.2,0.3], [-0.5,-0.5],
  ['1.234,56',1234.56], ['-1.234,56',-1234.56], ['(1.234,56)',-1234.56], ['R$ 1.234,56',1234.56],
  ['1234.56',1234.56], ['-1234.5',-1234.5], ['1,234.56',1234.56], ['(1,234.56)',-1234.56],
  ['1.234,56 D',-1234.56], ['1.234,56 C',1234.56], ['R$ (1.234,56)',-1234.56], ['\u22121.234,56',-1234.56], ['1.234,56-',-1234.56],
  ['1.234',1234], ['1.234.567',1234567], ['1500',1500],
])('lê o valor %j como %d',(value,expected)=>expect(amount(value)).toBe(expected));

it.each(['','-','1,234','abc','-.50','1.23.4'])('não adivinha o valor %j',value=>expect(amount(value)).toBeNaN());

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

it('recusa planilha sem as colunas do extrato',()=>{
  expect(readStatementSheet([['Nome','Total'],['A',1]])).toMatchObject({ok:false,reason:expect.stringContaining('colunas')});
});

it('separa linhas de saldo e trata o traço como célula vazia',()=>{
  const result = readStatementSheet([['Data','Histórico','Crédito','Débito'],
    ['10/12/2026','SALDO ANTERIOR',5000,''],['10/12/2026','Entrada',10.5,'-'],['10/12/2026','Saída','-',20.25]]);
  expect(result.rows.map(row => row.valor)).toEqual([10.5,-20.25]);
  expect(result.ignored).toMatchObject([{descricao:'SALDO ANTERIOR',linha:2}]);
});

it('não usa a coluna de data como descrição nem como valor',()=>{
  expect(readStatementRows([['Data Lançamento','Data Valor','Histórico','Valor'],
    [new Date('2026-12-10T00:00:00Z'),new Date('2026-12-11T00:00:00Z'),'PIX Fornecedor',-10.5]])).toMatchObject([
    {data:'2026-12-10',descricao:'PIX Fornecedor',valor:-10.5},
  ]);
});

it('aplica a coluna D/C ao valor sem sinal e recusa a linha sem indicação',()=>{
  const read = (title,...sides) => readStatementRows([['Data','Histórico','Valor',title],
    ...sides.map(side => ['10/12/2026','Teste',50.25,side])]).map(row => row.valor);
  expect(read('D/C','D','C','')).toEqual([-50.25,50.25,NaN]);
  expect(read('Débito / Crédito','Débito','Crédito')).toEqual([-50.25,50.25]);
  expect(read('Tipo','Débito','Pix')).toEqual([-50.25,50.25]);
});

it('lê a coluna única de crédito e débito com o próprio sinal',()=>{
  expect(readStatementRows([['Data','Histórico','Crédito/Débito'],['10/12/2026','A',30.1],['10/12/2026','B',-20.2]])
    .map(row => row.valor)).toEqual([30.1,-20.2]);
});
