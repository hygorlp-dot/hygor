import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Ponto,PontoGeral} from './Ponto.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.restoreAllMocks();});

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

it('no ponto da obra, Todos com falta fica no ⋯ do lote e só grava depois da confirmação; Desligar sai do cartão',async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  vi.spyOn(window,'confirm').mockReturnValue(true);
  await act(async()=>root.render(<Ponto data={data()} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
  expect(container.querySelector('h1').textContent).toBe('Ponto por obra');
  const bulk=container.querySelector('.obra-attendance__bulk');
  expect([...bulk.querySelectorAll(':scope > button')].map(b=>b.textContent.trim())).toEqual(['Todos presentes']);
  const menu=bulk.querySelector('details.record-more');
  const falta=[...menu.querySelectorAll('button')].find(b=>b.textContent.includes('Todos com falta'));
  await act(async()=>falta.click());
  expect(window.confirm).not.toHaveBeenCalled();
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  const dialog=document.querySelector('[role="dialog"]');
  expect(dialog.textContent).toContain('1 funcionário de Obra Aurora');
  await act(async()=>[...dialog.querySelectorAll('button')].find(b=>b.textContent.trim()==='Marcar falta').click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  expect(dispatchAttendanceCommand.mock.calls[0][0].patches[0].record.status).toBe('F');
  const card=container.querySelector('.obra-attendance-card__workforce');
  expect(card).toBeTruthy();expect([...card.querySelectorAll(':scope > button')].map(b=>b.textContent.trim())).not.toContain('Desligar');
});
