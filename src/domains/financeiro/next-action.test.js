import {it,expect} from 'vitest';
import {financeNextAction} from './next-action.js';
const user={role:'financeiro'};
const item={sourceType:'nota_fiscal',sourceId:'n',obraId:'a'};
const data={notasFiscais:[{id:'n',obraId:'a',status:'aprovada'}]};
it('usa a origem atual, sem depender da descrição ou do valor',()=>{
 expect(financeNextAction(data,{...item,description:'qualquer texto'},user)).toMatchObject({kind:'invoice',id:'n',label:'Conferir documento'});
 expect(financeNextAction(data,{...item,sourceId:'outro'},user)).toBeNull();
 expect(financeNextAction({...data,notasFiscais:[{...data.notasFiscais[0],status:'cancelada'}]},item,user)).toBeNull();
});
it('respeita obra fixa e acessos personalizados, inclusive no atalho de compras',()=>{
 expect(financeNextAction(data,item,{...user,obraId:'b'})).toBeNull();
 expect(financeNextAction(data,{...item,obraId:'b'},user)).toBeNull();
 expect(financeNextAction(data,item,{role:'engenheiro',accessTabs:['fin']})).toBeNull();
 expect(financeNextAction(data,item,{...user,accessTabs:['cmp']})).toBeNull();
 expect(financeNextAction({pedidos:[{id:'p',obraId:'a'}]},{sourceType:'pedido',sourceId:'p',obraId:'a'},{...user,accessTabs:['fin']})).toBeNull();
});
it('mantém somente a consulta quando não existe destino comprovado',()=>{
 expect(financeNextAction(data,{...item,sourceType:'titulo_folha'},user)).toBeNull();
 expect(financeNextAction(data,{...item,sourceType:'nota_fiscal',sourceId:''},user)).toBeNull();
});

it('não oferece ação para usuário desativado',()=>{expect(financeNextAction(data,item,{...user,active:false})).toBeNull();});

it('oferece a Conciliação quando uma revisão reabre o saldo da fatura de locação',()=>{
 const invoice={id:'rental',monthlyClose:true,status:'paid',netAmountCents:20300,
  discountAmountCents:7700,receivedAmountCents:20300,openAmountCents:0};
 const source={sourceType:'fatura_locacao',sourceId:'rental'};
 const finance={role:'financeiro',accessTabs:['fin','conc']};
 expect(financeNextAction({rentalInvoices:[invoice]},source,finance)).toBeNull();
 const revised={...invoice,discountRevisions:[{discountCents:0}]};
 expect(financeNextAction({rentalInvoices:[revised]},source,finance)).toMatchObject({kind:'rental-reconciliation',id:'rental'});
 expect(financeNextAction({rentalInvoices:[revised]},source,{...finance,obraId:'a'})).toBeNull();
});
