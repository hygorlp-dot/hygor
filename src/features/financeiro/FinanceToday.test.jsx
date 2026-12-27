import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,afterEach,beforeEach,vi} from 'vitest';
import FinanceToday from './FinanceToday.jsx';
import {WorkflowContext} from '../workflow/WorkflowNavigation.jsx';
import {FinancialOverviewMetrics} from './FinancialOverviewMetrics.jsx';
let root,container;
beforeEach(()=>vi.stubGlobal("matchMedia",vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
afterEach(()=>{if(root)act(()=>root.unmount());container?.remove();});
function render(element){container=document.createElement('div');document.body.append(container);root=createRoot(container);act(()=>root.render(element));}
it('troca a fila e abre o memorial do título selecionado',()=>{
  const onOpen=vi.fn(),item={id:'n',description:'NF 123',obra:'Obra A',amountCents:7000,dueDate:'2026-01-20',direction:'A pagar'};
  render(<FinanceToday today="2026-01-20" work="Obra A" onOpen={onOpen} queues={[{id:'payToday',label:'Pagar hoje',items:[item],amountCents:7000},{id:'receiveToday',label:'Receber hoje',items:[],amountCents:0}]}/>);
  const buttons=[...document.body.querySelectorAll('button')];act(()=>buttons.find(b=>b.textContent==='NF 123').click());
  expect(onOpen).not.toHaveBeenCalled();
  act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent==='Consultar detalhamento').click());
  act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent==='Voltar à fila').click());
  expect(onOpen.mock.calls[0][0].items).toEqual([item]);
  choose('Movimentação','A receber');
  expect(container.textContent).toContain('Nenhum título em aberto');
  expect(container.querySelectorAll('tbody tr')).toHaveLength(0);
});
it('cada valor principal abre a composição correta',()=>{
  const onSelect=vi.fn();render(<FinancialOverviewMetrics totals={{result:1,revenue:2,costs:1,cashIn:3,cashOut:4,receivable:5,payable:6}} margin={50} onSelect={onSelect}/>);
  const buttons=[...document.body.querySelectorAll('button')];expect(buttons).toHaveLength(7);
  act(()=>buttons.forEach(b=>b.click()));expect(onSelect.mock.calls.map(c=>c[0])).toEqual(['result','revenue','costs','cashIn','cashOut','receivable','payable']);
});
it('oferece vencidos sem trocar silenciosamente uma fila vazia',()=>{
 const item={id:'past',description:'NF vencida',obra:'Obra A',amountCents:100,dueDate:'2026-01-01'};
 render(<FinanceToday today="2026-01-20" work="Obra A" queues={[{id:'payToday',label:'Pagar hoje',items:[],amountCents:0},{id:'overdue',label:'Vencidos',items:[item],amountCents:100}]} onOpen={()=>{}}/>);
 act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent.startsWith('Hoje ·')).click());
 expect(container.textContent).toContain('Nenhum título para hoje');
 act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent==='Conferir vencidos').click());
 expect(container.textContent).toContain('NF vencida');expect(container.textContent).not.toContain('Nenhum título para hoje');
});
it('abre a revisão contextual sem substituir a consulta do memorial',()=>{
 const item={id:'n',description:'NF parcial',obra:'Obra A',amountCents:7000},onAction=vi.fn(),onOpen=vi.fn();
 render(<FinanceToday today="2026-10-31" work="Obra A" queues={[{id:'payToday',label:'Pagar hoje',items:[item],amountCents:7000}]} onOpen={onOpen} onAction={onAction} resolveAction={()=>({label:'Conferir documento',reason:'Confira a origem antes de prosseguir.'})}/>);
 act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent==='Conferir documento').click());
 expect(onAction).toHaveBeenCalledWith(item);expect(onOpen).not.toHaveBeenCalled();
 const actionCell=container.querySelector('td[data-label="Próxima ação"] .finance-today__actions');
 expect(actionCell.firstElementChild.tagName).toBe('BUTTON');
 expect(actionCell.lastElementChild.textContent).toBe('Confira a origem antes de prosseguir.');
 act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent==='NF parcial').click());
 act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent==='Consultar detalhamento').click());
 expect(onOpen.mock.calls[0][0].items).toEqual([item]);
});

function choose(label,value){const control=[...container.querySelectorAll('select')].find(el=>el.labels[0]?.textContent.includes(label));act(()=>{control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));});}
it('mantém direção, prazo e IDs entre tabela e quadro sem executar operações',()=>{
 const pay={id:'pay',description:'Pagamento parcial',amountCents:7000,direction:'A pagar',dueDate:'2026-01-20',obra:'Obra A'},receive={...pay,id:'receive',direction:'A receber'},later={...pay,id:'later',dueDate:'2026-02-20'},undated={...pay,id:'undated',dueDate:''},onOpen=vi.fn(),onAction=vi.fn();
 render(<FinanceToday today="2026-01-20" work="Obra A" queues={[{id:'payToday',label:'Pagar hoje',items:[pay],amountCents:7000},{id:'receiveToday',label:'Receber hoje',items:[receive],amountCents:7000},{id:'later',label:'Depois',items:[later],amountCents:7000},{id:'undated',label:'Sem vencimento',items:[undated],amountCents:7000}]} onOpen={onOpen} onAction={onAction}/>);
 const tableIds=()=>[...container.querySelectorAll('tbody tr')].map(el=>el.dataset.record).sort(),boardIds=()=>[...container.querySelectorAll('.mrc-work-board li')].map(el=>el.dataset.record).sort();
 expect(tableIds()).toEqual(['later','pay','undated']);choose('Visualização','kanban');expect(boardIds()).toEqual(['later','pay','undated']);expect(container.querySelector('[draggable=true]')).toBeNull();
 act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent.startsWith('Hoje ·')).click());expect(boardIds()).toEqual(['pay']);choose('Movimentação','A receber');expect(boardIds()).toEqual(['receive']);choose('Visualização','table');expect(tableIds()).toEqual(['receive']);expect(onOpen).not.toHaveBeenCalled();expect(onAction).not.toHaveBeenCalled();
});

it('revalida a ficha na fila atual e não oferece ação para registro removido',()=>{
 const item={id:'gone',description:'NF removida',amountCents:100,obra:'Obra A'},onAction=vi.fn();
 const view=items=><FinanceToday today="2026-11-01" work="Obra A" queues={[{id:'payToday',label:'Hoje',items,amountCents:100}]} onAction={onAction} resolveAction={()=>null}/>;
 render(view([item]));act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent==='NF removida').click());expect(document.body.textContent).toContain('Só a administração e o financeiro tratam este título');
 act(()=>root.render(view([])));expect(document.body.textContent).toContain('O título saiu deste recorte');expect(document.body.querySelector('.mrc-record-panel__actions')).toBeNull();expect(onAction).not.toHaveBeenCalled();
});

// FI-1/FI-2/FI-9: o vazio fala do recorte real, ocupa o lugar da tabela e oferece o próximo passo.
it('vazio de Todas as obras não diz "esta obra", sem cabeçalho solto e com a ação recebida',()=>{
 render(<FinanceToday today="2026-01-20" work="Todas as obras" emptyAction={<button type="button">Receber documento fiscal</button>} queues={[{id:'payToday',label:'Pagar hoje',items:[],amountCents:0}]} onOpen={()=>{}}/>);
 const empty=container.querySelector('.arcd-feedback-state');
 expect(empty.textContent).toContain('Nenhum título em aberto · Todas as obras.');
 expect(empty.textContent).not.toContain('esta obra');
 expect(empty.textContent).toContain('Notas fiscais, pedidos e folha lançados aparecem aqui.');
 expect([...empty.querySelectorAll('button')].map(b=>b.textContent)).toEqual(['Receber documento fiscal']);
 expect(container.querySelector('table')).toBeNull();
});
it('vazio de uma obra indica como ampliar para Todas as obras e zeros ficam marcados como vazios',()=>{
 const item={id:'x',description:'NF futura',obra:'Obra A',amountCents:500,dueDate:'2026-03-01'};
 render(<FinanceToday today="2026-01-20" work="Obra A" queues={[{id:'payToday',label:'Pagar hoje',items:[],amountCents:0},{id:'later',label:'Depois',items:[item],amountCents:500}]} onOpen={()=>{}}/>);
 act(()=>[...document.body.querySelectorAll('button')].find(b=>b.textContent.startsWith('Hoje ·')).click());
 const empty=container.querySelector('.arcd-feedback-state');
 expect(empty.textContent).toContain('Nenhum título para hoje · Obra A.');
 expect(empty.textContent).toContain('escolha Todas as obras em Obra em foco, no topo da tela');
 const chips=[...container.querySelectorAll('.finance-today__filters > button')];
 expect(chips.find(b=>b.textContent.startsWith('Depois')).hasAttribute('data-empty')).toBe(false);
 expect(chips.find(b=>b.textContent.startsWith('Hoje')).getAttribute('data-empty')).toBe('true');
});

it('busca sem resultado oferece limpar e a quinzena da folha aparece por extenso',()=>{
 const item={id:'folha',description:'Folha provisória · 2026-10-Q2',amountCents:100,obra:'Obra A',dueDate:'2026-01-20',direction:'A pagar'};
 render(<FinanceToday unified today="2026-01-20" work="Obra A" queues={[{id:'payToday',label:'Pagar hoje',items:[item],amountCents:100}]}/>);
 expect(container.textContent).toContain('Folha provisória · 2ª quinzena de 10/2026');
 const search=container.querySelector('input[type=search]')||container.querySelector('input');
 act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'inexistente');search.dispatchEvent(new Event('input',{bubbles:true}));});
 expect(container.textContent).not.toContain('2ª quinzena');
 act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Limpar busca').click());
 expect(container.textContent).toContain('2ª quinzena de 10/2026');
});

it('ordena por saldo e pagina sem mudar o total da fila',()=>{
 const items=Array.from({length:14},(_,i)=>({id:`n${i}`,description:`NF ${i}`,obra:'Obra A',amountCents:(i+1)*100,dueDate:`2026-03-${String(i+1).padStart(2,'0')}`,direction:'A pagar'}));
 render(<FinanceToday today="2026-01-20" work="Obra A" queues={[{id:'later',label:'Depois',items,amountCents:10500}]} onOpen={()=>{}}/>);
 const ids=()=>[...container.querySelectorAll('tbody tr')].map(row=>row.dataset.record);
 const clicar=texto=>act(()=>[...container.querySelectorAll('button')].find(b=>b.textContent.startsWith(texto)).click());
 expect(ids()).toHaveLength(12);expect(ids()[0]).toBe('n0');
 expect(container.textContent).toContain('1–12 de 14 títulos');
 clicar('Próxima');expect(ids()).toEqual(['n12','n13']);
 clicar('Saldo em aberto');expect(ids()[0]).toBe('n13');expect(ids()).toHaveLength(12);
 expect(container.querySelector('th[aria-sort]').getAttribute('aria-sort')).toBe('descending');
 expect(container.querySelector('.finance-today__total').textContent).toMatch(/105,00/);
 expect([...container.querySelectorAll('.finance-today__mobile option')][0].textContent).toMatch(/\(14\) · R\$\s?105,00/);
});
it('fila futura vazia sai da faixa e a despesa sem data pede o vencimento na ficha',()=>{
 const base={obra:'Obra A',direction:'A pagar',amountCents:100,dueDate:''};
 const despesa={...base,id:'d',description:'Despesa sem data',sourceType:'outra_despesa',record:{id:'d',valor:1}},nota={...base,id:'n',description:'Nota sem data',sourceType:'nota_fiscal',record:{id:'n'}};
 render(<FinanceToday unified today="2026-01-20" work="Obra A" onSaveDue={vi.fn()} duePeriod="all" onDuePeriodChange={vi.fn()} onOpen={()=>{}}
  queues={[{id:'overdue',label:'Vencidos',items:[],amountCents:0},{id:'payToday',label:'Pagar hoje',items:[],amountCents:0},{id:'nextWeek',label:'Próximos 7 dias',items:[],amountCents:0},{id:'later',label:'Depois',items:[],amountCents:0},{id:'undated',label:'Sem vencimento',items:[despesa,nota],amountCents:200}]}/>);
 expect([...container.querySelectorAll('.finance-today__filters > button > span')].map(s=>s.textContent)).toEqual(['Todos os prazos · 2','Vencidos · 0','Hoje · 0','Sem vencimento · 2']);
 const acao=id=>container.querySelector(`tr[data-record="${id}"] .finance-today__actions button`).textContent;
 expect(acao('d')).toBe('Informar vencimento');expect(acao('n')).toBe('Ver ficha');
 expect([...container.querySelectorAll('.workspace-filters__fields select')].some(s=>s.labels[0].textContent.includes('Período de vencimento'))).toBe(true);
});

it('a busca da fila volta quando a pessoa retorna à tela',()=>{
 const views=new Map(),tela=<WorkflowContext.Provider value={{views}}><FinanceToday unified today="2026-01-20" work="Obra A" queues={[{id:'payToday',label:'Pagar hoje',items:[],amountCents:0}]}/></WorkflowContext.Provider>;
 const campo=()=>container.querySelector('input[type=search]');
 render(tela);
 act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo(),'cimento');campo().dispatchEvent(new Event('input',{bubbles:true}));});
 act(()=>root.unmount());container.remove();
 render(tela);
 expect(campo().value).toBe('cimento');
});
