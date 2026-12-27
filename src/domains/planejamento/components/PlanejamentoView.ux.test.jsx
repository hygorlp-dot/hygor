// @vitest-environment jsdom
import {act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {today} from '../../../legacy/format.js';
import {ConfirmacaoHost} from '../../../design-system/patterns/ConfirmacaoHost.jsx';
import Planejamento from './PlanejamentoView.jsx';

let host,root,latest,update,showToast,falhar;
const inicial=()=>({obras:[{id:'o1',name:'Obra teste',status:'active'}],
  orcamentos:[{id:'orc1',obraId:'o1',versionStatus:'rascunho',etapas:[{id:'e1',nome:'Fundações'}],itens:[{id:'i1',etapaId:'e1',descricao:'Concreto',quantidade:10,precoUnit:500}]}],
  planos:[{id:'p1',obraId:'o1',budgetId:'orc1',budgetVersionId:'orc1',inicio:'2025-01-06',marcos:[],tarefas:[{id:'t1',etapaId:'e1',nome:'Fundações',inicio:'2025-01-06',fim:'2025-01-17',progresso:10,depende:[]}]}]});
function App(){
  const [data,setData]=useState(()=>latest);
  update.mockImplementation(async next=>{
    if(falhar)return {ok:false,reason:'Sem conexão'};
    latest=typeof next==='function'?next(latest):next;setData(latest);return {ok:true};
  });
  return <><Planejamento data={data} update={update} showToast={showToast} obraIdFixo="o1" currentUser={{id:'u1',nome:'Admin',role:'admin'}}/><ConfirmacaoHost/></>;
}
const botao=(texto,base=document.body)=>[...base.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const clicar=el=>act(async()=>el.click());
const tarefa=()=>latest.planos[0].tarefas[0];
beforeEach(async()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;sessionStorage.clear();falhar=false;latest=inicial();update=vi.fn();showToast=vi.fn();
  window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
  host=document.body.appendChild(document.createElement('div'));root=createRoot(host);
  await act(async()=>root.render(<App/>));
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();});

it('põe o cronograma logo após os indicadores e o contexto em um só Mais detalhes',async()=>{
  const indicadores=host.querySelector('[aria-label="Avanço e orçamento"]'),gantt=host.querySelector('.planning-gantt');
  expect(indicadores.nextElementSibling).toBe(gantt);
  expect(host.textContent).not.toContain('Vínculos por item com valor');
  const detalhes=[...host.querySelectorAll('details')].find(d=>d.textContent.startsWith('Mais detalhes'));
  await act(async()=>{detalhes.open=true;detalhes.dispatchEvent(new Event('toggle'));});
  expect(host.textContent).toContain('Vínculos por item com valor');
  expect(host.textContent).toContain('Orçamento em uso no cronograma');
});

it('escreve Atrasada na linha, mostra a legenda e abre a tarefa pelo teclado',async()=>{
  const linha=host.querySelector('.planning-gantt [role=button][tabindex="0"]');
  expect(linha.textContent).toMatch(/Atrasada/);
  expect(linha.textContent).not.toMatch(/Avulsa|antecessora/);
  const legenda=host.querySelector('.planning-legend');
  expect(legenda.closest('details')).toBeNull();
  for(const item of ['Crítica','Atrasada','Não trabalhado','Hoje'])expect(legenda.textContent).toContain(item);
  for(const item of ['A iniciar','Concluída','Feriado'])expect(legenda.textContent).not.toContain(item);
  await act(async()=>linha.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));
  expect(document.body.querySelector('[role=dialog]')).not.toBeNull();
});

const mudarFim=valor=>act(async()=>{
  const campo=[...host.querySelectorAll('.planning-gantt input')].find(i=>i.value==='2025-01-17');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);
  campo.dispatchEvent(new Event('input',{bubbles:true}));campo.dispatchEvent(new Event('change',{bubbles:true}));campo.dispatchEvent(new FocusEvent('focusout',{bubbles:true}));
});
it('desfaz a última alteração de datas',async()=>{
  await mudarFim('2025-01-22');
  expect(tarefa().fim).toBe('2025-01-22');
  await clicar(botao('Desfazer'));
  expect(tarefa().fim).toBe('2025-01-17');
  expect(botao('Desfazer')).toBeUndefined();
});
it('não oferece desfazer quando a data não foi gravada',async()=>{
  falhar=true;await mudarFim('2025-01-22');
  expect(tarefa().fim).toBe('2025-01-17');expect(botao('Desfazer')).toBeUndefined();
});

it('datas sem dia trabalhado mostram o erro no campo Fim e não gravam',async()=>{
  await clicar(host.querySelector('.planning-gantt [role=button][tabindex="0"]'));
  const dialogo=document.body.querySelector('[role=dialog]'),[ini,fim]=dialogo.querySelectorAll('input[type=date]');
  for(const [campo,valor] of [[ini,'2025-01-19'],[fim,'2025-01-19']])await act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
  await clicar(botao('Salvar',dialogo));
  expect(dialogo.textContent).toContain('Não há dia trabalhado entre essas datas.');
  expect(document.activeElement).toBe(fim);expect(update).not.toHaveBeenCalled();
});

it('os marcos abrem por botão, na lista e na régua',async()=>{
  latest={...inicial(),planos:[{...inicial().planos[0],marcos:[{id:'m1',nome:'Vistoria',tipo:'vistoria',data:'2025-01-10'}]}]};
  await act(async()=>root.render(<App key="marcos"/>));
  expect(host.querySelector('button[aria-label^="Marco Vistoria"]')).toBeTruthy();
  await clicar([...host.querySelectorAll('button')].find(b=>b.textContent.startsWith('Vistoria')));
  expect(document.body.querySelector('[role=dialog]').textContent).toContain('Já concluído');
});

it('sem custo lançado, a Curva S avisa que só o planejado aparece',async()=>{
  await clicar(botao('Desempenho'));await clicar(botao('Curva S'));expect(host.textContent).toContain('Ainda não há custo lançado nas tarefas');
});

it('só remove a tarefa depois de confirmar',async()=>{
  const abrir=async()=>clicar(host.querySelector('.planning-gantt [role=button][tabindex="0"]'));
  const ultimo=()=>[...document.body.querySelectorAll('[role=dialog]')].at(-1);
  await abrir();await clicar(botao('Remover'));
  expect(ultimo().textContent).toContain('Remover “Fundações” do cronograma?');
  await clicar(botao('Cancelar',ultimo()));
  expect(latest.planos[0].tarefas).toHaveLength(1);
  await clicar(botao('Remover'));await clicar(botao('Remover tarefa'));
  expect(latest.planos[0].tarefas).toHaveLength(0);
});

it('a fotografia de datas só é anunciada quando o servidor confirma',async()=>{
  await clicar(botao('Desempenho'));await clicar(botao('Planejado × Realizado'));
  const salvar=()=>[...host.querySelectorAll('button')].find(b=>/fotografia|linha de base/i.test(b.textContent));
  falhar=true;await clicar(salvar());expect(showToast).not.toHaveBeenCalled();
  falhar=false;await clicar(salvar());
  expect(latest.planos[0].baseline).toHaveLength(1);expect(latest.planos[0].baselineData).toBe(today());
  expect(showToast).toHaveBeenCalledWith(expect.stringContaining('1 tarefa'));
});

it('as áreas separam cronograma, compromissos e desempenho, e a restrição sem texto acusa no campo',async()=>{
  latest={...inicial(),lookaheadWindows:[{id:'l1',obraId:'o1',horizonteSemanas:4,pacotes:[{id:'pc',descricao:'Fundações'}],restricoes:[]}]};
  await act(async()=>root.render(<App key="areas"/>));
  expect(host.querySelector('.planning-gantt')).toBeTruthy();expect(host.textContent).not.toContain('Restrições das próximas semanas');
  await clicar(botao('Compromissos e restrições'));
  expect(host.querySelector('.planning-gantt')).toBeNull();
  await clicar(botao('Adicionar restrição'));update.mockClear();await clicar(botao('Registrar'));
  const invalido=host.querySelector('[aria-invalid="true"]');
  expect(invalido).toBeTruthy();expect(host.textContent).toContain('Descreva a restrição.');expect(update).not.toHaveBeenCalled();
});

const corDaBarra=nome=>[...host.querySelectorAll('.planning-gantt [style*="outline"]')].find(b=>b.textContent.includes(nome)||b.title?.includes(nome));
it('o vermelho da barra é só atraso: tarefa crítica no prazo fica com contorno neutro',async()=>{
  const plano=inicial().planos[0];
  latest={...inicial(),planos:[{...plano,inicio:'2098-12-29',tarefas:[{...plano.tarefas[0],inicio:'2099-01-05',fim:'2099-01-16',progresso:0}]}]};
  await act(async()=>root.render(<App key="futuro"/>));
  const barra=corDaBarra('Fundações');
  expect(barra.style.outline).toContain('--arcd-text-primary');expect(barra.outerHTML).not.toContain('danger');
  const legenda=host.querySelector('.planning-legend').textContent;
  expect(legenda).toContain('Crítica');expect(legenda).not.toContain('Atrasada');
});

it('Compromissos diz quantos existem e abre a lista toda; + Etapa ou + Marco é a ação principal',async()=>{
  latest={...inicial(),weeklyCommitments:Array.from({length:10},(_,i)=>({id:'c'+i,obraId:'o1',activityId:'t1',descricao:'Entrega '+i,quantidadePrometida:1,data:'2025-01-10',version:1}))};
  await act(async()=>root.render(<App key="compromissos"/>));
  expect([...host.querySelectorAll('.arcd-page-header button')].filter(b=>b.dataset.mrcRole==='primary').map(b=>b.textContent.trim())).toEqual(['+ Marco']);
  await clicar(botao('Compromissos e restrições'));
  const visiveis=()=>latest.weeklyCommitments.filter(c=>host.textContent.includes(c.descricao)).length;
  expect(visiveis()).toBe(8);await clicar(botao('8 de 10 · Ver todos'));expect(visiveis()).toBe(10);
});

it('repetir o compromisso que falhou reenvia o mesmo comando; corrigir a meta troca só a chave',async()=>{
  const enviados=[],dispatchCommand=vi.fn(async criar=>{enviados.push(criar());return {ok:false,reason:'Sem conexão'};});
  await act(async()=>root.render(<Planejamento key="chave" data={inicial()} update={update} showToast={showToast} dispatchCommand={dispatchCommand} obraIdFixo="o1" currentUser={{id:'u1',nome:'Admin',role:'admin'}}/>));
  await clicar(botao('Compromissos e restrições'));await clicar(botao('Adicionar'));
  const campo=rotulo=>document.getElementById([...host.querySelectorAll('label')].find(l=>l.textContent.replace('*','').trim()===rotulo).htmlFor);
  const escrever=(rotulo,valor)=>act(async()=>{const el=campo(rotulo);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,valor);el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));});
  await escrever('Atividade','t1');await escrever('Compromisso','Concretar');await escrever('Meta','5');
  const salvar=()=>clicar([...host.querySelectorAll('button')].find(b=>/^(Criar|Salvar|Registrar) compromisso/.test(b.textContent.trim())));
  await salvar();await salvar();
  expect(enviados[1]).toEqual(enviados[0]);
  await escrever('Meta','6');await salvar();
  expect(enviados[2].idempotencyKey).not.toBe(enviados[0].idempotencyKey);
  expect(enviados[2].payload.commitment.id).toBe(enviados[0].payload.commitment.id);
});

it('com o orçamento à frente do cronograma, atualizar é a única ação principal',async()=>{
  const base=inicial();base.orcamentos[0].etapas.push({id:'e2',nome:'Alvenaria'});latest=base;
  await act(async()=>root.render(<App key="desatualizado"/>));
  const principais=[...host.querySelectorAll('button')].filter(b=>b.dataset.mrcRole==='primary').map(b=>b.textContent.trim());
  expect(principais).toEqual(['Atualizar cronograma pelo orçamento']);
  expect(host.textContent).toContain('do orçamento no cronograma');
});

// L26 (27/12/2026): Salvar espera o servidor; se a gravação falha, a janela fica aberta com o erro e o texto.
it('marco e tarefa só fecham a janela depois da gravação; se falhar, o erro aparece nela e o digitado continua',async()=>{
  const digitar=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo),'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
  const janela=()=>document.body.querySelector('[role=dialog]');
  await clicar(botao('+ Marco'));
  await digitar(janela().querySelector('input'),'Comprar porcelanato');
  // Enquanto o servidor não responde, a janela continua aberta e o botão mostra "Salvando…".
  let responder;update.mockImplementationOnce(()=>new Promise(r=>{responder=r;}));
  await clicar(botao('Salvar',janela()));
  expect(janela().textContent).toContain('Salvando…');
  await act(async()=>responder({ok:false,reason:'Sem conexão'}));
  expect(janela().querySelector('[role=alert]').textContent).toContain('Sem conexão');
  expect(janela().querySelector('input').value).toBe('Comprar porcelanato');
  expect(latest.planos[0].marcos).toHaveLength(0);
  // A nova tentativa regrava o mesmo marco (mesmo id) e só então fecha.
  const enviados=[];update.mockImplementation(async next=>{latest=next(latest);enviados.push(latest.planos[0].marcos.at(-1).id);return {ok:enviados.length>1};});
  await clicar(botao('Salvar',janela()));
  expect(janela()).toBeTruthy();
  await clicar(botao('Salvar',janela()));
  expect(janela()).toBeNull();
  expect(enviados[1]).toBe(enviados[0]);

  await act(async()=>root.unmount());root=createRoot(host);latest=inicial();await act(async()=>root.render(<App/>));
  falhar=true;
  await clicar(host.querySelector('.planning-gantt [role=button][tabindex="0"]'));
  const fim=janela().querySelectorAll('input[type=date]')[1];
  await digitar(fim,'2025-01-22');
  await clicar(botao('Salvar',janela()));
  expect(janela().querySelector('[role=alert]').textContent).toContain('Sem conexão');
  expect(janela().querySelectorAll('input[type=date]')[1].value).toBe('2025-01-22');
  falhar=false;
  await clicar(botao('Salvar',janela()));
  expect(janela()).toBeNull();
  expect(tarefa().fim).toBe('2025-01-22');
});

// Revisão da Etapa 2: a resposta de uma janela fechada durante "Salvando…" não fecha a janela aberta depois.
it('fechar a janela durante a gravação e abrir outra tarefa: a confirmação da primeira não fecha a segunda',async()=>{
  const base=inicial();latest={...base,planos:[{...base.planos[0],tarefas:[...base.planos[0].tarefas,{id:'t2',etapaId:'',nome:'Alvenaria',inicio:'2025-01-20',fim:'2025-01-31',progresso:0,depende:[]}]}]};
  await act(async()=>root.unmount());root=createRoot(host);await act(async()=>root.render(<App/>));
  const linhas=()=>[...host.querySelectorAll('.planning-gantt [role=button][tabindex="0"]')];
  const janela=()=>document.body.querySelector('[role=dialog]');
  await clicar(linhas()[0]);
  let responder;update.mockImplementationOnce(()=>new Promise(r=>{responder=r;}));
  await clicar(botao('Salvar',janela()));
  await act(async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
  if(janela())await clicar(janela().querySelector('button[aria-label="Fechar"]'));
  expect(janela()).toBeNull();
  await clicar(linhas().find(l=>l.textContent.includes('Alvenaria'))||linhas()[1]);
  expect(janela().textContent).toContain('Alvenaria');
  await act(async()=>responder({ok:true}));
  expect(janela()?.textContent).toContain('Alvenaria');
});
