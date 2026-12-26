import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {CotacoesMaterial} from './CotacoesMaterial.jsx';
import {WorkflowContext} from '../workflow/WorkflowNavigation.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

it('obra sem orçamento e sem planejamento aparece como pendência e a curva fica vazia',async()=>{
  const data={obras:[{id:'o1',name:'Obra Alfa'}],planos:[],orcamentos:[],cotacoesPreco:[],fornecedores:[],pedidos:[]};
  await act(async()=>root.render(<CotacoesMaterial data={data} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  expect(container.textContent).toContain('Curva e preços');
  expect(container.textContent).toContain('Nenhum material na curva');
  expect(container.textContent).toContain('Obra Alfa');
  expect(container.textContent.toLowerCase()).toContain('sem planejamento da obra');
});

it('com uma obra pendente, a causa e o caminho ficam no próprio vazio, sem lista repetida abaixo',async()=>{
  const navigate=vi.fn();
  const data={obras:[{id:'o1',name:'Obra Alfa'}],planos:[],orcamentos:[],cotacoesPreco:[],fornecedores:[],pedidos:[]};
  await act(async()=>root.render(<WorkflowContext.Provider value={{navigate}}><CotacoesMaterial data={data} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/></WorkflowContext.Provider>));
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.textContent).toContain('Obra Alfa: Sem orçamento de controle disponível');
  expect(container.textContent).not.toContain('O que falta em cada obra');
  await act(async()=>[...estado.querySelectorAll('button')].find(b=>b.textContent==='Abrir Orçamento').click());
  expect(navigate).toHaveBeenCalledWith('orc',{obraId:'o1'},{action:'review-supply-origin'});
});

it('com várias obras pendentes, o vazio resume e a lista por obra continua abaixo',async()=>{
  const data={obras:[{id:'o1',name:'Obra Alfa'},{id:'o2',name:'Obra Beta'}],planos:[],orcamentos:[],cotacoesPreco:[],fornecedores:[],pedidos:[]};
  await act(async()=>root.render(<CotacoesMaterial data={data} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  expect(container.querySelector('.arcd-feedback-state').textContent).toContain('2 obras precisam de orçamento ou planejamento');
  expect(container.textContent).toContain('O que falta em cada obra');
});

const curvaData={obras:[{id:'o1',name:'Obra Alfa'}],planos:[{obraId:'o1',tarefas:[{etapaId:'e1',inicio:'2020-01-10'}]}],
  orcamentos:[{id:'orc',obraId:'o1',itens:[{id:'i1',tipo:'item',codigo:'C1',descricao:'Cimento',unidade:'KG',etapaId:'e1',quantidade:10,precoUnit:5}],etapas:[{id:'e1',nome:'Base'}]}],budgetBaselines:[{id:'b',obraId:'o1',tipo:'controle',ativo:true,budgetId:'orc'}],cotacoesMaterial:[],fornecedores:[{id:'f1',nome:'Depósito'}],pedidos:[]};
const escrever=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(campo.constructor.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event(campo.tagName==='SELECT'?'change':'input',{bubbles:true}));});
const achar=(raiz,texto)=>[...raiz.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);

it('cotação: erro no campo, falha do servidor mantém o formulário e grava sobre os dados vigentes',async()=>{
  const update=vi.fn().mockResolvedValueOnce({ok:false}).mockResolvedValueOnce({ok:true});
  await act(async()=>root.render(<CotacoesMaterial data={curvaData} update={update} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  await act(async()=>(achar(container,'Pesquisa de preço')).click());
  await act(async()=>container.querySelector('button[aria-label="Registrar cotação de Cimento"]').click());
  const dialogo=()=>document.querySelector('[role="dialog"]');
  await act(async()=>achar(dialogo(),'Salvar cotação').click());
  expect(update).not.toHaveBeenCalled();
  expect(dialogo().textContent).toContain('Informe um preço maior que zero.');
  await escrever(dialogo().querySelector('select'),'f1');
  await escrever(dialogo().querySelector('input[type="number"]'),'4');
  await act(async()=>achar(dialogo(),'Salvar cotação').click());
  expect(dialogo()).not.toBeNull();
  await act(async()=>achar(dialogo(),'Salvar cotação').click());
  expect(dialogo()).toBeNull();
  const gravado=update.mock.calls[1][0]({...curvaData,cotacoesMaterial:[{id:'outra'}]});
  expect(gravado.cotacoesMaterial).toHaveLength(2);
  expect(gravado.cotacoesMaterial[1]).toMatchObject({codigo:'C1',fornecedorNome:'Depósito',preco:4});
  expect(gravado.cotacoesMaterial[1].erros).toBeUndefined();
});

it('a busca vale também em Pesquisa de preço',async()=>{
  await act(async()=>root.render(<CotacoesMaterial data={curvaData} update={vi.fn()} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  await act(async()=>achar(container,'Pesquisa de preço').click());
  await escrever(container.querySelector('input'),'areia');
  expect(container.textContent).toContain('Nenhum material deste filtro passou do prazo');
});
