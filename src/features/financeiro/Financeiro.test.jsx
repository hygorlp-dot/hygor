import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Financeiro} from './Financeiro.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('a tela Financeiro extraída abre para o administrador com a base vazia',async()=>{
  const data={obras:[],employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await act(async()=>root.render(<Financeiro data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} onOpenWork={vi.fn()} dispatchCommand={dispatchCommand}/>));
  expect(container.textContent.length).toBeGreaterThan(0);
  expect(container.textContent).toMatch(/Financeiro|Contas a pagar|Pagamentos/);
  expect(dispatchCommand).not.toHaveBeenCalled();
});
