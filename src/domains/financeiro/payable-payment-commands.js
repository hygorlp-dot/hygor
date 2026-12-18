import {availableOrderPayments,orderPaymentLinks} from './order-payment-links.js';
import {FUTURE_PAYMENT_DATE_ERROR,isFinancialDate,isFuturePaymentDate,paymentBusinessDate} from './dates.js';
import {
  saldoPagamentoPedido,
  totalPedido,
} from "../compras/calculations.js";
import { vincularPagamentoExistente } from "../conciliacao/mutations.js";
import { active, toCents } from "./facts.js";
import { isPayableOrigin } from "./payable-origin.js";
import { saldoPagamentoNotaCentavos } from "./payables.js";
import {
  applyWorkCashCommand,
  cancelWorkCashMovementFromPayment,
  WORK_CASH_COMMAND,
} from "./work-cash-commands.js";
import { isDateInClosedPeriod } from "./workflows.js";
import { validatePurchasePayment } from "./purchase-payment-validation.js";
import {pixIds, pixRecords} from "./fiscal-payment-identities.js";
import {financialDocumentUrl} from "./document-links.js";

export const PAYABLE_PAYMENT_COMMAND=Object.freeze({
  PAYABLE_PAYMENT_RECORDED:"PAGAMENTO_OBRIGACAO_REGISTRADO",
  ORDER_PAYMENT_ALLOCATED:"ADIANTAMENTO_PEDIDO_ALOCADO",
  PURCHASE_PAYMENT_RECLASSIFIED:"PAGAMENTO_COMPRA_RECLASSIFICADO",
  PAYABLE_PAYMENT_REVERSED:"PAGAMENTO_OBRIGACAO_ESTORNADO",
  PAYABLE_PAYMENT_PROOF_ATTACHED:"COMPROVANTE_PAGAMENTO_ANEXADO",
});
export const MAX_PAYMENT_PROOFS=10;
export const PAYABLE_PAYMENT_COMMAND_TYPES=new Set(Object.values(PAYABLE_PAYMENT_COMMAND));

export const paymentBankDebitAvailable=transaction=>
 Boolean(transaction&&active(transaction)&&!transaction.importReversal
  &&!['conciliado','ignorado'].includes(transaction.status)&&Number(transaction.valor)<0);

const fail=reason=>({ok:false,reason});
const versionOf=item=>Number(item?.version||0);
const validDate=isFinancialDate;
const validOrigin=isPayableOrigin;
const collections={pedido:"pedidos",nota:"notasFiscais"};
const targetBy=(data,type,id)=>(data?.[collections[type]]||[]).find(item=>String(item.id)===String(id));
const paymentBy=(target,id)=>(target?.pagamentos||[]).find(item=>String(item.id)===String(id));
const replace=(items,id,value)=>(items||[]).map(item=>String(item.id)===String(id)?value:item);
const activePayments=target=>(target?.pagamentos||[]).filter(active);
const noteStatusAfterPayment=(note,payments)=>saldoPagamentoNotaCentavos({...note,pagamentos:payments})===0
  ?"paga":note.status==="paga"?(note.conferenciaFiscalPendente?"recebida":"aprovada"):note.status;
const actorOf=command=>({id:String(command.actorId||""),nome:String(command.actorName||"")});
const actorName=actor=>actor.nome||"Usuário autenticado";
const paymentIdUsed=(data,id)=>
  [...(data?.pedidos||[]),...(data?.notasFiscais||[])]
    .some(target=>(target.pagamentos||[]).some(payment=>String(payment.id)===id));
const transactionUsed=(data,id)=>
  [...(data?.pedidos||[]),...(data?.notasFiscais||[])]
    .some(target=>activePayments(target).some(payment=>String(payment.transacaoId||"")===id));
const updateWorkspace=(data,obraId,workspace)=>{
  if(!workspace||typeof workspace!=="object")return data;
  return {
    ...data,
    obras:(data.obras||[]).map(obra=>String(obra.id)!==String(obraId)?obra:{
      ...obra,
      oneDriveDriveId:String(workspace.driveId||obra.oneDriveDriveId||""),
      oneDriveFolderId:String(workspace.folderId||obra.oneDriveFolderId||""),
      oneDriveFolders:workspace.folders&&typeof workspace.folders==="object"
        ?workspace.folders:obra.oneDriveFolders,
      oneDriveUrl:String(workspace.webUrl||obra.oneDriveUrl||""),
    }),
  };
};
const updateTarget=(data,type,id,value)=>({
  ...data,[collections[type]]:replace(data[collections[type]],id,value),
});
const cashMovementForPayment=(data,paymentId)=>
  (data?.caixaObra||[]).find(item=>String(item.pagamentoId||"")===String(paymentId)&&active(item));
const transactionForPayment=(data,payment)=>
  payment?.transacaoId?(data?.transacoes||[]).find(item=>String(item.id)===String(payment.transacaoId)):null;
const blockLinkedTransaction=(data,payment)=>
  transactionForPayment(data,payment)?.status==="conciliado"
    ?"Desfaça a conciliação bancária antes de reclassificar ou estornar este pagamento.":"";

// A baixa do pedido que espelha uma baixa de nota leva o comprovante também à nota.
export const paymentProofTouchesInvoice=(data={},payload={})=>payload.targetType==="nota"||
  Boolean(paymentBy(targetBy(data,"pedido",payload.targetId),payload.paymentId)?.notaFiscalId);

export const payablePaymentCommandObraId=(data={},command={})=>{
  const payload=command.payload||{};
  const type=command.type===PAYABLE_PAYMENT_COMMAND.ORDER_PAYMENT_ALLOCATED?"nota":payload.targetType||"pedido";
  return String(targetBy(data,type,payload.targetId)?.obraId||payload.obraId||"");
};

const appendAdjustment=(target,{id,reason,summary,actor,now})=>({
  ...target,
  ajustes:[...(target.ajustes||[]),{
    id,motivo:reason,usuarioId:actor.id,usuario:actorName(actor),criadoEm:now,
    totalAnterior:totalPedido(target),totalNovo:totalPedido(target),resumo:summary,
  }],
});

const buildPayment=(raw,actor,now)=>({
  ...raw,
  pedidoPagamentoId:"",
  id:String(raw.id||""),data:String(raw.data||""),valor:Number(raw.valor),
  origem:String(raw.origem||""),conciliado:Boolean(raw.transacaoId)&&raw.origem==="empresa",
  transacaoId:raw.origem==="empresa"?String(raw.transacaoId||""):"",
  referencia:String(raw.referencia||""),observacao:String(raw.observacao||""),
  comprovantes:Array.isArray(raw.comprovantes)?raw.comprovantes:[],
  status:"ativo",version:1,
  registradoPorId:actor.id,registradoPor:actorName(actor),registradoEm:now,
  updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor),
});

export function checkPaymentPix(data,raw) {
  const offered=pixIds(raw);
  if(String(raw.e2eId||raw.endToEndId||"").trim()&&!offered.length)
    return {error:"Informe o ID de ponta a ponta do Pix com 32 caracteres."};
  const transactionId=String(raw.transacaoId||"");
  const transaction=transactionId?(data.transacoes||[]).find(item=>String(item.id)===transactionId):null;
  const ids=[...new Set([...offered,...pixIds(transaction)])];
  if(ids.length>1)return {error:"O ID Pix informado diverge do identificador da saída bancária."};
  const existing=pixRecords(data,ids[0]);
  if(existing.payments.length)return {error:"Este ID Pix já consta de um pagamento. Consulte o registro ou aloque o adiantamento existente."};
  if(existing.transactions.length>1)return {error:"Há mais de um movimento com este ID Pix. Confira a Conciliação."};
  if(existing.transactions.length&&String(existing.transactions[0].id)!==transactionId)
    return {error:"Este ID Pix já consta do extrato. Confira e selecione a saída bancária correspondente."};
  return {id:ids[0],transaction,transactionId};
}

const updatePaidTarget=(type,target,payment,actor,now)=>{
  const payments=[...(target.pagamentos||[]),payment];
  if(type==="nota")return {
    ...target,pagamentos:payments,status:noteStatusAfterPayment(target,payments),
    conferenciaFiscalPendente:Boolean(target.conferenciaFiscalPendente||payment.conferenciaFiscalPendente),
    transacaoId:payment.transacaoId||target.transacaoId||"",
    atualizadoEm:now,version:versionOf(target)+1,
    updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor),
  };
  const settled=payments.filter(active).reduce((sum,item)=>sum+Number(item.valor||0),0)>=totalPedido(target)-0.01;
  return {
    ...target,pagamentos:payments,origemPagamento:payment.origem,
    liberadoEntregaEm:settled?now:target.liberadoEntregaEm||"",
    liberadoEntregaPor:settled?actorName(actor):target.liberadoEntregaPor||"",
    version:versionOf(target)+1,updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor),
  };
};

const validateBase=({data,command,target,type,actor})=>{
  if(!actor.id)return "Sessão do usuário indisponível para registrar o pagamento.";
  if(!collections[type])return "Tipo de obrigação inválido.";
  if(!target)return "A obrigação financeira não foi encontrada.";
  if(!active(target)&&!(type==='pedido'&&target.status==='rascunho'&&target.ativo!==false&&!target.deletedAt))return "A obrigação está cancelada ou inativa.";
  if(command.expectedVersion!=null&&versionOf(target)!==Number(command.expectedVersion)){
    return "A obrigação foi alterada por outra pessoa. Atualize a tela antes de tentar novamente.";
  }
  return "";
};

const recordPayment=(data,command,now)=>{
  const payload=command.payload||{},type=payload.targetType;
  const target=targetBy(data,type,payload.targetId),actor=actorOf(command);
  const baseError=validateBase({data,command,target,type,actor});
  if(baseError)return fail(baseError);
  const raw=payload.payment||{},id=String(raw.id||""),value=Number(raw.valor);
  if(!id)return fail("Pagamento sem identificação.");
  if(paymentIdUsed(data,id))return fail("Já existe um pagamento com esta identificação.");
  const pix=checkPaymentPix(data,raw);
  if(pix.error)return fail(pix.error);
  const {transaction,transactionId}=pix;
  if(!validDate(raw.data))return fail("Informe uma data válida para o pagamento.");
  if(isFuturePaymentDate(raw.data,now))return fail(FUTURE_PAYMENT_DATE_ERROR);
  if(isDateInClosedPeriod(data,raw.data))return fail("O período financeiro deste pagamento está fechado.");
  if(!(value>0)||!Number.isFinite(value))return fail("Informe um valor positivo para o pagamento.");
  const purchaseCheck=validatePurchasePayment(data,{type,target,value,adiantamento:payload.adiantamento,
    motivo:payload.motivoAdiantamento,actorRole:command.actorRole});
  if(purchaseCheck.error)return fail(purchaseCheck.error);
  if(!validOrigin(raw.origem))return fail("Origem do pagamento inválida.");

  if(transactionId){
    if(raw.origem!=="empresa")return fail("Somente pagamentos da conta da empresa podem usar uma transação bancária.");
    if(!transaction)return fail("A transação bancária selecionada não existe.");
    if(transaction.status==="conciliado"||transactionUsed(data,transactionId)){
      return fail("A transação bancária já está conciliada.");
    }
    if(Number(transaction.valor)>=0)return fail("O pagamento precisa ser vinculado a uma saída bancária.");
    if(!paymentBankDebitAvailable(transaction))return fail("A saída bancária está indisponível para vínculo.");
    if(Math.abs(Math.abs(Number(transaction.valor||0))-value)>0.02){
      return fail("O valor da transação bancária diverge do pagamento.");
    }
  }

  const obra=(data.obras||[]).find(item=>String(item.id)===String(target.obraId));
  if(raw.origem==="caixa_obra"&&!String(payload.workCashMovementId||"")){
    return fail("O pagamento pelo caixa precisa identificar seu movimento.");
  }

  // C1.4: pedido só é pago até o conferido (recebido e com nota); acima
  // disso é adiantamento, com motivo e liberado pelo Financeiro/Admin.
  const conference=purchaseCheck.campos||{};
  const payment={...buildPayment(raw,actor,now),...(pix.id?{e2eId:pix.id}:{}),...(type==="nota"?{valor:toCents(value)/100}:{}),
    tipo:"",motivoAdiantamento:"",...conference};
  let next=updateWorkspace(data,target.obraId,payload.workspace);
  const current=targetBy(next,type,target.id);
  if(type==='pedido'&&current.status==='rascunho')next=updateTarget(next,type,target.id,{...current,status:'enviado',pedidoNaoEnviadoNoPagamento:true});
  next=updateTarget(next,type,target.id,updatePaidTarget(type,targetBy(next,type,target.id),payment,actor,now));

  if(type==="nota"&&target.pedidoId){
    const order=targetBy(next,"pedido",target.pedidoId);
    if(order&&active(order)){
      const orderValue=Math.min(payment.valor,saldoPagamentoPedido(order));
      if(orderValue>0.001){
        const orderPayment={...payment,valor:orderValue,notaFiscalId:target.id};
        next=updateTarget(next,"pedido",order.id,updatePaidTarget("pedido",order,orderPayment,actor,now));
      }
    }
  }

  if(payment.origem==="caixa_obra"){
    const supplier=type==="nota"
      ?target.fornecedorNome||"Fornecedor"
      :(data.fornecedores||[]).find(item=>item.id===target.fornecedorId)?.nome||"Fornecedor";
    const cashResult=applyWorkCashCommand(next,{
      type:WORK_CASH_COMMAND.WORK_CASH_MOVEMENT_CREATED,
      actorId:actor.id,actorName:actor.nome,
      payload:{movement:{
        id:String(payload.workCashMovementId),obraId:target.obraId,data:payment.data,
        tipo:"despesa",categoria:type==="nota"?(target.categoria||"outros"):"material",
        descricao:type==="nota"
          ?`Pagamento ${target.numero||"de nota fiscal"} · ${supplier}`
          :`Pagamento do pedido ${target.numero||target.id} · ${supplier}`,
        valor:payment.valor,comprovante:payment.comprovantes[0]?.legenda||payment.referencia||"",
        pedidoId:type==="pedido"?target.id:target.pedidoId||"",
        notaFiscalId:type==="nota"?target.id:"",
        pagamentoId:payment.id,documentos:payment.comprovantes,
      }},
    },now);
    if(!cashResult?.ok)return cashResult||fail("Não foi possível registrar a saída no caixa da obra.");
    payment.workflowWarnings=[...(payment.workflowWarnings||[]),...(cashResult.warnings||[])];
    next=cashResult.data;
  }

  if(payment.transacaoId){
    const category=type==="nota"?(target.categoria||"outros"):"material";
    next={...next,transacoes:(next.transacoes||[]).map(item=>
      item.id===payment.transacaoId&&!item.rateios?.length
        ?{...item,rateios:[{destino:"obra",obraId:target.obraId,categoria:category,valor:Math.abs(Number(item.valor||value))}]}
        :item)};
    const linked=vincularPagamentoExistente(next,{
      transacaoId:payment.transacaoId,tipo:type==="nota"?"nota_fiscal":"pedido",
      entidadeId:target.id,pagamentoId:payment.id,operador:actor,observacao:payment.referencia,
    });
    if(!linked.resumo?.ok)return fail(linked.resumo?.motivo||"Não foi possível conciliar o pagamento.");
    next=linked.data;
  }

  return {ok:true,data:next,entityId:payment.id,summary:{workflowWarnings:payment.workflowWarnings||[]}};
};

const reclassifyPayment=(data,command,now)=>{
  const payload=command.payload||{},type=payload.targetType||"pedido";
  const target=targetBy(data,type,payload.targetId),actor=actorOf(command);
  const baseError=validateBase({data,command,target,type,actor});
  if(baseError)return fail(baseError);
  const payment=paymentBy(target,payload.paymentId);
  if(!payment||!active(payment))return fail("Pagamento não encontrado ou já estornado.");
  if(type==='pedido'&&orderPaymentLinks(data,target,payment).some(l=>l.modern))return fail('Desfaça as alocações deste pagamento antes de alterá-lo ou estorná-lo.');
  if(payment.pedidoPagamentoId)return fail('A origem pertence ao pagamento original. Desfaça a alocação antes de alterá-la.');
  const newOrigin=String(payload.newOrigin||'');
  if(!validOrigin(newOrigin))return fail("Nova origem do pagamento inválida.");
  if(payment.origem===newOrigin)return {ok:true,data,entityId:payment.id};
  if(isFuturePaymentDate(payment.data,now))return fail(FUTURE_PAYMENT_DATE_ERROR);
  const transactionError=blockLinkedTransaction(data,payment);
  if(transactionError&&newOrigin!=="empresa")return fail(transactionError);
  const obra=(data.obras||[]).find(item=>String(item.id)===String(target.obraId));
  if(newOrigin==="caixa_obra"&&!obra?.hasCaixa)return fail("O caixa desta obra não está ativado.");
  if(newOrigin==="caixa_obra"&&!String(payload.workCashMovementId||"")){
    return fail("A reclassificação para o caixa precisa identificar seu movimento.");
  }

  let next=data;
  const oldCash=cashMovementForPayment(next,payment.id);
  if(oldCash){
    const cashCancelled=cancelWorkCashMovementFromPayment(next,{
      movementId:oldCash.id,paymentId:payment.id,
      reason:"Origem do pagamento reclassificada.",actor,now,
    });
    if(!cashCancelled?.ok)return cashCancelled;
    next=cashCancelled.data;
  }
  if(newOrigin==="caixa_obra"){
    const supplier=type==="nota"
      ?target.fornecedorNome||"Fornecedor"
      :(data.fornecedores||[]).find(item=>item.id===target.fornecedorId)?.nome||"Fornecedor";
    const cashCreated=applyWorkCashCommand(next,{
      type:WORK_CASH_COMMAND.WORK_CASH_MOVEMENT_CREATED,
      actorId:actor.id,actorName:actor.nome,
      payload:{movement:{
        id:String(payload.workCashMovementId),obraId:target.obraId,data:payment.data,
        tipo:"despesa",categoria:type==="nota"?(target.categoria||"outros"):"material",
        descricao:type==="nota"
          ?`Pagamento ${target.numero||"de nota fiscal"} · ${supplier}`
          :`Pagamento do pedido ${target.numero||target.id} · ${supplier}`,
        valor:Number(payment.valor||0),comprovante:payment.comprovantes?.[0]?.legenda||payment.referencia||"",
        pedidoId:type==="pedido"?target.id:target.pedidoId||"",
        notaFiscalId:type==="nota"?target.id:"",
        pagamentoId:payment.id,documentos:payment.comprovantes||[],
        reclassificadoEm:now,
      }},
    },now);
    if(!cashCreated?.ok)return cashCreated;
    next=cashCreated.data;
  }
  const current=targetBy(next,type,target.id);
  const changedPayment={
    ...payment,origem:newOrigin,conciliado:newOrigin==="empresa"&&!!payment.transacaoId,
    origemAnterior:payment.origem,reclassificadoEm:now,reclassificadoPorId:actor.id,
    reclassificadoPor:actorName(actor),updatedAt:now,updatedById:actor.id,
    updatedBy:actorName(actor),version:versionOf(payment)+1,
  };
  let changedTarget={
    ...current,
    pagamentos:replace(current.pagamentos,payment.id,changedPayment),
    origemPagamento:newOrigin,version:versionOf(current)+1,
    updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor),
  };
  if(type==="pedido")changedTarget=appendAdjustment(changedTarget,{
    id:String(payload.adjustmentId||`ajuste-${payment.id}`),
    reason:`Origem do pagamento alterada para ${newOrigin}.`,
    summary:"Reclassificação auditável da origem do pagamento.",
    actor,now,
  });
  next=updateTarget(next,type,target.id,changedTarget);
  if(type==="nota"&&target.pedidoId){
    const order=targetBy(next,"pedido",target.pedidoId);
    const linked=paymentBy(order,payment.id);
    if(linked)next=updateTarget(next,"pedido",order.id,{
      ...order,pagamentos:replace(order.pagamentos,payment.id,{...linked,...changedPayment,valor:linked.valor}),
      origemPagamento:newOrigin,version:versionOf(order)+1,updatedAt:now,
      updatedById:actor.id,updatedBy:actorName(actor),
    });
  }
  return {ok:true,data:next,entityId:payment.id};
};

const reversePayment=(data,command,now)=>{
  const payload=command.payload||{},type=payload.targetType||"pedido";
  const target=targetBy(data,type,payload.targetId),actor=actorOf(command);
  const baseError=validateBase({data,command,target,type,actor});
  if(baseError)return fail(baseError);
  const payment=paymentBy(target,payload.paymentId);
  if(!payment||!active(payment))return fail("Pagamento não encontrado ou já estornado.");
  if(type==='pedido'&&orderPaymentLinks(data,target,payment).some(l=>l.modern))return fail('Desfaça as alocações deste pagamento antes de alterá-lo ou estorná-lo.');
  const reason=String(payload.reason||"").trim();
  if(!reason)return fail("Informe o motivo do estorno do pagamento.");
  if([payment.data,...(payment.pedidoPagamentoId?[target.emissao]:[])].some(date=>isDateInClosedPeriod(data,date)))return fail("O período financeiro deste pagamento está fechado.");
  const transactionError=blockLinkedTransaction(data,payment);
  if(transactionError&&!payment.pedidoPagamentoId)return fail(transactionError);
  const reversed={
    ...payment,status:"estornado",motivoEstorno:reason,estornadoEm:now,
    estornadoPorId:actor.id,estornadoPor:actorName(actor),
    updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor),version:versionOf(payment)+1,
  };
  let next=data;
  const current=targetBy(next,type,target.id);
  const projectedPayments=replace(current.pagamentos,payment.id,reversed);
  const projectedPaid=projectedPayments.filter(active).reduce((sum,item)=>sum+Number(item.valor||0),0);
  const settled=type==="nota"?saldoPagamentoNotaCentavos({...current,pagamentos:projectedPayments})===0
    :projectedPaid>=totalPedido(current)-0.01;
  let changed={
    ...current,pagamentos:projectedPayments,version:versionOf(current)+1,
    updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor),
  };
  if(type==="nota")changed={...changed,status:settled?"paga":target.conferenciaFiscalPendente?'recebida':'aprovada',atualizadoEm:now};
  else changed={
    ...changed,
    liberadoEntregaEm:settled?(current.liberadoEntregaEm||now):"",
    liberadoEntregaPor:settled?(current.liberadoEntregaPor||actorName(actor)):"",
  };
  if(type==="pedido")changed=appendAdjustment(changed,{
    id:String(payload.adjustmentId||`ajuste-${payment.id}`),
    reason:`Pagamento estornado: ${reason}`,
    summary:"Estorno lógico de pagamento no Financeiro de Compras.",actor,now,
  });
  next=updateTarget(next,type,target.id,changed);
  if(type==="nota"&&target.pedidoId){
    const order=targetBy(next,"pedido",target.pedidoId);
    const linked=paymentBy(order,payment.id);
    if(linked){
      const linkedReversed={...linked,...reversed,valor:linked.valor};
      const orderPayments=replace(order.pagamentos,payment.id,linkedReversed);
      const orderSettled=orderPayments.filter(active).reduce((sum,item)=>sum+Number(item.valor||0),0)>=totalPedido(order)-0.01;
      next=updateTarget(next,"pedido",order.id,{
        ...order,pagamentos:orderPayments,version:versionOf(order)+1,
        liberadoEntregaEm:orderSettled?(order.liberadoEntregaEm||now):"",
        liberadoEntregaPor:orderSettled?(order.liberadoEntregaPor||actorName(actor)):"",
        updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor),
      });
    }
  }
  const cash=cashMovementForPayment(next,payment.id);
  if(cash){
    const cancelled=cancelWorkCashMovementFromPayment(next,{
      movementId:cash.id,paymentId:payment.id,
      reason:`Pagamento estornado: ${reason}`,actor,now,
    });
    if(!cancelled?.ok)return cancelled;
    next=cancelled.data;
  }
  return {ok:true,data:next,entityId:payment.id};
};

const allocateOrderPayment=(data,command,now)=>{
 const p=command.payload||{},note=targetBy(data,'nota',p.targetId),actor=actorOf(command);
 if(command.expectedVersion==null)return fail('Informe a versão atual da nota.');
 const error=validateBase({data,command,target:note,type:'nota',actor});if(error)return fail(error);
 const source=availableOrderPayments(data,note).find(x=>x.payment.id===p.paymentId);
 if(!source)return fail('Pagamento sem saldo disponível para alocar nesta nota.');
 if(Number(p.orderVersion)!==versionOf(source.order))return fail('O pedido mudou. Revise o saldo do adiantamento antes de confirmar.');
 if((note.rateios||[]).some(r=>active(r)&&r.obraId&&r.obraId!==note.obraId))return fail('A nota tem rateio entre obras. Revise a distribuição antes de alocar.');
 const value=Number(p.valor),cents=Math.round(value*100),date=String(source.payment.data||'');
 if(!Number.isFinite(value)||cents<=0||Math.abs(value-cents/100)>.000001||cents>source.availableCents||cents>saldoPagamentoNotaCentavos(note))return fail('A alocação deve ser positiva e respeitar os saldos do pagamento e da nota.');
 const today=paymentBusinessDate(now);
 if(!isFinancialDate(date)||date>today||(note.emissao||'')>today)return fail('Confira as datas do pagamento original e da emissão da nota.');
 if([date,source.payment.data,note.emissao].filter(Boolean).some(d=>isDateInClosedPeriod(data,d)))return fail('Há período fechado na origem ou na alocação. Revise o fechamento antes de continuar.');
 const id=String(p.allocationId||'');if(!id||paymentIdUsed(data,id))return fail('Identificação da alocação inválida ou repetida.');
 const allocation={id,valor:cents/100,data:date,status:'ativo',version:1,tipo:'alocacao_adiantamento',pedidoPagamentoId:source.payment.id,pedidoId:source.order.id,origem:source.payment.origem||source.order.origemPagamento||"empresa",transacaoId:source.payment.transacaoId||"",conciliado:!!source.payment.conciliado,dataAlocacao:today,dataPagamentoOriginal:source.payment.data,referencia:source.payment.referencia||'',observacao:'Alocação de pagamento existente, sem nova saída de caixa.',registradoPorId:actor.id,registradoPor:actorName(actor),registradoEm:now};
 const payments=[...(note.pagamentos||[]),allocation];
 const status=noteStatusAfterPayment(note,payments);
 const changedNote={...note,pagamentos:payments,status,version:versionOf(note)+1,updatedAt:now};
 const order={...source.order,version:versionOf(source.order)+1,updatedAt:now,ajustes:[...(source.order.ajustes||[]),{id,usuarioId:actor.id,usuario:actorName(actor),criadoEm:now,motivo:'Vínculo de pagamento existente à nota',totalAnterior:totalPedido(source.order),totalNovo:totalPedido(source.order),resumo:`Alocação de ${allocation.valor} à nota ${note.numero||note.id}`} ]};
 return {ok:true,data:{...data,notasFiscais:replace(data.notasFiscais,note.id,changedNote),pedidos:replace(data.pedidos,order.id,order)},entityId:id};
};

// O comprovante pode chegar depois da baixa. Anexar não muda valor, data,
// origem nem saldo: só acrescenta a evidência ao pagamento e aos seus espelhos
// (a cópia no pedido ou na nota e a saída do caixa da obra).
// Aceita o mesmo endereço que o leitor de documentos reconhece: a rota
// autenticada do OneDrive (devolvida a quem não é administrador) ou https.
export const paymentProofFrom=(raw,actor,now)=>{
  const url=financialDocumentUrl(raw?.url)||"";
  const id=String(raw?.id||"").trim(),nome=String(raw?.nome||"").trim().slice(0,200);
  const size=Number(raw?.tamanho);
  if(!url||url.length>2000||/^http:/i.test(url)||!id||id.length>200||!nome)return null;
  return {id,nome,legenda:String(raw.legenda||nome).trim().slice(0,200),url,
    path:String(raw.path||"").slice(0,200),
    tipo:String(raw.tipo||"").slice(0,100),tamanho:Number.isFinite(size)&&size>0?size:0,
    enviadoEm:now,enviadoPorId:actor.id,enviadoPor:actorName(actor)};
};

const attachPaymentProof=(data,command,now)=>{
  const payload=command.payload||{},type=payload.targetType||"pedido";
  const target=targetBy(data,type,payload.targetId),actor=actorOf(command);
  const baseError=validateBase({data,command,target,type,actor});
  if(baseError)return fail(baseError);
  const payment=paymentBy(target,payload.paymentId);
  if(!payment||!active(payment))return fail("Pagamento não encontrado ou já estornado.");
  const proof=paymentProofFrom(payload.document,actor,now);
  if(!proof)return fail("Envie o arquivo do comprovante antes de anexar.");
  const current=Array.isArray(payment.comprovantes)?payment.comprovantes:[];
  if(current.some(item=>String(item?.id||"")===proof.id))return {ok:true,data,entityId:payment.id};
  if(current.length>=MAX_PAYMENT_PROOFS)return fail(`Cada baixa aceita até ${MAX_PAYMENT_PROOFS} comprovantes.`);
  const withProof=item=>({...item,comprovantes:[...(Array.isArray(item.comprovantes)?item.comprovantes:[]),proof],
    version:versionOf(item)+1,updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor)});
  const touch=(next,kind,record)=>updateTarget(next,kind,record.id,{
    ...record,pagamentos:replace(record.pagamentos,payment.id,withProof(paymentBy(record,payment.id))),
    version:versionOf(record)+1,updatedAt:now,updatedById:actor.id,updatedBy:actorName(actor),
  });
  let next=touch(updateWorkspace(data,target.obraId,payload.workspace),type,targetBy(data,type,target.id));
  const mirrorType=type==="nota"?"pedido":"nota";
  const mirror=targetBy(next,mirrorType,type==="nota"?target.pedidoId:payment.notaFiscalId);
  if(mirror&&active(mirror)&&String(mirror.obraId)===String(target.obraId)&&paymentBy(mirror,payment.id))next=touch(next,mirrorType,mirror);
  const cash=cashMovementForPayment(next,payment.id);
  if(cash)next={...next,caixaObra:replace(next.caixaObra,cash.id,{...cash,
    documentos:[...(Array.isArray(cash.documentos)?cash.documentos:[]),proof],updatedAt:now})};
  return {ok:true,data:next,entityId:payment.id};
};

export const applyPayablePaymentCommand=(data={},command={},now=new Date().toISOString())=>{
  if(!PAYABLE_PAYMENT_COMMAND_TYPES.has(command.type))return null;
  if(command.type===PAYABLE_PAYMENT_COMMAND.ORDER_PAYMENT_ALLOCATED)return allocateOrderPayment(data,command,now);
  if(command.type===PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_RECORDED){
    return recordPayment(data,command,now);
  }
  if(command.type===PAYABLE_PAYMENT_COMMAND.PURCHASE_PAYMENT_RECLASSIFIED){
    return reclassifyPayment(data,command,now);
  }
  if(command.type===PAYABLE_PAYMENT_COMMAND.PAYABLE_PAYMENT_PROOF_ATTACHED){
    return attachPaymentProof(data,command,now);
  }
  return reversePayment(data,command,now);
};
