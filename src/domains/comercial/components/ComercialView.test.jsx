import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeAll,expect,it,vi} from 'vitest';

const xlsx=vi.hoisted(()=>({rows:null,abas:[]}));
vi.mock('../../../legacy/files.js',async original=>({...(await original()),carregarXLSX:async()=>{},XLSX:{utils:{json_to_sheet:rows=>{xlsx.rows??=rows;return {};},book_new:()=>({}),book_append_sheet:(_wb,_ws,nome)=>{xlsx.abas.push(nome);}},writeFile:async()=>{}}}));
vi.mock('../../../hooks/useBreakpoint',()=>({useBreakpoint:()=>({isMobile:false,cols:()=>'1fr',formGrid:()=>'1fr'})}));
import Comercial from './ComercialView.jsx';
import {WorkflowContext} from '../../../features/workflow/WorkflowNavigation.jsx';
import {RealEstateCommercial} from '../RealEstateCommercial.jsx';

beforeAll(()=>{window.matchMedia??=()=>({matches:true,addEventListener(){},removeEventListener(){}});});
let host,root;
afterEach(()=>{act(()=>root?.unmount());host?.remove();root=null;xlsx.rows=null;xlsx.abas=[];});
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
 expect(xlsx.abas).toEqual(['Comercial','Origens','Fases do funil']);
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

// Uma tela só, com as preferências da sessão guardadas entre as abas, como no app.
const sessao=(onTab,dados=data)=>{const views=new Map();return v=><WorkflowContext.Provider value={{navigate:null,views,intent:null}}><Comercial data={dados} update={vi.fn()} dispatchCommand={vi.fn()} showToast={vi.fn()} currentUser={admin} view={v} onTab={onTab} allowedTabs={['com_real_estate']}/></WorkflowContext.Provider>;};
const botao=(el,texto)=>[...el.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const nomes=el=>[...el.querySelectorAll('.commercial-lead-row__main>b')].map(b=>b.textContent);

it('relatórios: a origem abre os leads dela e Limpar filtros fica ao lado da contagem',()=>{
 const onTab=vi.fn(),tela=sessao(onTab),el=render(tela('com_management'));
 act(()=>el.querySelector('button[aria-label="Ver leads da origem Site"]').click());
 expect(onTab).toHaveBeenCalledWith('com_leads');
 act(()=>root.render(tela('com_relationships')));
 expect(nomes(el)).toEqual(['Maria','Pedro']);
 act(()=>botao(el,'Limpar filtros').click());
 expect(nomes(el)).toHaveLength(3);
 expect(botao(el,'Limpar filtros')).toBeUndefined();
});

it('relatórios: período sem dados oferece Ver todo o histórico',()=>{
 const vazio={...data,comercial:{leads:[{...data.comercial.leads[1]}],vendas:[]}};
 const el=render(sessao(vi.fn(),vazio)('com_management'));
 change([...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Todo o histórico')),`mes:${mes}`);
 expect(el.textContent).toContain('Nenhum lead cadastrado no período');
 act(()=>botao(el,'Ver todo o histórico').click());
 expect(el.querySelector('button[aria-label="Ver leads de Ana"]')).not.toBeNull();
});

it('relatórios: o atalho dos imóveis abre a área de relatórios, não a visão geral',async()=>{
 const tela=sessao(vi.fn()),el=render(tela('com_management'));
 act(()=>[...el.querySelectorAll('button')].find(b=>b.textContent.includes('Relatórios dos imóveis')).click());
 await act(async()=>root.render(tela('com_real_estate')));
 expect(el.querySelector('nav [aria-current="page"], [aria-current="page"]').textContent).toContain('Relatórios');
});

it('metas: mês por extenso, equipe quando não há vendedor e situação da comissão em português',()=>{
 const el=render(sessao(vi.fn(),{...data,comercial:{...data.comercial,metas:[{id:'m',periodo:'2020-02',responsavelId:'',receita:3000}],comissoes:[{id:'c',responsavelId:'u',base:1000,percentual:1.5,valor:15,status:'prevista'}]}})('com_metas'));
 expect(el.textContent).toContain('fevereiro de 2020 · Equipe');
 expect(el.textContent).toContain('33,3%');
 expect(el.textContent).toContain('1,5% · Prevista');
 expect(el.querySelector('button[aria-label="Editar meta de fevereiro de 2020 · Equipe"]')).not.toBeNull();
});

it('clientes: a busca acha por documento com ou sem pontuação e oferece limpar',()=>{
 const clientes=[{id:'a',nome:'Construtora Sol',tipoPessoa:'PJ',documento:'11222333000181'},{id:'b',nome:'José Lima',tipoPessoa:'PF',documento:''}];
 const el=render(sessao(vi.fn(),{...data,comercial:{...data.comercial,clientes}})('com_clientes'));
 const buscar=texto=>act(()=>{const campo=el.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,texto);campo.dispatchEvent(new Event('input',{bubbles:true}));});
 const cartoes=()=>[...el.querySelectorAll('.commercial-proposal b')].map(b=>b.textContent);
 buscar('11.222.333');expect(cartoes()).toEqual(['Construtora Sol']);
 buscar('jose');expect(cartoes()).toEqual(['José Lima']);
 buscar('nada disso');expect(cartoes()).toEqual([]);
 act(()=>botao(el,'Limpar busca').click());
 expect(cartoes()).toHaveLength(2);
});

it('painel: a fase abre o Pipeline só com ela, e Limpar filtros traz as demais',()=>{
 const onTab=vi.fn(),tela=sessao(onTab),el=render(tela('com_workspace'));
 act(()=>el.querySelector('button[aria-label^="Abrir a fase Proposta no Pipeline"]').click());
 expect(onTab).toHaveBeenCalledWith('com_funil');
 act(()=>root.render(tela('com_pipeline')));
 expect([...el.querySelectorAll('.pipeline-board h2')].map(h=>h.textContent)).toEqual(['Proposta']);
 const fase=[...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Todas as fases'));
 change(fase,'reuniao');
 expect(el.textContent).toContain('Nenhuma oportunidade com estes filtros');
 act(()=>botao(el,'Limpar filtros').click());
 expect(el.querySelectorAll('.pipeline-board__card')).toHaveLength(3);
});

it('conversão usa a safra: no mês com vendas de leads antigos fica em 0,0% com a base, nunca acima de 100%',()=>{
 const safra={...data,comercial:{leads:[
  {id:'a',nome:'Antigo A',etapa:'transferido',status:'ativo',responsavelId:'u',createdAt:'2020-01-05',historico:[]},
  {id:'b',nome:'Antigo B',etapa:'transferido',status:'ativo',responsavelId:'u',createdAt:'2020-01-06',historico:[]},
  {id:'c',nome:'Novo C',etapa:'novo',status:'ativo',responsavelId:'u',createdAt:`${mes}-01`,historico:[]},
 ],vendas:[{id:'v1',leadId:'a',responsavelId:'u',valor:1000,fechadaEm:`${mes}-01`},{id:'v2',leadId:'b',responsavelId:'u',valor:1000,fechadaEm:`${mes}-01`}]}};
 const tela=v=><Comercial data={safra} update={vi.fn()} dispatchCommand={vi.fn()} showToast={vi.fn()} currentUser={admin} view={v} onTab={vi.fn()}/>;
 let el=render(tela('com_management'));
 const periodo=[...el.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value===`mes:${mes}`));
 change(periodo,`mes:${mes}`);
 const linha=el.querySelector('table[aria-label^="Desempenho por vendedor"] tbody tr');
 expect([...linha.querySelectorAll('td')].map(td=>td.textContent.replace(/\s/g,' '))).toEqual(['1','2','R$ 2.000,00','0,0% · 0 de 1']);
 expect(el.textContent).not.toContain('acima de 100%');
 act(()=>root.unmount());host.remove();
 el=render(tela('com_workspace'));
 const kpi=[...el.querySelectorAll('.mrc-kpi-strip__item')].find(k=>k.textContent.includes('Conversão geral'));
 expect(kpi.textContent).toContain('66,7%');
 expect(kpi.textContent).toContain('2 de 3 leads · todo o histórico');
});
