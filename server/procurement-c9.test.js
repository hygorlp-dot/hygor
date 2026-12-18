import {expect,it,vi} from 'vitest';
import {applyOperationalCommand,OPERATIONAL_COMMAND as CMD} from '../src/domains/sync/operational-commands.js';
import {montarRecebimento} from '../src/domains/compras/receipt.js';
import {LOCAL_MESSAGE_MODE,messageDraftItems,readLocalMessage} from '../src/domains/compras/message-request.js';
import {buildFinancialLedger,selectAccountsPayable,selectCashFlow,selectCommitments,selectDRE} from '../src/domains/financeiro/ledger.js';
import {authorizeOperationalCommand} from './command-role-policy.js';
import {validateOperationalCommandScope} from './operational-command-policy.js';
import {validateProcurementChain} from './procurement-chain-policy.js';
import {applyReconciliationCommand,RECONCILIATION_COMMAND as BANK} from './reconciliation-command.js';
import {buildRequestedDreProjectionRows} from './dre-projection.js';
import {buildWorkDreCostEvidence} from './work-dre-cost-evidence.js';
import {forecastCash} from '../src/domains/financeiro/cash-forecast.js';
import {FUTURE_PAYMENT_DATE_ERROR} from '../src/domains/financeiro/dates.js';

it('C9 homologa uma compra da entrada assistida à conciliação e estorno mantendo obra e competência',()=>{
 const buyer={id:'buyer',nome:'Compras QA',role:'compras',active:true};
 const engineer={id:'engineer',nome:'Engenharia QA',role:'engenheiro',obraId:'a',active:true};
 const finance={id:'finance',nome:'Financeiro QA',role:'financeiro',active:true};
 const admin={id:'admin',nome:'Almoxarifado QA',role:'admin',active:true};
 const material={id:'cement',descricao:'Cimento CP II',unidade:'KG',precoMedio:2,ativo:true};
 const source='Cimento CP II; 200; KG';
 const [imported]=messageDraftItems({itens:[readLocalMessage(source)[0].item]},[material],()=> 'request-line');
 const item={...imported,entradaAssistida:'catalogo',quantidade:10,unidadeCompra:'SC',fatorConversao:20};
 let state={usuarios:[buyer,engineer,finance,admin],obras:[{id:'a',name:'Alameda',engineerId:engineer.id},{id:'b',name:'Horizonte'},{id:'c',name:'Controle'}],
  materiais:[material],fornecedores:[{id:'supplier',nome:'Depósito QA'},{id:'alternate',nome:'Concorrente QA'}]};
 const make=(type,payload,actor,expectedVersion=0,day='2026-10-23')=>({type,payload,expectedVersion,
  actorId:actor.id,actorRole:actor.role,actorName:actor.nome,actorObraId:actor.obraId||'',
  idempotencyKey:`c9-${type}-${payload.invoice?.id||payload.payment?.id||'operation'}`,now:`${day}T15:00:00Z`});
 const send=(command,actor)=>{
  expect(authorizeOperationalCommand(command.type,actor.role).ok).toBe(true);
  expect(validateOperationalCommandScope({data:state,command,user:actor}).ok).toBe(true);
  const result=applyOperationalCommand(state,command);
  expect(result.ok,result.reason).toBe(true);
  state=result.data;
  return result;
 };
 const ledger=()=>buildFinancialLedger(state);
 const scopes=['a','b','c'].flatMap(scope=>[9,10].map(month=>({scope,year:2026,month})));
 const dre=()=>buildRequestedDreProjectionRows(state,scopes).map(row=>row.payload.totalCustos);
 const request=make(CMD.PURCHASE_REQUEST_SAVED,{request:{id:'request-a',obraId:'a',necessidade:'2026-10-31',
  origemMensagem:{texto:source,modo:LOCAL_MESSAGE_MODE,arquivoNome:'compra-c9.txt',linhasIncluidas:[1]},itens:[item]}},buyer);
 send(request,buyer);
 expect(send(request,buyer).idempotent).toBe(true);
 expect(state.solicitacoesCompra).toHaveLength(1);
 const instance=state.instanciasAprovacao[0];
 const approve=make(CMD.APPROVAL_DECISION_RECORDED,{instanciaId:instance.id,
  etapaId:instance.resultadosEtapas.find(row=>row.status==='em_andamento').etapaId,decisao:'aprovado'},engineer);
 expect(validateOperationalCommandScope({data:state,command:approve,user:{...engineer,obraId:'b'}}).ok).toBe(false);
 send(approve,engineer);
 expect(state.instanciasAprovacao[0].status).toBe('aprovada');
 expect(ledger().events).toHaveLength(0);

 const quote=make(CMD.QUOTATION_SAVED,{quote:{id:'quote-a',obraId:'a',solicitacaoId:'request-a',data:'2026-10-23',
  itens:[{id:'quote-line',materialId:'cement',qtd:10,unidadeRef:'KG',unidadeCompra:'SC',fatorConversao:20,solicitacaoItemId:'request-line'}],
  propostas:[{id:'win',fornecedorId:'supplier',prazoDias:3,precos:{'quote-line':20}},
   {id:'lose',fornecedorId:'alternate',prazoDias:4,precos:{'quote-line':25}}]}},buyer);
 send(quote,buyer);
 send(make(CMD.QUOTE_MAP_DECIDED,{quoteId:'quote-a',choices:{'quote-line':'win'},date:'2026-10-23',
  orders:{supplier:{orderId:'order-a',number:'PC-C9-A'}}},buyer,state.cotacoes[0].version),buyer);
 const order=()=>state.pedidos.find(row=>row.id==='order-a');
 send(make(CMD.PURCHASE_ORDER_SENT_TO_SUPPLIER,{orderId:order().id,channel:'impresso',destination:'Balcão fictício'},buyer,order().version),buyer);
 send(make(CMD.PURCHASE_ORDER_SUPPLIER_ACCEPTED,{orderId:order().id,acceptedBy:'Fornecedor QA',acceptedAt:'2026-10-23',channel:'documento'},buyer,order().version),buyer);
 expect(order()).toMatchObject({obraId:'a',solicitacaoId:'request-a',cotacaoId:'quote-a',aceiteFornecedor:{nome:'Fornecedor QA'}});
 expect(selectCommitments(ledger(),{obraId:'a'}).balanceCents).toBe(20000);
 expect(dre()).toEqual([0,0,0,0,0,0]);

 let sequence=0;
 const line=order().itens[0];
 const receipt=montarRecebimento(order(),{[line.id]:6},{quando:'2026-10-24',novoId:()=>`receipt-${++sequence}`,descricao:'Entrega parcial QA'});
 expect(receipt.ok,receipt.error).toBe(true);
 const receiving=make(CMD.PURCHASE_RECEIPT_RECORDED,{pedidoId:order().id,
  receivedQuantities:receipt.receivedQuantities,stockEntries:receipt.stockEntries},admin,order().version,'2026-10-24');
 send(receiving,admin);
 expect(send(receiving,admin).idempotent).toBe(true);
 expect(state.movEstoque).toMatchObject([{obraId:'a',pedidoId:'order-a',qtd:120,qtdCompra:6}]);
 expect(order().itens[0].qtdRecebida).toBe(6);
 expect(dre()).toEqual([0,0,0,0,0,0]);

 const invoice=(id,obraId,valorBruto,pedidoId='')=>({id,numero:id.toUpperCase(),tipo:'nfe',obraId,pedidoId,
  fornecedorId:'supplier',emissao:'2026-10-25',competencia:'2026-10',vencimento:'2026-11-15',valorBruto,retencoes:{},rateios:[],documentos:[]});
 send(make(CMD.INVOICE_SAVED,{invoice:invoice('nf-a','a',120,'order-a')},finance,0,'2026-10-25'),finance);
 send(make(CMD.INVOICE_SAVED,{invoice:invoice('nf-b','b',90)},finance,0,'2026-10-25'),finance);
 const note=()=>state.notasFiscais.find(row=>row.id==='nf-a');
 send(make(CMD.INVOICE_APPROVED,{invoiceId:note().id},finance,note().version,'2026-10-26'),finance);
 expect(validateProcurementChain(state)).toBe('');
 expect(dre()).toEqual([120,0,90,0,0,0]);
 expect(selectCommitments(ledger(),{obraId:'a'}).balanceCents).toBe(8000);
 expect(selectAccountsPayable(ledger(),{obraId:'a'}).balanceCents).toBe(12000);
 expect(buildWorkDreCostEvidence(state,{obraId:'a',year:2026,month:9,sourceType:'nota_fiscal',sourceIds:['nf-a']}).rows)
  .toMatchObject([{sourceId:'nf-a',currentCents:12000}]);

 const paymentCommand=(id,value,origem)=>make(CMD.PAYABLE_PAYMENT_RECORDED,{targetType:'nota',targetId:note().id,
  payment:{id,data:'2026-11-04',valor:value,origem}},finance,note().version,'2026-11-04');
 // P04: já virou o dia em UTC, mas na Bahia ainda é 03/11.
 const beforeFuture=structuredClone(state);
 const future=applyOperationalCommand(state,{...paymentCommand('bank-paid',80,'empresa'),now:'2026-11-04T02:59:59Z'});
 expect(future).toMatchObject({ok:false,reason:FUTURE_PAYMENT_DATE_ERROR});
 expect(state).toEqual(beforeFuture);
 expect(selectAccountsPayable(ledger(),{obraId:'a'}).balanceCents).toBe(12000);
 const forecast=forecastCash(state,ledger(),{obraId:'a',today:'2026-11-03'});
 expect(forecast.rows.find(row=>row.date==='2026-11-15').outgoing).toBe(12000);
 expect(selectCashFlow(ledger(),{obraId:'a',startDate:'2026-11-01',endDate:'2026-11-30'}).cashOutCents).toBe(0);
 expect(dre()).toEqual([120,0,90,0,0,0]);
 const futureDebit={...state,transacoes:[{id:'future-tx',obraId:'a',data:'2026-11-04',valor:-80,status:'pendente'}]};
 vi.setSystemTime(new Date('2026-11-04T02:59:59Z'));
 try{
  const denied=applyReconciliationCommand(futureDebit,{type:BANK.CONFIRM_PAYMENT,payload:{transactionId:'future-tx',targetType:'nota',targetId:note().id}},finance);
  expect(denied.resumo).toMatchObject({ok:false,motivo:FUTURE_PAYMENT_DATE_ERROR});
  expect(denied.data).toEqual(futureDebit);
 }finally{vi.useRealTimers();}

 const pay=(id,value,origem)=>send({...paymentCommand(id,value,origem),now:'2026-11-04T03:00:00Z'},finance);
 pay('bank-paid',80,'empresa');pay('client-paid',40,'cliente_direto');
 state={...state,transacoes:[{id:'tx-a',obraId:'a',data:'2026-11-04',valor:-80,status:'pendente',descricao:'Saída fornecedor QA'}]};
 const bank=(type,payload)=>{const result=applyReconciliationCommand(state,{type,payload},finance);
  expect(result.resumo.ok,result.resumo.motivo).toBe(true);state=result.data;};
 bank(BANK.LINK_EXISTING_PAYMENT,{transactionId:'tx-a',targetType:'nota',targetId:note().id,paymentId:'bank-paid'});
 expect(state.transacoes[0]).toMatchObject({status:'conciliado',vinculo:{id:'nf-a',pagamentoId:'bank-paid'}});
 expect(state.notasFiscais.find(row=>row.id==='nf-b').pagamentos||[]).toEqual([]);
 expect(selectAccountsPayable(ledger(),{obraId:'a'}).balanceCents).toBe(0);
 const november={obraId:'a',startDate:'2026-11-01',endDate:'2026-11-30'};
 expect(selectCashFlow(ledger(),november)).toMatchObject({cashOutCents:8000,thirdPartyPaidCents:4000});
 expect(selectDRE(ledger(),{obraId:'a',competence:'2026-11'}).costCents).toBe(0);
 expect(dre()).toEqual([120,0,90,0,0,0]);

 const reversal=()=>make(CMD.PAYABLE_PAYMENT_REVERSED,{targetType:'nota',targetId:note().id,
  paymentId:'bank-paid',reason:'Teste de reversão C9'},finance,note().version,'2026-11-04');
 expect(applyOperationalCommand(state,reversal()).ok).toBe(false);
 bank(BANK.REVERSE_RECONCILIATION,{transactionId:'tx-a',reason:'Desvincular débito de teste'});
 expect(selectAccountsPayable(ledger(),{obraId:'a'}).balanceCents).toBe(0);
 send(reversal(),finance);
 expect(selectAccountsPayable(ledger(),{obraId:'a'}).balanceCents).toBe(8000);
 expect(selectCashFlow(ledger(),november)).toMatchObject({cashOutCents:0,thirdPartyPaidCents:4000});
 expect(dre()).toEqual([120,0,90,0,0,0]);
 expect(state.movEstoque).toHaveLength(1);
});
