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
