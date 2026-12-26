// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Orcamento from './OrcamentoView';

let host,root;
const dados=()=>({obras:[{id:'o',name:'Residencial Alameda'}],employees:[],attendance:{},config:{},materiais:[],budgetBaselines:[],
  orcamentos:[{id:'b',obraId:'o',nome:'Casa',fonte:'SINAPI',uf:'PE',dataBase:'2026-08',bdi:23.25,etapas:[{id:'s',nome:'Etapa'}],
    itens:[{id:'i',etapaId:'s',fonte:'SINAPI',codigo:'',descricao:'Alvenaria',unidade:'M2',quantidade:1,precoUnit:5000}]}]});
const montar=data=>act(async()=>root.render(<Orcamento data={data} currentUser={{id:'u',role:'admin'}} showToast={vi.fn()} update={vi.fn(async()=>({ok:true}))}/>));
const clicar=el=>act(async()=>el.click());
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;sessionStorage.clear();
  window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  vi.stubGlobal('IntersectionObserver',class {observe(){} disconnect(){} unobserve(){}});window.scrollTo=vi.fn();Element.prototype.scrollIntoView=vi.fn();
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});

it('mostra o BDI com a precisão usada no cálculo, na lista e na planilha',async()=>{
  await montar(dados());
  expect([...host.querySelectorAll('p')].map(p=>p.textContent.trim())).toContain('SINAPI PE · ago/26 · BDI 23,25%');
  await clicar([...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Abrir'));
  expect(host.textContent).toContain('BDI 23,25%');
  expect(host.textContent).not.toMatch(/BDI 23,3%/);
  // O valor do BDI continua 23,25% de 5.000.
  expect(host.textContent).toContain('1.162,50');
});

it('item SINAPI sem código mostra o aviso por extenso, ligado ao campo de código',async()=>{
  await montar(dados());
  await clicar([...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Abrir'));
  const aviso=[...host.querySelectorAll('.budget-line-flag')].find(el=>el.textContent==='SINAPI sem código');
  expect(aviso).toBeTruthy();
  const campo=host.querySelector('[aria-label="Código do item 1.1"]')||[...host.querySelectorAll('input')].find(i=>/^Código do item/.test(i.getAttribute('aria-label')||''));
  expect(campo.getAttribute('aria-describedby')).toBe(aviso.id);
});
