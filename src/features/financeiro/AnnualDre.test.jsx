import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {registrarConfirmacao} from '../../design-system/confirmacao.js';
import {ANNUAL_GROUPS} from '../../domains/dre/annual-statement.js';

const rows=[{id:'a',label:'Receita de obras',group:ANNUAL_GROUPS[0].id,sources:[]}];
vi.mock('../../api.js',()=>({consultarDreAnual:vi.fn(async()=>({ok:true,issues:[],months:Array.from({length:12},()=>({sources:{},lines:{},entries:[]})),layout:{version:1,rows}})),salvarLayoutDreAnual:vi.fn()}));
vi.mock('../../domains/dre/annual-statement.js',async original=>({...await original(),buildAnnualStatement:()=>['netProfit','netRevenue','netMargin'].map(id=>({id,label:id,kind:'total',values:Array(12).fill(0),total:0}))}));
const {default:AnnualDre}=await import('./AnnualDre.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root,soltar,pergunta;
beforeEach(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;};
  pergunta=null;soltar=registrarConfirmacao(pedido=>{pergunta=pedido;});
  container=document.createElement('div');document.body.append(container);root=createRoot(container);
});
afterEach(()=>{act(()=>root.unmount());container.remove();soltar();});
const clicar=texto=>act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent===texto).click());

it('cancelar os ajustes do DRE só pergunta quando algo mudou, e desistir mantém o rascunho',async()=>{
  await act(async()=>root.render(<AnnualDre update={vi.fn()} currentUser={{role:'admin'}}/>));
  await clicar('Ajustar linhas');await clicar('Cancelar');
  expect(pergunta).toBeNull();
  await clicar('Ajustar linhas');
  const nome=container.querySelector('dialog fieldset input');
  act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(nome,'Receita de serviços');nome.dispatchEvent(new Event('input',{bubbles:true}));});
  await clicar('Cancelar');
  expect(container.querySelector('dialog').open).toBe(false);
  await act(async()=>pergunta.resolver(null));
  expect(container.querySelector('dialog').open).toBe(true);
  expect(container.querySelector('dialog fieldset input').value).toBe('Receita de serviços');
  await clicar('Cancelar');await act(async()=>pergunta.resolver(''));
  expect(container.querySelector('dialog fieldset')).toBeNull();
});
