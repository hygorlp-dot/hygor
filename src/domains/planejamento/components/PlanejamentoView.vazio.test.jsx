// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Planejamento from './PlanejamentoView.jsx';

let host,root;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

it('cronograma vazio oferece um único caminho visível, sem mandar tocar num botão escondido',async()=>{
  const data={obras:[{id:'o1',name:'Obra teste',status:'active'}],planos:[],
    orcamentos:[{id:'orc1',obraId:'o1',versionStatus:'rascunho',etapas:[{id:'e1',nome:'Fundações'}],itens:[{id:'i1',etapaId:'e1',descricao:'Concreto',quantidade:10,precoUnit:500}]}]};
  await act(async()=>root.render(<Planejamento data={data} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={{id:'u1',nome:'Admin',role:'admin'}}/>));
  expect(host.textContent).not.toContain('Toque em');
  expect(host.textContent).toContain('O cronograma ainda está vazio.');
  // Padrão único de vazio (EmptyState da base): ícone, texto e ação no mesmo cartão.
  expect([...host.querySelectorAll('.arcd-feedback-state[data-state="empty"]')].some(el=>el.textContent.includes('O cronograma ainda está vazio.'))).toBe(true);
  expect(host.querySelector('.arcd-feedback-state[data-state="empty"] button')?.textContent).toMatch(/Atualizar cronograma pelo orçamento|Adicionar etapa do orçamento/);
  const caminhos=[...host.querySelectorAll('button')].filter(b=>/Atualizar cronograma pelo orçamento|Adicionar etapa do orçamento/.test(b.textContent));
  expect(caminhos).toHaveLength(1);
  expect(host.textContent).not.toContain('As etapas do orçamento ainda precisam ser alinhadas');
});
