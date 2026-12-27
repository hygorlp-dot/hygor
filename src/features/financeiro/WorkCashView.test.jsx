import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,it,vi} from 'vitest';
import WorkCashView from './WorkCashView.jsx';
import {WorkflowContext} from '../workflow/WorkflowNavigation.jsx';
import {setWorkContextObra,useActiveWorkContextScreen} from '../workflow/work-context.js';
import {WorkContextStamp} from '../workflow/WorkContextStamp.jsx';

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

const abrir=(role,caixaObra)=>{
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{navigate:vi.fn(),intent:null,scopes:{}}}><WorkCashView data={{obras:[{id:'o',name:'Obra A',hasCaixa:true}],caixaObra}} currentUser={{id:'u',role}} categories={[{v:'material',l:'Material'}]} showToast={()=>{}}/></WorkflowContext.Provider>));
};
it('o extrato busca pela descrição e pagina, e a busca vazia permite voltar',()=>{
  abrir('admin',Array.from({length:14},(_,i)=>({id:`m${i}`,obraId:'o',tipo:'aporte',valor:10,data:'2026-10-01',descricao:`Envio ${i}`})));
  const linhas=()=>container.querySelectorAll('.work-cash__movement h3').length;
  const buscar=texto=>act(()=>{const campo=container.querySelector('input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,texto);campo.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(linhas()).toBe(12);expect(container.textContent).toContain('1–12 de 14 lançamentos');
  buscar('envio 13');expect(linhas()).toBe(1);
  buscar('nada');expect(container.textContent).toContain('Nenhum lançamento nesta busca');
  act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Ver todos').click());
  expect(linhas()).toBe(12);
});
it('quem só consulta lê o motivo de não haver botões; quem lança vê o verbo do título',()=>{
  abrir('engenheiro',[]);
  expect(container.textContent).toContain('Só consulta');
  act(()=>root.unmount());container.remove();
  abrir('admin',[]);
  expect(container.textContent).not.toContain('Só consulta');
  act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Registrar despesa').click());
  expect(document.querySelector('[role=dialog] button[type=submit]').textContent).toBe('Registrar despesa');
});
it('a entrada usa o mesmo nome do indicador e grava o tipo de sempre',async()=>{
  const dispatch=vi.fn(async()=>({ok:true})),showToast=vi.fn();
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{navigate:vi.fn(),intent:null,scopes:{}}}><WorkCashView data={{obras:[{id:'o',name:'Obra A',hasCaixa:true}],caixaObra:[]}} currentUser={{id:'u',role:'admin'}} categories={[]} showToast={showToast} dispatchCommand={dispatch}/></WorkflowContext.Provider>));
  act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Registrar entrada').click());
  const valor=document.querySelector('[role=dialog] input[type=number]');
  act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(valor,'80');valor.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>document.querySelector('[role=dialog] button[type=submit]').click());
  expect(dispatch.mock.calls[0][0].payload.movement).toMatchObject({tipo:'aporte',valor:80,obraId:'o'});
  expect(showToast).toHaveBeenCalledWith('Entrada registrada.',undefined);
});
it('com obra em foco sem caixa, Abrir Obras leva a obra junto',()=>{
  const navigate=vi.fn();setWorkContextObra('o');
  try{
    mount({id:'u',role:'admin'},navigate);
    act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Abrir Obras').click());
    expect(navigate).toHaveBeenCalledWith('obras',{obraId:'o'});
  }finally{act(()=>setWorkContextObra(''));}
});

it('valor em branco marca o campo e não envia; sem obra com caixa o topo não pede obra',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  const tela=hasCaixa=><WorkflowContext.Provider value={{navigate:vi.fn(),intent:null,scopes:{}}}><Topo/><WorkCashView data={{obras:[{id:'o',name:'Obra A',hasCaixa}],caixaObra:[]}} currentUser={{id:'u',role:'admin'}} categories={[]} showToast={()=>{}} dispatchCommand={dispatch}/></WorkflowContext.Provider>;
  const Topo=()=><output>{useActiveWorkContextScreen()?'pede obra':'sem seletor'}</output>;
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(tela(true)));
  expect(container.querySelector('output').textContent).toBe('pede obra');
  expect(container.textContent).toContain('Use Registrar entrada para o dinheiro entregue à obra.');
  act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Registrar entrada').click());
  await act(async()=>document.querySelector('[role=dialog] button[type=submit]').click());
  expect(document.querySelector('[role=dialog]').textContent).toContain('Informe um valor maior que zero.');
  expect(document.querySelector('[role=dialog] input[type=number]').getAttribute('aria-invalid')).toBe('true');
  expect(dispatch).not.toHaveBeenCalled();
  act(()=>root.render(tela(false)));
  expect(container.querySelector('output').textContent).toBe('sem seletor');
});

it('repetir a entrada que falhou reenvia a mesma chave; corrigir o valor troca só a chave',async()=>{
  const dispatch=vi.fn(async()=>({ok:false,reason:'Sem conexão'}));
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  act(()=>root.render(<WorkflowContext.Provider value={{navigate:vi.fn(),intent:null,scopes:{}}}><WorkCashView data={{obras:[{id:'o',name:'Obra A',hasCaixa:true}],caixaObra:[]}} currentUser={{id:'u',role:'admin'}} categories={[]} showToast={()=>{}} dispatchCommand={dispatch}/></WorkflowContext.Provider>));
  act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Registrar entrada').click());
  const escrever=v=>act(()=>{const el=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));});
  const enviar=()=>act(async()=>document.querySelector('[role=dialog] button[type=submit]').click());
  escrever('80');await enviar();await enviar();escrever('90');await enviar();
  const [a,b,c]=dispatch.mock.calls.map(([comando])=>comando);
  expect(b).toEqual(a);
  expect(c.payload.movement.id).toBe(a.payload.movement.id);expect(c.idempotencyKey).not.toBe(a.idempotencyKey);
});

it('o topo só lista obras com caixa e é o seletor da tela, sem "Obra do caixa"',()=>{
  const obras=[{id:'o',name:'Obra A',hasCaixa:true,status:'active'},{id:'p',name:'Obra B',status:'active'},{id:'q',name:'Obra C',hasCaixa:true,status:'done'}];
  const data={obras,caixaObra:[{id:'a',obraId:'q',tipo:'aporte',valor:80,data:'2026-10-01',descricao:'Envio C'}]};
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
  try{
    act(()=>root.render(<WorkflowContext.Provider value={{navigate:vi.fn(),intent:null,scopes:{}}}><WorkContextStamp obras={obras.filter(o=>o.status!=='done')} todasObras={obras}/><WorkCashView data={data} currentUser={{id:'u',role:'admin'}} showToast={()=>{}}/></WorkflowContext.Provider>));
    const topo=container.querySelector('[data-testid="work-context-stamp"] select');
    expect([...topo.options].map(o=>o.textContent)).toEqual(['Obra A','Obra C']);
    expect([...container.querySelectorAll('select')].some(s=>s.labels?.[0]?.textContent.includes('Obra do caixa'))).toBe(false);
    expect(container.querySelector('#caixa-escopo').textContent).toBe('Escopo: Obra Obra A · segue a Obra em foco');
    act(()=>{topo.value='q';topo.dispatchEvent(new Event('change',{bubbles:true}));});
    expect(container.querySelector('#caixa-escopo').textContent).toContain('Obra C');
    expect(container.textContent).toContain('Envio C');
  }finally{act(()=>setWorkContextObra(''));}
});
