import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async original=>({
  ...(await original()),
  buscarResumoDiario:vi.fn(async()=>({ok:true,noticias:[]})),
  consultarCustoAcumuladoObras:vi.fn(async()=>({ok:true,obras:[]})),
}));

const {Dashboard,DashboardEngenheiro}=await import('./Dashboard.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data=()=>({
  obras:[{id:'o1',name:'Obra Aurora',status:'andamento',contractValue:100000}],
  employees:[],pedidos:[],medicoes:[],movEstoque:[],attendance:{},outrasDesp:[],despesasEmpresa:[],config:{},
});

it('o painel inicial do administrador abre sem gravar nada',async()=>{
  const update=vi.fn();
  await act(async()=>root.render(<Dashboard data={data()} update={update} showToast={vi.fn()} onTab={vi.fn()} onAbrirObra={vi.fn()} ultimaSync={null} currentUser={{id:'a',nome:'Admin',role:'admin'}} onBuscar={vi.fn()} onAtualizar={vi.fn()}/>));
  expect(container.textContent.length).toBeGreaterThan(0);
  expect(update).not.toHaveBeenCalled();
});

it('o engenheiro restrito a uma obra só filtra as conferências por ela, sem gravar nada',async()=>{
  const update=vi.fn();
  const base={...data(),obras:[...data().obras,{id:'o2',name:'Obra Boreal',status:'andamento'}]};
  await act(async()=>root.render(<DashboardEngenheiro data={base} update={update} showToast={vi.fn()} onTab={vi.fn()} currentUser={{id:'e',nome:'Eng',role:'engenheiro',obraId:'o1'}} ultimaSync={null}/>));
  const opcoes=[...container.querySelectorAll('option')].map(o=>o.textContent);
  expect(opcoes).toContain('Obra Aurora');
  expect(opcoes).not.toContain('Obra Boreal');
  expect(update).not.toHaveBeenCalled();
});

it('mostra as 5 pendências mais graves e abre o resto em Ver todas; a falha do resumo diário tem nova tentativa',async()=>{
  const {buscarResumoDiario}=await import('../../api');
  vi.mocked(buscarResumoDiario).mockResolvedValueOnce({ok:false});
  const base={...data(),employees:[{id:'e1',active:true}],transacoes:[{id:'t',status:'pendente'}],solicitacoesCompra:[{id:'s',status:'enviada',obraId:'o1'}],pedidos:[{id:'p',status:'enviado',obraId:'o1'}],
    comercial:{leads:[{id:'l',etapa:'novo'}],atividades:[{id:'at',status:'aberta'}]}};
  await act(async()=>root.render(<Dashboard data={base} update={vi.fn()} showToast={vi.fn()} onTab={vi.fn()} onAbrirObra={vi.fn()} ultimaSync={null} currentUser={{id:'a',nome:'Admin',role:'admin'}} onBuscar={vi.fn()} onAtualizar={vi.fn()}/>));
  const visiveis=()=>container.querySelectorAll('.dashboard-pendencias__item:not([hidden])').length;
  const botao=trecho=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes(trecho));
  const total=container.querySelectorAll('.dashboard-pendencias__item').length;
  expect(total).toBeGreaterThan(5);expect(visiveis()).toBe(5);
  await act(async()=>botao(`Ver todas (${total})`).click());
  expect(visiveis()).toBe(total);
  expect(container.textContent).toContain('1 oportunidade precisa de data');
  expect(container.textContent).not.toMatch(/\b0 (títulos|com recebimento|sem lotação)/);
  expect(container.textContent).toContain('Clima, notícias e índices não carregaram');
  await act(async()=>botao('Tentar de novo').click());
  expect(container.textContent).not.toContain('Clima, notícias e índices não carregaram');
});

it('Operação em campo fica recolhida com o resumo de hoje, e os leads mostram etapa e quantidade',async()=>{
  const onTab=vi.fn(),base={...data(),rdos:[],comercial:{leads:[{id:'l1',etapa:'novo'},{id:'l2',etapa:'novo'},{id:'l3',etapa:'proposta'}]}};
  await act(async()=>root.render(<Dashboard data={base} update={vi.fn()} showToast={vi.fn()} onTab={onTab} onAbrirObra={vi.fn()} ultimaSync={null} currentUser={{id:'a',nome:'Admin',role:'admin'}} onBuscar={vi.fn()} onAtualizar={vi.fn()}/>));
  const operacao=container.querySelector('.dashboard-daily');
  expect(operacao.open).toBe(false);
  expect(operacao.querySelector('summary').textContent).toContain('Hoje: 0 presenças · 0 faltas · 0 de 1 diário concluído');
  await act(async()=>[...operacao.querySelectorAll('button')].find(b=>b.textContent==='Abrir Diário de obra').click());
  expect(onTab).toHaveBeenCalledWith('rdo');
  expect(container.textContent).toContain('Leads por etapa: Novo 2 · Qualificado 0 · Proposta 1 · Negociação 0');
});
