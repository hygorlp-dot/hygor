import {expect,it} from 'vitest';
import {buildInterStatementImport,prepareInterStatement} from './inter-bank-statement.js';
import {readAttestedInterOfxDay,sealInterOfxDay} from './inter-ofx-overlap-proof.js';

const date='2026-12-01',account={id:'acct',banco:'Banco Inter',conta:'123456',ativa:true};
const scope={company:'mrc',accountId:account.id,date,start:date,end:date,opening:10000,ending:10300};
const rows=[
  {ofx:'ofx-101',id:'t1',name:'Ana Exemplo',value:7,statement:'older',type:'C'},
  {ofx:'ofx-102',id:'t2',name:'Mercado Exemplo',value:-4,statement:'complete',type:'D'},
];
const mockOfx=(id,items,balance,qtdDuplicadas=0,start='20261201')=>{
  const content=`<STMTRS><CURDEF>BRL<BANKID>077<ACCTID>${account.conta}<BANKTRANLIST><DTSTART>${start}<DTEND>20261201${items.map(row=>
    `<STMTTRN><DTPOSTED>${row.posted||'20261201'}<TRNAMT>${row.value}<FITID>${row.ofx}<NAME>${row.name}</STMTTRN>`).join('')}</BANKTRANLIST><LEDGERBAL><BALAMT>${balance}<DTASOF>20261201</LEDGERBAL></STMTRS>`;
  const bytes=Buffer.from(content,'latin1');
  return {id,banco:account.banco,conta:account.conta,contaBancariaId:account.id,arquivo:id+'.ofx',
    qtdDuplicadas,status:'ativo',originalFile:{size:bytes.length,dataUrl:'data:application/octet-stream;base64,'+bytes.toString('base64')}};
};
const raw=rows.map((row,index)=>({idTransacao:'inter-'+index,tipoOperacao:row.type,dataTransacao:date,
  valor:Math.abs(row.value),detalhes:{endToEndId:'pix-'+index,[row.type==='D'?'nomeRecebedor':'nomePagador']:row.name}}));
const fixture=()=>({
  contasBancarias:[account],extratos:[mockOfx('older',rows.slice(0,1),107),mockOfx('complete',rows,103,1)],
  transacoes:rows.map(row=>({id:row.id,extratoId:row.statement,contaBancariaId:account.id,fitid:row.ofx,chave:'fit:'+row.ofx,
    data:date,valor:row.value,status:'conciliado',...(row.type==='C'?{gerados:[{tipo:'payments',id:'p1'}]}:
      {vinculo:{tipo:'despesasEmpresa',id:'d1'}})})),
  payments:[{id:'p1',transacaoId:'t1',amount:7,categoria:'receita_locacoes'}],
  despesasEmpresa:[{id:'d1',transacaoId:'t2',valor:4,categoria:'servicos',pago:true}],
});
const transactionRows=bank=>buildInterStatementImport({...scope,account,rows:bank}).payload.transactions;
const source=bank=>async()=>({status:200,account,rows:bank});
const seal=(data,bank=raw)=>sealInterOfxDay({...scope,data,raw:bank,interRows:transactionRows(bank)});

it('atesta o dia completo com linha compartilhada entre OFX e impede outra importação',async()=>{
  const data=fixture(),before=structuredClone(data);
  const proof=seal(data);
  expect(await prepareInterStatement({...scope,data},source(raw))).toMatchObject({status:409});
  const verified=await prepareInterStatement({...scope,data,overlapProof:proof},source([...raw].reverse()));
  expect(verified).toEqual({status:200,body:{checked:2,imported:0,duplicates:2}});
  expect(data).toEqual(before);
  expect(JSON.stringify(proof)).not.toMatch(/Lucas|Ana Exemplo|ofx-101|inter-0|pix-0|p1/);
});

it('falha fechado quando a API, o OFX original ou o vínculo divergem da evidência',async()=>{
  const data=fixture(),proof=seal(data);
  const read=(state,bank)=>prepareInterStatement({...scope,data:state,overlapProof:proof},source(bank));
  const alteredPayment={...data,payments:[{...data.payments[0],categoria:'outros'}]};
  const alteredOfx={...data,extratos:[data.extratos[0],mockOfx('complete',rows,104,1)]};
  const alteredBank=[{...raw[0],idTransacao:'novo-id'},raw[1]];
  for(const [state,bank] of [[alteredPayment,raw],[alteredOfx,raw],[data,alteredBank],[data,[]]]){
    expect(await read(state,bank)).toMatchObject({status:409,body:{error:expect.stringContaining('evidência')}});
  }
  expect(readAttestedInterOfxDay(proof,{...scope,end:'2026-11-30',data,transactions:[]})).toEqual([]);
  expect(()=>readAttestedInterOfxDay(proof,{...scope,start:'2026-12-02',end:'2026-12-02',data,
    transactions:[{...transactionRows(raw)[0],data:'2026-12-02'}]})).toThrow();
  expect(()=>sealInterOfxDay({...scope,data,raw,interRows:transactionRows(raw),opening:10001})).toThrow();
  const wrongPayee=[{...raw[0],detalhes:{...raw[0].detalhes,nomePagador:'Outra Ana Exemplo'}},raw[1]];
  expect(()=>seal(data,wrongPayee)).toThrow();
});

it('confere um dia dentro do OFX pelo saldo retroagido e protege cada parcela de uma baixa conjunta',async()=>{
  const data=fixture(),previousDay='2026-11-30';
  const deposit={ofx:'ofx-100',name:'Cliente Exemplo',value:12,posted:'20261130'};
  data.extratos[1]=mockOfx('complete',[deposit,...rows],103,1,'20261130');
  const invoiceIds=['invoice1','invoice2'];
  const batch={tipo:'rentalInvoiceBatch',id:'t0',invoiceIds,paymentId:'p0'};
  data.transacoes.push({id:'t0',contaBancariaId:account.id,extratoId:'complete',fitid:deposit.ofx,
    chave:'fit:'+deposit.ofx,data:previousDay,valor:deposit.value,status:'conciliado',vinculo:batch,
    gerados:[{tipo:'payments',id:'p0'}]});
  data.payments.push({id:'p0',transacaoId:'t0',amount:12,date:previousDay,competencia:'2026-11',categoria:'receita_locacoes',
    efeitoDRE:'vinculado',rentalBatchTransactionId:'t0',rentalBatchInvoiceIds:invoiceIds});
  data.rentalInvoices=invoiceIds.map((id,index)=>({id,netAmountCents:500+index*200,receivedAmountCents:500+index*200,
    openAmountCents:0,status:'paid',paidAt:previousDay,competence:'2026-11',rentalId:'r'+index,workId:'o'}));
  data.rentalInvoiceReceipts=data.rentalInvoices.map(invoice=>({id:'receipt:'+invoice.id,invoiceId:invoice.id,
    transactionId:'t0',rentalId:invoice.rentalId,workId:invoice.workId,amountCents:invoice.netAmountCents,
    status:'confirmed',source:'bank_reconciliation',paymentDate:previousDay}));
  const credit={idTransacao:'inter-previous',tipoOperacao:'C',dataTransacao:previousDay,valor:12,
    detalhes:{endToEndId:'pix-previous',nomePagador:deposit.name}};
  const previous={...scope,date:previousDay,start:previousDay,end:previousDay,opening:8800,ending:10000};
  const interRows=buildInterStatementImport({...previous,account,rows:[credit]}).payload.transactions;
  const previousProof=sealInterOfxDay({...previous,data,raw:[credit],interRows});
  const before=structuredClone(data),decemberProof=seal(data);
  const review=(state,proofs)=>prepareInterStatement({...scope,start:previousDay,data:state,overlapProof:proofs},source([...raw,credit]));
  expect(await review(data,[previousProof,decemberProof])).toEqual({status:200,body:{checked:3,imported:0,duplicates:3}});
  expect(data).toEqual(before);
  expect(await review(data,[previousProof,previousProof])).toMatchObject({status:409});
  const edited=structuredClone(data);
  edited.rentalInvoiceReceipts[0].amountCents++;
  expect(await review(edited,[previousProof,decemberProof])).toMatchObject({status:409});
  expect(()=>sealInterOfxDay({...previous,opening:9100,ending:10300,data,raw:[credit],interRows})).toThrow();
});
