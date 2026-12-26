// V-01, V-04 e V-09: calendário recolhido sem evento futuro, aberto quando um evento futuro
// chega (salvo ou sincronizado) e botão de alternância que leva o foco à grade.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {CalendarioEmpresa} from './CalendarioEmpresa.jsx';
import {registrarConfirmacao} from '../../design-system/confirmacao.js';
import {today} from '../../legacy/format.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const futuro=()=>{const d=new Date(`${today()}T12:00:00`);d.setDate(d.getDate()+3);return d.toISOString().slice(0,10);};
const render=eventosEmpresa=>act(async()=>root.render(<CalendarioEmpresa data={{eventosEmpresa}} update={vi.fn(async()=>({ok:true}))} showToast={vi.fn()} currentUser={{id:'a',nome:'Admin'}}/>));

it('sem evento futuro fica recolhido; um evento futuro que chega depois abre a grade',async()=>{
  await render([]);
  const alternar=botao('Ver o mês');
  expect(alternar.getAttribute('aria-expanded')).toBe('false');
  expect(container.textContent).toContain('Nenhum evento futuro');
  expect(container.querySelector('[role="group"][aria-label^="Calendário de"]')).toBeNull();
  // Chegou pela sincronização (ou foi salvo): a grade abre sem recarregar a tela.
  await render([{id:'e1',titulo:'Reunião geral',data:futuro(),tipo:'reuniao'}]);
  expect(container.querySelector('[role="group"][aria-label^="Calendário de"]')).not.toBeNull();
  expect(botao('Recolher o mês').getAttribute('aria-expanded')).toBe('true');
  expect(container.textContent).not.toContain('Nenhum evento futuro');
  expect(container.textContent).toContain('Reunião geral');
});

it('Ver o mês continua na tela, alterna aria-expanded e leva o foco à grade',async()=>{
  await render([]);
  const alternar=botao('Ver o mês');
  alternar.focus();
  await act(async()=>alternar.click());
  const grade=container.querySelector('[role="group"][aria-label^="Calendário de"]');
  expect(grade).not.toBeNull();
  expect(document.activeElement).toBe(grade);
  // O mesmo botão (agora "Recolher o mês") segue montado e controla a grade.
  expect(alternar.isConnected).toBe(true);
  expect(alternar.textContent.trim()).toBe('Recolher o mês');
  expect(alternar.getAttribute('aria-controls')).toBe(grade.id);
  await act(async()=>alternar.click());
  expect(container.querySelector('[role="group"][aria-label^="Calendário de"]')).toBeNull();
  expect(alternar.getAttribute('aria-expanded')).toBe('false');
});

it('excluir evento só grava depois do sim, sobre os dados atuais, e mostra o motivo da recusa',async()=>{
  const pedidos=[],desligar=registrarConfirmacao(p=>pedidos.push(p));
  const update=vi.fn(async()=>({ok:false,reason:'Seu perfil não pode alterar eventos.'})),showToast=vi.fn();
  const evento={id:'e1',titulo:'Reunião geral',data:today(),tipo:'reuniao'};
  await act(async()=>root.render(<CalendarioEmpresa data={{eventosEmpresa:[evento]}} update={update} showToast={showToast} currentUser={{id:'a'}}/>));
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===String(Number(today().slice(8)))).click());
  await act(async()=>botao('Excluir').click());
  expect(pedidos[0].title).toBe('Excluir o evento Reunião geral?');
  await act(async()=>pedidos[0].resolver(null));
  expect(update).not.toHaveBeenCalled();
  await act(async()=>botao('Excluir').click());
  await act(async()=>pedidos[1].resolver(''));
  expect(update.mock.calls[0][0]({eventosEmpresa:[evento,{id:'novo'}]}).eventosEmpresa).toEqual([{id:'novo'}]);
  expect(showToast).toHaveBeenCalledWith('Seu perfil não pode alterar eventos.','error');
  desligar();
});
