// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {setWorkContextObra} from '../../../features/workflow/work-context.js';
import DiarioObra from './DiarioObraView.jsx';

let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();setWorkContextObra('');});
const render=data=>act(async()=>root.render(<DiarioObra data={data} showToast={vi.fn()} currentUser={{id:'u1',nome:'Eng',role:'engenheiro'}}/>));

it('sem nenhum diário, o vazio orienta o primeiro registro e não culpa os filtros',async()=>{
  await render({obras:[{id:'o1',name:'Obra teste',status:'active'}],rdos:[]});
  expect(host.textContent).toContain('Nenhum diário registrado ainda');
  // Padrão único de vazio (EmptyState da base): ícone, texto e ação no mesmo cartão.
  expect([...host.querySelectorAll('.arcd-feedback-state[data-state="empty"]')].some(el=>el.textContent.includes('Nenhum diário registrado ainda'))).toBe(true);
  expect(host.textContent).not.toContain('Ajuste os filtros');
  // Sem diário não há o que filtrar, e a única ação principal fica no próprio vazio.
  expect(host.querySelector('select')).toBeNull();
  expect([...host.querySelectorAll('button')].map(b=>b.textContent.trim())).toEqual(['Novo diário']);
  // Na grade do histórico, o vazio ocupa a linha toda.
  expect(host.querySelector('.arcd-feedback-state').classList.contains('arcd-feedback-state--span')).toBe(true);
  expect([...host.querySelectorAll('button')].some(b=>b.textContent.trim()==='Limpar filtros')).toBe(false);
});

it('com diários de outra obra, o vazio da obra oferece ver todas as obras',async()=>{
  await render({obras:[{id:'o1',name:'Obra teste',status:'active'},{id:'o2',name:'Outra',status:'active'}],
    rdos:[{id:'r1',obraId:'o2',codigo:1,data:'2026-12-01',status:'concluido',descricao:'Concretagem'}]});
  // A obra vem da Obra em foco, no topo; sem obra concluída, a lista não repete o seletor.
  expect([...host.querySelectorAll('select')].some(s=>[...s.options].some(o=>o.value==='o1'))).toBe(false);
  await act(async()=>setWorkContextObra('o1'));
  expect(host.textContent).toContain('Nenhum diário desta obra ainda');
  // Padrão único de vazio (EmptyState da base): ícone, texto e ação no mesmo cartão.
  expect([...host.querySelectorAll('.arcd-feedback-state[data-state="empty"]')].some(el=>el.textContent.includes('Nenhum diário desta obra ainda'))).toBe(true);
  expect(host.querySelector('.arcd-feedback-state[data-state="empty"] button')?.textContent).toContain('Ver diários de todas as obras');
  await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.includes('Ver diários de todas as obras')).click());
  expect(host.textContent).toContain('Concretagem');
});

it('muitos diários vêm em páginas, com clima e serviços no cartão e Duplicar no menu',async()=>{
  await render({obras:[{id:'o1',name:'Obra teste',status:'active'}],
    rdos:Array.from({length:14},(_,i)=>({id:`r${i}`,obraId:'o1',codigo:i+1,data:`2026-12-${String(i+1).padStart(2,'0')}`,status:'concluido',clima:{manha:'bom',tarde:'bom'},servicos:[{id:'s1'}]}))});
  const cartoes=host.querySelectorAll('article');
  expect(cartoes).toHaveLength(12);
  expect(cartoes[0].textContent).toMatch(/Clima: .*bom.* · 1 serviço/);
  expect(cartoes[0].querySelector('details button').textContent.trim()).toBe('Duplicar');
});

it('Ordenar por mais antigos inverte a lista, e a sigla RDO é explicada na tela',async()=>{
  await render({obras:[{id:'o1',name:'Obra teste',status:'active'}],
    rdos:[1,2,3].map(n=>({id:`r${n}`,obraId:'o1',codigo:n,data:`2026-12-0${n}`,status:'concluido'}))});
  expect(host.textContent).toContain('Relatório diário de obra (RDO) · 3 diários registrados');
  expect(host.querySelector('article').textContent).toContain('RDO-003');
  // Sem clima gravado, o cartão não inventa a informação.
  expect(host.querySelector('article').textContent).not.toContain('Clima');
  const ordem=[...host.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='antigos'));
  await act(async()=>{ordem.value='antigos';ordem.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(host.querySelector('article').textContent).toContain('RDO-001');
});

it('com obra concluída, que o topo não lista, o filtro Obra continua na lista',async()=>{
  await render({obras:[{id:'o1',name:'Obra teste',status:'active'},{id:'o2',name:'Entregue',status:'done'}],
    rdos:[{id:'r1',obraId:'o2',codigo:1,data:'2026-12-01',status:'concluido',descricao:'Concretagem'}]});
  expect([...host.querySelectorAll('select')].some(s=>[...s.options].some(o=>o.value==='o2'))).toBe(true);
});
