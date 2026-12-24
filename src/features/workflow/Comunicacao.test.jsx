// VG-6 (crítica de 24/12/2026): Comunicação abre na conversa, tarefas vêm depois,
// um vazio só e "Cadastrar engenheiro" quando não há engenheiro de campo.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api.js',async original=>({...(await original()),listarAjustesRanking:vi.fn(async()=>({ok:true,ajustes:[]}))}));
const {Comunicacao}=await import('./Comunicacao.jsx');
const {WorkflowContext}=await import('./WorkflowNavigation.jsx');
const {ABRIR_CHAT_EVENT}=await import('./chat-events.js');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});
const admin={id:'a',nome:'Admin',role:'admin'};
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);

it('abre na conversa, com as tarefas depois, um vazio só e o atalho para cadastrar engenheiro',async()=>{
  const navigate=vi.fn(),aberturas=vi.fn();
  window.addEventListener(ABRIR_CHAT_EVENT,aberturas);
  await act(async()=>root.render(<WorkflowContext.Provider value={{navigate,intent:null,scopes:{},rememberScope:null,views:null,returnTo:null,goBack:null}}>
    <Comunicacao data={{usuarios:[admin],obras:[],conferencias:[]}} currentUser={admin} showToast={vi.fn()}/></WorkflowContext.Provider>));
  const titulos=[...container.querySelectorAll('h2')].map(h=>h.textContent);
  expect(titulos.indexOf('Conversa da equipe')).toBeGreaterThanOrEqual(0);
  expect(titulos.indexOf('Conversa da equipe')).toBeLessThan(titulos.indexOf('Tarefas de conferência'));
  await act(async()=>botao('Abrir conversa da equipe').click());
  expect(aberturas).toHaveBeenCalledTimes(1);
  window.removeEventListener(ABRIR_CHAT_EVENT,aberturas);
  // Com o filtro no padrão, um vazio só e sem mandar ajustar filtro.
  expect(container.querySelectorAll('[data-state="empty"]').length).toBe(2);
  expect(container.textContent).not.toContain('Nenhum resultado em tarefas');
  expect(container.textContent).not.toMatch(/recorte|ajuste a busca/);
  expect(container.textContent).toContain('Nenhuma tarefa de conferência em aberto');
  await act(async()=>botao('Cadastrar engenheiro').click());
  expect(navigate).toHaveBeenCalledWith('admin_central',{},{action:'open-users'});
});
