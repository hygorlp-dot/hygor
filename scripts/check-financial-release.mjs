import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {reconciliationCategories} from '../src/domains/conciliacao/categories.js';
import {suggestRentalCollections} from '../src/domains/conciliacao/rental-collection.js';
import {rentalOperatingRows} from '../src/domains/financeiro/operating-positions.js';
import {applyReconciliationCommand} from '../server/reconciliation-command.js';
import {createInterDailyHandler} from '../api/inter-daily.js';
import {INTER_MRC_ACTIONS} from '../server/inter-mrc-actions.js';

const source=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const {duePeriodRange}=await import('../src/domains/financeiro/dates.js');
assert.deepEqual(duePeriodRange('2026-12-04','semester'),{start:'2026-07-01',end:'2026-12-31'});
const routes=await source('api/data.js');
const screen=await source('src/features/conciliacao/ConciliacaoView.jsx');
for(const action of ['inter-mrc-read','inter-mrc-sync','inter-mrc-match','inter-mrc-import-one']){
  assert.ok(INTER_MRC_ACTIONS.has(action),'Rota bancária ausente: '+action);
}
assert.ok(routes.includes('INTER_MRC_ACTIONS.has(action)'),'api/data.js deve encaminhar as rotas do Inter.');
for(const action of ['Conciliar pelo Inter','DreReconciliationMirror','Vincular fatura de locação','LINK_RENTAL_COLLECTION']){
  assert.ok(screen.includes(action),'Ação da Conciliação ausente: '+action);
}
const config=JSON.parse(await source('vercel.json'));
assert.ok(config.buildCommand.includes('npm run acesso-publico:migrate'),'Publicação deve executar a migration 019 e verificar o fechamento do acesso público.');
assert.deepEqual(config.crons.filter(item=>item.path==='/api/inter-daily'),[{path:'/api/inter-daily',schedule:'0 11 * * *'}]);
const res={setHeader(){},status(status){this.code=status;return this},json(){}};
await createInterDailyHandler({env:{CRON_SECRET:'local'},run:()=>assert.fail('Consulta sem autenticação')})({method:'GET',headers:{}},res);
assert.equal(res.code,401);
assert.ok(reconciliationCategories({},{direction:'entrada',destination:'empresa'}).some(row=>row.id==='receita_locacoes'));
const data={obras:[{id:'obra',name:'Obra de teste'}],payments:[],
  transacoes:[{id:'pix',valor:984,status:'pendente',data:'2026-12-03'}],
  locacoesEquip:['a','b','c','d'].map(id=>({id,obraId:'obra',status:'encerrada'})),
  rentalInvoices:[18000,38400,12000,30000].map((cents,i)=>({id:'f'+i,rentalId:['a','b','c','d'][i],workId:'obra',
    number:'LOC-'+i,status:'issued',version:1,competence:'2026-11',issueDate:'2026-12-01',
    netAmountCents:cents,openAmountCents:cents,receivedAmountCents:0}))};
const [group]=suggestRentalCollections(data,data.transacoes[0]);
assert.ok(group,'Cobrança agrupada ausente');
const command={type:'LINK_RENTAL_COLLECTION',idempotencyKey:'release-contract-test',payload:{
  transactionId:'pix',expectedStatus:'pendente',groupKey:group.key,invoices:group.invoices,confirmed:true}};
const result=applyReconciliationCommand(data,command,{id:'teste',role:'financeiro'});
assert.equal(result.resumo.ok,true,result.resumo.motivo);
assert.equal(result.data.payments.length,1);
assert.ok(result.data.rentalInvoices.every(invoice=>invoice.openAmountCents===0));
assert.ok(data.rentalInvoices.every(invoice=>invoice.status==='issued'));
const admin={id:'teste-admin',role:'admin'};
const undo={type:'REVERSE_RECONCILIATION',payload:{transactionId:'pix',reason:'Teste local de estorno',expectedBatchVersion:result.data.transacoes[0].version}};
const incomplete={...result.data,rentalInvoiceReceipts:result.data.rentalInvoiceReceipts.slice(1)};
assert.equal(applyReconciliationCommand(incomplete,undo,admin).resumo.ok,false,'Lote incompleto aceito para estorno');
const reversed=applyReconciliationCommand(result.data,undo,admin);
assert.ok(reversed.resumo.ok,reversed.resumo.motivo);
assert.equal(reversed.data.transacoes[0].status,'pendente');
assert.deepEqual(reversed.data.rentalInvoices.map(invoice=>invoice.openAmountCents),data.rentalInvoices.map(invoice=>invoice.netAmountCents));
assert.ok(reversed.data.rentalInvoiceReceipts.every(receipt=>receipt.status==='cancelled'));
assert.equal(rentalOperatingRows(reversed.data,'obra','2026-12-04',item=>item).reduce((sum,item)=>sum+item.amountCents,0),98400);
assert.equal(applyReconciliationCommand(reversed.data,undo,admin).resumo.ok,false,'Estorno duplicado aceito');
console.log('Conciliação, Inter, baixa e estorno conjunto das locações conferidos em memória.');
