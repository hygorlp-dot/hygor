// V-09: "Cadastrar engenheiro" (Comunicação) chega com o intent open-users e abre a área de usuários.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../../api',async original=>({...(await original()),chamarIA:vi.fn(async()=>({ok:false}))}));
const {default:CentralAdministrador}=await import('./CentralAdministradorView.jsx');
const {WorkflowContext}=await import('../../../features/workflow/WorkflowNavigation.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});
const admin={id:'a',nome:'Admin',role:'admin'};
const data={usuarios:[admin],obras:[],changeLog:[],instanciasAprovacao:[],politicasAprovacao:[]};
const ctx=intent=>({navigate:vi.fn(),intent,scopes:{},rememberScope:null,views:null,returnTo:null,goBack:null});
const ativa=()=>[...container.querySelectorAll('[aria-current="page"]')].map(el=>el.textContent).join('|');
const montar=intent=>act(async()=>root.render(<WorkflowContext.Provider value={ctx(intent)}><CentralAdministrador data={data} update={vi.fn()} showToast={vi.fn()} currentUser={admin}/></WorkflowContext.Provider>));

it('sem intent abre em Histórico de alterações; com open-users abre em Usuários e permissões',async()=>{
  await montar(null);
  expect(ativa()).toContain('Histórico de alterações');
  await montar({tabId:'admin_central',action:'open-users',sequence:2,scope:{}});
  expect(ativa()).toContain('Usuários e permissões');
  expect(ativa()).not.toContain('Histórico de alterações');
});

it('intent de outra tela não muda a área',async()=>{
  await montar({tabId:'cmp',action:'open-users',sequence:3,scope:{}});
  expect(ativa()).toContain('Histórico de alterações');
});
