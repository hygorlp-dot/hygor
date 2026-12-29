import {afterEach,beforeEach,expect,it} from 'vitest';
import {act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {WorkContextStamp} from './WorkContextStamp.jsx';
import {setWorkContextObra,useSyncedWorkObra,useWorkContextScreen,workContextObraId} from './work-context.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const obras=[{id:'a',name:'Alameda'},{id:'b',name:'Horizonte'}];
let container,root;
beforeEach(()=>{setWorkContextObra('');container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();setWorkContextObra('');});

function Tela({inicial='a',allValue=null,fixed='',fixedShows}){
  const [obraId,setObraId]=useState(inicial);
  useSyncedWorkObra(obraId,setObraId,{allowedIds:['a','b'],allValue,fixed,fixedShows});
  return <output data-testid="tela">{obraId}</output>;
}
function DetalheDaObra({children}){useWorkContextScreen({mode:'locked',obraId:'b',allowAll:false});return children;}
const topo=()=>container.querySelector('[data-testid="work-context-stamp"]');
const select=()=>topo()?.querySelector('select');
const opcoes=()=>[...select().options].map(o=>o.textContent);

it('sem tela que siga o carimbo, o topo não aparece',()=>{
  act(()=>root.render(<WorkContextStamp obras={obras}/>));
  expect(topo()).toBeNull();
});

it('tela de uma obra só com o carimbo vazio: o topo mostra a obra da tela, sem "Todas"',()=>{
  act(()=>root.render(<><WorkContextStamp obras={obras}/><Tela/></>));
  expect(select().value).toBe('a');
  expect(opcoes()).not.toContain('Todas as obras');
  // A escolha automática da tela continua fora do carimbo.
  expect(workContextObraId()).toBe('');
  // Trocar no topo leva a tela junto.
  act(()=>{select().value='b';select().dispatchEvent(new Event('change',{bubbles:true}));});
  expect(container.querySelector('[data-testid="tela"]').textContent).toBe('b');
  expect(select().value).toBe('b');
});

it('tela que aceita "Todas": o topo mostra "Todas as obras" quando a tela está em todas',()=>{
  act(()=>root.render(<><WorkContextStamp obras={obras}/><Tela inicial="all" allValue="all"/></>));
  expect(select().value).toBe('');
  expect(opcoes()).toContain('Todas as obras');
});

it('dentro da obra o topo mostra só o nome, e o detalhe manda nas abas filhas',()=>{
  act(()=>root.render(<><WorkContextStamp obras={obras}/><DetalheDaObra><Tela/></DetalheDaObra></>));
  expect(select()).toBeNull();
  expect(topo().textContent).toContain('Horizonte');
});

it('com a tela travada por uma ação em curso, o topo mostra a obra da tela sem deixar trocar',()=>{
  act(()=>root.render(<><WorkContextStamp obras={obras}/><Tela inicial="b" fixed="ocupado" fixedShows="local"/></>));
  expect(select().value).toBe('b');
  expect(select().disabled).toBe(true);
});

it('ao fechar a tela, o topo some',()=>{
  act(()=>root.render(<><WorkContextStamp obras={obras}/><Tela/></>));
  expect(topo()).not.toBeNull();
  act(()=>root.render(<WorkContextStamp obras={obras}/>));
  expect(topo()).toBeNull();
});

it('com uma única obra ativa e a tela em "Todas as obras", o topo diz "Todas as obras"',()=>{
  const uma=[{id:'a',name:'Alameda'}];
  function TelaTodas(){const [obraId,setObraId]=useState('all');useSyncedWorkObra(obraId,setObraId,{allowedIds:['a'],allValue:'all'});return <output data-testid="tela">{obraId}</output>;}
  act(()=>root.render(<><WorkContextStamp obras={uma}/><TelaTodas/></>));
  expect(select()).not.toBeNull();
  expect(select().value).toBe('');
  expect(select().selectedOptions[0].textContent).toBe('Todas as obras');
  expect(topo().textContent).not.toContain('ObraAlameda');
});

it('tela da empresa: o topo só diz "Empresa · todas as obras", sem escolha',()=>{
  function TelaEmpresa(){useWorkContextScreen({mode:'company'});return null;}
  setWorkContextObra('a');
  act(()=>root.render(<><WorkContextStamp obras={obras}/><TelaEmpresa/></>));
  expect(select()).toBeNull();
  expect(topo().textContent).toBe('EscopoEmpresa · todas as obras');
  expect(workContextObraId()).toBe('a');
});

it('o topo só oferece as obras que a tela aceita e as concluídas que ela deixa escolher',()=>{
  const todas=[...obras,{id:'c',name:'Concluída',status:'done'}];
  function TelaRestrita(){const [obraId,setObraId]=useState('all');useSyncedWorkObra(obraId,setObraId,{allowedIds:['b','c'],archivedIds:['c'],allValue:'all'});return <output data-testid="tela">{obraId}</output>;}
  act(()=>root.render(<><WorkContextStamp obras={obras} todasObras={todas}/><TelaRestrita/></>));
  expect(opcoes()).toEqual(['Todas as obras','Horizonte','Concluída']);
  expect(select().querySelector('optgroup').label).toBe('Concluídas');
  act(()=>{select().value='c';select().dispatchEvent(new Event('change',{bubbles:true}));});
  expect(container.querySelector('[data-testid="tela"]').textContent).toBe('c');
});

it('usuário vinculado a uma obra escolhe entre ela e "Todas" onde a tela aceita, e vê só o nome onde não aceita',()=>{
  act(()=>root.render(<><WorkContextStamp obras={[obras[0]]} obraUsuario="a"/><Tela inicial="all" allValue="all"/></>));
  expect(select().value).toBe('');
  expect(opcoes()).toEqual(['Todo o seu acesso','Alameda']);
  // Escolher a obra e voltar a "Todas" pelo topo leva a tela junto.
  act(()=>{select().value='a';select().dispatchEvent(new Event('change',{bubbles:true}));});
  expect(container.querySelector('[data-testid="tela"]').textContent).toBe('a');
  act(()=>{select().value='';select().dispatchEvent(new Event('change',{bubbles:true}));});
  expect(container.querySelector('[data-testid="tela"]').textContent).toBe('all');
  act(()=>root.render(<><WorkContextStamp obras={[obras[0]]} obraUsuario="a"/><Tela/></>));
  expect(select()).toBeNull();
  expect(topo().textContent).toBe('ObraAlameda');
});

it('tela da empresa para usuário vinculado diz "Seu acesso", não a empresa toda',()=>{
  function TelaEmpresa(){useWorkContextScreen({mode:'company'});return null;}
  act(()=>root.render(<><WorkContextStamp obras={[obras[0]]} todasObras={obras} obraUsuario="a"/><TelaEmpresa/></>));
  expect(select()).toBeNull();
  expect(topo().textContent).toBe('EscopoSeu acesso · obra Alameda');
});

it('o marcador de tela da empresa (Equipes, montada pelo LegacyApp) deixa o topo só leitura',async()=>{
  const {CompanyWorkScreen}=await import('./work-context.js');
  act(()=>root.render(<><WorkContextStamp obras={obras}/><CompanyWorkScreen/></>));
  expect(select()).toBeNull();
  expect(topo().textContent).toBe('EscopoEmpresa · todas as obras');
});

// Topo do celular: a obra aparece em texto sob o título; a troca fica na folha que o título abre.
it('o resumo do celular diz a mesma obra do carimbo, sem seletor, e some junto com ele',()=>{
  const resumo=()=>container.querySelector('[data-testid="work-context-summary"]');
  act(()=>root.render(<WorkContextStamp resumo obras={obras}/>));
  expect(resumo()).toBeNull();
  act(()=>root.render(<><WorkContextStamp resumo obras={obras}/><WorkContextStamp obras={obras}/><Tela inicial="all" allValue="all"/></>));
  expect(resumo().textContent).toBe('Todas as obras');
  expect(resumo().querySelector('select')).toBeNull();
  act(()=>{select().value='b';select().dispatchEvent(new Event('change',{bubbles:true}));});
  expect(resumo().textContent).toBe('Horizonte');
  expect(resumo().getAttribute('title')).toBe('Horizonte');
  act(()=>root.render(<><WorkContextStamp resumo obras={obras}/><DetalheDaObra><Tela/></DetalheDaObra></>));
  expect(resumo().textContent).toBe('Horizonte');
});
