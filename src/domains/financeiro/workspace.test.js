import {describe,it,expect} from 'vitest';
import {buildFinancialLedger,selectAccountsReceivable,selectCashFlow,selectDRE} from './ledger.js';
import {todayQueues,overviewEntries,financialEntry} from './workspace.js';

const data={obras:[{id:'a',name:'Obra A'},{id:'b',name:'Obra B'}],
  notasFiscais:[{id:'nf',obraId:'a',numero:'123',status:'aprovada',emissao:'2026-01-02',vencimento:'2026-01-20',valorBruto:100,documentos:[{nome:'NF',url:'https://example.com/nf.pdf'}],pagamentos:[{id:'pg',data:'2026-01-10',valor:30}]}],
  medicoes:[{id:'m',obraId:'a',competencia:'2026-01',dataEmissao:'2026-01-01',dataVencimento:'2026-01-19',valorPrevisto:200,recebimentos:[{id:'r',data:'2026-01-05',valor:50}]},{id:'other',obraId:'b',competencia:'2026-01',dataEmissao:'2026-01-01',dataVencimento:'2026-01-20',valorPrevisto:999}]};
describe('workspace financeiro',()=>{
  it('aplica a revisão da H-02 só ao saldo operacional e respeita a data de corte e as baixas',()=>{
    const source={id:'invoice',workId:'h-02',number:'LOC-TESTE',issueDate:'2026-11-30',dueDate:'2026-12-05',monthlyClose:true,
      status:'issued',discountAmountCents:7700,netAmountCents:20300,openAmountCents:20300};
    const revision={at:'2026-12-01T02:00:00Z',discountCents:0,reason:'Retirada autorizada',actorName:'Financeiro'};
    const invoice={...source,discountRevisions:[revision,{at:'2026-12-02T15:00:00Z',discountCents:3000}]};
    const before={obras:[{id:'h-02',name:'H-02'}],rentalInvoices:[source]};
    const after={...before,rentalInvoices:[invoice]};
    const ledger=buildFinancialLedger(after);
    const queue=(data,date,work='h-02')=>todayQueues(data,buildFinancialLedger(data),work,date).find(row=>row.id==='nextWeek');

    expect(queue(after,'2026-11-30')).toMatchObject({amountCents:28000,items:[{sourceId:'invoice',amountCents:28000,metadata:{valorOriginal:203,liquidado:0}}]});
    expect(queue(after,'2026-12-02').amountCents).toBe(25000);
    expect(queue(after,'2026-12-01','foreign').items).toEqual([]);
    const withReceipt={...after,rentalInvoiceReceipts:[{id:'receipt',invoiceId:'invoice',paymentDate:'2026-12-01',amountCents:10000}]};
    expect(queue(withReceipt,'2026-11-30').amountCents).toBe(28000);
    expect(queue(withReceipt,'2026-12-01').amountCents).toBe(18000);
    expect(queue({...after,rentalInvoiceReceipts:[{id:'full',invoiceId:'invoice',paymentDate:'2026-12-01',amountCents:28000}]},'2026-12-01').items).toEqual([]);
    expect(selectAccountsReceivable(ledger).balanceCents).toBe(20300);
    expect(selectDRE(ledger)).toEqual(selectDRE(buildFinancialLedger(before)));
    expect(invoice).toMatchObject({netAmountCents:20300,openAmountCents:20300,discountRevisions:[revision,{discountCents:3000}]});
  });
  it('enriquece a ficha documental da medição com cliente da obra e número da parcela',()=>{
    const d={obras:[{id:'o',name:'Obra A',cliente:'Cliente da obra'}],medicoes:[{id:'m',obraId:'o',numeroParcela:'PAR-12',descricao:'Medição de fundação'}]};
    expect(financialEntry(d,{sourceType:'medicao',sourceId:'m'})).toMatchObject({counterparty:'Cliente da obra',documentNumber:'PAR-12'});
  });
  it('encontra fornecedor por cadastro sem atribuir o cliente da obra a uma despesa',()=>{
    const d={obras:[{id:'o',name:'Obra A',cliente:'Cliente da obra'}],fornecedores:[{id:'f',nome:'Fornecedor do pedido'}],pedidos:[{id:'p',obraId:'o',fornecedorId:'f'}],outrasDesp:[{id:'d',obraId:'o',documento:'REC-1'}]};
    expect(financialEntry(d,{sourceType:'pedido',sourceId:'p'}).counterparty).toBe('Fornecedor do pedido');
    expect(financialEntry(d,{sourceType:'outra_despesa',sourceId:'d'})).toMatchObject({documentNumber:'REC-1'});
    expect(financialEntry(d,{sourceType:'outra_despesa',sourceId:'d'}).counterparty||'').not.toBe('Cliente da obra');
  });
  it('encaminha data impossível à fila sem vencimento preservando o valor e a origem',()=>{
    const d={medicoes:[{id:'bad',obraId:'a',dataEmissao:'2026-02-01',dataVencimento:'2026-02-30',valorPrevisto:100}]};
    const queues=todayQueues(d,buildFinancialLedger(d),'a','2026-03-02');
    expect(queues.find(q=>q.id==='undated')).toMatchObject({amountCents:10000,items:[{sourceId:'bad',metadata:{vencimento:'2026-02-30',vencimentoInvalido:true}}]});
    expect(queues.find(q=>q.id==='overdue').items).toHaveLength(0);
  });
  it('usa saldo parcial, vencimento da nota e obra selecionada na fila Hoje',()=>{
    const q=todayQueues(data,buildFinancialLedger(data),'a','2026-01-20');
    expect(q.find(x=>x.id==='payToday').amountCents).toBe(7000);
    expect(q.find(x=>x.id==='receiveToday').items).toHaveLength(0);
    expect(q.find(x=>x.id==='overdue').amountCents).toBe(15000);
    expect(q.find(x=>x.id==='payToday').items[0].record.documentos[0].url).toContain('nf.pdf');
  });
  it('não inclui liquidações futuras nem títulos de outra obra na posição',()=>{
    const future={...data,notasFiscais:[{...data.notasFiscais[0],pagamentos:[{id:'future',data:'2026-02-01',valor:100}]}]};
    expect(todayQueues(future,buildFinancialLedger(future),'a','2026-01-20')[0].amountCents).toBe(10000);
  });
  it('preserva o recorte dos movimentos e a posição acumulada nos indicadores',()=>{
    const selected={ledger:buildFinancialLedger(data),per0:'2026-01-01',perF:'2026-01-31'};
    expect(overviewEntries(data,selected,'a','cashIn').reduce((s,e)=>s+e.amountCents,0)).toBe(5000);
    expect(overviewEntries(data,selected,'a','payable')[0].amountCents).toBe(7000);
    expect(overviewEntries(data,{...selected,per0:'2026-02-01',perF:'2026-02-28'},'a','cashIn')).toEqual([]);
  });
  it('resolve documento de pagamento de nota e não copia usuários ou configuração',()=>{
    const e=financialEntry({...data,usuarios:[{secret:'não copiar'}]},{sourceType:'pagamento_nota',sourceId:'nf',amountCents:3000});
    expect(e.record.numero).toBe('123');expect(JSON.stringify(e)).not.toContain('não copiar');
  });
});

it('particiona vencidos, hoje, sete dias, depois e sem vencimento sem duplicação',()=>{
 const dates=['2026-01-19','2026-01-20','2026-01-21','2026-01-27','2026-01-28',''];
 const d={obras:[{id:'a',name:'Obra A'}],notasFiscais:dates.map((vencimento,i)=>({id:`nf-${i}`,obraId:'a',status:'aprovada',emissao:'2026-01-01',valorBruto:100,vencimento,pagamentos:i===0?[{id:'partial',data:'2026-01-10',valor:30}]:[]}))};
 const queues=todayQueues(d,buildFinancialLedger(d),'a','2026-01-20');
 expect(queues.find(q=>q.id==='overdue').amountCents).toBe(7000);expect(queues.find(q=>q.id==='payToday').items).toHaveLength(1);expect(queues.find(q=>q.id==='nextWeek').items).toHaveLength(2);expect(queues.find(q=>q.id==='later').items).toHaveLength(1);expect(queues.find(q=>q.id==='undated').items).toHaveLength(1);
 const ids=queues.flatMap(q=>q.items.map(item=>item.id));expect(new Set(ids).size).toBe(ids.length);expect(ids).toHaveLength(6);
});

it('nota posterior ao adiantamento conserva o saldo canônico e avisa a falta de vínculo',()=>{
 const advance={id:'advance',valor:300,data:'2026-01-02',origem:'empresa',tipo:'adiantamento'};
 const d={obras:[{id:'a'}],pedidos:[{id:'p',obraId:'a',status:'enviado',data:'2026-01-01',itens:[{qtd:10,precoUnit:100}],pagamentos:[advance]}],notasFiscais:[{id:'n',pedidoId:'p',obraId:'a',status:'aprovada',emissao:'2026-01-03',vencimento:'2026-01-04',valorBruto:1000}]};
 const entry=()=>todayQueues(d,buildFinancialLedger(d),'a','2026-01-10').find(q=>q.id==='overdue').items[0];
 expect(entry()).toMatchObject({amountCents:100000,metadata:{pagamentoPedidoNaoAlocado:true}});expect(selectCashFlow(buildFinancialLedger(d),{obraId:'a'}).cashOutCents).toBe(30000);
 // Somente o vínculo explícito do mesmo pagamento baixa a nota, sem nova saída.
 d.notasFiscais[0].pagamentos=[advance];expect(entry()).toMatchObject({amountCents:70000,metadata:{pagamentoPedidoNaoAlocado:false}});expect(selectCashFlow(buildFinancialLedger(d),{obraId:'a'}).cashOutCents).toBe(30000);
});

it('não transporta aviso de pagamento de outra obra para uma parcela do rateio',()=>{
 const d={obras:[{id:'a'},{id:'b'}],pedidos:[{id:'p',obraId:'a',status:'enviado',data:'2026-01-01',itens:[{qtd:10,precoUnit:100}],pagamentos:[{id:'pg',valor:300,data:'2026-01-02',origem:'empresa'}]}],notasFiscais:[{id:'n',pedidoId:'p',obraId:'a',status:'aprovada',emissao:'2026-01-03',vencimento:'2026-01-04',valorBruto:1000,rateios:[{id:'ra',obraId:'a',valor:500},{id:'rb',obraId:'b',valor:500}]}]};
 const item=todayQueues(d,buildFinancialLedger(d),'b','2026-01-10').find(q=>q.id==='overdue').items[0];expect(item).toMatchObject({obraId:'b',amountCents:50000,metadata:{pagamentoPedidoNaoAlocado:false}});
});
