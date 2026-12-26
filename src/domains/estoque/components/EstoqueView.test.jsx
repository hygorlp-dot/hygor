import {afterEach,beforeEach,expect,it} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import Estoque from './EstoqueView.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();document.body.innerHTML='';});

const admin={id:'u1',role:'admin',nome:'Admin'};
const vazio={obras:[{id:'o1',name:'Obra Alfa',status:'active'}],materiais:[],movEstoque:[],composicoes:[],pedidos:[]};
const render=async data=>{await act(async()=>root.render(<Estoque data={data} update={()=>{}} showToast={()=>{}} currentUser={admin} dispatchCommand={async()=>({ok:true})}/>));};
const botoes=()=>[...container.querySelectorAll('button')];

it('a ação principal registra movimento; serviço executado e transferência ficam secundários',async()=>{
  await render(vazio);
  const principal=botoes().filter(b=>b.getAttribute('data-mrc-role')==='primary'||b.dataset.variant==='primary');
  expect(principal.map(b=>b.textContent.trim())).toEqual(['Registrar movimento']);
  // O rótulo diz o efeito no estoque (crítica de 25/12/2026), não só o fato "executei".
  const servico=botoes().find(b=>b.textContent.includes('Baixar insumos de um serviço'));
  expect(servico).toBeTruthy();
  expect(servico.getAttribute('data-mrc-role')).not.toBe('primary');
  expect(botoes().some(b=>b.textContent.includes('Executei um serviço'))).toBe(false);
  await act(async()=>servico.click());
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Baixar insumos de um serviço executado');
  expect(botoes().some(b=>b.textContent.includes('Movimento avulso'))).toBe(false);
});

it('estoque vazio usa o vazio da base e abre a entrada pelo próprio vazio',async()=>{
  await render(vazio);
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado?.textContent).toContain('Nenhum material com saldo nesta obra');
  expect(estado?.textContent).toContain('recebimento de um pedido em Compras');
  const entrada=[...estado.querySelectorAll('button')].find(b=>b.textContent.includes('Registrar entrada'));
  await act(async()=>entrada.click());
  const dialogo=document.querySelector('[role="dialog"]');
  expect(dialogo?.textContent).toContain('Movimento de estoque');
  expect(dialogo.querySelector('select')?.value).toBe('entrada');
});

it('Abaixo do mínimo zero fica neutro; com item a repor, ganha tom de perigo e palavra',async()=>{
  await render(vazio);
  const item=()=>[...container.querySelectorAll('.mrc-kpi-strip__item')].find(el=>el.textContent.includes('Abaixo do mínimo'));
  expect(item().hasAttribute('data-tone')).toBe(false);
  expect(item().textContent).toContain('Nada a repor');
  await render({...vazio,materiais:[{id:'m1',descricao:'Cimento',unidade:'sc',estoqueMin:10}],
    movEstoque:[{id:'mv1',obraId:'o1',materialId:'m1',tipo:'entrada',qtd:2,valorUnit:30,data:'2026-12-01'}]});
  expect(item().getAttribute('data-tone')).toBe('danger');
  expect(item().textContent).toContain('1 item a repor');
});

const comSaldo={...vazio,materiais:[{id:'m1',descricao:'Cimento',unidade:'sc',estoqueMin:10,precoMedio:30},{id:'m2',descricao:'Areia',unidade:'m3',estoqueMin:0,precoMedio:100}],
  movEstoque:[{id:'mv1',obraId:'o1',materialId:'m1',tipo:'entrada',qtd:2,valorUnit:30,data:'2026-12-01'},{id:'mv2',obraId:'o1',materialId:'m2',tipo:'entrada',qtd:1234.5,valorUnit:100,data:'2026-12-02'}]};
const buscar=async termo=>{const campo=[...container.querySelectorAll('input')].find(i=>i.placeholder?.startsWith('Nome ou código'));
  const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  await act(async()=>{setter.call(campo,termo);campo.dispatchEvent(new Event('input',{bubbles:true}));});};

it('a faixa descreve a obra inteira, mesmo com a busca ativa',async()=>{
  await render(comSaldo);
  await buscar('areia');
  const item=rotulo=>[...container.querySelectorAll('.mrc-kpi-strip__item')].find(el=>el.textContent.includes(rotulo));
  expect(item('Itens em estoque').querySelector('.mrc-kpi__value').textContent).toBe('2');
  expect(item('Abaixo do mínimo').textContent).toContain('1 item a repor');
  expect(item('Valor na obra').textContent).toContain('123.510,00');
  expect(container.textContent).toContain('1.234,5');
});

it('Movimentos com busca sem resultado dizem a busca e oferecem Limpar busca',async()=>{
  await render(comSaldo);
  const areas=[...container.querySelectorAll('button')].find(b=>b.textContent.trim()==='Movimentos');
  await act(async()=>areas.click());
  await buscar('zzz');
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.textContent).toContain('Nenhum movimento para “zzz”');
  expect(estado.textContent).not.toContain('nesta obra');
  await act(async()=>[...estado.querySelectorAll('button')].find(b=>b.textContent==='Limpar busca').click());
  expect(container.querySelector('.arcd-feedback-state[data-state="empty"]')).toBeNull();
});
