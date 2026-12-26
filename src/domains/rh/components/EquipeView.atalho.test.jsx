// Revisão de 25/12/2026: o atalho dos Indicadores de RH limpa busca, lotação e regime
// antes de aplicar a pendência, para a lista bater com o número do indicador.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import Equipe from './EquipeView.jsx';
import {WorkflowContext} from '../../../features/workflow/WorkflowNavigation.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data={obras:[{id:'obra-a',name:'Obra Alfa',status:'active'}],
  employees:[{id:'e1',name:'Ana Sem Data',role:'Pedreiro',obra:'obra-a',startDate:'2026-01-01',active:true,remunerationMode:'daily',dailyRate:150},
    {id:'e2',name:'Bia Com ASO',role:'Servente',obra:'obra-a',startDate:'2026-01-01',active:true,remunerationMode:'daily',dailyRate:120,examExpiresAt:'2030-01-01'}],
  advances:[],attendance:{},config:{}};
const campo=rotulo=>[...container.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith(rotulo));
const valor=rotulo=>{const l=campo(rotulo);return (l.control||container.querySelector(`#${l.htmlFor}`)||l.querySelector('select,input')).value;};

it.each([['review-missing-document-dates','no_dates'],['review-expired-documents','documents']])('o atalho %s limpa busca, lotação e regime e aplica a pendência',async(action,pendencia)=>{
  const views=new Map([
    [JSON.stringify(['equipe','','search']),'Maria'],
    [JSON.stringify(['equipe','','work']),'obra-a'],
    [JSON.stringify(['equipe','','mode']),'clt'],
    [JSON.stringify(['equipe','','status']),'desligado'],
  ]);
  const contexto={navigate:vi.fn(),intent:{tabId:'equipe',action,scope:{},sequence:1},scopes:{},rememberScope:vi.fn(),views,returnTo:null,goBack:null};
  await act(async()=>root.render(<WorkflowContext.Provider value={contexto}><Equipe data={data} update={vi.fn()} showToast={vi.fn()} currentUser={{id:'u',role:'rh'}} dispatchCommand={vi.fn()}/></WorkflowContext.Provider>));
  expect(valor('Pesquisar na equipe')).toBe('');
  expect(valor('Filtrar por lotação')).toBe('all');
  expect(valor('Regime da equipe')).toBe('all');
  expect(valor('Situação da equipe')).toBe('ativo');
  expect(valor('Pendências da equipe')).toBe(pendencia);
  if(pendencia==='no_dates'){
    expect(container.textContent).toContain('Ana Sem Data');
    expect(container.textContent).not.toContain('Bia Com ASO');
  }
});
