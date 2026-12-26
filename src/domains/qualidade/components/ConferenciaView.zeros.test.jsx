// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Conferencia from './ConferenciaView.jsx';

let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

it('sem vistorias, os zeros ficam neutros e o ranking vazio não mostra a tabela de dez colunas',async()=>{
  await act(async()=>root.render(<Conferencia data={{obras:[{id:'o1',name:'Obra teste',status:'active'}],conferencias:[]}} showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}}/>));
  const rotulo=[...host.querySelectorAll('p')].find(p=>p.textContent==='Críticas');
  expect(rotulo).toBeTruthy();
  expect(rotulo.nextElementSibling.textContent).toBe('0');
  expect(rotulo.nextElementSibling.style.color).toBe('var(--arcd-text-primary)');
  expect(host.querySelector('[aria-label="Comparativo da conferência"]')).toBeNull();
  expect(host.textContent).toContain('Ainda não há vistorias no período');
  // Padrão único de vazio (EmptyState da base): ícone, texto e ação no mesmo cartão.
  expect([...host.querySelectorAll('.arcd-feedback-state[data-state="empty"]')].some(el=>el.textContent.includes('Nenhuma conferência nesta obra'))).toBe(true);
});
