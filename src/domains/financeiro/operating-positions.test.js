import {describe,expect,it,vi} from 'vitest';
import {buildFinancialLedger,selectDRE,selectCashFlow} from './ledger.js';
import {cashThirteenWeeks} from './management-forecasts.js';
import {todayQueues} from './workspace.js';
import {duePeriodRange} from './dates.js';
import {OPERATIONAL_COMMAND,applyOperationalCommand} from '../sync/operational-commands.js';
import {authorizeOperationalCommand} from '../../../server/command-role-policy.js';
import {validateOperationalCommandScope} from '../../../server/operational-command-policy.js';
import {projectDataForUser} from '../../../server/data-projection.js';
import {projectChangedSectionsPatch} from '../../../server/section-patch.js';

const day='2026-12-02';
const fixture=()=>({
  obras:[{id:'b2',name:'B2-04'},{id:'h02',name:'H-02'}],
  config:{paymentHolidays:[]},
  outrasDesp:[{id:'betu',obraId:'b2',valor:160,status:'ativo',descricao:'Betufrio',competencia:'2026-11',data:'2026-11-30',version:3}],
  rentalInvoices:[{id:'loc',workId:'h02',number:'FAT-H02',status:'issued',issueDate:'2026-11-30',dueDate:'2026-12-05',
    netAmountCents:20300,discountAmountCents:7700,openAmountCents:20300,receivedAmountCents:0,
    discountRevisions:[{discountCents:0,at:'2026-12-01T14:00:00Z'}]}],
  employees:[{id:'employee',name:'Nome privado',obraId:'b2',dailyRate:100,active:true}],
  attendance:{employee:{'2026-12-01':{status:'P',obraId:'b2'}}},
});
const queues=data=>todayQueues(data,buildFinancialLedger(data),'all',day,{includeProvisional:true}).flatMap(q=>q.items);
const forecast=data=>cashThirteenWeeks(data,buildFinancialLedger(data),{today:day,includeProvisional:true});
const command={type:OPERATIONAL_COMMAND.PROJECT_EXPENSE_DUE_DATE_SET,expectedVersion:3,idempotencyKey:'expense-due-validation',actorId:'fin',actorName:'Financeiro',now:'2026-12-02T13:00:00Z',payload:{expenseId:'betu',dueDate:'2026-12-04'}};

describe('carteira e caixa de 13 semanas',()=>{
  it('aproveita a revisão de locação, desconta apenas recebimento vinculado e preserva a fatura',()=>{
    const data=fixture();
    data.rentalInvoiceReceipts=[{id:'partial',invoiceId:'loc',amountCents:5000,paymentDate:'2026-12-01',status:'confirmed'},
      {id:'future',invoiceId:'loc',amountCents:3000,paymentDate:'2026-12-03',status:'confirmed'}];
    data.rentalInvoices[0].receivedAmountCents=8000;
    data.transacoes=[{id:'generic-pix',data:day,valor:230,status:'conciliado'}];
    const base=structuredClone(data);
    expect(queues(data).filter(item=>item.sourceType==='locacoes_obra').flatMap(item=>item.rentalInvoices)).toEqual([
      expect.objectContaining({amountCents:23000,obra:'H-02',metadata:expect.objectContaining({liquidado:50})}),
    ]);
    expect(forecast(data).incoming).toBe(23000);
    expect(data).toEqual(base);
  });
  it('agrega uma cobrança por obra e mantém o caixa em cada data original',()=>{
    const data=fixture(),first=data.rentalInvoices[0];
    data.rentalInvoices.push({...first,id:'second',number:'FAT-2',dueDate:'2026-12-09',discountRevisions:[]},
      {...first,id:'separate',workId:'b2',number:'FAT-3',discountRevisions:[]});
    const groups=queues(data).filter(item=>item.sourceType==='locacoes_obra');
    expect(groups.find(item=>item.obraId==='h02')).toMatchObject({amountCents:48300,dueDate:'2026-12-05',differentDueDates:true});
    expect(groups.find(item=>item.obraId==='b2')).toMatchObject({amountCents:20300});
    const cash=forecast(data);
    expect(cash.rows.find(row=>row.date==='2026-12-05').incoming).toBe(48300);
    expect(cash.rows.find(row=>row.date==='2026-12-09').incoming).toBe(20300);
    expect(cash.incoming).toBe(groups.reduce((sum,item)=>sum+item.amountCents,0));
  });
  it('aplica o período a cada fatura antes de somar por obra e considera só o saldo em aberto',()=>{
    const data=fixture(), invoice=data.rentalInvoices[0];
    data.rentalInvoiceReceipts=[{invoiceId:invoice.id,status:'confirmed',paymentDate:day,amountCents:5000}];
    data.rentalInvoices.push({...invoice,id:'next',dueDate:'2027-01-05'}, {...invoice,id:'missing',dueDate:''});
    const ledger=buildFinancialLedger(data);
    const before=structuredClone(data);
    const range=duePeriodRange(day,'month');
    const filtered=todayQueues(data,ledger,'all',day,{dueRange:range}).flatMap(queue=>queue.items);
    expect(filtered).toHaveLength(1);
    expect(filtered[0]).toMatchObject({amountCents:23000,dueDate:'2026-12-05',rentalInvoices:[{sourceId:'loc'}]});
    const all=todayQueues(data,ledger,'all',day).flatMap(queue=>queue.items);
    expect(all.find(item=>item.obraId==='h02').rentalInvoices).toHaveLength(3);
    expect(all.some(item=>item.sourceId==='betu'&&!item.dueDate)).toBe(true);
    expect(data).toEqual(before);
  });
  it.each([
    ['2026-12-31','day','2026-12-31','2026-12-31'],
    ['2027-01-03','week','2026-12-28','2027-01-03'],
    ['2027-01-04','week','2027-01-04','2027-01-10'],
    ['2028-02-01','month','2028-02-01','2028-02-29'],
    ['2026-03-31','quarter','2026-01-01','2026-03-31'],
    ['2026-04-01','quarter','2026-04-01','2026-06-30'],
    ['2026-06-30','semester','2026-01-01','2026-06-30'],
    ['2026-07-01','semester','2026-07-01','2026-12-31'],
    ['2026-12-31','year','2026-01-01','2026-12-31'],
  ])('calcula o intervalo inclusivo de %s (%s)',(today,period,start,end)=>{
    expect(duePeriodRange(today,period)).toEqual({start,end});
  });
  it('mostra só o saldo da parcela recorrente com vencimento no período',()=>{
    const title={kind:'servico',payer:'Cliente',amountCents:30000,createdDate:'2026-11-01'};
    const data={
      companyReceivables:[
        {...title,id:'nov',dueDate:'2026-11-30'}, {...title,id:'dez',dueDate:'2026-12-31'},
        {...title,id:'jan',dueDate:'2027-01-31'},
      ],
      payments:[{id:'pix',companyReceivableId:'dez',conciliado:true,date:day,amount:100}],
    };
    const ledger=buildFinancialLedger(data);
    const rows=range=>todayQueues(data,ledger,'all',day,{dueRange:range}).flatMap(queue=>queue.items);
    expect(rows(duePeriodRange(day,'month'))).toMatchObject([{sourceId:'dez',amountCents:20000}]);
    expect(rows(duePeriodRange(day,'all')).map(row=>row.sourceId).sort()).toEqual(['dez','jan','nov']);
  });
  it('data a despesa original, migra da fila sem vencimento e mantém DRE e caixa realizado idênticos',()=>{
    const data=fixture();
    expect(forecast(data).undated.map(row=>row.sourceId)).toContain('betu');
    const result=applyOperationalCommand(data,command,'2026-12-02T13:00:00Z');
    expect(result.ok,result.reason).toBe(true);
    expect(result.data.outrasDesp).toEqual([{...data.outrasDesp[0],vencimento:'2026-12-04',
      version:4,updatedAt:'2026-12-02T13:00:00Z',updatedById:'fin',updatedBy:'Financeiro'}]);
    expect(result.data.operationalCommandReceipts.at(-1)).toMatchObject({entityId:'betu',actorId:'fin'});
    expect(queues(result.data).filter(row=>row.sourceId==='betu')).toEqual([expect.objectContaining({amountCents:16000,dueDate:'2026-12-04'})]);
    expect(forecast(result.data).scheduled.find(row=>row.sourceId==='betu')).toMatchObject({amountCents:16000,forecastDate:'2026-12-04'});
    for(const select of [selectDRE,selectCashFlow])expect(select(buildFinancialLedger(result.data))).toEqual(select(buildFinancialLedger(data)));
    expect(applyOperationalCommand(result.data,command).idempotent).toBe(true);
    expect(applyOperationalCommand(result.data,{...command,idempotencyKey:'expense-due-another'}).ok).toBe(false);
    expect(applyOperationalCommand(data,{...command,payload:{...command.payload,dueDate:'2026-02-30'}}).ok).toBe(false);
    data.outrasDesp[0].pago=true;
    expect(applyOperationalCommand(data,command).ok).toBe(false);
    expect(queues(data).some(row=>row.sourceId==='betu')).toBe(false);
  });
  it('substitui a folha estimada pelo título fechado e mostra apenas totais por obra ao Financeiro',()=>{
    vi.useFakeTimers({now:new Date('2026-12-02T15:00:00Z')});
    try{
      const data=fixture(),user={id:'fin',role:'financeiro',active:true,obraId:'b2'};
      expect(queues(data).find(item=>item.metadata?.provisional)).toMatchObject({amountCents:10000,obraId:'b2'});
      const projected=projectDataForUser(data,user).financePayrollEstimate;
      expect(projected.rows.map(item=>item.amountCents)).toEqual([10000]);
      expect(JSON.stringify(projected)).not.toContain('Nome privado');
      expect(projectDataForUser(data,{...user,obraId:'h02'}).financePayrollEstimate.rows).toEqual([]);
      expect(projectDataForUser(data,{role:'compras'}).financePayrollEstimate).toBeUndefined();
      const closed={...data,titulosFolha:[{id:'folha',periodKey:'2026-11-Q2',liquido:100,status:'aberto',competencia:'2026-11',vencimento:'2026-12-02',rateiosPorObra:[{obraId:'b2',valor:100}]}]};
      expect(queues(closed).filter(item=>item.metadata?.provisional)).toEqual([]);
      expect(queues(closed).filter(item=>item.sourceType==='titulo_folha').map(item=>item.amountCents)).toEqual([10000]);
      expect(projectChangedSectionsPatch(data,closed,user).financePayrollEstimate.rows).toEqual([]);
    }finally{vi.useRealTimers();}
  });
  it('autoriza apenas perfis financeiros com acesso à obra',()=>{
    const data=fixture();
    expect(authorizeOperationalCommand(command.type,'compras')).toMatchObject({ok:false,status:403});
    const user={id:'fin',role:'financeiro',active:true,obraId:'b2'};
    expect(validateOperationalCommandScope({user,data,command})).toMatchObject({ok:true,obraId:'b2'});
    expect(validateOperationalCommandScope({user:{...user,obraId:'h02'},data,command}).ok).toBe(false);
    expect(validateOperationalCommandScope({user:{...user,active:false},data,command}).ok).toBe(false);
  });
});
