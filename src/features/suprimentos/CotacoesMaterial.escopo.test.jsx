import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {CotacoesMaterial} from './CotacoesMaterial.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{sessionStorage.clear();container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const abrir=data=>act(async()=>root.render(<CotacoesMaterial data={{planos:[],orcamentos:[],fornecedores:[],pedidos:[],...data}} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
const escopo=()=>container.querySelector('.mrc-scope-note[role=note]');

it('o cabeçalho mostra a obra em análise, como o Estoque, e o total diz que é desta obra',async()=>{
  await abrir({obras:[{id:'o1',name:'Residencial Alameda'}]});
  expect(escopo().textContent).toBe('Obra em análise: Residencial Alameda');
  expect(container.textContent).toContain('0 materiais do orçamento desta obra');
});

it('com várias obras, o escopo lista as obras somadas na curva',async()=>{
  await abrir({obras:['A','B','C','D','E'].map(n=>({id:n,name:`Obra ${n}`}))});
  expect(escopo().textContent).toBe('Obras em análise: 5 obras · Obra A, Obra B, Obra C e mais 2');
  expect(container.textContent).toContain('materiais do orçamento das obras em análise');
});
