import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,it,vi} from 'vitest';
import WorkCashView from './WorkCashView.jsx';
import {WorkflowContext} from '../workflow/WorkflowNavigation.jsx';

let root,container;
afterEach(()=>{act(()=>root?.unmount());container?.remove();root=null;});
const mount=(user,navigate)=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{navigate,intent:null,scopes:{}}}><WorkCashView data={{obras:[{id:'o',name:'Obra A'}],caixaObra:[]}} currentUser={user} showToast={()=>{}}/></WorkflowContext.Provider>));
};

// FI-2: sem obra com caixa, o vazio leva ao cadastro em vez de só descrever a opção.
it('sem caixa ativado, Abrir Obras leva ao cadastro das obras',()=>{
  const navigate=vi.fn();
  mount({id:'u',role:'admin'},navigate);
  expect(container.textContent).toContain('Nenhuma obra com caixa ativado');
  expect(container.textContent).toContain('abra Obras, edite a obra e marque Esta obra possui caixa de obra');
  const open=[...container.querySelectorAll('button')].find(b=>b.textContent==='Abrir Obras');
  act(()=>open.click());
  expect(navigate).toHaveBeenCalledWith('obras');
});
it('quem não acessa Obras recebe a orientação sem botão',()=>{
  mount({id:'u',role:'financeiro',accessTabs:['caixa','conc']},vi.fn());
  expect([...container.querySelectorAll('button')].some(b=>b.textContent==='Abrir Obras')).toBe(false);
  expect(container.textContent).toContain('Peça a quem cadastra obras');
});
