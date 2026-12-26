// VG-5 (crítica de 24/12/2026): quando o demonstrativo do mês não chega, o aviso diz a
// causa em palavras simples, o que fazer, oferece a Conciliação e mostra a última leitura boa.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async importOriginal=>({...await importOriginal(),consultarDreEmpresaCanonico:vi.fn()}));
const api=await import('../../api');
const {DREEmpresa}=await import('./DreEmpresa.jsx');
const {WorkflowContext}=await import('../workflow/WorkflowNavigation.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data={obras:[],employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
const user={id:'a',nome:'Admin',role:'admin'};
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const render=(navigate,dados=data)=>act(async()=>root.render(<WorkflowContext.Provider value={{navigate,intent:null,scopes:{},rememberScope:null,views:null,returnTo:null,goBack:null}}>
  <DREEmpresa data={dados} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/></WorkflowContext.Provider>));

it('o erro do DRE mensal explica a causa, leva à Conciliação e mostra a última leitura boa',async()=>{
  const navigate=vi.fn();
  api.consultarDreEmpresaCanonico.mockResolvedValueOnce({status:200,source:'canonical_ledger',current:{faturamentoTotal:1000,receitaLiquida:900,ebitda:100,lucroLiquido:50}});
  await render(navigate);
  expect(container.querySelector('[data-state="error"]')).toBeNull();
  // Dados novos disparam nova leitura do mesmo mês, que agora falha.
  api.consultarDreEmpresaCanonico.mockResolvedValueOnce({status:500,error:''});
  await render(navigate,{...data});
  const erro=container.querySelector('[role="alert"][data-state="error"]');
  expect(erro).not.toBeNull();
  const texto=erro.textContent;
  expect(texto).toMatch(/Não foi possível montar o DRE de/);
  // Erro do servidor não sugere causa de lançamento (V-08).
  expect(texto).toContain('O servidor respondeu com erro');
  expect(texto).not.toContain('Conciliação está em dia');
  expect(texto).not.toContain('razão');
  expect(texto).toMatch(/Última leitura deste mês com sucesso: hoje às \d{2}:\d{2}\./);
  const acao=texto=>[...erro.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
  expect(acao('Tentar novamente')).toBeTruthy();
  await act(async()=>acao('Abrir Conciliação').click());
  expect(navigate).toHaveBeenCalledWith('conc',expect.objectContaining({year:expect.any(Number),month:expect.any(Number)}));
});

it('sem resposta do servidor, o aviso pede para conferir a internet e não inventa horário',async()=>{
  api.consultarDreEmpresaCanonico.mockRejectedValueOnce(new Error('rede'));
  await render(vi.fn());
  const erro=container.querySelector('[role="alert"][data-state="error"]');
  expect(erro.textContent).toContain('O servidor não respondeu');
  expect(erro.textContent).toContain('Nenhuma leitura deste mês deu certo nesta sessão.');
});

it('mês sem demonstrativo é um vazio, não um erro, e aponta o que conferir',async()=>{
  api.consultarDreEmpresaCanonico.mockResolvedValueOnce({status:200,source:'sincronizacao_pendente'});
  await render(vi.fn());
  expect(container.querySelector('[data-state="error"]')).toBeNull();
  expect(container.textContent).toMatch(/Sem demonstrativo em \S+ \d{4}/);
  expect(container.textContent).toContain('Conciliação está em dia');
  expect(botao('Conferir de novo')).toBeTruthy();
});

it('mês que ainda não começou diz isso e leva ao mês atual; o título vem antes da escolha da visão',async()=>{
  api.consultarDreEmpresaCanonico.mockResolvedValue({status:200,source:'sincronizacao_pendente'});
  await render(vi.fn());
  const titulo=container.querySelector('h1'),visao=container.querySelector('[aria-label="Visão do DRE"]');
  expect(titulo.compareDocumentPosition(visao)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(botao('Ver o mês anterior')).toBeTruthy();
  await act(async()=>botao('Próximo mês').click());
  expect(container.textContent).toContain('Este mês ainda não começou');
  await act(async()=>botao('Ir para o mês atual').click());
  expect(botao('Conferir de novo')).toBeTruthy();
});
