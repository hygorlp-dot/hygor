// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';
import Obras from './ObrasCarteira.jsx';

vi.mock('../../../api.js',async original=>({...await original(),statusOneDrive:vi.fn(async()=>({ok:false}))}));
let host,root,dispatchCommand;
const largura=window.innerWidth;
const fases=[{id:'f1',nome:'Estudo',cor:'#0D47A1',ordem:0},{id:'f2',nome:'Obra',cor:'#1E6B31',ordem:1}];
const obras=[{id:'o1',name:'Zeta',status:'active',faseId:'f2',contractValue:100},{id:'o2',name:'Alfa',status:'active',faseId:'f2',contractValue:50}];
const botao=nome=>[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()===nome||b.getAttribute('aria-label')===nome).at(-1);
beforeEach(async()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  window.innerWidth=1440;
  dispatchCommand=vi.fn(async()=>({ok:true}));
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
  await act(async()=>root.render(<><Obras data={{obras,fases,fasesVersion:3,employees:[],usuarios:[]}} update={vi.fn()} dispatchCommand={dispatchCommand} showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}}/><ConfirmacaoHost/></>));
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();window.innerWidth=largura;});

it('ordenar por nome muda a sequência dos cartões',async()=>{
  const nomes=()=>[...host.querySelectorAll('article h2')].map(h=>h.textContent);
  expect(nomes()).toEqual(['Zeta','Alfa']);
  const ordem=host.querySelector('select[aria-label="Ordenar obras"]');
  await act(async()=>{ordem.value='nome';ordem.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(nomes()).toEqual(['Alfa','Zeta']);
});

it('excluir fase diz para onde vão as obras e preserva fase criada enquanto a pergunta estava aberta',async()=>{
  await act(async()=>botao('Quadro por fase').click());
  await act(async()=>botao('Excluir fase').click());
  expect(document.body.textContent).toContain('As 2 obras desta coluna vão para "Estudo"');
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>botao('Excluir fase').click());
  const comando=dispatchCommand.mock.calls[0][0]({fases:[...fases,{id:'f3',nome:'Nova',ordem:2}],fasesVersion:4});
  expect(comando.expectedVersion).toBe(4);
  expect(comando.payload.phases.map(f=>f.id)).toEqual(['f1','f3']);
});
