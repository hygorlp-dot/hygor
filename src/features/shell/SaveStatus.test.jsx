import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {SaveStatus,saveStatusText} from './SaveStatus.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let host,root;
beforeEach(()=>{host=document.body.appendChild(document.createElement('div'));root=createRoot(host);});
afterEach(()=>{act(()=>root.unmount());host.remove();});

it('salvo: texto completo para o leitor de tela e texto curto com a hora para o celular',async()=>{
  await act(async()=>root.render(<SaveStatus state="idle" lastSavedAt={new Date(2026,11,25,21,16)}/>));
  const status=host.querySelector('[role="status"]');
  expect(status.getAttribute('aria-live')).toBe('polite');
  expect(status.querySelector('.app-save-status-label').textContent).toBe('Salvo às 21:16');
  const curto=status.querySelector('.app-save-status-short');
  expect(curto.textContent).toBe('Salvo 21:16');
  // O curto é a versão visual; o leitor de tela lê o completo uma vez só.
  expect(curto.getAttribute('aria-hidden')).toBe('true');
  expect(status.getAttribute('data-tone')).toBe('success');
});

it('cada estado tem um texto curto escrito, não só a cor',()=>{
  const curtos=['saving','retry_scheduled','offline','conflict','failed','desconhecido'].map(s=>saveStatusText(s).short);
  expect(curtos).toEqual(['Salvando…','Tentando…','Sem conexão','Conflito','Não salvo','Verificando…']);
  expect(saveStatusText('idle',{recoveryAvailable:true})).toMatchObject({label:'Edição protegida pendente',short:'Pendente',tone:'warning'});
  expect(saveStatusText('idle').short).toBe('Salvo');
});

it('botões de ícone do topo têm nome acessível que contém o rótulo curto visível no celular',async()=>{
  const {ThemeMenu}=await import('../../design-system/theme/ThemeMenu.jsx');
  const {ThemeProvider}=await import('../../design-system/theme/ThemeProvider.jsx');
  await act(async()=>root.render(<ThemeProvider><ThemeMenu/></ThemeProvider>));
  const botao=host.querySelector('button.app-theme-button');
  const rotulo=botao.querySelector('.app-header-action__label').textContent;
  expect(rotulo).toBe('Aparência');
  // WCAG 2.5.3: o texto visível faz parte do nome acessível.
  expect(botao.getAttribute('aria-label').toLowerCase()).toContain(rotulo.toLowerCase());
});
