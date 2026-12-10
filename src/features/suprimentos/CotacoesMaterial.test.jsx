import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {CotacoesMaterial} from './CotacoesMaterial.jsx';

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
  expect(container.textContent).toContain('Sem planejamento da obra');
});
