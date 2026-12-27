// Modo TV: "pessoas na equipe" e "sem ponto no último dia útil" saem da mesma lotação
// (cadastro + transferências), como no Placar das obras (crítica de 26/12/2026).
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async original=>({
  ...(await original()),
  buscarResumoDiario:vi.fn(async()=>({ok:true,noticias:[]})),
  consultarCustoAcumuladoObras:vi.fn(async()=>({ok:true,obras:{}})),
}));

const {PainelTV}=await import('./PainelTV.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const admin={id:'qa-admin',nome:'Administrador QA',role:'admin',active:true};
const dados=employees=>({
  usuarios:[admin],obras:[{id:'obra-qa',name:'Residencial Alameda',status:'active'}],employees,
  attendance:{},attendanceLocks:{},config:{},pedidos:[],medicoes:[],movEstoque:[],outrasDesp:[],despesasEmpresa:[],
});
const renderTV=async data=>{
  await act(async()=>root.render(<PainelTV data={data} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={['home','obras','ponto','ponto_geral','rdo','dre','dre_emp','tv','equipe']} currentUser={admin}/>));
  await act(async()=>{await Promise.resolve();});
};
const cartao=()=>container.querySelector('.desktop-tv-work').textContent.replace(/\s+/g,' ');

it('pessoa lotada pelo cadastro (obraId) conta na equipe e na falta de ponto do mesmo cartão',async()=>{
  await renderTV(dados([{id:'e1',name:'Funcionário Exemplo',obraId:'obra-qa',status:'active'}]));
  const texto=cartao();
  expect(texto).toContain('1 pessoa sem ponto no último dia útil');
  expect(texto).toContain('1 pessoa na equipe');
  expect(texto).not.toContain('0 pessoas na equipe');
});

it('pessoa de outra obra não entra na equipe deste cartão',async()=>{
  await renderTV(dados([{id:'e2',name:'Outro',obra:'outra-obra',status:'active'}]));
  expect(cartao()).toContain('0 pessoas na equipe');
});

it('desvinculado legado (só a última obra guardada) não entra na equipe nem na falta de ponto',async()=>{
  await renderTV(dados([{id:'e3',name:'Desvinculado',obra:'',lastObra:'obra-qa',status:'active'}]));
  const texto=cartao();
  expect(texto).toContain('0 pessoas na equipe');
  expect(texto).not.toContain('sem ponto no último dia útil');
});

it('MEI e admissão futura ficam fora da equipe, como no Placar',async()=>{
  await renderTV(dados([
    {id:'e4',name:'Prestador MEI',obra:'obra-qa',status:'active',remunerationMode:'mei',startDate:'2020-01-01'},
    {id:'e5',name:'Admissão futura',obra:'obra-qa',status:'active',startDate:'2999-01-01'},
    {id:'e6',name:'Pedreiro',obra:'obra-qa',status:'active'},
  ]));
  const texto=cartao();
  expect(texto).toContain('1 pessoa na equipe');
  expect(texto).toContain('1 pessoa sem ponto no último dia útil');
});

it('obra só com MEI e sem diário continua cobrando o diário, com 0 pessoas na equipe',async()=>{
  await renderTV(dados([{id:'e7',name:'Prestador MEI',obra:'obra-qa',status:'active',remunerationMode:'mei',startDate:'2020-01-01'}]));
  const texto=cartao();
  expect(texto).toContain('0 pessoas na equipe');
  expect(texto).toMatch(/Diário de obra\s*Pendente/);
});


it('o cabeçalho diz o escopo do painel: obras ativas da empresa ou o acesso de quem é vinculado a uma obra',async()=>{
  await renderTV(dados([]));
  const nota=container.querySelector('.arcd-tv-header #tv-escopo');
  expect(nota.textContent).toBe('Escopo: Empresa · obras ativas');
  expect(container.querySelector('[aria-label="Resumo do panorama"]').getAttribute('aria-describedby')).toBe('tv-escopo');
  await act(async()=>root.render(<PainelTV data={dados([])} ultimaSync={null} onAtualizar={()=>{}} allowedTabs={['home','tv']} currentUser={{...admin,obraId:'obra-qa'}}/>));
  expect(container.querySelector('#tv-escopo').textContent).toBe('Escopo: Seu acesso · obra Residencial Alameda');
});
