// V-04: "Mostrar tarefas em aberto" some junto com o vazio; o foco vai para a lista.
import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {SectorTasks} from './SectorTasks.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{sessionStorage.clear();container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('com a busca sem resultado, Mostrar tarefas em aberto volta ao padrão e leva o foco à lista',async()=>{
  await act(async()=>root.render(<SectorTasks data={{conferencias:[],obras:[]}} user={{id:'a',role:'admin'}}/>));
  expect(container.textContent).toContain('Nenhuma tarefa de conferência em aberto');
  const busca=container.querySelector('input');
  const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  await act(async()=>{setter.call(busca,'sem resultado');busca.dispatchEvent(new Event('input',{bubbles:true}));});
  const mostrar=[...container.querySelectorAll('button')].find(b=>b.textContent.trim()==='Mostrar tarefas em aberto');
  expect(mostrar).toBeTruthy();
  mostrar.focus();
  await act(async()=>mostrar.click());
  expect(mostrar.isConnected).toBe(false);
  expect(document.activeElement).toBe(container.querySelector('[role="region"][aria-label="Lista de tarefas de conferência"]'));
  expect(container.querySelector('input').value).toBe('');
  expect(container.textContent).toContain('Nenhuma tarefa de conferência em aberto');
});
