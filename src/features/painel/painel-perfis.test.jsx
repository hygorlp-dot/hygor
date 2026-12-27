// V-02 e V-09: Dashboard e Modo TV com perfil restrito a uma obra, com perfil sem obras
// nem DRE e com obra pausada. As duas telas mostram só o que o perfil pode e os mesmos números.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async original=>({
  ...(await original()),
  buscarResumoDiario:vi.fn(async()=>({ok:true,noticias:[]})),
  consultarCustoAcumuladoObras:vi.fn(async()=>({ok:true,obras:{}})),
}));
const api=await import('../../api');
const {Dashboard}=await import('../dashboard/Dashboard.jsx');
const {PainelTV}=await import('./PainelTV.jsx');
const {allowedTabsForUser}=await import('../../domains/administracao/abas-acesso.js');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{vi.mocked(api.consultarCustoAcumuladoObras).mockClear();container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const dados=obras=>({
  usuarios:[],obras,
  employees:obras.map(o=>({id:`e-${o.id}`,name:`Pessoa ${o.name}`,obraId:o.id,status:'active'})),
  transacoes:[{id:'t1',status:'pendente',valor:-10}],comercial:{leads:[]},
  attendance:{},config:{},pedidos:[],medicoes:[],movEstoque:[],outrasDesp:[],despesasEmpresa:[],
});
const renderDashboard=async(data,user)=>{
  await act(async()=>root.render(<Dashboard data={data} update={vi.fn()} showToast={vi.fn()} onTab={vi.fn()} onAbrirObra={vi.fn()} ultimaSync={null} currentUser={user} onBuscar={vi.fn()} onAtualizar={vi.fn()}/>));
  await act(async()=>{await Promise.resolve();});
};
const renderTV=async(data,user)=>{
  await act(async()=>root.render(<PainelTV data={data} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={allowedTabsForUser(user)} currentUser={user}/>));
  await act(async()=>{await Promise.resolve();});
};
const tv=rotulo=>{const cel=[...container.querySelectorAll('.arcd-tv-summary > div')].find(el=>el.firstChild?.textContent===rotulo);return cel?Number(cel.children[1].textContent):NaN;};
const placar=()=>Object.fromEntries([...container.querySelectorAll('.gav-placar__item')].map(b=>[b.className.match(/is-(\w+)/)[1],Number(b.querySelector('b').textContent)]));
const kpi=rotulo=>[...container.querySelectorAll('.dashboard-kpi')].find(el=>el.querySelector('.dashboard-kpi__label')?.textContent===rotulo);
const pendencias=()=>Number((container.querySelector('[data-testid="pendencias-resumo"]').textContent.match(/^(\d+)/)||[0,0])[1]);

it('perfil restrito a uma obra: placar, TV e pendências só falam dessa obra',async()=>{
  const data=dados([{id:'o1',name:'Obra Aurora',status:'active'},{id:'o2',name:'Obra Boreal',status:'active'}]);
  const user={id:'u',nome:'Restrito',role:'admin',obraId:'o1'};
  await renderDashboard(data,user);
  const p=placar();
  expect(p.ok+p.atencao+p.critico).toBe(1);
  expect(container.querySelector('.gav')?.textContent||'').not.toContain('Obra Boreal');
  const totalDashboard=pendencias();
  await renderTV(data,user);
  expect(tv('Obras em operação')).toBe(1);
  expect(tv('Obras em atenção')).toBe(p.atencao+p.critico);
  expect(tv('Pendências de hoje')).toBe(totalDashboard);
  expect(container.querySelector('.arcd-tv-grid').textContent).toContain('Obra Aurora');
  expect(container.querySelector('.arcd-tv-grid').textContent).not.toContain('Obra Boreal');
});

it('perfil sem obras nem DRE: sem placar, sem busca de custo e sem pendências de outras áreas',async()=>{
  const data=dados([{id:'o1',name:'Obra Aurora',status:'active'}]);
  const user={id:'v',nome:'Visualizador',role:'visualizador'};
  await renderDashboard(data,user);
  expect(container.querySelector('.gav-placar__item')).toBeNull();
  expect(kpi('Obras ativas')).toBeUndefined();
  expect(pendencias()).toBe(0);
  expect(container.textContent).not.toContain('Movimentos sem conciliação');
  await renderTV(data,user);
  expect(tv('Pendências de hoje')).toBe(0);
  expect(api.consultarCustoAcumuladoObras).not.toHaveBeenCalled();
});

it('obra pausada fica no placar, mas não conta em Obras ativas nem em Obras em operação',async()=>{
  const data=dados([{id:'o1',name:'Obra Aurora',status:'active'},{id:'o3',name:'Obra Parada',status:'paused'}]);
  const user={id:'a',nome:'Admin',role:'admin'};
  await renderDashboard(data,user);
  const p=placar();
  expect(p.ok+p.atencao+p.critico).toBe(2);
  expect(Number(kpi('Obras ativas').querySelector('.dashboard-kpi__value').textContent)).toBe(1);
  await renderTV(data,user);
  expect(tv('Obras em operação')).toBe(1);
  expect(container.querySelector('.arcd-tv-summary').textContent).toContain('1 pausada fora da conta');
});

// L12 (26/12/2026): a obra pausada não entra em "Diário de obra do dia" nem na meta de diários.
it('obra pausada não conta como diário pendente no Dashboard nem no Modo TV',async()=>{
  const data={...dados([{id:'o1',name:'Obra Aurora',status:'active'},{id:'o3',name:'Obra Parada',status:'paused'}]),rdos:[]};
  const user={id:'a',nome:'Admin',role:'admin'};
  await renderDashboard(data,user);
  const diario=[...container.querySelectorAll('.dashboard-pendencias__item')].find(el=>el.textContent.includes('Diário de obra do dia'));
  expect(diario.textContent).toContain('1 obra sem diário concluído');
  expect(container.textContent).toContain('0 de 1 diário concluído');
  await renderTV(data,user);
  const cartoes=Object.fromEntries([...container.querySelectorAll('.desktop-tv-work')].map(el=>[el.querySelector('h2').textContent,el.textContent]));
  expect(cartoes['Obra Aurora']).toContain('Diário de obraPendente');
  expect(cartoes['Obra Parada']).toContain('Diário de obraNão esperado (pausada)');
});
