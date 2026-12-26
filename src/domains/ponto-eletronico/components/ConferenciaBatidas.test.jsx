import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import ConferenciaBatidas from './ConferenciaBatidas.jsx';
import {setActiveCompany} from '../../../lib/company-scope.js';
import {sessionContext} from '../../../lib/session-context.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.body.appendChild(document.createElement('div'));root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const botao=nome=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===nome);
const digitar=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
const montar=async dispatchAttendanceCommand=>act(async()=>root.render(<ConferenciaBatidas date="2026-11-23" obraId="o1" currentUser={{id:'a',role:'admin'}}
  dispatchAttendanceCommand={dispatchAttendanceCommand} abrirDetalhe={vi.fn()} data={{obras:[{id:'o1',name:'Obra Aurora'}],employees:[{id:'e1',name:'Ana',obra:'o1',active:true,workSchedules:[{code:'44h-seg-sex',effectiveFrom:'2026-01-01'}]}],attendance:{}}}
  events={[{id:'b1',eventId:'b1',employeeId:'e1',obraId:'o1',tipoRegistro:'ponto',tipoEvento:'entrada',marcadoEm:'2026-11-23T10:00:00.000Z'}]}/>));

it('busca sem resultado oferece limpar e volta a mostrar a equipe',async()=>{
  await montar(vi.fn());
  await digitar(container.querySelector('input'),'zzz');
  expect(container.textContent).toContain('Nenhum funcionário encontrado.');
  await act(async()=>botao('Limpar filtros').click());
  expect(container.querySelector('tbody').textContent).toContain('Ana');
});

it('o diálogo diz por que não confirma, mostra Cancelar e não envia nada',async()=>{
  const comando=vi.fn();
  await montar(comando);
  await act(async()=>botao('Conferir e integrar').click());
  const dialogo=()=>document.querySelector('[role="dialog"]');
  expect(botao('Confirmar e integrar à Gestão do ponto').disabled).toBe(true);
  expect(dialogo().textContent).toContain('Para confirmar: Preencha os horários em ordem.');
  await digitar([...dialogo().querySelectorAll('input[type="time"]')].at(-1),'17:00');
  expect(dialogo().textContent).toContain('Para confirmar: Escreva a justificativa');
  await act(async()=>botao('Cancelar').click());
  expect(comando).not.toHaveBeenCalled();
});

it('Definir escala no RH deixa a pessoa onde Equipes lê, também na MRC',async()=>{
  setActiveCompany('mrc');
  try{
    const onTab=vi.fn();
    await act(async()=>root.render(<ConferenciaBatidas date="2026-11-23" obraId="o1" currentUser={{id:'a',role:'admin'}} onTab={onTab} abrirDetalhe={vi.fn()}
      data={{obras:[{id:'o1',name:'Obra Aurora'}],employees:[{id:'e1',name:'Ana',obra:'o1',active:true}]}} events={[]}/>));
    await act(async()=>botao('Definir escala no RH').click());
    expect(onTab).toHaveBeenCalledWith('equipe');
    expect(sessionContext.getItem('arcd_editar_funcionario')).toBe('e1');
  }finally{sessionContext.removeItem('arcd_editar_funcionario');setActiveCompany('arcd');}
});
