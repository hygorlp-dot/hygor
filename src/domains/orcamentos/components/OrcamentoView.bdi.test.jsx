// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Orcamento from './OrcamentoView';

// A planilha é capturada antes de virar arquivo: o teste confere o texto exportado.
const planilhas=vi.hoisted(()=>[]);
vi.mock('../../../legacy/files.js',async original=>({
  ...(await original()),
  carregarXLSX:async()=>{},
  XLSX:{utils:{book_new:()=>({}),aoa_to_sheet:aoa=>{planilhas.push(aoa);return {};},json_to_sheet:()=>({}),book_append_sheet:()=>{},encode_cell:({r,c})=>`${r}:${c}`},writeFile:async()=>{}},
}));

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
  // A linha leva a dica do Termo depois do texto (rodada 6): confere o começo.
  expect([...host.querySelectorAll('p')].some(p=>p.textContent.trim().startsWith('SINAPI PE · ago/26 · BDI 23,25%'))).toBe(true);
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

it('BDI digitado com mais de duas casas aparece inteiro na tela e no Excel completo',async()=>{
  planilhas.length=0;
  const base=dados();
  await montar({...base,orcamentos:[{...base.orcamentos[0],bdi:23.255}]});
  await clicar([...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Abrir'));
  expect(host.textContent).toContain('BDI 23,255%');
  await clicar([...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Ferramentas do orçamento'));
  await clicar([...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Excel completo'));
  const orcamento=planilhas.find(aoa=>aoa.some(linha=>linha[0]==='ENCARGOS:'));
  expect(orcamento.find(linha=>linha[0]==='ENCARGOS:')[4]).toBe('23,255%');
  expect(orcamento.some(linha=>linha[4]==='BDI (23,255%)')).toBe(true);
});


// Revisão B-1 (29/12/2026): "Unit. sem BDI" fora da edição mostra o número pt-BR com 2 casas, sem "R$",
// para caber na coluna; ao focar, edita o número cru como antes.
it('Unit. sem BDI aparece como 5.000,00 fora da edição e volta a 5000 ao editar',async()=>{
  await montar(dados());
  await clicar([...host.querySelectorAll('button')].find(b=>b.textContent.trim()==='Abrir'));
  const campo=[...host.querySelectorAll('input')].find(i=>/^Custo unitário do item/.test(i.getAttribute('aria-label')||''));
  expect(campo.value).toBe('5.000,00');
  expect(campo.type).toBe('text');
  act(()=>campo.focus());
  expect(campo.value).toBe('5000');
  expect(campo.type).toBe('number');
});
