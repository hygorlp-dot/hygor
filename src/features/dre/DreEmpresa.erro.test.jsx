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
  expect(container.textContent).toMatch(/O servidor não devolveu o demonstrativo de \S+ \d{4}/);
  expect(container.textContent).toContain('confira na Conciliação');
  expect(botao('Tentar novamente')).toBeTruthy();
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
  expect(botao('Tentar novamente')).toBeTruthy();
});

// Crítica de 25/12/2026 (P1 números): mês sem demonstrativo calculado não é erro vermelho.
it('resposta válida sem demonstrativo vira estado vazio neutro que explica a diferença para a DRE obras',async()=>{
  const navigate=vi.fn();
  api.consultarDreEmpresaCanonico.mockResolvedValueOnce({status:200,source:'canonical_ledger'});
  await render(navigate);
  expect(container.querySelector('[role="alert"]')).toBeNull();
  const vazio=container.querySelector('[data-state="empty"]');
  expect(vazio).not.toBeNull();
  expect(vazio.textContent).toMatch(/O servidor não devolveu o demonstrativo de .+/);
  expect(vazio.textContent).not.toContain('ainda não foi calculado');
  expect(vazio.textContent).toContain('DRE obras e o Dashboard podem mostrar valores');
  expect(vazio.textContent).not.toContain('O servidor respondeu, mas');
  expect(vazio.textContent).not.toContain('Nenhuma leitura deste mês');
  const acao=t=>[...vazio.querySelectorAll('button')].find(b=>b.textContent.trim()===t);
  expect(acao('Tentar novamente')).toBeTruthy();
  await act(async()=>acao('Abrir Conciliação').click());
  expect(navigate).toHaveBeenCalledWith('conc',expect.any(Object));
});

it('recusa do servidor (4xx) continua erro e não é tratada como mês sem demonstrativo',async()=>{
  api.consultarDreEmpresaCanonico.mockResolvedValueOnce({status:403,error:'Este perfil não tem acesso à DRE.'});
  await render(vi.fn());
  const erro=container.querySelector('[role="alert"][data-state="error"]');
  expect(erro).not.toBeNull();
  expect(erro.textContent).toContain('recusou a consulta');
  expect(erro.textContent).toContain('Este perfil não tem acesso à DRE.');
  expect(container.querySelector('[data-state="empty"]')).toBeNull();
});

// Revisão de 25/12/2026: só é vazio quando o demonstrativo não veio; demonstrativo quebrado é erro.
for(const [caso,resposta] of [
  ['current vazio',{status:200,source:'canonical_ledger',current:{}}],
  ['ebitda nulo',{status:200,source:'canonical_ledger',current:{faturamentoTotal:1,receitaLiquida:1,ebitda:null,lucroLiquido:1}}],
  ['origem inesperada',{status:200,source:'outra',current:{faturamentoTotal:1,receitaLiquida:1,ebitda:1,lucroLiquido:1},error:'Origem desconhecida'}],
])it(`200 com ${caso} é erro do servidor, não vazio`,async()=>{
  api.consultarDreEmpresaCanonico.mockResolvedValueOnce(resposta);
  await render(vi.fn());
  const erro=container.querySelector('[role="alert"][data-state="error"]');
  expect(erro).not.toBeNull();
  expect(erro.textContent).toContain('O servidor respondeu com erro');
  if(resposta.error)expect(erro.textContent).toContain(resposta.error);
  expect(container.querySelector('[data-state="empty"]')).toBeNull();
});

it('mês que já teve leitura válida e volta sem demonstrativo é erro, não vazio',async()=>{
  api.consultarDreEmpresaCanonico.mockResolvedValueOnce({status:200,source:'canonical_ledger',current:{faturamentoTotal:1000,receitaLiquida:900,ebitda:100,lucroLiquido:50}});
  await render(vi.fn());
  api.consultarDreEmpresaCanonico.mockResolvedValueOnce({status:200,source:'canonical_ledger'});
  await render(vi.fn(),{...data});
  expect(container.querySelector('[role="alert"][data-state="error"]')).not.toBeNull();
  expect(container.querySelector('[data-state="empty"]')).toBeNull();
});
