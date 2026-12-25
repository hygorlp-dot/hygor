import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {CotacoesMaterial} from './CotacoesMaterial.jsx';
import {WorkflowContext} from '../workflow/WorkflowNavigation.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('obra sem orçamento e sem planejamento aparece como pendência e a curva fica vazia',async()=>{
  const data={obras:[{id:'o1',name:'Obra Alfa'}],planos:[],orcamentos:[],cotacoesPreco:[],fornecedores:[],pedidos:[]};
  await act(async()=>root.render(<CotacoesMaterial data={data} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  expect(container.textContent).toContain('Curva de compra e preços');
  expect(container.textContent).toContain('Nenhum material na curva');
  expect(container.textContent).toContain('Obra Alfa');
  expect(container.textContent.toLowerCase()).toContain('sem planejamento da obra');
});

it('com uma obra pendente, a causa e o caminho ficam no próprio vazio, sem lista repetida abaixo',async()=>{
  const navigate=vi.fn();
  const data={obras:[{id:'o1',name:'Obra Alfa'}],planos:[],orcamentos:[],cotacoesPreco:[],fornecedores:[],pedidos:[]};
  await act(async()=>root.render(<WorkflowContext.Provider value={{navigate}}><CotacoesMaterial data={data} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/></WorkflowContext.Provider>));
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.textContent).toContain('Obra Alfa: Sem orçamento de controle disponível');
  expect(container.textContent).not.toContain('Vínculos do orçamento e planejamento por obra');
  await act(async()=>[...estado.querySelectorAll('button')].find(b=>b.textContent==='Abrir Orçamento').click());
  expect(navigate).toHaveBeenCalledWith('orc',{obraId:'o1'},{action:'review-supply-origin'});
});

it('com várias obras pendentes, o vazio resume e a lista por obra continua abaixo',async()=>{
  const data={obras:[{id:'o1',name:'Obra Alfa'},{id:'o2',name:'Obra Beta'}],planos:[],orcamentos:[],cotacoesPreco:[],fornecedores:[],pedidos:[]};
  await act(async()=>root.render(<CotacoesMaterial data={data} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  expect(container.querySelector('.arcd-feedback-state').textContent).toContain('2 obras precisam de orçamento ou planejamento');
  expect(container.textContent).toContain('Vínculos do orçamento e planejamento por obra');
});
