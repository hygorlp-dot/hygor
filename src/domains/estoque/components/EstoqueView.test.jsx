import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import Estoque from './EstoqueView.jsx';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';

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
  const servico=botoes().find(b=>b.textContent.includes('Baixar materiais de um serviço'));
  expect(servico).toBeTruthy();
  expect(servico.getAttribute('data-mrc-role')).not.toBe('primary');
  expect(botoes().some(b=>b.textContent.includes('Executei um serviço'))).toBe(false);
  await act(async()=>servico.click());
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Baixar materiais de um serviço');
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
  expect(item('Materiais em estoque').querySelector('.mrc-kpi__value').textContent).toBe('2');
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

const abrir=async(data,dispatchCommand,area)=>{
  await act(async()=>root.render(<><Estoque data={data} update={()=>{}} showToast={()=>{}} currentUser={admin} dispatchCommand={dispatchCommand}/><ConfirmacaoHost/></>));
  if(area)await act(async()=>botoes().find(b=>b.textContent.trim()===area).click());
};
const naPagina=(raiz,texto)=>[...raiz.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const digitar=async(campo,valor)=>{const setter=Object.getOwnPropertyDescriptor(campo.constructor.prototype,'value').set;
  await act(async()=>{setter.call(campo,valor);campo.dispatchEvent(new Event(campo.tagName==='SELECT'?'change':'input',{bubbles:true}));});};

it('estorno nomeia material, quantidade e obra, e só grava com motivo',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  await abrir(comSaldo,dispatch,'Movimentos');
  await act(async()=>naPagina(container,'Estornar movimento').click());
  const dialogo=document.querySelector('[role="dialog"]');
  expect(dialogo.textContent).toContain('Estornar o movimento de Areia?');
  expect(dialogo.textContent).toContain('1.234,5 m3 em Obra Alfa');
  await act(async()=>naPagina(dialogo,'Cancelar').click());
  expect(dispatch).not.toHaveBeenCalled();
  await act(async()=>naPagina(container,'Estornar movimento').click());
  await digitar(document.querySelector('[role="dialog"] textarea'),'Lançado na obra errada');
  await act(async()=>naPagina(document.querySelector('[role="dialog"]'),'Estornar movimento').click());
  expect(dispatch).toHaveBeenCalledOnce();
  expect(dispatch.mock.calls[0][0].payload).toEqual({movementId:'mv2',reason:'Lançado na obra errada'});
});

it('dois cliques em Registrar gravam um movimento só',async()=>{
  let responder;const dispatch=vi.fn(()=>new Promise(r=>{responder=r;}));
  await abrir(comSaldo,dispatch);
  await act(async()=>naPagina(container,'Registrar movimento').click());
  const dialogo=document.querySelector('[role="dialog"]');
  await digitar([...dialogo.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='m1')),'m1');
  await digitar(dialogo.querySelector('input[type="number"]'),'3');
  await act(async()=>{const b=naPagina(dialogo,'Registrar');b.click();b.click();});
  expect(dispatch).toHaveBeenCalledOnce();
  await act(async()=>responder({ok:true}));
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it('campo obrigatório vazio mostra o erro no próprio campo e não grava',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  await abrir(comSaldo,dispatch);
  await act(async()=>naPagina(container,'Registrar movimento').click());
  const dialogo=document.querySelector('[role="dialog"]');
  await act(async()=>naPagina(dialogo,'Registrar').click());
  expect(dispatch).not.toHaveBeenCalled();
  expect(dialogo.textContent).toContain('Selecione o material.');
  expect(dialogo.querySelectorAll('[aria-invalid="true"]').length).toBe(2);
});

it('insumo é achado pelo código e abre por botão; composição tem Editar e exclusão nomeada',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  const data={...comSaldo,materiais:comSaldo.materiais.map(m=>({...m,codigo:m.id==='m1'?'MAT-7':'MAT-8'})),composicoes:[{id:'c1',codigo:'C-1',nome:'Alvenaria',unidade:'m2',itens:[{materialId:'m1',coef:2}]}]};
  await abrir(data,dispatch,'Insumos');
  await buscar('mat-7');
  expect(container.querySelector('button[aria-label="Editar insumo Cimento"]')).not.toBeNull();
  expect(container.querySelector('button[aria-label="Editar insumo Areia"]')).toBeNull();
  await act(async()=>botoes().find(b=>b.textContent.trim()==='Composições').click());
  expect(container.querySelector('button[aria-label="Editar composição Alvenaria"]').textContent).toBe('Editar');
  await act(async()=>naPagina(container,'Excluir composição').click());
  expect(document.querySelector('[role="dialog"]').textContent).toContain('Excluir a composição Alvenaria?');
  expect(dispatch).not.toHaveBeenCalled();
});

it('o saldo leva aos movimentos do material e à saída já preenchida',async()=>{
  await abrir(comSaldo,vi.fn());
  await act(async()=>container.querySelector('button[aria-label="Registrar saída de Areia"]').click());
  const selects=[...document.querySelector('[role="dialog"]').querySelectorAll('select')].map(s=>s.value);
  expect(selects.slice(0,3)).toEqual(['consumo','o1','m2']);
  await act(async()=>naPagina(document.querySelector('[role="dialog"]'),'Cancelar').click());
  await act(async()=>container.querySelector('button[aria-label="Ver movimentos de Areia"]').click());
  expect(container.textContent).toContain('+1.234,5 m3');
  expect(container.textContent).not.toContain('+2 sc');
});

it('sem composição, o serviço leva a criar uma; sem insumo, o erro fica no campo',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  await abrir(comSaldo,dispatch);
  await act(async()=>naPagina(container,'Baixar materiais de um serviço').click());
  await act(async()=>naPagina(document.querySelector('[role="dialog"]'),'Criar composição').click());
  const dialogo=document.querySelector('[role="dialog"]');
  expect(dialogo.textContent).toContain('Nova composição');
  await digitar(dialogo.querySelector('input[placeholder="Alvenaria de vedação"]'),'Alvenaria');
  await act(async()=>naPagina(dialogo,'Salvar').click());
  expect(dialogo.textContent).toContain('Selecione ao menos um insumo e informe o consumo.');
  expect(dialogo.querySelectorAll('[aria-invalid="true"]')).toHaveLength(2);
  expect(dispatch).not.toHaveBeenCalled();
});

it('Abaixo do mínimo filtra o saldo e Mostrar todo o saldo desfaz',async()=>{
  await render(comSaldo);
  const lista=()=>[...container.querySelectorAll('.stock-balance-row')].map(l=>l.querySelector('button').textContent);
  expect(lista()).toEqual(['Cimento','Areia']);
  await act(async()=>container.querySelector('.mrc-kpi__action').click());
  expect(lista()).toEqual(['Cimento']);
  await act(async()=>naPagina(container,'Mostrar todo o saldo').click());
  expect(lista()).toEqual(['Cimento','Areia']);
});

it('Saldo mostra o valor de cada material, ordena por ele e escreve a unidade por extenso',async()=>{
  await render({...comSaldo,materiais:[{...comSaldo.materiais[0],unidade:'SC'},comSaldo.materiais[1]]});
  const linhas=()=>[...container.querySelectorAll('.stock-balance-row')].map(l=>l.textContent.replace(/\s/g,' '));
  expect(linhas()[0]).toContain('Mínimo 10 sacos · R$ 30,00/saco');
  expect(linhas()[0]).toContain('2 sacos · R$ 60,00');
  const ordem=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='valor'));
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(ordem,'valor');ordem.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(linhas()[0]).toContain('Areia');expect(linhas()[0]).toContain('R$ 123.450,00');
});

it('insumos aparecem em páginas de 30',async()=>{
  await abrir({...vazio,materiais:Array.from({length:31},(_,i)=>({id:`m${i}`,descricao:`Material ${i}`,unidade:'un'}))},vi.fn(),'Insumos');
  expect(container.querySelectorAll('button[aria-label^="Editar insumo"]')).toHaveLength(30);
  expect(container.textContent).toContain('de 31 insumos');
});

it('consumo sem a tarefa aponta o campo e não grava; a lista de materiais mostra o saldo',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  await abrir({...comSaldo,planos:[{obraId:'o1',tarefas:[{id:'t1',nome:'Reboco',inicio:'2020-01-01',fim:'2020-02-01'}]}]},dispatch);
  await act(async()=>container.querySelector('button[aria-label="Registrar saída de Cimento"]').click());
  const dialogo=document.querySelector('[role="dialog"]');
  expect(dialogo.textContent).toContain('Cimento · saldo 2 sc');
  await digitar(dialogo.querySelector('input[type="number"]'),'1');
  await act(async()=>naPagina(dialogo,'Registrar').click());
  expect(dispatch).not.toHaveBeenCalled();
  expect(dialogo.textContent).toContain('Escolha a tarefa onde o material foi usado.');
  await digitar([...dialogo.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='t1')),'t1');
  await act(async()=>naPagina(dialogo,'Registrar').click());
  expect(dispatch.mock.calls[0][0].payload.movement.tarefaId).toBe('t1');
});
