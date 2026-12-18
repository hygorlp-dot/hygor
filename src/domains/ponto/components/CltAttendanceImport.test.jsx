import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { CltAttendanceImport } from './CltAttendanceImport.jsx';

it('permite ao RH incluir dois movimentos, remover um e confirmar os minutos', () => {
  const date = '2026-11-04';
  const employee = { id:'e', obra:'o', startDate:date, endDate:date, remunerationMode:'clt' };
  const data = { employees:[employee], obras:[{id:'o'}], attendance:{e:{[date]:{status:'FG',obraId:'o'}}},
    attendanceLocks:{[date+'__o']:{locked:true}} };
  const onImport = vi.fn();
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  const button = name => [...container.querySelectorAll('button')].find(b => b.textContent === name);
  const click = el => act(()=>el.click());
  const select = (el,value) => act(()=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));});
  try {
    act(()=>root.render(<CltAttendanceImport data={data} employee={employee} draft={{competence:'2026-11'}} onImport={onImport}/>));
    select(container.querySelector('select'),'none');
    click(button('Adicionar ocorrência'));
    select(container.querySelector('select[aria-label="Ocorrência AEJ"]'),'debito');
    const minutes=container.querySelector('input[type=number]');
    act(()=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(minutes,'45');
      minutes.dispatchEvent(new Event('input',{bubbles:true}));
    });
    click(button('Adicionar ocorrência'));
    const remove=container.querySelectorAll('button');
    click([...remove].filter(b=>b.textContent==='Remover ocorrência')[1]);
    click([...container.querySelectorAll('input[type=checkbox]')].at(-1));
    click(button('Aplicar ponto ao holerite'));
    expect(onImport).toHaveBeenCalledOnce();
    expect(onImport.mock.calls[0][0].options.classifications[date].ocorrenciasAej).toEqual([{tipo:'debito',minutos:'45'}]);
  } finally {act(()=>root.unmount());container.remove();}
});
