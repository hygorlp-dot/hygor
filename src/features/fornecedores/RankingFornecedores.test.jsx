import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {RankingFornecedores} from './RankingFornecedores.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const hoje=new Date().toISOString().slice(0,10);
const data={
  obras:[{id:'o1',name:'Obra Alfa'}],
  fornecedores:[
    {id:'f1',nome:'Cimento Forte',ativo:true,categorias:[]},
    {id:'f2',nome:'Fornecedor Inativo',ativo:false,categorias:[]},
  ],
  cotacoes:[],
  pedidos:[{id:'p1',numero:'PC-1',fornecedorId:'f1',obraId:'o1',data:hoje,status:'entregue',itens:[{qtd:2,preco:50}]}],
  notasFiscais:[],
};

it('lista só fornecedores ativos e conta os pedidos do período',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  expect(container.textContent).toContain('Cimento Forte');
  expect(container.textContent).not.toContain('Fornecedor Inativo');
  expect(container.textContent).toContain('Pedidos considerados1');
  expect(container.textContent).toContain('0 de 1');
  expect(container.textContent).toContain('1 pedido');
});

it('com o editor novo desligado, "Novo fornecedor" abre o modal legado',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  const botao=[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Novo fornecedor'));
  await act(async()=>botao.click());
  const modal=document.querySelector('[role="dialog"]');
  expect(modal?.textContent).toContain('Novo fornecedor');
});
