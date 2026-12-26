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

const montar=(conferencias,obras=[{id:'o1',name:'Obra teste',status:'active'}])=>act(async()=>root.render(<Conferencia data={{obras,usuarios:[],conferencias}} showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}}/>));

it('sem vistorias, mostra só o vazio com a ação, sem ranking nem filtro de situação',async()=>{
  await montar([]);
  expect(host.textContent).not.toContain('Ranking de todas as obras');
  expect(host.textContent).not.toContain('Críticas');
  expect(host.querySelector('[aria-label="Filtros das vistorias"]')).toBeNull();
  // Padrão único de vazio (EmptyState da base): ícone, texto e ação no mesmo cartão.
  expect([...host.querySelectorAll('.arcd-feedback-state[data-state="empty"]')].some(el=>el.textContent.includes('Nenhuma vistoria nesta obra'))).toBe(true);
});

it('com vistoria sem pendência, a faixa tem quatro indicadores e o zero fica neutro',async()=>{
  await montar([{id:'c1',codigo:1,obraId:'o1',data:new Date().toISOString().slice(0,10),status:'em_andamento',pendencias:[]}]);
  const itens=[...host.querySelectorAll('[aria-label="Indicadores da conferência"] .mrc-kpi-strip__item')];
  expect(itens.map(i=>i.querySelector('dt').textContent)).toEqual(['Em aberto','Críticas','Atrasadas','Repetidas']);
  expect(itens[1].querySelector('dd').textContent).toBe('0');
  expect(itens[1].querySelector('dd').getAttribute('style')).toBeNull();
});

it('o nome da obra no ranking é um botão que filtra a lista de vistorias',async()=>{
  const data=new Date().toISOString().slice(0,10);
  await montar([{id:'c1',codigo:1,obraId:'o1',data,status:'em_andamento',pendencias:[]},{id:'c2',codigo:2,obraId:'o2',data,status:'em_andamento',pendencias:[]}],[{id:'o1',name:'Alfa',status:'active'},{id:'o2',name:'Beta',status:'active'}]);
  expect(host.textContent).not.toContain('CONF-002');
  await act(async()=>host.querySelector('button[aria-label="Beta: ver vistorias"]').click());
  expect(host.textContent).toContain('CONF-002');
  expect(host.textContent).not.toContain('CONF-001');
});

it('a vistoria sem pendência não mostra filtros e recolhe os dados até alguém editar',async()=>{
  await montar([{id:'c1',codigo:1,obraId:'o1',data:'2026-12-01',status:'em_andamento',pendencias:[]}]);
  await act(async()=>host.querySelector('.conference-list-item').click());
  expect(host.querySelector('[aria-label="Filtros das pendências técnicas"]')).toBeNull();
  const dados=[...host.querySelectorAll('details')].find(d=>d.textContent.startsWith('Dados da vistoria'));
  expect(dados.open).toBe(false);
  await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Editar vistoria').click());
  expect(dados.open).toBe(true);
});
