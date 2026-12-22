import {expect,it} from 'vitest';
import {previewBankImport,validBankDate} from './import-preview.js';
import {applyBankTransactionCommand,BANK_TRANSACTION_COMMAND} from './transaction-commands.js';
const transaction={id:'new',data:'2026-10-30',descricao:'PIX',valor:-100,chave:'key'};
const prepared={statement:{id:'s',arquivo:'bank.ofx'},transactions:[transaction,{...transaction,id:'repeated'},{...transaction,id:'other',chave:'other'}]};
it('prévia usa a deduplicação do comando, sem alterar os dados',()=>{
 const data={transacoes:[{...transaction,id:'stored'}]};
 const plan=previewBankImport(data,prepared);
 expect(plan.error).toBe('');expect(plan.imported).toBe(1);expect(plan.duplicates).toBe(2);
 expect(data.transacoes).toHaveLength(1);
});
it('avisa quando o mesmo período já entrou em outro formato, sem bloquear movimentos distintos',()=>{
 const stored={...transaction,id:'ofx',fitid:'F1',chave:'fit:F1',contaBancariaId:'a'};
 const csv={...transaction,descricao:'Outro texto',chave:'h:csv',contaBancariaId:'a'};
 const plan=(row,saved=stored)=>previewBankImport({transacoes:[saved]},{statement:{...prepared.statement,contaBancariaId:row.contaBancariaId},transactions:[row]});
 expect(plan(csv)).toMatchObject({error:'',imported:1,similar:1});
 expect(plan({...csv,contaBancariaId:'b'}).similar).toBe(0);
 expect(plan({...csv,valor:-100.01}).similar).toBe(0);
 expect(plan({...stored,id:'n',fitid:'F2',chave:'fit:F2'}).similar).toBe(0);
 expect(plan(csv,{...stored,status:'cancelado'}).similar).toBe(0);
});
it('linha inválida bloqueia o lote e identifica datas impossíveis',()=>{
 expect(validBankDate('2026-02-31')).toBe(false);expect(validBankDate('2028-02-29')).toBe(true);
 expect(previewBankImport({}, {...prepared,invalid:[{linha:5}]}).error).toMatch(/1 linha/);
 const result=applyBankTransactionCommand({}, {type:BANK_TRANSACTION_COMMAND.BANK_TRANSACTIONS_IMPORTED,actorId:'fin',payload:{...prepared,transactions:[{...transaction,data:'2026-02-31'}]}});
 expect(result.ok).toBe(false);
});
it('uma importação concorrente é ignorada de novo pelo servidor',()=>{
 const command={type:BANK_TRANSACTION_COMMAND.BANK_TRANSACTIONS_IMPORTED,actorId:'fin',payload:prepared};
 const first=applyBankTransactionCommand({},command);
 const repeated=applyBankTransactionCommand(first.data,{...command,payload:{statement:{...prepared.statement,id:'s2'},transactions:prepared.transactions.map(row=>({...row,id:row.id+'2'}))}});
 expect(repeated.summary.imported).toBe(0);expect(repeated.data.transacoes).toHaveLength(2);
});

const fitidMovement={...transaction,fitid:'bank-original',chave:'fit:bank-original',contaBancariaId:'a'};
const ofx=(row,id='s2')=>({statement:{...prepared.statement,id,contaBancariaId:row.contaBancariaId},transactions:[row]});
const importOfx=(data,payload)=>applyBankTransactionCommand(data,{
 type:BANK_TRANSACTION_COMMAND.BANK_TRANSACTIONS_IMPORTED,actorId:'fin',payload,
});

it('preserva transações de contas distintas com o mesmo identificador bancário e reusa cada uma na sobreposição',()=>{
 const first=importOfx({},ofx(fitidMovement,'s1'));
 const other={...fitidMovement,id:'other-account',contaBancariaId:'b'};
 const plan=previewBankImport(first.data,ofx(other));
 expect(plan.rows[0].duplicate).toBe(false);
 expect(plan.imported).toBe(1);
 const second=importOfx(first.data,ofx(other));
 expect(second.data.transacoes.map(row=>[row.contaBancariaId,row.valor])).toEqual([['a',-100],['b',-100]]);
 for(const row of [fitidMovement,other]){
  const overlap=ofx({...row,id:'overlap-'+row.id},'periodo-sobreposto');
  expect(previewBankImport(second.data,overlap).rows[0].duplicate).toBe(true);
  const repeated=importOfx(second.data,overlap);
  expect(repeated.summary).toEqual({imported:0,duplicates:1});
  expect(repeated.data).toBe(second.data);
 }
});

it.each([{data:'2026-10-31'},{valor:100},{valor:-100.01},{contaBancariaId:''}])(
 'bloqueia referência OFX sem conta comprovada ou com data/valor conflitantes: %j',difference=>{
  const first=importOfx({},ofx(fitidMovement,'s1'));
  const payload=ofx({...fitidMovement,id:'conflict',...difference});
  expect(previewBankImport(first.data,payload).error).toMatch(/identificador bancário/i);
  expect(importOfx(first.data,payload)).toMatchObject({ok:false,reason:expect.stringMatching(/identificador bancário/i)});
  expect(first.data.transacoes).toHaveLength(1);
 });

it('preserva dois movimentos legítimos da mesma conta com data, valor e descrição iguais e FITIDs distintos',()=>{
 const payload=ofx(fitidMovement);
 payload.transactions.push({...fitidMovement,id:'other',fitid:'bank-second',chave:'fit:bank-second'});
 expect(importOfx({},payload).summary).toEqual({imported:2,duplicates:0});
});

it('reaproveita um OFX sem conta quando os bytes preservados comprovam a repetição do original',()=>{
 const movement={...fitidMovement,contaBancariaId:''};
 const originalFile={size:1,dataUrl:'data:application/octet-stream;base64,YQ=='};
 const payload=ofx(movement,'s1');
 payload.statement.originalFile=originalFile;
 const first=importOfx({},payload);
 const repeat=ofx({...movement,id:'reimported'});
 repeat.statement.originalFile={...originalFile};
 expect(importOfx(first.data,repeat)).toMatchObject({ok:true,summary:{imported:0,duplicates:1}});
});

it('bloqueia o mesmo original em outra conta mesmo com nome e hash de importação diferentes',()=>{
 const originalFile={size:1,dataUrl:'data:application/octet-stream;base64,YQ=='};
 const first=ofx(fitidMovement,'s1');
 Object.assign(first.statement,{originalFile,hashArquivo:'first-hash'});
 const {data}=importOfx({},first);
 const moved=ofx({...fitidMovement,id:'reimported',contaBancariaId:'b'});
 Object.assign(moved.statement,{originalFile,arquivo:'renamed.ofx',hashArquivo:'other-hash'});
 expect(previewBankImport(data,moved).error).toMatch(/outra conta/i);
 expect(importOfx(data,moved)).toMatchObject({ok:false,reason:expect.stringMatching(/outra conta/i)});
 expect(data.transacoes).toHaveLength(1);
});

it('reaproveita o mesmo CSV pelo original e bloqueia uma sobreposição sem identificador verificável',()=>{
 const movement={...transaction,chave:'h:2026-10-30|-100.00|pix',contaBancariaId:'a'};
 const csv=ofx(movement,'csv1');
 Object.assign(csv.statement,{arquivo:'bank.csv',originalFile:{size:1,dataUrl:'data:application/octet-stream;base64,YQ=='}});
 const first=importOfx({},csv);
 const repeat={statement:{...csv.statement,id:'csv2',arquivo:'renamed.csv'},transactions:[{...movement,id:'reimported'}]};
 expect(importOfx(first.data,repeat)).toMatchObject({ok:true,summary:{imported:0,duplicates:1}});
 const overlap={...repeat,statement:{...repeat.statement,originalFile:{size:1,dataUrl:'data:application/octet-stream;base64,Yg=='}}};
 expect(previewBankImport(first.data,overlap).error).toMatch(/linhas semelhantes sem identificador bancário/i);
 expect(importOfx(first.data,overlap).ok).toBe(false);
 expect(first.data.transacoes).toEqual([expect.objectContaining({id:'new',valor:-100})]);
 expect(importOfx({}, {...csv,transactions:[movement,{...movement,id:'second'}]}).ok).toBe(false);
});
