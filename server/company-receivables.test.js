import {describe,expect,it} from 'vitest';
import {applyReconciliationCommand} from './reconciliation-command.js';
import {authorizeReconciliationCommand} from './reconciliation-policy.js';
import {projectDataForUser} from './data-projection.js';
import {authorizeSectionChanges} from './section-authorizations.js';
import {buildFinancialLedger,selectDRE,selectCashFlow} from '../src/domains/financeiro/ledger.js';
import {openCompanyReceivables} from '../src/domains/financeiro/company-receivables.js';
import {cashThirteenWeeks} from '../src/domains/financeiro/management-forecasts.js';
import {todayQueues} from '../src/domains/financeiro/workspace.js';
import {buildRequestedDreProjectionRows} from './dre-projection.js';

const user={id:'qa',nome:'Financeiro QA',role:'financeiro'};
const bank=(id,valor)=>({id,valor,data:'2028-01-31',descricao:'Pix recebido',status:'pendente'});
const base={usuarios:[user],transacoes:[bank('p1',20),bank('p2',80.55),bank('p3',200)],despesasEmpresa:[{id:'aluguel',competencia:'2028-01',valor:500,categoria:'aluguel'}]};
const create=(kind,extra={})=>({type:'CREATE_COMPANY_RECEIVABLE',idempotencyKey:'recebivel-qa-00000001',payload:{kind,payer:'Sócio QA',description:'Projeto QA',amountCents:10055,dueDate:'2028-01-31',occurrences:3,...extra}});
const settle=(transactionId,titleId)=>({type:'SETTLE_COMPANY_RECEIVABLE',payload:{transactionId,titleId}});
const run=(data,cmd)=>applyReconciliationCommand(data,cmd,user);
const ledger=data=>buildFinancialLedger(data);
const forecast=data=>cashThirteenWeeks(data,ledger(data),{today:'2028-01-31',obraId:'all'});
describe('Previsão e baixa de recebíveis da empresa',()=>{
  it.each(['servico','aporte_socio','rateio_sala'])('%s atravessa a carteira, o caixa e o DRE uma única vez',kind=>{
    const request=create(kind), registered=run(base,request);
    expect(registered.resumo.ok).toBe(true);
    const data=registered.data,id=request.idempotencyKey;
    expect(data.companyReceivables.map(item=>item.dueDate)).toEqual(['2028-01-31','2028-02-29','2028-03-31']);
    expect(run(data,request).resumo.ok).toBe(false);
    expect(forecast(data).incoming).toBe(30165);
    expect(todayQueues(data,ledger(data),'all','2028-01-31').find(q=>q.id==='receiveToday').amountCents).toBe(10055);
    expect(selectDRE(ledger(data))).toEqual(selectDRE(ledger(base)));
    expect(run(data,settle('p3',id)).resumo.ok).toBe(false);
    const partial=run(data,settle('p1',id));
    expect(partial.resumo.balanceCents).toBe(8055);
    expect(run(partial.data,settle('p1',id)).resumo.ok).toBe(false);
    const paid=run(partial.data,settle('p2',id));
    expect(paid.resumo.balanceCents).toBe(0);
    expect(openCompanyReceivables(paid.data)).toHaveLength(2);
    expect(forecast(paid.data).incoming).toBe(20110);
    expect(selectCashFlow(ledger(paid.data)).cashInCents).toBe(10055);
    expect(selectDRE(ledger(paid.data)).revenueCents).toBe(kind==='servico'?10055:0);
    const [projection]=buildRequestedDreProjectionRows(paid.data,[{year:2028,month:0,scope:'company_dre'}]);
    expect(projection.payload).toMatchObject({faturamentoTotal:kind==='servico'?100.55:0,entradasCaixa:100.55});
    expect(paid.data.despesasEmpresa).toBe(base.despesasEmpresa);
    const undo=run(paid.data,{type:'REVERSE_RECONCILIATION',payload:{transactionId:'p1',reason:'Correção de teste'}});
    expect(openCompanyReceivables(undo.data).find(item=>item.sourceId===id)?.amountCents).toBe(2000);
    expect(selectDRE(ledger(undo.data)).revenueCents).toBe(kind==='servico'?8055:0);
    expect(undo.data.transacoes[0].rateios).toEqual([]);
  });
  it('valida o cadastro, os perfis e o acesso ao título',()=>{
    for(const invalid of [{amountCents:0},{amountCents:25.5},{dueDate:'2027-02-29'},{payer:' '},{occurrences:121},{description:''}]){
      expect(run(base,create('servico',invalid)).data).toBe(base);
    }
    const command=create('aporte_socio'), data=run(base,command).data;
    for(const u of [{...user,obraId:'outra'},{...user,role:'rh'},{...user,role:'engenheiro'}]){
      expect(authorizeReconciliationCommand({},command,u).ok).toBe(false);
      expect(authorizeReconciliationCommand({},settle('p1','id'),u).ok).toBe(false);
      expect(projectDataForUser(data,u)).not.toHaveProperty('companyReceivables');
    }
    expect(authorizeSectionChanges(user,{companyReceivables:[]})).toBeTruthy();
    const single=run(base,create('servico',{occurrences:1})).data;
    expect(single.companyReceivables).toHaveLength(1);
    expect(run({...single,payments:[{transacaoId:'p1',amount:20}]},settle('p1',single.companyReceivables[0].id)).resumo.ok).toBe(false);
    expect(run({...single,medicoes:[{id:'m',recebimentos:[{transacaoId:'p1',valor:20}]}]},settle('p1',single.companyReceivables[0].id)).resumo.ok).toBe(false);
  });
});
