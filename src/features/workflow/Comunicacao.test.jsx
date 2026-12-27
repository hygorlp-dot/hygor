// VG-6 (crítica de 24/12/2026): Comunicação abre na conversa, tarefas vêm depois,
// um vazio só e "Cadastrar engenheiro" quando não há engenheiro de campo.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api.js',async original=>({...(await original()),listarAjustesRanking:vi.fn(async()=>({ok:true,ajustes:[]})),adicionarAjusteRanking:vi.fn(),removerAjusteRanking:vi.fn(async()=>({ok:true}))}));
const confirmar=vi.fn();
vi.mock('../../design-system/confirmacao.js',async original=>({...await original(),confirmar:opcoes=>confirmar(opcoes)}));
const api=await import('../../api.js');
const {Comunicacao}=await import('./Comunicacao.jsx');
const {WorkflowContext}=await import('./WorkflowNavigation.jsx');
const {ABRIR_CHAT_EVENT}=await import('./chat-events.js');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});
const admin={id:'a',nome:'Admin',role:'admin'};
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);

it('abre na conversa, com as tarefas depois, um vazio só e o atalho para cadastrar engenheiro',async()=>{
  const navigate=vi.fn(),aberturas=vi.fn();
  window.addEventListener(ABRIR_CHAT_EVENT,aberturas);
  await act(async()=>root.render(<WorkflowContext.Provider value={{navigate,intent:null,scopes:{},rememberScope:null,views:null,returnTo:null,goBack:null}}>
    <Comunicacao data={{usuarios:[admin],obras:[],conferencias:[]}} currentUser={admin} showToast={vi.fn()}/></WorkflowContext.Provider>));
  const titulos=[...container.querySelectorAll('h2')].map(h=>h.textContent);
  expect(titulos.indexOf('Conversa da equipe')).toBeGreaterThanOrEqual(0);
  expect(titulos.indexOf('Conversa da equipe')).toBeLessThan(titulos.indexOf('Tarefas de conferência'));
  await act(async()=>botao('Abrir conversa da equipe').click());
  expect(aberturas).toHaveBeenCalledTimes(1);
  window.removeEventListener(ABRIR_CHAT_EVENT,aberturas);
  // Com o filtro no padrão, um vazio só e sem mandar ajustar filtro.
  expect(container.querySelectorAll('[data-state="empty"]').length).toBe(2);
  expect(container.textContent).not.toContain('Nenhum resultado em tarefas');
  expect(container.textContent).not.toMatch(/recorte|ajuste a busca/);
  expect(container.textContent).toContain('Nenhuma tarefa de conferência em aberto');
  await act(async()=>botao('Cadastrar engenheiro').click());
  expect(navigate).toHaveBeenCalledWith('admin_central',{},{action:'open-users'});
});

const engenheiro={id:'e1',nome:'Bia',role:'engenheiro'};
const abrir=(data={},navigate=vi.fn(),showToast=vi.fn())=>act(async()=>root.render(<WorkflowContext.Provider value={{navigate,intent:null,scopes:{},rememberScope:null,views:null,returnTo:null,goBack:null}}>
  <Comunicacao data={{usuarios:[admin,engenheiro],obras:[],conferencias:[],...data}} currentUser={admin} showToast={showToast}/></WorkflowContext.Provider>));

it('engenheiro sem obra não aparece em dia, e a pendência leva à tela dela',async()=>{
  const navigate=vi.fn();
  await abrir({},navigate);
  expect(container.textContent).toContain('Sem obra vinculada');
  expect(container.textContent).not.toMatch(/Ponto em dia|Diário de obra em dia/);
  await abrir({obras:[{id:'o1',name:'Obra',engineerId:'e1',status:'active'}]},navigate);
  expect(container.textContent).not.toContain('Sem obra vinculada');
  await act(async()=>botao('Diário de obra: abrir pendência').click());
  expect(navigate).toHaveBeenCalledWith('rdo',{obraId:'o1'});
});

it('ranking avisa quando os ajustes não carregam e tenta de novo',async()=>{
  api.listarAjustesRanking.mockResolvedValueOnce({ok:false});
  await abrir();
  await act(async()=>botao('Ranking').click());
  expect(container.querySelector('[data-state="error"]').textContent).toContain('Os ajustes do ranking não carregaram');
  await act(async()=>botao('Tentar de novo').click());
  expect(container.querySelector('[data-state="error"]')).toBeNull();
});

it('remover ajuste diz pessoa, pontos e motivo, e só remove depois do sim',async()=>{
  api.listarAjustesRanking.mockResolvedValue({ok:true,ajustes:[{id:'j1',userId:'e1',pontos:-5,motivo:'Atraso no diário'}]});
  const showToast=vi.fn();
  await abrir({},undefined,showToast);
  await act(async()=>botao('Ranking').click());
  const remover=()=>act(async()=>container.querySelector('[aria-label="Mais ações do ajuste de Bia"]').parentElement.querySelector('button').click());
  confirmar.mockResolvedValueOnce(false);await remover();
  expect(confirmar.mock.calls[0][0]).toMatchObject({title:'Remover o ajuste de Bia?',description:expect.stringContaining('-5 pontos · Atraso no diário')});
  expect(api.removerAjusteRanking).not.toHaveBeenCalled();
  confirmar.mockResolvedValueOnce(true);await remover();
  expect(api.removerAjusteRanking).toHaveBeenCalledWith('j1');
  expect(showToast).toHaveBeenCalledWith('Ajuste removido.');
  api.listarAjustesRanking.mockResolvedValue({ok:true,ajustes:[]});
});

it('Salvar ajuste não grava duas vezes no clique duplo',async()=>{
  let liberar;api.adicionarAjusteRanking.mockImplementation(()=>new Promise(resolve=>{liberar=resolve;}));
  await abrir();
  await act(async()=>botao('Ranking').click());
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Ajustar')).click());
  const dialogo=document.querySelector('[role="dialog"]');
  const preencher=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo),'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
  const salvar=[...dialogo.querySelectorAll('button')].find(b=>b.textContent.includes('Salvar ajuste'));
  // Em branco, o erro aparece nos campos e o foco vai para o primeiro.
  await act(async()=>salvar.click());
  expect(dialogo.querySelector('input').getAttribute('aria-invalid')).toBe('true');
  expect(dialogo.textContent).toContain('Justifique o ajuste.');
  expect(document.activeElement).toBe(dialogo.querySelector('input'));
  await preencher(dialogo.querySelector('input'),'10');await preencher(dialogo.querySelector('textarea'),'Entregou no prazo');
  await act(async()=>{salvar.click();salvar.click();});
  expect(api.adicionarAjusteRanking).toHaveBeenCalledTimes(1);
  expect(salvar.textContent).toContain('Salvando…');
  await act(async()=>liberar({ok:true}));
});

it('o ajuste abre em branco para cada pessoa: o texto de uma não aparece na outra',async()=>{
  await abrir({usuarios:[admin,engenheiro,{id:'e2',nome:'Caio',role:'engenheiro'}]});
  await act(async()=>botao('Ranking').click());
  const ajustar=i=>act(async()=>[...container.querySelectorAll('button')].filter(b=>b.textContent.includes('Ajustar'))[i].click());
  const dialogo=()=>document.querySelector('[role="dialog"]');
  await ajustar(0);
  await act(async()=>{const campo=dialogo().querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(campo,'Atrasou o diário');campo.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>[...dialogo().querySelectorAll('button')].find(b=>b.textContent.trim()==='Cancelar').click());
  await ajustar(1);
  expect(dialogo().querySelector('textarea').value).toBe('');
});

it('o ranking só mostra totais depois que os ajustes chegam',async()=>{
  let responder;api.listarAjustesRanking.mockImplementationOnce(()=>new Promise(resolve=>{responder=resolve;}));
  await abrir();
  await act(async()=>botao('Ranking').click());
  expect(container.textContent).not.toContain('de hoje');
  await act(async()=>responder({ok:true,ajustes:[{id:'j1',userId:'e1',pontos:5,motivo:'Entrega'}]}));
  expect(container.textContent).toContain('+5 pontos de ajuste');
});

// L23 (27/12/2026): o servidor ignora operationId repetido; a tela reenvia o mesmo quando a resposta se perde.
it('ajuste de pontos que perdeu a resposta é reenviado com a mesma operação; o ajuste seguinte é outra',async()=>{
  api.adicionarAjusteRanking.mockReset();api.adicionarAjusteRanking.mockResolvedValueOnce({ok:false,error:'Sem conexão.'}).mockResolvedValue({ok:true});
  await abrir();
  await act(async()=>botao('Ranking').click());
  const lancar=async vezes=>{
    await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Ajustar')).click());
    const dialogo=document.querySelector('[role="dialog"]');
    const preencher=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo),'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
    await preencher(dialogo.querySelector('input'),'10');await preencher(dialogo.querySelector('textarea'),'Entregou no prazo');
    for(let i=0;i<vezes;i++)await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.includes('Salvar ajuste')).click());
  };
  await lancar(2);
  const [primeira,segunda]=api.adicionarAjusteRanking.mock.calls;
  expect(api.adicionarAjusteRanking).toHaveBeenCalledTimes(2);
  expect(primeira[3]).toMatch(/^[a-zA-Z0-9-]{12,80}$/);
  expect(segunda).toEqual(primeira);
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  await lancar(1);
  expect(api.adicionarAjusteRanking.mock.calls[2].slice(0,3)).toEqual(primeira.slice(0,3));
  expect(api.adicionarAjusteRanking.mock.calls[2][3]).not.toBe(primeira[3]);
});

// Revisão da Etapa 2: abrir a janela de novo começa outra operação, mesmo com os mesmos pontos e motivo.
it('depois de uma resposta perdida, fechar e lançar um ajuste idêntico envia outra operação',async()=>{
  api.adicionarAjusteRanking.mockReset();api.adicionarAjusteRanking.mockResolvedValueOnce({ok:false,error:'Sem conexão.'}).mockResolvedValue({ok:true});
  await abrir();
  await act(async()=>botao('Ranking').click());
  const lancar=async()=>{
    await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes('Ajustar')).click());
    const dialogo=document.querySelector('[role="dialog"]');
    const preencher=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo),'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
    await preencher(dialogo.querySelector('input'),'10');await preencher(dialogo.querySelector('textarea'),'Entregou no prazo');
    await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.includes('Salvar ajuste')).click());
    return dialogo;
  };
  const dialogo=await lancar();
  await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.trim()==='Cancelar').click());
  await lancar();
  const [primeira,segunda]=api.adicionarAjusteRanking.mock.calls;
  expect(segunda.slice(0,3)).toEqual(primeira.slice(0,3));
  expect(segunda[3]).not.toBe(primeira[3]);
});
