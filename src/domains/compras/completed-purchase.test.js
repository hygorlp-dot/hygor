import {describe,it,expect} from 'vitest';
import {applyOperationalCommand,OPERATIONAL_COMMAND as C} from '../sync/operational-commands.js';
import {buildFinancialLedger,selectDRE,selectCashFlow,selectCommitments,selectAccountsPayable} from '../financeiro/ledger.js';
import {buildRequestedDreProjectionRows} from '../../../server/dre-projection.js';
import {validateOperationalCommandScope} from '../../../server/operational-command-policy.js';
import {authorizeOperationalCommand} from '../../../server/command-role-policy.js';

const base=()=>({obras:[{id:'o',name:'Obra'}],fornecedores:[{id:'f',nome:'Loja'}],
 materiais:[{id:'m',descricao:'Cimento',unidade:'SC'}],transacoes:[{id:'t',valor:-160,data:'2026-12-01',status:'pendente',descricao:'Loja'}]});
const paid={data:'2026-12-01',valor:160,origem:'empresa',transacaoId:'t'};
const cmd=(patch={},actorRole='admin')=>({type:C.COMPLETED_PURCHASE_RECORDED,idempotencyKey:'compra-realizada-0001',actorId:'u',actorName:'Operador',actorRole,now:'2026-12-05T15:00:00Z',expectedVersion:0,
 payload:{pedidoId:'pedido-001',obraId:'o',fornecedorId:'f',data:'2026-11-26',entrega:'2026-11-28',
 itens:[{materialId:'m',qtd:2,precoUnit:80}],nota:{numero:'100',serie:'1',emissao:'2026-11-27',vencimento:'2026-12-02',valor:160},pagamento:paid,...patch}});
const run=(patch={},data=base())=>applyOperationalCommand(data,cmd(patch));
describe('Compra já realizada',()=>{
 it('liga entrega, nota e baixa sem duplicar custo, caixa ou compromisso',()=>{
  const source=base(),res=run({},source);
  expect(res.ok,res.reason).toBe(true);
  const d=res.data,order=d.pedidos[0],nf=d.notasFiscais[0],ledger=buildFinancialLedger(d);
  expect(source).toEqual(base());
  expect(order).toMatchObject({data:'2026-11-26',criadoPorId:'u',itens:[{qtdRecebida:2}]});
  expect(d.movEstoque).toMatchObject([{pedidoId:order.id,qtd:2,data:'2026-11-28'}]);
  expect(nf).toMatchObject({pedidoId:order.id,status:'paga',pagamentos:[{transacaoId:'t'}]});
  expect(order.pagamentos[0].id).toBe(nf.pagamentos[0].id);
  expect(d.transacoes[0].status).toBe('conciliado');
  expect(selectDRE(ledger,{competence:'2026-11'}).costBySourceCents.nota_fiscal).toBe(16000);
  expect(selectCashFlow(ledger).cashOutCents).toBe(16000);
  expect(selectCommitments(ledger).balanceCents).toBe(0);
  expect(selectAccountsPayable(ledger).balanceCents).toBe(0);
  expect(buildRequestedDreProjectionRows(d,[{year:2026,month:10,scope:'o'}])[0].payload.comprasCost).toBe(160);
  expect(d.operationalCommandReceipts).toHaveLength(1);
  expect(run({},d)).toMatchObject({ok:true,idempotent:true,data:d});
  const retry=cmd({pedidoId:'pedido-002',pagamento:null});retry.idempotencyKey+='x';
  expect(applyOperationalCommand(d,retry)).toMatchObject({ok:false,reason:expect.stringMatching(/nota ativa/)});
 });
 it('guarda o comprovante enviado na baixa e recusa endereço que não seja de arquivo enviado',()=>{
  const comprovante={id:'doc-1',nome:'pix.pdf',url:'https://example.test/pix.pdf'};
  const res=run({pagamento:{...paid,comprovante}});
  expect(res.ok,res.reason).toBe(true);
  expect(res.data.notasFiscais[0].pagamentos[0].comprovantes).toMatchObject([{id:'doc-1',enviadoPorId:'u'}]);
  // O perfil de compras recebe do OneDrive a rota autenticada, não um endereço https.
  const rota='/api/microsoft/onedrive?action=file&companyId=c&driveId=d&itemId=i&sig=s';
  const compras=applyOperationalCommand(base(),cmd({pagamento:{data:'2026-12-01',valor:160,origem:'empresa',comprovante:{...comprovante,url:rota}}},'compras'));
  expect(compras.ok,compras.reason).toBe(true);
  expect(compras.data.pedidos[0].pagamentos[0].comprovantes).toMatchObject([{url:rota}]);
  expect(res.data.pedidos[0].pagamentos[0].comprovantes).toMatchObject([{id:'doc-1'}]);
  expect(run({pagamento:{...paid,comprovante:{...comprovante,url:'http://example.test/pix.pdf'}}})).toMatchObject({ok:false,reason:'Envie o arquivo do comprovante antes de confirmar.'});
  expect(run().data.notasFiscais[0].pagamentos[0].comprovantes).toEqual([]);
 });
 it('mantém entrega e pagamento pendentes e admite baixa parcial',()=>{
  const pending=run({entrega:'',pagamento:null}).data;
  expect(pending.movEstoque||[]).toEqual([]);
  expect(selectAccountsPayable(buildFinancialLedger(pending)).balanceCents).toBe(16000);
  const partial=run({pagamento:{...paid,transacaoId:'',valor:50}}).data;
  expect(selectAccountsPayable(buildFinancialLedger(partial)).balanceCents).toBe(11000);
 });
 it('preserva o limite fiscal de Suprimentos e impede repetir a referência',()=>{
  const first=applyOperationalCommand(base(),cmd({pagamento:null},'compras'));
  expect(first.ok,first.reason).toBe(true);
  expect(first.data.notasFiscais||[]).toEqual([]);
  expect(first.data.pedidos[0].notaParaConferencia.numero).toBe('100');
  const again=cmd({pedidoId:'pedido-002',pagamento:null},'compras');again.idempotencyKey+='2';
  expect(applyOperationalCommand(first.data,again).ok).toBe(false);
 });
 it('compras paga, Financeiro lança a nota e aloca sem dobrar caixa nem aviso de adiantamento sem motivo',()=>{
  const first=applyOperationalCommand(base(),cmd({pagamento:{...paid,transacaoId:''}},'compras'));
  expect(first.ok,first.reason).toBe(true);
  const order=first.data.pedidos[0],ref=order.notaParaConferencia;
  expect(order.pagamentos[0].motivoAdiantamento).toMatch(/nota em conferência/);
  expect(buildFinancialLedger(first.data).issues.map(i=>i.code)).not.toContain('ADVANCE_REASON_MISSING');
  const invoice={id:'nf-1',obraId:'o',pedidoId:order.id,fornecedorId:'f',fornecedorNome:'Loja',tipo:'nfe',numero:ref.numero,serie:ref.serie,
   emissao:ref.emissao,vencimento:ref.vencimento,valorBruto:ref.valorBruto,valorLiquido:ref.valorBruto,categoria:'material'};
  const noted=applyOperationalCommand(first.data,{type:'NOTA_FISCAL_SALVA',idempotencyKey:'nota-fiscal-salva-0001',actorId:'fin',actorName:'Fin',
   actorRole:'financeiro',now:'2026-12-06T10:00:00Z',expectedVersion:0,payload:{invoice}});
  expect(noted.ok,noted.reason).toBe(true);
  const nota=noted.data.notasFiscais[0];
  const alloc=applyOperationalCommand(noted.data,{type:'ADIANTAMENTO_PEDIDO_ALOCADO',idempotencyKey:'adiant-alocado-00001',actorId:'fin',actorName:'Fin',
   actorRole:'financeiro',now:'2026-12-06T11:00:00Z',expectedVersion:nota.version,
   payload:{targetId:nota.id,paymentId:order.pagamentos[0].id,orderVersion:noted.data.pedidos[0].version,valor:160,allocationId:'aloc-1'}});
  expect(alloc.ok,alloc.reason).toBe(true);
  const ledger=buildFinancialLedger(alloc.data);
  expect(selectDRE(ledger,{competence:'2026-11'}).costBySourceCents.nota_fiscal).toBe(16000);
  expect(selectCashFlow(ledger).cashOutCents).toBe(16000);
  expect(selectAccountsPayable(ledger).balanceCents).toBe(0);
  // Nota lançada: a referência guardada no pedido deixa de bloquear outra compra com o mesmo número corrigido.
  const other=cmd({pedidoId:'pedido-003',pagamento:null},'compras');other.idempotencyKey+='3';
  const renamed={...alloc.data,notasFiscais:alloc.data.notasFiscais.map(n=>({...n,numero:'101'}))};
  expect(applyOperationalCommand(renamed,other).ok).toBe(true);
 });
 it('confere perfil e escopo no servidor',()=>{
  const command=cmd(),data=base();
  expect(authorizeOperationalCommand(command.type,'engenheiro').status).toBe(403);
  expect(authorizeOperationalCommand(command.type,'compras').ok).toBe(true);
  const check=user=>validateOperationalCommandScope({user,data,command}).ok;
  expect(check({id:'u',role:'admin'})).toBe(true);
  expect(check({id:'u',role:'compras',obraId:'outra'})).toBe(false);
  expect(check({id:'u',role:'compras'})).toBe(false);
  expect(check({id:'u',role:'compras',accessTabs:[]})).toBe(false);
 });
 it.each([
  [{data:'2026-12-31'}], [{entrega:'2026-11-25'}], [{itens:[]}], [{nota:{...cmd().payload.nota,valor:159}}],
  [{pagamento:{...paid,valor:159.99}}],[{pagamento:{...paid,data:'2026-11-30'}}],
  [{},{transacoes:[{...base().transacoes[0],status:'conciliado'}]}],
  [{},{fechamentosFinanceiros:[{dataInicio:'2026-11-28',dataFim:'2026-11-28',status:'fechado'}]}],
  [{},{pedidos:[{id:'pedido-001'}]}]
 ])('recusa inconsistência sem gravação parcial (%#)',(patch,extra)=>{
  const source={...base(),...extra},before=structuredClone(source);
  expect(run(patch,source)).toMatchObject({ok:false});
  expect(source).toEqual(before);
 });
});
