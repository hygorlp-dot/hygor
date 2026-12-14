import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Ponto,PontoGeral} from './Ponto.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data=()=>({
  obras:[{id:'o1',name:'Obra Aurora',status:'andamento'}],
  employees:[{id:'e1',name:'Joana Pedreira',role:'Pedreira',obraId:'o1',active:true,admissionDate:'2020-01-01',dailyRate:200}],
  attendance:{},config:{},
});
const admin={id:'a',nome:'Admin',role:'admin'};

it('o ponto da obra lista a equipe lotada nela sem gravar nada ao abrir',async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  await act(async()=>root.render(<Ponto data={data()} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Joana Pedreira');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
});

it('o ponto geral abre para o administrador sem gravar nada',async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  await act(async()=>root.render(<PontoGeral data={data()} update={vi.fn()} showToast={vi.fn()} currentUser={admin} onTab={vi.fn()} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Obra Aurora');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
});
