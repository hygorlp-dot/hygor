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

it.each(['Inf.','Operação','Entrada/Saída','','Valor'])('reconhece a coluna D/C com o título %j pelo conteúdo',title=>{
  expect(readStatementRows([['Data','Histórico','Valor R$',title],
    ['10/12/2026','Pix enviado','1.234,56','D'],['10/12/2026','Pix recebido',10,'C']]).map(row => row.valor)).toEqual([-1234.56,10]);
});

it('não confunde outras colunas com D/C',()=>{
  expect(readStatementRows([['Data','Histórico','Valor','Conciliado','Documento'],
    ['10/12/2026','A',10.5,'S','-'],['10/12/2026','B',-20,'S','-']]).map(row => row.valor)).toEqual([10.5,-20]);
  const signed = (title,...cells) => readStatementRows([['Data','Histórico','Valor',title],
    ['10/12/2026','Recebido',500,cells[0]],['10/12/2026','Pago',-20,cells[1]]]).map(row => row.valor);
  for (const [title,...cells] of [['Saldo','2.000,00D','2.020,00D'],['Documento','123-D','124-D'],['Categoria','D','D'],
    ['Cartão','Débito',''],['Conta','C','C']]) expect(signed(title,...cells)).toEqual([500,-20]);
});

it('não inverte a entrada pela coluna Saldo negativa',()=>{
  const read = (...values) => readStatementRows([['Data','Histórico','Valor','Saldo'],...values.map(([value,balance]) =>
    ['10/12/2026','Pix',value,balance])]).map(row => row.valor);
  expect(read(['500,00C','2.000,00D'],['80,00D','2.080,00D'])).toEqual([500,-80]);
  expect(read(['500,00','300,00 D'],['100,00','200,00 D'])).toEqual([500,100]);
  expect(read([500,'D'],[100,'C'])).toEqual([500,100]);
});

it('bloqueia quando só há indício de débito em coluna desconhecida',()=>{
  expect(readStatementRows([['Data','Histórico','Valor','Cartão'],['10/12/2026','Compra',50,'Débito'],
    ['10/12/2026','Pix recebido',10,'']]).map(row => row.valor)).toEqual([NaN,10]);
});

it('reconhece a coluna D/C mesmo com marcação diferente nas linhas de saldo e total',()=>{
  expect(readStatementRows([['Data','Histórico','Valor','Inf.'],['01/12/2026','SALDO ANTERIOR',900,'*'],
    ['10/12/2026','Pix enviado',500,'D'],['10/12/2026','Pix recebido',20,'C'],['Total','Total','Total','Total']])
    .map(row => row.valor)).toEqual([-500,20]);
});

it('bloqueia saída sem sinal indicada só pelo tipo',()=>{
  expect(readStatementRows([['Data','Histórico','Valor','Tipo'],['10/12/2026','A',10,'Pix enviado'],
    ['10/12/2026','B',-20,'Pix enviado'],['10/12/2026','C',30,'Pix recebido']]).map(row => row.valor)).toEqual([NaN,-20,30]);
});

it('não dobra o valor da coluna única Entradas/Saídas',()=>{
  expect(readStatementRows([['Data','Histórico','Entradas/Saídas'],['10/12/2026','A',-100.5],['10/12/2026','B',30]])
    .map(row => row.valor)).toEqual([-100.5,30]);
});

it('ignora rótulos de saldo e total, sem descartar pagamento parecido',()=>{
  const labels = ['SALDO ANTERIOR','SALDO DIA','SALDO ATUAL','SALDO BLOQ.ANTERIOR','SALDO INVEST FACIL','SALDO CONTA CORRENTE',
    'SALDO TOTAL DISPONÍVEL DIA','SALDO EM 30/11/2026','SDO CTA/APL AUTOMATICAS','S A L D O','SALDO FINAL DO PERÍODO','SALDO DISPONÍVEL PARA SAQUE','SALDO BLOQUEADO JUDICIAL','SALDO NA DATA','SALDO C/C','SALDO FINAL 12/2026','TOTAL DO DIA','Total de saídas'];
  const result = readStatementSheet([header,...labels.map(label => ['10/12/2026',label,500]),
    ['10/12/2026','SALDO TOTAL NF 123 FORNECEDOR',-80],['10/12/2026','Saldo conta 4455',-80],['10/12/2026','TOTAL EXPRESS LOGISTICA',-90]]);
  expect(result.ignored.map(row => row.descricao)).toEqual(labels);
  expect(result.rows.map(row => row.valor)).toEqual([NaN,NaN,-90]);
});
