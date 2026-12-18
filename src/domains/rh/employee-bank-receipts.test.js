import {describe,it,expect} from 'vitest';
import {employeeBankReceipts} from './employee-bank-receipts.js';
import {registrarPagamentoEConciliar,desfazerConciliacao,marcarEstorno} from '../conciliacao/mutations.js';
import {applyCashAllocation} from '../conciliacao/cash-allocations.js';
import {buildFinancialLedger} from '../financeiro/ledger.js';
import {projectDataForUser} from '../../../server/data-projection.js';
import {authorizeSectionChanges} from '../../../server/section-authorizations.js';

const actor={id:'qa',nome:'Operador de teste',role:'admin'};
const fixture=()=>({employees:[{id:'e',name:'Pessoa teste',obra:'a',active:true}],obras:[{id:'a'}],
 transacoes:[{id:'t',valor:-1000,data:'2026-12-02',status:'pendente'}],
 titulosFolha:[{id:'f',employeeId:'e',competencia:'2026-11',liquido:1000,status:'em_aberto',rateiosPorObra:[{obraId:'a',valor:600},{obraId:'b',valor:400}],liquidacoes:[]}],pagamentosFolha:[]});
const confirm=data=>registrarPagamentoEConciliar(data,{transacaoId:'t',tipo:'tituloFolha',entidadeId:'f',operador:actor});

describe('recebidos bancários por funcionário',()=>{
 it('vínculo com funcionário visível não libera movimento de outra obra ou sugestão sem obra',()=>{
  const data=fixture();data.titulosFolha=[];
  data.pagamentosFolha=[{id:'p-b',employeeId:'e',obraId:'b',transacaoId:'t',valor:1000}];
  Object.assign(data.transacoes[0],{status:'conciliado',vinculo:{tipo:'funcionario',id:'e'}});
  data.transacoes.push({id:'unknown',valor:-50,status:'pendente',recebedorMaoObra:{employeeId:'e'}});
  const rh=projectDataForUser(data,{id:'rh',role:'rh',obraId:'a'});
  expect(rh.transacoes).toEqual([]);expect(rh.pagamentosFolha).toEqual([]);expect(rh.employeeBankReceiptLimitedIds).toEqual(['e']);
 });
 it('não aceita gravar o indicador derivado de acesso, inclusive por administrador',()=>{
  expect(authorizeSectionChanges(actor,{employeeBankReceiptLimitedIds:['e']})).toContain('somente leitura');
 });
 it('RH restrito lê título da sua obra e identifica histórico omitido sem expor rateio alheio',()=>{
  const base=fixture();base.titulosFolha[0].rateiosPorObra=[{obraId:'a',valor:1000}];
  const data=confirm(base).data;
  const scoped=projectDataForUser(data,{id:'rh',role:'rh',obraId:'a'});
  expect(employeeBankReceipts(scoped,'e').months[0].amountCents).toBe(100000);
  data.titulosFolha[0].rateiosPorObra=[{obraId:'a',valor:600},{obraId:'b',valor:400}];
  data.titulosFolha[0].obraId='a';
  const limited=projectDataForUser(data,{id:'rh',role:'rh',obraId:'a'});
  expect(limited.titulosFolha).toEqual([]);expect(limited.employeeBankReceiptLimitedIds).toEqual(['e']);
  expect(limited.reconciliationLinks).toEqual([]);
  expect(limited.transacoes).toEqual([]);
 });
 it('usa o escritor real e o mês bancário, sem multiplicar rateios ou espelho',()=>{
  const result=confirm(fixture());expect(result.resumo.ok).toBe(true);
  const data=result.data;data.pagamentosFolha.push({id:'mirror',employeeId:'e',transacaoId:'t',valor:1000,data:'2026-11-30'});
  const before=structuredClone(data),ledger=buildFinancialLedger(data);
  expect(employeeBankReceipts(data,'e').months).toMatchObject([{month:'2026-12',amountCents:100000,payments:[{competence:'2026-11',sourceId:'f',transactionId:'t'}]}]);
  expect(data).toEqual(before);expect(buildFinancialLedger(data)).toEqual(ledger);
 });
 it('não soma associação extra a parcela rateada de liquidação já conciliada diretamente',()=>{
  const data=confirm(fixture()).data;
  const event=buildFinancialLedger(data).events.find(item=>item.effect==='cash_out'&&item.sourceSubId?.endsWith('-rateio-1'));
  data.transacoes.push({id:'extra',valor:-400,data:'2026-12-03',status:'pendente'});
  data.reconciliationLinks=[{id:'ambiguous',kind:'existing_cash_allocation',eventId:event.id,transactionId:'extra',amountCents:40000,status:'active'}];
  const report=employeeBankReceipts(data,'e');
  expect(report.months[0].amountCents).toBe(100000);expect(report.unconfirmed).toBe(1);
 });
 it('separa pessoas e meses sem deduzir vínculo de nome ou Pix',()=>{
  const data=confirm(fixture()).data;
  data.transacoes.push({id:'suggestion',valor:-1000,data:'2026-12-02',status:'conciliado',recebedorMaoObra:{employeeId:'e'}});
  expect(employeeBankReceipts(data,'other').months).toEqual([]);
  expect(employeeBankReceipts(data,'e').months[0].amountCents).toBe(100000);
  data.transacoes.push({id:'november',valor:-500,data:'2026-11-20',status:'pendente'});
  const second=registrarPagamentoEConciliar(data,{transacaoId:'november',tipo:'funcionario',entidadeId:'e',obraId:'a',operador:actor});
  expect(second.resumo.ok).toBe(true);
  expect(employeeBankReceipts(second.data,'e').months.map(({month,amountCents})=>({month,amountCents}))).toEqual([
   {month:'2026-12',amountCents:100000},{month:'2026-11',amountCents:50000},
  ]);
 });
 it('desfazer conciliação retira o pagamento do total',()=>{
  const data=confirm(fixture()).data;
  const undone=desfazerConciliacao(data,'t',actor,'Teste de revisão');expect(undone.resumo.ok).toBe(true);
  expect(employeeBankReceipts(undone.data,'e').months).toEqual([]);
 });
 it.each(['2026-02-31','2026-13-01','inválida'])('não atribui mês a data inválida %s',date=>{
  const data=confirm(fixture()).data;data.transacoes[0].data=date;
  expect(employeeBankReceipts(data,'e')).toMatchObject({months:[],unconfirmed:1});
 });
 it('não soma pagamentos cancelados, créditos ou valores acima do banco',()=>{
  for(const patch of [{status:'pendente'},{valor:1000},{valor:-10}]){
   const data=confirm(fixture()).data;Object.assign(data.transacoes[0],patch);
   expect(employeeBankReceipts(data,'e').months).toEqual([]);
  }
 });
 it('cobre conciliação parcial real e desfaz somente a associação',()=>{
  const data=fixture();data.titulosFolha=[];data.pagamentosFolha=[{id:'p',employeeId:'e',valor:600,data:'2026-11-20'}];
  const first=applyCashAllocation(data,{transactionId:'t',eventId:'pagamento_folha:p:cash',amount:400,idempotencyKey:'test'},actor);
  expect(first.resumo.ok).toBe(true);
  expect(employeeBankReceipts(first.data,'e').months).toMatchObject([{month:'2026-12',amountCents:40000}]);
  expect(employeeBankReceipts(first.data,'e').unconfirmed).toBe(1);
  const completed=applyCashAllocation(first.data,{transactionId:'t',eventId:'pagamento_folha:p:cash',amount:200,idempotencyKey:'second'},actor);
  expect(completed.resumo.ok).toBe(true);
  expect(employeeBankReceipts(completed.data,'e')).toMatchObject({unconfirmed:0,months:[{amountCents:60000}]});
  const undone=applyCashAllocation(first.data,{transactionId:'t',allocationId:'cashlink_test',reason:'Teste'},actor,true);
  expect(undone.resumo.ok).toBe(true);expect(employeeBankReceipts(undone.data,'e').months).toEqual([]);
 });
 it('devolução vinculada exige conferência e chega ao RH sem liberar créditos alheios',()=>{
  const data=confirm(fixture()).data;data.transacoes.push({id:'refund',valor:100,data:'2026-12-03',status:'pendente'},{id:'private',valor:50,status:'conciliado'});
  const reversed=marcarEstorno(data,{transacaoId:'refund',transacaoOrigemId:'t',operador:actor});expect(reversed.resumo.ok).toBe(true);
  const rh=projectDataForUser(reversed.data,{id:'rh',role:'rh'});
  expect(rh.transacoes.map(item=>item.id)).toEqual(['t','refund']);
  expect(employeeBankReceipts(rh,'e')).toMatchObject({months:[],reversed:1});
  expect(projectDataForUser(reversed.data,{id:'engineer',role:'engenheiro'}).transacoes).toBeUndefined();
 });
 it('projeta para RH somente associações de folha autorizadas sem texto livre',()=>{
  const data=fixture();data.titulosFolha=[];data.pagamentosFolha=[{id:'p',employeeId:'e',valor:600,data:'2026-11-20'}];
  const linked=applyCashAllocation(data,{transactionId:'t',eventId:'pagamento_folha:p:cash',amount:400,idempotencyKey:'test'},actor).data;
  linked.reconciliationLinks[0].reason='Texto privado';linked.reconciliationLinks.push({...linked.reconciliationLinks[0],id:'private',sourceType:'nota_fiscal',sourceId:'private'});
  const rh=projectDataForUser(linked,{id:'rh',role:'rh'});
  expect(rh.reconciliationLinks).toHaveLength(1);expect(rh.reconciliationLinks[0]).not.toHaveProperty('reason');
  expect(employeeBankReceipts(rh,'e').months[0].amountCents).toBe(40000);
 });
});
