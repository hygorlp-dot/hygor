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

it('fila vazia diz por onde começa, mostra o recorte e leva à solicitação',async()=>{
  const nova=vi.fn();
  await render({emptyAction:<button type="button" onClick={nova}>Começar uma solicitação</button>});
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado?.querySelector('h3')?.textContent).toBe('Nenhuma compra em andamento');
  expect(estado.textContent).toContain('começa por uma solicitação');
  expect(estado.textContent).toContain('Recorte: Obra Alfa.');
  expect(container.textContent).not.toContain('Nenhuma pendência nesta fila');
  await act(async()=>[...estado.querySelectorAll('button')].find(b=>b.textContent==='Começar uma solicitação').click());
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
});
