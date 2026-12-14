import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async original=>({
  ...(await original()),
  buscarResumoDiario:vi.fn(async()=>({ok:true,noticias:[]})),
  consultarCustoAcumuladoObras:vi.fn(async()=>({ok:true,obras:[]})),
}));

const {Dashboard,DashboardEngenheiro}=await import('./Dashboard.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data=()=>({
  obras:[{id:'o1',name:'Obra Aurora',status:'andamento',contractValue:100000}],
  employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},outrasDesp:[],despesasEmpresa:[],config:{},
});

it('o painel inicial do administrador abre sem gravar nada',async()=>{
  const update=vi.fn();
  await act(async()=>root.render(<Dashboard data={data()} update={update} showToast={vi.fn()} onTab={vi.fn()} onAbrirObra={vi.fn()} ultimaSync={null} currentUser={{id:'a',nome:'Admin',role:'admin'}} onBuscar={vi.fn()} onAtualizar={vi.fn()}/>));
  expect(container.textContent.length).toBeGreaterThan(0);
  expect(update).not.toHaveBeenCalled();
});

it('o engenheiro restrito a uma obra só filtra as conferências por ela, sem gravar nada',async()=>{
  const update=vi.fn();
  const base={...data(),obras:[...data().obras,{id:'o2',name:'Obra Boreal',status:'andamento'}]};
  await act(async()=>root.render(<DashboardEngenheiro data={base} update={update} showToast={vi.fn()} onTab={vi.fn()} currentUser={{id:'e',nome:'Eng',role:'engenheiro',obraId:'o1'}} ultimaSync={null}/>));
  const opcoes=[...container.querySelectorAll('option')].map(o=>o.textContent);
  expect(opcoes).toContain('Obra Aurora');
  expect(opcoes).not.toContain('Obra Boreal');
  expect(update).not.toHaveBeenCalled();
});
