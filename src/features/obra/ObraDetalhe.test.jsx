import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {ObraDetalhe} from './ObraDetalhe.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('o painel da obra extraído abre a obra pedida sem gravar nada',async()=>{
  const data={
    obras:[{id:'o1',name:'Obra Aurora',status:'andamento',contractValue:100000},{id:'o2',name:'Obra Boreal',status:'andamento'}],
    employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{},
  };
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  const update=vi.fn();
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={vi.fn()} update={update} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={dispatchCommand} dispatchAttendanceCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Obra Aurora');
  expect(container.textContent).not.toContain('Obra Boreal');
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

it('próximas ações mostram as mesmas pendências de cadastro da carteira e abrem a edição',async()=>{
  const data={obras:[{id:'o1',name:'Obra Aurora',status:'active'}],employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{}};
  const onEditarObra=vi.fn();
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={onEditarObra} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={vi.fn()} dispatchAttendanceCommand={vi.fn()}/>));
  const painel=container.querySelector('[aria-labelledby="work-next-heading"]');
  expect(painel.textContent).not.toContain('Nenhuma ação prioritária');
  expect(painel.textContent).toContain('3 pendências');
  expect(painel.textContent).toContain('cliente não vinculado');
  const acao=[...painel.querySelectorAll('button')].find(b=>b.textContent.includes('Completar o cadastro'));
  await act(async()=>acao.click());
  expect(onEditarObra).toHaveBeenCalledTimes(1);
});

it('no celular as seções da visão geral ficam num seletor, sem quinze fichas quebradas',async()=>{
  const data={obras:[{id:'o1',name:'Obra Aurora',status:'active'}],employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},config:{}};
  await act(async()=>root.render(<ObraDetalhe data={data} obraId="o1" onVoltar={vi.fn()} onTab={vi.fn()} onEditarObra={vi.fn()} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin',role:'admin'}} dispatchCommand={vi.fn()} dispatchAttendanceCommand={vi.fn()}/>));
  const seletor=container.querySelector('select[aria-label="Seção da visão geral"]');
  expect(seletor).not.toBeNull();
  expect([...seletor.options].map(o=>o.textContent)).toContain('Dados do cliente');
  await act(async()=>{seletor.value='cliente';seletor.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(container.querySelector('.work-overview-section h2')?.textContent).toBe('Dados do cliente');
});
