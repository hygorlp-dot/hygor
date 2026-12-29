import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {PurchaseWorkspace} from './PurchaseWorkspace.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const model={rows:[],counts:{solicitacoes:0,cotacoes:0,aprovacoes:0,pedidos:0,recebimentos:0},overdue:0,attention:0};
const render=async props=>{await act(async()=>root.render(<PurchaseWorkspace model={model} area="fila" scope="Obra Alfa"
  filters={{query:'',stage:'',risk:'',group:''}} onFiltersChange={()=>{}} onOpen={()=>{}} {...props}/>));};

it('fila vazia diz por onde começa, não repete o escopo e leva à solicitação',async()=>{
  const nova=vi.fn();
  await render({emptyAction:<button type="button" onClick={nova}>Nova solicitação</button>});
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado?.querySelector('h3')?.textContent).toBe('Nenhuma compra em andamento');
  expect(estado.textContent).toContain('começa por uma solicitação');
  // O escopo já aparece acima da fila (WorkScopeNote): o vazio não o repete com outro termo.
  expect(estado.textContent).not.toContain('Recorte');
  expect(estado.textContent).not.toContain('Obra Alfa');
  expect(container.textContent).not.toContain('Nenhuma pendência nesta fila');
  await act(async()=>[...estado.querySelectorAll('button')].find(b=>b.textContent==='Nova solicitação').click());
  expect(nova).toHaveBeenCalledTimes(1);
});

it('com busca, o vazio oferece limpar a busca e não a nova solicitação',async()=>{
  await render({filters:{query:'cimento',stage:'',risk:'',group:''},emptyAction:<button type="button">Nova solicitação</button>});
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.textContent).toContain('Nada encontrado para “cimento”');
  expect([...estado.querySelectorAll('button')].map(b=>b.textContent)).toEqual(['Limpar busca']);
});

it('aprovações vazias não oferecem criar solicitação',async()=>{
  await render({area:'aprovacoes',emptyAction:<button type="button">Nova solicitação</button>});
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.textContent).toContain('Nenhuma aprovação aguardando');
  expect(estado.querySelector('button')).toBeNull();
});

it('o vazio dentro da caixa da fila usa o modificador inset da base',async()=>{
  await render({});
  expect(container.querySelector('.arcd-feedback-state').classList.contains('arcd-feedback-state--inset')).toBe(true);
  expect(container.querySelector('.purchase-result-count').textContent).toBe('0 registros');
});

it('a fila ordena por prazo e registro e volta à prioridade; sem data fica no fim',async()=>{
  const linha=(code,date)=>({type:'request',id:code,code,date,obra:'Alfa',title:code,detail:'',responsible:'',stage:'solicitacoes',action:'Analisar',searchText:'',deadline:{label:'No prazo',tone:'success'}});
  const comLinhas={...model,rows:[linha('SC-10','2026-02-01'),linha('SC-2',''),linha('SC-3','2026-01-01')]};
  const exportButton=vi.fn(()=>null);
  await render({model:comLinhas,exportButton});
  const codigos=()=>[...container.querySelectorAll('tbody tr')].map(tr=>tr.querySelector('button').textContent);
  const clicar=texto=>act(async()=>[...container.querySelectorAll('th button')].find(b=>b.textContent.startsWith(texto)).click());
  expect(codigos()).toEqual(['SC-10','SC-2','SC-3']);
  await clicar('Prazo');expect(codigos()).toEqual(['SC-3','SC-10','SC-2']);
  await clicar('Prazo');expect(codigos()).toEqual(['SC-10','SC-3','SC-2']);
  expect(exportButton.mock.calls.at(-1)[0].map(r=>r.code)).toEqual(codigos());
  await clicar('Prazo');expect(codigos()).toEqual(['SC-10','SC-2','SC-3']);
  await clicar('Registro');expect(codigos()).toEqual(['SC-2','SC-3','SC-10']);
  expect(container.textContent).toContain('Valor ainda não informado');
  expect(container.querySelector('.purchase-result-count').textContent).toBe('3 registros · ordem da coluna escolhida');
  expect(container.textContent).toContain('Nenhum vencido');
});
