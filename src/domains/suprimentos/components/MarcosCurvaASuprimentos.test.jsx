// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import MarcosCurvaASuprimentos from './MarcosCurvaASuprimentos.jsx';

let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

it('orçamento sem composição explica por que não há insumos e bloqueia a proposta ABC',async()=>{
  const data={obras:[{id:'o1',name:'Obra teste'}],
    orcamentos:[{id:'orc1',obraId:'o1',versionStatus:'rascunho',etapas:[{id:'e1',nome:'Fundações'}],itens:[{id:'i1',etapaId:'e1',descricao:'Concreto',quantidade:10,precoUnit:500},{id:'i2',etapaId:'e1',descricao:'Aço cancelado',quantidade:1,precoUnit:10,status:'cancelado'}]}]};
  const update=vi.fn(),showToast=vi.fn();
  await act(async()=>root.render(<MarcosCurvaASuprimentos data={data} update={update} showToast={showToast} currentUser={{role:'admin'}}/>));
  expect(host.textContent).toContain('Nenhum insumo para a Curva A.');
  expect(host.textContent).toContain('1 item do orçamento tem só preço unitário');
  const gerar=[...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Gerar proposta ABC');
  expect(gerar.disabled).toBe(true);
  expect(gerar.getAttribute('aria-describedby')).toBe('abc-sem-insumos');
  const zero=[...host.querySelectorAll('.page-hero__stat-label')].find(p=>p.textContent==='Sem pedido').nextElementSibling;
  expect(zero.textContent).toBe('0');
  expect(zero.getAttribute('style')).toBeNull();
});
