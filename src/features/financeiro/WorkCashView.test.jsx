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

it('cancelar lançamento sem motivo não grava, e o motivo vai com a versão que a pessoa viu',async()=>{
  const movimento={id:'m',obraId:'o',tipo:'despesa',categoria:'material',valor:50,data:'2026-11-10',descricao:'Pregos',version:2};
  const aporte={id:'a',obraId:'o',tipo:'aporte',valor:200,data:'2026-11-01',descricao:'Envio'};
  const data={obras:[{id:'o',name:'Obra A',hasCaixa:true}],caixaObra:[aporte,movimento]};
  const prompt=vi.spyOn(window,'prompt').mockReturnValueOnce(null).mockReturnValueOnce('Lançado em dobro');
  const dispatch=vi.fn(async command=>({ok:true,command:typeof command==='function'?command(data):command}));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{navigate:vi.fn(),intent:null,scopes:{}}}><WorkCashView data={data} currentUser={{id:'u',role:'admin'}} showToast={()=>{}} dispatchCommand={dispatch}/></WorkflowContext.Provider>));
  const cancelar=()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Cancelar lançamento');
  await act(async()=>cancelar().click());
  expect(prompt.mock.calls[0][0]).toContain('Pregos');expect(dispatch).not.toHaveBeenCalled();
  await act(async()=>cancelar().click());
  const sent=await dispatch.mock.results[0].value;
  expect(sent.command).toMatchObject({expectedVersion:2,payload:{reason:'Lançado em dobro'}});
  prompt.mockRestore();
});

it('o extrato filtra por mês sem mudar o saldo, e o cancelamento fica no menu do lançamento',()=>{
  const data={obras:[{id:'o',name:'Obra A',hasCaixa:true}],caixaObra:[
    {id:'a',obraId:'o',tipo:'aporte',valor:200,data:'2026-10-01',descricao:'Envio'},
    {id:'m',obraId:'o',tipo:'despesa',categoria:'material',valor:50,data:'2026-11-10',descricao:'Pregos'}]};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{navigate:vi.fn(),intent:null,scopes:{}}}><WorkCashView data={data} currentUser={{id:'u',role:'admin'}} showToast={()=>{}}/></WorkflowContext.Provider>));
  const titulos=()=>[...container.querySelectorAll('.work-cash__movement h3')].map(h=>h.textContent).sort();
  const saldo=()=>container.querySelector('.mrc-kpi__value').textContent;
  expect(titulos()).toEqual(['Envio','Pregos']);
  expect(container.querySelector('summary[aria-label="Mais ações de Pregos"]')).toBeTruthy();
  const antes=saldo(),mes=[...container.querySelectorAll('select')].find(s=>s.labels[0]?.textContent.includes('Mês do extrato'));
  act(()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(mes,'2026-11');mes.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(titulos()).toEqual(['Pregos']);
  expect(saldo()).toBe(antes);
});
