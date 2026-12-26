// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import DiarioObra from './DiarioObraView.jsx';

let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});
const render=data=>act(async()=>root.render(<DiarioObra data={data} showToast={vi.fn()} currentUser={{id:'u1',nome:'Eng',role:'engenheiro'}}/>));

it('sem nenhum diário, o vazio orienta o primeiro registro e não culpa os filtros',async()=>{
  await render({obras:[{id:'o1',name:'Obra teste',status:'active'}],rdos:[]});
  expect(host.textContent).toContain('Nenhum diário registrado ainda');
  expect(host.textContent).not.toContain('Ajuste os filtros');
  expect([...host.querySelectorAll('button')].some(b=>b.textContent.trim()==='Limpar filtros')).toBe(false);
});

it('com diários de outra obra, o vazio da obra oferece ver todas as obras',async()=>{
  await render({obras:[{id:'o1',name:'Obra teste',status:'active'},{id:'o2',name:'Outra',status:'active'}],
    rdos:[{id:'r1',obraId:'o2',codigo:1,data:'2026-12-01',status:'concluido',descricao:'Concretagem'}]});
  const obra=[...host.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='o1'));
  await act(async()=>{obra.value='o1';obra.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(host.textContent).toContain('Nenhum diário desta obra ainda');
  await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.includes('Ver diários de todas as obras')).click());
  expect(host.textContent).toContain('Concretagem');
});

it('muitos diários vêm em páginas, com clima e serviços no cartão e Duplicar no menu',async()=>{
  await render({obras:[{id:'o1',name:'Obra teste',status:'active'}],
    rdos:Array.from({length:14},(_,i)=>({id:`r${i}`,obraId:'o1',codigo:i+1,data:`2026-12-${String(i+1).padStart(2,'0')}`,status:'concluido',clima:{manha:'bom',tarde:'bom'},servicos:[{id:'s1'}]}))});
  const cartoes=host.querySelectorAll('article');
  expect(cartoes).toHaveLength(12);
  expect(cartoes[0].textContent).toMatch(/Bom.* · 1 serviço/i);
  expect(cartoes[0].querySelector('details button').textContent.trim()).toBe('Duplicar');
});
