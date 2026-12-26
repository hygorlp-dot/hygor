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

const comPresenca=()=>{const base=data();base.employees[0].obra='o1';base.attendance={e1:{'2026-11-23':{status:'P',obraId:'o1'}}};return base;};
const naTela=nome=>[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.textContent).trim()===nome);

it('na Gestão do ponto o toque abre o menu e só a situação escolhida é gravada',async()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-23T12:00:00-03:00'));
  try{
    const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
    await act(async()=>root.render(<PontoGeral data={comPresenca()} update={vi.fn()} showToast={vi.fn()} currentUser={admin} onTab={vi.fn()} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
    const celula=container.querySelector('.ponto-dia-cell button[title="Presente"]');
    await act(async()=>celula.click());
    const menu=()=>document.querySelector('[role="dialog"][aria-label^="Situação de Joana Pedreira"]');
    expect(menu().getAttribute('aria-label')).toBe('Situação de Joana Pedreira em 23/11/2026');
    expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
    const opcao=texto=>[...menu().querySelectorAll('button')].find(b=>b.textContent.includes(texto));
    expect(opcao('Presente').getAttribute('aria-pressed')).toBe('true');
    await act(async()=>opcao('Presente').click());
    expect(menu()).toBeNull();expect(document.activeElement).toBe(celula);
    expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
    await act(async()=>celula.click());
    await act(async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
    expect(menu()).toBeNull();expect(document.activeElement).toBe(celula);
    await act(async()=>celula.click());
    await act(async()=>opcao('Falta').click());
    expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
    expect(JSON.stringify(dispatchAttendanceCommand.mock.calls[0][0])).toContain('"status":"F"');
  }finally{vi.useRealTimers();}
});

it('no ponto da obra a busca fica fora da grade e o segundo toque espera a gravação',async()=>{
  let concluir;const dispatchAttendanceCommand=vi.fn(()=>new Promise(resolve=>{concluir=resolve;}));
  await act(async()=>root.render(<Ponto data={data()} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
  expect(container.querySelector('.obra-attendance__employees input')).toBeNull();
  const falta=()=>[...container.querySelectorAll('.obra-attendance-card__status')][2];
  await act(async()=>falta().click());
  expect(falta().disabled).toBe(true);expect(container.querySelector('.obra-attendance-card').textContent).toContain('Salvando');
  await act(async()=>falta().click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  await act(async()=>concluir({ok:true}));
  expect(falta().disabled).toBe(false);
});

it('recusar a confirmação não finaliza o ponto da obra',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(false);
  const update=vi.fn(),dispatchAttendanceCommand=vi.fn(),dispatchCommand=vi.fn();
  const base=data();base.employees[0].obra='o1';
  await act(async()=>root.render(<Ponto data={base} update={update} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchCommand}/>));
  await act(async()=>naTela('Finalizar ponto').click());
  expect(window.confirm.mock.calls[0][0]).toContain('Obra Aurora');expect(window.confirm.mock.calls[0][0]).toContain('Joana Pedreira');
  expect(update).not.toHaveBeenCalled();expect(dispatchCommand).not.toHaveBeenCalled();expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
});

it('Sem marcação só apaga um dia com anotação ou hora extra depois da confirmação',async()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-23T12:00:00-03:00'));
  try{
    const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
    const base=comPresenca();base.attendance.e1['2026-11-23'].note='Chegou mais cedo';
    await act(async()=>root.render(<PontoGeral data={base} update={vi.fn()} showToast={vi.fn()} currentUser={admin} onTab={vi.fn()} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
    const limpar=async()=>{
      await act(async()=>container.querySelector('.ponto-dia-cell button[title="Presente"]').click());
      await act(async()=>[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent.includes('Sem marcação')).click());
    };
    await limpar();
    expect(confirm.mock.calls[0][0]).toContain('Joana Pedreira');expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
    await limpar();
    expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  }finally{vi.useRealTimers();}
});
