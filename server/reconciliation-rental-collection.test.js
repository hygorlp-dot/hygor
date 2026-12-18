import {describe,it,expect} from 'vitest';
import {suggestRentalCollections} from '../src/domains/conciliacao/rental-collection.js';
import {rentalOperatingRows} from '../src/domains/financeiro/operating-positions.js';
import {buildRequestedDreProjectionRows} from './dre-projection.js';
import {applyReconciliationCommand} from './reconciliation-command.js';
import {authorizeReconciliationCommand} from './reconciliation-policy.js';
import {desfazerConciliacao} from '../src/domains/conciliacao/mutations.js';

const actor={id:'fin',role:'financeiro'};
const make=()=>({
  obras:[{id:'a',name:'A'}],
  transacoes:[{id:'pix',data:'2026-12-02',valor:1180,status:'conciliado',gerados:[{tipo:'payments',id:'p'}]}],
  payments:[{id:'p',transacaoId:'pix',date:'2026-12-02',competencia:'2026-12',
    categoria:'receita_locacoes',efeitoDRE:'receita',amount:1180}],
  locacoesEquip:['a1','a2'].map(id=>({id,obraId:'a',status:'encerrada'})),
  rentalInvoices:[66000,52000].map((cents,i)=>({id:`f${i}`,rentalId:i?'a2':'a1',workId:'a',
    number:`LOC-${i}`,competence:'2026-11',issueDate:'2026-12-01',status:'issued',
    netAmountCents:cents,openAmountCents:cents,receivedAmountCents:0,version:1})),
});

// Identificadores fictícios; apenas a composição do caso K1-04 é reproduzida.
describe('estorno do Pix da cobrança K1-04',()=>{
  const admin={id:'qa',role:'admin'};
  function linked(){
    const d=make();
    d.obras=[{id:'a',name:'K1-04'}];
    d.transacoes[0].valor=d.payments[0].amount=984;
    d.transacoes[0].data=d.payments[0].date='2026-12-03';
    d.locacoesEquip=[0,1,2,3].map(i=>({id:'r'+i,obraId:'a',status:'encerrada'}));
    d.rentalInvoices=[18000,38400,12000,30000].map((netAmountCents,i)=>({...d.rentalInvoices[0],id:'f'+i,
      number:'QA-'+i,rentalId:'r'+i,netAmountCents,openAmountCents:netAmountCents}));
    const result=run(d);
    expect(result.resumo.ok).toBe(true);
    return result.data;
  }
  const reverse=(d,extra={})=>applyReconciliationCommand(d,{type:'REVERSE_RECONCILIATION',payload:{
    transactionId:'pix',reason:'Vínculo equivocado',expectedBatchVersion:d.transacoes[0].version, ...extra}},admin);

  it('reabre as quatro faturas em centavos, retira a receita original e preserva o Pix no extrato',()=>{
    const d=linked();
    expect(dre(d,10).receitaLocacoes).toBe(984);
    const result=reverse(d);
    expect(result.resumo.ok,result.resumo.motivo).toBe(true);
    const after=result.data;
    expect(after.transacoes).toMatchObject([{id:'pix',valor:984,status:'pendente',saldoNaoVinculado:984,vinculo:null}]);
    expect(after.rentalInvoices.map(i=>i.openAmountCents)).toEqual([18000,38400,12000,30000]);
    expect(after.rentalInvoiceReceipts.every(r=>r.status==='cancelled'&&r.cancelledById===admin.id)).toBe(true);
    expect(rentalOperatingRows(after,'a','2026-12-04',x=>x).reduce((sum,i)=>sum+i.amountCents,0)).toBe(98400);
    expect(dre(after,10).receitaLocacoes).toBe(0);
    expect(dre(after,11)).toMatchObject({receitaLocacoes:0,entradasCaixa:0});
    expect(after.historicoConc.at(-1).detalhes.invoiceIds).toHaveLength(4);
    expect(reverse(after).resumo.ok).toBe(false);
    // Mesmo uma referência completa com valor exato exige revisão após estorno.
    const number='LOC-2026-11-TESTE984';
    const withCandidate={...after,transacoes:[{...after.transacoes[0],descricao:number,fitid:'qa-fitid'}],
      rentalInvoices:[...after.rentalInvoices,{...after.rentalInvoices[0],id:'outra-fatura',number,netAmountCents:98400,openAmountCents:98400}]};
    const automatic=applyReconciliationCommand(withCandidate,{type:'AUTO_MATCH',payload:{transactionId:'pix'}},admin);
    expect(automatic.resumo).toMatchObject({ok:false,motivo:expect.stringMatching(/reaberto ou desfeito/i)});
  });
  it('preserva o lote inteiro quando falta uma prova ou a competência já fechou',()=>{
    const cases=[
      d=>d.rentalInvoiceReceipts.pop(),
      d=>d.rentalInvoiceReceipts.push({...d.rentalInvoiceReceipts[0]}),
      d=>d.rentalInvoiceReceipts[0].amountCents++,
      d=>d.rentalInvoiceReceipts[0].workId='outra',
      d=>d.payments[0].rentalBatchInvoiceIds.pop(),
      d=>d.fechamentosFinanceiros=[{competencia:'2026-11',status:'fechado'}],
      d=>d.fechamentosFinanceiros=[{competencia:'2026-12',status:'fechado'}],
      d=>d.fechamentosBancarios=[{status:'fechado',dataInicio:'2026-12-01',dataFim:'2026-12-31'}],
      d=>d.transacoes[0].gerados.push({tipo:'payments',id:'outro'}),
      d=>{d.transacoes[0].gerados=[];d.historicoConc=[];},
      d=>d.transacoes.push({id:'outro-pix',vinculo:{paymentId:'p'}}),
    ];
    for(const damage of cases){
      const d=linked();damage(d);
      const before=structuredClone(d);
      expect(reverse(d)).toMatchObject({resumo:{ok:false}});
      expect(d).toEqual(before);
    }
    const d=linked();
    expect(reverse(d,{expectedBatchVersion:-1}).resumo.ok).toBe(false);
    expect(reverse(d,{expectedBatchVersion:undefined}).resumo.ok).toBe(false);
    expect(desfazerConciliacao(d,'pix',admin,'Genérico').resumo.ok).toBe(false);
    const first=d.rentalInvoiceReceipts[0];
    d.transacoes[0].vinculo={tipo:'rentalInvoice',id:first.invoiceId,receiptId:first.id,receiptCreated:true};
    delete d.payments[0].rentalBatchTransactionId;
    expect(desfazerConciliacao(d,'pix',admin,'Vínculo incompleto').resumo.ok).toBe(false);
  });
  it('reconhece lote antigo com o histórico original e preserva outro recebimento e o desconto revisado',()=>{
    const d=linked(), invoice=d.rentalInvoices[0];
    delete d.transacoes[0].gerados;
    const revisions=[{discountCents:0,reason:'Revisão anterior'}];
    Object.assign(invoice,{netAmountCents:19000,discountAmountCents:1000,discountRevisions:revisions,receivedAmountCents:20000});
    const earlier={...d.rentalInvoiceReceipts[0],id:'outra-baixa',transactionId:'outro-pix',amountCents:2000,paymentDate:'2026-12-02'};
    d.rentalInvoiceReceipts.push(earlier);
    const result=reverse(d);
    expect(result.resumo.ok,result.resumo.motivo).toBe(true);
    expect(result.data.rentalInvoices[0]).toMatchObject({netAmountCents:19000,discountAmountCents:1000,discountRevisions:revisions,
      receivedAmountCents:2000,openAmountCents:18000,status:'partially_paid'});
    expect(result.data.rentalInvoiceReceipts.at(-1)).toEqual(earlier);
  });
  it('bloqueia perfil sem autorização, restrições D4 e estorno sem motivo',()=>{
    const d=linked();
    const command={type:'REVERSE_RECONCILIATION',payload:{transactionId:'pix',expectedBatchVersion:d.transacoes[0].version,reason:'Conferência'}};
    for(const user of [actor,{...admin,obraId:'a'},{...admin,active:false}]){
      expect(applyReconciliationCommand(d,command,user).resumo.ok).toBe(false);
    }
    for(const restriction of ['desvincular-recebimento','estornar-recebimento']){
      expect(authorizeReconciliationCommand(d,command,{...admin,d4ActionRestrictions:[restriction]}).ok).toBe(false);
    }
    expect(reverse(d,{reason:'   '}).resumo.ok).toBe(false);
  });
});
const run=(d,patch={})=>{
  const group=suggestRentalCollections(d,d.transacoes[0])[0];
  return applyReconciliationCommand(d, {type:'LINK_RENTAL_COLLECTION',payload:{transactionId:'pix',
    groupKey:group?.key,invoices:group?.invoices,paymentId:'p',paymentVersion:0,confirmed:true,...patch}},actor);
};
const dre=(d,month)=>buildRequestedDreProjectionRows(d,[{year:2026,month,scope:'company_dre',includeMemorial:true}])[0].payload;

describe('vínculo de crédito conciliado a cobrança de locação',()=>{
  it('baixa as duas faturas, mantém um Pix e reconhece a receita uma vez',()=>{
    const before=make(),{data,resumo}=run(before);
    expect(resumo.ok,resumo.motivo).toBe(true);
    expect(data.payments).toHaveLength(1);
    expect(data.payments[0]).toMatchObject({id:'p',efeitoDRE:'vinculado'});
    expect(data.transacoes[0]).toMatchObject({id:'pix',data:'2026-12-02',valor:1180,vinculo:{tipo:'rentalInvoiceBatch'}});
    expect(rentalOperatingRows(data,'all','2026-12-03',x=>x)).toEqual([]);
    expect(data.rentalInvoiceReceipts.map(row=>row.amountCents)).toEqual([66000,52000]);
    expect(dre(data,10)).toMatchObject({receitaLocacoes:1180,entradasCaixa:0});
    expect(dre(data,11)).toMatchObject({receitaLocacoes:0,entradasCaixa:1180});
    expect(run(data).resumo.ok).toBe(false);
  });
  it('exige conferência explícita e versão atual das faturas',()=>{
    const d=make();
    expect(run(d,{confirmed:false}).data).toBe(d);
    const group=suggestRentalCollections(d,d.transacoes[0])[0];
    d.rentalInvoices[0].version++;
    expect(run(d,{invoices:group.invoices}).resumo.ok).toBe(false);
    for(const role of ['compras','rh','engenheiro']){
      expect(authorizeReconciliationCommand(d,{type:'LINK_RENTAL_COLLECTION',payload:{transactionId:'pix'}},{role}).ok).toBe(false);
    }
  });
  it('mantém fechamentos e alocações existentes',()=>{
    const d=make();
    d.fechamentosFinanceiros=[{competencia:'2026-11',status:'fechado'}];
    expect(run(d).data).toBe(d);
    delete d.fechamentosFinanceiros;
    d.reconciliationLinks=[{transactionId:'pix',status:'active'}];
    expect(run(d).data).toBe(d);
  });
});
