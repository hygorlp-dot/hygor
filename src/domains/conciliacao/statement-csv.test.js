import {expect,it} from 'vitest';
import {readStatementCsv} from './statement-csv.js';

const utf8=text=>new TextEncoder().encode(text);
// Os textos de teste só usam caracteres cujo código Unicode é igual ao byte no Windows-1252.
const windows1252=text=>Uint8Array.from(text,char=>char.charCodeAt(0));
const values=result=>result.rows.map(row=>[row.data,row.descricao,row.valor]);

it('lê ponto e vírgula, BOM, preâmbulo do banco, aspas e valores brasileiros com a linha do arquivo',()=>{
 const result=readStatementCsv(utf8('\uFEFFExtrato Conta Corrente\r\nConta ;0001\r\n\r\nData Lançamento;Histórico;Descrição;Valor;Saldo\r\n01/12/2026;Pix enviado;"Fornecedor ""A""; filial";-1.234,56;100,00\r\n02/12/2026;Pix recebido;Cliente B;R$ 2.000,00;2.100,00\r\n'));
 expect(result.ok).toBe(true);
 expect(values(result)).toEqual([
  ['2026-12-01','Pix enviado - Fornecedor "A"; filial',-1234.56],
  ['2026-12-02','Pix recebido - Cliente B',2000],
 ]);
 expect(result.rows.map(row=>row.linha)).toEqual([5,6]);
});

it('lê vírgula como separador, com centavos em vírgula entre aspas ou em ponto',()=>{
 const result=readStatementCsv(utf8('Data,Valor,Descrição\n01/12/2026,"-1.234,56",Pix\n2026-12-02,-123.45,Tarifa\n03/12/2026,"1,234.56",Depósito\n'));
 expect(values(result)).toEqual([['2026-12-01','Pix',-1234.56],['2026-12-02','Tarifa',-123.45],['2026-12-03','Depósito',1234.56]]);
});

it('preserva acentos em UTF-8 e Windows-1252',()=>{
 const text='Data;Descrição;Valor\n01/12/2026;Transferência à construção;10,00\n';
 for(const bytes of [utf8(text),windows1252(text)])expect(values(readStatementCsv(bytes))).toEqual([['2026-12-01','Transferência à construção',10]]);
});

it('usa colunas de crédito e débito e o indicador D/C para o sinal',()=>{
 expect(values(readStatementCsv(utf8('Data;Histórico;Crédito (R$);Débito (R$);Saldo (R$)\n01/12/26;Entrada A;100,00;;1\n02/12/26;Saída B;;-50,00;1\n03/12/26;Saída C;;30,00;1')))).toEqual([
  ['2026-12-01','Entrada A',100],['2026-12-02','Saída B',-50],['2026-12-03','Saída C',-30]]);
 expect(values(readStatementCsv(utf8('Data;Histórico;Valor;D/C\n01/12/2026;A;100,00;C\n02/12/2026;B;50,00;D')))).toEqual([
  ['2026-12-01','A',100],['2026-12-02','B',-50]]);
});

it.each([['(1.234,56)',-1234.56],['10,00-',-10],['10,00 D',-10],['10,00 C',10],['- R$ 10,5',-10.5],['1.234',1234],['+7',7],
 ['1,234',NaN],['1.23.4',NaN],['abc',NaN],['1e5',NaN],['',NaN]])('interpreta o valor %s sem adivinhar',(text,expected)=>{
 const [row]=readStatementCsv(utf8(`Data;Descrição;Valor\n01/12/2026;Movimento;${text}`)).rows;
 expect(row.valor).toBe(expected);
 expect(row.valorOriginal).toBe(text);
});

it('invalida a linha cujo valor foi partido pelo próprio separador',()=>{
 const {rows}=readStatementCsv(utf8('Data,Descrição,Valor\n01/12/2026,Pix,-1,50\n02/12/2026,Pix,-3.00\n'));
 expect(rows.map(row=>row.valor)).toEqual([NaN,-3]);
});

it('separa linhas de saldo e total, que não são movimentos, e mantém descrições parecidas',()=>{
 const result=readStatementCsv(utf8('Data;Lançamento;Valor\n01/12/2026;Saldo Anterior;500,00\n02/12/2026;Pix;-10,00\n03/12/2026;Saldo devedor contrato 9;-20,00\n00/00/0000;S A L D O;470,00\n;Total;470,00'));
 expect(result.rows.map(row=>row.descricao)).toEqual(['Pix','Saldo devedor contrato 9']);
 expect(result.ignored.map(row=>row.linha)).toEqual([2,5,6]);
});

it('explica colunas não reconhecidas e aspas sem fechamento',()=>{
 expect(readStatementCsv(utf8('Nome;Cidade\nA;B'))).toMatchObject({ok:false,reason:expect.stringMatching(/colunas/)});
 expect(readStatementCsv(utf8('Data;Descrição;Valor\n01/12/2026;"Pix;10,00'))).toMatchObject({ok:false,reason:expect.stringMatching(/aspas/)});
});

const amounts=text=>readStatementCsv(utf8(text)).rows.map(row=>row.valor);

it.each(['DEB','Débito (-)','D','-','Saída'])('reconhece %s como saída',side=>{
 expect(amounts(`Data;Histórico;Valor;Deb_Cred\n01/12/2026;A;100,00;${side}`)).toEqual([-100]);
});

it('prefere a coluna D/C ao Tipo e não presume entrada quando o indicador é desconhecido',()=>{
 expect(amounts('Data;Tipo;Descrição;Valor;D/C\n01/12/2026;PIX;Forn;100,00;D\n02/12/2026;PIX;Forn;100,00;X\n03/12/2026;PIX;Forn;-100,00;')).toEqual([-100,NaN,-100]);
 expect(amounts('Data;Tipo;Descrição;Valor\n01/12/2026;Pix enviado;Forn;-100,00')).toEqual([-100]);
});

it('lê coluna única de crédito e débito sem dobrar o valor e separa Valor Débito de Valor Crédito',()=>{
 for(const header of ['Crédito / Débito','Débito/Crédito (R$)'])
  expect(amounts(`Data;Histórico;${header}\n01/12/2026;A;-100,00\n02/12/2026;B;50,00`)).toEqual([-100,50]);
 expect(amounts('Data;Histórico;Valor Débito;Valor Crédito\n01/12/2026;A;100,00;\n02/12/2026;B;;50,00')).toEqual([-100,50]);
 expect(readStatementCsv(utf8('Data;Histórico;Valor Bruto;Tarifa;Valor Líquido\n01/12/2026;A;100,00;1,00;99,00')).ok).toBe(false);
});

it.each(['-1,50,','-150,75,','-1,50','-1,50,100,00'])('invalida centavos partidos pela vírgula: %s',tail=>{
 expect(amounts(`Data,Descrição,Valor,Saldo\n01/12/2026,Pix,${tail}`)).toEqual([NaN]);
});

it('invalida o registro que engoliu a linha seguinte por aspas abertas',()=>{
 expect(amounts('Data;Descrição;Valor\n01/12/2026;"Pix A;10,00\n02/12/2026;"Pix B;20,00\n03/12/2026;C;30,00')).toEqual([NaN,30]);
});

it('separa saldos com complemento em outra coluna',()=>{
 const text=['Saldo do dia;Conta corrente','SALDO PARCIAL;','SALDO EM 01/12/2026;','SALDO APLIC AUT MAIS;','Pix;Saldo do dia'].map(label=>`01/12/2026;${label};10,00`).join('\n');
 const result=readStatementCsv(utf8('Data;Histórico;Descrição;Valor\n'+text));
 expect(result.ignored).toHaveLength(4);expect(result.rows).toHaveLength(1);
});
