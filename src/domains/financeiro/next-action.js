import {active} from './ledger.js';
import {podeAcessarAba} from '../administracao/abas-acesso.js';
import {hasOpenRentalInvoice} from '../equipamentos/rental-invoices.js';
const collections={nota_fiscal:'notasFiscais',pedido:'pedidos',medicao:'medicoes'};
/** Resolve from the current source, never from a description or cached row alone. */
export function financeNextAction(data,item,user){
 if(user?.active===false||user?.ativo===false)return null;
 if(!['admin','financeiro'].includes(user?.role)||!podeAcessarAba(user,'fin'))return null;
 const type=item.sourceType,collection=collections[type];
 if(type==='fatura_locacao'){
  const invoice=(data.rentalInvoices||[]).find(row=>row.id===item.sourceId&&row.monthlyClose&&active(row)&&hasOpenRentalInvoice(row));
  return invoice&&!user.obraId&&podeAcessarAba(user,'conc')?{kind:'rental-reconciliation',id:invoice.id,
   label:'Abrir conciliação',reason:'Cobre o cliente até receber. Quando a entrada aparecer no extrato, vincule a fatura em Recebimento de locação.'}:null;
 }
 if(!collection||!item.sourceId)return null;
 const record=(data[collection]||[]).find(row=>String(row.id)===String(item.sourceId)&&active(row));
 if(!record||String(record.obraId||'')!==String(item.obraId||'')||user.obraId&&String(record.obraId)!==String(user.obraId))return null;
 if(type==='pedido'&&!podeAcessarAba(user,'cmp'))return null;
 return {kind:type==='nota_fiscal'?'invoice':type==='pedido'?'purchase':'document',id:record.id,type,
  label:type==='nota_fiscal'?'Conferir documento':type==='pedido'?'Conferir compra':'Conferir cobrança',
  reason:type==='nota_fiscal'?'Confira o documento, vencimento e pagamentos na ficha fiscal.':type==='pedido'?'Compare pedido, entrega e notas antes de prosseguir.':'Consulte a medição e seus documentos no mesmo recorte.'};
}
