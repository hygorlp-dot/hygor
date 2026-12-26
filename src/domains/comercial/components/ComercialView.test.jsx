import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeAll,expect,it,vi} from 'vitest';

const xlsx=vi.hoisted(()=>({rows:null}));
vi.mock('../../../legacy/files.js',async original=>({...(await original()),carregarXLSX:async()=>{},XLSX:{utils:{json_to_sheet:rows=>{xlsx.rows=rows;return {};},book_new:()=>({}),book_append_sheet:()=>{}},writeFile:async()=>{}}}));
vi.mock('../../../hooks/useBreakpoint',()=>({useBreakpoint:()=>({isMobile:false,cols:()=>'1fr',formGrid:()=>'1fr'})}));
import Comercial from './ComercialView.jsx';
import {WorkflowContext} from '../../../features/workflow/WorkflowNavigation.jsx';
import {RealEstateCommercial} from '../RealEstateCommercial.jsx';

beforeAll(()=>{window.matchMedia??=()=>({matches:true,addEventListener(){},removeEventListener(){}});});
let host,root;
afterEach(()=>{act(()=>root?.unmount());host?.remove();root=null;xlsx.rows=null;});
const admin={id:'u',nome:'Ana',email:'a@x.test',role:'admin',active:true};
const mes=new Date().toISOString().slice(0,7);
const data={usuarios:[admin],obras:[],comercial:{
 leads:[
  {id:'l1',nome:'Maria',etapa:'novo',status:'ativo',responsavelId:'u',temperatura:'quente',origem:'Site',createdAt:`${mes}-02`,historico:[]},
  {id:'l2',nome:'João',etapa:'proposta_enviada',status:'ativo',responsavelId:'u',temperatura:'frio',origem:'Indicação',createdAt:'2020-01-05',historico:[]},
  {id:'l3',nome:'Pedro',etapa:'transferido',status:'ativo',responsavelId:'u',temperatura:'morno',origem:'Site',createdAt:'2020-01-05',historico:[]},
 ],
 vendas:[{id:'v1',leadId:'l2',responsavelId:'u',valor:1000,fechadaEm:'2020-02-01'}],
}};
const render=(ui)=>{host=document.createElement('div');document.body.append(host);root=createRoot(host);act(()=>root.render(ui));return host;};
const view=(v,user=admin)=><Comercial data={data} update={vi.fn(async()=>({ok:true}))} dispatchCommand={vi.fn()} showToast={vi.fn()} currentUser={user} view={v} onTab={vi.fn()}/>;
const change=(el,value)=>act(()=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));});

it('painel: cada fase lista as etapas de gruposDoPipeline e não conta etapas fora do painel',()=>{
 const el=render(view('com_workspace'));
 expect(el.querySelector('h1').textContent).toBe('Comercial da empresa');
 const fases=[...el.querySelectorAll('.commercial-pipeline>button')];
 expect(fases.map(b=>b.querySelector('span').textContent)).toEqual(['Captura','Qualificação','Reunião','Proposta','Contrato','Cliente']);
 expect(fases[0].querySelector('.commercial-pipeline__stages').textContent).toBe('Novo lead (1)');
 expect(fases[5].querySelector('strong').textContent).toBe('0');
 expect(fases[5].querySelector('.commercial-pipeline__stages').textContent).toBe('');
 expect(el.textContent).toMatch(/vendas e meta de [a-zç]+ de \d{4}/);
});

it('relacionamentos: filtros por etapa e temperatura e vazio com Limpar filtros',()=>{
 const el=render(view('com_relationships'));
 expect(el.querySelector('h1').textContent).toBe('Relacionamentos');
 const selects=[...el.querySelectorAll('select')];
 const etapa=selects.find(s=>[...s.options].some(o=>o.textContent==='Todas as etapas'));
 const temperatura=selects.find(s=>[...s.options].some(o=>o.textContent==='Todas as temperaturas'));
 change(etapa,'proposta_enviada');
 expect([...el.querySelectorAll('.commercial-lead-row__main>b')].map(b=>b.textContent)).toEqual(['João']);
 expect(el.textContent).toContain('Probabilidade 0%');
 change(temperatura,'quente');
 expect(el.textContent).toContain('Nenhum lead neste filtro');
 act(()=>[...el.querySelectorAll('button')].find(b=>b.textContent==='Limpar filtros').click());
 expect(el.querySelectorAll('.commercial-lead-row').length).toBe(3);
});

it('painel e Relacionamentos contam igual quem está sem próxima ação',()=>{
 const onTab=vi.fn(),views=new Map();
 const tela=v=><WorkflowContext.Provider value={{navigate:null,views,intent:null}}><Comercial data={data} update={vi.fn()} dispatchCommand={vi.fn()} showToast={vi.fn()} currentUser={admin} view={v} onTab={onTab}/></WorkflowContext.Provider>;
 const el=render(tela('com_workspace'));
 const atalho=[...el.querySelectorAll('button')].find(b=>b.textContent.includes('Sem próxima ação'));
 expect(atalho.querySelector('b').textContent).toBe('2');
 act(()=>atalho.click());
 expect(onTab).toHaveBeenCalledWith('com_leads');
 act(()=>root.render(tela('com_relationships')));
 expect([...el.querySelectorAll('.commercial-lead-row__main>b')].map(b=>b.textContent)).toEqual(['Maria','João']);
});

it('relatórios: o nome do vendedor abre os leads dele',()=>{
 const onTab=vi.fn();
 const el=render(<Comercial data={data} update={vi.fn()} dispatchCommand={vi.fn()} showToast={vi.fn()} currentUser={admin} view="com_management" onTab={onTab}/>);
 act(()=>el.querySelector('button[aria-label="Ver leads de Ana"]').click());
 expect(onTab).toHaveBeenCalledWith('com_leads');
});

it('relatórios: o período muda as tabelas e a exportação',async()=>{
 const el=render(view('com_management'));
 const periodo=[...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Todo o histórico'));
 expect(periodo.value).toBe('tudo');
 expect(el.querySelector('table[aria-label="Desempenho por vendedor · todo o histórico"]')).not.toBeNull();
 change(periodo,`mes:${mes}`);
 const tabela=el.querySelector('table[aria-label^="Desempenho por vendedor · "]');
 expect(tabela.getAttribute('aria-label')).not.toContain('todo o histórico');
 expect(tabela.querySelector('tbody tr').textContent).toContain('Ana');
 expect(tabela.querySelectorAll('tbody td')[0].textContent).toBe('1');
 await act(async()=>[...el.querySelectorAll('button')].find(b=>b.textContent==='Exportar Excel').click());
 expect(xlsx.rows[0]).toMatchObject({Vendedor:'Ana',Leads:1,Vendas:0});
 expect(xlsx.rows[0].Período).not.toBe('todo o histórico');
});

it('atalho para outra tela some para perfil sem acesso a ela (M4)',()=>{
 const comercial={empreendimentos:[],unidadesImobiliarias:[],imoveisAvulsos:[],corretores:[],reservasImobiliarias:[],vendasImobiliarias:[],visitasImobiliarias:[],leads:[]};
 const props={commercial:comercial,appData:{obras:[],usuarios:[]},onSave:vi.fn(),onLegacyNavigate:vi.fn(),currentUser:{id:'c',nome:'C',role:'comercial'}};
 // A lista de abas vem do app, já filtrada pelo perfil no LegacyApp.
 let el=render(<RealEstateCommercial {...props} section="brokers" allowedTabs={['com_real_estate']}/>);
 expect(el.textContent).not.toContain('Abrir Parceiros de obra');
 act(()=>root.render(<RealEstateCommercial {...props} section="brokers" allowedTabs={['com_real_estate','com_parceiros']}/>));
 expect(el.textContent).toContain('Abrir Parceiros de obra');
 act(()=>root.render(<RealEstateCommercial {...props} section="reports" allowedTabs={['com_real_estate']}/>));
 expect(el.textContent).not.toContain('Abrir relatórios da equipe');
});

it('no painel, tocar no ícone da definição abre a dica sem navegar (R3)',()=>{
 const onTab=vi.fn();
 const el=render(<Comercial data={data} update={vi.fn()} dispatchCommand={vi.fn()} showToast={vi.fn()} currentUser={admin} view="com_workspace" onTab={onTab}/>);
 const hint=el.querySelector('button[aria-label="O que é receita?"]');
 expect(hint.closest('.mrc-kpi__action')).toBeNull();
 act(()=>hint.click());
 expect(onTab).not.toHaveBeenCalled();
 const tip=document.getElementById(hint.getAttribute('aria-describedby'));
 expect(tip.dataset.state).toBe('open');
 expect(tip.textContent).toContain('Receita: soma dos valores das vendas');
});
