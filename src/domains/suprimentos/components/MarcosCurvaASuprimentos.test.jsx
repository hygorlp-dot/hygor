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
  expect(host.textContent).toContain('Nenhum material para a Curva A');
  expect(host.textContent).toContain('1 item do orçamento tem só preço unitário');
  const gerar=[...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Gerar proposta da Curva A');
  expect(gerar.disabled).toBe(true);
  expect(gerar.getAttribute('aria-describedby')).toBe('abc-sem-insumos');
  expect(host.textContent).toContain('Antes do passo 1');expect(host.textContent).not.toContain('Perfil de fornecimento');
  expect(host.querySelectorAll('[aria-label="Passos da Curva A"] li')).toHaveLength(3);
  expect(host.textContent).toContain('Faltam materiais nas composições');
  // Sem curva aprovada não há o que contar: a faixa de zeros não aparece.
  expect(host.querySelector('[aria-label="Indicadores da Curva A"]')).toBeNull();
});
