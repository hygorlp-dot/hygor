// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {setWorkContextObra} from '../../../features/workflow/work-context.js';
import Planejamento from './PlanejamentoView.jsx';

let host,root;
const largura=window.innerWidth;
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;setWorkContextObra('o1');sessionStorage.clear();window.innerWidth=390;
  window.matchMedia||=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();window.innerWidth=largura;});
const orcamento=id=>({id:`orc-${id}`,obraId:id,versionStatus:'rascunho',etapas:[{id:'e1',nome:'Fundações'}],itens:[{id:'i1',etapaId:'e1',descricao:'Concreto',quantidade:10,precoUnit:500}]});
const plano=id=>({id:`p-${id}`,obraId:id,budgetId:`orc-${id}`,budgetVersionId:`orc-${id}`,inicio:'2025-01-06',marcos:[],
  tarefas:[{id:'t1',etapaId:'e1',nome:'Fundações',inicio:'2025-01-06',fim:'2025-01-31',progresso:100,custo:5000,depende:[]}]});
const montar=(status='active')=>act(async()=>root.render(<Planejamento update={vi.fn()} showToast={vi.fn()} currentUser={{id:'u1',nome:'Admin',role:'admin'}}
  data={{obras:[{id:'o1',name:'Obra um',status:'active'},{id:'o2',name:'Obra dois',status},{id:'o3',name:'Obra sem orçamento',status:'active'}],
    orcamentos:[orcamento('o1'),orcamento('o2')],planos:[plano('o1'),plano('o2')]}}/>));
const seletor=()=>[...host.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith('Obra'));

it('só repete a escolha da obra quando há obra fora da lista do topo',async()=>{
  await montar();
  expect(seletor()).toBeUndefined();
  await montar('done');
  expect(seletor()).toBeTruthy();
});

it('obra sem orçamento escolhida no topo explica o que falta',async()=>{
  await montar();
  await act(async()=>setWorkContextObra('o3'));
  expect(host.textContent).toContain('Esta obra ainda não tem orçamento');
});

it('no celular, a Curva S usa cores do tema e texto que não encolhe',async()=>{
  await montar();
  for(const nome of ['Desempenho','Curva S'])await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()===nome).click());
  const grafico=host.querySelector('svg[aria-label^="Curva S"]');
  expect(Number(grafico.getAttribute('viewBox').split(' ')[2])).toBeLessThanOrEqual(340);
  for(const texto of grafico.querySelectorAll('text'))expect(Number(texto.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
  for(const el of grafico.querySelectorAll('[stroke],[fill]'))for(const nome of ['stroke','fill']){
    const cor=el.getAttribute(nome);if(cor)expect(cor).toMatch(/^(var\(--arcd-|none$|transparent$)/);
  }
  expect(host.textContent).not.toContain('linha dourada');
});
