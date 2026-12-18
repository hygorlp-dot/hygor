import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Qualidade,SegurancaObra} from './QualidadeSeguranca.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data={
  obras:[{id:'o1',name:'Obra Alfa'}],
  scheduleActivities:[{id:'a1',obraId:'o1',nome:'Concretagem da laje'}],
  jobRiskAnalyses:[],
  workPermits:[{id:'p1',obraId:'o1',status:'liberada'},{id:'p2',obraId:'outra',status:'liberada'}],
  qualidadeRegistros:[],
  usuarios:[],
};
const clicar=async texto=>{
  const botao=[...container.querySelectorAll('button')].find(b=>b.textContent.includes(texto));
  expect(botao,texto).toBeTruthy();
  await act(async()=>botao.click());
};

it('segurança conta só as permissões liberadas desta obra',async()=>{
  await act(async()=>root.render(<SegurancaObra data={data} showToast={()=>{}} currentUser={{id:'u1'}} obraIdFixo="o1" dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('1 PT liberada');
  expect(container.textContent).not.toContain('2 PTs liberadas');
});

it('permissão de trabalho sem atividade não envia comando',async()=>{
  const showToast=vi.fn(),dispatchCommand=vi.fn();
  await act(async()=>root.render(<SegurancaObra data={data} showToast={showToast} currentUser={{id:'u1'}} obraIdFixo="o1" dispatchCommand={dispatchCommand}/>));
  await clicar('Liberar');
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(showToast).toHaveBeenCalledWith('Selecione a atividade da permissão.','error');
});

it('qualidade abre para a obra fixa',async()=>{
  await act(async()=>root.render(<Qualidade data={data} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} obraIdFixo="o1" dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Qualidade · FVS e FVM');
});
