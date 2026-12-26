import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api.js',()=>({alterarMinhaSenha:vi.fn(),criarPrimeiroAdmin:vi.fn(),entrarComEmail:vi.fn(async()=>({ok:false,erro:'Não entrou.'})),entrarComPin:vi.fn(async()=>({ok:false,erro:'PIN incorreto.'}))}));
const {default:LoginScreen}=await import('./LoginScreen.jsx');
const api=await import('../../api.js');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(async()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);await act(async()=>root.render(<LoginScreen onLogin={vi.fn()}/>));});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.clearAllMocks();});
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes(texto));
const digitar=(id,valor)=>act(async()=>{const c=document.getElementById(id);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(c,valor);c.dispatchEvent(new Event('input',{bubbles:true}));});
const tecla=key=>act(async()=>{document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));});

it('o PIN aceita teclado: números, Backspace e Enter, sem guardar o PIN fora da tela',async()=>{
  const gravar=vi.spyOn(Storage.prototype,'setItem'),logs=['log','info','warn','error'].map(m=>vi.spyOn(console,m));
  await act(async()=>botao('PIN de acesso').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0})));
  await digitar('login-identificador','Operador QA');
  await act(async()=>botao('Continuar com PIN').click());
  for(const k of ['7','3','9','Backspace','1','8'])await tecla(k);
  expect(container.querySelector('[aria-label="4 de 6 dígitos informados"]')).toBeTruthy();
  expect(api.entrarComPin).not.toHaveBeenCalled();
  await tecla('Enter');
  expect(api.entrarComPin).toHaveBeenCalledExactlyOnceWith('Operador QA','7318');
  expect(container.querySelector('[role="alert"]').textContent).toContain('PIN incorreto.');
  expect(container.querySelector('[aria-label="0 de 6 dígitos informados"]')).toBeTruthy();
  expect(container.innerHTML).not.toContain('7318');
  expect(gravar).not.toHaveBeenCalled();
  logs.forEach(l=>expect(l).not.toHaveBeenCalled());
  gravar.mockRestore();logs.forEach(l=>l.mockRestore());
});

it('diz qual campo falta, leva o foco até ele e não chama o servidor',async()=>{
  const entrar=()=>act(async()=>container.querySelector('form').requestSubmit());
  await digitar('login-email','nome');await entrar();
  expect(container.querySelector('[role="alert"]').textContent).toContain('Confira o e-mail');
  expect(document.activeElement.id).toBe('login-email');
  await digitar('login-email','nome@mrc.test');await entrar();
  expect(container.querySelector('[role="alert"]').textContent).toContain('Informe a senha.');
  expect(document.activeElement.id).toBe('login-senha');
  expect(document.activeElement.getAttribute('aria-invalid')).toBe('true');
  expect(api.entrarComEmail).not.toHaveBeenCalled();
});

it('primeiro acesso e Alterar senha marcam o campo recusado e levam o foco até ele',async()=>{
  await act(async()=>root.render(<LoginScreen onLogin={vi.fn()} precisaSetup/>));
  const enviar=()=>act(async()=>container.querySelector('form').requestSubmit());
  await enviar();
  expect(document.activeElement.id).toBe('setup-nome');
  await digitar('setup-nome','Gestor QA');await digitar('setup-pin','12');await enviar();
  expect(document.activeElement.id).toBe('setup-pin');
  expect(document.activeElement.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement.getAttribute('aria-describedby')).toBe('setup-dica login-erro');
  expect(api.criarPrimeiroAdmin).not.toHaveBeenCalled();
  await act(async()=>root.render(<LoginScreen onLogin={vi.fn()}/>));
  await act(async()=>botao('Alterar senha').click());
  await digitar('change-account','nome@mrc.test');await digitar('change-current','atual-qa');await digitar('change-next','curta');await digitar('change-confirmation','curta');
  await act(async()=>document.getElementById('login-change-password').requestSubmit());
  expect(document.activeElement.id).toBe('change-next');
  expect(document.activeElement.getAttribute('aria-invalid')).toBe('true');
  expect(api.alterarMinhaSenha).not.toHaveBeenCalled();
});
