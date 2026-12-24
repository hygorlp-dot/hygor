import {describe,it,expect} from 'vitest';
import {createDreCalculations} from '../dre/calculations.js';
import {calcEquipCustoObra,calcEquipFaturamentoEmpresa} from '../equipamentos/calculations.js';
import {overviewEntries} from './workspace.js';
import {buildFinancialReport,createReportLedger} from './report-center.js';

const dias=(y,m)=>Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>`${y}-${String(m+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`);
const motor=createDreCalculations({getDays:dias,getQ:(y,m)=>({q1:dias(y,m),q2:dias(y,m)}),monthName:m=>String(m+1),
  calcObraLaborCost:()=>({laborCost:0,benefitCost:0}),calcEquipCustoObra,calcEquipFaturamentoEmpresa});
const soma=items=>items.reduce((total,item)=>total+item.amountCents,0);

// Pix de R$ 500 classificado como receita de locação, sem fatura, e uma baixa
// de fatura de R$ 300 cujo espelho no recebimento avulso não pode somar de novo.
const data={
  obras:[{id:'o',name:'Obra'}],
  equipamentos:[{id:'eq',nome:'Betoneira',tarifas:{dia:10}}],
  locacoesEquip:[{id:'loc',equipamentoId:'eq',obraId:'cliente',inicio:'2026-07-01',fim:'2026-07-30',status:'encerrada'}],
  rentalInvoices:[{id:'fat',rentalId:'loc',workId:'cliente',competence:'2026-07',status:'paid',netAmountCents:30000}],
  rentalInvoiceReceipts:[{id:'bx',invoiceId:'fat',rentalId:'loc',workId:'cliente',transactionId:'pix-fat',status:'confirmed',amountCents:30000,paymentDate:'2026-07-20'}],
  transacoes:[{id:'pix-fat',valor:300,status:'conciliado'},{id:'pix-avulso',valor:500,status:'conciliado'}],
  payments:[
    {id:'avulso',transacaoId:'pix-avulso',date:'2026-07-10',competencia:'2026-07',amount:500,categoria:'receita_locacoes',efeitoDRE:'receita',conciliado:true},
    {id:'espelho',transacaoId:'pix-fat',date:'2026-07-20',competencia:'2026-07',amount:300,categoria:'receita_locacoes',efeitoDRE:'receita',conciliado:true},
  ],
};

describe('Financeiro: composição da receita de locação no consolidado',()=>{
  it('receita reconhecida e resultado: os itens somam o total, sem contar o avulso duas vezes',()=>{
    const {selected,summary}=motor.calcVisaoFinanceira(data,2026,6,'all');
    expect(selected.equipReceita).toBe(800);
    expect(summary.revenue).toBe(800);
    const receita=overviewEntries(data,selected,'all','revenue');
    expect(soma(receita)).toBe(80000);
    expect(receita.find(item=>item.id==='equipment:revenue')).toMatchObject({amountCents:30000,description:'Locação de equipamentos recebida'});
    expect(receita.filter(item=>item.sourceType==='recebimento_avulso').map(item=>item.amountCents)).toEqual([50000]);
    expect(soma(overviewEntries(data,selected,'all','result'))).toBe(Math.round(summary.result*100));
  });

  it('central de relatórios (resultado) usa a mesma composição',()=>{
    const filters={kind:'result',start:'2026-07-01',end:'2026-07-31',obraId:'all',group:'category',direction:'all',category:'all',status:'all',account:'all',query:''};
    const bundle=createReportLedger(data,(d,y,m,obraId)=>motor.calcVisaoFinanceira(d,y,m,obraId),filters);
    const report=buildFinancialReport(data,bundle,filters);
    expect(report.summary.incoming).toBe(80000);
    expect(report.entries.find(item=>item.id.startsWith('equipment:revenue'))).toMatchObject({status:'Recebido'});
  });
});
