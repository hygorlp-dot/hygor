import {act} from 'react';import {createRoot} from 'react-dom/client';import {afterEach,it,expect,vi} from 'vitest';
import CostAppropriationReview from './CostAppropriationReview.jsx';
const data={config:{},obras:[{id:'w',name:'Obra sintética'}],outrasDesp:[{id:'d',obraId:'w',data:'2026-10-01',descricao:'Custo sintético',valor:1000}]};
const budget={id:'b',obraId:'w',etapas:[{id:'s',nome:'Etapa sintética'},{id:'c',nome:'Subetapa',parentId:'s'}],itens:[{id:'i',etapaId:'c',descricao:'Serviço sintético'}]};
let node,root;afterEach(()=>{act(()=>root?.unmount());node?.remove();});
function render(dispatchCommand,user={id:'u',role:'financeiro'}){node=document.createElement('div');document.body.append(node);root=createRoot(node);act(()=>root.render(<CostAppropriationReview data={data} work={data.obras[0]} report={{budget}} asOf="2026-10-30" dispatchCommand={dispatchCommand} currentUser={user} onOpen={()=>{}}/>));}
const button=name=>[...node.querySelectorAll('button')].find(b=>b.textContent===name);
const input=(selector,value)=>act(()=>{const el=node.querySelector(selector);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));});
it('mantém saldo explícito e a mesma chave ao repetir falha, sem confirmar automaticamente',async()=>{
 const commands=[],dispatch=vi.fn(async factory=>{commands.push(factory());return {ok:false,error:'Falha sintética'};});render(dispatch);
 act(()=>button('Adicionar destino').click());const select=node.querySelector('select');act(()=>{select.value=JSON.stringify(['item','i']);select.dispatchEvent(new Event('change',{bubbles:true}));});input('input[type=number]','400');input('input[minlength]','Conferido com a origem');
 expect(node.textContent).toContain('R$ 600,00');for(let i=0;i<2;i++)await act(async()=>node.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 expect(commands).toHaveLength(2);expect(commands[0].idempotencyKey).toBe(commands[1].idempotencyKey);expect(commands[0].payload.allocations).toEqual([{stageId:'c',itemId:'i',amountCents:40000}]);expect(node.querySelector('input[type=number]').value).toBe('400');expect(node.textContent).toContain('Falha sintética');
});
it('conserva valores e justificativa ao esconder o custo pela busca e voltar',()=>{
 render(vi.fn());act(()=>button('Adicionar destino').click());input('input[type=number]','400');input('input[minlength]','Conferido na origem');
 input('section > label input','Sem resultado');expect(node.querySelector('form').closest('[hidden]')).not.toBeNull();
 input('section > label input','');expect(node.querySelector('form').closest('[hidden]')).toBeNull();
 expect(node.querySelector('input[type=number]').value).toBe('400');expect(node.querySelector('input[minlength]').value).toBe('Conferido na origem');
});
it('nega excesso e perfil sem permissão, mantendo os dados visíveis',()=>{
 render(vi.fn(),{id:'u',role:'engenheiro'});expect(node.textContent).toContain('Somente administrador ou financeiro');expect(button('Adicionar destino').closest('fieldset').disabled).toBe(true);
});
it('bloqueia destino removido durante a edição e conserva o formulário sem enviar',async()=>{
 const dispatch=vi.fn();render(dispatch);act(()=>button('Adicionar destino').click());act(()=>{const s=node.querySelector('select');s.value=JSON.stringify(['item','i']);s.dispatchEvent(new Event('change',{bubbles:true}));});input('input[type=number]','400');input('input[minlength]','Conferido na origem');
 act(()=>root.render(<CostAppropriationReview data={data} work={data.obras[0]} report={{budget:{...budget,itens:[]}}} asOf="2026-10-30" dispatchCommand={dispatch} currentUser={{id:'u',role:'financeiro'}} onOpen={()=>{}}/>));
 expect(button('Confirmar distribuição').disabled).toBe(true);expect(node.textContent).toContain('Destino indisponível');await act(async()=>node.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));expect(dispatch).not.toHaveBeenCalled();expect(node.querySelector('input[type=number]').value).toBe('400');
});
