import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import Estoque from './EstoqueView.jsx';
import {applyOperationalCommand} from '../../sync/operational-commands.js';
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
  const entrada=[...estado.querySelectorAll('button')].find(b=>b.textContent.trim()==='Registrar movimento de entrada');
  await act(async()=>entrada.click());
  const dialogo=document.querySelector('[role="dialog"]');
  expect(dialogo?.textContent).toContain('Movimento de estoque');
  expect(dialogo.querySelector('select')?.value).toBe('entrada');
});

it('Abaixo do mínimo zero fica neutro; com item abaixo do mínimo, ganha tom de perigo e diz o que conta',async()=>{
  await render(vazio);
  const item=()=>[...container.querySelectorAll('.mrc-kpi-strip__item')].find(el=>el.textContent.includes('Abaixo do mínimo'));
  expect(item().hasAttribute('data-tone')).toBe(false);
  expect(item().textContent).toContain('Nada a repor');
  await render({...vazio,materiais:[{id:'m1',descricao:'Cimento',unidade:'sc',estoqueMin:10}],
    movEstoque:[{id:'mv1',obraId:'o1',materialId:'m1',tipo:'entrada',qtd:2,valorUnit:30,data:'2026-12-01'}]});
  expect(item().getAttribute('data-tone')).toBe('danger');
  expect(item().querySelector('.mrc-kpi__value').textContent).toBe('1');
  expect(item().textContent).toContain('Conta os já pedidos');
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
  expect(item('Abaixo do mínimo').querySelector('.mrc-kpi__value').textContent).toBe('1');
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

// Servidor de verdade por trás da tela; `perder` grava e devolve queda de conexão.
const servidor=dados=>{
  const s={dados,perder:false,comandos:[]};
  s.dispatch=async pedido=>{
    const comando=typeof pedido==='function'?await pedido(s.dados):pedido;s.comandos.push(comando);
    const r=applyOperationalCommand(s.dados,comando);
    if(r.ok)s.dados=r.data;
    if(s.perder){s.perder=false;return {ok:false,status:0,reason:'Sem conexão.'};}
    return {...r,status:r.ok?200:409};
  };
  return s;
};
const seletorCom=(raiz,valor)=>[...raiz.querySelectorAll('select')].filter(s=>[...s.options].some(o=>o.value===valor)).at(-1);
const janela=()=>document.querySelector('[role="dialog"]');
const casos=[
  ['movimento','Registrar movimento','Registrar',async d=>{await digitar(seletorCom(d,'m1'),'m1');await digitar(d.querySelector('input[type="number"]'),'3');}],
  ['transferência','Transferir para outra obra','Enviar',async d=>{await digitar(seletorCom(d,'o2'),'o2');await digitar(seletorCom(d,'m2'),'m2');await digitar(d.querySelector('input[type="number"]'),'3');}],
  ['baixa por serviço','Baixar materiais de um serviço','Baixar do estoque',async d=>{await digitar(d.querySelector('input[type="number"]'),'1');}],
];
it.each(casos)('%s: reenvio após resposta perdida não duplica, corrigido é recusado e janela nova grava outro',async(nome,abre,grava,preencher)=>{
  const novos=()=>s.dados.movEstoque.length-2;
  const s=servidor({...comSaldo,obras:[...comSaldo.obras,{id:'o2',name:'Obra Beta',status:'active'}],
    composicoes:[{id:'c1',codigo:'C-1',nome:'Alvenaria',unidade:'m2',itens:[{materialId:'m1',coef:.5},{materialId:'m2',coef:1}]}]});
  const lote=nome==='baixa por serviço'?2:1;
  await abrir(s.dados,s.dispatch);
  const abrirJanela=async()=>{await act(async()=>botoes().find(b=>b.textContent.trim()===abre).click());await preencher(janela());};
  const gravar=()=>act(async()=>naPagina(janela(),grava).click());
  await abrirJanela();
  s.perder=true;await gravar();
  expect(novos()).toBe(lote);
  await gravar();
  expect(janela()).toBeNull();
  expect(novos()).toBe(lote);
  expect(s.comandos[1]).toEqual(s.comandos[0]);
  // Dois lançamentos iguais e confirmados continuam sendo dois.
  await abrirJanela();await gravar();
  expect(janela()).toBeNull();
  expect(novos()).toBe(2*lote);
  // Corrigido depois da resposta perdida: chave nova, mesmo id, recusado.
  await abrirJanela();
  s.perder=true;await gravar();
  await digitar(janela().querySelector('input[type="number"]'),'2');await gravar();
  expect(s.comandos.at(-1).idempotencyKey).not.toBe(s.comandos.at(-2).idempotencyKey);
  expect(janela()).not.toBeNull();
  expect(novos()).toBe(3*lote);
});

it('saída que esgotou o saldo e perdeu a resposta ainda pode ser confirmada pelo reenvio',async()=>{
  const s=servidor(comSaldo);
  await abrir(s.dados,s.dispatch);
  await act(async()=>container.querySelector('button[aria-label="Registrar saída de Cimento"]').click());
  await digitar(janela().querySelector('input[type="number"]'),'2');
  s.perder=true;await act(async()=>naPagina(janela(),'Registrar').click());
  await abrir(s.dados,s.dispatch);
  await act(async()=>naPagina(janela(),'Registrar').click());
  expect(janela()).toBeNull();
  expect(s.dados.movEstoque).toHaveLength(3);
});

it('o aviso de reposição mostra a obra escolhida e recolhe as demais',async()=>{
  const materiais=[{id:'m1',descricao:'Cimento',unidade:'sc',estoqueMin:10}];
  const mov=(id,obraId)=>({id,obraId,materialId:'m1',tipo:'entrada',qtd:2,data:'2026-12-01'});
  await render({...vazio,obras:[...vazio.obras,{id:'o2',name:'Obra Beta',status:'active'}],materiais,movEstoque:[mov('a','o1'),mov('b','o2')]});
  const aviso=container.querySelector('[role="status"]');
  expect(aviso.textContent).toContain('2 materiais a repor em todas as obras');
  const recolhido=aviso.querySelector('details');
  expect(recolhido.open).toBe(false);
  expect(recolhido.textContent).toContain('Ver 1 item de outras obras');
  expect(recolhido.textContent).toContain('Obra Beta');
  expect(recolhido.textContent).not.toContain('Obra Alfa');
});

const aRepor={...vazio,solicitacoesCompra:[],materiais:[{id:'m1',descricao:'Cimento',unidade:'sc',estoqueMin:10}],
  movEstoque:[{id:'a',obraId:'o1',materialId:'m1',tipo:'entrada',qtd:2,data:'2026-12-01'}]};
const telaReposicao=async(s,avisos=[])=>act(async()=>root.render(<><Estoque data={s.dados} update={async()=>{}} showToast={(...a)=>avisos.push(a)} currentUser={admin} dispatchCommand={s.dispatch}/><ConfirmacaoHost/></>));
const gerar=async()=>{
  await act(async()=>botoes().find(b=>b.textContent.includes('Gerar solicitação de reposição')).click());
  const texto=document.querySelector('[role="alertdialog"],[role="dialog"]').textContent;
  await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Gerar solicitações').click());
  return texto;
};

it('reposição que perdeu a resposta reenvia a mesma solicitação e não pede em dobro',async()=>{
  const s=servidor(aRepor),avisos=[];
  await telaReposicao(s,avisos);
  s.perder=true;await gerar();
  expect(avisos.at(-1)).toEqual(['Obra Alfa: Sem conexão.','error']);
  await gerar();
  expect(s.comandos).toHaveLength(2);
  expect(s.comandos[1]).toEqual(s.comandos[0]);
  expect(s.dados.solicitacoesCompra).toHaveLength(1);
  expect(s.dados.solicitacoesCompra[0].numero).toBeTruthy();
});

// L13 (27/12/2026): a reposição desconta solicitação e pedido abertos; o que não converte fica fora e avisa.
it('reposição desconta o já pedido, mostra a conta por material e ignora cancelado, recebido e outra obra',async()=>{
  const doc=(id,numero,status,itens)=>({id,numero,status,obraId:'o1',itens});
  const s=servidor({...aRepor,solicitacoesCompra:[doc('s1','SC-0001','enviada',[{id:'a',materialId:'m1',quantidade:1,unidadeRef:'SC'}]),
      doc('s2','SC-0002','cancelada',[{id:'b',materialId:'m1',quantidade:50,unidadeRef:'SC'}]),
      {...doc('s3','SC-0003','enviada',[{id:'c',materialId:'m1',quantidade:50,unidadeRef:'SC'}]),obraId:'o9'},
      doc('s4','SC-0004','enviada',[{id:'d',materialId:'m1',quantidade:9,unidadeRef:'KG',unidadeCompra:'KG'}])],
    pedidos:[doc('p2','PC-0002','recebido',[{id:'e',materialId:'m1',qtd:50,qtdRecebida:0}]),
      doc('p3','PC-0003','parcial',[{id:'x',materialId:'m1',qtd:8,qtdRecebida:8},{id:'y',materialId:'m9',qtd:5,qtdRecebida:0}]),
      doc('p4','PC-0004','parcial',[{id:'z',materialId:'m1',qtd:5,qtdRecebida:3}])]});
  await telaReposicao(s);
  const aviso=container.querySelector('[role="status"]').textContent;
  // mínimo 10, saldo 2, já pedido 1 (SC-0001) + 2 (PC-0004) = 3; antes a tela pedia 8.
  expect(aviso).toContain('Cimento — mínimo 10 · saldo 2 · já pedido 3 · repor 5 sc');
  const semConversao='Não descontado (unidade sem conversão): SC-0004.';
  expect(aviso).toContain(semConversao);
  expect(await gerar()).toContain(semConversao);
  const nova=s.dados.solicitacoesCompra.at(-1);
  expect(nova.itens[0]).toMatchObject({materialId:'m1',quantidade:5});
  // Com a nova solicitação aberta, o material está coberto e sai da lista; o indicador continua contando.
  await telaReposicao(s);
  expect(botoes().some(b=>b.textContent.includes('Gerar solicitação de reposição'))).toBe(false);
  const kpi=[...container.querySelectorAll('.mrc-kpi-strip__item')].find(el=>el.textContent.includes('Abaixo do mínimo'));
  expect(kpi.querySelector('.mrc-kpi__value').textContent).toBe('1');
});
// L21 (27/12/2026): "Novo insumo" que perdeu a resposta reenvia o mesmo comando e cadastra uma vez só.
it('insumo novo que perdeu a resposta é reenviado com o mesmo id e nasce uma vez só',async()=>{
  const s=servidor(vazio);
  await abrir(s.dados,s.dispatch,'Insumos');
  await act(async()=>botoes().find(b=>b.textContent.includes('Novo insumo')).click());
  const descricao=janela().querySelector('input:not([disabled])');
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(descricao,'Brita 1');descricao.dispatchEvent(new Event('input',{bubbles:true}));});
  const salvar=()=>act(async()=>naPagina(janela(),'Salvar').click());
  s.perder=true;await salvar();
  expect(janela()).toBeTruthy();
  await salvar();
  expect(s.comandos).toHaveLength(2);
  expect(s.comandos[1].idempotencyKey).toBe(s.comandos[0].idempotencyKey);
  expect(s.comandos[1].payload).toEqual(s.comandos[0].payload);
  expect(s.dados.materiais).toHaveLength(1);
  expect(s.dados.materiais[0]).toMatchObject({descricao:'Brita 1'});
  expect(janela()).toBeNull();
});

// Crítica Impeccable 4: um só controle de obra, a nota de escopo e a obra no diálogo.
it('Estoque geral não repete o seletor do topo: Escopo diz a obra e o diálogo de movimento também',async()=>{
  await render({...vazio,obras:[...vazio.obras,{id:'o2',name:'Obra Beta',status:'active'}]});
  expect(container.querySelector('#est-escopo')?.textContent).toBe('Escopo: Obra Alfa · segue a Obra em foco');
  expect(container.querySelector('.stock-summary').getAttribute('aria-describedby')).toBe('est-escopo');
  expect([...container.querySelectorAll('select')].filter(s=>[...s.options].some(o=>o.value==='o2'))).toHaveLength(0);
  await act(async()=>naPagina(container,'Registrar movimento').click());
  expect(janela().textContent).toContain('Movimento de estoque · Obra Alfa');
});
it('o vazio abre o mesmo comando da ação principal, já em Entrada',async()=>{
  await render(vazio);
  await act(async()=>naPagina(container,'Registrar movimento').click());
  const principal=janela().textContent;
  await act(async()=>naPagina(janela(),'Cancelar').click());
  await act(async()=>naPagina(container.querySelector('.arcd-feedback-state'),'Registrar movimento de entrada').click());
  expect(janela().textContent).toBe(principal);
  expect(janela().querySelector('select').value).toBe('entrada');
});
it('no celular, Ordenar por fica recolhido em Ordenação; Buscar material continua à vista',async()=>{
  const largura=window.innerWidth;
  try {
    window.innerWidth=390;
    await render(vazio);
    const ordenar=[...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='critico'));
    const painel=ordenar.closest('details');
    expect(painel?.querySelector('summary')?.textContent).toBe('Ordenação');
    expect(painel.open).toBe(false);
    expect(container.querySelector('input[placeholder="Nome ou código..."]').closest('details')).toBeNull();
  } finally { window.innerWidth=largura; }
  await act(async()=>root.unmount());root=createRoot(container);
  window.innerWidth=1440;
  try {
    await render(vazio);
    expect([...container.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='critico')).closest('details')).toBeNull();
  } finally { window.innerWidth=largura; }
});
it('obra concluída continua acessível pelo topo: aparece em Concluídas e mostra o saldo dela',async()=>{
  const {WorkContextStamp}=await import('../../../features/workflow/WorkContextStamp.jsx');
  const {setWorkContextObra}=await import('../../../features/workflow/work-context.js');
  const concluida={id:'o9',name:'Obra Antiga',status:'done'};
  const dados={...comSaldo,obras:[...comSaldo.obras,concluida],movEstoque:[...comSaldo.movEstoque,{id:'mv9',obraId:'o9',materialId:'m1',tipo:'entrada',qtd:7,valorUnit:30,data:'2026-12-03'}]};
  try {
    await act(async()=>root.render(<><WorkContextStamp obras={vazio.obras} todasObras={dados.obras}/><Estoque data={dados} update={()=>{}} showToast={()=>{}} currentUser={admin} dispatchCommand={async()=>({ok:true})}/></>));
    const topo=container.querySelector('[data-testid="work-context-stamp"] select');
    expect(topo.querySelector('optgroup option[value="o9"]')?.textContent).toBe('Obra Antiga');
    await act(async()=>{topo.value='o9';topo.dispatchEvent(new Event('change',{bubbles:true}));});
    expect(container.querySelector('#est-escopo').textContent).toBe('Escopo: Obra Antiga · segue a Obra em foco');
    const linha=[...container.querySelectorAll('.stock-balance-row')].find(l=>l.textContent.includes('Cimento'));
    expect(linha?.textContent).toMatch(/7 sc/);
  } finally { await act(async()=>setWorkContextObra('')); }
});
// 29/12/2026: a correção feita depois da resposta perdida leva as chaves anteriores, para o servidor
// atualizar o insumo que esta janela criou em vez de recusar por versão.
it('insumo novo corrigido depois da resposta perdida segue com a chave da tentativa anterior',async()=>{
  const s=servidor(vazio);
  await abrir(s.dados,s.dispatch,'Insumos');
  await act(async()=>botoes().find(b=>b.textContent.includes('Novo insumo')).click());
  const escrever=async texto=>{const campo=janela().querySelector('input:not([disabled])');
    await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,texto);campo.dispatchEvent(new Event('input',{bubbles:true}));});};
  const salvar=()=>act(async()=>naPagina(janela(),'Salvar').click());
  await escrever('Brita 1');s.perder=true;await salvar();
  await escrever('Brita 2');await salvar();
  expect(s.comandos[1].payload.material.id).toBe(s.comandos[0].payload.material.id);
  expect(s.comandos[1].payload.retryOf).toEqual([s.comandos[0].idempotencyKey]);
  expect(s.dados.materiais).toHaveLength(1);
  expect(s.dados.materiais[0]).toMatchObject({descricao:'Brita 2'});
});
