import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {applyOperationalCommand} from '../../domains/sync/operational-commands.js';
import {RankingFornecedores} from './RankingFornecedores.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const hoje=new Date().toISOString().slice(0,10);
const data={
  obras:[{id:'o1',name:'Obra Alfa'}],
  fornecedores:[
    {id:'f1',nome:'Cimento Forte',ativo:true,categorias:[]},
    {id:'f2',nome:'Fornecedor Inativo',ativo:false,categorias:[]},
  ],
  cotacoes:[],
  pedidos:[{id:'p1',numero:'PC-1',fornecedorId:'f1',obraId:'o1',data:hoje,status:'entregue',itens:[{qtd:2,preco:50}]}],
  notasFiscais:[],
};

it('lista só fornecedores ativos e conta os pedidos do período',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  expect(container.textContent).toContain('Cimento Forte');
  expect(container.textContent).not.toContain('Fornecedor Inativo');
  expect(container.textContent).toContain('Pedidos considerados1');
  expect(container.textContent).toContain('0 de 1');
  expect(container.textContent).toContain('1 pedido');
});

it('"Novo fornecedor" abre a janela de cadastro do fornecedor',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  const botao=[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Novo fornecedor'));
  await act(async()=>botao.click());
  const modal=document.querySelector('[role="dialog"]');
  expect(modal?.textContent).toContain('Novo fornecedor');
});

it('sem fornecedor ativo, um só vazio da base, sem cabeçalho da tabela nem "ajuste os filtros"',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={{...data,fornecedores:[]}} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  const estados=container.querySelectorAll('.arcd-feedback-state[data-state="empty"]');
  expect(estados.length).toBe(1);
  expect(estados[0].textContent).toContain('Nenhum fornecedor cadastrado');
  expect(container.querySelector('.supplier-table')).toBeNull();
  expect(container.textContent).not.toContain('Nenhum resultado em fornecedores');
  expect(container.textContent).not.toContain('Ajuste os filtros');
});

it('busca sem resultado oferece Limpar busca',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  const campo=container.querySelector('input');
  const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  await act(async()=>{setter.call(campo,'zzz');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.textContent).toContain('Nenhum fornecedor para “zzz”');
  await act(async()=>[...estado.querySelectorAll('button')].find(b=>b.textContent==='Limpar busca').click());
  expect(container.textContent).toContain('Cimento Forte');
});

it('CNPJ já cadastrado não oferece salvar: leva ao cadastro existente',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  const pergunta=vi.spyOn(window,'confirm').mockReturnValue(false);
  const host=document.createElement('div');document.body.append(host);const raiz=createRoot(host);
  const data={obras:[],cotacoes:[],pedidos:[],notasFiscais:[],fornecedores:[{id:'a',nome:'Alfa',cnpj:'11.222.333/0001-81',ativo:true,categorias:[]},{id:'b',nome:'Beta',cnpj:'11222333000181',ativo:true,categorias:[]}]};
  await act(async()=>raiz.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u',role:'admin'}} dispatchCommand={dispatch}/>));
  await act(async()=>host.querySelector('button[aria-label="Ver detalhes de Alfa"]').click());
  await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Editar cadastro')).click());
  for(let i=0;i<40&&![...document.querySelectorAll('[role=dialog] button')].some(b=>/^Salvar/.test(b.textContent.trim()));i++)await act(async()=>new Promise(r=>setTimeout(r,50)));
  const salvar=()=>[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Salvar/.test(b.textContent.trim()));
  await act(async()=>salvar().click());
  expect(pergunta.mock.calls[0][0]).toContain('já está em Beta');
  expect(dispatch).not.toHaveBeenCalled();
  pergunta.mockReturnValue(true);
  await act(async()=>salvar().click());
  expect(dispatch).not.toHaveBeenCalled();
  expect([...document.querySelectorAll('[role=dialog] input')].some(i=>i.value==='Beta')).toBe(true);
  await act(async()=>raiz.unmount());host.remove();pergunta.mockRestore();
});

const render=(dados,dispatch=vi.fn(async()=>({ok:true})))=>act(async()=>root.render(<RankingFornecedores data={dados} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={dispatch}/>));

it('Editar na linha abre o cadastro; nome vazio mostra o erro no campo e não grava',async()=>{
  const dispatch=vi.fn(async()=>({ok:true}));
  await render(data,dispatch);
  await act(async()=>container.querySelector('button[aria-label="Editar cadastro de Cimento Forte"]').click());
  const dialogos=document.querySelectorAll('[role="dialog"]');
  expect(dialogos).toHaveLength(1);
  const nome=[...dialogos[0].querySelectorAll('input')].find(i=>i.value==='Cimento Forte');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(nome,' ');nome.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>[...dialogos[0].querySelectorAll('button')].find(b=>b.textContent.trim()==='Salvar').click());
  expect(dialogos[0].textContent).toContain('Informe o nome do fornecedor.');
  expect(nome.getAttribute('aria-invalid')).toBe('true');
  expect(dispatch).not.toHaveBeenCalled();
});

it('ordena por critério sem mudar a posição no ranking geral',async()=>{
  const cotacoes=[{id:'q',data:hoje,status:'aberta',itens:[{id:'i',qtd:1}],propostas:[{id:'pa',fornecedorId:'a',prazoDias:20,itens:[{itemId:'i',preco:10}]},{id:'pb',fornecedorId:'b',prazoDias:5,itens:[{itemId:'i',preco:12}]}]}];
  await render({...data,pedidos:[],cotacoes,fornecedores:[{id:'a',nome:'Alfa'},{id:'b',nome:'Beta'}]});
  const linhas=()=>[...container.querySelectorAll('tbody tr')].map(tr=>tr.textContent);
  const antes=Object.fromEntries(linhas().map(t=>[t.includes('Alfa')?'Alfa':'Beta',t.slice(0,2)]));
  for(const criterio of ['Preço','Prazo']){
    await act(async()=>[...container.querySelectorAll('th button')].find(b=>b.textContent.startsWith(criterio)).click());
    expect(container.querySelector('th[aria-sort]').textContent).toContain(criterio);
    for(const t of linhas())expect(t.slice(0,2)).toBe(antes[t.includes('Alfa')?'Alfa':'Beta']);
  }
});

it('Situação mostra e esconde inativos, sem posição nem efeito nos indicadores',async()=>{
  await render(data);
  const situacao=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Ativos e inativos'));
  const mudar=v=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(situacao,v);situacao.dispatchEvent(new Event('change',{bubbles:true}));});
  await mudar('1');
  const linha=[...container.querySelectorAll('tbody tr')].find(tr=>tr.textContent.includes('Fornecedor Inativo'));
  expect(linha.querySelector('td').textContent).toBe('Inativo');
  expect(container.textContent).toContain('0 de 1');
  await mudar('');
  expect(container.textContent).not.toContain('Fornecedor Inativo');
});

it('o segundo clique inverte a ordem, o título diz o critério e quem não tem dados fica no fim',async()=>{
  const cotacoes=[{id:'q',data:hoje,status:'aberta',itens:[{id:'i',qtd:1}],propostas:[{id:'pa',fornecedorId:'a',precos:{i:10}},{id:'pb',fornecedorId:'b',precos:{i:12}}]}];
  await render({...data,pedidos:[],cotacoes,fornecedores:[{id:'c',nome:'Sem amostra'},{id:'a',nome:'Alfa'},{id:'b',nome:'Beta'}]});
  const nomes=()=>[...container.querySelectorAll('.supplier-name button')].map(b=>b.textContent);
  const preco=()=>[...container.querySelectorAll('th button')].find(b=>b.textContent.startsWith('Preço'));
  await act(async()=>preco().click());
  expect(nomes()).toEqual(['Alfa','Beta','Sem amostra']);
  expect(container.querySelector('h2').textContent).toBe('Ranking por preço');
  await act(async()=>preco().click());
  expect(nomes()).toEqual(['Beta','Alfa','Sem amostra']);
  expect(container.querySelector('th[aria-sort]').getAttribute('aria-sort')).toBe('ascending');
});

it('com uma proposta só, a lista diz Poucos dados no lugar da nota e o detalhe mostra a nota',async()=>{
  const cotacoes=[{id:'q',data:hoje,status:'aberta',itens:[{id:'i',qtd:1}],propostas:[{id:'pa',fornecedorId:'a',precos:{i:10}}]}];
  await render({...data,pedidos:[],cotacoes,fornecedores:[{id:'a',nome:'Alfa'}]});
  const linha=container.querySelector('tbody tr');
  expect(linha.querySelector('td').textContent).toBe('—');
  expect(linha.querySelector('[data-label="Nota geral"]').textContent).toBe('Poucos dados');
  expect(linha.textContent).toContain('1 proposta');
  await act(async()=>linha.querySelector('button').click());
  expect(document.querySelector('.supplier-detail-score').textContent).toContain('100nota geral');
});

it('Limpar filtros aparece só com recorte e volta tudo ao padrão',async()=>{
  await render(data);
  const limpar=()=>[...container.querySelectorAll('button')].find(b=>b.textContent==='Limpar filtros');
  const lista=valor=>[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value===valor));
  const mudar=v=>act(async()=>{const s=lista(v);Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,v);s.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(limpar()).toBeUndefined();
  await mudar('o1');await mudar('6');await mudar('1');
  expect(container.textContent).toContain('Obra Alfa · Últimos 6 meses');
  await act(async()=>limpar().click());
  expect(container.textContent).toContain('Todas as obras · Últimos 12 meses');
  expect(container.textContent).not.toContain('Fornecedor Inativo');
  expect(limpar()).toBeUndefined();
});

// Decisão de 29/12/2026: depois de uma resposta perdida, a nova tentativa com o campo corrigido atualiza o mesmo
// fornecedor. `local` é o que a tela conhece: sem resposta, ela não sabe que o servidor (`dados`) já gravou.
const fornecedorNovo=async()=>{
  const estado={dados:{...data},local:{...data},perder:false,comandos:[]};
  const dispatch=async montar=>{const c=montar(estado.local);estado.comandos.push(c);const r=applyOperationalCommand(estado.dados,{...c,actorId:'u1'});if(r.ok)estado.dados=r.data;
    if(estado.perder){estado.perder=false;return {ok:false,status:0};}if(r.ok)estado.local=estado.dados;return r;};
  const showToast=vi.fn();
  await act(async()=>root.render(<RankingFornecedores data={estado.local} showToast={showToast} currentUser={{id:'u1',role:'admin'}} dispatchCommand={dispatch}/>));
  const janela=()=>document.querySelector('[role="dialog"]');
  const nome=v=>act(async()=>{const i=janela().querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,v);i.dispatchEvent(new Event('input',{bubbles:true}));});
  const abrir=async()=>{await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Novo fornecedor')).click());await nome('Areial');};
  const salvar=()=>act(async()=>[...janela().querySelectorAll('button')].find(b=>b.textContent.trim()==='Salvar').click());
  const novos=()=>estado.dados.fornecedores.slice(2);
  return {estado,showToast,janela,nome,abrir,salvar,novos};
};

it('fornecedor novo: reenvio após resposta perdida não duplica e janela nova cadastra outro',async()=>{
  const {estado,janela,abrir,salvar,novos}=await fornecedorNovo();
  await abrir();estado.perder=true;await salvar();await salvar();
  expect(janela()).toBeNull();
  expect(novos()).toHaveLength(1);
  expect(estado.comandos[1]).toEqual(estado.comandos[0]);
  expect(estado.comandos[0].payload).not.toHaveProperty('retryOf');
  expect(novos()[0]).not.toHaveProperty('rascunhoId');
  await abrir();await salvar();
  expect(novos()).toHaveLength(2);
});

it('fornecedor novo: depois da resposta perdida, o campo corrigido atualiza o mesmo fornecedor, sem duplicar e sem fechar a janela',async()=>{
  const {estado,janela,nome,abrir,salvar,novos}=await fornecedorNovo();
  await abrir();estado.perder=true;await salvar();
  expect(janela()).not.toBeNull();
  expect(novos()).toMatchObject([{nome:'Areial',version:1}]);
  await nome('Areial Sul');estado.perder=true;await salvar();
  expect(novos()).toMatchObject([{nome:'Areial Sul',version:2}]);
  await nome('Areial Sul Ltda');await salvar();
  expect(janela()).toBeNull();
  expect(novos()).toHaveLength(1);
  expect(novos()[0]).toMatchObject({id:estado.comandos[0].payload.supplier.id,nome:'Areial Sul Ltda',version:3});
  expect(novos()[0]).not.toHaveProperty('retryOf');
  expect(estado.comandos.map(c=>c.expectedVersion)).toEqual([0,0,0]);
  expect(estado.comandos[2].payload.retryOf).toEqual([estado.comandos[0].idempotencyKey,estado.comandos[1].idempotencyKey]);
});

it('fornecedor novo: se outra pessoa alterou o cadastro depois da resposta perdida, a correção continua recusada',async()=>{
  const {estado,showToast,janela,nome,abrir,salvar,novos}=await fornecedorNovo();
  await abrir();estado.perder=true;await salvar();
  const gravado=novos()[0];
  const outro=applyOperationalCommand(estado.dados,{type:estado.comandos[0].type,idempotencyKey:'outra-pessoa-0001',expectedVersion:1,actorId:'u9',actorName:'Outra pessoa',payload:{supplier:{...gravado,contato:'Marta'}}});
  expect(outro.ok).toBe(true);estado.dados=outro.data;
  await nome('Areial Sul');await salvar();
  expect(janela()).not.toBeNull();
  expect(showToast).toHaveBeenLastCalledWith('O fornecedor foi alterado por outra pessoa. Atualize a tela e tente novamente.','error');
  expect(novos()).toMatchObject([{nome:'Areial',contato:'Marta',version:2,updatedById:'u9'}]);
});

it('a nota acima dos indicadores diz o recorte local; o topo diz que a tela é da empresa e o filtro não muda a Obra em foco',async()=>{
  const {WorkContextStamp}=await import('../workflow/WorkContextStamp.jsx');
  const {workContextObraId}=await import('../workflow/work-context.js');
  const topo=document.createElement('div');document.body.append(topo);const raizTopo=createRoot(topo);
  await act(async()=>root.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  await act(async()=>raizTopo.render(<WorkContextStamp obras={data.obras}/>));
  expect(topo.textContent).toBe('EscopoEmpresa · todas as obras');
  const nota=container.querySelector('#fornecedores-escopo');
  expect(nota.textContent).toBe('Escopo: Todas as obras · Últimos 12 meses · filtro desta tela; a Obra em foco não muda');
  expect(container.querySelector('.supplier-kpis').getAttribute('aria-describedby')).toBe('fornecedores-escopo');
  const obra=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='o1'));
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(obra,'o1');obra.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(nota.textContent).toBe('Escopo: Obra Alfa · Últimos 12 meses · filtro desta tela; a Obra em foco não muda');
  expect(workContextObraId()).toBe('');
  await act(async()=>raizTopo.unmount());topo.remove();
});

it('para o usuário vinculado a uma obra, a nota diz o acesso dele, sem "filtro desta tela"',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u2',role:'engenheiro',obraId:'o1'}} dispatchCommand={async()=>({ok:true})}/>));
  expect(container.querySelector('#fornecedores-escopo').textContent).toBe('Escopo: Seu acesso · obra Obra Alfa · Últimos 12 meses');
});

it('sem cadastro, o vazio oferece Novo fornecedor, o mesmo nome da ação principal, e esconde como a nota é calculada',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={{...data,fornecedores:[]}} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.querySelector('h3').textContent).toBe('Nenhum fornecedor cadastrado');
  expect([...estado.querySelectorAll('button')].map(b=>b.textContent.trim())).toEqual(['Novo fornecedor']);
  expect(container.textContent).not.toContain('Cadastrar fornecedor');
  expect(container.textContent).not.toContain('Como a nota é calculada');
});

it('com cadastros escondidos pelo filtro Situação, o vazio diz que são os filtros e mostra os inativos',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={{...data,fornecedores:[data.fornecedores[1]]}} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  const estado=container.querySelector('.arcd-feedback-state[data-state="empty"]');
  expect(estado.querySelector('h3').textContent).toBe('Nenhum fornecedor com estes filtros');
  expect(estado.textContent).not.toContain('cadastrado');
  expect(estado.textContent).toContain('1 fornecedor está inativo, e Situação mostra só os ativos.');
  await act(async()=>[...estado.querySelectorAll('button')].find(b=>b.textContent==='Mostrar inativos').click());
  expect(container.textContent).toContain('Fornecedor Inativo');
});

it('Como a nota é calculada só aparece quando algum fornecedor tem nota',async()=>{
  await act(async()=>root.render(<RankingFornecedores data={data} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  expect(container.textContent).not.toContain('Como a nota é calculada');
  const comNota={...data,pedidos:[{...data.pedidos[0],status:'recebido',itens:[{qtd:2,qtdRecebida:2,preco:50}]}]};
  await act(async()=>root.render(<RankingFornecedores data={comNota} showToast={()=>{}} currentUser={{id:'u1',role:'admin'}} dispatchCommand={async()=>({ok:true})}/>));
  expect(container.textContent).toContain('Como a nota é calculada');
});
