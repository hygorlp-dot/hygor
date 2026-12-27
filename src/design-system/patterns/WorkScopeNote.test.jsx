import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,it} from 'vitest';
import {WorkScopeNote,companyScope,workScopeLabel} from './WorkScopeNote.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let root,container;
afterEach(()=>{act(()=>root?.unmount());container?.remove();});
const render=element=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);act(()=>root.render(element));return container.querySelector('[role="note"]');};

it('tela da empresa para quem é vinculado a uma obra diz o acesso dele, não a empresa toda',()=>{
  expect(render(<WorkScopeNote id="n" source="empresa" {...companyScope({obraId:'a'},[{id:'a',name:'Alameda'}])}/>).textContent).toBe('Escopo: Seu acesso · obra Alameda · A Obra em foco não filtra esta tela');
  expect(workScopeLabel(companyScope({},[]))).toBe('Empresa · todas as obras');
});

it('obra sem nome não vira "Obra Obra atual"',()=>{
  expect(workScopeLabel({kind:'obra',name:''})).toBe('Nenhuma obra escolhida');
  expect(workScopeLabel({kind:'todas',includesDone:true})).toBe('Todas as obras, inclusive concluídas');
});

it('conta bancária e recorte da tela saem da mesma função do rótulo',()=>{
  expect(workScopeLabel({kind:'conta'})).toBe('Todas as contas');
  expect(workScopeLabel({kind:'conta',name:'Inter'})).toBe('Conta Inter');
  expect(workScopeLabel({kind:'recorte',name:'Sem lotação'})).toBe('Sem lotação');
  expect(render(<WorkScopeNote id="n" kind="conta" name="Inter" source="local"/>).textContent).toBe('Escopo: Conta Inter · filtro desta tela; a Obra em foco não muda');
});

it('nome que já começa com "Obra" não vira "Obra Obra …"',()=>{
  expect(workScopeLabel({kind:'obra',name:'Obra Alfa'})).toBe('Obra Alfa');
  expect(workScopeLabel({kind:'obra',name:'obra do centro'})).toBe('obra do centro');
  expect(workScopeLabel({kind:'obra',name:'Obrador Norte'})).toBe('Obra Obrador Norte');
  expect(workScopeLabel({kind:'obra',name:'Residencial Alameda'})).toBe('Obra Residencial Alameda');
});
