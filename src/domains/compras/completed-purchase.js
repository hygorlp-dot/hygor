import {applyPurchaseOrderCommand,PURCHASE_ORDER_COMMAND} from './purchase-order-commands.js';
import {montarRecebimento,quantidadesQueFaltam} from './receipt.js';
import {applyInvoiceCommand,INVOICE_COMMAND} from '../financeiro/invoice-commands.js';
import {applyPayablePaymentCommand,PAYABLE_PAYMENT_COMMAND,paymentProofFrom} from '../financeiro/payable-payment-commands.js';
import {invoiceImportConflicts} from '../financeiro/invoice-import-preview.js';
import {isFinancialDate,paymentBusinessDate} from '../financeiro/dates.js';
import {isDateInClosedPeriod,isCompetenceInClosedPeriod} from '../financeiro/workflows.js';
import {active,toCents} from '../financeiro/facts.js';
import {sumOrder} from '../financeiro/ledger.js';

const fail=reason=>({ok:false,reason});
const money=value=>Number.isSafeInteger(toCents(value))&&value>0&&toCents(value)/100===value;
const text=value=>String(value??'').trim();

// Somente o resultado final é entregue à persistência e à auditoria.
// As etapas usam os mesmos validadores dos lançamentos individuais.
export function recordCompletedPurchase(data,command,now,receive){
 const p=command.payload||{},id=text(p.pedidoId),nf=p.nota||{},paid=p.pagamento;
 const obraId=text(p.obraId),fornecedorId=text(p.fornecedorId),supplier=data.fornecedores?.find(f=>f.id===fornecedorId);
 const fiscal=command.actorRole==='admin';
 if(!command.actorId||(!fiscal&&command.actorRole!=='compras'))return fail('Perfil sem acesso a compras.');
 if(!/^[a-zA-Z0-9_-]{6,80}$/.test(id)||command.expectedVersion!==0||data.pedidos?.some(o=>o.id===id))return fail('Pedido inválido ou já registrado. Confira o histórico.');
 if(!supplier||supplier.ativo===false||!data.obras?.some(o=>o.id===obraId))return fail('Confira a obra e o fornecedor.');
 const dates=[p.data,nf.emissao,...(p.entrega?[p.entrega]:[]),...(paid?[paid.data]:[])];
 if(dates.some(d=>!isFinancialDate(d)||d>paymentBusinessDate(now)))return fail('Informe datas válidas até hoje para os fatos realizados.');
 if(dates.some(d=>isDateInClosedPeriod(data,d)||isCompetenceInClosedPeriod(data,d.slice(0,7))))return fail('Há uma data em período financeiro fechado.');
 if(p.entrega&&p.entrega<p.data)return fail('A entrega não pode ser anterior à compra.');
 if(nf.vencimento&&(!isFinancialDate(nf.vencimento)||nf.vencimento<nf.emissao))return fail('Confira o vencimento da nota.');
 if(!Array.isArray(p.itens)||!p.itens.length)return fail('Inclua ao menos um material.');
 const materials=new Map((data.materiais||[]).filter(m=>m.ativo!==false&&!m.deletedAt).map(m=>[m.id,m]));
 const itens=[];
 for(const item of p.itens){
  const material=materials.get(item?.materialId);
  if(!material||!Number.isFinite(item.qtd)||item.qtd<=0||!money(item.precoUnit)||toCents(item.qtd*item.precoUnit)<=0)
   return fail('Confira material, quantidade e preço de cada item.');
  const unit=material.unidade||'UN';
  itens.push({id:id+'-i'+itens.length,materialId:material.id,qtd:item.qtd,precoUnit:item.precoUnit,
   unidadeCompra:unit,unidadeRef:unit,fatorConversao:1});
 }
 const total=sumOrder({itens})/100;
 if(!money(nf.valor)||nf.valor!==total)return fail('O valor da nota precisa conferir com a soma dos itens.');
 if(!text(nf.numero)||text(nf.numero).length>40||text(nf.serie).length>20)return fail('Confira o número e a série da nota fiscal.');
 const reference={tipo:'nfe',numero:text(nf.numero),serie:text(nf.serie),emissao:nf.emissao,vencimento:nf.vencimento||'',valorBruto:total};
 const invoice={...reference,id:id+'-nf',obraId,pedidoId:id,fornecedorId,fornecedorNome:supplier.nome,categoria:'material'};
 const pending=(data.pedidos||[]).filter(o=>active(o)&&o.notaParaConferencia&&!data.notasFiscais?.some(n=>active(n)&&n.pedidoId===o.id)).map(o=>({...o.notaParaConferencia,fornecedorId:o.fornecedorId,id:o.id}));
 if(data.notasFiscais?.some(n=>n.id===invoice.id)||invoiceImportConflicts({...data,notasFiscais:[...(data.notasFiscais||[]),...pending]},invoice).duplicate)
  return fail('Já existe uma nota ativa ou um pedido com esta referência fiscal. Confira antes de lançar novamente.');
 const origem=paid?.origem||'empresa';
 if(paid&&(!money(paid.valor)||paid.valor>total||!['empresa','cliente_direto','caixa_obra'].includes(origem)))return fail('Confira a origem e o valor pago.');
 const order={id,obraId,fornecedorId,data:p.data,previsao:p.entrega||'',itens,origemPagamento:origem,
  status:'enviado',compraRealizada:true,...(!fiscal?{notaParaConferencia:reference}:{})};
 let result=applyPurchaseOrderCommand(data,{...command,type:PURCHASE_ORDER_COMMAND.PURCHASE_ORDER_SAVED,payload:{order}},now);
 if(!result.ok)return result;
 const warnings=[...result.summary.workflowWarnings];
 if(p.entrega){
  let seq=0;
  const receipt=montarRecebimento(order,quantidadesQueFaltam(order),{quando:p.entrega,novoId:()=>id+'-r'+seq++,descricao:'Compra já realizada'});
  if(!receipt.ok)return fail(receipt.erro);
  result=receive(result.data,{...command,expectedVersion:1,payload:{pedidoId:id,...receipt}},now);
  if(!result.ok)return result;
 }
 // O perfil de compras não publica notas. Entrega os dados ao Financeiro no pedido.
 if(fiscal){
  result=applyInvoiceCommand(result.data,{...command,type:INVOICE_COMMAND.INVOICE_SAVED,payload:{invoice}},now);
  if(!result.ok)return result;
 }
 if(paid){
  const transacaoId=text(paid.transacaoId);
  if(transacaoId){
   const tx=data.transacoes?.find(t=>t.id===transacaoId);
   if(!tx||tx.data!==paid.data||toCents(-Number(tx.valor))!==toCents(paid.valor)||origem!=='empresa')
    return fail('A data e o valor precisam corresponder à saída bancária.');
  }
  // O comprovante é opcional; quando vem, precisa ser um arquivo já enviado.
  const proof=paid.comprovante?paymentProofFrom(paid.comprovante,{id:command.actorId,nome:command.actorName},now):null;
  if(paid.comprovante&&!proof)return fail('Envie o arquivo do comprovante antes de confirmar.');
  const payment={id:id+'-pg',valor:paid.valor,data:paid.data,origem,transacaoId,referencia:text(paid.referencia),comprovantes:proof?[proof]:[]};
  result=applyPayablePaymentCommand(result.data,{...command,type:PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED,
   expectedVersion:fiscal||!p.entrega?1:2,payload:{targetType:fiscal?'nota':'pedido',targetId:fiscal?invoice.id:id,payment,workCashMovementId:id+'-cx',workspace:p.workspace,
    // Sem nota lançada o pagamento do pedido conta como adiantamento: o motivo explica que a nota está com o Financeiro.
    ...(!fiscal?{motivoAdiantamento:'Compra já realizada; nota em conferência pelo Financeiro.'}:{})}},now);
  if(!result.ok)return result;
  warnings.push(...(result.summary?.workflowWarnings||[]));
 }
 return {ok:true,data:result.data,entityId:id,summary:{pedidoId:id,notaId:fiscal?invoice.id:'',workflowWarnings:warnings}};
}
