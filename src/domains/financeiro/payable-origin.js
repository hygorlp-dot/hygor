import {active} from './facts.js';

export const PAYABLE_ORIGINS=Object.freeze({
 empresa:{label:'Conta bancária da empresa',impact:'Baixa a obrigação e registra saída na data do pagamento. Vincule o débito quando ele estiver disponível no extrato.'},
 caixa_obra:{label:'Caixa da obra',impact:'Baixa a obrigação e registra uma saída no caixa desta obra na data do pagamento.'},
 cliente_direto:{label:'Cliente pagou diretamente',impact:'Baixa a obrigação como pagamento do cliente, sem saída no caixa da empresa ou da obra.'},
});

export const isPayableOrigin=value=>Object.hasOwn(PAYABLE_ORIGINS,value??'');

export function payableOriginSuggestion(data,type,record){
 if(isPayableOrigin(record?.origemPagamento))return {value:record.origemPagamento};
 if(type==='nota'&&record?.pedidoId&&record.obraId&&!(record.pagamentos||[]).some(active)){
  const order=(data.pedidos||[]).find(item=>active(item)&&String(item.id)===String(record.pedidoId)&&String(item.obraId)===String(record.obraId));
  const planned=order?.historicoCondicoesPedido?.at(-1)?.condicoes?.origemPagamento;
  const candidate=isPayableOrigin(planned)?planned:!(order?.pagamentos||[]).some(active)?order?.origemPagamento:null;
  if(isPayableOrigin(candidate))return {value:candidate,orderLabel:order.numero||order.id};
 }
 return {value:'empresa'};
}
