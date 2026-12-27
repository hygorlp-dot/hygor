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
  expect(container.textContent.toLowerCase()).toContain('falta orçamento aprovado e planejamento. o planejamento abre depois do orçamento aprovado.');
  expect(container.textContent).not.toContain('0 materiais');
});

it('com uma obra pendente, a causa e o caminho ficam no próprio vazio, sem lista repetida abaixo',async()=>{
  const navigate=vi.fn();
  const data={obras:[{id:'o1',name:'Obra Alfa'}],planos:[],orcamentos:[],cotacoesPreco:[],fornecedores:[],pedidos:[]};
  await act(async()=>root.render(<WorkflowContext.Provider value={{navigate}}><CotacoesMaterial data={data} update={()=>{}} showToast={()=>{}} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/></WorkflowContext.Provider>));
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.textContent).toContain('Obra Alfa: falta orçamento aprovado e planejamento');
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
  await act(async()=>(achar(container,'Preços a pesquisar')).click());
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
  // Repetir depois da falha usa o mesmo registro: se a primeira tentativa chegou, não duplica.
  const primeira=update.mock.calls[0][0](curvaData).cotacoesMaterial[0];
  expect(gravado.cotacoesMaterial[1].id).toBe(primeira.id);
  expect(update.mock.calls[1][0]({...curvaData,cotacoesMaterial:[primeira]}).cotacoesMaterial).toHaveLength(1);
  expect(gravado.cotacoesMaterial[1]).toMatchObject({codigo:'C1',fornecedorNome:'Depósito',preco:4});
  expect(gravado.cotacoesMaterial[1].erros).toBeUndefined();
});

// L14 (27/12/2026): cotação com data depois de hoje é recusada, com erro no campo.
it('cotação com data depois de hoje mostra erro no campo Data e não grava; com a data de hoje, grava',async()=>{
  const update=vi.fn().mockResolvedValue({ok:true});
  await act(async()=>root.render(<CotacoesMaterial data={curvaData} update={update} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  await act(async()=>(achar(container,'Preços a pesquisar')).click());
  await act(async()=>container.querySelector('button[aria-label="Registrar cotação de Cimento"]').click());
  const dialogo=()=>document.querySelector('[role="dialog"]'),data=()=>dialogo().querySelector('input[type="date"]');
  const hoje=data().value,amanha=new Date(Date.now()+864e5*2).toISOString().slice(0,10);
  await escrever(dialogo().querySelector('select'),'f1');
  await escrever(dialogo().querySelector('input[type="number"]'),'4');
  await escrever(data(),amanha);
  await act(async()=>achar(dialogo(),'Salvar cotação').click());
  expect(update).not.toHaveBeenCalled();
  expect(data().getAttribute('aria-invalid')).toBe('true');
  expect(dialogo().textContent).toContain('Cotação não aceita data depois de hoje.');
  await escrever(data(),hoje);
  expect(dialogo().textContent).not.toContain('depois de hoje');
  await act(async()=>achar(dialogo(),'Salvar cotação').click());
  expect(update).toHaveBeenCalledOnce();
  expect(update.mock.calls[0][0](curvaData).cotacoesMaterial[0].data).toBe(hoje);
});

it('a busca vale também em Preços a pesquisar',async()=>{
  await act(async()=>root.render(<CotacoesMaterial data={curvaData} update={vi.fn()} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  await act(async()=>achar(container,'Preços a pesquisar').click());
  await escrever(container.querySelector('input'),'areia');
  expect(container.textContent).toContain('Nenhum material deste filtro passou do prazo');
});

it('o preço digitado é comparado com a última cotação, sem impedir o registro',async()=>{
  const data={...curvaData,cotacoesMaterial:[{id:'c',codigo:'C1',preco:4,data:'2020-01-01',fornecedorNome:'Depósito'}]};
  await act(async()=>root.render(<CotacoesMaterial data={data} update={vi.fn()} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  await act(async()=>achar(container,'Comparação de preços').click());
  await act(async()=>container.querySelector('button[aria-label="Registrar cotação de Cimento"]').click());
  const dialogo=document.querySelector('[role="dialog"]');
  expect(dialogo.textContent).toContain('Última cotação, em 01/01/2020');
  await escrever(dialogo.querySelector('input[type="number"]'),'8');
  expect(dialogo.textContent).toContain('O digitado está 100% acima.');
});

it('filtra por obra e avisa quando a cotação leva só 20 itens',async()=>{
  const item=i=>({id:`i${i}`,tipo:'item',codigo:`C${i}`,descricao:`Material ${i}`,unidade:'KG',etapaId:'e1',quantidade:1,precoUnit:5});
  const orc=(id,itens)=>({id,obraId:id,itens,etapas:[{id:'e1',nome:'Base'}]});
  const data={...curvaData,obras:[{id:'o1',name:'Obra Alfa'},{id:'o2',name:'Obra Beta'}],planos:['o1','o2'].map(obraId=>({...curvaData.planos[0],obraId})),
    orcamentos:[orc('o1',Array.from({length:22},(_,i)=>item(i))),orc('o2',[item(99)])],budgetBaselines:['o1','o2'].map(id=>({id,obraId:id,tipo:'controle',ativo:true,budgetId:id}))};
  await act(async()=>root.render(<CotacoesMaterial data={data} update={vi.fn()} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  await act(async()=>achar(container,'Curva de necessidade').click());
  expect(container.textContent).toContain('Cotar 20 de 23 urgentes');
  // O filtro Obra guarda o id da obra (o2), não o nome.
  const obra=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='o2'&&o.textContent==='Obra Beta'));
  await escrever(obra,'o2');
  expect(container.textContent).toContain('Cotar 1 urgente');
  expect(container.textContent).toContain('Material 99');
  expect(container.textContent).not.toContain('Material 21');
});

const abrirCurva=(data,update=vi.fn())=>act(async()=>root.render(<CotacoesMaterial data={data} update={update} showToast={vi.fn()} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));

it('o histórico mostra todas as cotações do material, da mais recente para a mais antiga',async()=>{
  await abrirCurva({...curvaData,cotacoesMaterial:[{id:'a',codigo:'C1',preco:4,data:'2020-01-01',fornecedorNome:'Depósito',obs:'Entrega em 5 dias'},{id:'b',codigo:'C1',preco:6,data:'2020-03-01',fornecedorNome:'Outra loja'}]});
  await act(async()=>achar(container,'Comparação de preços').click());
  const historico=[...container.querySelectorAll('details')].find(d=>d.textContent.includes('Ver 2 cotações registradas'));
  const linhas=[...historico.querySelectorAll('li')].map(li=>li.textContent);
  expect(linhas[0]).toContain('Outra loja · 01/03/2020');
  expect(linhas[1]).toContain('Depósito · 01/01/2020');
  expect(linhas[1]).toContain('Entrega em 5 dias');
});

it('sem fornecedor mostra erro no campo e não grava; Cancelar fecha',async()=>{
  const update=vi.fn(async()=>({ok:true}));
  await abrirCurva(curvaData,update);
  await act(async()=>achar(container,'Comparação de preços').click());
  await act(async()=>container.querySelector('button[aria-label="Registrar cotação de Cimento"]').click());
  const dialogo=document.querySelector('[role="dialog"]');
  await escrever(dialogo.querySelector('input[type="number"]'),'4');
  await act(async()=>achar(dialogo,'Salvar cotação').click());
  expect(dialogo.textContent).toContain('Escolha ou digite o fornecedor.');
  expect(update).not.toHaveBeenCalled();
  await act(async()=>achar(dialogo,'Cancelar').click());
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it('o indicador abre a lista filtrada e o vazio da pesquisa limpa os filtros',async()=>{
  await abrirCurva(curvaData);
  const indicador=texto=>[...container.querySelectorAll('.mrc-kpi__action')].find(b=>b.textContent.startsWith(texto));
  await act(async()=>indicador('Comprar em até 7 dias').click());
  expect(container.textContent).toContain('Nenhum material neste filtro');
  await act(async()=>indicador('Compra atrasada').click());
  expect(container.textContent).toContain('Cimento');
  await act(async()=>achar(container,'Preços a pesquisar').click());
  await escrever(container.querySelector('input'),'areia');
  await act(async()=>achar(container,'Limpar filtros').click());
  expect(container.querySelector('button[aria-label="Registrar cotação de Cimento"]')).not.toBeNull();
});

it('Economia possível abre a comparação só com o que economiza',async()=>{
  const itens=[...curvaData.orcamentos[0].itens,{...curvaData.orcamentos[0].itens[0],id:'i2',codigo:'C2',descricao:'Areia'}];
  await abrirCurva({...curvaData,orcamentos:[{...curvaData.orcamentos[0],itens}],cotacoesMaterial:[{id:'a',codigo:'C1',preco:4,data:'2020-01-01'},{id:'b',codigo:'C2',preco:6,data:'2020-01-01'}]});
  await act(async()=>[...container.querySelectorAll('.mrc-kpi__action')].find(b=>b.textContent.startsWith('Economia possível')).click());
  const registrar=nome=>container.querySelector(`button[aria-label="Registrar cotação de ${nome}"]`);
  expect(registrar('Cimento')).not.toBeNull();expect(registrar('Areia')).toBeNull();
  await act(async()=>achar(container,'Comparação de preços').click());
  await act(async()=>[...container.querySelectorAll('.mrc-kpi__action')].find(b=>b.textContent.startsWith('Preços a pesquisar')).click());
  expect(registrar('Areia')).not.toBeNull();
});

it('a recusa ao salvar a cotação mostra o motivo do servidor',async()=>{
  const update=vi.fn(async()=>({ok:false,reason:'Outra pessoa alterou as cotações.'})),showToast=vi.fn();
  await act(async()=>root.render(<CotacoesMaterial data={curvaData} update={update} showToast={showToast} onTab={()=>{}} currentUser={{id:'u1',role:'admin'}}/>));
  await act(async()=>achar(container,'Preços a pesquisar').click());
  await act(async()=>container.querySelector('button[aria-label="Registrar cotação de Cimento"]').click());
  const dialogo=document.querySelector('[role="dialog"]');
  await escrever(dialogo.querySelector('select'),'f1');
  await escrever(dialogo.querySelector('input[type="number"]'),'50');
  await act(async()=>achar(dialogo,'Salvar cotação').click());
  expect(update).toHaveBeenCalledOnce();
  expect(showToast).toHaveBeenCalledWith('Outra pessoa alterou as cotações.','error');
});

it('com uma obra filtrada, a quantidade diz que soma todas as obras quando o material está em mais de uma',async()=>{
  const orc=id=>({...curvaData.orcamentos[0],id,obraId:id});
  await abrirCurva({...curvaData,obras:[{id:'o1',name:'Obra Alfa'},{id:'o2',name:'Obra Beta'}],planos:['o1','o2'].map(obraId=>({...curvaData.planos[0],obraId})),
    orcamentos:['o1','o2'].map(orc),budgetBaselines:['o1','o2'].map(id=>({id,obraId:id,tipo:'controle',ativo:true,budgetId:id}))});
  await act(async()=>achar(container,'Curva de necessidade').click());
  await escrever([...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='o2')),'');
  expect(container.textContent).not.toContain('em todas as obras');
  await escrever([...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='o2')),'o2');
  expect(container.textContent).toContain('20 KG em todas as obras');
});
